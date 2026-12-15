import { useRef } from "react";
import { Canvas } from "@react-three/fiber";
import { Sky } from "@react-three/drei";
import { World } from "./World";
import { Player } from "./Player";
import { BossAvatar } from "./BossAvatar";
import { cam } from "../input";

export default function GameWorld({ onReady }: { onReady: () => void }) {
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);

  return (
    <div
      className="absolute inset-0 touch-none"
      onPointerDown={(e) => {
        drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        cam.yaw -= (e.clientX - d.x) * 0.006;
        cam.pitch = Math.min(1.15, Math.max(0.2, cam.pitch + (e.clientY - d.y) * 0.004));
        d.x = e.clientX;
        d.y = e.clientY;
      }}
      onPointerUp={() => { drag.current = null; }}
      onPointerCancel={() => { drag.current = null; }}
      onWheel={(e) => { cam.dist = Math.min(14, Math.max(5, cam.dist + e.deltaY * 0.01)); }}
    >
      <Canvas
        shadows
        dpr={[1, 1.75]}
        camera={{ fov: 50, near: 0.1, far: 200, position: [0, 6, 12] }}
        onCreated={() => requestAnimationFrame(onReady)}
      >
        <color attach="background" args={["#bfe6ff"]} />
        <fog attach="fog" args={["#cfe9f5", 32, 80]} />
        <Sky sunPosition={[40, 25, 20]} turbidity={3} rayleigh={0.8} mieCoefficient={0.004} />
        <hemisphereLight args={["#fff4dd", "#6aa84f", 0.9]} />
        <ambientLight intensity={0.25} />
        <directionalLight
          position={[18, 26, 12]}
          intensity={2.1}
          color="#fff1d6"
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-34}
          shadow-camera-right={34}
          shadow-camera-top={34}
          shadow-camera-bottom={-34}
          shadow-bias={-0.0005}
        />
        <World />
        <BossAvatar />
        <Player />
      </Canvas>
    </div>
  );
}
