import { useEffect, useMemo, useState } from "react";
import { getCampaignQuestsForChapter } from "../content/campaigns/runtime";
import { getWorldActivityCardOrder, WORLD_ACTIVITY_CONTENT_BY_QUEST } from "../content/campaigns/world-activities";
import { playGameSfx } from "../audio/engine";
import { useProfiles } from "../learning/profiles";
import { useGame } from "../store";
import "./world-activity.css";

export function WorldActivityPanel() {
  const activityId = useGame((state) => state.worldActivityId);
  const closeWorldActivity = useGame((state) => state.closeWorldActivity);
  const setLearningOpen = useGame((state) => state.setLearningOpen);
  const profile = useProfiles((state) => state.profiles.find((item) => item.id === state.activeProfileId));
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [feedback, setFeedback] = useState("");

  const activeQuestId = profile?.campaignProgress.activeQuestId ?? null;
  const activity = activeQuestId ? WORLD_ACTIVITY_CONTENT_BY_QUEST[activeQuestId] : null;
  const displayCards = useMemo(() => activity ? getWorldActivityCardOrder(activity) : [], [activity]);
  const quest = useMemo(() => {
    if (!profile?.campaignProgress.activeQuestId) return undefined;
    return getCampaignQuestsForChapter(profile.campaignProgress.activeChapterId)
      .find((item) => item.id === profile.campaignProgress.activeQuestId);
  }, [profile?.campaignProgress.activeChapterId, profile?.campaignProgress.activeQuestId]);

  useEffect(() => {
    setSelectedIds([]);
    setFeedback("");
  }, [activityId, activeQuestId]);

  if (!activity || !activityId || activity.stationId !== activityId) return null;

  const totalCost = selectedIds.reduce((sum, id) => sum + (activity.cards.find((card) => card.id === id)?.cost ?? 0), 0);
  const isComplete = activity.mode === "sequence"
    ? selectedIds.length === (activity.solution?.length ?? 0)
      && selectedIds.every((id, index) => id === activity.solution?.[index])
    : !!activity.requiredCardIds
      && selectedIds.length === activity.requiredCardIds.length
      && activity.requiredCardIds.every((id) => selectedIds.includes(id))
      && totalCost <= (activity.budget ?? 0);

  const selectSequenceCard = (id: string) => {
    const expected = activity.solution?.[selectedIds.length];
    if (id !== expected) {
      setFeedback("这一步还不对。已经完成的步骤会保留，观察后再选择下一步。");
      playGameSfx("wrong");
      return;
    }
    const next = [...selectedIds, id];
    setSelectedIds(next);
    setFeedback(next.length === activity.solution?.length ? activity.successText : `步骤 ${next.length}/${activity.solution?.length} 完成，继续下一步。`);
    playGameSfx("correct");
  };

  const toggleBudgetCard = (id: string) => {
    const next = selectedIds.includes(id) ? selectedIds.filter((item) => item !== id) : [...selectedIds, id];
    setSelectedIds(next);
    const total = next.reduce((sum, item) => sum + (activity.cards.find((card) => card.id === item)?.cost ?? 0), 0);
    setFeedback(`已选 ${next.length} 项，合计 ${total} 枚银币。预算上限 ${activity.budget} 枚。`);
    if (next.length > (activity.requiredCardIds?.length ?? 0) || total > (activity.budget ?? 0)) playGameSfx("wrong");
    else playGameSfx("click");
  };

  const finishActivity = () => {
    if (!isComplete) return;
    playGameSfx("victory");
    closeWorldActivity();
    setLearningOpen(true);
  };

  return (
    <div className="world-activity-backdrop" role="presentation">
      <section className="world-activity-panel" role="dialog" aria-modal="true" aria-labelledby="world-activity-title">
        <header className="flex items-start justify-between gap-3">
          <div>
            <p className="world-activity-kicker">WORLD INTERACTION · 现场互动</p>
            <h2 id="world-activity-title" className="mt-1 text-2xl font-black">{activity.title}</h2>
            <p className="mt-1 text-xs text-muted-foreground">当前主线：{quest?.title ?? "章节探索"}</p>
          </div>
          <button className="icon-btn" aria-label="退出现场互动" onClick={closeWorldActivity}>✕</button>
        </header>
        <p className="mt-4 rounded-xl bg-muted/70 p-3 text-sm leading-relaxed">{activity.instructions}</p>
        {activity.mode === "sequence" ? (
          <>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {displayCards.map((card) => {
                const chosen = selectedIds.includes(card.id);
                return (
                  <button key={card.id} className={chosen ? "world-activity-card is-selected" : "world-activity-card"}
                    disabled={chosen || isComplete} onClick={() => selectSequenceCard(card.id)}>
                    <span className="world-activity-card-index">{chosen ? selectedIds.indexOf(card.id) + 1 : "?"}</span>
                    <span>{card.label}</span>
                    {chosen && <strong>✓</strong>}
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">已完成步骤：{selectedIds.length}/{activity.solution?.length ?? 0}</p>
          </>
        ) : (
          <>
            <div className="mt-4 flex items-center justify-between rounded-lg bg-muted/70 p-3">
              <span className="text-sm font-bold">采购预算</span>
              <strong className="text-lg tabular-nums">{totalCost}/{activity.budget} 枚银币</strong>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {activity.cards.map((card) => {
                const chosen = selectedIds.includes(card.id);
                return (
                  <button key={card.id} className={chosen ? "world-activity-card is-selected" : "world-activity-card"}
                    aria-pressed={chosen} onClick={() => toggleBudgetCard(card.id)}>
                    <span>{card.label}</span><strong>{card.cost} 枚</strong>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">已选择 {selectedIds.length} 项。请准确选出全部必需物资，不要把庆典装饰混入修桥采购。</p>
          </>
        )}
        <p className="mt-3 min-h-6 text-sm font-semibold" role="status" aria-live="polite">{feedback}</p>
        {isComplete ? (
          <p className="mt-2 rounded-lg bg-success/10 p-3 text-sm font-bold text-success">✓ {activity.successText}</p>
        ) : null}
        <div className="mt-4 flex gap-2">
          <button className="btn-secondary flex-1" onClick={() => { setSelectedIds([]); setFeedback(""); }}>重新操作</button>
          <button className="btn-primary flex-1" disabled={!isComplete} onClick={finishActivity}>完成互动 · 开始学习</button>
        </div>
        <p className="mt-3 text-center text-[11px] text-muted-foreground">现场互动是故事探索环节；教材知识掌握仍以接下来的正式学习任务为准。</p>
      </section>
    </div>
  );
}
