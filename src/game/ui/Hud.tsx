import { useEffect, useRef, useState } from "react";
import { useGame } from "../store";
import { input } from "../input";
import { PoetAcademy } from "./PoetAcademy";
import { FinalTrialModal } from "./FinalTrialModal";
import { LearningStudio } from "./LearningStudio";
import { MATH_QUESTION, REWARD_COINS, REWARD_XP, checklist, getDialog, objectiveText } from "../sim/quest";
import { getCampaignChapterTitle, getCampaignQuest, getCampaignQuestsForChapter, initialCampaignProgress, isChapterComplete } from "../content/campaigns/runtime";
import { useProfiles } from "../learning/profiles";
import { BATTLE_SKILLS, getAvailableBosses, getBoss, getBossPhase, type BattleSkillId } from "../battle/system";

const NPC_NAME = { chief: "村长", librarian: "图书管理员", keeper: "灯塔守望者", "observation-board": "观察记录牌", "supply-crates": "远征物资箱", "signal-beacon": "灯塔信号台", "forest-archivist": "森林档案员", "forest-naturalist": "自然观察员", "forest-scout": "森林向导", "forest-pattern-stone": "森林规律之石", "city-scribe": "城市记录官", "city-engineer": "城市工程师", "city-ambassador": "国际交流使者", "city-blueprint-board": "城市规划图", "heritage-poet": "诗文讲习师", "heritage-surveyor": "遗迹测绘员", "heritage-guide": "文明遗迹向导", "heritage-inscription": "文明遗迹碑文", "trial-archivist": "星辰档案员", "trial-engineer": "资源调度工程师", "trial-envoy": "远征交流使者", "star-guardian": "星辰守护者" } as const;

export function Hud() {
  const started = useGame((s) => s.started);
  const [touch, setTouch] = useState(false);
  useEffect(() => {
    setTouch(window.matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 0);
  }, []);
  if (!started) return <StartScreen />;
  return (
    <>
      <TopBar />
      <PoetAcademy />
      <LearningStudio />
      <FinalTrialModal />
      <QuestTracker />
      <BattlePanel />
      <InteractControl touch={touch} />
      {touch && <Joystick />}
      <DialogPanel />
      <MathModal />
      <Celebrate />
      <PauseMenu />
      <HelpPanel touch={touch} />
    </>
  );
}

function StartScreen() {
  const start = useGame((s) => s.start);
  const stage = useGame((s) => s.stage);
  const profile = useProfiles((state) => state.profiles.find((item) => item.id === state.activeProfileId));
  const activeChapterId = profile?.campaignProgress.activeChapterId ?? "ch1";
  const forest = activeChapterId === "ch2";
  const city = activeChapterId === "ch3";
  const heritage = activeChapterId === "ch4";
  const finalTrial = activeChapterId === "ch5";
  return (
    <div className="absolute inset-0 z-30 grid place-items-center start-bg p-6">
      <div className="panel max-w-xl text-center">
        <p className="text-sm font-bold tracking-widest text-secondary-foreground">LEARNING WORLD · 原型学习活动</p>
        <h1 className="font-display mt-2 text-5xl text-primary sm:text-6xl">奇幻知识大陆</h1>
        <p className="mt-4 text-lg leading-relaxed text-foreground">
          {finalTrial ? "欢迎来到星辰试炼场！整理全年远征记录，完成三科综合委托，迎接最后的挑战。" : heritage ? "欢迎来到诗与文明的遗迹！走进诗人大讲堂，探索古诗、建筑和四时景物。" : city ? "欢迎来到智慧之城！和城市记录官、工程师及国际交流使者一起完成新的远征委托吧。" : forest ? "欢迎回到知识森林！寻找森林档案员、自然观察员和森林向导，完成新的探索委托吧。" : "晨光村的小桥被暴风雨冲坏啦！和村民聊聊天，动动脑筋解开谜题，帮大家把桥修好吧。"}
        </p>
        <ul className="mt-4 space-y-1 text-base text-muted-foreground">
          <li>电脑：WASD / 方向键走路，按住鼠标拖动转视角，E 键对话</li>
          <li>平板：左下角摇杆走路，滑动屏幕转视角，点「对话」按钮</li>
        </ul>
        <button className="btn-primary mt-6 text-2xl" onClick={start}>
          {stage === "none" ? "进入奇幻大陆" : "进入奇幻大陆（继续冒险）"}
        </button>
      </div>
    </div>
  );
}

function TopBar() {
  const xp = useGame((s) => s.xp);
  const coins = useGame((s) => s.coins);
  const setHelp = useGame((s) => s.setHelp);
  const setPaused = useGame((s) => s.setPaused);
  return (
    <div className="absolute right-3 top-3 z-10 flex items-center gap-2">
      <div className="chip" aria-label="经验值">⭐ <span data-testid="xp">{xp}</span> XP</div>
      <div className="chip" aria-label="金币">🪙 <span data-testid="coins">{coins}</span></div>
      <button className="icon-btn" aria-label="操作说明" onClick={() => setHelp(true)}>?</button>
      <button className="icon-btn" aria-label="暂停与设置" onClick={() => setPaused(true)}>Ⅱ</button>
    </div>
  );
}

function BattlePanel() {
  const [collapsed, setCollapsed] = useState(true);
  const profile = useProfiles((state) => state.profiles.find((item) => item.id === state.activeProfileId));
  const startBoss = useProfiles((state) => state.startBoss);
  const useSkill = useProfiles((state) => state.useBattleSkill);
  const openLearning = useGame((state) => state.setLearningOpen);
  const progress = profile?.battleProgress;
  useEffect(() => { if (progress?.activeBossId) setCollapsed(false); }, [progress?.activeBossId]);
  if (!profile || !progress) return null;

  const activeBoss = getBoss(progress.activeBossId);
  const availableBosses = getAvailableBosses(progress, profile.campaignProgress.completedQuestIds);
  if (!activeBoss && profile.campaignProgress.activeQuestId) return null;
  const skills = Object.entries(BATTLE_SKILLS) as [BattleSkillId, typeof BATTLE_SKILLS[BattleSkillId]][];
  const battlePhase = getBossPhase(progress);
  const coverageReady = !!activeBoss
    && progress.completedObjectiveIds.length >= activeBoss.minimumUniqueObjectives
    && activeBoss.requiredSubjects.every((subject) => progress.coveredSubjects.includes(subject));
  const latestDefeated = progress.defeatedBossIds[progress.defeatedBossIds.length - 1];
  if (!activeBoss && availableBosses.length === 0 && !latestDefeated) return null;

  return (
    <section className="panel-sm absolute right-3 top-16 z-10 max-h-[70vh] w-[min(310px,calc(100vw-24px))] overflow-y-auto" aria-label="章节训练挑战">
      <button
        className="flex min-h-10 w-full items-center justify-between gap-2 text-sm font-bold"
        aria-expanded={!collapsed}
        onClick={() => setCollapsed((value) => !value)}
      >
        <span>{activeBoss ? "⚔️ " + activeBoss.title + " · " + progress.bossHealth + "/" + activeBoss.maxHealth : "⚔️ 章节训练（" + availableBosses.length + "）"}</span>
        <span>{collapsed ? "展开" : "收起"}</span>
      </button>
      {!collapsed && (activeBoss ? (
        <>
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-muted-foreground">⚔️ 正在挑战</p>
              <h2 className="font-display text-lg text-primary">{activeBoss.title}</h2>
              <p className="text-xs text-muted-foreground">{activeBoss.subtitle}</p>
              {battlePhase && <p className="text-xs font-semibold text-secondary-foreground">{battlePhase.title}</p>}
            </div>
            <span className="chip">{activeBoss.tier === "midterm" ? "期中试炼" : activeBoss.tier === "final" ? "期末试炼" : "章节训练"}</span>
          </div>
          <div className="mt-3 flex items-center justify-between text-sm">
            <span>守护者生命值</span><strong>{progress.bossHealth}/{activeBoss.maxHealth}</strong>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-destructive transition-all" style={{ width: `${(progress.bossHealth / activeBoss.maxHealth) * 100}%` }} />
          </div>
          <div className="mt-2 flex items-center justify-between text-sm">
            <strong className="text-primary">⚡ {progress.combo} 连击</strong>
            <span>能量 {progress.energy}/100 · 护盾 {progress.shieldCharges}</span>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">有效知识目标：{progress.completedObjectiveIds.length}/{activeBoss.minimumUniqueObjectives}</p>
          <p className="text-xs text-muted-foreground">学科覆盖：{activeBoss.requiredSubjects.map((subject) => `${subject === "chinese" ? "语文" : subject === "math" ? "数学" : "英语"}${progress.coveredSubjects.includes(subject) ? " ✓" : " ·"}`).join("　")}</p>
          {!coverageReady && <p className="text-xs font-semibold text-secondary-foreground">还需要覆盖更多不同知识目标和学科，才能完成最后一击。</p>}
          <button className="btn-primary mt-3 w-full" onClick={() => openLearning(true)}>继续挑战学习</button>
          <div className="mt-2 grid grid-cols-3 gap-1">
            {skills.map(([id, skill]) => (
              <button
                key={id}
                className="btn-secondary px-1 py-2 text-xs"
                disabled={progress.energy < skill.cost || (progress.bossHealth <= skill.damage && !coverageReady)}
                onClick={() => useSkill(id)}
                title={`${skill.title}：${skill.description}；消耗 ${skill.cost} 能量`}
              >
                {skill.title}<br />{skill.cost} 能量
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">答对学习挑战会造成伤害并积累能量；答错通常中断连击，知识护盾可以抵消一次。</p>
          <p className="mt-2 text-xs font-semibold text-success">累计战斗奖励：⭐ {progress.earnedXp} XP · 🪙 {progress.earnedCoins} 金币</p>
        </>
      ) : (
        <>
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg text-primary">⚔️ 章节训练</h2>
            <span className="text-xs text-muted-foreground">{availableBosses.length} 个挑战可用</span>
          </div>
          {availableBosses.map((boss) => (
            <div key={boss.id} className="mt-2 rounded-xl bg-muted p-3">
              <div className="flex items-center justify-between gap-2">
                <strong>{boss.title}</strong>
                <span className="text-xs text-muted-foreground">{boss.tier === "midterm" ? "期中" : boss.tier === "final" ? "期末" : "章节训练"}</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{boss.subtitle}</p>
              <button className="btn-primary mt-2 w-full" onClick={() => { startBoss(boss.id); openLearning(true); }}>开始挑战</button>
            </div>
          ))}
          {latestDefeated && availableBosses.length === 0 && (
            <p className="mt-2 text-sm text-success">🏆 已击败 {getBoss(latestDefeated)?.title ?? "章节守护者"}！累计获得 ⭐ {progress.earnedXp} XP、🪙 {progress.earnedCoins} 金币。</p>
          )}
        </>
      ))}
    </section>
  );
}

function QuestTracker() {
  const p = useGame((s) => s);
  const [open, setOpen] = useState(true);
  const profile = useProfiles((s) => s.profiles.find((item) => item.id === s.activeProfileId));
  const campaignProgress = profile?.campaignProgress ?? initialCampaignProgress;
  const campaignQuests = getCampaignQuestsForChapter(campaignProgress.activeChapterId);
  const chapterTitle = getCampaignChapterTitle(campaignProgress.activeChapterId);
  const items = [
    ...(campaignProgress.activeChapterId === "ch1"
      ? checklist({ ...p, crossedBridge: campaignProgress.crossedBridge, lighthouseBriefed: campaignProgress.lighthouseBriefed })
      : []),
    ...campaignQuests.map((quest) => ({
      label: `${quest.subject === "chinese" ? "语文" : quest.subject === "math" ? "数学" : "英语"}：${quest.title}`,
      done: campaignProgress.completedQuestIds.includes(quest.id),
    })),
  ];
  const done = items.filter((i) => i.done).length;
  const activeQuest = getCampaignQuest(campaignProgress.activeQuestId);
  const chapterComplete = isChapterComplete(campaignProgress, campaignProgress.activeChapterId);
  const nextChapterQuest = campaignQuests.find((quest) => !campaignProgress.completedQuestIds.includes(quest.id));
  const finalTrialObjective = nextChapterQuest?.id === "ch5-chinese-synthesis" ? "去找星辰档案员，整理全年阅读与表达记录"
    : nextChapterQuest?.id === "ch5-math-synthesis" ? "去找资源调度工程师，制定大陆资源方案"
      : nextChapterQuest?.id === "ch5-english-synthesis" ? "去找远征交流使者，准备英语成果发布"
        : campaignProgress.finalTrialCompleted ? "五年级远征已完成" : "去找星辰守护者，接受最终试炼";
  const heritageObjective = nextChapterQuest?.id === "ch4-poetry-academy" ? "去找诗文讲习师，进入诗人大讲堂"
    : nextChapterQuest?.id === "ch4-math-data" ? campaignProgress.collectedClueIds.includes("heritage-inscription-observation") ? "去找遗迹测绘员，复原遗迹布局" : "阅读文明遗迹碑文，记录方位线索"
      : nextChapterQuest?.id === "ch4-english-culture" ? "去找文明遗迹向导，完成文化导览" : "诗与文明远征已完成";
  const cityObjective = nextChapterQuest?.id === "ch3-chinese-expression" ? "去找城市记录官，领取城市故事委托"
    : nextChapterQuest?.id === "ch3-math-modeling" ? campaignProgress.collectedClueIds.includes("city-blueprint-observation") ? "去找城市工程师，完成公共广场测绘" : "查看城市规划图，记录关键尺寸线索"
      : nextChapterQuest?.id === "ch3-english-cooperation" ? "去找国际交流使者，完成访客导览" : "智慧之城的本次远征已完成";
  const forestObjective = nextChapterQuest?.id === "ch2-chinese-reading" ? "去找森林档案员，领取阅读委托"
    : nextChapterQuest?.id === "ch2-math-patterns" ? campaignProgress.collectedClueIds.includes("forest-pattern-observation") ? "去找自然观察员，整理森林中的数量规律" : "观察森林规律之石，记录图形变化线索"
      : nextChapterQuest?.id === "ch2-english-world" ? "去找森林向导，完成访客记录"
        : "知识森林的本次远征已完成";
  const campaignObjective = activeQuest
    ? `完成学习委托：${activeQuest.title}`
    : chapterComplete
      ? campaignProgress.activeChapterId === "ch1" ? "找灯塔守望者，开启知识森林远征"
        : campaignProgress.activeChapterId === "ch2" ? "找森林向导，开启智慧之城远征"
          : campaignProgress.activeChapterId === "ch3" ? "找国际交流使者，开启诗与文明远征"
            : campaignProgress.activeChapterId === "ch4" ? "找文明遗迹向导，开启星辰最终试炼"
              : "五年级远征已完成"
      : campaignProgress.activeChapterId === "ch2"
        ? forestObjective
        : campaignProgress.activeChapterId === "ch3"
          ? cityObjective
          : campaignProgress.activeChapterId === "ch4"
            ? heritageObjective
            : campaignProgress.activeChapterId === "ch5"
              ? finalTrialObjective
              : campaignProgress.lighthouseBriefed
          ? !campaignProgress.completedQuestIds.includes("ch1-chinese-observation")
            ? !campaignProgress.collectedClueIds.includes("village-observation")
              ? "去村庄广场边的观察记录牌，收集第一条线索"
              : "去图书馆找图书管理员，领取观察者的笔记"
            : !campaignProgress.completedQuestIds.includes("ch1-math-number-tools")
              ? !campaignProgress.collectedClueIds.includes("supply-manifest")
                ? "去村庄西侧的远征物资箱，记录物资清单"
                : "去村长那里，清点远征物资"
              : !campaignProgress.completedQuestIds.includes("ch1-english-first-contact")
                ? !campaignProgress.collectedClueIds.includes("distant-message")
                  ? "去灯塔旁的信号台，接收远方讯息"
                  : "回到知识灯塔，联系远方的新伙伴"
                : "晨光村远征已完成"
          : objectiveText({ ...p, crossedBridge: campaignProgress.crossedBridge, lighthouseBriefed: campaignProgress.lighthouseBriefed });
  const reopen = () => useGame.setState({ mathOpen: true, feedback: null });
  return (
    <div className="panel-sm absolute left-3 top-3 z-10 w-[min(320px,calc(100vw-260px))]">
      <button className="flex w-full items-center justify-between gap-2 text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="font-display text-lg text-primary">📜 {chapterTitle}</span>
        <span className="text-sm font-bold text-muted-foreground">{done}/{items.length}</span>
      </button>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(done / items.length) * 100}%` }} />
      </div>
      <p className="mt-2 text-base font-bold text-foreground" data-testid="objective">➡️ 下一步：{campaignObjective}</p>
      {p.stage === "clue" && <button className="btn-secondary mt-2 w-full" onClick={reopen}>打开数学挑战</button>}
      {open && (
        <ul className="mt-2 space-y-1 border-t pt-2">
          <li className="text-xs font-bold text-muted-foreground">{chapterTitle}远征</li>
          {items.map((i) => (
            <li key={i.label} className={`text-sm ${i.done ? "text-success line-through" : "text-foreground"}`}>
              {i.done ? "✅" : "⬜"} {i.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function InteractControl({ touch }: { touch: boolean }) {
  const nearby = useGame((s) => s.nearby);
  const busy = useGame((s) => !!s.dialog || s.mathOpen || s.learningOpen || s.poetAcademyOpen || s.finalTrialOpen || s.celebrate || s.paused || s.help);
  const interact = useGame((s) => s.interact);
  if (!nearby || busy) return null;
  const isWorldClue = nearby === "observation-board" || nearby === "supply-crates" || nearby === "signal-beacon" || nearby === "forest-pattern-stone" || nearby === "city-blueprint-board" || nearby === "heritage-inscription";
  return (
    <div className="absolute bottom-6 right-6 z-10 flex flex-col items-end gap-2">
      {!touch && <div className="chip text-lg">按 <kbd className="kbd">E</kbd> {isWorldClue ? "查看线索" : `和${NPC_NAME[nearby]}说话`}</div>}
      <button className="interact-btn" onClick={interact}>{isWorldClue ? "🔎 查看线索" : "💬 对话"}<br /><span className="text-sm">{NPC_NAME[nearby]}</span></button>
    </div>
  );
}

function Joystick() {
  const base = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const id = useRef<number | null>(null);
  const R = 52;
  const update = (cx: number, cy: number) => {
    const el = base.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    let dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height / 2);
    const m = Math.hypot(dx, dy);
    if (m > R) { dx = (dx / m) * R; dy = (dy / m) * R; }
    setKnob({ x: dx, y: dy });
    input.joyX = dx / R; input.joyY = -dy / R;
  };
  const end = () => { id.current = null; setKnob({ x: 0, y: 0 }); input.joyX = 0; input.joyY = 0; };
  return (
    <div
      ref={base}
      className="joystick absolute bottom-8 left-8 z-10 touch-none"
      aria-label="移动摇杆"
      onPointerDown={(e) => { e.stopPropagation(); id.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); update(e.clientX, e.clientY); }}
      onPointerMove={(e) => { if (id.current === e.pointerId) update(e.clientX, e.clientY); }}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <div className="joystick-knob" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
    </div>
  );
}

function DialogPanel() {
  const dialog = useGame((s) => s.dialog);
  const stage = useGame((s) => s.stage);
  const profile = useProfiles((s) => s.profiles.find((item) => item.id === s.activeProfileId));
  const campaignProgress = profile?.campaignProgress ?? initialCampaignProgress;
  const next = useGame((s) => s.nextLine);
  const act = useGame((s) => s.dialogAction);
  if (!dialog) return null;
  const script = getDialog(dialog.npc, stage, campaignProgress, campaignProgress.lighthouseBriefed);
  const last = dialog.line >= script.lines.length - 1;
  const line = script.lines[Math.min(dialog.line, script.lines.length - 1)] ?? "";
  return (
    <div className="absolute inset-x-0 bottom-0 z-20 flex justify-center p-4" role="dialog" aria-label={`和${script.name}对话`}>
      <div className="panel w-full max-w-3xl">
        <div className="flex items-center justify-between">
          <span className={`npc-tag ${dialog.npc}`}>{script.name}</span>
          <button className="icon-btn" aria-label="关闭对话" onClick={() => act("close")}>✕</button>
        </div>
        <p className="mt-3 min-h-[3.5rem] text-xl leading-relaxed text-foreground">{line}</p>
        <div className="mt-4 flex flex-wrap justify-end gap-3">
          {last ? (
            script.choices.map((c) => (
              <button key={c.label} className={c.action === "later" || (c.action === "close" && script.choices.length > 1) ? "btn-secondary" : "btn-primary"} onClick={() => act(c.action)}>
                {c.label}
              </button>
            ))
          ) : (
            <button className="btn-primary" onClick={next}>继续 ▶</button>
          )}
        </div>
      </div>
    </div>
  );
}

function MathModal() {
  const open = useGame((s) => s.mathOpen);
  const feedback = useGame((s) => s.feedback);
  const submit = useGame((s) => s.submitAnswer);
  const close = useGame((s) => s.closeMath);
  const [value, setValue] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (open) { setValue(""); setTimeout(() => ref.current?.focus(), 50); } }, [open]);
  if (!open) return null;
  return (
    <div className="modal-backdrop" role="dialog" aria-label="数学挑战">
      <div className="panel w-full max-w-lg">
        <div className="flex items-center justify-between">
          <span className="font-display text-2xl text-primary">🧮 木板数学题</span>
          <button className="icon-btn" aria-label="关闭挑战" onClick={close}>✕</button>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">原型学习活动 · 五年级难度练习</p>
        <div className="mt-4 rounded-2xl bg-muted p-4 text-xl leading-relaxed text-foreground">{MATH_QUESTION}</div>
        <div className="mt-3 flex items-center justify-center gap-2 text-3xl" aria-hidden>
          {Array.from({ length: 4 }, (_, i) => <span key={i}>🪵</span>)}<span className="text-lg text-muted-foreground">…？</span>
        </div>
        <form className="mt-4 flex items-center gap-3" onSubmit={(e) => { e.preventDefault(); submit(value); }}>
          <label htmlFor="answer" className="text-lg font-bold">需要</label>
          <input
            id="answer" ref={ref} inputMode="numeric" autoComplete="off" value={value}
            onChange={(e) => setValue(e.target.value)} aria-label="你的答案"
            className="answer-input"
          />
          <span className="text-lg font-bold">捆</span>
          <button type="submit" className="btn-primary ml-auto">检查答案</button>
        </form>
        {feedback && !feedback.correct && (
          <p className="feedback mt-4" role="status">💡 {feedback.message}</p>
        )}
      </div>
    </div>
  );
}

function Celebrate() {
  const open = useGame((s) => s.celebrate);
  const close = useGame((s) => s.closeCelebrate);
  if (!open) return null;
  return (
    <div className="modal-backdrop" role="dialog" aria-label="任务完成">
      <div className="panel celebrate w-full max-w-md text-center">
        <div className="text-6xl">🎉</div>
        <h2 className="font-display mt-2 text-4xl text-primary">小桥修好啦！</h2>
        <p className="mt-2 text-lg">答对啦！24 ÷ 6 = 4，需要 4 捆木板。你认真读题、动脑思考，真了不起！</p>
        <div className="mt-4 flex justify-center gap-3">
          <span className="chip text-xl">⭐ +{REWARD_XP} XP</span>
          <span className="chip text-xl">🪙 +{REWARD_COINS} 金币</span>
        </div>
        <button className="btn-primary mt-6" onClick={close}>继续冒险</button>
      </div>
    </div>
  );
}

function PauseMenu() {
  const open = useGame((s) => s.paused);
  const setPaused = useGame((s) => s.setPaused);
  const setHelp = useGame((s) => s.setHelp);
  const reset = useGame((s) => s.resetSave);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => { if (!open) setConfirm(false); }, [open]);
  if (!open) return null;
  return (
    <div className="modal-backdrop" role="dialog" aria-label="暂停">
      <div className="panel w-full max-w-sm text-center">
        <h2 className="font-display text-3xl text-primary">休息一下</h2>
        <p className="mt-1 text-sm text-muted-foreground">进度会自动保存在这台设备上</p>
        <div className="mt-5 flex flex-col gap-3">
          <button className="btn-primary" onClick={() => setPaused(false)}>继续游戏</button>
          <button className="btn-secondary" onClick={() => { setPaused(false); setHelp(true); }}>操作说明</button>
          {confirm ? (
            <div className="rounded-2xl bg-muted p-3">
              <p className="text-base">确定要重置这台设备上的游戏吗？所有学习者的剧情任务、经验和金币都会重置；各自的学科练习记录与掌握证据会保留。</p>
              <div className="mt-3 flex justify-center gap-2">
                <button className="btn-danger" onClick={reset}>确定重置</button>
                <button className="btn-secondary" onClick={() => setConfirm(false)}>取消</button>
              </div>
            </div>
          ) : (
            <button className="btn-secondary" onClick={() => setConfirm(true)}>重置存档</button>
          )}
        </div>
      </div>
    </div>
  );
}

function HelpPanel({ touch }: { touch: boolean }) {
  const open = useGame((s) => s.help);
  const setHelp = useGame((s) => s.setHelp);
  if (!open) return null;
  return (
    <div className="modal-backdrop" role="dialog" aria-label="操作说明">
      <div className="panel w-full max-w-md">
        <h2 className="font-display text-3xl text-primary">操作说明</h2>
        <ul className="mt-3 space-y-2 text-lg">
          <li><kbd className="kbd">W A S D</kbd> 或方向键：走路</li>
          <li>按住鼠标拖动：转动视角；滚轮：拉近拉远</li>
          <li><kbd className="kbd">E</kbd>：和身边的村民说话</li>
          <li><kbd className="kbd">Esc</kbd>：关闭窗口 / 暂停</li>
          {touch && <li>触屏：左下摇杆走路，滑动屏幕转视角，点「对话」按钮聊天</li>}
        </ul>
        <p className="mt-3 text-sm text-muted-foreground">头顶有 <b className="text-primary">！</b> 的村民有事找你哦。</p>
        <button className="btn-primary mt-5 w-full" onClick={() => setHelp(false)}>知道啦</button>
      </div>
    </div>
  );
}