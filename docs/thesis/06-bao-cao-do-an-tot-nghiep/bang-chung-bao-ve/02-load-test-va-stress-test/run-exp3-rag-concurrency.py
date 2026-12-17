"""Experiment 3: Concurrent RAG Pipeline Load Test (Retrieval+Gate & Full Streaming SSE at C=1, 5, 10, 20)."""

from __future__ import annotations

import json
import os
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parent))
import rag_eval_lib as lib  # noqa: E402
from app.core.rag.citation_validator import validate_generated_answer  # noqa: E402
from app.core.rag.evidence_gate import evaluate_evidence  # noqa: E402
from app.core.rag.evidence_ranking import fuse_candidate_lists  # noqa: E402
from app.core.rag.hive_sse import HiveCompletion, SseParser  # noqa: E402
from app.core.rag.intent_detector import IntentEnum, detect_intent  # noqa: E402
from app.core.rag.prompt_builder import build_rag_prompt, build_system_prompt  # noqa: E402
from app.core.rag.retrieval_engine import diversify_candidates  # noqa: E402
from app.core.rag.source_validation import build_citations  # noqa: E402
from app.core.rag.stream_provider import IncrementalClaimExtractor  # noqa: E402

SUMMARY_PATH = lib.OUT_DIR / "exp3_concurrency_summary.json"
CONCURRENCY_LEVELS = [1, 5, 10, 20]


def select_20_workload(gd: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Select 20 representative queries across 3 workspaces and all 6 intents (3 OOS + 17 in-scope)."""
    picks = [
        # OOP (7)
        "BM-OOP-DEF-001", "BM-OOP-DEF-004", "BM-OOP-FACT-001",
        "BM-OOP-CMP-001", "BM-OOP-SUM-001", "BM-OOP-RSN-001", "BM-OOP-OOS-001",
        # MDB (7)
        "BM-MDB-DEF-001", "BM-MDB-FACT-001", "BM-MDB-FACT-004",
        "BM-MDB-CMP-001", "BM-MDB-SUM-001", "BM-MDB-RSN-001", "BM-MDB-OOS-001",
        # QLDA (6)
        "BM-QLDA-DEF-001", "BM-QLDA-FACT-001", "BM-QLDA-CMP-001",
        "BM-QLDA-SUM-001", "BM-QLDA-RSN-002", "BM-QLDA-OOS-001",
    ]
    gd_map = {q["id"]: q for q in gd}
    return [gd_map[qid] for qid in picks]


def pct(sorted_vals: list[float], p: float) -> float:
    if not sorted_vals:
        return 0.0
    idx = min(len(sorted_vals) - 1, int((p / 100.0) * len(sorted_vals)))
    return sorted_vals[idx]


def run_retrieval_gate_once(
    q: dict[str, Any],
    e5_model: Any,
    chroma_col: Any,
    chunks_by_ws: dict[str, list[dict[str, Any]]],
) -> dict[str, Any]:
    """Execute live Intent -> E5 embedding -> Chroma Cloud HNSW -> Lexical+RRF -> Evidence Gate."""
    t0 = time.perf_counter()
    det = detect_intent(q["question"])
    strat = lib.TABLE_IV_STRATEGIES.get(det.intent, lib.TABLE_IV_STRATEGIES[IntentEnum.FACT])
    if strat.top_k == 0:
        return {
            "qid": q["id"],
            "intent": det.intent.value,
            "decision": "REFUSE",
            "latency_ms": (time.perf_counter() - t0) * 1000.0,
            "ok": True,
            "error": None,
        }
    ws_id = lib.WS_MAP[q["workspace"]]
    emb = e5_model.encode(["query: " + q["question"]], normalize_embeddings=True)[0].tolist()
    try:
        res = chroma_col.query(
            query_embeddings=[emb],
            n_results=max(strat.top_k, strat.max_chunks * 3),
            where={"$and": [{"workspace_id": {"$eq": ws_id}}, {"document_status": {"$eq": "PROCESSED"}}]},
            include=["documents", "metadatas", "distances"],
        )
        dense_pool = []
        for cid, doc, meta, dist in zip(
            res["ids"][0], res["documents"][0], res["metadatas"][0], res["distances"][0]
        ):
            sim = max(0.0, 1.0 - float(dist)) if float(dist) <= 1.0 else 0.0
            if sim >= strat.similarity_floor:
                dense_pool.append(lib._to_candidate(cid, doc or "", meta or {}, sim))
        dense_pool.sort(key=lambda c: (-c.similarity, c.chunk_id))
        dense = diversify_candidates(dense_pool, strat.max_chunks)
        lexical = lib.local_lexical_search(chunks_by_ws[ws_id], q["question"], strat.max_chunks)
        direct = fuse_candidate_lists([dense, lexical], strat.max_chunks)
        doc_count = len({r["metadata"].get("document_id") for r in chunks_by_ws[ws_id] if r["metadata"].get("document_id")})
        gate = evaluate_evidence(det.intent, strat, direct, workspace_document_count=doc_count)
        return {
            "qid": q["id"],
            "intent": det.intent.value,
            "decision": gate.decision.value,
            "latency_ms": (time.perf_counter() - t0) * 1000.0,
            "ok": True,
            "error": None,
        }
    except Exception as exc:
        return {
            "qid": q["id"],
            "intent": det.intent.value,
            "decision": "ERROR",
            "latency_ms": (time.perf_counter() - t0) * 1000.0,
            "ok": False,
            "error": f"{type(exc).__name__}: {str(exc)[:120]}",
        }


def run_streaming_e2e_once(
    q: dict[str, Any],
    e5_model: Any,
    chroma_col: Any,
    chunks_by_ws: dict[str, list[dict[str, Any]]],
    api_key: str,
    hive_url: str,
    hive_model: str,
) -> dict[str, Any]:
    """Execute full live Intent -> E5 -> Chroma -> Gate -> Hive SSE + IncrementalClaimExtractor -> Validator."""
    t0 = time.perf_counter()
    det = detect_intent(q["question"])
    strat = lib.TABLE_IV_STRATEGIES.get(det.intent, lib.TABLE_IV_STRATEGIES[IntentEnum.FACT])
    if strat.top_k == 0:
        dt = time.perf_counter() - t0
        return {
            "qid": q["id"],
            "intent": det.intent.value,
            "decision": "REFUSE",
            "ttft_s": dt,
            "e2e_s": dt,
            "completion_tokens": 0,
            "http_status": 200,
            "ok": True,
            "validated": True,
            "error": None,
        }

    ws_id = lib.WS_MAP[q["workspace"]]
    try:
        emb = e5_model.encode(["query: " + q["question"]], normalize_embeddings=True)[0].tolist()
        res = chroma_col.query(
            query_embeddings=[emb],
            n_results=max(strat.top_k, strat.max_chunks * 3),
            where={"$and": [{"workspace_id": {"$eq": ws_id}}, {"document_status": {"$eq": "PROCESSED"}}]},
            include=["documents", "metadatas", "distances"],
        )
        dense_pool = []
        for cid, doc, meta, dist in zip(
            res["ids"][0], res["documents"][0], res["metadatas"][0], res["distances"][0]
        ):
            sim = max(0.0, 1.0 - float(dist)) if float(dist) <= 1.0 else 0.0
            if sim >= strat.similarity_floor:
                dense_pool.append(lib._to_candidate(cid, doc or "", meta or {}, sim))
        dense_pool.sort(key=lambda c: (-c.similarity, c.chunk_id))
        dense = diversify_candidates(dense_pool, strat.max_chunks)
        lexical = lib.local_lexical_search(chunks_by_ws[ws_id], q["question"], strat.max_chunks)
        direct = fuse_candidate_lists([dense, lexical], strat.max_chunks)
        doc_count = len({r["metadata"].get("document_id") for r in chunks_by_ws[ws_id] if r["metadata"].get("document_id")})
        gate = evaluate_evidence(det.intent, strat, direct, workspace_document_count=doc_count)
        if gate.decision.value != "ANSWER":
            dt = time.perf_counter() - t0
            return {
                "qid": q["id"],
                "intent": det.intent.value,
                "decision": gate.decision.value,
                "ttft_s": dt,
                "e2e_s": dt,
                "completion_tokens": 0,
                "http_status": 200,
                "ok": True,
                "validated": True,
                "error": None,
            }

        neighbors = lib._local_neighbors(chunks_by_ws[ws_id], direct, max_neighbors=2)
        cands = (direct + neighbors)[:16]
        sources = lib.build_sources_from_candidates(cands)
        allowed_ids = [str(s.documentId) for s in sources]
        cites = build_citations(cands, sources, allowed_ids)
        fn_map = {str(s.documentId): s.fileName for s in sources}
        ev_blocks = [
            f"[{idx}] Nguồn: {fn_map[c.document_id]} ({c.locator_value}):\n{c.text[:2500]}"
            for idx, c in enumerate(cands, start=1)
        ]
        prompt = build_rag_prompt(
            build_system_prompt(False, gate.single_source_warning),
            "\n\n".join(ev_blocks),
            q["question"],
        )

        ttft_s: float | None = None
        extractor = IncrementalClaimExtractor()
        parser = SseParser()
        completion = HiveCompletion(hive_model)
        limits = httpx.Timeout(20.0, read=60.0)
        with httpx.Client(timeout=limits) as client:
            with client.stream(
                "POST",
                hive_url,
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Accept": "text/event-stream",
                    "Accept-Encoding": "identity",
                    "Content-Type": "application/json",
                },
                json={
                    "model": hive_model,
                    "messages": [{"role": "user", "content": prompt}],
                    "stream": True,
                    "temperature": 0.2,
                    "max_completion_tokens": 2048,
                    "reasoning_effort": "none",
                    "response_format": {"type": "json_object"},
                },
            ) as response:
                status = response.status_code
                if status != 200:
                    dt = time.perf_counter() - t0
                    return {
                        "qid": q["id"],
                        "intent": det.intent.value,
                        "decision": "ERROR",
                        "ttft_s": None,
                        "e2e_s": dt,
                        "completion_tokens": 0,
                        "http_status": status,
                        "ok": False,
                        "validated": False,
                        "error": f"HTTP_{status}",
                    }
                for chunk in response.iter_raw(chunk_size=None):
                    for event in parser.feed(chunk):
                        delta = completion.accept(event)
                        if delta:
                            pieces = extractor.feed(delta)
                            if pieces and ttft_s is None:
                                ttft_s = time.perf_counter() - t0
                    if completion.done:
                        break
                parser.feed(b"", final=True)
                raw_text = completion.text()
        e2e_s = time.perf_counter() - t0
        if ttft_s is None:
            ttft_s = e2e_s
        validated = True
        try:
            validate_generated_answer(raw_text, cites, False)
        except Exception:
            validated = False
        return {
            "qid": q["id"],
            "intent": det.intent.value,
            "decision": "ANSWER",
            "ttft_s": round(ttft_s, 3),
            "e2e_s": round(e2e_s, 3),
            "completion_tokens": completion.output_tokens,
            "http_status": 200,
            "ok": True,
            "validated": validated,
            "error": None,
        }
    except Exception as exc:
        dt = time.perf_counter() - t0
        return {
            "qid": q["id"],
            "intent": det.intent.value,
            "decision": "ERROR",
            "ttft_s": None,
            "e2e_s": round(dt, 3),
            "completion_tokens": 0,
            "http_status": 0,
            "ok": False,
            "validated": False,
            "error": f"{type(exc).__name__}: {str(exc)[:100]}",
        }


def main() -> None:
    gd = lib.load_golden_dataset()
    workload = select_20_workload(gd)
    in_scope_workload = [q for q in workload if q["expectedDecision"] == "ANSWER"]
    chunks_by_ws = lib.ensure_workspace_chunks_cache()
    e5_model = lib.load_e5_model()
    chroma_col = lib.get_chroma_collection("unichat_chunks_v2")
    keys = lib.get_hive_keys()
    hive_url = os.getenv("HIVE_BASE_URL", "https://api-cdn.thehive.ai/api/v3").rstrip("/") + "/chat/completions"
    hive_model = os.getenv("HIVE_MODEL", "deepseek-ai/deepseek-v4.1-flash-1017")

    # Warm up E5 + Chroma connection pool once
    _ = run_retrieval_gate_once(workload[0], e5_model, chroma_col, chunks_by_ws)

    # Sweep 3A: Retrieval + Evidence Gate Concurrency (20 queries per C)
    retrieval_sweep = []
    for c in CONCURRENCY_LEVELS:
        batch = workload[:20]
        t_wall0 = time.perf_counter()
        rows: list[dict[str, Any]] = []
        with ThreadPoolExecutor(max_workers=c) as ex:
            futs = [ex.submit(run_retrieval_gate_once, q, e5_model, chroma_col, chunks_by_ws) for q in batch]
            for fut in as_completed(futs):
                rows.append(fut.result())
        wall_s = time.perf_counter() - t_wall0
        ok_rows = [r for r in rows if r["ok"]]
        lats = sorted(r["latency_ms"] for r in ok_rows)
        rec = {
            "concurrency": c,
            "requests": len(batch),
            "ok": len(ok_rows),
            "error_rate_pct": round(100.0 * (len(batch) - len(ok_rows)) / len(batch), 2),
            "wall_s": round(wall_s, 2),
            "throughput_qps": round(len(ok_rows) / wall_s, 2) if wall_s > 0 else 0.0,
            "avg_ms": round(sum(lats) / len(lats), 1) if lats else 0.0,
            "p50_ms": round(pct(lats, 50), 1),
            "p95_ms": round(pct(lats, 95), 1),
        }
        retrieval_sweep.append(rec)
        print("Retrieval sweep:", rec)

    # Sweep 3B: Full E2E Streaming RAG Concurrency (C requests launched simultaneously across in-scope workload)
    streaming_sweep = []
    for c in CONCURRENCY_LEVELS:
        # Execute C simultaneous streaming requests (for C=1, run 3 sequential to get stable avg/P50/P95)
        batch = (in_scope_workload * 2)[: (3 if c == 1 else c)]
        t_wall0 = time.perf_counter()
        rows = []
        with ThreadPoolExecutor(max_workers=c) as ex:
            futs = [
                ex.submit(
                    run_streaming_e2e_once,
                    q,
                    e5_model,
                    chroma_col,
                    chunks_by_ws,
                    keys[i % len(keys)],
                    hive_url,
                    hive_model,
                )
                for i, q in enumerate(batch)
            ]
            for fut in as_completed(futs):
                rows.append(fut.result())
        wall_s = time.perf_counter() - t_wall0
        ok_rows = [r for r in rows if r["ok"]]
        err_429 = sum(1 for r in rows if r.get("http_status") == 429)
        ttfts = sorted(r["ttft_s"] for r in ok_rows if r["ttft_s"] is not None)
        e2es = sorted(r["e2e_s"] for r in ok_rows)
        toks = sum(r["completion_tokens"] for r in ok_rows)
        val_ok = sum(1 for r in ok_rows if r.get("validated"))
        rec = {
            "concurrency": c,
            "requests": len(batch),
            "ok": len(ok_rows),
            "validated_ok": val_ok,
            "http_429_count": err_429,
            "error_rate_pct": round(100.0 * (len(batch) - len(ok_rows)) / len(batch), 2),
            "wall_s": round(wall_s, 2),
            "throughput_qpm": round(60.0 * len(ok_rows) / wall_s, 2) if wall_s > 0 else 0.0,
            "output_tok_per_s": round(toks / wall_s, 1) if wall_s > 0 else 0.0,
            "ttft_avg_s": round(sum(ttfts) / len(ttfts), 2) if ttfts else 0.0,
            "ttft_p95_s": round(pct(ttfts, 95), 2),
            "e2e_avg_s": round(sum(e2es) / len(e2es), 2) if e2es else 0.0,
            "e2e_p50_s": round(pct(e2es, 50), 2),
            "e2e_p95_s": round(pct(e2es, 95), 2),
            "errors": [r["error"] for r in rows if not r["ok"]],
        }
        streaming_sweep.append(rec)
        print("Streaming sweep:", rec)
        time.sleep(2.0)

    out = {
        "measured_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "llm_model": hive_model,
        "retrieval_and_gate_concurrency": retrieval_sweep,
        "streaming_e2e_concurrency": streaming_sweep,
    }
    SUMMARY_PATH.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    print("Exp3 Summary saved:", SUMMARY_PATH)


if __name__ == "__main__":
    main()

