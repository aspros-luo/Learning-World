import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { Hud } from "./ui/Hud";
import { useGame } from "./store";
import { input, playerLive } from "./input";
import { getProfileWorldProgress, useProfiles } from "./learning/profiles";
import { CAMPAIGN_SPAWNS, SPAWN } from "./sim/world";

const GameWorld = lazy(() => import("./scene/GameWorld"));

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
  const sceneReady = useRef(false);
  const activeProfileId = useProfiles((state) => state.activeProfileId);
  const previousProfileId = useRef(activeProfileId);
  const started = useGame((s) => s.started);

  useEffect(() => {
    if (previousProfileId.current === activeProfileId) return;
    previousProfileId.current = activeProfileId;
    const profile = useProfiles.getState().profiles.find((item) => item.id === activeProfileId);
    const chapterId = profile?.campaignProgress.activeChapterId ?? "ch1";
    const worldProgress = getProfileWorldProgress(profile);
    const spawn = CAMPAIGN_SPAWNS[chapterId as keyof typeof CAMPAIGN_SPAWNS] ?? SPAWN;
    input.keys.clear();
    input.joyX = 0;
    input.joyY = 0;
    useGame.setState((state) => ({
      ...worldProgress,
      pos: { x: spawn.x, z: spawn.z, rot: spawn.rot },
      nearby: null,
      dialog: null,
      mathOpen: false,
      feedback: null,
      celebrate: false,
      paused: false,
      help: false,
      learningOpen: false,
      poetAcademyOpen: false,
      resetNonce: state.resetNonce + 1,
    }));
  }, [activeProfileId]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const profileState = useProfiles.getState();
      const activeProfile = profileState.profiles.find((item) => item.id === profileState.activeProfileId);
      if (e.code === "Escape" && activeProfile?.battleProgress.activeBossId) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") { if (e.code === "Escape") useGame.getState().closeTop(); return; }
      if (e.code.startsWith("Arrow")) e.preventDefault();
      input.keys.add(e.code);
      if (e.code === "KeyE" && !e.repeat) useGame.getState().interact();
      if (e.code === "Escape") useGame.getState().closeTop();
    };
    const up = (e: KeyboardEvent) => input.keys.delete(e.code);
    const blur = () => input.keys.clear();
    const save = () => {
      if (!sceneReady.current) return;
      useGame.getState().savePos(playerLive.x, playerLive.z, playerLive.rot);
    };
    let last = "";
    const timer = window.setInterval(() => {
      if (!useGame.getState().started || !sceneReady.current) return;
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
        started && (
          <RenderBoundary>
            <Suspense fallback={null}>
              <GameWorld onReady={() => { sceneReady.current = true; setReady(true); }} />
            </Suspense>
          </RenderBoundary>
        )
      ) : (
        <RenderFallback />
      )}
      {started && !ready && webgl && (
        <div className="absolute inset-0 z-20 grid place-items-center bg-background">
          <p className="font-display text-2xl text-primary animate-pulse">正在搭建奇幻大陆……</p>
        </div>
      )}
      <Hud />
    </div>
  );
}
