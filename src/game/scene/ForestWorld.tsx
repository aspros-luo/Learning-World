import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { useGame } from "../store";
import { useProfiles } from "../learning/profiles";
import { getNextCampaignQuest, initialCampaignProgress, isChapterComplete } from "../content/campaigns/runtime";
import { FOREST_GUARDIAN, FOREST_NPCS, FOREST_PATTERN_STONE, FOREST_ROCKS, FOREST_TREES } from "../sim/world";
import type { ForestNpcId } from "../sim/quest";
import { getQuestWaypoint } from "../sim/navigation";

function ForestWaypoint() {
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

function ForestTree({ x, z, scale }: { x: number; z: number; scale: number }) {
  return (
    <group position={[x, 0, z]} scale={scale}>
      <mesh position={[0, 1.1, 0]} castShadow>
        <cylinderGeometry args={[0.22, 0.32, 2.2, 7]} />
        <meshStandardMaterial color="#765037" flatShading />
      </mesh>
      <mesh position={[0, 3, 0]} castShadow>
        <coneGeometry args={[1.45, 2.8, 7]} />
        <meshStandardMaterial color="#347b4b" flatShading />
      </mesh>
      <mesh position={[0.35, 3.9, 0.1]} castShadow>
        <coneGeometry args={[1.05, 2.1, 7]} />
        <meshStandardMaterial color="#559b59" flatShading />
      </mesh>
    </group>
  );
}

function ForestNpc({ id, title, robe, available }: { id: ForestNpcId; title: string; robe: string; available: boolean }) {
  const point = FOREST_NPCS[id];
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

export function ForestWorld() {
  const profile = useProfiles((state) => state.profiles.find((item) => item.id === state.activeProfileId));
  const progress = profile?.campaignProgress ?? initialCampaignProgress;
  const nextQuest = getNextCampaignQuest(progress);
  const active = progress.activeQuestId;
  const isNextFor = (npcId: string) => !active && nextQuest?.npcId === npcId;
  const signalPatternReady = progress.completedQuestIds.includes("ch2-signal-pattern-design");
  const beaconLit = progress.completedQuestIds.includes("ch2-english-visitor-message");
  return (
    <group>
      <ForestWaypoint />
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[64, 64]} />
        <meshStandardMaterial color="#7eae61" roughness={1} />
      </mesh>
      <mesh position={[-8, 0.025, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[35, 3]} />
        <meshStandardMaterial color="#d8c18c" roughness={1} />
      </mesh>
      <mesh position={[-5, 0.03, -3.5]} rotation-x={-Math.PI / 2} rotation-z={-0.45}>
        <planeGeometry args={[2.2, 12]} />
        <meshStandardMaterial color="#d8c18c" roughness={1} />
      </mesh>
      <mesh position={[-1, 0.035, 2.5]} rotation-x={-Math.PI / 2} rotation-z={0.25}>
        <planeGeometry args={[2, 8]} />
        <meshStandardMaterial color="#d8c18c" roughness={1} />
      </mesh>
      <mesh position={[3, 0.035, -2]} rotation-x={-Math.PI / 2} rotation-z={0.785}>
        <planeGeometry args={[2, 5.7]} />
        <meshStandardMaterial color="#d8c18c" roughness={1} />
      </mesh>
      {/* The newly lit beacon points toward the Forest Warden's clearing. */}
      <mesh
        position={[
          (FOREST_PATTERN_STONE.x + FOREST_GUARDIAN.x) / 2,
          0.035,
          (FOREST_PATTERN_STONE.z + FOREST_GUARDIAN.z) / 2,
        ]}
        rotation={[
          -Math.PI / 2,
          0,
          Math.atan2(FOREST_GUARDIAN.x - FOREST_PATTERN_STONE.x, FOREST_GUARDIAN.z - FOREST_PATTERN_STONE.z),
        ]}
      >
        <planeGeometry args={[
          2.2,
          Math.hypot(FOREST_GUARDIAN.x - FOREST_PATTERN_STONE.x, FOREST_GUARDIAN.z - FOREST_PATTERN_STONE.z),
        ]} />
        <meshStandardMaterial color="#d8c18c" roughness={1} />
      </mesh>
      {FOREST_TREES.map(([x, z, scale], index) => <ForestTree key={index} x={x} z={z} scale={scale} />)}
      {FOREST_ROCKS.map((rock, index) => (
        <mesh key={index} position={[rock.x, 0.35, rock.z]} castShadow>
          <dodecahedronGeometry args={[rock.r, 0]} />
          <meshStandardMaterial color={index % 2 ? "#8b9b8d" : "#a6aa9b"} flatShading />
        </mesh>
      ))}
      <group position={[FOREST_PATTERN_STONE.x, 0, FOREST_PATTERN_STONE.z]}>
        <mesh position={[0, 0.65, 0]} castShadow>
          <cylinderGeometry args={[1.5, 1.8, 1.3, 8]} />
          <meshStandardMaterial color="#7e8d83" flatShading />
        </mesh>
        <group rotation-y={signalPatternReady ? Math.PI / 4 : 0}>
          {Array.from({ length: 4 }, (_, index) => {
            const angle = index * Math.PI / 2;
            return (
              <mesh
                key={index}
                position={[Math.cos(angle) * 1.12, 0.86, Math.sin(angle) * 1.12]}
                rotation-y={angle}
                castShadow
              >
                <boxGeometry args={[0.82, 0.22, 0.58]} />
                <meshStandardMaterial
                  color={signalPatternReady ? "#6caeb8" : "#65766e"}
                  emissive={signalPatternReady ? "#286b7b" : "#172b29"}
                  emissiveIntensity={signalPatternReady ? 0.7 : 0.05}
                  flatShading
                />
              </mesh>
            );
          })}
        </group>
        <mesh position={[0, 1.55, 0]}>
          <octahedronGeometry args={[0.55, 0]} />
          <meshStandardMaterial
            color={beaconLit ? "#d8fbff" : signalPatternReady ? "#9ff0ff" : "#788f91"}
            emissive={beaconLit ? "#4fd8ff" : signalPatternReady ? "#287e9c" : "#263f42"}
            emissiveIntensity={beaconLit ? 2.4 : signalPatternReady ? 1.15 : 0.2}
          />
        </mesh>
        {signalPatternReady && (
          <mesh position={[0, 0.72, 0]} rotation-x={-Math.PI / 2}>
            <ringGeometry args={[1.9, 2.15, 40]} />
            <meshBasicMaterial color={beaconLit ? "#72e9ff" : "#58b8d2"} transparent opacity={beaconLit ? 0.95 : 0.55} side={THREE.DoubleSide} />
          </mesh>
        )}
        {beaconLit && (
          <mesh position={[0, 5.2, 0]}>
            <cylinderGeometry args={[0.08, 0.38, 8, 10, 1, true]} />
            <meshBasicMaterial color="#8beaff" transparent opacity={0.22} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
        )}
        <pointLight position={[0, 2, 0]} color="#7fe8ff" intensity={beaconLit ? 18 : signalPatternReady ? 8 : 1.5} distance={beaconLit ? 22 : 10} />

        <Html position={[0, 2.5, 0]} center distanceFactor={14}>
          <div className="world-label">
            {beaconLit ? "森林信标 · 已稳定点亮" : signalPatternReady ? "信号石阵 · 图案已校准" : "古代信号石阵"}
          </div>
        </Html>
      </group>
      <ForestNpc id="forest-archivist" title="森林档案员" robe="#6b8cbd" available={isNextFor("forest-archivist")} />
      <ForestNpc id="forest-naturalist" title="自然观察员" robe="#548c58" available={isNextFor("forest-naturalist")} />
      <ForestNpc id="forest-scout" title="森林向导" robe="#bd8750" available={isNextFor("forest-scout") || isChapterComplete(progress, "ch2")} />
      {isChapterComplete(progress, "ch2") && (
        <Html position={[1.5, 3.2, 5]} center distanceFactor={14}>
          <div className="world-label world-label-near">✓ 森林远征完成</div>
        </Html>
      )}
    </group>
  );
}
