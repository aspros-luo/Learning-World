import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { useGame } from "../store";
import { ForestWorld } from "./ForestWorld";
import { CityWorld } from "./CityWorld";
import { HeritageWorld } from "./HeritageWorld";
import { TrialWorld } from "./TrialWorld";
import { SecondSemesterWorld } from "./SecondSemesterWorld";
import { useProfiles } from "../learning/profiles";
import { getCampaignQuestsForChapter, getNextCampaignQuest, initialCampaignProgress } from "../content/campaigns/runtime";
import { BRIDGE, CARAVAN_ARRIVAL, FLOWERS, HOUSES, LANDMARK, MARKET_STALLS, NPCS, RECORDS_STATION, ROCKS, STORM_ALTAR, STORM_ALTAR_ROUTE, STREAM, TREES, WELL, WORKSHOP, type House } from "../sim/world";
import { getQuestWaypoint } from "../sim/navigation";
import { WORLD_ACTIVITY_DEFINITIONS, WORLD_ACTIVITY_QUESTS, WORLD_ACTIVITY_STATIONS } from "../content/campaigns/world-activities";
import type { WorldStationId } from "../sim/quest";
import type { CharacterId } from "../sim/quest";

function makeGrassTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  if (g) {
    g.fillStyle = "#86c45a";
    g.fillRect(0, 0, 256, 256);
    let seed = 3;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const tones = ["#7ab84f", "#93cf63", "#a3d870", "#72ad49"];
    for (let i = 0; i < 1400; i++) {
      g.fillStyle = tones[i % tones.length] ?? "#86c45a";
      g.fillRect(r() * 256, r() * 256, 2 + r() * 4, 2 + r() * 4);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(14, 14);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function Ground() {
  const tex = useMemo(makeGrassTexture, []);
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[90, 90]} />
        <meshStandardMaterial map={tex} roughness={1} />
      </mesh>
      {/* distant hills */}
      {[[-40, -30, 14], [35, -38, 18], [-38, 30, 12], [40, 28, 15], [0, -46, 20]].map(([x, z, s], i) => (
        <mesh key={i} position={[x ?? 0, -2, z ?? 0]} scale={[s ?? 1, (s ?? 1) * 0.55, s ?? 1]}>
          <icosahedronGeometry args={[1, 1]} />
          <meshStandardMaterial color={i % 2 ? "#79b456" : "#68a64c"} flatShading />
        </mesh>
      ))}
    </group>
  );
}

function PathStrip({ ax, az, bx, bz, w }: { ax: number; az: number; bx: number; bz: number; w: number }) {
  const len = Math.hypot(bx - ax, bz - az);
  const ang = Math.atan2(bx - ax, bz - az);
  return (
    <mesh position={[(ax + bx) / 2, 0.02, (az + bz) / 2]} rotation={[-Math.PI / 2, 0, ang]} receiveShadow>
      <planeGeometry args={[w, len]} />
      <meshStandardMaterial color="#e6cf98" roughness={1} />
    </mesh>
  );
}

function Paths() {
  return (
    <group>
      <PathStrip ax={-18} az={0} bx={STREAM.xMin - 0.8} bz={0} w={2.6} />
      <PathStrip ax={STREAM.xMax + 0.8} az={0} bx={LANDMARK.x - 2} bz={LANDMARK.z + 1} w={2.4} />
      <PathStrip ax={-4} az={0} bx={-10.5} bz={-7} w={2} />
      <PathStrip ax={8.2} az={0} bx={10.5} bz={2.8} w={1.8} />
      <PathStrip ax={10.5} az={2.8} bx={13.2} bz={-4.2} w={1.8} />
      <PathStrip ax={13.2} az={-4.2} bx={16.2} bz={-3} w={1.8} />
      <PathStrip ax={16.2} az={-3} bx={14.8} bz={3} w={1.8} />
      <PathStrip ax={14.8} az={3} bx={13.2} bz={-4.2} w={1.8} />
      <PathStrip ax={17} az={-2} bx={19} bz={-3} w={1.8} />
      {STORM_ALTAR_ROUTE.slice(0, -1).map((point, index) => {
        const next = STORM_ALTAR_ROUTE[index + 1];
        return next ? <PathStrip key={`storm-route-${index}`} ax={point.x} az={point.z} bx={next.x} bz={next.z} w={2} /> : null;
      })}
      <PathStrip ax={-4} az={0} bx={-3} bz={-4} w={1.8} />
      <mesh position={[-4, 0.025, 0.5]} rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[4, 18]} />
        <meshStandardMaterial color="#ead7a6" roughness={1} />
      </mesh>
    </group>
  );
}

function Stream() {
  const ref = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.emissiveIntensity = 0.15 + Math.sin(clock.elapsedTime * 1.5) * 0.05;
  });
  const w = STREAM.xMax - STREAM.xMin;
  const cx = (STREAM.xMax + STREAM.xMin) / 2;
  return (
    <group>
      <mesh position={[cx, 0.03, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[w + 1.4, 90]} />
        <meshStandardMaterial color="#c9b27a" roughness={1} />
      </mesh>
      <mesh position={[cx, 0.06, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[w, 90]} />
        <meshStandardMaterial ref={ref} color="#4fb7e0" emissive="#3aa0d0" roughness={0.25} metalness={0.1} transparent opacity={0.92} />
      </mesh>
    </group>
  );
}

function Bridge() {
  const repaired = useGame((s) => s.stage === "solved");
  const len = BRIDGE.xMax - BRIDGE.xMin;
  const n = 10;
  const planks = Array.from({ length: n }, (_, i) => BRIDGE.xMin + (i + 0.5) * (len / n));
  const broken = new Set([3, 4, 5, 6]);
  return (
    <group>
      {planks.map((x, i) => {
        if (!repaired && broken.has(i)) return null;
        const tilt = !repaired && (i === 2 || i === 7) ? (i === 2 ? -0.35 : 0.35) : 0;
        return (
          <mesh key={i} position={[x, 0.32 - (tilt ? 0.12 : 0), 0]} rotation-z={tilt} castShadow receiveShadow>
            <boxGeometry args={[len / n - 0.06, 0.14, BRIDGE.zMax - BRIDGE.zMin]} />
            <meshStandardMaterial color={i % 2 ? "#a86f3c" : "#b97d45"} flatShading />
          </mesh>
        );
      })}
      {[BRIDGE.zMin, BRIDGE.zMax].map((z) => (
        <group key={z}>
          {[BRIDGE.xMin, BRIDGE.xMax, ...(repaired ? [(BRIDGE.xMin + BRIDGE.xMax) / 2] : [])].map((x) => (
            <mesh key={x} position={[x, 0.55, z]} castShadow>
              <boxGeometry args={[0.2, 1.1, 0.2]} />
              <meshStandardMaterial color="#8a5a2f" flatShading />
            </mesh>
          ))}
          {repaired && (
            <mesh position={[(BRIDGE.xMin + BRIDGE.xMax) / 2, 0.95, z]} castShadow>
              <boxGeometry args={[len, 0.12, 0.12]} />
              <meshStandardMaterial color="#9b6535" flatShading />
            </mesh>
          )}
        </group>
      ))}
      {!repaired && (
        <mesh position={[(BRIDGE.xMin + BRIDGE.xMax) / 2, 0.9, BRIDGE.zMax + 0.3]} rotation-y={0.1}>
          <boxGeometry args={[1.2, 0.5, 0.06]} />
          <meshStandardMaterial color="#f2d36b" />
        </mesh>
      )}
      {repaired && <Sparkles />}
    </group>
  );
}

function Sparkles() {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    g.children.forEach((c, i) => {
      c.position.y = 1.2 + Math.sin(clock.elapsedTime * 2 + i) * 0.35;
      c.rotation.y = clock.elapsedTime + i;
    });
  });
  return (
    <group ref={ref}>
      {Array.from({ length: 8 }, (_, i) => (
        <mesh key={i} position={[BRIDGE.xMin + (i / 7) * (BRIDGE.xMax - BRIDGE.xMin), 1.2, (i % 2 ? 1 : -1) * 0.9]}>
          <octahedronGeometry args={[0.12, 0]} />
          <meshStandardMaterial color="#fff3a0" emissive="#ffd84a" emissiveIntensity={1.5} />
        </mesh>
      ))}
    </group>
  );
}

function HouseMesh({ h }: { h: House }) {
  return (
    <group position={[h.x, 0, h.z]} rotation-y={h.rot} scale={h.s}>
      <mesh position={[0, 1.1, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.2, 2.2, 2.8]} />
        <meshStandardMaterial color={h.wall} flatShading />
      </mesh>
      <mesh position={[0, 2.9, 0]} rotation-y={Math.PI / 4} castShadow>
        <coneGeometry args={[2.75, 1.6, 4]} />
        <meshStandardMaterial color={h.roof} flatShading />
      </mesh>
      <mesh position={[0, 0.7, 1.41]}>
        <boxGeometry args={[0.8, 1.4, 0.05]} />
        <meshStandardMaterial color="#8a5631" />
      </mesh>
      {[-1, 1].map((sx) => (
        <mesh key={sx} position={[sx * 1.05, 1.35, 1.41]}>
          <boxGeometry args={[0.6, 0.6, 0.05]} />
          <meshStandardMaterial color="#ffe9a8" emissive="#ffcc55" emissiveIntensity={0.35} />
        </mesh>
      ))}
      <mesh position={[0.9, 3.3, -0.5]} castShadow>
        <boxGeometry args={[0.35, 1, 0.35]} />
        <meshStandardMaterial color="#b0705a" flatShading />
      </mesh>
      {h.kind === "library" && (
        <mesh position={[0, 2.35, 1.45]}>
          <boxGeometry args={[1.6, 0.45, 0.05]} />
          <meshStandardMaterial color="#2f5fb3" />
        </mesh>
      )}
    </group>
  );
}

function Trees() {
  const trunk = useRef<THREE.InstancedMesh>(null);
  const leaf1 = useRef<THREE.InstancedMesh>(null);
  const leaf2 = useRef<THREE.InstancedMesh>(null);
  const setup = () => {
    const m = new THREE.Object3D();
    const col = new THREE.Color();
    TREES.forEach((t, i) => {
      m.rotation.set(0, t.v * 6, 0);
      m.scale.setScalar(t.s);
      m.position.set(t.x, 0.6 * t.s, t.z); m.updateMatrix(); trunk.current?.setMatrixAt(i, m.matrix);
      m.position.set(t.x, 1.9 * t.s, t.z); m.updateMatrix(); leaf1.current?.setMatrixAt(i, m.matrix);
      m.position.set(t.x, 2.9 * t.s, t.z); m.updateMatrix(); leaf2.current?.setMatrixAt(i, m.matrix);
      col.setHSL(0.28 + t.v * 0.08, 0.5, 0.36 + t.v * 0.1);
      leaf1.current?.setColorAt(i, col);
      leaf2.current?.setColorAt(i, col.offsetHSL(0, 0, 0.06));
    });
    [trunk, leaf1, leaf2].forEach((r) => {
      if (r.current) { r.current.instanceMatrix.needsUpdate = true; if (r.current.instanceColor) r.current.instanceColor.needsUpdate = true; }
    });
  };
  return (
    <group ref={() => setup()}>
      <instancedMesh ref={trunk} args={[undefined, undefined, TREES.length]} castShadow>
        <cylinderGeometry args={[0.18, 0.26, 1.2, 6]} />
        <meshStandardMaterial color="#8b5a33" flatShading />
      </instancedMesh>
      <instancedMesh ref={leaf1} args={[undefined, undefined, TREES.length]} castShadow>
        <coneGeometry args={[1.3, 1.9, 7]} />
        <meshStandardMaterial flatShading />
      </instancedMesh>
      <instancedMesh ref={leaf2} args={[undefined, undefined, TREES.length]} castShadow>
        <coneGeometry args={[0.95, 1.5, 7]} />
        <meshStandardMaterial flatShading />
      </instancedMesh>
    </group>
  );
}

function Rocks() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const setup = () => {
    const m = new THREE.Object3D();
    ROCKS.forEach((r, i) => {
      m.position.set(r.x, 0.25 * r.s, r.z);
      m.rotation.set(r.v, r.v * 5, 0);
      m.scale.set(0.8 * r.s, 0.55 * r.s, 0.7 * r.s);
      m.updateMatrix();
      ref.current?.setMatrixAt(i, m.matrix);
    });
    if (ref.current) ref.current.instanceMatrix.needsUpdate = true;
  };
  return (
    <instancedMesh ref={(r) => { ref.current = r; setup(); }} args={[undefined, undefined, ROCKS.length]} castShadow receiveShadow>
      <dodecahedronGeometry args={[1, 0]} />
      <meshStandardMaterial color="#a3a8b0" flatShading />
    </instancedMesh>
  );
}

function Flowers() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const palette = ["#ff8fb1", "#ffd84a", "#ffffff", "#b49cff", "#ff9d5c"];
  const setup = (r: THREE.InstancedMesh | null) => {
    ref.current = r;
    if (!r) return;
    const m = new THREE.Object3D();
    const c = new THREE.Color();
    FLOWERS.forEach((f, i) => {
      m.position.set(f.x, 0.18, f.z);
      m.scale.setScalar(0.12 + f.s * 0.06);
      m.updateMatrix();
      r.setMatrixAt(i, m.matrix);
      r.setColorAt(i, c.set(palette[Math.floor(f.v * palette.length)] ?? "#ffffff"));
    });
    r.instanceMatrix.needsUpdate = true;
    if (r.instanceColor) r.instanceColor.needsUpdate = true;
  };
  return (
    <instancedMesh ref={setup} args={[undefined, undefined, FLOWERS.length]}>
      <icosahedronGeometry args={[1, 0]} />
      <meshStandardMaterial flatShading />
    </instancedMesh>
  );
}

function Well() {
  return (
    <group position={[WELL.x, 0, WELL.z]}>
      <mesh position={[0, 0.4, 0]} castShadow>
        <cylinderGeometry args={[0.9, 1, 0.8, 10]} />
        <meshStandardMaterial color="#b9b2a6" flatShading />
      </mesh>
      <mesh position={[0, 0.79, 0]}>
        <cylinderGeometry args={[0.7, 0.7, 0.05, 10]} />
        <meshStandardMaterial color="#4fb7e0" />
      </mesh>
      {[-0.8, 0.8].map((x) => (
        <mesh key={x} position={[x, 1.3, 0]}>
          <boxGeometry args={[0.12, 1.2, 0.12]} />
          <meshStandardMaterial color="#8a5a2f" />
        </mesh>
      ))}
      <mesh position={[0, 2.05, 0]} rotation-y={Math.PI / 4}>
        <coneGeometry args={[1.3, 0.7, 4]} />
        <meshStandardMaterial color="#d2553f" flatShading />
      </mesh>
    </group>
  );
}

function VillageWorkshop() {
  return (
    <group position={[WORKSHOP.x, 0, WORKSHOP.z]}>
      <mesh position={[0, 0.82, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.2, 0.18, 1.15]} />
        <meshStandardMaterial color="#8b5a32" flatShading />
      </mesh>
      {[-0.92, 0.92].flatMap((x) => [-0.4, 0.4].map((z) => (
        <mesh key={`${x}-${z}`} position={[x, 0.4, z]} castShadow>
          <boxGeometry args={[0.14, 0.8, 0.14]} />
          <meshStandardMaterial color="#704628" />
        </mesh>
      )))}
      {[-0.5, 0.1, 0.7].map((x, index) => (
        <mesh key={x} position={[x, 1.02, 0.02]} rotation-z={index % 2 ? 0.04 : -0.04} castShadow>
          <boxGeometry args={[0.48, 0.12, 0.72]} />
          <meshStandardMaterial color={index === 1 ? "#c18a4e" : "#b47a40"} flatShading />
        </mesh>
      ))}
      <mesh position={[-0.55, 0.35, -0.45]} rotation-z={Math.PI / 2} castShadow>
        <cylinderGeometry args={[0.34, 0.34, 1.2, 10]} />
        <meshStandardMaterial color="#9a6638" flatShading />
      </mesh>
      <Html position={[0, 1.55, 0]} center distanceFactor={13} zIndexRange={[4, 0]}>
        <div className="world-label">河岸工坊</div>
      </Html>
    </group>
  );
}

function VillageRecordsStation() {
  return (
    <group position={[RECORDS_STATION.x, 0, RECORDS_STATION.z]}>
      {[-0.86, 0.86].map((x) => (
        <mesh key={x} position={[x, 1.05, 0]} castShadow>
          <boxGeometry args={[0.13, 2.1, 0.14]} />
          <meshStandardMaterial color="#80502f" />
        </mesh>
      ))}
      <mesh position={[0, 1.75, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.95, 1.25, 0.16]} />
        <meshStandardMaterial color="#9b683a" flatShading />
      </mesh>
      {[-0.48, 0, 0.48].map((x, index) => (
        <mesh key={x} position={[x, 1.78, 0.095]} rotation-z={index === 1 ? 0.04 : -0.03}>
          <boxGeometry args={[0.34, 0.82, 0.025]} />
          <meshStandardMaterial color={["#f2e6c7", "#e7d9b8", "#f7edcf"][index] ?? "#f2e6c7"} />
        </mesh>
      ))}
      <mesh position={[0, 0.34, 0.28]} castShadow>
        <boxGeometry args={[1.75, 0.16, 0.5]} />
        <meshStandardMaterial color="#80502f" />
      </mesh>
      <Html position={[0, 2.55, 0]} center distanceFactor={13} zIndexRange={[4, 0]}>
        <div className="world-label">村庄记录站</div>
      </Html>
    </group>
  );
}

function Landmark() {
  const crystal = useRef<THREE.Mesh>(null);
  const messageReceived = useProfiles((state) =>
    state.profiles.find((profile) => profile.id === state.activeProfileId)?.campaignProgress.completedQuestIds.includes("ch1-english-first-contact") ?? false,
  );
  useFrame(({ clock }) => {
    if (crystal.current) {
      crystal.current.rotation.y = clock.elapsedTime * 0.8;
      crystal.current.position.y = 8.6 + Math.sin(clock.elapsedTime * 1.4) * 0.25;
    }
  });
  return (
    <group position={[LANDMARK.x, 0, LANDMARK.z]}>
      <mesh position={[0, 3.2, 0]} castShadow>
        <cylinderGeometry args={[1.1, 1.9, 6.4, 8]} />
        <meshStandardMaterial color="#f4efe4" flatShading />
      </mesh>
      {[1.4, 3.4, 5.4].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <cylinderGeometry args={[1.95 - y * 0.13, 1.95 - y * 0.13, 0.4, 8]} />
          <meshStandardMaterial color="#6f8fe0" flatShading />
        </mesh>
      ))}
      <mesh position={[0, 6.9, 0]}>
        <cylinderGeometry args={[1.4, 1.2, 0.6, 8]} />
        <meshStandardMaterial color="#6f8fe0" flatShading />
      </mesh>
      <mesh ref={crystal} position={[0, 8.6, 0]} castShadow>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#9ff0ff" emissive="#4fd8ff" emissiveIntensity={1.2} flatShading />
      </mesh>
      <pointLight position={[0, 8.6, 0]} color={messageReceived ? "#ffc66b" : "#7fe8ff"} intensity={messageReceived ? 28 : 20} distance={18} />
      <Html position={[0, 10.3, 0]} center distanceFactor={18} zIndexRange={[5, 0]}>
        <div className="world-label world-label-landmark">{messageReceived ? "商队讯息已接收" : "村口驿站信号塔"}</div>
      </Html>
    </group>
  );
}

function MarketStall({ x, z, index, open, festivalReady }: {
  x: number; z: number; index: number; open: boolean; festivalReady: boolean;
}) {
  const canopy = index === 0 ? "#c65b45" : "#4d8f72";
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.88, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.3, 0.16, 1.25]} />
        <meshStandardMaterial color="#9a6338" flatShading />
      </mesh>
      {[-0.95, 0.95].flatMap((px) => [-0.48, 0.48].map((pz) => (
        <mesh key={`${px}-${pz}`} position={[px, 0.43, pz]} castShadow>
          <boxGeometry args={[0.12, 0.86, 0.12]} />
          <meshStandardMaterial color="#80502f" />
        </mesh>
      )))}
      {[-1, 1].map((px) => (
        <mesh key={px} position={[px * 1.08, 1.72, 0]} castShadow>
          <boxGeometry args={[0.12, 1.75, 0.12]} />
          <meshStandardMaterial color="#80502f" />
        </mesh>
      ))}
      <mesh position={[0, 2.62, 0]} castShadow>
        <boxGeometry args={[2.65, 0.16, 1.65]} />
        <meshStandardMaterial color={open ? canopy : "#887b69"} flatShading />
      </mesh>
      {open ? (
        <>
          {[-0.65, 0, 0.65].map((px, i) => (
            <mesh key={px} position={[px, 1.08, 0]} castShadow>
              <sphereGeometry args={[0.22, 10, 8]} />
              <meshStandardMaterial color={["#d95b42", "#e6b94f", "#79a84b"][i] ?? "#d95b42"} flatShading />
            </mesh>
          ))}
          {festivalReady && [-0.8, 0, 0.8].map((px, i) => (
            <mesh key={px} position={[px, 2.85, 0.12]} castShadow>
              <octahedronGeometry args={[0.16, 0]} />
              <meshStandardMaterial color={["#f2c84b", "#e77b9a", "#7dc6db"][i] ?? "#f2c84b"} emissive={["#f2c84b", "#e77b9a", "#7dc6db"][i] ?? "#f2c84b"} emissiveIntensity={0.35} />
            </mesh>
          ))}
        </>
      ) : (
        <mesh position={[0, 1.12, 0]} rotation-x={-0.12}>
          <boxGeometry args={[1.7, 0.08, 0.9]} />
          <meshStandardMaterial color="#b59a75" />
        </mesh>
      )}
    </group>
  );
}

function VillageMarket() {
  const completedQuestIds = useProfiles((state) =>
    state.profiles.find((profile) => profile.id === state.activeProfileId)?.campaignProgress.completedQuestIds ?? [],
  );
  const marketOpen = completedQuestIds.includes("ch1-market-reconstruction");
  const festivalReady = completedQuestIds.includes("ch1-math-festival-audit");
  return (
    <group>
      {MARKET_STALLS.map((stall, index) => (
        <MarketStall key={index} x={stall.x} z={stall.z} index={index} open={marketOpen} festivalReady={festivalReady} />
      ))}
      {festivalReady && (
        <group position={[21.2, 0, 8.1]}>
          {[-1, 0, 1].map((offset, index) => (
            <mesh key={offset} position={[offset * 0.75, 2.1 + (index % 2) * 0.2, 0]} castShadow>
              <octahedronGeometry args={[0.18, 0]} />
              <meshStandardMaterial color={["#f2c84b", "#e77b9a", "#7dc6db"][index] ?? "#f2c84b"} emissive={["#f2c84b", "#e77b9a", "#7dc6db"][index] ?? "#f2c84b"} emissiveIntensity={0.4} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
}

function VillageStoryMilestones() {
  const completedQuestIds = useProfiles((state) =>
    state.profiles.find((profile) => profile.id === state.activeProfileId)?.campaignProgress.completedQuestIds ?? [],
  );
  const caravanReturned = completedQuestIds.includes("ch1-english-caravan-reply");
  const festivalAnnounced = completedQuestIds.includes("ch1-festival-story");
  const festivalPlanned = completedQuestIds.includes("ch1-festival-plan");

  return (
    <group>
      {festivalAnnounced && (
        <Html position={[23.2, 3.55, 6.2]} center distanceFactor={13} zIndexRange={[4, 0]}>
          <div className="world-label">晨光村重建庆典公告已张贴</div>
        </Html>
      )}
      {festivalPlanned && (
        <group position={[21.2, 0, 5.2]}>
          {[-1, 0, 1].map((offset, index) => (
            <group key={offset} position={[offset * 1.05, 3.25, 0]}>
              <mesh rotation-z={index === 1 ? 0 : 0.12}>
                <boxGeometry args={[0.7, 0.62, 0.05]} />
                <meshStandardMaterial color={["#e77b9a", "#f2c84b", "#7dc6db"][index] ?? "#f2c84b"} />
              </mesh>
            </group>
          ))}
        </group>
      )}
      {caravanReturned && (
        <group position={[CARAVAN_ARRIVAL.x, 0, CARAVAN_ARRIVAL.z]}>
          <mesh position={[0, 0.78, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.1, 0.92, 1.25]} />
            <meshStandardMaterial color="#98633a" flatShading />
          </mesh>
          <mesh position={[0, 1.38, 0]} castShadow>
            <boxGeometry args={[1.75, 0.42, 1.08]} />
            <meshStandardMaterial color="#c18a4e" flatShading />
          </mesh>
          {[-0.68, 0.68].flatMap((x) => [-0.66, 0.66].map((z) => (
            <mesh key={`${x}-${z}`} position={[x, 0.42, z]} rotation-x={Math.PI / 2} castShadow>
              <cylinderGeometry args={[0.34, 0.34, 0.16, 12]} />
              <meshStandardMaterial color="#493a2d" />
            </mesh>
          )))}
          <mesh position={[0, 1.92, -0.1]}>
            <boxGeometry args={[0.12, 1.15, 0.12]} />
            <meshStandardMaterial color="#80502f" />
          </mesh>
          <mesh position={[0.42, 2.18, -0.1]} rotation-z={-0.18}>
            <boxGeometry args={[0.82, 0.48, 0.04]} />
            <meshStandardMaterial color="#e9d6a8" />
          </mesh>
          <Html position={[0, 2.75, 0]} center distanceFactor={13} zIndexRange={[4, 0]}>
            <div className="world-label">失联商队已平安抵达</div>
          </Html>
        </group>
      )}
    </group>
  );
}

function StormAltar() {
  const campaign = useProfiles((state) =>
    state.profiles.find((profile) => profile.id === state.activeProfileId)?.campaignProgress ?? initialCampaignProgress,
  );
  const allLessonsComplete = getCampaignQuestsForChapter("ch1").every((quest) =>
    campaign.completedQuestIds.includes(quest.id),
  );
  // Campaign progress is the canonical chapter-clear state; either difficulty is enough.
  const bossDefeated = campaign.bossClearedChapterIds.includes("ch1");
  const label = bossDefeated ? "风暴已平息" : "沉睡的风暴核心";
  const showLabel = !allLessonsComplete || bossDefeated;
  return (
    <group position={[STORM_ALTAR.x, 0, STORM_ALTAR.z]}>
      <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.3, 1.5, 0.56, 8]} />
        <meshStandardMaterial color="#59616d" roughness={0.9} flatShading />
      </mesh>
      <mesh position={[0, 0.62, 0]} castShadow>
        <cylinderGeometry args={[1.02, 1.2, 0.18, 8]} />
        <meshStandardMaterial color="#7b8490" metalness={0.25} roughness={0.62} />
      </mesh>
      <mesh position={[0, 0.73, 0]} rotation-x={Math.PI / 2}>
        <torusGeometry args={[1.08, 0.045, 8, 40]} />
        <meshStandardMaterial color={bossDefeated ? "#9eb7b0" : "#8a9bbd"} emissive={bossDefeated ? "#415e58" : "#34476c"} emissiveIntensity={0.25} />
      </mesh>
      {showLabel && (
        <Html position={[0, 1.05, 2.15]} center distanceFactor={14} zIndexRange={[4, 0]}>
          <div className="world-label">{label}</div>
        </Html>
      )}
    </group>
  );
}

function Npc({ id }: { id: CharacterId }) {
  const p = NPCS[id];
  const stage = useGame((s) => s.stage);
  const nearby = useGame((s) => s.nearby === id);
  const marker = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (marker.current) marker.current.position.y = 2.7 + Math.sin(clock.elapsedTime * 3) * 0.12;
  });
  const campaignProgress = useProfiles((s) => s.profiles.find((profile) => profile.id === s.activeProfileId)?.campaignProgress ?? initialCampaignProgress);
  const nextQuest = getNextCampaignQuest(campaignProgress, "ch1");
  const wantsTalk = id === "chief" && stage === "none"
    || id === "librarian" && stage === "accepted"
    || stage === "solved" && campaignProgress.crossedBridge && !campaignProgress.activeQuestId
      && nextQuest?.npcId === id;
  const isChief = id === "chief";
  const displayName = id === "chief" ? "村长" : id === "librarian" ? "图书管理员" : id === "keeper" ? "驿站联络员" : id === "carpenter" ? "木匠" : id === "scribe" ? "村庄记录员" : "集市商贩";
  const robe = isChief ? "#c0553a" : id === "carpenter" ? "#a66c38" : id === "merchant" ? "#3f947a" : "#7a5bc7";
  return (
    <group position={[p.x, 0, p.z]} rotation-y={p.rot}>
      <mesh position={[0, 0.65, 0]} castShadow>
        <cylinderGeometry args={[0.32, 0.5, 1.3, 8]} />
        <meshStandardMaterial color={robe} flatShading />
      </mesh>
      <mesh position={[0, 1.6, 0]} castShadow>
        <sphereGeometry args={[0.38, 12, 10]} />
        <meshStandardMaterial color="#f5c9a0" flatShading />
      </mesh>
      {isChief ? (
        <>
          <mesh position={[0, 1.95, 0]} castShadow>
            <cylinderGeometry args={[0.6, 0.6, 0.06, 14]} />
            <meshStandardMaterial color="#f2c230" />
          </mesh>
          <mesh position={[0, 2.12, 0]}>
            <cylinderGeometry args={[0.3, 0.34, 0.35, 12]} />
            <meshStandardMaterial color="#f2c230" />
          </mesh>
          <mesh position={[0, 1.38, 0.28]}>
            <coneGeometry args={[0.22, 0.45, 6]} />
            <meshStandardMaterial color="#ffffff" flatShading />
          </mesh>
        </>
      ) : (
        <>
          <mesh position={[0, 1.82, -0.05]}>
            <sphereGeometry args={[0.4, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#5a3a26" />
          </mesh>
          <mesh position={[0.35, 0.95, 0.3]} rotation-z={0.3}>
            <boxGeometry args={[0.35, 0.45, 0.12]} />
            <meshStandardMaterial color="#2f8f6a" />
          </mesh>
          {[-0.14, 0.14].map((x) => (
            <mesh key={x} position={[x, 1.63, 0.35]}>
              <torusGeometry args={[0.08, 0.02, 6, 12]} />
              <meshStandardMaterial color="#333" />
            </mesh>
          ))}
        </>
      )}
      {wantsTalk && (
        <group ref={marker} position={[0, 2.7, 0]}>
          <mesh>
            <boxGeometry args={[0.16, 0.45, 0.16]} />
            <meshStandardMaterial color="#ffcf33" emissive="#ffb300" emissiveIntensity={0.8} />
          </mesh>
          <mesh position={[0, -0.38, 0]}>
            <boxGeometry args={[0.16, 0.16, 0.16]} />
            <meshStandardMaterial color="#ffcf33" emissive="#ffb300" emissiveIntensity={0.8} />
          </mesh>
        </group>
      )}
      <Html position={[0, wantsTalk ? 3.4 : 2.6, 0]} center distanceFactor={12} zIndexRange={[5, 0]}>
        <div className={`world-label ${nearby ? "world-label-near" : ""}`}>{displayName}</div>
      </Html>
    </group>
  );
}

function QuestWaypoint() {
  const stage = useGame((s) => s.stage);
  const xp = useGame((s) => s.xp);
  const coins = useGame((s) => s.coins);
  const rewardClaimed = useGame((s) => s.rewardClaimed);
  const campaign = useProfiles((s) =>
    s.profiles.find((profile) => profile.id === s.activeProfileId)?.campaignProgress ?? initialCampaignProgress,
  );
  const progress = {
    stage, crossedBridge: campaign.crossedBridge,
    xp, coins, rewardClaimed,
  };
  const target = getQuestWaypoint(progress, campaign);
  const marker = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (marker.current) {
      marker.current.position.y = 1.8 + Math.sin(clock.elapsedTime * 2.5) * 0.18;
      marker.current.rotation.y = clock.elapsedTime * 0.8;
    }
  });
  if (!target) return null;
  return (
    <group position={[target.x, 0, target.z]}>
      <mesh position={[0, 0.75, 0]}>
        <cylinderGeometry args={[0.08, 0.22, 1.5, 8]} />
        <meshBasicMaterial color="#ffd34e" transparent opacity={0.35} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.08, 0]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.65, 0.9, 32]} />
        <meshBasicMaterial color="#ffd34e" transparent opacity={0.85} side={THREE.DoubleSide} />
      </mesh>
      <group ref={marker} position={[0, 1.8, 0]}>
        <mesh>
          <octahedronGeometry args={[0.22, 0]} />
          <meshStandardMaterial color="#fff0a6" emissive="#ffb300" emissiveIntensity={1.2} />
        </mesh>
      </group>
      <Html position={[0, 2.45, 0]} center distanceFactor={14} zIndexRange={[6, 0]}>
        <div className="world-label world-label-near whitespace-nowrap">⬇️ 下一步：{target.label}</div>
      </Html>
    </group>
  );
}

function WorldStationMarker({ id, activeQuestId }: { id: WorldStationId; activeQuestId: string | null }) {
  if (!activeQuestId || !WORLD_ACTIVITY_QUESTS[id].includes(activeQuestId)) return null;
  const station = WORLD_ACTIVITY_STATIONS[id];
  const definition = WORLD_ACTIVITY_DEFINITIONS[id];
  return (
    <group position={[station.x, 0, station.z]}>
      <mesh position={[0, 1.45, 0]}>
        <sphereGeometry args={[0.16, 16, 16]} />
        <meshBasicMaterial color="#ffd76d" transparent opacity={0.9} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.08, 0]}>
        <torusGeometry args={[1.05, 0.055, 8, 32]} />
        <meshBasicMaterial color="#ffd76d" transparent opacity={0.7} />
      </mesh>
      <Html position={[0, 2.05, 0]} center distanceFactor={13}>
        <div className="pointer-events-none animate-pulse whitespace-nowrap rounded-full border border-amber-300/70 bg-slate-950/85 px-3 py-1 text-xs font-black text-amber-100 shadow-lg">
          🧩 {definition.stationName} · 互动点
        </div>
      </Html>
    </group>
  );
}

export function World() {
  const activeChapterId = useProfiles((state) =>
    state.profiles.find((profile) => profile.id === state.activeProfileId)?.campaignProgress.activeChapterId ?? "ch1",
  );
  const activeQuestId = useProfiles((state) =>
    state.profiles.find((profile) => profile.id === state.activeProfileId)?.campaignProgress.activeQuestId ?? null,
  );
  if (activeChapterId === "ch2") return <ForestWorld />;
  if (activeChapterId === "ch3") return <CityWorld />;
  if (activeChapterId === "ch4") return <HeritageWorld />;
  if (activeChapterId === "ch5") return <TrialWorld />;
  if (activeChapterId === "ch6" || activeChapterId === "ch7" || activeChapterId === "ch8") return <SecondSemesterWorld chapterId={activeChapterId} />;
  return (
    <group>
      <Ground />
      <QuestWaypoint />
      <Paths />
      <Stream />
      <Bridge />
      {HOUSES.map((h, i) => <HouseMesh key={i} h={h} />)}
      <Trees />
      <Rocks />
      <Flowers />
      <Well />
      <VillageWorkshop />
      <VillageRecordsStation />
      <Landmark />
      <VillageMarket />
      <WorldStationMarker id="bridge-workbench" activeQuestId={activeQuestId} />
      <WorldStationMarker id="records-station" activeQuestId={activeQuestId} />
      <WorldStationMarker id="caravan-post" activeQuestId={activeQuestId} />
      <WorldStationMarker id="market-stall" activeQuestId={activeQuestId} />
      <WorldStationMarker id="festival-board" activeQuestId={activeQuestId} />
      <VillageStoryMilestones />
      <StormAltar />
      <Npc id="chief" />
      <Npc id="librarian" />
      <Npc id="keeper" />
      <Npc id="carpenter" />
      <Npc id="scribe" />
      <Npc id="merchant" />
    </group>
  );
}