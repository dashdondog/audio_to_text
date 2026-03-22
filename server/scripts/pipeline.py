#!/usr/bin/env python3
"""
Pipeline: Chimege STT-Long + pyannote Diarization
1. Chimege /stt-long API-р бүтэн аудиог бичвэр болгоно (1 удаа л дуудна!)
2. pyannote.audio-р speaker diarization хийнэ
3. Timestamp-аар нэгтгэж багш/сурагч ялгана
4. Excel-д бэлэн JSON үүсгэнэ

Ажиллуулах:
  python3 pipeline.py <audio_file> --hf-token HF_TOKEN --chimege-token CHIMEGE_TOKEN
"""

import sys
import json
import argparse
import os
import time
import urllib.request
import urllib.error
import re


def format_time(seconds):
    m = int(seconds // 60)
    s = int(seconds % 60)
    return f"{m:02d}:{s:02d}"


def chimege_stt_long(audio_path, token):
    """Chimege /stt-long: бүтэн аудиог 1 удаа бичвэр болгох"""
    print("  ⬆️ Аудио upload хийж байна...", file=sys.stderr)

    with open(audio_path, "rb") as f:
        audio_data = f.read()

    print(f"  📦 Файл хэмжээ: {len(audio_data) / 1024 / 1024:.1f} MB", file=sys.stderr)

    req = urllib.request.Request(
        "https://api.chimege.com/v1.2/stt-long",
        data=audio_data
    )
    req.add_header("Content-Type", "application/octet-stream")
    req.add_header("Token", token)

    try:
        resp = urllib.request.urlopen(req, timeout=600)
        data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="ignore")[:200]
        print(f"  ❌ Upload алдаа HTTP {e.code}: {body}", file=sys.stderr)
        return None, 0
    except Exception as e:
        print(f"  ❌ Upload алдаа: {e}", file=sys.stderr)
        return None, 0

    uuid = data.get("uuid", "")
    duration = data.get("duration", 0)

    if not uuid:
        print(f"  ❌ UUID авч чадсангүй: {data}", file=sys.stderr)
        return None, 0

    print(f"  ✅ Upload амжилттай! UUID: {uuid}, Duration: {duration}s", file=sys.stderr)

    # Polling
    print("  ⏳ Бичвэр бэлэн болохыг хүлээж байна...", file=sys.stderr)

    for attempt in range(1, 601):
        time.sleep(2)

        poll_req = urllib.request.Request(
            "https://api.chimege.com/v1.2/stt-long-transcript"
        )
        poll_req.add_header("Token", token)
        poll_req.add_header("UUID", uuid)

        try:
            poll_resp = urllib.request.urlopen(poll_req, timeout=30)
            poll_data = json.loads(poll_resp.read().decode("utf-8"))
        except Exception as e:
            if attempt % 10 == 0:
                print(f"  ⚠️ Polling #{attempt} алдаа: {e}", file=sys.stderr)
            continue

        result = poll_data[0] if isinstance(poll_data, list) else poll_data

        if result.get("done"):
            text = result.get("transcription", "")
            dur = result.get("duration", duration)
            print(f"  ✅ Бичвэр бэлэн! ({attempt} polling, {len(text)} тэмдэгт)", file=sys.stderr)
            return text, dur

        if attempt % 15 == 0:
            print(f"  ⏳ Polling #{attempt}... хүлээж байна", file=sys.stderr)

    print("  ❌ Хугацаа хэтэрлээ (20 мин)", file=sys.stderr)
    return None, 0


def run_diarization(audio_path, hf_token, num_speakers, device_name):
    """pyannote.audio-р speaker diarization"""
    import torch
    import torchaudio
    from pyannote.audio import Pipeline

    if device_name == "auto":
        if torch.cuda.is_available():
            device = torch.device("cuda")
        elif hasattr(torch.backends, "mps") and torch.backends.mps.is_available():
            device = torch.device("mps")
        else:
            device = torch.device("cpu")
    else:
        device = torch.device(device_name)

    print(f"  Device: {device}", file=sys.stderr)

    pipeline = Pipeline.from_pretrained(
        "pyannote/speaker-diarization-3.1",
        token=hf_token
    )
    pipeline.to(device)

    waveform, sample_rate = torchaudio.load(audio_path)
    if sample_rate != 16000:
        waveform = torchaudio.transforms.Resample(sample_rate, 16000)(waveform)
        sample_rate = 16000
    if waveform.shape[0] > 1:
        waveform = waveform.mean(dim=0, keepdim=True)

    diarization = pipeline(
        {"waveform": waveform, "sample_rate": sample_rate},
        num_speakers=num_speakers
    )

    segments = []
    if hasattr(diarization, "speaker_diarization"):
        for turn, speaker in diarization.speaker_diarization:
            segments.append({
                "start": round(turn.start, 2),
                "end": round(turn.end, 2),
                "speaker": speaker,
            })
    else:
        for turn, _, speaker in diarization.itertracks(yield_label=True):
            segments.append({
                "start": round(turn.start, 2),
                "end": round(turn.end, 2),
                "speaker": speaker,
            })

    return segments


def split_text_to_sentences(text, total_duration):
    """Бичвэрийг өгүүлбэрүүдэд хуваагаад timestamp тооцоолно"""
    raw = re.split(r'(?<=[.!?])\s+', text.strip())
    sentences = [s.strip() for s in raw if s.strip()]
    if not sentences:
        return []

    total_words = sum(len(s.split()) for s in sentences)
    if total_words == 0:
        return []

    current_time = 0
    result = []
    for s in sentences:
        wc = len(s.split())
        dur = (wc / total_words) * total_duration
        result.append({
            "text": s,
            "start": round(current_time, 2),
            "end": round(current_time + dur, 2),
            "word_count": wc,
        })
        current_time += dur

    return result


def merge_transcript_diarization(sentences, diar_segments, merge_gap):
    """Өгүүлбэр + diarization = багш/сурагч ялгасан харилцан яриа"""
    # Хамгийн их ярьсан = багш
    speaker_dur = {}
    for seg in diar_segments:
        d = seg["end"] - seg["start"]
        speaker_dur[seg["speaker"]] = speaker_dur.get(seg["speaker"], 0) + d

    sorted_spk = sorted(speaker_dur.items(), key=lambda x: -x[1])
    teacher_id = sorted_spk[0][0] if sorted_spk else None

    dialogues = []
    for i, sent in enumerate(sentences):
        best_speaker = teacher_id
        best_overlap = 0
        for seg in diar_segments:
            ov = max(0, min(sent["end"], seg["end"]) - max(sent["start"], seg["start"]))
            if ov > best_overlap:
                best_overlap = ov
                best_speaker = seg["speaker"]

        role = "T" if best_speaker == teacher_id else "S"
        dialogues.append({
            "num": i + 1,
            "startTime": format_time(sent["start"]),
            "endTime": format_time(sent["end"]),
            "startSec": sent["start"],
            "endSec": sent["end"],
            "speaker": role,
            "text": sent["text"],
            "wordCount": sent["word_count"],
        })

    # Ойролцоо ижил speaker нэгтгэх
    merged = []
    for d in dialogues:
        if merged and merged[-1]["speaker"] == d["speaker"] and (d["startSec"] - merged[-1]["endSec"]) < merge_gap:
            merged[-1]["text"] += " " + d["text"]
            merged[-1]["endTime"] = d["endTime"]
            merged[-1]["endSec"] = d["endSec"]
            merged[-1]["wordCount"] += d["wordCount"]
        else:
            merged.append(dict(d))

    for i, m in enumerate(merged):
        m["num"] = i + 1

    return merged, sorted_spk, teacher_id


def main():
    parser = argparse.ArgumentParser(description="Chimege STT-Long + pyannote Pipeline")
    parser.add_argument("audio", help="Аудио файл")
    parser.add_argument("--speakers", type=int, default=2)
    parser.add_argument("--hf-token", type=str, default=None)
    parser.add_argument("--chimege-token", type=str, default=None)
    parser.add_argument("--output", type=str, default="pipeline_result.json")
    parser.add_argument("--device", type=str, default="auto")
    parser.add_argument("--merge-gap", type=float, default=2.0)
    args = parser.parse_args()

    hf_token = args.hf_token or os.environ.get("HF_TOKEN", "")
    chimege_token = args.chimege_token or os.environ.get("CHIMEGE_TOKEN", "")

    if not hf_token:
        print("❌ HF_TOKEN шаардлагатай", file=sys.stderr); sys.exit(1)
    if not chimege_token:
        print("❌ CHIMEGE_TOKEN шаардлагатай", file=sys.stderr); sys.exit(1)
    if not os.path.exists(args.audio):
        print(f"❌ Файл олдсонгүй: {args.audio}", file=sys.stderr); sys.exit(1)

    file_size = os.path.getsize(args.audio) / 1024 / 1024
    print(f"\n🔬 Pipeline эхэлж байна...", file=sys.stderr)
    print(f"  📁 {args.audio} ({file_size:.1f} MB)", file=sys.stderr)
    print(f"  🔑 Chimege: {chimege_token[:8]}...{chimege_token[-4:]}", file=sys.stderr)
    print(f"  🤗 HF: {hf_token[:8]}...", file=sys.stderr)

    # Step 1: Chimege STT-Long
    print("\n" + "=" * 50, file=sys.stderr)
    print("🎤 Step 1: Chimege STT-Long (бүтэн бичвэр)", file=sys.stderr)
    print("=" * 50, file=sys.stderr)

    text, audio_duration = chimege_stt_long(args.audio, chimege_token)
    if not text:
        print("❌ Бичвэр авч чадсангүй!", file=sys.stderr); sys.exit(1)
    print(f"  📝 {len(text.split())} үг, {audio_duration}s", file=sys.stderr)

    # Step 2: pyannote Diarization
    print("\n" + "=" * 50, file=sys.stderr)
    print("📡 Step 2: Speaker Diarization (pyannote)", file=sys.stderr)
    print("=" * 50, file=sys.stderr)

    diar_segments = run_diarization(args.audio, hf_token, args.speakers, args.device)
    print(f"  ✅ {len(diar_segments)} segment", file=sys.stderr)

    # Step 3: Нэгтгэх
    print("\n" + "=" * 50, file=sys.stderr)
    print("🔗 Step 3: Нэгтгэх", file=sys.stderr)
    print("=" * 50, file=sys.stderr)

    sentences = split_text_to_sentences(text, audio_duration)
    dialogues, sorted_spk, teacher_id = merge_transcript_diarization(
        sentences, diar_segments, args.merge_gap
    )
    print(f"  ✅ {len(dialogues)} харилцан яриа", file=sys.stderr)

    # Статистик
    t_words = sum(d["wordCount"] for d in dialogues if d["speaker"] == "T")
    s_words = sum(d["wordCount"] for d in dialogues if d["speaker"] == "S")
    total = t_words + s_words
    t_turns = sum(1 for d in dialogues if d["speaker"] == "T")
    s_turns = sum(1 for d in dialogues if d["speaker"] == "S")

    qa_list = []
    for i, d in enumerate(dialogues):
        if d["speaker"] == "T" and "?" in d["text"]:
            for j in range(i + 1, min(i + 3, len(dialogues))):
                if dialogues[j]["speaker"] == "S":
                    qa_list.append({
                        "qNum": d["num"], "qTime": d["startTime"], "question": d["text"],
                        "aNum": dialogues[j]["num"], "aTime": dialogues[j]["startTime"], "answer": dialogues[j]["text"],
                    })
                    break

    result = {
        "dialogues": dialogues,
        "qaList": qa_list,
        "summary": {
            "totalDialogues": len(dialogues),
            "teacherTurns": t_turns, "studentTurns": s_turns,
            "teacherWordCount": t_words, "studentWordCount": s_words,
            "teacherPct": round(t_words / total * 100, 1) if total > 0 else 0,
            "studentPct": round(s_words / total * 100, 1) if total > 0 else 0,
            "questionCount": len(qa_list),
            "totalDuration": format_time(audio_duration),
            "speakerDurations": {
                "T": round(sorted_spk[0][1], 1) if sorted_spk else 0,
                "S": round(sum(d for _, d in sorted_spk[1:]), 1) if len(sorted_spk) > 1 else 0,
            },
        },
        "fullText": text,
    }

    with open(args.output, "w", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False, indent=2)

    print(f"\n✅ Бэлэн! {args.output}", file=sys.stderr)
    print(f"   Нийт: {len(dialogues)} харилцан яриа", file=sys.stderr)
    print(f"   Багш: {t_turns} удаа, {t_words} үг ({round(t_words/total*100,1) if total else 0}%)", file=sys.stderr)
    print(f"   Сурагч: {s_turns} удаа, {s_words} үг ({round(s_words/total*100,1) if total else 0}%)", file=sys.stderr)
    print(f"   Асуулт-хариулт: {len(qa_list)}", file=sys.stderr)


if __name__ == "__main__":
    main()