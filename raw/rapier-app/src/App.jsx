// Roblox-style mini story with Rapier physics:
//   0.0s keeper intro (camera crash-orbit during the first seconds)
//   3.0s a tile (physics box) drops and lands — the keeper claims the ground
//   6.5s the hero jumps in and an empty chest thumps down (physics)
//   9.5s the chest slides to the keeper — by his own rule, it is his
// Captions are a DOM overlay updated from the same clock; voice is muxed after capture.
import { Canvas, useFrame } from '@react-three/fiber';
import { Physics, RigidBody } from '@react-three/rapier';
import { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';

const LINES = [
  'In this town, anything that hits the ground belongs to Mister Buck.',
  'Then, a roof tile fell. Right in front of him.',
  'So I put an empty chest on the ground.',
  'By his own rule, it was his. He got nothing.',
];
const STARTS = [0, 3.0, 6.5, 9.5];

function faceTexture(kind) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#241a12';
  const eye = (ex) => {
    x.beginPath();
    x.ellipse(ex, 118, 17, 22, 0, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = '#fff';
    x.beginPath();
    x.arc(ex - 6, 110, 5, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = '#241a12';
  };
  eye(84);
  eye(172);
  x.lineWidth = 12;
  x.lineCap = 'round';
  if (kind === 'smug') {
    x.beginPath(); x.moveTo(60, 96); x.lineTo(108, 92); x.stroke();
    x.beginPath(); x.moveTo(96, 188); x.quadraticCurveTo(132, 214, 166, 180); x.stroke();
  } else if (kind === 'shock') {
    x.beginPath(); x.ellipse(128, 196, 20, 26, 0, 0, Math.PI * 2); x.fill();
  } else if (kind === 'grin') {
    x.beginPath(); x.moveTo(88, 172); x.quadraticCurveTo(128, 232, 168, 172);
    x.quadraticCurveTo(128, 196, 88, 172); x.fill();
  } else {
    x.beginPath(); x.moveTo(100, 190); x.lineTo(156, 190); x.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function Person({ position, body, skin, hat, face, jumpAt = null, point = false }) {
  const faceTex = useMemo(() => faceTexture(face), [face]);
  const group = useRef();
  useFrame((state) => {
    if (!group.current) return;
    const t = state.clock.elapsedTime;
    let y = 0;
    if (jumpAt !== null && t >= jumpAt && t < jumpAt + 0.9) {
      y = Math.sin(((t - jumpAt) / 0.9) * Math.PI) * 0.9;
    }
    group.current.position.y = y;
  });
  return (
    <group ref={group} position={position}>
      <mesh castShadow position={[0, 0.95, 0]}>
        <boxGeometry args={[0.92, 0.95, 0.44]} />
        <meshStandardMaterial color={body} roughness={0.8} />
      </mesh>
      <mesh castShadow position={[0, 1.75, 0]}>
        <boxGeometry args={[0.66, 0.66, 0.66]} />
        <meshStandardMaterial color={skin} roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.75, 0.335]}>
        <planeGeometry args={[0.62, 0.62]} />
        <meshBasicMaterial map={faceTex} transparent />
      </mesh>
      {hat === 'tophat' && (
        <>
          <mesh castShadow position={[0, 2.12, 0]}>
            <cylinderGeometry args={[0.52, 0.52, 0.06, 20]} />
            <meshStandardMaterial color="#1f1a17" roughness={0.7} />
          </mesh>
          <mesh castShadow position={[0, 2.38, 0]}>
            <cylinderGeometry args={[0.32, 0.32, 0.5, 20]} />
            <meshStandardMaterial color="#1f1a17" roughness={0.7} />
          </mesh>
          <mesh position={[0, 2.2, 0]}>
            <cylinderGeometry args={[0.335, 0.335, 0.09, 20]} />
            <meshStandardMaterial color="#c9a227" roughness={0.5} />
          </mesh>
        </>
      )}
      {hat === 'cap' && (
        <>
          <mesh castShadow position={[0, 2.12, 0]}>
            <boxGeometry args={[0.72, 0.18, 0.72]} />
            <meshStandardMaterial color="#2f4a6b" roughness={0.8} />
          </mesh>
          <mesh position={[0, 2.05, 0.45]}>
            <boxGeometry args={[0.6, 0.06, 0.34]} />
            <meshStandardMaterial color="#2f4a6b" roughness={0.8} />
          </mesh>
        </>
      )}
      <mesh castShadow position={[-0.58, 1.15, 0]} rotation={[0, 0, 0.08]}>
        <boxGeometry args={[0.26, 0.85, 0.3]} />
        <meshStandardMaterial color={body} roughness={0.8} />
      </mesh>
      <mesh castShadow position={[0.58, 1.2, 0]} rotation={[point ? -2.2 : 0, 0, -0.08]}>
        <boxGeometry args={[0.26, 0.85, 0.3]} />
        <meshStandardMaterial color={body} roughness={0.8} />
      </mesh>
    </group>
  );
}

function Director({ captionRef, chestRef, onChestTime }) {
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    // slow orbit, easing out to a stop facing the pair
    const az = 0.9 * Math.exp(-t * 0.35);
    state.camera.position.set(Math.sin(az) * 9, 4.2 + Math.sin(Math.min(t, 4) * 0.4) * 0.6, Math.cos(az) * 9);
    state.camera.lookAt(0, 1.6, 0);
    // slide the landed chest to the keeper during the twist
    const chest = chestRef.current;
    if (chest && t >= STARTS[3]) {
      const u = Math.min(1, (t - STARTS[3]) / 1.4);
      const tr = chest.translation();
      chest.setTranslation({ x: tr.x + (-1.5 - tr.x) * 0.08 * u, y: tr.y, z: tr.z + (-1.6 - tr.z) * 0.08 * u }, true);
      chest.setLinvel({ x: 0, y: tr.y * 0, z: 0 }, true);
    }
    // captions: current line, active word yellow
    const el = captionRef.current;
    if (el) {
      let idx = 0;
      for (let i = 0; i < STARTS.length; i++) if (t >= STARTS[i]) idx = i;
      const local = t - STARTS[idx];
      const next = STARTS[idx + 1] ?? local + 4;
      const words = LINES[idx].split(' ');
      const active = Math.min(words.length - 1, Math.floor((local / Math.max(0.1, next - STARTS[idx])) * words.length));
      const html = words.map((w, i) => (i === active ? `<span style="color:#ffd21f">${w.toUpperCase()}</span>` : w.toUpperCase())).join(' ');
      if (el.innerHTML !== html) el.innerHTML = html;
    }
  });
  return null;
}

export default function App() {
  const captionRef = useRef(null);
  const chestRef = useRef(null);
  return (
    <div style={{ width: 540, height: 960, position: 'relative' }}>
      <Canvas shadows camera={{ position: [0, 5, 12], fov: 42 }} gl={{ preserveDrawingBuffer: true }}>
        <color attach="background" args={['#87b5e5']} />
        <ambientLight intensity={0.55} />
        <directionalLight position={[8, 14, 6]} intensity={1.6} castShadow shadow-mapSize={[1024, 1024]} />
        <Physics gravity={[0, -9.8, 0]}>
          <RigidBody type="fixed" colliders="cuboid" args={[10, 0.5, 10]} position={[0, -0.5, 0]}>
            <mesh receiveShadow>
              <boxGeometry args={[20, 1, 20]} />
              <meshStandardMaterial color="#79b457" roughness={0.9} />
            </mesh>
          </RigidBody>
          <TileBody />
          {/* the empty chest: spawned at beat 3 by the Director clock check below */}
          <ChestBody chestRef={chestRef} />
          <Person position={[-1.5, 0, -1.6]} body="#2a2a33" skin="#f0b98a" hat="tophat" face="smug" point />
          <Person position={[1.6, 0, 1.4]} body="#2f4a6b" skin="#f1c27d" hat="cap" face="grin" jumpAt={6.5} />
          <Person position={[-3.2, 0, 1.8]} body="#c0392b" skin="#e0a97c" hat="bob" face="shock" />
          <Person position={[3.4, 0, -0.6]} body="#2e8b57" skin="#b98159" hat="spiky" face="flat" />
        </Physics>
        <Director captionRef={captionRef} chestRef={chestRef} onChestTime={STARTS[2]} />
      </Canvas>
      <div
        ref={captionRef}
        style={{
          position: 'absolute', left: 20, right: 20, bottom: 90, textAlign: 'center',
          fontFamily: 'Anton, Impact, sans-serif', fontSize: 34, lineHeight: 1.2, color: 'white',
          textShadow: '3px 3px 0 #120d08, -2px -2px 0 #120d08, 2px -2px 0 #120d08, -2px 2px 0 #120d08',
          pointerEvents: 'none',
        }}
      />
    </div>
  );
}

function ChestBody({ chestRef }) {
  const [show, setShow] = useState(false);
  useFrame((state) => {
    if (!show && state.clock.elapsedTime >= STARTS[2]) setShow(true);
  });
  if (!show) return null;
  return (
    <RigidBody ref={chestRef} colliders="cuboid" args={[0.6, 0.45, 0.45]} position={[0.8, 4.5, 0.8]} rotation={[0.2, 0.4, 0.1]}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[1.2, 0.9, 0.9]} />
        <meshStandardMaterial color="#f2b632" roughness={0.5} emissive="#7a5200" emissiveIntensity={0.25} />
      </mesh>
      <mesh castShadow position={[0, 0.5, 0]}>
        <boxGeometry args={[1.26, 0.18, 0.96]} />
        <meshStandardMaterial color="#ffd25e" roughness={0.5} />
      </mesh>
    </RigidBody>
  );
}

function TileBody() {
  const [show, setShow] = useState(false);
  useFrame((state) => {
    if (!show && state.clock.elapsedTime >= STARTS[1]) setShow(true);
  });
  if (!show) return null;
  return (
    <RigidBody colliders="cuboid" args={[0.4, 0.09, 0.3]} position={[-0.2, 7, -0.4]} rotation={[0.4, 0.3, 0.2]}>
      <mesh castShadow>
        <boxGeometry args={[0.8, 0.18, 0.6]} />
        <meshStandardMaterial color="#b5563f" roughness={0.8} />
      </mesh>
    </RigidBody>
  );
}
