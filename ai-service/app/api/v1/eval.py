"""Evaluation endpoints reading/writing local JSON (R-06 / R-15 / R-16)."""

from typing import Any

from fastapi import APIRouter, BackgroundTasks, HTTPException
from pydantic import BaseModel, Field

from app.evaluation.benchmark_suite import run_full_benchmark_suite
from app.evaluation.question_generator import generate_draft_dataset
from app.evaluation.report import generate_markdown_report
from app.evaluation.storage import EvaluationStore
from app.services.reingest import reingest_all_from_storage
from app.services.sync_tracker import global_sync_tracker
from app.services.vector_store import COLLECTION_V2, get_chroma_client, get_or_create_collection

router = APIRouter()
store = EvaluationStore()


@router.post("/eval/sync-storage")
def sync_storage_to_chroma(background_tasks: BackgroundTasks) -> dict[str, Any]:
    """Triggers asynchronous document re-ingestion & vector sync in background."""
    if global_sync_tracker.is_syncing:
        return {
            "status": "ALREADY_RUNNING",
            "message": "Quá trình đồng bộ Vector DB hiện đang được thực thi trong nền.",
            "processed_files": global_sync_tracker.processed_files,
            "total_chunks": global_sync_tracker.processed_chunks,
        }

    background_tasks.add_task(reingest_all_from_storage)
    return {
        "status": "ACCEPTED",
        "message": "Quá trình đồng bộ Vector DB đã được khởi chạy bất đồng bộ trong nền.",
        "processed_files": 0,
        "total_chunks": 0,
    }


@router.get("/eval/sync-status")
def get_sync_status() -> dict[str, Any]:
    """Returns current vector sync progress and status."""
    return global_sync_tracker.get_state()


@router.get("/eval/vector-status")
def get_vector_status(workspaceId: str | None = None) -> dict[str, Any]:
    """Checks stored vector chunk count in ChromaDB for pre-flight status."""
    try:
        client = get_chroma_client()
        col = get_or_create_collection(client, COLLECTION_V2)
        total_chunks = col.count() if col else 0

        workspace_chunks = 0
        if workspaceId and col:
            res = col.get(where={"workspace_id": workspaceId})
            workspace_chunks = len(res.get("ids", [])) if res else 0

        visible_chunks = workspace_chunks if workspaceId else total_chunks
        return {
            "workspaceId": workspaceId,
            "totalChunksInDb": total_chunks,
            "workspaceChunksInDb": workspace_chunks,
            "isVectorDbReady": (workspace_chunks > 0 or total_chunks > 0),
            "message": f"Kho Vector DB hiện có {visible_chunks} chunks.",
        }
    except Exception as e:
        return {
            "workspaceId": workspaceId,
            "totalChunksInDb": 0,
            "workspaceChunksInDb": 0,
            "isVectorDbReady": False,
            "message": f"Không thể kết nối ChromaDB: {e}",
        }


class EvalRunRequest(BaseModel):
    workspaceId: str = Field(..., description="Workspace ID for evaluation")
    runId: str = Field(default="run-bm-latest", description="Unique Run ID")


class QuestionGenRequest(BaseModel):
    workspaceId: str = Field(..., description="Workspace ID")
    totalCases: int = Field(default=120, description="Total cases to generate")


@router.post("/eval/run")
def trigger_eval_suite(request: EvalRunRequest) -> dict[str, Any]:
    return run_full_benchmark_suite(workspace_id=request.workspaceId, run_id=request.runId)


@router.post("/eval/generate-questions")
def generate_questions_endpoint(request: QuestionGenRequest) -> list[dict[str, Any]]:
    return generate_draft_dataset(workspace_id=request.workspaceId, total_cases=request.totalCases)


@router.get("/eval/runs")
def list_runs_endpoint() -> list[dict[str, Any]]:
    return store.list_runs()


@router.get("/eval/runs/{runId}/results")
def get_run_results_endpoint(runId: str) -> list[dict[str, Any]]:
    results = store.load_results(runId)
    if not results:
        raise HTTPException(status_code=404, detail="Run results not found")
    return results


@router.get("/eval/runs/{runId}/report")
def get_run_report_endpoint(runId: str) -> dict[str, str]:
    try:
        report_md = generate_markdown_report(runId, store=store)
        return {"run_id": runId, "report": report_md}
    except Exception as e:
        raise HTTPException(status_code=404, detail=f"Report generation failed: {e}") from e
