"""Raw Librosa run: synthesise a short melody, then analyse it with stock
librosa (beat track, chroma, RMS, mel spectrogram). No tuning: every number
below is whatever librosa's defaults produce. Outputs PNG plots + report.txt.
"""
import os

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import soundfile as sf

SR = 22050
OUT = os.path.join(os.path.dirname(__file__), "out")
os.makedirs(OUT, exist_ok=True)

# --- a simple generated melody (C major arpeggio-ish, 120 BPM eighth notes) ---
notes = [261.6, 329.6, 392.0, 523.3, 392.0, 329.6, 261.6, 329.6,
         293.7, 370.0, 440.0, 587.3, 440.0, 370.0, 293.7, 440.0]
note_dur = 0.25
wav = []
for f in notes:
    t = np.linspace(0, note_dur, int(SR * note_dur), endpoint=False)
    env = np.exp(-3 * t)
    wav.append(0.6 * env * np.sin(2 * np.pi * f * t) + 0.2 * env * np.sin(2 * np.pi * f * 2 * t))
audio = np.concatenate(wav).astype(np.float32)
src = os.path.join(OUT, "melody.wav")
sf.write(src, audio, SR)

# --- stock librosa analysis ---
import librosa  # noqa: E402

y, sr = librosa.load(src, sr=SR)
tempo_arr, beats = librosa.beat.beat_track(y=y, sr=sr, units="time")
tempo = float(np.asarray(tempo_arr).ravel()[0])
beat_times = librosa.frames_to_time(beats, sr=sr)
chroma = librosa.feature.chroma_cqt(y=y, sr=sr)
rms = librosa.feature.rms(y=y)[0]
mel = librosa.feature.melspectrogram(y=y, sr=sr, n_mels=64)
mel_db = librosa.power_to_db(mel, ref=np.max)
pitch_names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
dominant = pitch_names[int(np.argmax(chroma.mean(axis=1)))]

times = librosa.times_like(rms, sr=sr, hop_length=512)
fig, axes = plt.subplots(3, 1, figsize=(12, 9))
librosa.display.waveshow(y, sr=sr, ax=axes[0])
axes[0].vlines(beat_times, -1, 1, color="red", alpha=0.5, label="beats")
axes[0].set_title(f"Waveform + beat_track (tempo={tempo:.1f} BPM)")
axes[0].legend()
img = axes[1].imshow(chroma, aspect="auto", origin="lower", cmap="magma",
                     extent=[0, librosa.get_duration(y=y, sr=sr), 0, 12], interpolation="nearest")
axes[1].set_title(f"Chroma (dominant pitch class: {dominant})")
axes[1].set_yticks(range(12), pitch_names)
fig.colorbar(img, ax=axes[1])
img2 = axes[2].imshow(mel_db, aspect="auto", origin="lower", cmap="viridis",
                      extent=[0, librosa.get_duration(y=y, sr=sr), 0, 64])
axes[2].set_title("Mel spectrogram (dB)")
fig.colorbar(img2, ax=axes[2])
fig.tight_layout()
plot_path = os.path.join(OUT, "librosa_analysis.png")
fig.savefig(plot_path, dpi=110)

report = "\n".join([
    "RAW LIBROSA ANALYSIS (stock defaults, untuned)",
    f"source:       melody.wav (synthesised, 16 eighth-notes at 120 BPM intended)",
    f"sample_rate:  {sr}",
    f"duration_s:   {librosa.get_duration(y=y, sr=sr):.2f}",
    f"tempo_bpm:    {tempo:.1f} (librosa.beat.beat_track)",
    f"beat_count:   {len(beat_times)}",
    f"beats_s:      {[round(float(b), 2) for b in beat_times]}",
    f"dominant_pc:  {dominant}",
    f"rms_mean:     {float(rms.mean()):.4f}",
    f"rms_max:      {float(rms.max()):.4f}",
    f"chroma_mean:  {[round(float(v), 3) for v in chroma.mean(axis=1)]}",
])
with open(os.path.join(OUT, "report.txt"), "w") as fh:
    fh.write(report + "\n")
print(report)
print("WROTE", plot_path)
