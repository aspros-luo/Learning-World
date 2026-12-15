import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { useGame } from "../store";
import { useProfiles } from "../learning/profiles";
import { initialCampaignProgress, isChapterComplete } from "../content/campaigns/runtime";
import { CITY_BLUEPRINT_BOARD, CITY_NPCS } from "../sim/world";
import type { CityNpcId } from "../sim/quest";
import { getQuestWaypoint } from "../sim/navigation";

function CityWaypoint() {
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

function CityBuilding({ x, z, width, height, color, roof }: {
  x: number; z: number; width: number; height: number; color: string; roof: string;
}) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, height, width * 0.78]} />
        <meshStandardMaterial color={color} flatShading />
      </mesh>
      <mesh position={[0, height + 0.35, 0]} rotation-y={Math.PI / 4} castShadow>
        <coneGeometry args={[width * 0.72, 0.7, 4]} />
        <meshStandardMaterial color={roof} flatShading />
      </mesh>
      <mesh position={[0, 1.05, width * 0.39 + 0.025]}>
        <boxGeometry args={[0.75, 1.5, 0.06]} />
        <meshStandardMaterial color="#704a37" />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * width * 0.27, height * 0.62, width * 0.39 + 0.03]}>
          <boxGeometry args={[0.48, 0.55, 0.06]} />
          <meshStandardMaterial color="#b9e9f4" emissive="#6eb8d0" emissiveIntensity={0.2} />
        </mesh>
      ))}
    </group>
  );
}

function CityNpc({ id, title, robe, available }: {
  id: CityNpcId; title: string; robe: string; available: boolean;
}) {
  const point = CITY_NPCS[id];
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
        <meshStandardMaterial color="#533b2d" flatShading />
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

function BlueprintBoard({ available }: { available: boolean }) {
  const nearby = useGame((state) => state.nearby === "city-blueprint-board");
  return (
    <group position={[CITY_BLUEPRINT_BOARD.x, 0, CITY_BLUEPRINT_BOARD.z]}>
      <mesh position={[0, 0.55, 0]} castShadow>
        <boxGeometry args={[2.8, 0.22, 1.8]} />
        <meshStandardMaterial color="#8a603d" flatShading />
      </mesh>
      {[[-1.1, -0.65], [1.1, -0.65], [-1.1, 0.65], [1.1, 0.65]].map(([x, z], index) => (
        <mesh key={index} position={[x ?? 0, 0.28, z ?? 0]}>
          <cylinderGeometry args={[0.07, 0.09, 0.55, 6]} />
          <meshStandardMaterial color="#765035" />
        </mesh>
      ))}
      <mesh position={[0, 0.69, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[2.45, 1.45]} />
        <meshStandardMaterial color="#f3e7c6" />
      </mesh>
      <mesh position={[-0.45, 0.705, -0.1]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[0.9, 0.7]} />
        <meshStandardMaterial color="#8fc4d4" />
      </mesh>
      <mesh position={[0.55, 0.71, 0.12]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[0.75, 0.85]} />
        <meshStandardMaterial color="#a7c77a" />
      </mesh>
      {available && (
        <mesh position={[0, 1.25, 0]}>
          <octahedronGeometry args={[0.17, 0]} />
          <meshStandardMaterial color="#ffcf33" emissive="#ffb300" emissiveIntensity={1.1} />
        </mesh>
      )}
      <Html position={[0, 1.45, 0]} center distanceFactor={12}>
        <div className={`world-label ${nearby ? "world-label-near" : ""}`}>城市规划图</div>
      </Html>
    </group>
  );
}

export function CityWorld() {
  const profile = useProfiles((state) => state.profiles.find((item) => item.id === state.activeProfileId));
  const progress = profile?.campaignProgress ?? initialCampaignProgress;
  const chineseDone = progress.completedQuestIds.includes("ch3-chinese-expression");
  const mathDone = progress.completedQuestIds.includes("ch3-math-modeling");
  const englishDone = progress.completedQuestIds.includes("ch3-english-cooperation");
  const blueprintRecorded = progress.collectedClueIds.includes("city-blueprint-observation");
  const active = progress.activeQuestId;
  return (
    <group>
      <CityWaypoint />
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[64, 64]} />
        <meshStandardMaterial color="#c9c8b5" roughness={1} />
      </mesh>
      <mesh position={[-1, 0.025, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[40, 3.2]} />
        <meshStandardMaterial color="#e8d6ad" roughness={1} />
      </mesh>
      <mesh position={[5, 0.03, -4]} rotation-x={-Math.PI / 2} rotation-z={0.55}>
        <planeGeometry args={[2.5, 13]} />
        <meshStandardMaterial color="#e8d6ad" roughness={1} />
      </mesh>
      <mesh position={[6, 0.03, -5]} rotation-x={-Math.PI / 2} rotation-z={-0.65}>
        <planeGeometry args={[2.5, 13]} />
        <meshStandardMaterial color="#e8d6ad" roughness={1} />
      </mesh>
      <mesh position={[1, 0.04, -2]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[5.5, 32]} />
        <meshStandardMaterial color="#e2c994" roughness={1} />
      </mesh>
      <CityBuilding x={-18} z={-9} width={5} height={4.4} color="#e7d8bd" roof="#547eb6" />
      <CityBuilding x={-17} z={10} width={4.5} height={3.8} color="#e8d6b8" roof="#c77b4c" />
      <CityBuilding x={-6} z={-15} width={5.2} height={4.8} color="#e6dfc9" roof="#6a9b79" />
      <CityBuilding x={11} z={-14} width={5.5} height={5.2} color="#e4d9c5" roof="#8d76b4" />
      <CityBuilding x={20} z={-8} width={4.6} height={4.1} color="#e8d6b8" roof="#c77b4c" />
      <CityBuilding x={21} z={11} width={5.5} height={5} color="#e6dfc9" roof="#547eb6" />
      {[-12, -4, 4, 12].map((x) => (
        <group key={x} position={[x, 0, 13]}>
          <mesh position={[0, 1.7, 0]}>
            <cylinderGeometry args={[0.12, 0.16, 3.4, 7]} />
            <meshStandardMaterial color="#6d6556" />
          </mesh>
          <mesh position={[0, 3.4, 0]}>
            <sphereGeometry args={[0.34, 8, 8]} />
            <meshStandardMaterial color="#f8d778" emissive="#e8a73b" emissiveIntensity={0.8} />
          </mesh>
        </group>
      ))}
      <BlueprintBoard available={chineseDone && !blueprintRecorded && !active} />
      <CityNpc id="city-scribe" title="城市记录官" robe="#5f7fae" available={!chineseDone && !active} />
      <CityNpc id="city-engineer" title="城市工程师" robe="#548d75" available={chineseDone && blueprintRecorded && !mathDone && !active} />
      <CityNpc id="city-ambassador" title="国际交流使者" robe="#b77b4f" available={(mathDone && !englishDone && !active) || isChapterComplete(progress, "ch3")} />
      {isChapterComplete(progress, "ch3") && (
        <Html position={[12, 3.2, 0]} center distanceFactor={14}>
          <div className="world-label world-label-near">✓ 智慧之城远征完成</div>
        </Html>
      )}
    </group>
  );
}
