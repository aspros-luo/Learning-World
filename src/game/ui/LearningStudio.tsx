import { useEffect, useMemo, useState } from "react";
import pack from "../learning/grade-5-starter.json";
import type { Exercise, Subject } from "../learning/types";
import { canAttemptExercise, emptyLearningRecord, nextExercise } from "../learning/engine";
import { useProfiles } from "../learning/profiles";
import { useGame } from "../store";
import {
  getCampaignChapterTitle, getCampaignQuest, getCampaignQuestsForChapter, getQuestObjectiveIds, initialCampaignProgress, isChapterComplete, isFirstChapterComplete, isQuestAvailable,
  isQuestActivityComplete,
} from "../content/campaigns/runtime";
import { getQuestWaypoint } from "../sim/navigation";
import { BATTLE_SKILLS, getBoss, getBossObjectiveIds, getBossPhase, type BattleSkillId } from "../battle/system";

const exercises = pack.exercises as unknown as Exercise[];
const subjectNames: Record<Subject, string> = { chinese: "语文", math: "数学", english: "英语" };
const phaseNames = { understand: "理解", apply: "情境应用", transfer: "独立迁移", review: "延迟复习" };

export function LearningStudio() {
  const [open, setOpen] = useState(false);
  const [subject, setSubject] = useState<Subject>("math");
  const [selected, setSelected] = useState(exercises[0]?.id ?? "");
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState<"correct" | "wrong" | null>(null);
  const [battleFeedback, setBattleFeedback] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [newName, setNewName] = useState("");
  const [completedQuestTitle, setCompletedQuestTitle] = useState<string | null>(null);

  const learningRequested = useGame((s) => s.learningOpen);
  const setLearningOpen = useGame((s) => s.setLearningOpen);
  const startCampaignQuest = useGame((s) => s.startCampaignQuest);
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
  const select = useProfiles((s) => s.selectProfile);
  const add = useProfiles((s) => s.addProfile);
  const submit = useProfiles((s) => s.submit);
  const recordCorrectBattleAnswer = useProfiles((s) => s.recordCorrectBattleAnswer);
  const recordIncorrectBattleAnswer = useProfiles((s) => s.recordIncorrectBattleAnswer);
  const useBattleSkill = useProfiles((s) => s.useBattleSkill);
  const profile = profiles.find((p) => p.id === activeId) ?? profiles[0];
  const campaignProgress = profile?.campaignProgress ?? initialCampaignProgress;
  const campaignQuests = getCampaignQuestsForChapter(campaignProgress.activeChapterId);
  const chapterTitle = getCampaignChapterTitle(campaignProgress.activeChapterId);
  const chapterComplete = isChapterComplete(campaignProgress, campaignProgress.activeChapterId);
  const nextWaypoint = getQuestWaypoint({
    stage: gameStage,
    xp: gameXp,
    coins: gameCoins,
    rewardClaimed,
    crossedBridge: campaignProgress.crossedBridge,
    lighthouseBriefed: campaignProgress.lighthouseBriefed,
  }, campaignProgress);
  const activeQuest = getCampaignQuest(campaignProgress.activeQuestId);
  const activeObjectiveIds = activeQuest ? getQuestObjectiveIds(activeQuest) : [];
  const activeBossId = profile?.battleProgress.activeBossId ?? null;
  const battleActive = !!activeBossId;
  const activeBoss = getBoss(activeBossId);
  const battleProgress = profile?.battleProgress;
  const battlePhase = battleProgress ? getBossPhase(battleProgress) : null;
  const battleCoverageReady = !!activeBoss && !!battleProgress
    && battleProgress.completedObjectiveIds.length >= activeBoss.minimumUniqueObjectives
    && activeBoss.requiredSubjects.every((item) => battleProgress.coveredSubjects.includes(item));
  const activeBossObjectiveIds = activeBossId ? getBossObjectiveIds(activeBossId) : [];
  const learningObjectiveIds = activeQuest ? activeObjectiveIds : activeBossObjectiveIds;
  const activeQuestSubject: Subject | null = activeQuest && activeQuest.subject !== "integrated" ? activeQuest.subject : null;
  useEffect(() => {
    const record = profile?.record ?? emptyLearningRecord;
    if (activeQuest && activeQuestSubject) {
      setSubject(activeQuestSubject);
      const pendingObjectiveId = activeObjectiveIds.find((id) =>
        !record.objectives[id]?.successfulPhases.includes("understand"),
      );
      const firstExercise = pendingObjectiveId
        ? exercises.find((item) => item.objectiveId === pendingObjectiveId && item.phase === "understand")
        : nextExercise(
            exercises.filter((item) => item.subject === activeQuestSubject && activeObjectiveIds.includes(item.objectiveId)),
            record,
            activeQuestSubject,
          );
      setSelected(firstExercise?.id ?? "");
    } else if (activeBossId) {
      const nextBossExercise = nextExercise(
        exercises.filter((item) => activeBossObjectiveIds.includes(item.objectiveId) && !profile?.battleProgress.completedObjectiveIds.includes(item.objectiveId)),
        record,
        subject,
      ) ?? exercises.find((item) => activeBossObjectiveIds.includes(item.objectiveId) && !profile?.battleProgress.completedObjectiveIds.includes(item.objectiveId) && canAttemptExercise(item, record));
      if (nextBossExercise) {
        setSubject(nextBossExercise.subject);
        setSelected(nextBossExercise.id);
      }
    } else {
      const next = nextExercise(exercises.filter((item) => item.subject === subject), record, subject);
      if (next) setSelected(next.id);
    }
    setAnswer("");
    setFeedback(null);
    setBattleFeedback(null);
    setShowHint(false);
  }, [activeQuest?.id, activeBossId, activeId]);

  const available = useMemo(() => {
    const record = profile?.record ?? emptyLearningRecord;
    const pendingObjectiveId = activeQuest
      ? activeObjectiveIds.find((id) => !record.objectives[id]?.successfulPhases.includes("understand"))
      : undefined;
    return exercises.filter((exercise) =>
      exercise.subject === subject &&
      (learningObjectiveIds.length === 0
        || (pendingObjectiveId
          ? exercise.objectiveId === pendingObjectiveId && exercise.phase === "understand"
          : learningObjectiveIds.includes(exercise.objectiveId))) &&
      (!activeBossId || !profile?.battleProgress.completedObjectiveIds.includes(exercise.objectiveId)) &&
      canAttemptExercise(exercise, record),
    );
  }, [subject, activeQuest?.id, activeBossId, learningObjectiveIds.join("|"), profile?.record]);
  const subjectExercises = exercises.filter((exercise) =>
    exercise.subject === subject &&
    (learningObjectiveIds.length === 0 || learningObjectiveIds.includes(exercise.objectiveId)),
  );
  const record = profile?.record ?? emptyLearningRecord;
  const recommendedExercise = useMemo(() => {
    if (activeQuest && activeQuestSubject) {
      const pendingObjectiveId = activeObjectiveIds.find((id) =>
        !record.objectives[id]?.successfulPhases.includes("understand"),
      );
      if (pendingObjectiveId) {
        const first = exercises.find((item) =>
          item.objectiveId === pendingObjectiveId
          && item.phase === "understand"
          && canAttemptExercise(item, record),
        );
        if (first) return first;
      }
    }
    const eligibleExercises = activeBossId
      ? subjectExercises.filter((item) => !profile?.battleProgress.completedObjectiveIds.includes(item.objectiveId))
      : subjectExercises;
    return nextExercise(eligibleExercises, record, subject);
  }, [subjectExercises, record, activeQuest?.id, activeBossId, learningObjectiveIds.join("|"), subject, profile?.battleProgress.completedObjectiveIds]);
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
  const exercise = available.find((item) => item.id === selected) ?? (activeQuest ? recommendedExercise : available[0]);
  const progress = profile?.record.objectives[exercise?.objectiveId ?? ""];
  const masteredCount = profile
    ? Object.values(profile.record.objectives).filter((item) => item.status === "mastered").length
    : 0;

  const resetAnswer = () => {
    setAnswer("");
    setFeedback(null);
    setBattleFeedback(null);
    setShowHint(false);
  };

  const chooseQuest = (questId: string) => {
    const quest = campaignQuests.find((item) => item.id === questId);
    if (!quest || quest.subject === "integrated") return;
    startCampaignQuest(questId);
    setSubject(quest.subject);
    const objectiveIds = getQuestObjectiveIds(quest);
    const firstExercise = exercises.find((item) =>
      item.subject === quest.subject && objectiveIds.includes(item.objectiveId),
    );
    setSelected(firstExercise?.id ?? "");
    resetAnswer();
  };

  const changeSubject = (nextSubject: Subject) => {
    setSubject(nextSubject);
    const nextAvailableExercise = nextExercise(
      exercises.filter((item) =>
        item.subject === nextSubject
        && (!activeQuestSubject || activeObjectiveIds.includes(item.objectiveId)),
      ),
      profile?.record ?? emptyLearningRecord,
      nextSubject,
    );
    setSelected(nextAvailableExercise?.id ?? "");
    resetAnswer();
  };

  const handleSubmit = () => {
    if (!exercise || !answer.trim()) return;
    const correct = submit(exercise, answer);
    setFeedback(correct ? "correct" : "wrong");
    setBattleFeedback(null);
    if (activeBossId) {
      if (correct) {
        const hit = recordCorrectBattleAnswer(exercise.objectiveId, exercise.subject);
        if (hit?.alreadyCounted) setBattleFeedback("这个知识目标已经计入本场挑战，换一个目标继续进攻！");
        else if (hit?.defeated) setBattleFeedback("🎉 " + (activeBoss?.title ?? "守护者") + "被击败！连击 " + hit.combo + "，本次造成 " + hit.damage + " 点伤害。");
        else if (hit) setBattleFeedback("命中！造成 " + hit.damage + " 点伤害 · " + hit.combo + " 连击 · 能量 " + hit.energy + "/100 · 已覆盖 " + hit.objectiveCount + " 个不同目标。");
        const latestBattle = useProfiles.getState().profiles.find((item) => item.id === activeId)?.battleProgress;
        if (latestBattle && !latestBattle.activeBossId && latestBattle.defeatedBossIds.includes(activeBossId)) {
          setCompletedQuestTitle("击败守护者！战斗胜利");
        }
      } else {
        const shieldWasActive = (useProfiles.getState().profiles.find((item) => item.id === activeId)?.battleProgress.shieldCharges ?? 0) > 0;
        recordIncorrectBattleAnswer();
        setBattleFeedback(shieldWasActive
          ? "🛡️ 知识护盾抵消了失误，连击保持！再试一次。"
          : "这次没有命中，连击暂时中断。生命和能量不会扣除，再想一想！");
      }
    }
    if (!correct || !activeQuest || !profile) return;

    const latestProfile = useProfiles.getState().profiles.find((item) => item.id === activeId);
    if (latestProfile && isQuestActivityComplete(activeQuest, latestProfile.record.objectives)) {
      setCompletedQuestTitle(activeQuest.title);
      completeCampaignQuest(activeQuest.id);
    }
  };

  const close = () => {
    if (recommendedExercise) setSelected(recommendedExercise.id);
    setOpen(false);
    setLearningOpen(false);
    setCompletedQuestTitle(null);
    resetAnswer();
  };

  return (
    <>
      <button className="poet-entry learning-entry" onClick={() => { setOpen(true); setLearningOpen(true); }}>📚 学习手册</button>
      {open && (
        <div className="modal-backdrop learning-backdrop" role="dialog" aria-modal="true" aria-label="学习手册">
          <article className="panel learning-panel">
            <header className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold tracking-widest text-secondary-foreground">LEARNING STUDIO</p>
                <h2 className="font-display text-3xl text-primary">学习手册</h2>
                <p className="text-sm text-muted-foreground">完成委托可以推进故事；掌握知识仍需要独立验证。</p>
              </div>
              <button className="icon-btn" onClick={close} aria-label="关闭学习手册">✕</button>
            </header>

            {completedQuestTitle && (
              <section className="mt-4 rounded-xl border-2 border-success bg-muted p-4" role="status" aria-live="polite">
                <p className="text-lg font-bold text-success">🎉 挑战进度：{completedQuestTitle}</p>
                <p className="mt-1 text-sm text-foreground">
                  {nextWaypoint
                    ? `下一步：${nextWaypoint.label}。关闭学习手册后，跟随冒险世界中的黄色指引标记前进。`
                    : chapterComplete
                      ? `${chapterTitle}的学习委托已经全部完成。本次远征进度已保存；更远区域将在后续章节开放。`
                      : "学习进度已经记录。关闭学习手册，查看左上角的下一步目标。"}
                </p>
                <button className="btn-primary mt-3 w-full" onClick={close}>
                  返回冒险 · 跟随指引 →
                </button>
              </section>
            )}

            <section className="mt-4 rounded-xl border border-border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong>🗺️ {chapterTitle}学习委托</strong>
                <span className="text-xs text-muted-foreground">
                  {campaignQuests.filter((quest) => campaignProgress.completedQuestIds.includes(quest.id)).length}/{campaignQuests.length} 项完成
                </span>
              </div>
              {campaignProgress.activeChapterId === "ch1" && !campaignProgress.collectedClueIds.includes("village-observation") && (
                <p className="mt-2 text-sm text-muted-foreground">先回到村庄广场边的观察记录牌，收集第一条线索，才能领取观察者的笔记。</p>
              )}
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {campaignQuests.map((quest) => {
                  const completed = campaignProgress.completedQuestIds.includes(quest.id);
                  const active = campaignProgress.activeQuestId === quest.id;
                  const available = isQuestAvailable(campaignProgress, quest.id);
                  return (
                    <button
                      key={quest.id}
                      className={active ? "btn-primary text-left" : "btn-secondary text-left"}
                      disabled={completed || !available || battleActive}
                      onClick={() => chooseQuest(quest.id)}
                    >
                      <span className="block text-xs opacity-75">{subjectNames[quest.subject as Subject]}</span>
                      <strong className="block">{quest.title}</strong>
                      <span className="block text-xs">{completed ? "✓ 已完成" : battleActive ? "完成BOSS挑战后继续" : active ? "进行中" : available ? "开始委托" : "等待前置委托"}</span>
                    </button>
                  );
                })}
              </div>
              {isFirstChapterComplete(campaignProgress) && campaignProgress.activeChapterId === "ch1" && (
                <p className="mt-2 text-sm font-semibold text-success">晨光村的三项学习委托已经完成！第一章学习活动阶段完成。</p>
              )}
              {activeQuest && (
                <p className="mt-2 text-sm text-muted-foreground">
                  当前委托：{activeQuest.title}。完成关联目标的理解活动即可推进剧情；这不代表已经掌握该知识。
                </p>
              )}
            </section>

            <div className="learning-profile mt-3 flex flex-wrap items-center gap-2">
              <label htmlFor="learner-profile">学习者</label>
              <select id="learner-profile" value={activeId} onChange={(event) => select(event.target.value)}>
                {profiles.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
              <form className="flex gap-1" onSubmit={(event) => {
                event.preventDefault();
                add(newName);
                setNewName("");
              }}>
                <input aria-label="新学习者名称" value={newName} onChange={(event) => setNewName(event.target.value)} placeholder="添加学习者" maxLength={16} />
                <button className="btn-secondary" type="submit" disabled={!newName.trim()}>添加</button>
              </form>
              <span className="ml-auto text-sm">已掌握目标：{masteredCount}</span>
            </div>

            <nav className="flex gap-2">
              {(["chinese", "math", "english"] as Subject[]).map((item) => (
                <button
                  key={item}
                  className={subject === item ? "btn-primary" : "btn-secondary"}
                  disabled={!!activeQuestSubject && item !== activeQuestSubject}
                  onClick={() => changeSubject(item)}
                  title={activeQuestSubject && item !== activeQuestSubject ? "请先完成当前学习委托" : undefined}
                >
                  {subjectNames[item]}
                </button>
              ))}
            </nav>

            {waitingForReview && (
              <p className="mt-3 rounded-xl bg-muted p-3 text-sm text-muted-foreground" role="status">
                今天的学习阶段已经完成。到期复习出现后再回来巩固；你也可以在下方重做已开放的阶段。
              </p>
            )}

            <div className="learning-body">
              <aside className="learning-list">
                <p className="px-3 pb-2 text-xs text-muted-foreground">按“理解 → 情境应用 → 独立迁移 → 到期复习”的顺序逐步解锁。</p>
                {available.map((item) => (
                  <button key={item.id} className={exercise?.id === item.id ? "learning-item selected" : "learning-item"} onClick={() => {
                    setSelected(item.id);
                    resetAnswer();
                  }}>
                    <strong>{phaseNames[item.phase]}</strong>
                    <span>{item.id}{record.objectives[item.objectiveId]?.successfulPhases.includes(item.phase) ? " · 已完成（可重做）" : ""}</span>
                  </button>
                ))}
                {available.length === 0 && (
                  <p className="p-3 text-sm text-muted-foreground">
                    {subjectExercises.length === 0
                      ? "这部分学习内容还在整理中。"
                      : waitingForReview
                        ? "今天的学习阶段已经完成。等到复习时间，再回来巩固这些知识吧！"
                        : "暂时没有可用练习，请稍后再试。"}
                  </p>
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
                    <section className="mt-3 rounded-xl border border-primary/30 bg-muted p-3" aria-label="BOSS 战斗状态">
                      <div className="flex items-center justify-between gap-2">
                        <strong>⚔️ {activeBoss.title}</strong>
                        <span className="text-xs">生命 {battleProgress.bossHealth}/{activeBoss.maxHealth}</span>
                      </div>
                      {battlePhase && <p className="mt-1 text-xs font-semibold text-secondary-foreground">{battlePhase.title}：{battlePhase.description}</p>}
                      <div className="mt-2 flex items-center justify-between text-xs">
                        <span>⚡ {battleProgress.combo} 连击</span>
                        <span>能量 {battleProgress.energy}/100 · 护盾 {battleProgress.shieldCharges}</span>
                        <span>目标 {battleProgress.completedObjectiveIds.length}/{activeBoss.minimumUniqueObjectives}</span>
                      </div>
                      <div className="mt-2 grid grid-cols-3 gap-1">
                        {(Object.entries(BATTLE_SKILLS) as [BattleSkillId, typeof BATTLE_SKILLS[BattleSkillId]][]).map(([id, skill]) => (
                          <button
                            key={id}
                            className="btn-secondary px-1 py-2 text-xs"
                            title={skill.title + "：" + skill.description + "；消耗 " + skill.cost + " 能量"}
                            disabled={battleProgress.energy < skill.cost || (battleProgress.bossHealth <= skill.damage && !battleCoverageReady)}
                            onClick={() => {
                              const result = useBattleSkill(id);
                              if (result.used) setBattleFeedback(id === "knowledgeShield"
                                ? "🛡️ 知识护盾已生成：下次答错不会中断连击。"
                                : "✨ " + skill.title + "造成 " + result.damage + " 点伤害！");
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
                  <p className="mt-3 text-sm text-muted-foreground">{exercise.contextText}</p>
                  <h3 className="mt-2 text-xl font-bold">{exercise.prompt}</h3>
                  {exercise.choices ? (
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
                    <button className="btn-primary" disabled={!answer.trim() || feedback === "correct"} onClick={handleSubmit}>
                      {feedback === "correct" ? "已记录 ✓" : "提交答案"}
                    </button>
                    {feedback === "correct" && recommendedExercise && recommendedExercise.id !== exercise.id && (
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
                      {feedback === "correct" ? "回答正确！这只是一次学习证据。请选择已解锁的下一阶段继续。" : "这次还不正确，看看提示，再试一次。"}
                      <p className="mt-1 text-sm">{exercise.explanation}</p>
                      {feedback === "correct" && activeQuest && isQuestActivityComplete(
                        activeQuest,
                        useProfiles.getState().profiles.find((item) => item.id === activeId)?.record.objectives ?? {},
                      ) && <p className="mt-2 font-bold">委托已完成！故事进度已更新，知识掌握仍会继续独立追踪。</p>}
                    </div>
                  )}
                  {progress && (
                    <p className="mt-3 text-xs text-muted-foreground">
                      学习证据：{progress.successfulPhases.length}/4 个阶段 · {progress.distinctContexts.length} 个不同情境 · 下次复习：{progress.dueAt ? new Date(progress.dueAt).toLocaleDateString() : "待安排"}
                    </p>
                  )}
                  <p className="mt-4 text-xs text-muted-foreground">当前为示范内容包；题目和开放式评价仍需扩充。语文开放表达不会被简单的字符串匹配判定掌握。</p>
                </section>
              )}
            </div>
          </article>
        </div>
      )}
    </>
  );
}
