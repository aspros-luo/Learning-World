import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import { useRef } from "react";
import * as THREE from "three";
import { useGame } from "../store";
import { getQuestWaypoint } from "../sim/navigation";
import { initialProgress } from "../sim/quest";
import { useProfiles } from "../learning/profiles";
import { getNextCampaignQuest, initialCampaignProgress } from "../content/campaigns/runtime";
import { SECOND_SEMESTER_BOSS_ARENAS, SECOND_SEMESTER_NPCS } from "../sim/world";
import type { NpcId } from "../sim/quest";

const NPC_LABELS: Partial<Record<NpcId, string>> = {
  "heritage-poet": "诗文讲习师",
  "forest-archivist": "古典档案员",
  "heritage-surveyor": "石阵测绘员",
  "forest-naturalist": "数字规律研究员",
  "city-scribe": "汉字研究员",
  "city-engineer": "工坊工程师",
  merchant: "资源调度员",
  "forest-scout": "远征策略向导",
  "heritage-guide": "文化遗产讲解员",
  "city-ambassador": "语言交流使者",
  "trial-engineer": "信号分析师",
  "trial-envoy": "中枢联络员",
};

const CHAPTER_STYLE = {
  ch6: { ground: "#5a5875", path: "#b8a9cf", accent: "#9a87c8", title: "记忆之门 · 旧档案谷" },
  ch7: { ground: "#586c62", path: "#c5b58b", accent: "#d1a65d", title: "文字与立体 · 地下工坊" },
  ch8: { ground: "#263c62", path: "#839fc4", accent: "#69c8e8", title: "远征终章 · 星辰中枢" },
} as const;

function SecondSemesterNpc({ id, position, available }: {
  id: NpcId; position: { x: number; z: number; rot: number }; available: boolean;
}) {
  const nearby = useGame((state) => state.nearby === id);
  const marker = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (marker.current) marker.current.position.y = 2.55 + Math.sin(clock.elapsedTime * 3) * 0.14;
  });
  const color = id.startsWith("heritage-") ? "#9275a8" : id.startsWith("city-") ? "#6c9c91" : id.startsWith("forest-") ? "#6e9a62" : "#c28d54";
  return (
    <group position={[position.x, 0, position.z]} rotation-y={position.rot}>
      <mesh position={[0, 0.65, 0]} castShadow>
        <cylinderGeometry args={[0.34, 0.49, 1.3, 8]} />
        <meshStandardMaterial color={color} flatShading />
      </mesh>
      <mesh position={[0, 1.55, 0]} castShadow>
        <sphereGeometry args={[0.37, 12, 10]} />
        <meshStandardMaterial color="#f2c9a6" flatShading />
      </mesh>
      <mesh position={[0, 1.9, -0.04]}>
        <sphereGeometry args={[0.39, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#493b57" />
      </mesh>
      {available && <group ref={marker} position={[0, 2.55, 0]}>
        <mesh><octahedronGeometry args={[0.2, 0]} /><meshStandardMaterial color="#ffdc63" emissive="#ffb300" emissiveIntensity={1.3} /></mesh>
      </group>}
      <Html position={[0, available ? 3.25 : 2.55, 0]} center distanceFactor={12} zIndexRange={[5, 0]}>
        <div className={`world-label ${nearby ? "world-label-near" : ""}`}>{NPC_LABELS[id] ?? "远征伙伴"}</div>
      </Html>
    </group>
  );
}

function Landmark({ chapterId }: { chapterId: keyof typeof CHAPTER_STYLE }) {
  const style = CHAPTER_STYLE[chapterId];
  const boss = SECOND_SEMESTER_BOSS_ARENAS[chapterId];
  return (
    <group>
      <mesh position={[0, 0.1, 0]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[8, 48]} />
        <meshStandardMaterial color={style.path} roughness={1} />
      </mesh>
      {[-17, -8, 1, 10].map((x, i) => (
        <group key={x} position={[x, 0, i % 2 ? 12 : -14]}>
          <mesh position={[0, 2.1, 0]} castShadow>
            <cylinderGeometry args={[0.55, 0.82, 4.2, 7]} />
            <meshStandardMaterial color={chapterId === "ch7" ? "#8a846d" : "#626d8d"} flatShading />
          </mesh>
          <mesh position={[0, 4.45, 0]}>
            <octahedronGeometry args={[0.72, 0]} />
            <meshStandardMaterial color={style.accent} emissive={style.accent} emissiveIntensity={0.45} />
          </mesh>
        </group>
      ))}
      <group position={[boss.x, 0, boss.z]}>
        <mesh position={[0, 0.08, 0]} rotation-x={-Math.PI / 2}>
          <ringGeometry args={[2.3, 3.2, 48]} />
          <meshBasicMaterial color={style.accent} transparent opacity={0.65} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 1.2, 0]} castShadow>
          <cylinderGeometry args={[1.2, 1.7, 2.4, 8]} />
          <meshStandardMaterial color="#4b5271" metalness={0.25} roughness={0.6} flatShading />
        </mesh>
        <mesh position={[0, 2.8, 0]}>
          <octahedronGeometry args={[0.8, 0]} />
          <meshStandardMaterial color={style.accent} emissive={style.accent} emissiveIntensity={0.8} />
        </mesh>
        <Html position={[0, 4, 0]} center distanceFactor={13}>
          <div className="world-label world-label-landmark">✦ 本章守护者试炼场 ✦</div>
        </Html>
      </group>
    </group>
  );
}


function ChapterSetpiece({ chapterId }: { chapterId: keyof typeof CHAPTER_STYLE }) {
  if (chapterId === "ch6") {
    return (
      <group position={[-20, 0, -21]}>
        {[-2.1, 2.1].map((x) => (
          <mesh key={x} position={[x, 2.1, 0]} castShadow>
            <boxGeometry args={[0.85, 4.2, 0.9]} />
            <meshStandardMaterial color="#8b83a8" flatShading />
          </mesh>
        ))}
        <mesh position={[0, 4.25, 0]} castShadow>
          <boxGeometry args={[5.1, 0.65, 1.1]} />
          <meshStandardMaterial color="#aaa0c1" flatShading />
        </mesh>
        <mesh position={[0, 2.35, 0.2]}>
          <torusGeometry args={[1.55, 0.18, 8, 24]} />
          <meshStandardMaterial color="#d6c5f5" emissive="#8066c2" emissiveIntensity={0.55} />
        </mesh>
        <mesh position={[0, 2.35, 0.2]}>
          <octahedronGeometry args={[0.58, 0]} />
          <meshStandardMaterial color="#b8d9f2" emissive="#7b9bd1" emissiveIntensity={0.8} />
        </mesh>
        <Html position={[0, 5.1, 0]} center distanceFactor={16}>
          <div className="world-label world-label-landmark">✧ 记忆之门 · 旧档案入口 ✧</div>
        </Html>
      </group>
    );
  }

  if (chapterId === "ch7") {
    return (
      <group position={[-20, 0, 20]}>
        <mesh position={[0, 1.25, 0]} castShadow>
          <cylinderGeometry args={[2.2, 2.4, 2.5, 10]} />
          <meshStandardMaterial color="#8b9b83" flatShading />
        </mesh>
        <mesh position={[0, 2.55, 0]}>
          <cylinderGeometry args={[2.25, 2.25, 0.18, 10]} />
          <meshStandardMaterial color="#d3bd8c" metalness={0.25} />
        </mesh>
        {[-2.8, 2.8].map((x) => (
          <group key={x} position={[x, 1.8, 0]}>
            <mesh rotation-z={Math.PI / 2}>
              <torusGeometry args={[1.05, 0.18, 8, 20]} />
              <meshStandardMaterial color="#c6a66b" metalness={0.45} />
            </mesh>
            <mesh>
              <cylinderGeometry args={[0.22, 0.22, 2.5, 8]} />
              <meshStandardMaterial color="#9b8a67" />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 3.2, 0]}>
          <octahedronGeometry args={[0.42, 0]} />
          <meshStandardMaterial color="#e7d18e" emissive="#9c7c38" emissiveIntensity={0.45} />
        </mesh>
        <Html position={[0, 4.1, 0]} center distanceFactor={16}>
          <div className="world-label world-label-landmark">⚙ 地下工坊 · 储水与齿轮核心</div>
        </Html>
      </group>
    );
  }

  return (
    <group position={[-20, 0, -21]}>
      <mesh position={[0, 2.6, 0]} castShadow>
        <cylinderGeometry args={[0.7, 1.2, 5.2, 8]} />
        <meshStandardMaterial color="#637fa9" metalness={0.35} flatShading />
      </mesh>
      <mesh position={[0, 5.35, 0]}>
        <octahedronGeometry args={[1.05, 0]} />
        <meshStandardMaterial color="#a6e9ff" emissive="#48b8e8" emissiveIntensity={1.1} />
      </mesh>
      {[1.8, 2.5, 3.2].map((radius, index) => (
        <mesh key={radius} position={[0, 2.7 + index * 0.5, 0]} rotation-x={Math.PI / 2} rotation-z={index * 0.45}>
          <torusGeometry args={[radius, 0.08, 8, 32]} />
          <meshStandardMaterial color="#8ccef1" emissive="#4aa5dc" emissiveIntensity={0.55} />
        </mesh>
      ))}
      <Html position={[0, 6.8, 0]} center distanceFactor={16}>
        <div className="world-label world-label-landmark">✦ 星辰中枢 · 全年信号网络 ✦</div>
      </Html>
    </group>
  );
}

function SecondSemesterWaypoint() {
  const stage = useGame((state) => state.stage);
  const xp = useGame((state) => state.xp);
  const coins = useGame((state) => state.coins);
  const rewardClaimed = useGame((state) => state.rewardClaimed);
  const profile = useProfiles((state) => state.profiles.find((item) => item.id === state.activeProfileId));
  const campaign = profile?.campaignProgress ?? initialCampaignProgress;
  const progress = { ...initialProgress, stage, xp, coins, rewardClaimed, crossedBridge: campaign.crossedBridge };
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
      <mesh position={[0, 0.08, 0]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.7, 0.95, 32]} />
        <meshBasicMaterial color="#ffd34e" transparent opacity={0.9} side={THREE.DoubleSide} />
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

export function SecondSemesterWorld({ chapterId }: { chapterId: "ch6" | "ch7" | "ch8" }) {
  const profile = useProfiles((state) => state.profiles.find((item) => item.id === state.activeProfileId));
  const progress = profile?.campaignProgress ?? initialCampaignProgress;
  const nextQuest = getNextCampaignQuest(progress);
  const positions = SECOND_SEMESTER_NPCS[chapterId] as unknown as Record<string, { x: number; z: number; rot: number }>;
  const style = CHAPTER_STYLE[chapterId];
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[64, 64]} />
        <meshStandardMaterial color={style.ground} roughness={1} />
      </mesh>
      <mesh position={[0, 0.025, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[48, 2.8]} />
        <meshStandardMaterial color={style.path} roughness={1} />
      </mesh>
      <mesh position={[0, 0.03, -5]} rotation={[-Math.PI / 2, 0, 0.42]}>
        <planeGeometry args={[2.5, 24]} />
        <meshStandardMaterial color={style.path} roughness={1} />
      </mesh>
      <mesh position={[10.7, 0.035, -9.3]} rotation={[-Math.PI / 2, -0.83, 0]}>
        <planeGeometry args={[3, 25.5]} />
        <meshStandardMaterial color={style.path} roughness={1} />
      </mesh>
      <ChapterSetpiece chapterId={chapterId} />
      <Landmark chapterId={chapterId} />
      <SecondSemesterWaypoint />
      {Object.entries(positions).map(([id, position]) => (
        <SecondSemesterNpc
          key={id}
          id={id as NpcId}
          position={position}
          available={!progress.activeQuestId && nextQuest?.npcId === id}
        />
      ))}
      <Html position={[0, 5.2, -25]} center distanceFactor={18}>
        <div className="world-label world-label-landmark">{style.title}</div>
      </Html>
    </group>
  );
}
