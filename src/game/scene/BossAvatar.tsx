import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { useProfiles } from "../learning/profiles";
import { getAvailableBosses, getBoss, getBossPhase } from "../battle/system";
import { isChapterComplete } from "../content/campaigns/runtime";
import { CITY_COLOSSUS_ARENA, FOREST_GUARDIAN, HERITAGE_ECHO_ARENA, STORM_ALTAR, TRIAL_NPCS, SECOND_SEMESTER_BOSS_ARENAS } from "../sim/world";

const bossColors: Record<string, string> = {
  "ch1-bridge-guardian": "#9b8063",
  "ch1-storm-guardian-advanced": "#6572c5",
  "ch2-forest-warden": "#347b54",
  "ch2-forest-warden-advanced": "#6ca86f",
  "ch3-city-colossus": "#658ba8",
  "ch3-city-colossus-advanced": "#8ab8d8",
  "ch4-echo-keeper": "#9b7bb8",
  "ch4-echo-keeper-advanced": "#c0a2d7",
  "ch5-signal-sentinel": "#78a9dc", "ch5-signal-sentinel-advanced": "#b0d8f4",
  "ch6-archive-sentinel": "#8e7ab8", "ch6-archive-sentinel-advanced": "#c1a7e6",
  "ch7-workshop-core": "#7f9c85", "ch7-workshop-core-advanced": "#b2c99b",
  "ch8-star-network": "#4d83bf", "ch8-star-network-advanced": "#91c7ef",
  "grade5-final-guardian": "#78a9dc",
  "grade5-final-guardian-advanced": "#b0d8f4",
};

export function BossAvatar() {
  const profile = useProfiles((state) => state.profiles.find((item) => item.id === state.activeProfileId));
  const battle = profile?.battleProgress;
  const completed = profile?.campaignProgress.completedQuestIds ?? [];
  const chapterId = profile?.campaignProgress.activeChapterId ?? "ch1";
  const position: [number, number, number] = chapterId === "ch1" ? [STORM_ALTAR.x, 0, STORM_ALTAR.z]
    : chapterId === "ch2" ? [FOREST_GUARDIAN.x, 0, FOREST_GUARDIAN.z]
      : chapterId === "ch3" ? [CITY_COLOSSUS_ARENA.x, 0, CITY_COLOSSUS_ARENA.z]
        : chapterId === "ch4" ? [HERITAGE_ECHO_ARENA.x, 0, HERITAGE_ECHO_ARENA.z]
          : chapterId === "ch5" ? [TRIAL_NPCS["star-guardian"].x, 0, TRIAL_NPCS["star-guardian"].z]
            : [SECOND_SEMESTER_BOSS_ARENAS[chapterId as keyof typeof SECOND_SEMESTER_BOSS_ARENAS]?.x ?? 22, 0, SECOND_SEMESTER_BOSS_ARENAS[chapterId as keyof typeof SECOND_SEMESTER_BOSS_ARENAS]?.z ?? -20];
  const activeBoss = getBoss(battle?.activeBossId);
  const availableBosses = getAvailableBosses(battle ?? { defeatedBossIds: [] }, completed);
  const chapterComplete = !!profile && isChapterComplete(profile.campaignProgress, chapterId);
  const boss = activeBoss ?? (chapterComplete ? undefined : availableBosses.find((item) => item.chapterId === chapterId));
  const avatar = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const lastHit = useRef(battle?.totalCorrectHits ?? 0);
  const lastSkill = useRef(battle?.totalSkillsUsed ?? 0);
  const hitPulseAt = useRef(-10);
  const skillPulseAt = useRef(-10);

  useFrame(({ clock }) => {
    const time = clock.elapsedTime;
    if (battle && battle.totalCorrectHits !== lastHit.current) {
      lastHit.current = battle.totalCorrectHits;
      hitPulseAt.current = time;
    }
    if (battle && battle.totalSkillsUsed !== lastSkill.current) {
      lastSkill.current = battle.totalSkillsUsed;
      skillPulseAt.current = time;
    }
    if (avatar.current) {
      const hitPulse = Math.max(0, 1 - (time - hitPulseAt.current) * 2.4);
      const skillPulse = Math.max(0, 1 - (time - skillPulseAt.current) * 1.5);
      avatar.current.position.y = 0.22 + Math.sin(time * 1.8) * 0.16;
      avatar.current.rotation.y = Math.sin(time * 0.45) * 0.18 + hitPulse * 0.5 + skillPulse * 0.9;
      avatar.current.scale.setScalar(1 + hitPulse * 0.2 + skillPulse * 0.32);
    }
    if (ring.current) ring.current.rotation.z = time * 0.7;
  });

  if (!boss) return null;
  const color = bossColors[boss.id] ?? "#8d83bd";
  const health = activeBoss ? battle?.bossHealth ?? boss.maxHealth : boss.maxHealth;
  const phase = battle ? getBossPhase(battle) : null;

  return (
    <group position={position}>
      <mesh position={[0, 0.08, 0]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[1.45, 2.05, 40]} />
        <meshBasicMaterial color={color} transparent opacity={0.42} side={THREE.DoubleSide} />
      </mesh>
      <group ref={avatar}>
        <mesh position={[0, 1.65, 0]} castShadow>
          <dodecahedronGeometry args={[1.12, 1]} />
          <meshStandardMaterial color={color} roughness={0.48} metalness={0.18} flatShading emissive={color} emissiveIntensity={activeBoss ? 0.28 : 0.12} />
        </mesh>
        <mesh position={[0, 2.9, 0]} castShadow>
          <octahedronGeometry args={[0.62, 0]} />
          <meshStandardMaterial color="#f7e6a1" emissive="#e4b94e" emissiveIntensity={activeBoss ? 1.25 : 0.7} />
        </mesh>
        <mesh position={[0, 1.55, 0.92]}>
          <sphereGeometry args={[0.22, 12, 10]} />
          <meshStandardMaterial color="#fff4c2" emissive="#fff0a6" emissiveIntensity={1.2} />
        </mesh>
        <mesh position={[-1.12, 1.7, 0]} rotation-z={0.38} castShadow>
          <capsuleGeometry args={[0.28, 0.9, 4, 8]} />
          <meshStandardMaterial color={color} flatShading />
        </mesh>
        <mesh position={[1.12, 1.7, 0]} rotation-z={-0.38} castShadow>
          <capsuleGeometry args={[0.28, 0.9, 4, 8]} />
          <meshStandardMaterial color={color} flatShading />
        </mesh>
        <mesh ref={ring} position={[0, 1.7, 0]} rotation-x={Math.PI / 2}>
          <torusGeometry args={[1.55, 0.055, 8, 48]} />
          <meshStandardMaterial color="#f4d77b" emissive="#d8a83b" emissiveIntensity={0.65} metalness={0.55} />
        </mesh>
      </group>
      <Html position={[0, 4.1, 0]} center distanceFactor={11} zIndexRange={[5, 0]}>
        <div className="world-label world-label-near whitespace-nowrap text-center">
          <strong>⚔️ {boss.title}</strong>
          <div className="text-xs">{activeBoss ? (phase?.title ?? "挑战中") : "等待挑战"}</div>
          <div className="mt-1 h-1.5 w-28 overflow-hidden rounded-full bg-black/20">
            <div className="h-full rounded-full bg-red-500" style={{ width: `${(health / boss.maxHealth) * 100}%` }} />
          </div>
        </div>
      </Html>
    </group>
  );
}
