import { Suspense, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Image as PortraitImage } from '@react-three/drei';
import { MathUtils, type Group } from 'three';

type Pointer = { x: number; y: number };

function Portrait({ source, pointer }: { source: string; pointer: Pointer }) {
  const group = useRef<Group>(null);
  const { width, height } = useThree((state) => state.viewport);
  useFrame((state, delta) => {
    if (!group.current) return;
    const rotation = group.current.rotation;
    rotation.x = MathUtils.damp(rotation.x, pointer.y * 0.047, 12, delta);
    rotation.y = MathUtils.damp(rotation.y, pointer.x * 0.063, 12, delta);
    if (
      Math.abs(rotation.x - pointer.y * 0.047) + Math.abs(rotation.y - pointer.x * 0.063) >
      0.0004
    )
      state.invalidate();
  });
  return (
    <group ref={group}>
      <PortraitImage url={source} scale={[width * 1.035, height * 1.035]} toneMapped={false} />
    </group>
  );
}

export function MentorScene({ source, pointer }: { source: string; pointer: Pointer }) {
  return (
    <Canvas
      className="landing-canvas"
      aria-hidden="true"
      gl={{ alpha: true, antialias: false }}
      dpr={[1, 1.25]}
      frameloop="demand"
      camera={{ position: [0, 0, 5] }}
    >
      <Suspense fallback={null}>
        <Portrait source={source} pointer={pointer} />
      </Suspense>
    </Canvas>
  );
}
