import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { useGame } from "../store";
import { useProfiles } from "../learning/profiles";
import { initialCampaignProgress, isChapterComplete } from "../content/campaigns/runtime";
import { FOREST_NPCS } from "../sim/world";
import type { ForestNpcId } from "../sim/quest";

const TREES = [
  [-23, -14, 1.4], [-18, -10, 1.1], [-13, -15, 1.3], [-7, -15, 1.2],
  [0, -16, 1.4], [-22, 1, 1.2], [-17, 8, 1.5], [-12, 14, 1.1],
  [-7, 12, 1.4], [-2, 14, 1.2], [2, -11, 1.1], [-22, 17, 1.3],
] as const;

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
  const chineseDone = progress.completedQuestIds.includes("ch2-chinese-reading");
  const mathDone = progress.completedQuestIds.includes("ch2-math-patterns");
  const englishDone = progress.completedQuestIds.includes("ch2-english-world");
  const active = progress.activeQuestId;
  return (
    <group>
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
      {TREES.map(([x, z, scale], index) => <ForestTree key={index} x={x} z={z} scale={scale} />)}
      {Array.from({ length: 9 }, (_, index) => (
        <mesh key={index} position={[-19 + index * 2.3, 0.35, 4 + Math.sin(index * 2) * 1.5]} castShadow>
          <dodecahedronGeometry args={[0.45 + (index % 3) * 0.12, 0]} />
          <meshStandardMaterial color={index % 2 ? "#8b9b8d" : "#a6aa9b"} flatShading />
        </mesh>
      ))}
      <group position={[-1, 0, -1]}>
        <mesh position={[0, 0.65, 0]} castShadow>
          <cylinderGeometry args={[1.5, 1.8, 1.3, 8]} />
          <meshStandardMaterial color="#7e8d83" flatShading />
        </mesh>
        <mesh position={[0, 1.55, 0]}>
          <octahedronGeometry args={[0.55, 0]} />
          <meshStandardMaterial color="#9ff0ff" emissive="#4fd8ff" emissiveIntensity={1.3} />
        </mesh>
        <pointLight position={[0, 2, 0]} color="#7fe8ff" intensity={8} distance={10} />
        <Html position={[0, 2.5, 0]} center distanceFactor={14}>
          <div className="world-label">森林规律之石</div>
        </Html>
      </group>
      <ForestNpc id="forest-archivist" title="森林档案员" robe="#6b8cbd" available={!chineseDone && !active} />
      <ForestNpc id="forest-naturalist" title="自然观察员" robe="#548c58" available={chineseDone && !mathDone && !active} />
      <ForestNpc id="forest-scout" title="森林向导" robe="#bd8750" available={mathDone && !englishDone && !active} />
      {isChapterComplete(progress, "ch2") && (
        <Html position={[1.5, 3.2, 5]} center distanceFactor={14}>
          <div className="world-label world-label-near">✓ 森林远征完成</div>
        </Html>
      )}
    </group>
  );
}
