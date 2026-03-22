#!/usr/bin/env python3
"""
Speaker Diarization Script — pyannote.audio
Аудио файлыг speaker-ээр ялгаж, JSON үр дүн гаргана.

Ажиллуулах:
  python3 diarize.py <audio_file> [--speakers 2] [--hf-token TOKEN]

Шаардлага:
  pip install pyannote.audio torch torchaudio

Гаралт (stdout JSON):
  {
    "segments": [
      {"start": 0.0, "end": 5.2, "speaker": "SPEAKER_00"},
      {"start": 5.5, "end": 12.1, "speaker": "SPEAKER_01"},
      ...
    ],
    "num_speakers": 2
  }
"""

import sys
import json
import argparse
import os

def main():
    parser = argparse.ArgumentParser(description="Speaker Diarization with pyannote.audio")
    parser.add_argument("audio", help="Аудио файлын зам")
    parser.add_argument("--speakers", type=int, default=2, help="Нийт ярьж буй хүний тоо (default: 2 — багш+сурагч)")
    parser.add_argument("--min-speakers", type=int, default=None, help="Хамгийн бага speaker тоо")
    parser.add_argument("--max-speakers", type=int, default=None, help="Хамгийн их speaker тоо")
    parser.add_argument("--hf-token", type=str, default=None, help="HuggingFace access token")
    parser.add_argument("--output", type=str, default=None, help="JSON гаралтын файл (default: stdout)")
    parser.add_argument("--device", type=str, default="auto", help="cpu, cuda, mps, auto")
    args = parser.parse_args()

    if not os.path.exists(args.audio):
        print(json.dumps({"error": f"Файл олдсонгүй: {args.audio}"}))
        sys.exit(1)

    # HuggingFace token
    hf_token = args.hf_token or os.environ.get("HF_TOKEN", "")
    if not hf_token:
        print(json.dumps({"error": "HF_TOKEN тохируулаагүй. --hf-token эсвэл HF_TOKEN env var ашиглана уу"}))
        sys.exit(1)

    try:
        import torch
        from pyannote.audio import Pipeline

        # Device сонгох
        if args.device == "auto":
            if torch.cuda.is_available():
                device = torch.device("cuda")
            elif hasattr(torch.backends, "mps") and torch.backends.mps.is_available():
                device = torch.device("mps")
            else:
                device = torch.device("cpu")
        else:
            device = torch.device(args.device)

        print(f"[diarize] Device: {device}", file=sys.stderr)
        print(f"[diarize] Loading pyannote pipeline...", file=sys.stderr)

        pipeline = Pipeline.from_pretrained(
            "pyannote/speaker-diarization-3.1",
            token=hf_token
        )
        pipeline.to(device)

        print(f"[diarize] Diarization эхэлж байна: {args.audio}", file=sys.stderr)

        # Diarization параметрүүд
        params = {}
        if args.speakers:
            params["num_speakers"] = args.speakers
        if args.min_speakers:
            params["min_speakers"] = args.min_speakers
        if args.max_speakers:
            params["max_speakers"] = args.max_speakers

        diarization = pipeline(args.audio, **params)

        # Үр дүнг JSON болгох
        segments = []
        for turn, _, speaker in diarization.itertracks(yield_label=True):
            segments.append({
                "start": round(turn.start, 2),
                "end": round(turn.end, 2),
                "speaker": speaker,
                "duration": round(turn.end - turn.start, 2),
            })

        # Speaker-үүдийг ярьсан хугацаагаар эрэмбэлж,
        # хамгийн их ярьсан нь SPEAKER_00 (багш) гэж тооцох
        speaker_durations = {}
        for seg in segments:
            speaker_durations[seg["speaker"]] = speaker_durations.get(seg["speaker"], 0) + seg["duration"]

        sorted_speakers = sorted(speaker_durations.items(), key=lambda x: -x[1])
        speaker_map = {}
        for i, (spk, dur) in enumerate(sorted_speakers):
            speaker_map[spk] = f"SPEAKER_{i:02d}"

        # Хамгийн их ярьсан = SPEAKER_00 = Багш (T)
        for seg in segments:
            seg["speaker"] = speaker_map[seg["speaker"]]

        result = {
            "segments": segments,
            "num_speakers": len(speaker_durations),
            "speaker_durations": {speaker_map[k]: round(v, 2) for k, v in sorted_speakers},
            "total_duration": round(segments[-1]["end"], 2) if segments else 0,
        }

        print(f"[diarize] Дууслаа! {len(segments)} segment, {len(speaker_durations)} speaker", file=sys.stderr)

        output_json = json.dumps(result, ensure_ascii=False, indent=2)

        if args.output:
            with open(args.output, "w", encoding="utf-8") as f:
                f.write(output_json)
            print(f"[diarize] Файлд хадгаллаа: {args.output}", file=sys.stderr)
        else:
            print(output_json)

    except ImportError as e:
        print(json.dumps({"error": f"Package суулгаагүй: {e}. pip install pyannote.audio torch torchaudio"}))
        sys.exit(1)
    except Exception as e:
        print(json.dumps({"error": str(e)}))
        sys.exit(1)

if __name__ == "__main__":
    main()
