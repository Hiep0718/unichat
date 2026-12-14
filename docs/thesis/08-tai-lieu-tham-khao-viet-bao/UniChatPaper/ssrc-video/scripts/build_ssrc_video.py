#!/usr/bin/env python3
"""Automated Phase 2 assembler for the UniChat SSRC-II'2026 presentation video.

Reads segments_manifest.json and recorded author voiceovers (audio/seg01..seg08),
cleans and normalizes speech to -14 LUFS via ffmpeg-skill, dynamically retimes
1920x1080 slides and Playwright demo clips to match exact spoken durations,
exports a YouTube-compliant H.264 MP4 + synchronized Vietnamese .srt file, and
runs check.py / look.py quality verification.
"""

from __future__ import annotations

import argparse
import json
import math
import subprocess
import sys
import wave
from pathlib import Path
from typing import Any

SCRIPT_DIR = Path(__file__).resolve().parent
BASE_DIR = SCRIPT_DIR.parent
REPO_ROOT = SCRIPT_DIR.parents[5]
FFMPEG_SKILL_DIR = REPO_ROOT / ".agents" / "skills" / "ffmpeg-skill" / "scripts"
MANIFEST_PATH = SCRIPT_DIR / "segments_manifest.json"
RECORDING_REPORT_PATH = BASE_DIR / "demo-clips" / "recording_report.json"

AUDIO_DIR = BASE_DIR / "audio"
WORK_DIR = BASE_DIR / "work"
OUTPUT_DIR = BASE_DIR / "output"

AUDIO_EXTS = (".wav", ".m4a", ".mp3", ".aac", ".flac", ".ogg", ".opus", ".mp4", ".webm")
TRANSITION_MAX_SPEED = 1.65
TRANSITION_MIN_SPEED = 0.78


def run_skill_script(
    script_name: str,
    args: list[str],
    expect_json: bool = False,
) -> dict[str, Any] | str:
  """Execute a bundled ffmpeg-skill Python script cleanly and return parsed output."""
  script_path = FFMPEG_SKILL_DIR / script_name
  if not script_path.exists():
    raise FileNotFoundError(f"Missing ffmpeg-skill script: {script_path}")

  cmd = [sys.executable, str(script_path), *args]
  if expect_json and "--json" not in args and "--json-brief" not in args:
    cmd.append("--json")

  proc = subprocess.run(
      cmd,
      cwd=str(REPO_ROOT),
      capture_output=True,
      text=True,
      encoding="utf-8",
      errors="replace",
      check=False,
  )
  if proc.returncode != 0:
    stderr = proc.stderr.strip() or proc.stdout.strip()
    raise RuntimeError(f"{script_name} failed (exit {proc.returncode}):\n{stderr}")

  if not expect_json:
    return proc.stdout.strip()

  stdout = proc.stdout.strip()
  try:
    return json.loads(stdout)
  except json.JSONDecodeError as exc:
    raise RuntimeError(f"Invalid JSON from {script_name}: {stdout[:400]}") from exc


def probe_media(path: Path) -> dict[str, Any]:
  """Probe media duration and stream info via ffmpeg-skill/scripts/probe.py."""
  res = run_skill_script("probe.py", [str(path), "--json"], expect_json=True)
  assert isinstance(res, dict)
  return res


def probe_duration(path: Path) -> float:
  """Return exact duration in seconds for a media file."""
  info = probe_media(path)
  dur = info.get("duration")
  if dur is None and isinstance(info.get("summary"), dict):
    dur = info["summary"].get("duration_s")
  if dur is None:
    raise RuntimeError(f"Could not read duration from probe output for {path}")
  return float(dur)


def write_silence_wav(path: Path, seconds: float, sample_rate: int = 48000) -> None:
  """Write an exact digital-silence stereo 16-bit PCM WAV file using stdlib wave."""
  num_frames = max(1, int(round(seconds * sample_rate)))
  path.parent.mkdir(parents=True, exist_ok=True)
  with wave.open(str(path), "wb") as wf:
    wf.setnchannels(2)
    wf.setsampwidth(2)
    wf.setframerate(sample_rate)
    wf.writeframes(b"\x00\x00\x00\x00" * num_frames)


def find_segment_audio(seg_id: str) -> Path | None:
  """Locate audio file matching seg01..seg08 in AUDIO_DIR by stem prefix."""
  if not AUDIO_DIR.exists():
    return None
  candidates = sorted(
      p for p in AUDIO_DIR.iterdir()
      if p.is_file()
      and p.suffix.lower() in AUDIO_EXTS
      and p.stem.lower().startswith(seg_id.lower())
  )
  return candidates[0] if candidates else None


def resolve_visual_asset(visual: dict[str, Any], rec_report: dict[str, Any]) -> tuple[str, Path]:
  """Resolve slide/demo path, automatically selecting fallback slide if needed."""
  vtype = visual["type"]
  primary = BASE_DIR / visual["file"]
  if vtype == "demo_or_fallback":
    admin_info = rec_report.get("clips", {}).get("demo05", {})
    if admin_info.get("adminAccess") and primary.exists():
      return ("demo", primary)
    return ("slide", BASE_DIR / visual["fallback"])
  return (vtype, primary)


def load_manifest() -> dict[str, Any]:
  """Load and validate segments_manifest.json."""
  if not MANIFEST_PATH.exists():
    raise FileNotFoundError(f"Manifest not found: {MANIFEST_PATH}")
  return json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))


def load_recording_report() -> dict[str, Any]:
  """Load Playwright demo recording report if available."""
  if not RECORDING_REPORT_PATH.exists():
    return {}
  return json.loads(RECORDING_REPORT_PATH.read_text(encoding="utf-8"))


def check_assets() -> int:
  """Verify ffmpeg-skill scripts, slides, demo clips, and user audio readiness."""
  manifest = load_manifest()
  rec_report = load_recording_report()

  required_tools = [
      "probe.py", "audio.py", "loudness.py", "insert.py",
      "fit.py", "join.py", "export.py", "check.py", "look.py",
  ]
  missing_tools = [t for t in required_tools if not (FFMPEG_SKILL_DIR / t).exists()]
  missing_visuals: list[str] = []
  audio_status: list[tuple[str, str]] = []

  for seg in manifest["segments"]:
    for vis in seg["visuals"]:
      kind, asset_path = resolve_visual_asset(vis, rec_report)
      if not asset_path.exists():
        missing_visuals.append(f"{seg['id']} [{kind}]: {asset_path}")

    found_audio = find_segment_audio(seg["id"])
    if found_audio:
      dur = probe_duration(found_audio)
      audio_status.append((seg["id"], f"OK ({found_audio.name}, {dur:.2f}s)"))
    else:
      audio_status.append((seg["id"], "PENDING (cho ghi am)"))

  print("=== SSRC-II'2026 VIDEO ASSET CHECK ===")
  print(f"Workspace     : {BASE_DIR}")
  print(f"FFmpeg tools  : {'OK (9/9)' if not missing_tools else 'MISSING ' + ', '.join(missing_tools)}")
  print(f"Visual assets : {'OK' if not missing_visuals else 'MISSING ' + str(len(missing_visuals))}")
  for item in missing_visuals:
    print(f"  - MISSING: {item}")
  print("Audio segments:")
  for sid, status in audio_status:
    print(f"  - {sid}: {status}")

  if missing_tools or missing_visuals:
    return 1
  return 0


def build_audio_clean_args(
    raw_audio: Path,
    cleaned_out: Path,
    audio_cfg: dict[str, Any],
) -> list[str]:
  """Build CLI flags for audio.py including denoise, fan-hum EQ, and noise gate."""
  args = [
      str(raw_audio),
      "--voice", str(audio_cfg.get("voicePreset", "medium")),
      "--stereo",
      "--sample-rate", str(int(audio_cfg.get("sampleRate", 48000))),
      "-o", str(cleaned_out),
      "--overwrite",
      "--json-brief",
  ]
  if audio_cfg.get("denoise", True):
    args.extend(["--denoise", "--denoise-strength", str(audio_cfg.get("denoiseStrength", 22))])
  for band in audio_cfg.get("eqBands", []):
    args.extend(["--eq", str(band)])
  gate_cfg = audio_cfg.get("gate")
  if isinstance(gate_cfg, dict) and gate_cfg:
    args.extend([
        "--gate",
        "--gate-threshold", str(gate_cfg.get("threshold", -32)),
        "--gate-ratio", str(gate_cfg.get("ratio", 2.5)),
        "--gate-attack", str(gate_cfg.get("attack", 12)),
        "--gate-release", str(gate_cfg.get("release", 220)),
        "--gate-range", str(gate_cfg.get("range", -12)),
        "--gate-knee", str(gate_cfg.get("knee", 9)),
    ])
  return args


def run_mmse_cleaner(
    raw_audio: Path,
    normed_out: Path,
    audio_cfg: dict[str, Any],
) -> None:
  """Run stationary fan-noise MMSE-LSA cleaner and linear level calibration."""
  cleaner_script = SCRIPT_DIR / "clean_voice_audio.py"
  cmd = [
      sys.executable, str(cleaner_script),
      str(raw_audio),
      "-o", str(normed_out),
      "--sample-rate", str(int(audio_cfg.get("sampleRate", 48000))),
      "--highpass", str(audio_cfg.get("highpassHz", 85)),
      "--lowpass", str(audio_cfg.get("lowpassHz", 10500)),
      "--over-sub", str(audio_cfg.get("overSub", 1.25)),
      "--gain-floor-db", str(audio_cfg.get("gainFloorDb", -14.0)),
      "--dd-alpha", str(audio_cfg.get("ddAlpha", 0.98)),
      "--pad-head", str(audio_cfg.get("padHeadSec", 0.35)),
      "--pad-tail", str(audio_cfg.get("padTailSec", 0.45)),
      "--target-lufs", str(audio_cfg.get("targetLufs", -15.0)),
      "--true-peak", str(audio_cfg.get("truePeakDb", -1.0)),
  ]
  proc = subprocess.run(
      cmd, cwd=str(REPO_ROOT), capture_output=True, text=True,
      encoding="utf-8", errors="replace", check=False,
  )
  if proc.returncode != 0:
    raise RuntimeError(f"clean_voice_audio.py failed ({proc.returncode}):\n{proc.stderr or proc.stdout}")


def prepare_segment_audio(raw_audio: Path, seg_id: str, audio_cfg: dict[str, Any]) -> tuple[Path, float]:
  """Clean, pad crossfade margins, and calibrate loudness for a voiceover clip."""
  WORK_DIR.mkdir(parents=True, exist_ok=True)
  cleaned = WORK_DIR / f"{seg_id}_clean.wav"
  padded = WORK_DIR / f"{seg_id}_padded.wav"
  normed = WORK_DIR / f"{seg_id}_norm.wav"

  if audio_cfg.get("cleaner") == "mmse_lsa":
    run_mmse_cleaner(raw_audio, normed, audio_cfg)
    return (normed, probe_duration(normed))

  sample_rate = int(audio_cfg.get("sampleRate", 48000))
  target_lufs = str(audio_cfg.get("targetLufs", -14))
  true_peak = str(audio_cfg.get("truePeakDb", -1.0))

  audio_args = build_audio_clean_args(raw_audio, cleaned, audio_cfg)
  run_skill_script("audio.py", audio_args, expect_json=True)

  pad_head = float(audio_cfg.get("padHeadSec", 0.35))
  pad_tail = float(audio_cfg.get("padTailSec", 0.45))
  head_wav = WORK_DIR / "_pad_head.wav"
  tail_wav = WORK_DIR / "_pad_tail.wav"
  write_silence_wav(head_wav, pad_head, sample_rate)
  write_silence_wav(tail_wav, pad_tail, sample_rate)

  run_skill_script(
      "join.py",
      [
          str(head_wav), str(cleaned), str(tail_wav),
          "--transition", "none",
          "--allow-silent", "1,3",
          "--sample-rate", str(sample_rate),
          "--channels", "2",
          "-o", str(padded),
          "--overwrite",
          "--json-brief",
      ],
      expect_json=True,
  )

  run_skill_script(
      "loudness.py",
      [
          str(padded),
          "-I", target_lufs,
          "--tp", true_peak,
          "--sample-rate", str(sample_rate),
          "-o", str(normed),
          "--overwrite",
          "--json-brief",
      ],
      expect_json=True,
  )

  return (normed, probe_duration(normed))


def build_retime_demo_clip(
    src_demo: Path,
    target_dur: float,
    out_path: Path,
    width: int,
    height: int,
    fps: int,
) -> Path:
  """Retime a Playwright demo clip smoothly to target_dur, freezing tail if needed."""
  src_dur = probe_duration(src_demo)
  speed_ratio = src_dur / max(target_dur, 0.5)

  if TRANSITION_MIN_SPEED <= speed_ratio <= TRANSITION_MAX_SPEED:
    run_skill_script(
        "fit.py",
        [
            str(src_demo),
            "--duration", f"{target_dur:.3f}",
            "--method", "speed",
            "--max-speed", "2.0",
            "--width", str(width),
            "--height", str(height),
            "--fps", str(fps),
            "-o", str(out_path),
            "--overwrite",
            "--json-brief",
        ],
        expect_json=True,
    )
    return out_path

  if speed_ratio > TRANSITION_MAX_SPEED:
    # Faster than safe visual speed -> gentle 1.35x speedup then trim cleanly
    trimmed_src_dur = min(src_dur, target_dur * 1.35)
    tmp_trim = out_path.with_name(f"{out_path.stem}_trim.mp4")
    run_skill_script(
        "fit.py",
        [
            str(src_demo),
            "--duration", f"{trimmed_src_dur:.3f}",
            "--method", "trim",
            "--width", str(width),
            "--height", str(height),
            "--fps", str(fps),
            "-o", str(tmp_trim),
            "--overwrite",
            "--json-brief",
        ],
        expect_json=True,
    )
    run_skill_script(
        "fit.py",
        [
            str(tmp_trim),
            "--duration", f"{target_dur:.3f}",
            "--method", "speed",
            "--max-speed", "2.0",
            "--width", str(width),
            "--height", str(height),
            "--fps", str(fps),
            "-o", str(out_path),
            "--overwrite",
            "--json-brief",
        ],
        expect_json=True,
    )
    return out_path

  # Speech is longer than demo -> slow slightly to 0.85x then hold clean final frame
  slowed_dur = src_dur / 0.85
  hold_dur = max(0.3, target_dur - slowed_dur)
  tmp_slow = out_path.with_name(f"{out_path.stem}_slow.mp4")
  run_skill_script(
      "fit.py",
      [
          str(src_demo),
          "--duration", f"{slowed_dur:.3f}",
          "--method", "speed",
          "--max-speed", "2.0",
          "--width", str(width),
          "--height", str(height),
          "--fps", str(fps),
          "-o", str(tmp_slow),
          "--overwrite",
          "--json-brief",
      ],
      expect_json=True,
  )

  last_frame_base = WORK_DIR / f"{out_path.stem}_tail"
  for old_png in WORK_DIR.glob(f"{last_frame_base.name}*.png"):
    old_png.unlink()
  grab_at = max(0.05, slowed_dur - 0.12)
  run_skill_script(
      "look.py",
      [
          str(tmp_slow),
          "--at", f"{grab_at:.3f}",
          "--width", str(width),
          "--no-timecode",
          "-o", str(last_frame_base),
          "--overwrite",
      ],
      expect_json=False,
  )
  tail_pngs = sorted(WORK_DIR.glob(f"{last_frame_base.name}*.png"))
  if not tail_pngs:
    raise RuntimeError(f"look.py did not extract tail frame for {src_demo}")

  tmp_hold = out_path.with_name(f"{out_path.stem}_hold.mp4")
  run_skill_script(
      "insert.py",
      [
          str(tail_pngs[0]),
          "--duration", f"{hold_dur:.3f}",
          "--width", str(width),
          "--height", str(height),
          "--fps", str(fps),
          "-o", str(tmp_hold),
          "--overwrite",
          "--json-brief",
      ],
      expect_json=True,
  )
  run_skill_script(
      "join.py",
      [
          str(tmp_slow), str(tmp_hold),
          "--transition", "none",
          "--width", str(width),
          "--height", str(height),
          "--fps", str(fps),
          "-o", str(out_path),
          "--overwrite",
          "--json-brief",
      ],
      expect_json=True,
  )
  return out_path


def render_segment_visual(
    seg: dict[str, Any],
    seg_dur: float,
    manifest: dict[str, Any],
    rec_report: dict[str, Any],
) -> Path:
  """Render, crossfade-join, and fit sub-visuals for one segment to match seg_dur."""
  seg_id = seg["id"]
  width = int(manifest["width"])
  height = int(manifest["height"])
  fps = int(manifest["targetFps"])
  sub_fade = float(manifest.get("subClipFadeSec", 0.25))

  visuals = seg["visuals"]
  total_overlap = sub_fade * max(0, len(visuals) - 1)
  raw_visual_total = seg_dur + total_overlap

  weights = [float(v["weight"]) for v in visuals]
  weight_sum = sum(weights) or 1.0

  part_clips: list[Path] = []
  for idx, vis in enumerate(visuals):
    kind, asset_path = resolve_visual_asset(vis, rec_report)
    part_dur = raw_visual_total * (float(vis["weight"]) / weight_sum)
    part_out = WORK_DIR / f"{seg_id}_part{idx + 1:02d}.mp4"

    if kind == "slide":
      run_skill_script(
          "insert.py",
          [
              str(asset_path),
              "--duration", f"{part_dur:.3f}",
              "--width", str(width),
              "--height", str(height),
              "--fps", str(fps),
              "-o", str(part_out),
              "--overwrite",
              "--json-brief",
          ],
          expect_json=True,
      )
    else:
      build_retime_demo_clip(asset_path, part_dur, part_out, width, height, fps)
    part_clips.append(part_out)

  seg_visual = WORK_DIR / f"{seg_id}_visual.mp4"
  if len(part_clips) == 1:
    seg_visual = part_clips[0]
  else:
    run_skill_script(
        "join.py",
        [
            *[str(p) for p in part_clips],
            "--transition", "fade",
            "--duration", f"{sub_fade:.3f}",
            "--width", str(width),
            "--height", str(height),
            "--fps", str(fps),
            "-o", str(seg_visual),
            "--overwrite",
            "--json-brief",
        ],
        expect_json=True,
    )

  # Clamp exact video length to seg_dur before muxing speech audio
  vis_dur = probe_duration(seg_visual)
  if abs(vis_dur - seg_dur) > 0.08:
    fitted = WORK_DIR / f"{seg_id}_visual_fit.mp4"
    run_skill_script(
        "fit.py",
        [
            str(seg_visual),
            "--duration", f"{seg_dur:.3f}",
            "--method", "speed" if vis_dur > seg_dur * 0.9 else "trim",
            "--width", str(width),
            "--height", str(height),
            "--fps", str(fps),
            "-o", str(fitted),
            "--overwrite",
            "--json-brief",
        ],
        expect_json=True,
    )
    seg_visual = fitted
  return seg_visual


def build_segment_video(
    seg: dict[str, Any],
    seg_audio: Path,
    seg_dur: float,
    manifest: dict[str, Any],
    rec_report: dict[str, Any],
    reuse_visuals: bool = False,
) -> Path:
  """Render or reuse segment visuals matching seg_dur, then mux cleaned audio."""
  seg_id = seg["id"]
  cached_visual = WORK_DIR / f"{seg_id}_visual.mp4"
  if reuse_visuals and cached_visual.exists() and abs(probe_duration(cached_visual) - seg_dur) <= 0.08:
    seg_visual = cached_visual
  else:
    seg_visual = render_segment_visual(seg, seg_dur, manifest, rec_report)

  seg_av = WORK_DIR / f"{seg_id}_av.mp4"
  run_skill_script(
      "audio.py",
      [
          str(seg_visual),
          "--replace", str(seg_audio),
          "-o", str(seg_av),
          "--overwrite",
          "--json-brief",
      ],
      expect_json=True,
  )
  return seg_av


def format_srt_ts(seconds: float) -> str:
  """Format floating seconds as SRT timestamp HH:MM:SS,mmm."""
  ms_total = max(0, int(round(seconds * 1000)))
  hours, rem = divmod(ms_total, 3_600_000)
  minutes, rem = divmod(rem, 60_000)
  secs, ms = divmod(rem, 1000)
  return f"{hours:02d}:{minutes:02d}:{secs:02d},{ms:03d}"


def wrap_caption_lines(text: str, max_chars: int = 46) -> str:
  """Wrap a Vietnamese subtitle cue into at most 2 readable balanced lines."""
  words = text.split()
  if len(text) <= max_chars or len(words) < 3:
    return text
  best_split = len(words) // 2
  best_diff = math.inf
  for idx in range(1, len(words)):
    left = " ".join(words[:idx])
    right = " ".join(words[idx:])
    diff = abs(len(left) - len(right))
    if diff < best_diff:
      best_diff = diff
      best_split = idx
  return f"{' '.join(words[:best_split])}\n{' '.join(words[best_split:])}"


def write_vietnamese_srt(
    manifest: dict[str, Any],
    seg_timings: list[tuple[dict[str, Any], float]],
    out_srt: Path,
) -> None:
  """Generate UTF-8 (no BOM) Vietnamese .srt distributed by spoken word counts."""
  fade = float(manifest.get("segmentCrossfadeSec", 0.35))
  audio_cfg = manifest.get("audio", {})
  pad_head = float(audio_cfg.get("padHeadSec", 0.35))
  pad_tail = float(audio_cfg.get("padTailSec", 0.45))

  cues: list[str] = []
  cursor = 0.0
  cue_idx = 1

  for idx, (seg, dur) in enumerate(seg_timings):
    start_speech = cursor + pad_head
    end_speech = cursor + dur - pad_tail
    speech_span = max(1.0, end_speech - start_speech)

    lines = list(seg.get("captions", []))
    word_counts = [max(1, len(line.split())) for line in lines]
    total_words = sum(word_counts) or 1

    sub_cursor = start_speech
    for line, wc in zip(lines, word_counts):
      slot = speech_span * (wc / total_words)
      c_start = sub_cursor
      c_end = min(end_speech, sub_cursor + slot - 0.06)
      cues.append(
          f"{cue_idx}\n"
          f"{format_srt_ts(c_start)} --> {format_srt_ts(c_end)}\n"
          f"{wrap_caption_lines(line)}\n"
      )
      cue_idx += 1
      sub_cursor += slot

    overlap = fade if idx < len(seg_timings) - 1 else 0.0
    cursor += dur - overlap

  out_srt.parent.mkdir(parents=True, exist_ok=True)
  out_srt.write_text("\n".join(cues), encoding="utf-8")


def build_final_video(
    preview_silent: bool = False,
    reuse_segments: bool = False,
    reuse_visuals: bool = False,
) -> int:
  """Run complete Phase 2 pipeline (or full silent preview build) and verify compliance."""
  manifest = load_manifest()
  rec_report = load_recording_report()
  OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
  WORK_DIR.mkdir(parents=True, exist_ok=True)

  audio_cfg = manifest["audio"]
  sample_rate = int(audio_cfg.get("sampleRate", 48000))
  seg_timings: list[tuple[dict[str, Any], float]] = []
  seg_videos: list[Path] = []
  prepared_audio: list[tuple[dict[str, Any], Path, float]] = []

  if preview_silent:
    print("[1/5] Generating exact silent tracks for full end-to-end visual preview...")
    for seg in manifest["segments"]:
      dur = float(seg["targetSeconds"])
      silent_wav = WORK_DIR / f"{seg['id']}_preview_silent.wav"
      write_silence_wav(silent_wav, dur, sample_rate)
      prepared_audio.append((seg, silent_wav, dur))
      seg_timings.append((seg, dur))
      print(f"  - {seg['id']} (silent preview) -> {dur:.2f}s")
  else:
    missing_audio = [s["id"] for s in manifest["segments"] if find_segment_audio(s["id"]) is None]
    if missing_audio:
      print(
          f"ERROR: Missing voiceover audio files in {AUDIO_DIR} for: {', '.join(missing_audio)}",
          file=sys.stderr,
      )
      return 1

    print("[1/5] Cleaning & normalizing author voiceovers (-14 LUFS)...")
    for seg in manifest["segments"]:
      raw_audio = find_segment_audio(seg["id"])
      assert raw_audio is not None
      norm_wav, dur = prepare_segment_audio(raw_audio, seg["id"], audio_cfg)
      prepared_audio.append((seg, norm_wav, dur))
      seg_timings.append((seg, dur))
      print(f"  - {seg['id']} ({raw_audio.name}) -> {dur:.2f}s")

  fade = float(manifest.get("segmentCrossfadeSec", 0.35))
  projected = sum(d for _, _, d in prepared_audio) - fade * max(0, len(prepared_audio) - 1)
  print(f"Projected final runtime: {projected:.2f}s ({projected / 60.0:.2f} min)")
  if projected > float(manifest.get("maxDurationSeconds", 600)):
    print(
        f"WARNING: Projected duration {projected:.1f}s exceeds conference limit 600s!",
        file=sys.stderr,
    )

  print("[2/5] Rendering & retiming slides + live Playwright demos per segment...")
  for seg, norm_wav, dur in prepared_audio:
    cached_seg = WORK_DIR / f"{seg['id']}_av.mp4"
    if reuse_segments and cached_seg.exists():
      seg_av = cached_seg
      print(f"  - Reusing existing {seg_av.name}")
    else:
      seg_av = build_segment_video(seg, norm_wav, dur, manifest, rec_report, reuse_visuals=reuse_visuals)
      print(f"  - Built {seg_av.name}")
    seg_videos.append(seg_av)

  print("[3/5] Joining 8 segments with smooth 0.35s crossfades...")
  joined_path = WORK_DIR / ("ssrc_preview_joined.mp4" if preview_silent else "ssrc_joined.mp4")
  join_args = [
      *[str(p) for p in seg_videos],
      "--transition", "fade",
      "--duration", f"{fade:.3f}",
      "--width", str(manifest["width"]),
      "--height", str(manifest["height"]),
      "--fps", str(manifest["targetFps"]),
      "--sample-rate", str(sample_rate),
      "--channels", "2",
      "-o", str(joined_path),
      "--overwrite",
      "--json-brief",
  ]
  if preview_silent:
    silent_indices = ",".join(str(i + 1) for i in range(len(seg_videos)))
    join_args.extend(["--allow-silent", silent_indices])
  run_skill_script("join.py", join_args, expect_json=True)

  print("[4/5] Exporting YouTube 1080p master & Vietnamese .srt subtitles...")
  out_base = manifest["outputBasename"]
  suffix = "_PREVIEW_SILENT" if preview_silent else ""
  final_mp4 = OUTPUT_DIR / f"{out_base}{suffix}.mp4"
  final_srt = OUTPUT_DIR / f"{out_base}{suffix}.vi.srt"
  run_skill_script(
      "export.py",
      [
          str(joined_path),
          "--preset", "youtube",
          # Speech segments are linearly calibrated by clean_voice_audio.py; never re-run dynamic loudnorm.
          "--no-normalize",
          "-o", str(final_mp4),
          "--overwrite",
          "--json-brief",
      ],
      expect_json=True,
  )
  write_vietnamese_srt(manifest, seg_timings, final_srt)

  print("[5/5] Running YouTube compliance check & contact sheet visual QC...")
  check_args = [
      str(final_mp4),
      "--platform", "youtube",
      "--max-duration", str(manifest.get("maxDurationSeconds", 600)),
      "--json",
  ]
  if preview_silent:
    check_args.append("--no-loudness")
    proc_chk = subprocess.run(
        [sys.executable, str(FFMPEG_SKILL_DIR / "check.py"), *check_args],
        cwd=str(REPO_ROOT),
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        check=False,
    )
    check_res = json.loads(proc_chk.stdout.strip())
    non_audio_fails = [
        c for c in check_res.get("checks", [])
        if c.get("status") == "FAIL" and c.get("check") != "audio"
    ]
    if non_audio_fails:
      raise RuntimeError(f"check.py failed non-audio checks in preview: {non_audio_fails}")
  else:
    check_res = run_skill_script("check.py", check_args, expect_json=True)
  sheet_path = OUTPUT_DIR / ("contact_sheet_preview.png" if preview_silent else "contact_sheet_final.png")
  run_skill_script(
      "look.py",
      [
          str(final_mp4),
          "--tiles", "4x4",
          "--width", "1920",
          "-o", str(sheet_path),
          "--overwrite",
      ],
      expect_json=False,
  )

  print(json.dumps({
      "mode": "preview_silent" if preview_silent else "final_voice",
      "finalMp4": str(final_mp4),
      "finalSrt": str(final_srt),
      "contactSheet": str(sheet_path),
      "durationSeconds": probe_duration(final_mp4),
      "checkStatus": check_res.get("status") if isinstance(check_res, dict) else check_res,
  }, indent=2, ensure_ascii=False))
  return 0


def parse_args() -> argparse.Namespace:
  parser = argparse.ArgumentParser(description="Build UniChat SSRC-II'2026 presentation video.")
  parser.add_argument(
      "--check-assets",
      action="store_true",
      help="Verify slides, demo clips, tools, and audio presence without rendering.",
  )
  parser.add_argument(
      "--preview-silent",
      action="store_true",
      help="Build a full ~8-minute silent YouTube MP4 + .srt preview using manifest target durations.",
  )
  parser.add_argument(
      "--reuse-segments",
      action="store_true",
      help="Reuse already built work/segXX_av.mp4 files instead of re-encoding segments.",
  )
  parser.add_argument(
      "--reuse-visuals",
      action="store_true",
      help="Reuse existing work/segXX_visual.mp4 tracks when duration already matches segXX_norm.wav.",
  )
  return parser.parse_args()


def main() -> int:
  args = parse_args()
  if args.check_assets:
    return check_assets()
  return build_final_video(
      preview_silent=bool(args.preview_silent),
      reuse_segments=bool(args.reuse_segments),
      reuse_visuals=bool(args.reuse_visuals),
  )


if __name__ == "__main__":
  raise SystemExit(main())

