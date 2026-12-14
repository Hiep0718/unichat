#!/usr/bin/env python3
"""Clean author voice recordings with stationary fan-noise MMSE-LSA suppression.

Decodes source audio via ffmpeg, applies gentle zero-phase sub-rumble and
ultrasonic Butterworth filters plus decision-directed Ephraim-Malah MMSE-LSA
spectral suppression tuned for fan hum, pads fade margins, measures LUFS via
loudness.py, and applies constant linear gain + true-peak limiting via audio.py.
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
import wave
from pathlib import Path
from typing import Any

import numpy as np
from scipy.signal import butter, istft, sosfiltfilt, stft
from scipy.special import exp1

SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parents[5]
FFMPEG_SKILL_DIR = REPO_ROOT / ".agents" / "skills" / "ffmpeg-skill" / "scripts"

if str(FFMPEG_SKILL_DIR) not in sys.path:
  sys.path.insert(0, str(FFMPEG_SKILL_DIR))

from _common import require_tool  # noqa: E402


def decode_mono_f32(input_path: Path, sample_rate: int) -> np.ndarray:
  """Decode an audio file into mono float32 PCM at the target sample rate."""
  ffmpeg_bin = require_tool("ffmpeg")
  cmd = [
      ffmpeg_bin, "-v", "error", "-nostdin",
      "-i", str(input_path),
      "-vn", "-ac", "1", "-ar", str(sample_rate), "-f", "f32le", "-",
  ]
  raw = subprocess.check_output(cmd, stderr=subprocess.PIPE)
  return np.frombuffer(raw, dtype=np.float32).copy()


def apply_band_limiting(
    signal: np.ndarray,
    sample_rate: int,
    highpass_hz: float,
    lowpass_hz: float,
) -> np.ndarray:
  """Apply zero-phase high-pass rumble removal and gentle ultrasonic roll-off."""
  out = signal.astype(np.float64, copy=True)
  if highpass_hz > 0:
    sos_hp = butter(4, highpass_hz, btype="highpass", fs=sample_rate, output="sos")
    out = sosfiltfilt(sos_hp, out)
  if 0 < lowpass_hz < sample_rate * 0.45:
    sos_lp = butter(2, lowpass_hz, btype="lowpass", fs=sample_rate, output="sos")
    out = sosfiltfilt(sos_lp, out)
  return out


def estimate_noise_psd(
    freqs: np.ndarray,
    mag2: np.ndarray,
) -> np.ndarray:
  """Estimate stationary noise PSD per frequency bin from quietest speech-band frames."""
  speech_band = (freqs >= 100.0) & (freqs <= 3500.0)
  frame_energy = np.mean(mag2[speech_band, :], axis=0)
  n_quiet = max(min(15, frame_energy.size), int(round(frame_energy.size * 0.15)))
  quiet_idx = np.argpartition(frame_energy, n_quiet - 1)[:n_quiet]
  return np.maximum(np.median(mag2[:, quiet_idx], axis=1), 1e-12)


def mmse_lsa_denoise(
    signal: np.ndarray,
    sample_rate: int,
    over_sub: float,
    gain_floor_db: float,
    dd_alpha: float,
) -> np.ndarray:
  """Suppress stationary fan noise with Ephraim-Malah decision-directed MMSE-LSA."""
  nperseg, noverlap = 2048, 1536
  freqs, _, z_stft = stft(
      signal, fs=sample_rate, window="hann",
      nperseg=nperseg, noverlap=noverlap, boundary="zeros", padded=True,
  )
  mag2 = np.abs(z_stft) ** 2
  noise_psd = np.maximum(over_sub * estimate_noise_psd(freqs, mag2), 1e-12)
  g_min = float(10.0 ** (gain_floor_db / 20.0))
  xi_min = 1e-4

  gains = np.ones_like(mag2, dtype=np.float64)
  prev_post = np.maximum((mag2[:, 0] / noise_psd) - 1.0, xi_min)

  for idx in range(mag2.shape[1]):
    gamma = np.maximum(mag2[:, idx] / noise_psd, 1e-6)
    xi = np.clip(dd_alpha * prev_post + (1.0 - dd_alpha) * np.maximum(gamma - 1.0, 0.0), xi_min, 1e6)
    ratio = xi / (1.0 + xi)
    v_val = np.clip(ratio * gamma, 1e-6, 700.0)
    raw_gain = np.clip(ratio * np.exp(0.5 * exp1(v_val)), g_min, 1.0)
    smooth = raw_gain.copy()
    smooth[1:-1] = 0.2 * raw_gain[:-2] + 0.6 * raw_gain[1:-1] + 0.2 * raw_gain[2:]
    smooth = np.clip(smooth, g_min, 1.0)
    gains[:, idx] = smooth
    prev_post = (smooth ** 2) * gamma

  _, cleaned = istft(
      z_stft * gains, fs=sample_rate, window="hann",
      nperseg=nperseg, noverlap=noverlap, boundary=True,
  )
  return cleaned[: signal.size]


def fade_and_pad(
    signal: np.ndarray,
    sample_rate: int,
    pad_head: float,
    pad_tail: float,
) -> np.ndarray:
  """Apply smooth 25 ms cosine edge fades and prepend/append digital silence margins."""
  out = signal.astype(np.float64, copy=True)
  fade_len = min(out.size // 4, max(1, int(round(0.025 * sample_rate))))
  t_ramp = np.linspace(0.0, np.pi, fade_len, endpoint=True)
  fade_in = 0.5 * (1.0 - np.cos(t_ramp))
  out[:fade_len] *= fade_in
  out[-fade_len:] *= fade_in[::-1]

  head = np.zeros(max(0, int(round(pad_head * sample_rate))), dtype=np.float64)
  tail = np.zeros(max(0, int(round(pad_tail * sample_rate))), dtype=np.float64)
  return np.clip(np.concatenate([head, out, tail]), -0.999, 0.999)


def write_pcm16_wav(path: Path, samples: np.ndarray, sample_rate: int) -> None:
  """Write normalized float audio (-1..1) into a 16-bit PCM WAV file."""
  pcm = np.round(np.clip(samples, -1.0, 1.0) * 32767.0).astype("<i2")
  path.parent.mkdir(parents=True, exist_ok=True)
  with wave.open(str(path), "wb") as wf:
    wf.setnchannels(1)
    wf.setsampwidth(2)
    wf.setframerate(sample_rate)
    wf.writeframes(pcm.tobytes())


def run_skill(script_name: str, args: list[str]) -> dict[str, Any]:
  """Run an ffmpeg-skill script and return parsed JSON output."""
  cmd = [sys.executable, str(FFMPEG_SKILL_DIR / script_name), *args]
  proc = subprocess.run(
      cmd, cwd=str(REPO_ROOT), capture_output=True, text=True,
      encoding="utf-8", errors="replace", check=False,
  )
  if proc.returncode != 0:
    raise RuntimeError(f"{script_name} failed ({proc.returncode}):\n{proc.stderr or proc.stdout}")
  return json.loads(proc.stdout.strip())


def clean_voice_file(
    input_path: Path,
    output_wav: Path,
    sample_rate: int = 48000,
    highpass_hz: float = 85.0,
    lowpass_hz: float = 10500.0,
    over_sub: float = 1.25,
    gain_floor_db: float = -14.0,
    dd_alpha: float = 0.98,
    pad_head: float = 0.35,
    pad_tail: float = 0.45,
    target_lufs: float = -15.0,
    true_peak_db: float = -1.0,
) -> dict[str, Any]:
  """Run the full artifact-free voice cleanup and linear level calibration pipeline."""
  raw = decode_mono_f32(input_path, sample_rate)
  filtered = apply_band_limiting(raw, sample_rate, highpass_hz, lowpass_hz)
  denoised = mmse_lsa_denoise(filtered, sample_rate, over_sub, gain_floor_db, dd_alpha)
  padded = fade_and_pad(denoised, sample_rate, pad_head, pad_tail)

  tmp_wav = output_wav.with_name(f".{output_wav.stem}_tmp_clean.wav")
  try:
    write_pcm16_wav(tmp_wav, padded, sample_rate)
    measured = run_skill("loudness.py", [str(tmp_wav), "--measure-only", "--json-brief"])
    measured_lufs = float(measured["measured"]["input_i"])
    gain_db = max(-6.0, min(4.5, target_lufs - measured_lufs))

    audio_res = run_skill(
        "audio.py",
        [
            str(tmp_wav),
            "--gain", f"{gain_db:.3f}",
            "--limit", "--limit-mode", "true-peak",
            "--limit-ceiling", f"{true_peak_db:.2f}",
            "--limit-attack", "5", "--limit-release", "60",
            "--stereo", "--sample-rate", str(sample_rate),
            "-o", str(output_wav),
            "--overwrite", "--json-brief",
        ],
    )
  finally:
    if tmp_wav.exists():
      tmp_wav.unlink()

  return {
      "input": str(input_path),
      "output": str(output_wav),
      "measuredPreGainLufs": round(measured_lufs, 2),
      "appliedGainDb": round(gain_db, 2),
      "targetLufs": target_lufs,
      "truePeakDb": true_peak_db,
      "duration": float(padded.size / sample_rate),
      "audioStatus": audio_res.get("status"),
  }


def parse_args() -> argparse.Namespace:
  """Parse command-line options for clean_voice_audio.py."""
  parser = argparse.ArgumentParser(description="Artifact-free MMSE-LSA voice cleanup.")
  parser.add_argument("input", type=Path, help="Input audio/video file.")
  parser.add_argument("-o", "--output", type=Path, required=True, help="Output 48kHz stereo WAV.")
  parser.add_argument("--sample-rate", type=int, default=48000)
  parser.add_argument("--highpass", type=float, default=85.0)
  parser.add_argument("--lowpass", type=float, default=10500.0)
  parser.add_argument("--over-sub", type=float, default=1.25)
  parser.add_argument("--gain-floor-db", type=float, default=-14.0)
  parser.add_argument("--dd-alpha", type=float, default=0.98)
  parser.add_argument("--pad-head", type=float, default=0.35)
  parser.add_argument("--pad-tail", type=float, default=0.45)
  parser.add_argument("--target-lufs", type=float, default=-15.0)
  parser.add_argument("--true-peak", type=float, default=-1.0)
  return parser.parse_args()


def main() -> int:
  args = parse_args()
  result = clean_voice_file(
      input_path=args.input.resolve(),
      output_wav=args.output.resolve(),
      sample_rate=args.sample_rate,
      highpass_hz=args.highpass,
      lowpass_hz=args.lowpass,
      over_sub=args.over_sub,
      gain_floor_db=args.gain_floor_db,
      dd_alpha=args.dd_alpha,
      pad_head=args.pad_head,
      pad_tail=args.pad_tail,
      target_lufs=args.target_lufs,
      true_peak_db=args.true_peak,
  )
  print(json.dumps(result, indent=2, ensure_ascii=False))
  return 0


if __name__ == "__main__":
  raise SystemExit(main())

