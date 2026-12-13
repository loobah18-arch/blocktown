// Raw react-three-rapier demo: rigid boxes + a ball dropped on a fixed floor.
// No tuning beyond placement — what Rapier does with gravity is the output.
import { Canvas, useFrame } from '@react-three/fiber';
import { Physics, RigidBody } from '@react-three/rapier';
import { useMemo } from 'react';

const COLORS = ['#e8574b', '#f6b73c', '#4fae62', '#3f8fd2', '#9b7bd4', '#ef7aa5', '#2f4a6b', '#e07a5f'];

function Rig() {
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    state.camera.position.set(Math.sin(t * 0.25) * 9, 5.5, Math.cos(t * 0.25) * 9);
    state.camera.lookAt(0, 1.2, 0);
  });
  return null;
}

export default function App() {
  const boxes = useMemo(() => {
    let seed = 42;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    return Array.from({ length: 14 }, (_, i) => ({
      pos: [(rnd() - 0.5) * 6, 5 + i * 1.1 + rnd() * 0.5, (rnd() - 0.5) * 6],
      rot: [rnd() * 0.6, rnd() * 0.6, rnd() * 0.6],
      color: COLORS[i % COLORS.length],
      size: 0.8 + rnd() * 0.7,
    }));
  }, []);

  return (
    <Canvas shadows camera={{ position: [9, 5.5, 9], fov: 45 }} style={{ width: 540, height: 960 }}>
      <color attach="background" args={['#87b5e5']} />
      <ambientLight intensity={0.55} />
      <directionalLight position={[8, 14, 6]} intensity={1.6} castShadow shadow-mapSize={[1024, 1024]} />
      <Rig />
      <Physics gravity={[0, -9.8, 0]}>
        <RigidBody type="fixed" colliders="cuboid" args={[10, 0.5, 10]} position={[0, -0.5, 0]}>
          <mesh receiveShadow>
            <boxGeometry args={[20, 1, 20]} />
            <meshStandardMaterial color="#79b457" roughness={0.9} />
          </mesh>
        </RigidBody>
        {boxes.map((b, i) => (
          <RigidBody key={i} colliders="cuboid" args={[b.size / 2, b.size / 2, b.size / 2]} position={b.pos} rotation={b.rot}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[b.size, b.size, b.size]} />
              <meshStandardMaterial color={b.color} roughness={0.55} />
            </mesh>
          </RigidBody>
        ))}
        <RigidBody colliders="ball" position={[2.5, 8, 0.5]}>
          <mesh castShadow receiveShadow>
            <sphereGeometry args={[0.6, 24, 24]} />
            <meshStandardMaterial color="#d63b3b" roughness={0.4} />
          </mesh>
        </RigidBody>
      </Physics>
    </Canvas>
  );
}
