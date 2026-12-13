// Roblox-style mini story in Remotion, using ShotCraft's camera recipes:
// crash-zoom-punch on the keeper intro, pull-back-isolation on the ending.
// Characters are CSS block figures; captions karaoke by word; voice wavs are
// placed per line from voice.json (generated in CI from lines.txt).
import React from 'react';
import {
  AbsoluteFill,
  Audio,
  interpolate,
  random,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import voiceData from './voice.json';

const FPS = 30;
const sec = (s: number) => Math.round(s * FPS);

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

type FaceKind = 'smug' | 'shock' | 'flat' | 'grin' | 'smile';

const Face: React.FC<{ kind: FaceKind; size: number }> = ({ kind, size }) => {
  const eye = (side: number) => (
    <div style={{
      position: 'absolute', width: size * 0.13, height: size * 0.17, borderRadius: '50%',
      background: '#241a12', left: size * (side < 0 ? 0.28 : 0.62), top: size * 0.34,
    }} />
  );
  const mouthStyle: React.CSSProperties = {
    position: 'absolute', left: '50%', transform: 'translateX(-50%)',
    top: size * 0.66, background: '#241a12',
  };
  return (
    <>
      {eye(-1)}{eye(1)}
      {kind === 'shock' && <div style={{ ...mouthStyle, width: size * 0.16, height: size * 0.2, borderRadius: '50%' }} />}
      {kind === 'flat' && <div style={{ ...mouthStyle, width: size * 0.24, height: size * 0.045, borderRadius: 999 }} />}
      {kind === 'smug' && <div style={{ ...mouthStyle, width: size * 0.22, height: size * 0.045, borderRadius: 999, transform: 'translateX(-50%) rotate(-8deg)' }} />}
      {(kind === 'grin' || kind === 'smile') && (
        <div style={{ ...mouthStyle, width: size * 0.3, height: size * 0.16, borderRadius: '0 0 999px 999px', top: size * 0.6 }} />
      )}
    </>
  );
};

const Keeper: React.FC<{ face: FaceKind; point: boolean; scale?: number }> = ({ face, point, scale = 1 }) => (
  <div style={{ width: 300 * scale, height: 520 * scale, position: 'relative' }}>
    <div style={{ position: 'absolute', left: 30 * scale, top: 150 * scale, width: 240 * scale, height: 360 * scale, background: '#2a2a33', borderRadius: 18 * scale }} />
    <div style={{ position: 'absolute', left: 30 * scale, top: 150 * scale, width: 52 * scale, height: 360 * scale, background: '#ffcf3f', borderRadius: 12 * scale }} />
    <div style={{ position: 'absolute', right: 30 * scale, top: 150 * scale, width: 52 * scale, height: 360 * scale, background: '#ffcf3f', borderRadius: 12 * scale }} />
    <div style={{ position: 'absolute', left: 118 * scale, top: 150 * scale, width: 64 * scale, height: 360 * scale, background: '#f7f3e8' }} />
    <div style={{
      position: 'absolute', right: 6 * scale, top: 165 * scale, width: 44 * scale, height: 210 * scale,
      background: '#2a2a33', borderRadius: 12 * scale, transformOrigin: 'top center',
      transform: point ? 'rotate(-128deg)' : 'rotate(6deg)',
    }} />
    <div style={{ position: 'absolute', left: 65 * scale, top: 0, width: 170 * scale, height: 170 * scale, background: '#f0b98a', borderRadius: 14 * scale }}>
      <Face kind={face} size={170 * scale} />
    </div>
    <div style={{ position: 'absolute', left: 45 * scale, top: -58 * scale, width: 210 * scale, height: 62 * scale, background: '#1f1a17', borderRadius: 8 * scale }} />
    <div style={{ position: 'absolute', left: 78 * scale, top: -150 * scale, width: 144 * scale, height: 100 * scale, background: '#1f1a17', borderRadius: 6 * scale }} />
    <div style={{ position: 'absolute', left: 78 * scale, top: -72 * scale, width: 144 * scale, height: 22 * scale, background: '#c9a227' }} />
  </div>
);

const Hero: React.FC<{ face: FaceKind; scale?: number }> = ({ face, scale = 1 }) => (
  <div style={{ width: 280 * scale, height: 480 * scale, position: 'relative' }}>
    <div style={{ position: 'absolute', left: 35 * scale, top: 145 * scale, width: 210 * scale, height: 335 * scale, background: '#2f4a6b', borderRadius: 16 * scale }} />
    <div style={{ position: 'absolute', left: 60 * scale, top: 0, width: 160 * scale, height: 160 * scale, background: '#f1c27d', borderRadius: 12 * scale }}>
      <Face kind={face} size={160 * scale} />
    </div>
    <div style={{ position: 'absolute', left: 48 * scale, top: -16 * scale, width: 184 * scale, height: 44 * scale, background: '#2f4a6b', borderRadius: 8 * scale }} />
    <div style={{ position: 'absolute', left: 150 * scale, top: 8 * scale, width: 110 * scale, height: 20 * scale, background: '#2f4a6b', borderRadius: 999 }} />
  </div>
);

const Captions: React.FC<{ lineIdx: number }> = ({ lineIdx }) => {
  const frame = useVideoConfig().fps ? useCurrentFrame() : 0;
  const line = voiceData.lines[lineIdx];
  const words = line.text.split(' ');
  const startF = sec(line.start);
  const local = frame - startF;
  const active = Math.min(words.length - 1, Math.floor((local / sec(line.dur)) * words.length));
  return (
    <div style={{
      position: 'absolute', bottom: 150, left: 40, right: 40, textAlign: 'center',
      fontFamily: 'Anton, Impact, sans-serif', fontSize: 58, lineHeight: 1.15, color: 'white',
      textShadow: '4px 4px 0 #120d08, -3px -3px 0 #120d08, 3px -3px 0 #120d08, -3px 3px 0 #120d08',
    }}>
      {words.map((w, i) => {
        const wf = (i / words.length) * sec(line.dur);
        const pop = i === active ? 1 + 0.18 * Math.exp(-(local - wf) / 4) : 1;
        return (
          <span key={i} style={{ color: i === active ? '#ffd21f' : 'white', display: 'inline-block', transform: `scale(${pop})`, marginRight: 18 }}>
            {w.toUpperCase()}
          </span>
        );
      })}
    </div>
  );
};

export const RobloxStory: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const lines = voiceData.lines;
  const segIdx = lines.reduce((acc, l, i) => (t >= l.start ? i : acc), 0);
  const seg = lines[segIdx];
  const local = t - seg.start;

  // ShotCraft crash-zoom-punch on the keeper intro: ease-in rush in 8 frames, overshoot settle.
  const crash = interpolate(frame, [0, 8, 18], [1, 1.5, 1.42], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const introScale = segIdx === 0 ? crash : 1.18;
  // ShotCraft pull-back-isolation on the twist segment: ease-out retreat 1.3 -> 1.0.
  const pull = segIdx === 3 ? interpolate(local, [0, seg.dur], [1.3, 1.0], { easing: (v) => 1 - Math.pow(1 - v, 3) }) : 1;
  const sceneScale = introScale * pull;

  // tile fall during segment 1 (starts 0.4s in, lands with a small bounce)
  const fallT = clamp01((local - 0.4) / 1.1);
  const landFrame = segIdx === 1 && local > 1.5;
  const tileY = segIdx === 0 ? -900 : interpolate(fallT * fallT, [0, 1], [-700, 0]);
  const tileRot = segIdx === 0 ? 0 : fallT * 340;

  // chest: pops in during segment 2, slides to the keeper during segment 3
  const chestIn = segIdx >= 2 ? spring({ frame: frame - sec(lines[2].start), fps, config: { damping: 12 } }) : 0;
  const chestSlide = segIdx === 3 ? interpolate(local, [0.2, 1.2], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) : 0;
  const chestX = interpolate(chestSlide, [0, 1], [540, 330]);
  const chestScale = Math.max(0.001, chestIn);

  const keeperFace: FaceKind = segIdx === 0 ? 'smug' : landFrame ? 'shock' : segIdx >= 3 ? 'flat' : 'smug';

  return (
    <AbsoluteFill style={{ background: 'linear-gradient(#3aa3e8, #8fd0f5 55%, #e6f4fb)', overflow: 'hidden' }}>
      {lines.map((l, i) => (
        <Sequence key={i} from={sec(l.start)} durationInFrames={sec(l.dur) + 12}>
          <Audio src={staticFile(`voice/line${i}.wav`)} />
        </Sequence>
      ))}
      <div style={{ position: 'absolute', inset: 0, transform: `scale(${sceneScale})`, transformOrigin: '50% 55%' }}>
        {/* ground */}
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 520, background: '#79b457' }} />
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 430, height: 90, background: '#d9d2c3' }} />
        {/* houses silhouette */}
        <div style={{ position: 'absolute', left: 60, top: 520, width: 340, height: 300, background: '#ffccb3' }} />
        <div style={{ position: 'absolute', left: 40, top: 420, width: 380, height: 120, background: '#3a6280', transform: 'rotate(0deg)', clipPath: 'polygon(0 100%, 50% 0, 100% 100%)' }} />
        <div style={{ position: 'absolute', right: 60, top: 560, width: 320, height: 260, background: '#d6c9f0' }} />
        <div style={{ position: 'absolute', right: 40, top: 460, width: 360, height: 120, background: '#6d5280', clipPath: 'polygon(0 100%, 50% 0, 100% 100%)' }} />
        {/* keeper */}
        <div style={{ position: 'absolute', left: 130, bottom: 430 }}>
          <Keeper face={keeperFace} point={segIdx === 1} scale={1.15} />
        </div>
        {/* hero */}
        <div style={{ position: 'absolute', right: 120, bottom: 430, opacity: segIdx >= 2 ? 1 : 0.25, transform: segIdx >= 2 ? 'none' : 'translateX(260px)' }}>
          <Hero face={segIdx >= 3 ? 'grin' : 'flat'} scale={1.05} />
        </div>
        {/* falling tile */}
        {segIdx >= 1 && (
          <div style={{
            position: 'absolute', left: 470, top: 240, width: 150, height: 36, background: '#b5563f',
            transform: `translateY(${tileY}px) rotate(${tileRot}deg)`,
          }} />
        )}
        {/* chest */}
        {segIdx >= 2 && (
          <div style={{ position: 'absolute', left: chestX - 110, bottom: 430, width: 220, height: 140, transform: `scale(${chestScale})` }}>
            <div style={{ position: 'absolute', inset: 0, background: '#f2b632', borderRadius: 16 }} />
            <div style={{ position: 'absolute', left: 0, right: 0, top: -26, height: 36, background: '#ffd25e', borderRadius: 12 }} />
            <div style={{ position: 'absolute', left: 96, top: 0, bottom: 0, width: 28, background: '#c98f1a' }} />
          </div>
        )}
        {/* confetti burst on the twist (ShotCraft beat accent) */}
        {segIdx === 3 && Array.from({ length: 26 }).map((_, i) => {
          const ang = random('c' + i) * Math.PI * 2;
          const dist = interpolate(local, [0, 1.1], [0, 180 + random('d' + i) * 260], { extrapolateRight: 'clamp' });
          return (
            <div key={i} style={{
              position: 'absolute', left: 330 + Math.cos(ang) * dist, top: 1080 + Math.sin(ang) * dist * 0.6 + local * local * 160,
              width: 22, height: 34, background: ['#ffd21f', '#e8574b', '#4fae62', '#3f8fd2'][i % 4],
              transform: `rotate(${local * 300 * (i % 2 ? 1 : -1) + i * 40}deg)`, opacity: Math.max(0, 1 - local / seg.dur),
            }} />
          );
        })}
      </div>
      <Captions lineIdx={segIdx} />
    </AbsoluteFill>
  );
};
