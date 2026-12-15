import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { useGame } from "../store";
import { useProfiles } from "../learning/profiles";
import { getNextCampaignQuest, initialCampaignProgress, isCampaignClueAvailable, isChapterComplete } from "../content/campaigns/runtime";
import { CITY_BLUEPRINT_BOARD, CITY_BUILDINGS, CITY_COLOSSUS_ARENA, CITY_NPCS, CITY_RELAY } from "../sim/world";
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


function CityPlaza({ surveyed, rebuilt, agreed }: { surveyed: boolean; rebuilt: boolean; agreed: boolean }) {
  return (
    <group position={[1, 0.055, -2]}>
      {Array.from({ length: 16 }, (_, index) => {
        const row = Math.floor(index / 4);
        const column = index % 4;
        const complete = rebuilt || (surveyed && index < 8);
        const offsetX = (column - 1.5) * 1.48;
        const offsetZ = (row - 1.5) * 1.48;
        return (
          <group key={index} position={[offsetX, 0, offsetZ]}>
            <mesh position={[0, complete ? 0.09 : 0.025, 0]} rotation-y={complete ? 0 : (index % 2 ? 0.12 : -0.1)} receiveShadow castShadow>
              <boxGeometry args={[1.34, complete ? 0.16 : 0.07, 1.34]} />
              <meshStandardMaterial
                color={complete ? (agreed ? "#c7d8bd" : "#b8c8c7") : "#777c79"}
                roughness={0.88}
                flatShading
              />
            </mesh>
            {complete && (
              <mesh position={[0, 0.177, 0]}>
                <boxGeometry args={[0.035, 0.012, 1.2]} />
                <meshStandardMaterial color="#e8e2cf" />
              </mesh>
            )}
          </group>
        );
      })}
      {!surveyed && !rebuilt && Array.from({ length: 5 }, (_, index) => (
        <mesh key={index} position={[-2.1 + index * 1.05, 0.18 + (index % 2) * 0.08, 2.2]} rotation-z={index * 0.13}>
          <dodecahedronGeometry args={[0.32 + (index % 2) * 0.08, 0]} />
          <meshStandardMaterial color="#777a73" flatShading />
        </mesh>
      ))}
      {rebuilt && (
        <>
          {[-2.7, 2.7].map((x) => (
            <group key={x} position={[x, 0, 0]}>
              <mesh position={[0, 0.42, 0]}>
                <cylinderGeometry args={[0.08, 0.12, 0.84, 7]} />
                <meshStandardMaterial color="#6f765f" />
              </mesh>
              <mesh position={[0, 0.95, 0]}>
                <sphereGeometry args={[0.38, 9, 8]} />
                <meshStandardMaterial color={agreed ? "#7eae70" : "#9eaa78"} flatShading />
              </mesh>
            </group>
          ))}
        </>
      )}
      <Html position={[0, 1.35, 3.55]} center distanceFactor={14}>
        <div className="world-label world-label-near whitespace-nowrap">
          {rebuilt ? (agreed ? "居民共建广场" : "广场改造完成") : surveyed ? "广场测绘进行中" : "待测绘的公共广场"}
        </div>
      </Html>
    </group>
  );
}


function CityPath({ ax, az, bx, bz }: { ax: number; az: number; bx: number; bz: number }) {
  const length = Math.hypot(bx - ax, bz - az);
  const angle = Math.atan2(bx - ax, bz - az);
  return (
    <mesh position={[(ax + bx) / 2, 0.035, (az + bz) / 2]} rotation={[-Math.PI / 2, 0, angle]}>
      <planeGeometry args={[1.8, length]} />
      <meshStandardMaterial color="#e8d6ad" roughness={1} />
    </mesh>
  );
}

function CityRelay({ connected }: { connected: boolean }) {
  return (
    <group position={[CITY_RELAY.x, 0, CITY_RELAY.z]}>
      <mesh position={[0, 0.35, 0]} castShadow>
        <cylinderGeometry args={[1.15, 1.45, 0.7, 8]} />
        <meshStandardMaterial color="#7e8c91" metalness={0.35} roughness={0.55} />
      </mesh>
      <mesh position={[0, 1.55, 0]} castShadow>
        <cylinderGeometry args={[0.22, 0.42, 2.5, 8]} />
        <meshStandardMaterial color="#657f8c" metalness={0.5} roughness={0.38} />
      </mesh>
      <mesh position={[0, 2.95, 0]}>
        <octahedronGeometry args={[connected ? 0.68 : 0.48, 0]} />
        <meshStandardMaterial
          color={connected ? "#b7f4ff" : "#788b91"}
          emissive={connected ? "#45c9ee" : "#263a40"}
          emissiveIntensity={connected ? 2.1 : 0.12}
          metalness={0.3}
        />
      </mesh>
      <mesh position={[0, 2.95, 0]} rotation-x={Math.PI / 2}>
        <torusGeometry args={[connected ? 1.05 : 0.72, 0.055, 8, 40]} />
        <meshStandardMaterial color={connected ? "#7ce7ff" : "#697e82"} emissive={connected ? "#42c9e8" : "#263a40"} emissiveIntensity={connected ? 1.2 : 0.05} />
      </mesh>
      {connected && (
        <mesh position={[0, 5.2, 0]}>
          <coneGeometry args={[0.24, 3.5, 8]} />
          <meshBasicMaterial color="#7ce7ff" transparent opacity={0.16} depthWrite={false} />
        </mesh>
      )}
      <Html position={[0, 4.1, 0]} center distanceFactor={13}>
        <div className="world-label world-label-near whitespace-nowrap">
          {connected ? "城市中继站 · 已连接" : "城市中继站 · 待修复"}
        </div>
      </Html>
    </group>
  );
}

export function CityWorld() {
  const profile = useProfiles((state) => state.profiles.find((item) => item.id === state.activeProfileId));
  const progress = profile?.campaignProgress ?? initialCampaignProgress;
  const nextQuest = getNextCampaignQuest(progress);
  const active = progress.activeQuestId;
  const isNextFor = (npcId: string) => !active && nextQuest?.npcId === npcId;
  const plazaSurveyed = progress.completedQuestIds.includes("ch3-square-survey");
  const plazaRebuilt = progress.completedQuestIds.includes("ch3-public-plaza-map");
  const communityAgreed = progress.completedQuestIds.includes("ch3-community-forum");
  const relayConnected = progress.completedQuestIds.includes("ch3-city-guide");
  const blueprintAvailable = isCampaignClueAvailable(progress, "city-blueprint-observation");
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
      {CITY_BUILDINGS.map(({ x, z, width, height, color, roof }) => (
        <CityBuilding key={`${x}-${z}`} x={x} z={z} width={width} height={height} color={color} roof={roof} />
      ))}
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
      <CityPlaza surveyed={plazaSurveyed} rebuilt={plazaRebuilt} agreed={communityAgreed} />
      <CityPath ax={CITY_NPCS["city-ambassador"].x} az={CITY_NPCS["city-ambassador"].z} bx={CITY_RELAY.x} bz={CITY_RELAY.z} />
      {!nextQuest && !isChapterComplete(progress, "ch3") && (
        <CityPath ax={CITY_NPCS["city-ambassador"].x} az={CITY_NPCS["city-ambassador"].z} bx={CITY_COLOSSUS_ARENA.x} bz={CITY_COLOSSUS_ARENA.z} />
      )}
      <CityRelay connected={relayConnected} />
      <BlueprintBoard available={blueprintAvailable} />
      <CityNpc id="city-scribe" title="城市记录官" robe="#5f7fae" available={isNextFor("city-scribe")} />
      <CityNpc id="city-engineer" title="城市工程师" robe="#548d75" available={isNextFor("city-engineer")} />
      <CityNpc id="city-ambassador" title="国际交流使者" robe="#b77b4f" available={isNextFor("city-ambassador") || isChapterComplete(progress, "ch3")} />
      {isChapterComplete(progress, "ch3") && (
        <Html position={[12, 3.2, 0]} center distanceFactor={14}>
          <div className="world-label world-label-near">✓ 智慧之城远征完成</div>
        </Html>
      )}
    </group>
  );
}
