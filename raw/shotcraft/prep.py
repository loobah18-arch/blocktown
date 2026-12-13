"""Measure generated voice wavs and write remotion/src/voice.json timings."""
import json
import os
import wave

HERE = os.path.dirname(os.path.abspath(__file__))
lines = [ln.strip() for ln in open(os.path.join(HERE, "lines.txt")) if ln.strip()]
out_lines = []
cursor = 0.0
for i, text in enumerate(lines):
    wav = os.path.join(HERE, "remotion", "public", "voice", f"line{i}.wav")
    with wave.open(wav) as w:
        dur = w.getnframes() / float(w.getframerate())
    out_lines.append({"text": text, "start": round(cursor, 3), "dur": round(dur, 3)})
    cursor += dur + 0.35
total = cursor - 0.35 + 0.6
dest = os.path.join(HERE, "remotion", "src", "voice.json")
with open(dest, "w") as fh:
    json.dump({"lines": out_lines, "total": round(total, 3)}, fh, indent=2)
print("voice.json:", total, "s")
