import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import { Sky } from "@react-three/drei";
import { World } from "./scene/World";
import { Player } from "./scene/Player";
import { Hud } from "./ui/Hud";
import { useGame } from "./store";
import { cam, input, playerLive } from "./input";

class RenderBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override render() {
    if (this.state.failed) return <RenderFallback />;
    return this.props.children;
  }
}

function RenderFallback() {
  return (
    <div className="absolute inset-0 grid place-items-center bg-background p-6">
      <div className="panel max-w-md text-center">
        <h2 className="font-display text-3xl text-primary">哎呀，3D 世界没能打开</h2>
        <p className="mt-3 text-lg text-muted-foreground">你的浏览器可能不支持 3D 画面（WebGL）。可以试试刷新页面，或换用最新版的 Chrome、Safari、Edge。你的进度已经保存好啦。</p>
        <button className="btn-primary mt-5" onClick={() => location.reload()}>刷新试试</button>
      </div>
    </div>
  );
}

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch { return false; }
}

export default function Game() {
  const [webgl] = useState(hasWebGL);
  const [ready, setReady] = useState(false);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") { if (e.code === "Escape") useGame.getState().closeTop(); return; }
      if (e.code.startsWith("Arrow")) e.preventDefault();
      input.keys.add(e.code);
      if (e.code === "KeyE" && !e.repeat) useGame.getState().interact();
      if (e.code === "Escape") useGame.getState().closeTop();
    };
    const up = (e: KeyboardEvent) => input.keys.delete(e.code);
    const blur = () => input.keys.clear();
    const save = () => useGame.getState().savePos(playerLive.x, playerLive.z, playerLive.rot);
    let last = "";
    const timer = window.setInterval(() => {
      if (!useGame.getState().started) return;
      const k = `${playerLive.x.toFixed(2)},${playerLive.z.toFixed(2)}`;
      if (k !== last) { last = k; save(); }
    }, 1500);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    window.addEventListener("pagehide", save);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
      window.removeEventListener("pagehide", save);
      window.clearInterval(timer);
    };
  }, []);

  return (
    <div className="game-root fixed inset-0 overflow-hidden select-none" data-scene-ready={ready ? "true" : undefined}>
      {webgl ? (
        <RenderBoundary>
          <div
            className="absolute inset-0 touch-none"
            onPointerDown={(e) => { drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d || d.id !== e.pointerId) return;
              cam.yaw -= (e.clientX - d.x) * 0.006;
              cam.pitch = Math.min(1.15, Math.max(0.2, cam.pitch + (e.clientY - d.y) * 0.004));
              d.x = e.clientX; d.y = e.clientY;
            }}
            onPointerUp={() => { drag.current = null; }}
            onPointerCancel={() => { drag.current = null; }}
            onWheel={(e) => { cam.dist = Math.min(14, Math.max(5, cam.dist + e.deltaY * 0.01)); }}
          >
            <Canvas
              shadows
              dpr={[1, 1.75]}
              camera={{ fov: 50, near: 0.1, far: 200, position: [0, 6, 12] }}
              onCreated={() => requestAnimationFrame(() => setReady(true))}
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
              <Player />
            </Canvas>
          </div>
        </RenderBoundary>
      ) : (
        <RenderFallback />
      )}
      {!ready && webgl && (
        <div className="absolute inset-0 grid place-items-center bg-background">
          <p className="font-display text-2xl text-primary animate-pulse">正在搭建奇幻大陆……</p>
        </div>
      )}
      <Hud />
    </div>
  );
}