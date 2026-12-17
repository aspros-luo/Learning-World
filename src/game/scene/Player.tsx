import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useGame } from "../store";
import { useProfiles } from "../learning/profiles";
import { WORLD_ACTIVITY_QUESTS } from "../content/campaigns/world-activities";
import type { WorldStationId } from "../sim/quest";
import { cam, input, playerLive } from "../input";
import { BRIDGE_FAR_BANK_X, CITY_OBSTACLES, FOREST_OBSTACLES, HERITAGE_OBSTACLES, TRIAL_OBSTACLES, INTERACT_RANGE, INTERACTABLES, SECOND_SEMESTER_NPCS, getSecondSemesterObstacles, STREAM, getVillageObstacles, resolveMove } from "../sim/world";
import type { NpcId } from "../sim/quest";
import { initialCampaignProgress, isCampaignClueAvailable } from "../content/campaigns/runtime";

const SPEED = 5.2;
const TURN = 12;
const CAM_FOLLOW = 6;

export function Player() {
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const resetNonce = useGame((s) => s.resetNonce);
  const camera = useThree((s) => s.camera);
  const look = useRef(new THREE.Vector3());

  useEffect(() => {
    const { pos } = useGame.getState();
    playerLive.x = pos.x; playerLive.z = pos.z; playerLive.rot = pos.rot;
    cam.yaw = pos.rot + Math.PI;
    const g = root.current;
    if (g) { g.position.set(pos.x, 0, pos.z); g.rotation.y = pos.rot; }
    camera.position.set(pos.x + Math.sin(cam.yaw) * cam.dist, 5, pos.z + Math.cos(cam.yaw) * cam.dist);
    look.current.set(pos.x, 1.2, pos.z);
  }, [resetNonce, camera]);

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const g = root.current;
    if (!g) return;
    const s = useGame.getState();
    const activeProfile = useProfiles.getState().profiles.find((profile) => profile.id === useProfiles.getState().activeProfileId);
    const campaignProgress = activeProfile?.campaignProgress;
    const activeChapterId = campaignProgress?.activeChapterId ?? "ch1";
    const frozen = !s.started || !!s.dialog || s.mathOpen || s.learningOpen || !!s.worldActivityId || (s.poetAcademyOpen && activeChapterId === "ch4") || s.paused || s.celebrate || s.help;
    const repaired = s.stage === "solved";

    let ix = 0, iz = 0;
    if (!frozen) {
      const k = input.keys;
      if (k.has("KeyW") || k.has("ArrowUp")) iz += 1;
      if (k.has("KeyS") || k.has("ArrowDown")) iz -= 1;
      if (k.has("KeyD") || k.has("ArrowRight")) ix += 1;
      if (k.has("KeyA") || k.has("ArrowLeft")) ix -= 1;
      ix += input.joyX; iz += input.joyY;
      const m = Math.hypot(ix, iz);
      if (m > 1) { ix /= m; iz /= m; }
    }
    const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
    const rx = -fz, rz = fx;
    const mx = fx * iz + rx * ix, mz = fz * iz + rz * ix;
    const moving = Math.hypot(mx, mz) > 0.05;

    if (moving) {
      const next = activeChapterId === "ch2"
        ? resolveMove(playerLive.x, playerLive.z, playerLive.x + mx * SPEED * dt, playerLive.z + mz * SPEED * dt, true, FOREST_OBSTACLES, false)
        : activeChapterId === "ch3"
          ? resolveMove(playerLive.x, playerLive.z, playerLive.x + mx * SPEED * dt, playerLive.z + mz * SPEED * dt, true, CITY_OBSTACLES, false)
          : activeChapterId === "ch4"
            ? resolveMove(playerLive.x, playerLive.z, playerLive.x + mx * SPEED * dt, playerLive.z + mz * SPEED * dt, true, HERITAGE_OBSTACLES, false)
            : activeChapterId === "ch5"
              ? resolveMove(playerLive.x, playerLive.z, playerLive.x + mx * SPEED * dt, playerLive.z + mz * SPEED * dt, true, TRIAL_OBSTACLES, false)
              : activeChapterId in SECOND_SEMESTER_NPCS
                ? resolveMove(playerLive.x, playerLive.z, playerLive.x + mx * SPEED * dt, playerLive.z + mz * SPEED * dt, true, getSecondSemesterObstacles(activeChapterId), false)
                : resolveMove(
                  playerLive.x, playerLive.z,
                  playerLive.x + mx * SPEED * dt, playerLive.z + mz * SPEED * dt,
                  repaired,
                  getVillageObstacles(campaignProgress?.completedQuestIds.includes("ch1-english-caravan-reply") ?? false),
                );
      playerLive.x = next.x; playerLive.z = next.z;
      const target = Math.atan2(mx, mz);
      let d = target - playerLive.rot;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      playerLive.rot += d * (1 - Math.exp(-TURN * dt));
    }
    g.position.set(playerLive.x, 0, playerLive.z);
    g.rotation.y = playerLive.rot;
    if (body.current) {
      const t = clock.elapsedTime;
      body.current.position.y = moving ? Math.abs(Math.sin(t * 10)) * 0.12 : Math.sin(t * 2) * 0.02;
    }
    // standing on the bridge
    const onBridge = activeChapterId === "ch1" && playerLive.x > STREAM.xMin - 1 && playerLive.x < STREAM.xMax + 1;
    g.position.y = repaired && onBridge ? 0.38 : 0;

    // camera
    const cp = Math.cos(cam.pitch) * cam.dist;
    const desired = new THREE.Vector3(playerLive.x + Math.sin(cam.yaw) * cp, Math.sin(cam.pitch) * cam.dist + 1, playerLive.z + Math.cos(cam.yaw) * cp);
    const a = 1 - Math.exp(-CAM_FOLLOW * dt);
    camera.position.lerp(desired, a);
    look.current.lerp(new THREE.Vector3(playerLive.x, 1.3, playerLive.z), a);
    camera.lookAt(look.current);

    // nearby NPC (only commits on change)
    let near: NpcId | null = null;
    let best = INTERACT_RANGE;
    (Object.keys(INTERACTABLES) as NpcId[]).forEach((id) => {
      const forestNpc = id.startsWith("forest-");
      const cityNpc = id.startsWith("city-");
      const heritageNpc = id.startsWith("heritage-");
      const trialNpc = id.startsWith("trial-") || id === "star-guardian";
      const chapterNpcs = SECOND_SEMESTER_NPCS[activeChapterId as keyof typeof SECOND_SEMESTER_NPCS] as Partial<Record<NpcId, { x: number; z: number; rot: number }>> | undefined;
      const stationQuests = WORLD_ACTIVITY_QUESTS[id as WorldStationId];
      if (stationQuests && !stationQuests.includes(campaignProgress?.activeQuestId ?? "")) return;
      if (activeChapterId === "ch1" && campaignProgress?.activeQuestId && !stationQuests) return;
      if (activeChapterId === "ch2" ? !forestNpc : activeChapterId === "ch3" ? !cityNpc : activeChapterId === "ch4" ? !heritageNpc : activeChapterId === "ch5" ? !trialNpc : chapterNpcs ? !(id in chapterNpcs) : forestNpc || cityNpc || heritageNpc || trialNpc) return;
      if (id === "forest-pattern-stone" && !isCampaignClueAvailable(campaignProgress ?? initialCampaignProgress, "forest-pattern-observation")) return;
      if (id === "city-blueprint-board" && !isCampaignClueAvailable(campaignProgress ?? initialCampaignProgress, "city-blueprint-observation")) return;
      if (id === "heritage-inscription" && !isCampaignClueAvailable(campaignProgress ?? initialCampaignProgress, "heritage-inscription-observation")) return;
      const n = chapterNpcs?.[id] ?? INTERACTABLES[id];
      const d = Math.hypot(n.x - playerLive.x, n.z - playerLive.z);
      if (d < best) { best = d; near = id; }
    });
    if (near !== s.nearby) s.setNearby(near);
    if (
      activeChapterId === "ch1"
      && repaired
      && playerLive.x > BRIDGE_FAR_BANK_X
      && !campaignProgress?.crossedBridge
      && !s.dialog
    ) s.markCrossed();
  });

  return (
    <group ref={root}>
      <group ref={body}>
        <mesh position={[0, 0.6, 0]} castShadow>
          <capsuleGeometry args={[0.32, 0.5, 4, 10]} />
          <meshStandardMaterial color="#3fa7f0" flatShading />
        </mesh>
        <mesh position={[0, 1.38, 0]} castShadow>
          <sphereGeometry args={[0.36, 14, 12]} />
          <meshStandardMaterial color="#ffd5ae" flatShading />
        </mesh>
        <mesh position={[0, 1.55, -0.04]} rotation-x={-0.2}>
          <sphereGeometry args={[0.39, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2.2]} />
          <meshStandardMaterial color="#ff7a45" flatShading />
        </mesh>
        {[-0.13, 0.13].map((x) => (
          <mesh key={x} position={[x, 1.42, 0.31]}>
            <sphereGeometry args={[0.05, 6, 6]} />
            <meshStandardMaterial color="#2b2b2b" />
          </mesh>
        ))}
        <mesh position={[0, 0.75, -0.33]}>
          <boxGeometry args={[0.45, 0.5, 0.2]} />
          <meshStandardMaterial color="#f2b33d" flatShading />
        </mesh>
      </group>
      <mesh position={[0, 0.02, 0]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.5, 16]} />
        <meshBasicMaterial color="#000" transparent opacity={0.18} />
      </mesh>
    </group>
  );
}