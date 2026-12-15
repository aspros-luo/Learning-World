import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { useGame } from "../store";
import { useProfiles } from "../learning/profiles";
import { initialCampaignProgress } from "../content/campaigns/runtime";
import { getQuestWaypoint } from "../sim/navigation";
import { TRIAL_NPCS } from "../sim/world";
import type { TrialNpcId } from "../sim/quest";

function TrialWaypoint() {
  const stage = useGame((state) => state.stage);
  const xp = useGame((state) => state.xp);
  const coins = useGame((state) => state.coins);
  const rewardClaimed = useGame((state) => state.rewardClaimed);
  const campaign = useProfiles((state) => state.profiles.find((profile) => profile.id === state.activeProfileId)?.campaignProgress ?? initialCampaignProgress);
  const target = getQuestWaypoint({ stage, xp, coins, rewardClaimed, crossedBridge: campaign.crossedBridge, lighthouseBriefed: campaign.lighthouseBriefed }, campaign);
  const marker = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (marker.current) {
      marker.current.position.y = 1.9 + Math.sin(clock.elapsedTime * 2.5) * 0.2;
      marker.current.rotation.y = clock.elapsedTime;
    }
  });
  if (!target) return null;
  return (
    <group position={[target.x, 0, target.z]}>
      <mesh position={[0, 0.08, 0]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.7, 0.98, 32]} />
        <meshBasicMaterial color="#ffe16b" transparent opacity={0.9} side={THREE.DoubleSide} />
      </mesh>
      <group ref={marker} position={[0, 1.9, 0]}>
        <mesh><octahedronGeometry args={[0.28, 0]} /><meshStandardMaterial color="#fff5bd" emissive="#ffd34e" emissiveIntensity={1.5} /></mesh>
      </group>
      <Html position={[0, 2.6, 0]} center distanceFactor={14}>
        <div className="world-label world-label-near whitespace-nowrap">⬇️ 下一步：{target.label}</div>
      </Html>
    </group>
  );
}

function TrialCharacter({ id, title, robe, available }: { id: TrialNpcId; title: string; robe: string; available: boolean }) {
  const point = TRIAL_NPCS[id];
  const nearby = useGame((state) => state.nearby === id);
  const marker = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (marker.current) marker.current.position.y = 2.7 + Math.sin(clock.elapsedTime * 3) * 0.14; });
  return (
    <group position={[point.x, 0, point.z]} rotation-y={point.rot}>
      <mesh position={[0, 0.64, 0]} castShadow><cylinderGeometry args={[0.34, 0.5, 1.28, 8]} /><meshStandardMaterial color={robe} flatShading /></mesh>
      <mesh position={[0, 1.58, 0]} castShadow><sphereGeometry args={[0.38, 12, 10]} /><meshStandardMaterial color="#f2c9a6" flatShading /></mesh>
      <mesh position={[0, 1.95, -0.04]}><sphereGeometry args={[0.4, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#493b57" flatShading /></mesh>
      {available && <group ref={marker} position={[0, 2.7, 0]}><mesh><octahedronGeometry args={[0.22, 0]} /><meshStandardMaterial color="#ffdc63" emissive="#ffb300" emissiveIntensity={1.4} /></mesh></group>}
      <Html position={[0, available ? 3.35 : 2.6, 0]} center distanceFactor={12}>
        <div className={`world-label ${nearby ? "world-label-near" : ""}`}>{title}</div>
      </Html>
    </group>
  );
}

function StarPillar({ x, z, height, color }: { x: number; z: number; height: number; color: string }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, height / 2, 0]} castShadow><cylinderGeometry args={[0.45, 0.72, height, 6]} /><meshStandardMaterial color={color} flatShading metalness={0.12} roughness={0.65} /></mesh>
      <mesh position={[0, height + 0.4, 0]}><octahedronGeometry args={[0.62, 0]} /><meshStandardMaterial color="#e9dcff" emissive={color} emissiveIntensity={0.7} /></mesh>
    </group>
  );
}

function TrialPath({ ax, az, bx, bz, width = 2.4 }: { ax: number; az: number; bx: number; bz: number; width?: number }) {
  const length = Math.hypot(bx - ax, bz - az);
  const angle = Math.atan2(bx - ax, bz - az);
  return <mesh position={[(ax + bx) / 2, 0.025, (az + bz) / 2]} rotation={[-Math.PI / 2, 0, angle]}><planeGeometry args={[width, length]} /><meshStandardMaterial color="#b9a9d7" roughness={1} /></mesh>;
}

export function TrialWorld() {
  const profile = useProfiles((state) => state.profiles.find((item) => item.id === state.activeProfileId));
  const progress = profile?.campaignProgress ?? initialCampaignProgress;
  const chineseDone = progress.completedQuestIds.includes("ch5-chinese-synthesis");
  const mathDone = progress.completedQuestIds.includes("ch5-math-synthesis");
  const englishDone = progress.completedQuestIds.includes("ch5-english-synthesis");
  const active = progress.activeQuestId;
  const allCommissionsDone = chineseDone && mathDone && englishDone;
  return (
    <group>
      <TrialWaypoint />
      <mesh rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[68, 68]} /><meshStandardMaterial color="#34334e" roughness={1} /></mesh>
      <mesh position={[0, 0.025, 0]} rotation-x={-Math.PI / 2}><circleGeometry args={[13, 48]} /><meshStandardMaterial color="#4c486b" roughness={0.9} /></mesh>
      <TrialPath ax={-22} az={0} bx={-12} bz={0} />
      <TrialPath ax={-12} az={0} bx={0} bz={-10} />
      <TrialPath ax={0} az={-10} bx={11} bz={0} />
      <TrialPath ax={11} az={0} bx={20} bz={-10} />
      <TrialPath ax={20} az={-10} bx={20} bz={-17} width={2} />
      <StarPillar x={-5} z={13} height={5.2} color="#6b9bd6" />
      <StarPillar x={5} z={-17} height={4.4} color="#9a80d4" />
      <StarPillar x={17} z={13} height={5.8} color="#5cabc1" />
      <StarPillar x={-17} z={-18} height={4.8} color="#d5a45b" />
      <group position={[20, 0, -18]}>
        <mesh position={[0, 2.3, 0]} castShadow><torusGeometry args={[2.2, 0.35, 8, 6]} /><meshStandardMaterial color="#e4c875" metalness={0.35} roughness={0.45} /></mesh>
        <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[2.7, 3.2, 0.4, 8]} /><meshStandardMaterial color="#82769d" flatShading /></mesh>
        <Html position={[0, 4.2, 0]} center distanceFactor={13}><div className="world-label world-label-landmark">✦ 星辰试炼之门 ✦</div></Html>
      </group>
      <TrialCharacter id="trial-archivist" title="星辰档案员" robe="#587ca8" available={!chineseDone && !active} />
      <TrialCharacter id="trial-engineer" title="资源调度工程师" robe="#668d82" available={chineseDone && !mathDone && !active} />
      <TrialCharacter id="trial-envoy" title="远征交流使者" robe="#a47aaf" available={mathDone && !englishDone && !active} />
      <TrialCharacter id="star-guardian" title="星辰守护者" robe="#b48c4d" available={allCommissionsDone && !progress.finalTrialCompleted && !active} />
      {progress.finalTrialCompleted && <Html position={[20, 4.6, -18]} center distanceFactor={13}><div className="world-label world-label-near">✓ 五年级远征完成</div></Html>}
    </group>
  );
}
