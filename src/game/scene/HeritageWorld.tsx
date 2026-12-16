import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { useGame } from "../store";
import { useProfiles } from "../learning/profiles";
import { getNextCampaignQuest, initialCampaignProgress, isChapterComplete } from "../content/campaigns/runtime";
import { HERITAGE_COLUMNS, HERITAGE_ECHO_ARENA, HERITAGE_INSCRIPTION, HERITAGE_NPCS } from "../sim/world";
import type { HeritageNpcId } from "../sim/quest";
import { getQuestWaypoint } from "../sim/navigation";

function HeritageWaypoint() {
  const stage = useGame((state) => state.stage);
  const xp = useGame((state) => state.xp);
  const coins = useGame((state) => state.coins);
  const rewardClaimed = useGame((state) => state.rewardClaimed);
  const campaign = useProfiles((state) =>
    state.profiles.find((profile) => profile.id === state.activeProfileId)?.campaignProgress ?? initialCampaignProgress,
  );
  const target = getQuestWaypoint({
    stage, xp, coins, rewardClaimed,
    crossedBridge: campaign.crossedBridge,
    lighthouseBriefed: campaign.lighthouseBriefed,
  }, campaign);
  const marker = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (marker.current) marker.current.position.y = 1.8 + Math.sin(clock.elapsedTime * 2.5) * 0.18;
  });
  if (!target) return null;
  return (
    <group position={[target.x, 0, target.z]}>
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
      <Html position={[0, 2.45, 0]} center distanceFactor={14}>
        <div className="world-label world-label-near whitespace-nowrap">⬇️ 下一步：{target.label}</div>
      </Html>
    </group>
  );
}

function RuinColumn({ x, z, height = 4 }: { x: number; z: number; height?: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.18, 0]}>
        <cylinderGeometry args={[0.72, 0.82, 0.36, 8]} />
        <meshStandardMaterial color="#b5a78c" flatShading />
      </mesh>
      <mesh position={[0, height / 2 + 0.25, 0]} castShadow>
        <cylinderGeometry args={[0.43, 0.55, height, 8]} />
        <meshStandardMaterial color="#d0c1a3" flatShading />
      </mesh>
      <mesh position={[0, height + 0.42, 0]}>
        <boxGeometry args={[1.3, 0.38, 1.3]} />
        <meshStandardMaterial color="#a8997d" flatShading />
      </mesh>
    </group>
  );
}

function HeritageNpc({ id, title, robe, available }: {
  id: HeritageNpcId; title: string; robe: string; available: boolean;
}) {
  const point = HERITAGE_NPCS[id];
  const nearby = useGame((state) => state.nearby === id);
  const marker = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (marker.current) marker.current.position.y = 2.65 + Math.sin(clock.elapsedTime * 3) * 0.12;
  });
  return (
    <group position={[point.x, 0, point.z]} rotation-y={point.rot}>
      <mesh position={[0, 0.62, 0]} castShadow>
        <cylinderGeometry args={[0.34, 0.48, 1.24, 8]} />
        <meshStandardMaterial color={robe} flatShading />
      </mesh>
      <mesh position={[0, 1.55, 0]} castShadow>
        <sphereGeometry args={[0.37, 12, 10]} />
        <meshStandardMaterial color="#f2c9a6" flatShading />
      </mesh>
      <mesh position={[0, 1.91, -0.04]}>
        <sphereGeometry args={[0.39, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#594b3b" flatShading />
      </mesh>
      {available && (
        <group ref={marker} position={[0, 2.65, 0]}>
          <mesh>
            <octahedronGeometry args={[0.2, 0]} />
            <meshStandardMaterial color="#ffcf33" emissive="#ffb300" emissiveIntensity={1.1} />
          </mesh>
        </group>
      )}
      <Html position={[0, available ? 3.3 : 2.55, 0]} center distanceFactor={12} zIndexRange={[5, 0]}>
        <div className={`world-label ${nearby ? "world-label-near" : ""}`}>{title}</div>
      </Html>
    </group>
  );
}

function InscriptionStone({ available }: { available: boolean }) {
  const nearby = useGame((state) => state.nearby === "heritage-inscription");
  return (
    <group position={[HERITAGE_INSCRIPTION.x, 0, HERITAGE_INSCRIPTION.z]}>
      <mesh position={[0, 1.15, 0]} rotation-z={-0.08} castShadow>
        <boxGeometry args={[1.8, 2.3, 0.38]} />
        <meshStandardMaterial color="#8d826d" flatShading />
      </mesh>
      {[-0.55, 0, 0.55].map((x) => (
        <mesh key={x} position={[x, 1.2, 0.205]}>
          <boxGeometry args={[0.08, 1.15, 0.025]} />
          <meshStandardMaterial color="#d7c59e" />
        </mesh>
      ))}
      <mesh position={[0, 0.08, 0]}>
        <cylinderGeometry args={[0.9, 1.1, 0.18, 8]} />
        <meshStandardMaterial color="#766e60" flatShading />
      </mesh>
      {available && (
        <mesh position={[0, 2.55, 0]}>
          <octahedronGeometry args={[0.17, 0]} />
          <meshStandardMaterial color="#ffcf33" emissive="#ffb300" emissiveIntensity={1.1} />
        </mesh>
      )}
      <Html position={[0, 2.85, 0]} center distanceFactor={12}>
        <div className={`world-label ${nearby ? "world-label-near" : ""}`}>文明遗迹碑文</div>
      </Html>
    </group>
  );
}

export function HeritageWorld() {
  const profile = useProfiles((state) => state.profiles.find((item) => item.id === state.activeProfileId));
  const progress = profile?.campaignProgress ?? initialCampaignProgress;
  const nextQuest = getNextCampaignQuest(progress);
  const active = progress.activeQuestId;
  const isNextFor = (npcId: string) => !active && nextQuest?.npcId === npcId;
  return (
    <group>
      <HeritageWaypoint />
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[64, 64]} />
        <meshStandardMaterial color="#c8b99b" roughness={1} />
      </mesh>
      <mesh position={[-1, 0.025, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[40, 3.2]} />
        <meshStandardMaterial color="#e4d4b5" roughness={1} />
      </mesh>
      <mesh position={[5, 0.03, -4]} rotation-x={-Math.PI / 2} rotation-z={0.55}>
        <planeGeometry args={[2.5, 13]} />
        <meshStandardMaterial color="#e4d4b5" roughness={1} />
      </mesh>
      <mesh position={[6, 0.03, -5]} rotation-x={-Math.PI / 2} rotation-z={-0.65}>
        <planeGeometry args={[2.5, 13]} />
        <meshStandardMaterial color="#e4d4b5" roughness={1} />
      </mesh>
      <mesh position={[1, 0.04, -2]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[5.5, 32]} />
        <meshStandardMaterial color="#d9c7a5" roughness={1} />
      </mesh>
      <mesh position={[13.5, 0.035, 9]} rotation={[-Math.PI / 2, 0, Math.atan2(3, 18)]}>
        <planeGeometry args={[2.5, 18.25]} />
        <meshStandardMaterial color="#e4d4b5" roughness={1} />
      </mesh>
      <group position={[HERITAGE_ECHO_ARENA.x, 0, HERITAGE_ECHO_ARENA.z]}>
        <mesh position={[0, 0.12, 0]}>
          <cylinderGeometry args={[2.5, 2.9, 0.24, 12]} />
          <meshStandardMaterial color="#8e8069" flatShading />
        </mesh>
        <mesh position={[0, 0.28, 0]} rotation-x={-Math.PI / 2}>
          <ringGeometry args={[1.8, 2.25, 32]} />
          <meshBasicMaterial color="#bda2d8" transparent opacity={0.75} side={THREE.DoubleSide} />
        </mesh>
        <Html position={[0, 2.1, 0]} center distanceFactor={12}>
          <div className="world-label world-label-landmark">✧ 回响观测台核心 ✧</div>
        </Html>
      </group>
      {HERITAGE_COLUMNS.map(({ x, z, height }) => (
        <RuinColumn key={`${x}-${z}`} x={x} z={z} height={height} />
      ))}
      <group position={[5, 0, -15]}>
        <mesh position={[0, 2, 0]} castShadow>
          <boxGeometry args={[7, 4, 1.2]} />
          <meshStandardMaterial color="#a89a7e" flatShading />
        </mesh>
        {[-2.5, 2.5].map((x) => <RuinColumn key={x} x={x} z={0} height={3.6} />)}
      </group>
      <InscriptionStone available={false} />
      <HeritageNpc id="heritage-poet" title="诗文讲习师" robe="#8a6c9f" available={isNextFor("heritage-poet")} />
      <HeritageNpc id="heritage-surveyor" title="遗迹测绘员" robe="#668c83" available={isNextFor("heritage-surveyor")} />
      <HeritageNpc id="heritage-guide" title="文明遗迹向导" robe="#b77b4f" available={isNextFor("heritage-guide") || isChapterComplete(progress, "ch4")} />
      {isChapterComplete(progress, "ch4") && (
        <Html position={[12, 3.2, 0]} center distanceFactor={14}>
          <div className="world-label world-label-near">✓ 诗与文明远征完成</div>
        </Html>
      )}
    </group>
  );
}
