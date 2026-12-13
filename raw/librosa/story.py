"""Librosa story: the same mini Roblox tale, where every visual event is timed
by librosa analysis of generated music (beat_track for cuts/pulses, chroma for
sky colour) and the voice lines (edge-tts wavs in raw/librosa/voice/).
Renders a PNG frame sequence at 12fps for ffmpeg to encode.
"""
import colorsys
import os
import textwrap

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib import font_manager as fm
from matplotlib.patches import FancyBboxPatch, Rectangle
import numpy as np
import soundfile as sf

SR = 22050
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(HERE, "out")
FRAMES = os.path.join(OUT, "frames")
os.makedirs(FRAMES, exist_ok=True)
for fname in ("Anton-Regular.ttf",):
    p = os.path.join(ROOT, "assets", fname)
    if os.path.exists(p):
        fm.fontManager.addfont(p)
plt.rcParams["font.family"] = "Anton"

import librosa  # noqa: E402

lines = [ln.strip() for ln in open(os.path.join(HERE, "lines.txt")) if ln.strip()]

# --- voice bed: concat line wavs with small gaps, remember each line's span ---
segs, spans, cursor = [], [], 0.0
for i, _line in enumerate(lines):
    y, _ = librosa.load(os.path.join(HERE, "voice", f"line{i}.wav"), sr=SR, mono=True)
    segs.append(y)
    spans.append((cursor, cursor + len(y) / SR))
    cursor += len(y) / SR
    gap = np.zeros(int(0.35 * SR), dtype=np.float32)
    segs.append(gap)
    cursor += 0.35
voice = np.concatenate(segs).astype(np.float32)
total_dur = len(voice) / SR
sf.write(os.path.join(OUT, "voice_full.wav"), voice, SR)

# --- music bed: Am–F–C–G pad + pluck melody at 112 BPM, length of the voice ---
bpm = 112.0
beat_dur = 60.0 / bpm
chords = [[220.0, 261.6, 329.6], [174.6, 220.0, 261.6], [196.0, 261.6, 392.0], [196.0, 246.9, 392.0]]
melody = [440.0, 523.3, 659.3, 523.3, 440.0, 349.2, 440.0, 523.3]
music = np.zeros(int(total_dur * SR), dtype=np.float32)
n_beats = int(total_dur / beat_dur) + 1
for b in range(n_beats):
    t0 = int(b * beat_dur * SR)
    chord = chords[(b // 2) % len(chords)]
    seg_len = int(beat_dur * 2 * SR)
    tt = np.arange(seg_len) / SR
    pad = sum(np.sin(2 * np.pi * f * tt) for f in chord) / len(chord) * 0.16 * np.minimum(1, tt * 4) * np.exp(-tt * 0.6)
    pluck_f = melody[b % len(melody)]
    pluck = 0.22 * np.sin(2 * np.pi * pluck_f * tt) * np.exp(-tt * 6)
    end = min(len(music), t0 + seg_len)
    music[t0:end] += (pad + pluck)[: end - t0]
sf.write(os.path.join(OUT, "music.wav"), music, SR)

# --- librosa drives the picture ---
tempo_arr, beat_frames = librosa.beat.beat_track(y=music, sr=SR, units="time")
tempo = float(np.asarray(tempo_arr).ravel()[0]) if np.size(tempo_arr) else bpm
beat_times = [float(b) for b in np.atleast_1d(beat_frames)]
chroma = librosa.feature.chroma_cqt(y=music, sr=SR)
hop = 512
frame_times = librosa.times_like(chroma, sr=SR, hop_length=hop)


def nearest_beat(t):
    return min(beat_times, key=lambda b: abs(b - t)) if beat_times else t


def sky_color(t):
    idx = int(np.argmin(np.abs(frame_times - t))) if len(frame_times) else 0
    pitch = int(np.argmax(chroma[:, idx])) if chroma.size else 0
    hue = (pitch / 12.0 + 0.58) % 1.0  # rotate chroma circle into sky hues
    r, g, b = colorsys.hsv_to_rgb(hue, 0.45, 0.92)
    return (r, g, b)


# event times snapped to beats (librosa-timed story beats)
tile_land_t = nearest_beat(spans[1][0] + (spans[1][1] - spans[1][0]) * 0.55)
chest_t = nearest_beat(spans[2][0] + 0.1)
twist_t = nearest_beat(spans[3][0] + 0.1)

FPS = 12
N = int(total_dur * FPS)
fig, ax = plt.subplots(figsize=(9, 16))
ax.set_xlim(0, 9)
ax.set_ylim(0, 11)
ax.axis("off")

for f in range(N):
    t = f / FPS
    ax.clear()
    ax.set_xlim(0, 9)
    ax.set_ylim(0, 11)
    ax.axis("off")
    sky = sky_color(t)
    ax.add_patch(Rectangle((0, 0), 9, 16, color=sky))
    ax.add_patch(Rectangle((0, 0), 9, 3.2, color="#79b457"))
    ax.add_patch(Rectangle((0, 3.2), 9, 0.5, color="#d9d2c3"))
    # beat proximity pulse for the keeper
    pulse = 1.04 if beat_times and min(abs(b - t) for b in beat_times) < 0.5 / FPS else 1.0

    def person(cx, body_c, hat, s=1.0):
        w, h = 1.15 * s, 1.7 * s
        y0 = 3.7
        ax.add_patch(FancyBboxPatch((cx - w / 2, y0), w, h, boxstyle="round,pad=0.02,rounding_size=0.12", color=body_c))
        ax.add_patch(Rectangle((cx - 0.42 * s, y0 + h + 0.05), 0.84 * s, 0.84 * s, color="#f0b98a"))
        ax.plot([cx - 0.18 * s, cx + 0.18 * s], [y0 + h + 0.45 * s, y0 + h + 0.45 * s], "o", color="#241a12", markersize=3.5 * s)
        if hat == "tophat":
            ax.add_patch(Rectangle((cx - 0.65 * s, y0 + h + 0.92 * s), 1.3 * s, 0.1 * s, color="#1f1a17"))
            ax.add_patch(Rectangle((cx - 0.4 * s, y0 + h + 1.0 * s), 0.8 * s, 0.7 * s, color="#1f1a17"))
            ax.add_patch(Rectangle((cx - 0.4 * s, y0 + h + 1.0 * s), 0.8 * s, 0.14 * s, color="#c9a227"))
        else:
            ax.add_patch(Rectangle((cx - 0.45 * s, y0 + h + 0.85 * s), 0.9 * s, 0.22 * s, color="#2f4a6b"))
            ax.add_patch(Rectangle((cx + 0.1 * s, y0 + h + 0.78 * s), 0.7 * s, 0.08 * s, color="#2f4a6b"))

    person(2.0, "#2a2a33", "tophat", s=1.9 * pulse)
    person(6.8, "#2f4a6b", "cap", s=1.9)
    # falling tile
    if t < spans[1][1] + 0.4:
        ty = 11.5 - max(0.0, (t - spans[1][0])) * 9.0
        ty = max(3.85, ty)
        ax.add_patch(Rectangle((4.1, ty), 0.85, 0.22, angle=min(160, (t - spans[1][0]) * 220) if t > spans[1][0] else 0, color="#b5563f"))
    # chest appears on its beat, then slides to the keeper at the twist
    if t >= chest_t:
        slide = 0.0 if t < twist_t else min(1.0, (t - twist_t) / 0.8)
        cx = 4.5 + (2.9 - 4.5) * slide
        pop = 1.0 if t < twist_t else 1.0
        ax.add_patch(FancyBboxPatch((cx - 0.75 * pop, 3.75), 1.5 * pop, 0.95 * pop, boxstyle="round,pad=0.02,rounding_size=0.08", color="#f2b632"))
        ax.add_patch(Rectangle((cx - 0.78 * pop, 4.62 * pop - 0.05), 1.56 * pop, 0.24 * pop, color="#ffd25e"))
    # caption for the current line
    cur = next((ln for (a, b), ln in zip(spans, lines) if a - 0.35 <= t <= b + 0.35), "")
    if cur:
        ax.text(4.5, 1.55, "\n".join(textwrap.wrap(cur.upper(), 26)), ha="center", va="center",
                fontsize=21, color="white", fontweight="bold",
                bbox=dict(boxstyle="round,pad=0.35", fc=(0, 0, 0, 0.45), ec="none"))
    fig.savefig(os.path.join(FRAMES, f"f_{f:04d}.png"), dpi=100)
    if f % 24 == 0:
        print(f"frame {f}/{N} t={t:.1f}s tempo={tempo:.0f}")

with open(os.path.join(OUT, "report.txt"), "w") as fh:
    fh.write("\n".join([
        "LIBROSA STORY ANALYSIS (stock defaults)",
        f"tempo_bpm: {tempo:.1f} (intended 112)",
        f"beats: {len(beat_times)}",
        f"tile_lands_at: {tile_land_t:.2f}s (beat-snapped)",
        f"chest_at: {chest_t:.2f}s, twist_at: {twist_t:.2f}s",
        f"duration_s: {total_dur:.2f}",
    ]) + "\n")
print("WROTE frames:", N, "tempo:", tempo)
