import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BossBattleStage } from "./BossBattleStage";
import { playGameSfx } from "../audio/engine";
import "./boss-battle.css";
import pack from "../learning/grade-5-starter.json";
import bossPack from "../learning/grade-5-boss.json";
import { getNextBossAssessmentExercise, resolveBossAssessmentPool } from "../learning/boss-assessment";
import { createQuestionBankHistory, selectQuestionVariant } from "../learning/question-bank";
import knowledgePack from "../learning/grade-5-knowledge-cards.json";
import type { Exercise, KnowledgeCard, LearningPhase, Subject } from "../learning/types";
import { canAttemptExercise, emptyLearningRecord, getExercisesForQuest, nextExercise } from "../learning/engine";
import { useProfiles } from "../learning/profiles";
import { getMinimumResponseCharacters, hasSubstantiveResponse } from "../learning/response-validation";
import { getLearningDraftKey, useLearningDrafts } from "../learning/drafts";
import { calculateCityArea } from "../learning/city-geometry";
import { getSolidViewHeights, getSolidViewOccupancy, getSolidViewStacks } from "../learning/solid-view";
import { useGame } from "../store";
import {
  getCampaignChapterTitle, getCampaignQuest, getCampaignQuestsForChapter, getNextCampaignChapterId, getNextCampaignQuest, getQuestObjectiveIds, initialCampaignProgress, isChapterComplete,
  isQuestActivityComplete,
} from "../content/campaigns/runtime";
import { getQuestWaypoint } from "../sim/navigation";
import { BATTLE_SKILLS, getBoss, getBossObjectiveIds, getBossPhase, getBossQuestionTimeLimit, PLAYER_MAX_HEALTH, type BattleSkillId } from "../battle/system";

const exercises = pack.exercises as unknown as Exercise[];
const bossExercises = bossPack.exercises as unknown as Exercise[];
const knowledgeCards = knowledgePack.cards as KnowledgeCard[];
const subjectNames: Record<Subject, string> = { chinese: "语文", math: "数学", english: "英语" };
const phaseNames: Record<LearningPhase, string> = { understand: "理解", apply: "情境应用", transfer: "独立迁移", review: "延迟复习" };

function getPendingQuestStep(
  quest: NonNullable<ReturnType<typeof getCampaignQuest>>,
  questEvidence: Record<string, Record<string, LearningPhase[]>>,
): { objectiveId: string; phase: "understand" | "apply" | "transfer" | "review" } | null {
  const phases: LearningPhase[] = quest.requiredActivityPhases ?? ["understand", "apply"];
  for (const phase of phases) {
    const objectiveId = getQuestObjectiveIds(quest).find((id) => !questEvidence[quest.id]?.[id]?.includes(phase));
    if (objectiveId) return { objectiveId, phase };
  }
  return null;
}


function CityGeometryWorkbench({ objectiveId }: { objectiveId: string }) {
  const [transformed, setTransformed] = useState(false);
  const [base, setBase] = useState(8);
  const [height, setHeight] = useState(5);
  const [upperBase, setUpperBase] = useState(4);
  const [triangleHeight, setTriangleHeight] = useState(3);
  const [gridSide, setGridSide] = useState(1);
  const [gridCount, setGridCount] = useState(18);
  useEffect(() => {
    setTransformed(false);
    setBase(objectiveId === "ma5-u6-kp02" ? 10 : 8);
    setHeight(objectiveId === "ma5-u6-kp02" ? 6 : 5);
    setUpperBase(4);
    setTriangleHeight(3);
    setGridSide(1);
    setGridCount(18);
  }, [objectiveId]);
  const lessons: Record<string, { title: string; before: string; after: string; action: string }> = {
    "ma5-u6-kp01": {
      title: "平行四边形：剪拼成长方形",
      before: "沿着高剪下左侧三角形，再平移到右侧。",
      after: "底边没有改变，高也没有改变，所以面积仍是底 × 高。",
      action: "剪开并平移",
    },
    "ma5-u6-kp02": {
      title: "三角形：两个相同图形拼成平行四边形",
      before: "再取一个完全相同的三角形，旋转后与它拼在一起。",
      after: "两个相同三角形组成一个平行四边形，因此一个三角形的面积是底 × 高 ÷ 2。",
      action: "拼出第二个三角形",
    },
    "ma5-u6-kp03": {
      title: "梯形：两个相同图形拼成平行四边形",
      before: "把第二个相同梯形倒转，与第一个梯形拼合。",
      after: "拼成图形的底是上底 + 下底，高不变；一个梯形的面积要除以2。",
      action: "翻转并拼合",
    },
    "ma5-u6-kp04": {
      title: "组合图形：分割后分别计算",
      before: "先找出长方形和三角形的边界，标出各自需要的底和高。",
      after: "分别计算每个部分的面积，再根据图形关系相加或相减。",
      action: "显示分割线",
    },
    "ma5-u6-kp05": {
      title: "格点多边形：用单位方格测量",
      before: "先确认每个小方格的边长，再数出完整方格。",
      after: "单位方格面积 = 边长 × 边长；总面积 = 单位方格面积 × 方格数。",
      action: "显示方格与计数",
    },
  };
  const lesson = lessons[objectiveId];
  if (!lesson) return null;
  const area = calculateCityArea(objectiveId, { base, height, upperBase, triangleHeight, gridSide, gridCount }) ?? 0;
  const formula = objectiveId === "ma5-u6-kp01" ? "底 × 高"
    : objectiveId === "ma5-u6-kp02" ? "底 × 高 ÷ 2"
      : objectiveId === "ma5-u6-kp03" ? "(上底 + 下底) × 高 ÷ 2"
        : objectiveId === "ma5-u6-kp04" ? "长方形面积 + 三角形面积"
          : "方格边长 × 方格边长 × 方格数";
  return (
    <section className="mt-4 rounded-xl border border-border bg-muted/40 p-3" aria-label={lesson.title}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-bold">📐 城市测绘工坊 · {lesson.title}</h4>
        <span className="text-xs text-muted-foreground">{transformed ? "操作后" : "操作前"}</span>
      </div>
      <svg viewBox="0 0 240 150" role="img" aria-label={lesson.title} className="mx-auto mt-2 w-full max-w-sm">
        <defs>
          <pattern id="city-grid-pattern" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#8b9aa0" strokeWidth="1" />
          </pattern>
        </defs>
        {objectiveId === "ma5-u6-kp01" && (transformed ? (
          <g>
            <rect x="35" y="30" width="150" height="90" fill="#9cc8db" stroke="#365c70" strokeWidth="2" />
            <path d="M35 30 L65 30 L35 120 Z" fill="#f1c879" stroke="#8d6834" strokeWidth="1.5" />
            <path d="M185 30 L155 30 L185 120 Z" fill="#f1c879" stroke="#8d6834" strokeWidth="1.5" />
            <text x="110" y="82" textAnchor="middle" fontSize="11" fill="#244451">长方形</text>
          </g>
        ) : (
          <g>
            <polygon points="65,30 215,30 185,120 35,120" fill="#9cc8db" stroke="#365c70" strokeWidth="2" />
            <path d="M65 30 L65 120" stroke="#8d6834" strokeDasharray="4 3" strokeWidth="2" />
            <path d="M65 30 L35 120" stroke="#8d6834" strokeWidth="2" />
            <text x="125" y="82" textAnchor="middle" fontSize="11" fill="#244451">平行四边形</text>
          </g>
        ))}
        {objectiveId === "ma5-u6-kp02" && (transformed ? (
          <g>
            <rect x="35" y="35" width="150" height="80" fill="#9cc8db" stroke="#365c70" strokeWidth="2" />
            <path d="M35 35 L185 115" stroke="#8d6834" strokeDasharray="4 3" strokeWidth="2" />
            <text x="110" y="82" textAnchor="middle" fontSize="10" fill="#244451">两个相同三角形</text>
          </g>
        ) : (
          <g>
            <polygon points="35,120 205,120 120,25" fill="#9cc8db" stroke="#365c70" strokeWidth="2" />
            <path d="M120 25 L120 120" stroke="#8d6834" strokeDasharray="4 3" strokeWidth="2" />
            <text x="120" y="140" textAnchor="middle" fontSize="10" fill="currentColor">一个三角形</text>
          </g>
        ))}
        {objectiveId === "ma5-u6-kp03" && (transformed ? (
          <g>
            <polygon points="35,35 185,35 215,115 5,115" fill="#9cc8db" stroke="#365c70" strokeWidth="2" />
            <path d="M120 35 L120 115" stroke="#8d6834" strokeDasharray="4 3" strokeWidth="2" />
            <text x="120" y="82" textAnchor="middle" fontSize="10" fill="#244451">上底 + 下底</text>
          </g>
        ) : (
          <g>
            <polygon points="75,35 165,35 205,115 35,115" fill="#9cc8db" stroke="#365c70" strokeWidth="2" />
            <text x="120" y="82" textAnchor="middle" fontSize="11" fill="#244451">梯形</text>
          </g>
        ))}
        {objectiveId === "ma5-u6-kp04" && (
          <g>
            <rect x="35" y="62" width="150" height="58" fill="#9cc8db" stroke="#365c70" strokeWidth="2" />
            <polygon points="35,62 185,62 110,22" fill={transformed ? "#f1c879" : "#7eae70"} stroke="#365c70" strokeWidth="2" />
            {transformed && <path d="M35 62 L185 62" stroke="#8d6834" strokeDasharray="4 3" strokeWidth="2" />}
            <text x="110" y="98" textAnchor="middle" fontSize="10" fill="#244451">长方形</text>
            <text x="110" y="50" textAnchor="middle" fontSize="9" fill="#244451">三角形</text>
          </g>
        )}
        {objectiveId === "ma5-u6-kp05" && (
          <g>
            <rect x="20" y="15" width="200" height="120" fill="url(#city-grid-pattern)" stroke="#365c70" strokeWidth="1.5" />
            <polygon points="40,95 60,35 140,35 180,75 160,115 80,115" fill="#9cc8db" fillOpacity="0.72" stroke="#365c70" strokeWidth="2" />
            {transformed && <text x="120" y="82" textAnchor="middle" fontSize="12" fontWeight="bold" fill="#244451">单位格 × 格数</text>}
          </g>
        )}
        <text x="120" y="146" textAnchor="middle" fontSize="9" fill="currentColor">示意图 · 不按比例</text>
      </svg>
      <p className="mt-2 text-sm text-muted-foreground">{transformed ? lesson.after : lesson.before}</p>
      <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
        {objectiveId === "ma5-u6-kp03" && (
          <label className="block">上底：{upperBase} 米
            <input className="mt-1 w-full" type="range" min="2" max="14" step="0.5" value={upperBase} onChange={(event) => setUpperBase(Number(event.target.value))} />
          </label>
        )}
        {objectiveId !== "ma5-u6-kp05" && (
          <label className="block">{objectiveId === "ma5-u6-kp03" ? "下底" : objectiveId === "ma5-u6-kp04" ? "长" : "底"}：{base} 米
            <input className="mt-1 w-full" type="range" min="2" max="16" step="0.5" value={base} onChange={(event) => setBase(Number(event.target.value))} />
          </label>
        )}
        {objectiveId !== "ma5-u6-kp05" && (
          <label className="block">{objectiveId === "ma5-u6-kp04" ? "宽" : "高"}：{height} 米
            <input className="mt-1 w-full" type="range" min="1" max="12" step="0.5" value={height} onChange={(event) => setHeight(Number(event.target.value))} />
          </label>
        )}
        {objectiveId === "ma5-u6-kp04" && (
          <label className="block col-span-2">三角形的高：{triangleHeight} 米
            <input className="mt-1 w-full" type="range" min="1" max="12" step="0.5" value={triangleHeight} onChange={(event) => setTriangleHeight(Number(event.target.value))} />
          </label>
        )}
        {objectiveId === "ma5-u6-kp05" && (
          <>
            <label className="block">方格边长：{gridSide} 米
              <input className="mt-1 w-full" type="range" min="0.25" max="2" step="0.25" value={gridSide} onChange={(event) => setGridSide(Number(event.target.value))} />
            </label>
            <label className="block">方格数量：{gridCount} 格
              <input className="mt-1 w-full" type="range" min="4" max="40" step="1" value={gridCount} onChange={(event) => setGridCount(Number(event.target.value))} />
            </label>
          </>
        )}
      </div>
      <div className="mt-3 rounded-lg border border-border bg-background p-3 text-sm">
        <p className="text-muted-foreground">测量公式：{formula}</p>
        <p className="mt-1 font-bold">当前面积：{area.toFixed(2)} 平方米</p>
        <p className="mt-1 text-xs text-muted-foreground">拖动尺寸，观察面积如何变化。这里是探索工具，不会替你提交答案或增加掌握度。</p>
      </div>
      <button type="button" className="btn-primary mt-3 w-full" aria-pressed={transformed} onClick={() => setTransformed((value) => !value)}>
        {transformed ? "还原图形" : lesson.action}
      </button>
    </section>
  );
}

type SolidView = "front" | "left" | "top";

function SolidViewWorkbench({ objectiveId }: { objectiveId: string }) {
  const [view, setView] = useState<SolidView>("front");
  const [variant, setVariant] = useState<"a" | "b">("a");
  useEffect(() => {
    setView("front");
    setVariant("a");
  }, [objectiveId]);

  const stacks = getSolidViewStacks(objectiveId, variant);
  const occupancy = getSolidViewOccupancy(stacks);
  const columns = stacks[0]?.length ?? 0;
  const projection = view === "top" ? [] : getSolidViewHeights(stacks, view);

  return (
    <section className="mt-4 rounded-2xl border border-border bg-muted/40 p-3" data-testid="solid-view-workbench">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-bold">🧊 三视图观察台</h4>
        <span className="text-xs text-muted-foreground">切换观察方向</span>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {(["front", "left", "top"] as const).map((direction) => (
          <button
            key={direction}
            type="button"
            className={view === direction ? "btn-primary" : "btn-secondary"}
            aria-pressed={view === direction}
            onClick={() => setView(direction)}
          >
            {direction === "front" ? "正面" : direction === "left" ? "左面" : "上面"}
          </button>
        ))}
        {objectiveId === "ma5-u9-kp03" && (
          <>
            <button type="button" className={variant === "a" ? "btn-primary" : "btn-secondary"} aria-pressed={variant === "a"} onClick={() => setVariant("a")}>方案 A</button>
            <button type="button" className={variant === "b" ? "btn-primary" : "btn-secondary"} aria-pressed={variant === "b"} onClick={() => setVariant("b")}>方案 B</button>
          </>
        )}
      </div>
      {view === "top" ? (
        <div className="mt-3 inline-grid gap-2 rounded-xl bg-background p-3" style={{ gridTemplateColumns: `repeat(${columns}, minmax(3.5rem, 1fr))` }}>
          {occupancy.flatMap((row, rowIndex) => row.map((occupied, columnIndex) => (
            <div
              key={`${rowIndex}-${columnIndex}`}
              className={occupied ? "grid h-12 min-w-14 place-items-center rounded-lg border-2 border-primary bg-primary/15 text-sm font-bold" : "grid h-12 min-w-14 place-items-center rounded-lg border border-dashed border-border text-xs text-muted-foreground"}
            >
              {occupied ? "有方块" : "空位"}
            </div>
          )))}
        </div>
      ) : (
        <div className="mt-3 flex h-36 items-end justify-center gap-4 rounded-xl bg-background p-3">
          {projection.map((height, index) => (
            <div key={index} className="flex h-full min-w-12 flex-1 flex-col items-center justify-end gap-1">
              <div className="flex flex-col-reverse gap-1">
                {Array.from({ length: height }, (_, blockIndex) => (
                  <div key={blockIndex} className="h-6 w-10 rounded border border-primary/50 bg-primary/20 shadow-sm" />
                ))}
              </div>
              <span className="text-xs text-muted-foreground">{view === "front" ? `第${index + 1}列` : `第${index + 1}行`}</span>
              <span className="text-xs font-semibold">{height} 层</span>
            </div>
          ))}
        </div>
      )}
      <p className="mt-3 text-sm text-muted-foreground">
        {objectiveId === "ma5-u9-kp03"
          ? "观察方案 A 和 B：正面、左面的高度轮廓相同，但上面视图中的占位不同。两个方向的轮廓不能保证摆法唯一。"
          : view === "front"
            ? "正面视图只记录每一列能看到的最高层，不显示前后位置。"
            : view === "left"
              ? "左面视图只记录每一行能看到的最高层，也不能显示底面每个位置。"
              : "上面视图显示底面占位。把它与正面、左面高度信息合起来，才能更完整地还原组合体。"}
      </p>
    </section>
  );
}

export function LearningStudio() {
  const [open, setOpen] = useState(false);
  const [subject, setSubject] = useState<Subject>("math");
  const [selected, setSelected] = useState(exercises[0]?.id ?? "");
  const [answer, setAnswer] = useState("");
  const [rubricChecks, setRubricChecks] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<"correct" | "wrong" | null>(null);
  const [battleFeedback, setBattleFeedback] = useState<string | null>(null);
  const [battleTimeLeft, setBattleTimeLeft] = useState(0);
  const [battleAnimation, setBattleAnimation] = useState<"player-attack" | "boss-attack" | "shield-activate" | null>(null);
  const [battleAnimationKey, setBattleAnimationKey] = useState(0);
  const timeoutHandledRef = useRef<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [knowledgeCardOpen, setKnowledgeCardOpen] = useState(false);
  const [selectedHandbookObjectiveId, setSelectedHandbookObjectiveId] = useState<string | null>(null);
  const [completedQuestTitle, setCompletedQuestTitle] = useState<string | null>(null);

  const learningRequested = useGame((s) => s.learningOpen);
  const setLearningOpen = useGame((s) => s.setLearningOpen);
  const completeCampaignQuest = useGame((s) => s.completeCampaignQuest);
  const gameStage = useGame((s) => s.stage);
  const gameXp = useGame((s) => s.xp);
  const gameCoins = useGame((s) => s.coins);
  const rewardClaimed = useGame((s) => s.rewardClaimed);

  useEffect(() => {
    setOpen(learningRequested);
  }, [learningRequested]);


  const profiles = useProfiles((s) => s.profiles);
  const activeId = useProfiles((s) => s.activeProfileId);
  const submit = useProfiles((s) => s.submit);
  const saveDraft = useLearningDrafts((s) => s.saveDraft);
  const clearDraft = useLearningDrafts((s) => s.clearDraft);
  const recordCorrectBattleAnswer = useProfiles((s) => s.recordCorrectBattleAnswer);
  const recordIncorrectBattleAnswer = useProfiles((s) => s.recordIncorrectBattleAnswer);
  const setBattleQuestionTimer = useProfiles((s) => s.setBattleQuestionTimer);
  const abandonBoss = useProfiles((s) => s.abandonBoss);
  const useBattleSkill = useProfiles((s) => s.useBattleSkill);
  const profile = profiles.find((p) => p.id === activeId) ?? profiles[0];
  const campaignProgress = profile?.campaignProgress ?? initialCampaignProgress;
  const campaignQuests = getCampaignQuestsForChapter(campaignProgress.activeChapterId);
  const chapterTitle = getCampaignChapterTitle(campaignProgress.activeChapterId);
  const nextChapterId = getNextCampaignChapterId(campaignProgress.activeChapterId);
  const chapterComplete = isChapterComplete(campaignProgress, campaignProgress.activeChapterId);
  const nextCampaignQuest = getNextCampaignQuest(campaignProgress);
  const nextWaypoint = getQuestWaypoint({
    stage: gameStage,
    xp: gameXp,
    coins: gameCoins,
    rewardClaimed,
    crossedBridge: campaignProgress.crossedBridge,
  }, campaignProgress);
  const activeQuest = getCampaignQuest(campaignProgress.activeQuestId);
  const activeQuestPhases: LearningPhase[] = activeQuest?.requiredActivityPhases ?? ["understand", "apply"];
  const activeObjectiveIds = activeQuest ? getQuestObjectiveIds(activeQuest) : [];
  const activeBossId = profile?.battleProgress.activeBossId ?? null;
  const battleActive = !!activeBossId;
  const activeBoss = getBoss(activeBossId);
  const lastBoss = getBoss(profile?.battleProgress.lastBossId);
  const lastBattleOutcome = profile?.battleProgress.lastOutcome;
  const battleProgress = profile?.battleProgress;
  const battlePhase = battleProgress ? getBossPhase(battleProgress) : null;
  const battleCoverageReady = !!activeBoss && !!battleProgress
    && battleProgress.completedObjectiveIds.length >= activeBoss.minimumUniqueObjectives
    && activeBoss.requiredSubjects.every((item) => battleProgress.coveredSubjects.includes(item));
  const activeBossObjectiveIds = activeBossId ? getBossObjectiveIds(activeBossId) : [];
  // Every chapter Boss resolves its own assessment pool when available; course exercises are only a deliberate fallback.
  const activeBossPool = activeBoss
    ? resolveBossAssessmentPool(activeBoss, activeBossObjectiveIds, exercises, bossExercises)
    : null;
  const hasDedicatedBossPool = activeBossPool?.usesDedicatedPool ?? false;
  const activeBossExercises = activeBossPool?.exercises ?? exercises;
  const nextBossAssessmentExercise = activeBoss
    ? getNextBossAssessmentExercise(
      activeBoss,
      activeBossObjectiveIds,
      profile?.battleProgress.completedObjectiveIds ?? [],
      exercises,
      bossExercises,
      createQuestionBankHistory(profile?.record.attempts ?? []),
      `${activeId}:${activeBossId ?? "boss"}:run-${profile?.battleProgress.bossAttemptCounts?.[activeBossId ?? ""] ?? profile?.battleProgress.battleRunCount ?? 0}`,
    )
    : undefined;
  const activeBossNextObjectiveId = nextBossAssessmentExercise?.objectiveId;
  const handbookObjectiveIds = Object.keys(profile?.record.objectives ?? {});
  const learningObjectiveIds = activeQuest ? activeObjectiveIds : activeBossId ? activeBossObjectiveIds : handbookObjectiveIds;
  const activeQuestSubject: Subject | null = activeQuest?.subject ?? null;
  useEffect(() => {
    const record = profile?.record ?? emptyLearningRecord;
    if (activeQuest && activeQuestSubject) {
      setSubject(activeQuestSubject);
      const pendingStep = getPendingQuestStep(activeQuest, campaignProgress.questEvidence);
      const firstExercise = pendingStep
        ? selectQuestionVariant(
          getExercisesForQuest(exercises, activeQuest.id, pendingStep.objectiveId, pendingStep.phase)
          .filter((item) => canAttemptExercise(item, record)),
          {
            objectiveId: pendingStep.objectiveId,
            phase: pendingStep.phase,
            history: createQuestionBankHistory(record.attempts),
            seed: `${activeId}:${activeQuest.id}`,
          },
        )
        : undefined;
      setSelected(firstExercise?.id ?? "");
    } else if (activeBossId) {
      const nextBossExercise = nextBossAssessmentExercise;
      if (nextBossExercise && canAttemptExercise(nextBossExercise, record)) {
        setSubject(nextBossExercise.subject);
        setSelected(nextBossExercise.id);
      }
    } else {
      const next = nextExercise(exercises.filter((item) => item.subject === subject && learningObjectiveIds.includes(item.objectiveId)), record, subject);
      if (next) setSelected(next.id);
    }
  }, [activeQuest?.id, activeBossId, activeId, learningObjectiveIds.join("|"), profile?.battleProgress.completedObjectiveIds.join("|"), profile?.record.attempts.length]);

  const available = useMemo(() => {
    const record = profile?.record ?? emptyLearningRecord;
    const pendingStep = activeQuest ? getPendingQuestStep(activeQuest, campaignProgress.questEvidence) : null;
    const sourceExercises = activeBoss ? activeBossExercises : exercises;
    const questExercises = activeQuest && pendingStep
      ? getExercisesForQuest(exercises, activeQuest.id, pendingStep.objectiveId, pendingStep.phase)
      : sourceExercises;
    return questExercises.filter((exercise) =>
      exercise.subject === subject &&
      (!activeBoss || ((!hasDedicatedBossPool || exercise.assessmentDifficulty === activeBoss.difficulty) && exercise.objectiveId === activeBossNextObjectiveId)) &&
      (activeQuest
        ? !!pendingStep && exercise.objectiveId === pendingStep.objectiveId && exercise.phase === pendingStep.phase
        : learningObjectiveIds.includes(exercise.objectiveId)) &&
      (!activeBossId || !profile?.battleProgress.completedObjectiveIds.includes(exercise.objectiveId)) &&
      (!activeBoss?.requiredPhase || exercise.phase === activeBoss.requiredPhase) &&
      canAttemptExercise(exercise, record),
    );
  }, [subject, activeQuest?.id, activeBossId, activeBossNextObjectiveId, learningObjectiveIds.join("|"), profile?.record]);
  const sourceExercises = activeBoss ? activeBossExercises : exercises;
  const pendingQuestStep = activeQuest ? getPendingQuestStep(activeQuest, campaignProgress.questEvidence) : null;
  const subjectExercisesSource = activeQuest && pendingQuestStep
    ? getExercisesForQuest(exercises, activeQuest.id, pendingQuestStep.objectiveId, pendingQuestStep.phase)
    : sourceExercises;
  const subjectExercises = subjectExercisesSource.filter((exercise) =>
    exercise.subject === subject &&
    learningObjectiveIds.includes(exercise.objectiveId) &&
    (!activeBoss || ((!hasDedicatedBossPool || exercise.assessmentDifficulty === activeBoss.difficulty) && exercise.objectiveId === activeBossNextObjectiveId)) &&
    (!activeBoss?.requiredPhase || exercise.phase === activeBoss.requiredPhase),
  );
  const handbookCards = useMemo(() => knowledgeCards.filter((card) =>
    !activeQuest && !activeBossId && card.subject === subject && handbookObjectiveIds.includes(card.objectiveId),
  ), [subject, activeQuest?.id, activeBossId, handbookObjectiveIds.join("|")]);
  const selectedHandbookCard = handbookCards.find((card) => card.objectiveId === selectedHandbookObjectiveId)
    ?? handbookCards[0];
  useEffect(() => {
    if (activeQuest || activeBossId) return;
    const nextObjectiveId = selectedHandbookCard?.objectiveId ?? null;
    if (selectedHandbookObjectiveId !== nextObjectiveId) setSelectedHandbookObjectiveId(nextObjectiveId);
  }, [activeQuest?.id, activeBossId, selectedHandbookCard?.objectiveId, selectedHandbookObjectiveId]);
  const record = profile?.record ?? emptyLearningRecord;
  const recommendedExercise = useMemo(() => {
    if (activeQuest && activeQuestSubject) {
      const pendingStep = getPendingQuestStep(activeQuest, campaignProgress.questEvidence);
      if (pendingStep) {
        const first = selectQuestionVariant(
          getExercisesForQuest(exercises, activeQuest.id, pendingStep.objectiveId, pendingStep.phase)
            .filter((item) => canAttemptExercise(item, record)),
          {
            objectiveId: pendingStep.objectiveId,
            phase: pendingStep.phase,
            history: createQuestionBankHistory(record.attempts),
            seed: `${activeId}:${activeQuest.id}`,
          },
        );
        if (first) return first;
      }
      return undefined;
    }
    const eligibleExercises = activeBossId
      ? subjectExercises.filter((item) => !profile?.battleProgress.completedObjectiveIds.includes(item.objectiveId))
      : subjectExercises;
    return nextExercise(eligibleExercises, record, subject);
  }, [subjectExercises, record, activeQuest?.id, activeBossId, activeId, learningObjectiveIds.join("|"), subject, profile?.battleProgress.completedObjectiveIds]);
  const hasUnfinishedPhase = subjectExercises.some((item) =>
    item.phase !== "review"
    && !record.objectives[item.objectiveId]?.successfulPhases.includes(item.phase)
    && canAttemptExercise(item, record),
  );
  const hasDueReview = subjectExercises.some((item) =>
    item.phase === "review" && canAttemptExercise(item, record),
  );
  const hasReviewExercises = subjectExercises.some((item) => item.phase === "review");
  const waitingForReview = subjectExercises.length > 0
    && !hasUnfinishedPhase
    && hasReviewExercises
    && !hasDueReview;
  const handbookExercise = selectedHandbookObjectiveId
    ? nextExercise(available.filter((item) => item.objectiveId === selectedHandbookObjectiveId), record, subject)
    : undefined;
  const exercise = activeQuest || activeBossId
    ? available.find((item) => item.id === selected) ?? (activeQuest ? recommendedExercise : available[0])
    : handbookExercise;
  const isMainlineFirstTeaching = !!activeQuest && exercise?.phase === "understand";
  useEffect(() => {
    const draft = exercise ? useLearningDrafts.getState().drafts[getLearningDraftKey(activeId, exercise.id)] : undefined;
    setAnswer(draft?.answer ?? "");
    setRubricChecks(draft?.rubricChecks ?? []);
    setFeedback(null);
    setBattleAnimation(null);
    setShowHint(false);
    setKnowledgeCardOpen(isMainlineFirstTeaching);
  }, [exercise?.id, activeId, activeQuest?.id, isMainlineFirstTeaching, open]);

  useEffect(() => {
    if (activeQuest?.id || activeBossId) setBattleFeedback(null);
  }, [activeQuest?.id, activeBossId, activeId]);

  const progress = profile?.record.objectives[exercise?.objectiveId ?? ""];
  const knowledgeCard = activeQuest || activeBossId
    ? exercise ? knowledgeCards.find((card) => card.objectiveId === exercise.objectiveId) : undefined
    : selectedHandbookCard;
  const masteredCount = profile
    ? Object.values(profile.record.objectives).filter((item) => item.status === "mastered").length
    : 0;

  const resetAnswer = () => {
    setAnswer("");
    setRubricChecks([]);
    setFeedback(null);
    setBattleFeedback(null);
    setShowHint(false);
  };

  const questionTimeLimit = activeBoss && exercise
    ? getBossQuestionTimeLimit(activeBoss.difficulty, exercise.answer.kind)
    : 0;

  const resolveBattleFailure = useCallback((reason: "wrong" | "timeout") => {
    const before = useProfiles.getState().profiles.find((item) => item.id === activeId)?.battleProgress;
    const shieldWasActive = (before?.shieldCharges ?? 0) > 0;
    setBattleAnimation(shieldWasActive ? "shield-activate" : "boss-attack");
    setBattleAnimationKey((key) => key + 1);
    recordIncorrectBattleAnswer(activeId);
    const after = useProfiles.getState().profiles.find((item) => item.id === activeId)?.battleProgress;
    if (shieldWasActive) {
      playGameSfx("shield");
      setBattleFeedback("🛡️ 知识护盾挡住了守护者的反击，连击保持！");
      return;
    }
    if (reason === "timeout") playGameSfx("timeout");
    playGameSfx("bossAttack");
    if (after?.lastOutcome === "defeat") {
      setBattleFeedback("💥 守护者反击成功！你的生命值归零，本场挑战结束。已获得的学习记录会保留，可以重新挑战。");
    } else {
      const damage = Math.max(0, (before?.playerHealth ?? 0) - (after?.playerHealth ?? 0));
      setBattleFeedback(reason === "timeout"
        ? `⏱️ 时间到！守护者反击，生命值 -${damage}。换一道题继续战斗！`
        : `💥 回答错误！守护者反击，生命值 -${damage}，连击中断。换一道题继续战斗！`);
    }
  }, [activeId, recordIncorrectBattleAnswer]);

  useEffect(() => {
    if (!open || !activeBossId || !activeBoss || !exercise || !battleProgress || useProfiles.getState().activeProfileId !== activeId) {
      setBattleTimeLeft(0);
      return;
    }
    const savedDeadline = battleProgress.battleQuestionId === exercise.id
      ? battleProgress.battleQuestionDeadlineAt
      : null;
    const deadlineAt = savedDeadline ?? Date.now() + questionTimeLimit * 1000;
    if (savedDeadline === null) setBattleQuestionTimer(exercise.id, deadlineAt, activeId);

    const timeoutKey = `${activeId}:${exercise.id}:${profile?.record.attempts.length ?? 0}`;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((deadlineAt - Date.now()) / 1000));
      setBattleTimeLeft(remaining);
      if (remaining !== 0 || timeoutHandledRef.current === timeoutKey) return;
      timeoutHandledRef.current = timeoutKey;
      const latest = useProfiles.getState().profiles.find((item) => item.id === activeId);
      if (useProfiles.getState().activeProfileId !== activeId || !latest?.battleProgress.activeBossId
        || latest.battleProgress.battleQuestionId !== exercise.id
        || latest.battleProgress.battleQuestionDeadlineAt !== deadlineAt) return;
      submit(exercise, "", activeQuest?.id, true);
      clearDraft(activeId, exercise.id);
      setAnswer("");
      setFeedback("wrong");
      resolveBattleFailure("timeout");
    };

    tick();
    const interval = window.setInterval(tick, 100);
    return () => window.clearInterval(interval);
  }, [
    open, activeBossId, activeBoss?.id, exercise?.id, questionTimeLimit, activeQuest?.id, activeId,
    profile?.record.attempts.length, battleProgress?.battleQuestionId, battleProgress?.battleQuestionDeadlineAt,
    resolveBattleFailure, submit, clearDraft, setBattleQuestionTimer, setAnswer, setFeedback,
  ]);

  useEffect(() => { timeoutHandledRef.current = null; }, [activeBossId]);

  const changeSubject = (nextSubject: Subject) => {
    if (activeBossId || (activeQuestSubject && nextSubject !== activeQuestSubject)) return;
    setSubject(nextSubject);
    const currentRecord = profile?.record ?? emptyLearningRecord;
    const pendingStep = activeQuest ? getPendingQuestStep(activeQuest, campaignProgress.questEvidence) : null;
    const nextAvailableExercise = activeQuest && pendingStep
      ? exercises.find((item) => item.objectiveId === pendingStep.objectiveId && item.phase === pendingStep.phase && canAttemptExercise(item, currentRecord))
      : nextExercise(
          (activeBoss ? activeBossExercises : exercises).filter((item) => item.subject === nextSubject
            && learningObjectiveIds.includes(item.objectiveId)
            && (!activeBoss || !hasDedicatedBossPool || item.assessmentDifficulty === activeBoss.difficulty)
            && (!activeBoss?.requiredPhase || item.phase === activeBoss.requiredPhase)
            && (!activeBossId || !profile?.battleProgress.completedObjectiveIds.includes(item.objectiveId))),
          currentRecord,
          nextSubject,
        );
    setSelected(nextAvailableExercise?.id ?? "");
    resetAnswer();
  };

  const handleSubmit = () => {
    if (!exercise || !answer.trim() || useProfiles.getState().activeProfileId !== activeId) return;
    const isOpenResponse = !!exercise.responseRubric;
    const correct = submit(exercise, answer, activeQuest?.id);
    setFeedback(correct ? "correct" : "wrong");
    if (correct && activeId) clearDraft(activeId, exercise.id);
    setBattleFeedback(null);
    if (activeBossId) {
      if (correct) {
        playGameSfx("correct");
        if (activeBoss) playGameSfx("bossHit");
        setBattleAnimation("player-attack");
        setBattleAnimationKey((key) => key + 1);
        const hit = recordCorrectBattleAnswer(exercise.objectiveId, exercise.subject, activeId, exercise.phase);
        if (hit?.alreadyCounted) setBattleFeedback("这个知识目标已经计入本场挑战，换一个目标继续进攻！");
        else if (hit?.defeated) setBattleFeedback(
          isOpenResponse
            ? "🎉 守护者已被击败！这道开放表达已提交并计入剧情挑战（非自动评分）；系统没有自动评判全文质量，知识掌握仍单独记录。"
            : "🎉 " + (activeBoss?.title ?? "守护者") + "被击败！连击 " + hit.combo + "，本次造成 " + hit.damage + " 点伤害。",
        );
        else if (hit) setBattleFeedback(
          isOpenResponse
            ? "开放表达已提交并计入本次剧情挑战（非自动评分）。造成 " + hit.damage + " 点挑战进度 · 已覆盖 " + hit.objectiveCount + " 个不同目标；知识掌握仍单独记录。"
            : "命中！造成 " + hit.damage + " 点伤害 · " + hit.combo + " 连击 · 能量 " + hit.energy + "/100 · 已覆盖 " + hit.objectiveCount + " 个不同目标。",
        );
        const latestBattle = useProfiles.getState().profiles.find((item) => item.id === activeId)?.battleProgress;
        if (latestBattle && !latestBattle.activeBossId && latestBattle.defeatedBossIds.includes(activeBossId)) {
          setCompletedQuestTitle("击败守护者！战斗胜利");
        }
      } else {
        if (activeBoss) resolveBattleFailure("wrong");
        else playGameSfx("wrong");
      }
    }
    if (!correct || !activeQuest || !profile) return;

    const latestProfile = useProfiles.getState().profiles.find((item) => item.id === activeId);
    if (latestProfile && isQuestActivityComplete(activeQuest, latestProfile.campaignProgress.questEvidence)) {
      setCompletedQuestTitle(activeQuest.title);
      completeCampaignQuest(activeQuest.id);
    }
  };

  const persistDraft = (nextAnswer: string, nextChecks = rubricChecks) => {
    if (!activeId || !exercise?.responseRubric) return;
    saveDraft(activeId, exercise.id, { answer: nextAnswer, rubricChecks: nextChecks, updatedAt: Date.now() });
  };

  const close = () => {
    if (activeBossId) abandonBoss(activeId);
    if (recommendedExercise) setSelected(recommendedExercise.id);
    setOpen(false);
    setLearningOpen(false);
    setCompletedQuestTitle(null);
    setKnowledgeCardOpen(false);
    resetAnswer();
  };

  const continueToNextChapter = () => {
    useGame.getState().advanceToNextChapter();
    close();
  };

  return (
    <>
      {open && (
        <div className="modal-backdrop learning-backdrop" role="dialog" aria-modal="true" aria-label="学习手册">
          <article className={activeBoss ? "panel learning-panel boss-battle-panel" : "panel learning-panel"}>
            <header className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold tracking-widest text-secondary-foreground">LEARNING STUDIO</p>
                <h2 className="font-display text-3xl text-primary">{activeBoss ? "⚔️ BOSS ARENA" : "学习手册"}</h2>
                <p className="text-sm text-muted-foreground">{activeBoss ? "答题就是攻击。答错或超时会遭到反击，任一方生命归零即结束战斗。" : "主线任务带你学习新知识；学习手册随时可查阅、复习和练习。"}</p>
              </div>
              <button className="icon-btn" onClick={close} aria-label="关闭学习手册">✕</button>
            </header>

            {!completedQuestTitle && !activeBossId && (lastBattleOutcome === "defeat" || lastBattleOutcome === "retreat") && lastBoss && (
              <section className={lastBattleOutcome === "defeat" ? "mt-4 rounded-xl border-2 border-destructive bg-muted p-4" : "mt-4 rounded-xl border border-border bg-muted p-4"} role="status" aria-live="polite">
                <p className="text-lg font-bold">{lastBattleOutcome === "defeat" ? `💥 ${lastBoss.title} 击败了你` : `已退出与 ${lastBoss.title} 的挑战`}</p>
                <p className="mt-1 text-sm">{lastBattleOutcome === "defeat"
                  ? "本场挑战结束。已完成的学科练习和答题记录都会保留；重新开始时 Boss 生命和玩家生命都会恢复。"
                  : "本场挑战已结束，没有获得胜利奖励。已经完成的学习记录会保留；再次进入时会从头开始。"}
                </p>
                <button className="btn-primary mt-3 w-full" onClick={close}>返回冒险</button>
              </section>
            )}

            {completedQuestTitle && (
              <section className="mt-4 rounded-xl border-2 border-success bg-muted p-4" role="status" aria-live="polite">
                <p className="text-lg font-bold text-success">🎉 挑战进度：{completedQuestTitle}</p>
                <p className="mt-1 text-sm text-foreground">
                  {nextWaypoint
                    ? `下一步：${nextWaypoint.label}。关闭学习手册后，跟随冒险世界中的黄色指引标记前进。`
                    : chapterComplete
                      ? campaignProgress.activeChapterId === "ch8"
                        ? "星辰知识守护者已被击败，五年级全年远征完成！"
                        : `${chapterTitle}的守护者已击败。你已经完成本章学习，可以直接前往下一章，不必返回之前的委托地点。`
                      : "学习进度已经记录。关闭学习手册，查看左上角的下一步目标。"}
                </p>
                <button
                  className="btn-primary mt-3 w-full"
                  onClick={chapterComplete && nextChapterId ? continueToNextChapter : close}
                >
                  {chapterComplete && nextChapterId
                    ? `进入下一章：${getCampaignChapterTitle(nextChapterId)} →`
                    : chapterComplete ? (campaignProgress.activeChapterId === "ch8" ? "完成五年级远征" : "本章已完成") : "返回冒险 · 跟随指引 →"}
                </button>
              </section>
            )}

            <section className="mt-4 rounded-xl border border-border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong>📖 {chapterTitle}学习进度</strong>
                <span className="text-xs text-muted-foreground">
                  {campaignQuests.filter((quest) => campaignProgress.completedQuestIds.includes(quest.id)).length}/{campaignQuests.length} 节主线课
                </span>
              </div>
              {activeQuest ? (
                <div className="mt-2">
                  <p className="font-semibold">{subjectNames[activeQuest.subject]} · 本节课：{activeQuest.title}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{activeQuest.learningGoals.join("；")}</p>
                  <p className="mt-2 text-xs text-muted-foreground">按「{activeQuestPhases.map((phase) => phaseNames[phase]).join(" → ")}」完成本节课。知识掌握情况会继续独立记录，之后还可以回来做其他阶段的巩固与延迟复习。</p>
                </div>
              ) : battleActive && activeBoss ? (
                <div className="mt-2 text-sm text-muted-foreground">
                  <p>正在挑战「{activeBoss.title}」。本次答题会同时推进 Boss 战斗与知识复习。</p>
                  {activeBoss.scenarioTitle && <p className="mt-1 font-semibold text-foreground">{activeBoss.scenarioTitle}</p>}
                  {activeBoss.scenarioDescription && <p className="mt-1">{activeBoss.scenarioDescription}</p>}
                  {activeBoss.requiredPhase === "transfer" && <p className="mt-1 font-semibold">进阶挑战只接受独立迁移题。</p>}
                </div>
              ) : nextCampaignQuest ? (
                <p className="mt-2 text-sm text-muted-foreground">下一节主线课是「{nextCampaignQuest.title}」。关闭手册，跟随黄色指引找到委托人；学习手册不会发布或替代主线任务。</p>
              ) : chapterComplete ? (
                <p className="mt-2 text-sm font-semibold text-success">本章 Boss 已击败，下一章已经开启。</p>
              ) : (
                <p className="mt-2 text-sm font-semibold">本章主线课程已经完成。选择基础或进阶 Boss，完成最后一节课即可进入下一章。</p>
              )}
            </section>
            <p className="mt-3 text-sm">已掌握目标：{masteredCount}</p>

            {!completedQuestTitle && <nav className="flex gap-2">
              {(["chinese", "math", "english"] as Subject[]).map((item) => (
                <button
                  key={item}
                  className={subject === item ? "btn-primary" : "btn-secondary"}
                  disabled={!!activeBossId || (!!activeQuestSubject && item !== activeQuestSubject)}
                  onClick={() => changeSubject(item)}
                  title={activeQuestSubject && item !== activeQuestSubject ? "请先完成当前学习委托" : undefined}
                >
                  {subjectNames[item]}
                </button>
              ))}
            </nav>}

            {!completedQuestTitle && waitingForReview && (
              <p className="mt-3 rounded-xl bg-muted p-3 text-sm text-muted-foreground" role="status">
                今天的练习已经完成。你仍可以在左侧查阅已学知识卡，等到复习时间再回来巩固。
              </p>
            )}

            {!completedQuestTitle && <div className="learning-body">
              <aside className="learning-list">
                <p className="px-3 pb-2 text-xs text-muted-foreground">
                  {activeQuest || activeBossId
                    ? "按“理解 → 情境应用 → 独立迁移 → 到期复习”的顺序逐步解锁。"
                    : "选择一个已学知识点查看知识卡；有可用练习时，可以在本页继续巩固。"}
                </p>
                {activeQuest || activeBossId ? available.map((item) => (
                  <button key={item.id} className={exercise?.id === item.id ? "learning-item selected" : "learning-item"} onClick={() => {
                    setSelected(item.id);
                    resetAnswer();
                  }}>
                    <strong>{phaseNames[item.phase]}</strong>
                    <span>{item.id}{record.objectives[item.objectiveId]?.successfulPhases.includes(item.phase) ? " · 已完成（可重做）" : ""}</span>
                  </button>
                )) : handbookCards.map((card) => {
                  const objectiveProgress = record.objectives[card.objectiveId];
                  const nextExerciseForCard = nextExercise(available.filter((item) => item.objectiveId === card.objectiveId), record, subject);
                  return (
                    <button
                      key={card.objectiveId}
                      className={selectedHandbookCard?.objectiveId === card.objectiveId ? "learning-item selected" : "learning-item"}
                      onClick={() => {
                        setSelectedHandbookObjectiveId(card.objectiveId);
                        setKnowledgeCardOpen(false);
                        resetAnswer();
                      }}
                    >
                      <strong>{card.title}</strong>
                      <span>{nextExerciseForCard ? `可练习：${phaseNames[nextExerciseForCard.phase]}` : objectiveProgress?.status === "mastered" ? "已掌握 · 随时查阅" : "知识卡片 · 暂无到期练习"}</span>
                    </button>
                  );
                })}
                {(activeQuest || activeBossId) && available.length === 0 && (
                  <p className="p-3 text-sm text-muted-foreground">
                    {subjectExercises.length === 0
                      ? "当前主线目标暂时没有可用练习，请检查课程配置。"
                      : waitingForReview
                        ? "今天的学习阶段已经完成。等到复习时间，再回来巩固这些知识吧！"
                        : "暂时没有可用练习，请稍后再试。"}
                  </p>
                )}
                {!activeQuest && !activeBossId && handbookCards.length === 0 && (
                  <p className="p-3 text-sm text-muted-foreground">完成相关主线课程后，已学知识会收录在这里，方便随时查阅和巩固。</p>
                )}
              </aside>

              {exercise && (
                <section className="learning-exercise">
                  <div className="flex justify-between gap-2">
                    <span className="chip">{phaseNames[exercise.phase]}</span>
                    <span className="text-xs text-muted-foreground">
                      {progress?.status === "mastered" ? "已掌握" : progress ? "练习 " + progress.attempts + " 次" : "尚未开始"}
                    </span>
                  </div>
                  {activeBoss && battleProgress && (
                    <BossBattleStage
                      playerHealth={battleProgress.playerHealth}
                      maxPlayerHealth={PLAYER_MAX_HEALTH}
                      bossHealth={battleProgress.bossHealth}
                      maxBossHealth={activeBoss.maxHealth}
                      timeLeft={battleTimeLeft}
                      timeLimit={questionTimeLimit}
                      combo={battleProgress.combo}
                      energy={battleProgress.energy}
                      shieldCharges={battleProgress.shieldCharges}
                      playerName={profile?.name ?? "探险者"}
                      bossName={activeBoss.title}
                      animation={battleAnimation}
                      animationKey={battleAnimationKey}
                    />
                  )}
                  {activeBoss && battleProgress && (
                    <section className="mt-3 rounded-xl border border-primary/30 bg-muted p-3" aria-label="BOSS 战斗状态">
                      <div className="flex items-center justify-between gap-2">
                        <strong>⚔️ {activeBoss.title}</strong>
                        <span className="text-xs">生命 {battleProgress.bossHealth}/{activeBoss.maxHealth}</span>
                      </div>
                      {battlePhase && <p className="mt-1 text-xs font-semibold text-secondary-foreground">{battlePhase.title}：{battlePhase.description}</p>}
                      <div className="mt-2 flex items-center justify-between text-xs">
                        <span>⚡ {battleProgress.combo} 连击</span>
                        <span>能量 {battleProgress.energy}/100 · 护盾 {battleProgress.shieldCharges}</span>
                        <span>已完成评估目标 {battleProgress.completedObjectiveIds.length}/{activeBoss.minimumUniqueObjectives}</span>
                      </div>
                      <div className="mt-2 grid grid-cols-3 gap-1">
                        {(Object.entries(BATTLE_SKILLS) as [BattleSkillId, typeof BATTLE_SKILLS[BattleSkillId]][]).map(([id, skill]) => (
                          <button
                            key={id}
                            className="btn-secondary px-1 py-2 text-xs"
                            title={skill.title + "：" + skill.description + "；消耗 " + skill.cost + " 能量"}
                            disabled={battleProgress.energy < skill.cost || (battleProgress.bossHealth <= skill.damage && !battleCoverageReady)}
                            onClick={() => {
                              const result = useBattleSkill(id, activeId);
                              if (result.used) {
                                playGameSfx(id === "knowledgeShield" ? "shield" : "bossHit");
                                setBattleAnimation(id === "knowledgeShield" ? "shield-activate" : "player-attack");
                                setBattleAnimationKey((key) => key + 1);
                                setBattleFeedback(id === "knowledgeShield"
                                ? "🛡️ 知识护盾已生成：下次答错或超时会抵消 Boss 反击。"
                                : "✨ " + skill.title + "造成 " + result.damage + " 点伤害！");
                              }
                              const latest = useProfiles.getState().profiles.find((item) => item.id === activeId)?.battleProgress;
                              if (latest && !latest.activeBossId && latest.defeatedBossIds.includes(activeBoss.id)) {
                                setCompletedQuestTitle("击败守护者！战斗胜利");
                              }
                            }}
                          >
                            {skill.title}<br />{skill.cost} 能量
                          </button>
                        ))}
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">每个知识目标只计入一次；期中、期末挑战还要求覆盖语文、数学和英语。</p>
                    </section>
                  )}
                  {!activeBoss && knowledgeCard && (
                    <div className="mt-3">
                      {isMainlineFirstTeaching ? (
                        <section className="rounded-xl border-2 border-primary/30 bg-muted p-3" aria-label={`本节知识：${knowledgeCard.title}`} data-testid="mainline-lesson-primer">
                          <p className="text-xs font-bold tracking-wide text-secondary-foreground">本节知识讲解 · 先理解，再练习</p>
                          <h3 className="mt-1 font-semibold">{knowledgeCard.title}</h3>
                          <p className="mt-2 text-sm">{knowledgeCard.summary}</p>
                          <p className="mt-2 text-sm"><strong>记住：</strong>{knowledgeCard.remember}</p>
                          {feedback === "correct" && (
                            <p className="mt-2 text-sm text-muted-foreground"><strong>参考例子：</strong>{knowledgeCard.example}</p>
                          )}
                        </section>
                      ) : (
                        <>
                          <button className="btn-secondary text-sm" onClick={() => setKnowledgeCardOpen(!knowledgeCardOpen)}>
                            {knowledgeCardOpen ? "收起知识卡" : "📖 查看知识卡"}
                          </button>
                          {knowledgeCardOpen && (
                            <section className="mt-2 rounded-xl border border-primary/20 bg-muted p-3" aria-label={knowledgeCard.title}>
                              <h3 className="font-semibold">{knowledgeCard.title}</h3>
                              <p className="mt-2 text-sm">{knowledgeCard.summary}</p>
                              <p className="mt-2 text-sm"><strong>记住：</strong>{knowledgeCard.remember}</p>
                              <p className="mt-2 text-sm text-muted-foreground"><strong>例子：</strong>{knowledgeCard.example}</p>
                            </section>
                          )}
                        </>
                      )}
                    </div>
                  )}
                  {exercise.objectiveId.startsWith("ma5-u6-") && (activeQuest?.id.startsWith("ch3-") || activeBoss?.chapterId === "ch3") && (
                    <CityGeometryWorkbench objectiveId={exercise.objectiveId} />
                  )}
                  {exercise.objectiveId.startsWith("ma5-u9-") && (
                    <SolidViewWorkbench objectiveId={exercise.objectiveId} />
                  )}
                  <div className={activeBoss ? "boss-question-console mt-3 rounded-xl border p-4" : "mt-3"}>
                    {activeBoss && <p className="text-xs font-black tracking-widest text-primary">BATTLE QUESTION · 命中目标以造成伤害</p>}
                    <p className="mt-1 text-sm text-muted-foreground">{exercise.contextText}</p>
                    <h3 className="mt-2 text-xl font-bold">{exercise.prompt}</h3>
                  </div>
                  {exercise.responseRubric ? (
                    <div className="mt-4 space-y-3">
                      <label className="block text-sm font-semibold" htmlFor="learning-response">写下你的回答（至少 {getMinimumResponseCharacters(exercise)} 个字符）</label>
                      <textarea id="learning-response" className="learning-answer min-h-32 w-full resize-y" rows={4} value={answer} onChange={(event) => {
                        setAnswer(event.target.value);
                        persistDraft(event.target.value);
                        setFeedback(null);
                        setBattleFeedback(null);
                      }} placeholder="根据题目要求完成表达；写清主要内容、依据或过程……" />
                      {answer.trim().length >= getMinimumResponseCharacters(exercise) && !hasSubstantiveResponse(exercise, answer) && (
                        <p className="mt-2 text-xs text-amber-700">请用自己的话补充不同的词句和具体内容，不要重复字符凑字数。</p>
                      )}
                      <div className="rounded-xl border border-border p-3">
                        <p className="text-sm font-bold">🧭 对照表达清单自我检查（可选，不替代实际表达）</p>
                        <p className="mt-1 text-xs text-muted-foreground">{exercise.responseRubric.intro}</p>
                        <div className="mt-2 space-y-2">
                          {exercise.responseRubric.criteria.map((criterion) => (
                            <label key={criterion.id} className="flex items-start gap-2 text-sm">
                              <input type="checkbox" checked={rubricChecks.includes(criterion.id)} onChange={(event) => {
                                const next = event.target.checked
                                  ? [...rubricChecks, criterion.id]
                                  : rubricChecks.filter((id) => id !== criterion.id);
                                setRubricChecks(next);
                                persistDraft(answer, next);
                                setFeedback(null);
                              }} />
                              <span>{criterion.label}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                      {feedback === "correct" && (
                        <div className="rounded-xl bg-muted p-3 text-sm">
                          <p className="font-semibold">参考表达（不是唯一答案）</p>
                          <p className="mt-1">{exercise.responseRubric.exemplar}</p>
                          <p className="mt-2 text-xs text-muted-foreground">示例不是唯一答案。对照上面的表达清单，想一想自己是否写出了具体细节、依据和清楚的组织；如果下次重写，你会补充哪一点？</p>
                        </div>
                      )}
                    </div>
                  ) : exercise.choices ? (
                    <div className="mt-4 grid gap-2">
                      {exercise.choices.map((choice) => (
                        <button key={choice.id} className={answer === choice.id ? "btn-primary text-left" : "btn-secondary text-left"} onClick={() => {
                          setAnswer(choice.id);
                          setFeedback(null);
                          setBattleFeedback(null);
                        }}>
                          {choice.id.toUpperCase()}. {choice.label}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <input className="learning-answer mt-4" value={answer} onChange={(event) => {
                      setAnswer(event.target.value);
                      setFeedback(null);
                      setBattleFeedback(null);
                    }} placeholder="写下你的答案" />
                  )}
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button className="btn-primary" disabled={!answer.trim() || feedback === "correct" || (!!exercise.responseRubric && !hasSubstantiveResponse(exercise, answer))} onClick={handleSubmit}>
                      {feedback === "correct" ? "命中 ✓" : activeBoss ? "⚔️ 出招" : "提交答案"}
                    </button>
                    {!activeBoss && feedback === "correct" && recommendedExercise && recommendedExercise.id !== exercise.id && (
                      <button className="btn-secondary" onClick={() => {
                        setSelected(recommendedExercise.id);
                        resetAnswer();
                      }}>
                        下一步：{phaseNames[recommendedExercise.phase]} · {recommendedExercise.id}
                      </button>
                    )}
                    <button className="btn-secondary" onClick={() => setShowHint(!showHint)}>{showHint ? "收起提示" : "给我提示"}</button>
                  </div>
                  {showHint && <p className="feedback mt-3">💡 {exercise.hint}</p>}
                  {battleFeedback && <p className="feedback mt-3" role="status">{battleFeedback}</p>}
                  {feedback && (
                    <div className="feedback mt-3" role="status">
                      {feedback === "correct" ? (activeBoss ? "命中！你对守护者造成了伤害，下一题会继续推进战斗。" : exercise.responseRubric ? "表达任务已提交。系统只检查文本长度和明显的重复填充；清单用于自我反思，不代表系统已经判断全文质量。可以朗读一遍，或请家人听听是否清楚。" : "回答正确！这只是一次学习证据。请选择已解锁的下一阶段继续。") : activeBoss ? "本次出招未命中。查看解析，继续战斗。" : exercise.responseRubric ? `请补充更具体的表达（至少 ${getMinimumResponseCharacters(exercise)} 个字符），再对照清单检查是否有细节、依据和清楚的组织。` : "这次还不正确，看看提示，再试一次。"}
                      <p className="mt-1 text-sm">{exercise.explanation}</p>
                      {feedback === "correct" && activeQuest && isQuestActivityComplete(
                        activeQuest,
                        useProfiles.getState().profiles.find((item) => item.id === activeId)?.campaignProgress.questEvidence ?? {},
                      ) && <p className="mt-2 font-bold">委托已完成！故事进度已更新，知识掌握仍会继续独立追踪。</p>}
                    </div>
                  )}
                  {progress && (
                    <p className="mt-3 text-xs text-muted-foreground">
                      学习证据：{progress.successfulPhases.length}/4 个阶段 · {progress.distinctContexts.length} 个不同情境 · 下次复习：{progress.dueAt ? new Date(progress.dueAt).toLocaleDateString() : "待安排"}
                    </p>
                  )}
                  <p className="mt-4 text-xs text-muted-foreground">开放表达采用结构清单自评，不用固定句子匹配；系统记录的是任务完成与阶段练习证据，不会把自评冒充为自动作文评分。</p>
                </section>
              )}
              {!exercise && !activeQuest && !activeBossId && knowledgeCard && (
                <section className="learning-exercise">
                  <span className="chip">知识卡片</span>
                  <h3 className="mt-3 text-xl font-bold">{knowledgeCard.title}</h3>
                  <p className="mt-3 text-sm">{knowledgeCard.summary}</p>
                  <p className="mt-3 text-sm"><strong>记住：</strong>{knowledgeCard.remember}</p>
                  <p className="mt-3 text-sm text-muted-foreground"><strong>例子：</strong>{knowledgeCard.example}</p>
                  <p className="mt-4 rounded-xl bg-muted p-3 text-sm text-muted-foreground">这个知识点当前没有到期练习。你可以随时查阅，复习练习开放后再回来巩固。</p>
                </section>
              )}
            </div>}
          </article>
        </div>
      )}
    </>
  );
}
