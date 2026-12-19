import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { useGame } from "../store";
import { input } from "../input";
import { PoetAcademy } from "./PoetAcademy";
const LearningStudio = lazy(() => import("./LearningStudio").then((module) => ({ default: module.LearningStudio })));
import { MATH_QUESTION, REWARD_COINS, REWARD_XP, getDialog, objectiveText } from "../sim/quest";
import { getCampaignChapterTitle, getCampaignQuest, getCampaignQuestsForChapter, getNextCampaignChapterId, getNextCampaignQuest, initialCampaignProgress, isChapterComplete } from "../content/campaigns/runtime";
import { useProfiles } from "../learning/profiles";
import { applyAudioSettings, playGameSfx, setAudioScene, unlockGameAudio } from "../audio/engine";
import { useAudioSettings } from "../audio/settings";
import { getWorldActivityForQuest, WORLD_ACTIVITY_QUESTS, WORLD_STATION_LABELS } from "../content/campaigns/world-activities";
import { WorldActivityPanel } from "./WorldActivityPanel";
import { BATTLE_SKILLS, getAvailableBosses, getBoss, getBossPhase, type BattleSkillId } from "../battle/system";
import { getQuestWaypoint, isWithinChapterBossArenaReach } from "../sim/navigation";

const BOSS_ARENA_GUIDANCE: Record<string, string> = {
  ch1: "先走到旧桥旁的风暴祭坛，再开始挑战。",
  ch2: "先走到森林信标附近的守护者场地，再开始挑战。",
  ch3: "先沿着广场道路走到齿轮巨像的场地，再开始挑战。",
  ch4: "先沿着遗迹石径走到观测台核心的回响场地，再开始挑战。",
  ch5: "先走到中继站试炼之门前的守护者场地，再开始挑战。",
  ch6: "先走到档案谷尽头的守门人场地，再开始挑战。",
  ch7: "先走到地下工坊核心场地，再开始挑战。",
  ch8: "先走到星辰中枢场地，再开始挑战。",
};

class LearningStudioLoadBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    if (this.state.failed) {
      return (
        <div className="fixed inset-0 z-50 grid place-items-center bg-background/90 p-4" role="alert">
          <div className="panel max-w-sm text-center">
            <p className="font-bold">学习内容暂时无法加载</p>
            <p className="mt-2 text-sm text-muted-foreground">你的学习进度仍保存在本地。请刷新页面后重试。</p>
            <button className="btn-primary mt-4" onClick={() => window.location.reload()}>刷新页面</button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const NPC_NAME = { chief: "村长", librarian: "图书管理员", keeper: "驿站联络员", carpenter: "木匠", scribe: "村庄记录员", merchant: "集市商贩", "forest-archivist": "森林档案员", "forest-naturalist": "自然观察员", "forest-scout": "森林向导", "forest-pattern-stone": "森林规律之石", "city-scribe": "城市记录官", "city-engineer": "城市工程师", "city-ambassador": "国际交流使者", "city-blueprint-board": "城市规划图", "heritage-poet": "诗文讲习师", "heritage-surveyor": "遗迹测绘员", "heritage-guide": "文明遗迹向导", "heritage-inscription": "文明遗迹碑文", "bridge-workbench": "修桥工坊", "records-station": "档案台", "caravan-post": "商队信箱", "market-stall": "集市摊位", "festival-board": "庆典公告板", "trial-archivist": "星辰档案员", "trial-engineer": "资源调度工程师", "trial-envoy": "远征交流使者", "star-guardian": "星辰守护者" } as const;

export function Hud() {
  const started = useGame((s) => s.started);
  const activeBossId = useProfiles((state) => state.profiles.find((item) => item.id === state.activeProfileId)?.battleProgress.activeBossId ?? null);
  const [touch, setTouch] = useState(false);
  const learningOpen = useGame((state) => state.learningOpen);
  const setLearningOpen = useGame((state) => state.setLearningOpen);
  const [learningStudioLoaded, setLearningStudioLoaded] = useState(false);
  useEffect(() => {
    setAudioScene(activeBossId ? "boss" : "world");
  }, [activeBossId]);
  useEffect(() => {
    setTouch(window.matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 0);
  }, []);
  useEffect(() => {
    if (learningOpen) setLearningStudioLoaded(true);
  }, [learningOpen]);
  if (!started) return <StartScreen />;
  return (
    <>
      <TopBar />
      <PoetAcademy />
      <button className="poet-entry learning-entry" onClick={() => setLearningOpen(true)}>📚 学习手册</button>
      {learningStudioLoaded && (
        <LearningStudioLoadBoundary>
          <Suspense fallback={<div className="fixed inset-0 z-50 grid place-items-center bg-background/80" role="status"><div className="panel">正在加载学习内容……</div></div>}>
            <LearningStudio />
          </Suspense>
        </LearningStudioLoadBoundary>
      )}
      <QuestTracker />
      <BattlePanel />
      <InteractControl touch={touch} />
      {touch && <Joystick />}
      <WorldActivityPanel />
      <DialogPanel />
      <MathModal />
      <Celebrate />
      <PauseMenu />
      <HelpPanel touch={touch} />
    </>
  );
}

function LearnerProfilesPanel() {
  const profiles = useProfiles((state) => state.profiles);
  const activeProfileId = useProfiles((state) => state.activeProfileId);
  const selectProfile = useProfiles((state) => state.selectProfile);
  const addProfile = useProfiles((state) => state.addProfile);
  const [newLearnerName, setNewLearnerName] = useState("");
  const duplicateLearnerName = profiles.some((item) => item.name.toLocaleLowerCase() === newLearnerName.trim().toLocaleLowerCase());

  return (
    <div className="rounded-2xl bg-muted/70 p-3 text-left">
      <label className="block text-sm font-bold" htmlFor="active-learner">当前学习者</label>
      <select
        id="active-learner"
        className="learning-answer mt-2 w-full"
        value={activeProfileId}
        onChange={(event) => selectProfile(event.target.value)}
      >
        {profiles.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name} · {getCampaignChapterTitle(item.campaignProgress.activeChapterId)}
          </option>
        ))}
      </select>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          className="learning-answer min-w-0 flex-1"
          value={newLearnerName}
          maxLength={20}
          onChange={(event) => setNewLearnerName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && newLearnerName.trim() && !duplicateLearnerName) {
              addProfile(newLearnerName);
              setNewLearnerName("");
            }
          }}
          placeholder="输入新学习者昵称"
          aria-label="新学习者昵称"
        />
        <button
          className="btn-secondary whitespace-nowrap"
          disabled={!newLearnerName.trim() || duplicateLearnerName}
          onClick={() => {
            addProfile(newLearnerName);
            setNewLearnerName("");
          }}
        >
          添加学习者
        </button>
      </div>
      {duplicateLearnerName && newLearnerName.trim() && (
        <p className="mt-1 text-xs text-destructive">这个昵称已经存在，请换一个名字。</p>
      )}
      <p className="mt-2 text-xs text-muted-foreground">每位学习者的主线进度、练习记录和挑战记录分别保存。</p>
    </div>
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
  const secondSemester = activeChapterId === "ch6" || activeChapterId === "ch7" || activeChapterId === "ch8";
  return (
    <div className="absolute inset-0 z-30 grid place-items-center start-bg p-6">
      <div className="panel max-w-xl text-center">
        <p className="text-sm font-bold tracking-widest text-secondary-foreground">LEARNING WORLD · 原型学习活动</p>
        <h1 className="font-display mt-2 text-5xl text-primary sm:text-6xl">奇幻知识大陆</h1>
        <p className="mt-4 text-lg leading-relaxed text-foreground">
          {finalTrial ? "欢迎来到信号中继站！完成本章校准委托，解锁更远的档案谷与星辰航线。" : secondSemester ? (activeChapterId === "ch6" ? "欢迎来到记忆之门！寻找失落的童年录音，修复古典名著档案，并破解石阵与数字门锁。" : activeChapterId === "ch7" ? "欢迎来到地下工坊！追踪汉字的来路，修复储水系统，并用分数账册公平分配资源。" : "欢迎来到星辰远征终章！整合家国阅读、人物表达、策略推理与数学模型，完成网络最终校准。") : heritage ? "欢迎来到诗与文明的遗迹！走进诗人大讲堂，探索古诗、建筑和四时景物。" : city ? "欢迎来到智慧之城！和城市记录官、工程师及国际交流使者一起完成新的远征委托吧。" : forest ? "欢迎回到知识森林！寻找森林档案员、自然观察员和森林向导，完成新的探索委托吧。" : "晨光村的小桥被暴风雨冲坏啦！和村民聊聊天，动动脑筋解开谜题，帮大家把桥修好吧。"}
        </p>
        <div className="mt-4"><LearnerProfilesPanel /></div>
        <ul className="mt-4 space-y-1 text-base text-muted-foreground">
          <li>电脑：WASD / 方向键走路，按住鼠标拖动转视角，E 键对话</li>
          <li>平板：左下角摇杆走路，滑动屏幕转视角，点「对话」按钮</li>
        </ul>
        <button className="btn-primary mt-6 text-2xl" onClick={() => { void unlockGameAudio().then(() => playGameSfx("click")); start(); }}>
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
  const bossBattleActive = useProfiles((state) => !!state.profiles.find((item) => item.id === state.activeProfileId)?.battleProgress.activeBossId);
  const worldActivityOpen = useGame((state) => !!state.worldActivityId);
  const pauseBlocked = bossBattleActive || worldActivityOpen;
  const musicEnabled = useAudioSettings((state) => state.musicEnabled);
  const sfxEnabled = useAudioSettings((state) => state.sfxEnabled);
  const setMusicEnabled = useAudioSettings((state) => state.setMusicEnabled);
  const setSfxEnabled = useAudioSettings((state) => state.setSfxEnabled);
  const toggleMusic = () => { playGameSfx("click"); setMusicEnabled(!musicEnabled); void unlockGameAudio(); applyAudioSettings(); };
  const toggleSfx = () => { playGameSfx("click"); setSfxEnabled(!sfxEnabled); void unlockGameAudio(); applyAudioSettings(); };
  return (
    <div className="absolute right-3 top-3 z-10 flex max-w-[calc(100vw-1.5rem)] flex-wrap items-center justify-end gap-2">
      <div className="chip" aria-label="经验值">⭐ <span data-testid="xp">{xp}</span> XP</div>
      <div className="chip" aria-label="金币">🪙 <span data-testid="coins">{coins}</span></div>
      <button className="icon-btn" aria-label={musicEnabled ? "关闭背景音乐" : "开启背景音乐"} title={musicEnabled ? "背景音乐：开" : "背景音乐：关"} aria-pressed={musicEnabled} onClick={toggleMusic}>♪</button>
      <button className="icon-btn" aria-label={sfxEnabled ? "关闭音效" : "开启音效"} title={sfxEnabled ? "音效：开" : "音效：关"} aria-pressed={sfxEnabled} onClick={toggleSfx}>♫</button>
      <button className="icon-btn" aria-label="操作说明" onClick={() => setHelp(true)}>?</button>
      <button className="icon-btn" aria-label={pauseBlocked ? (bossBattleActive ? "Boss 战斗中不能暂停" : "现场互动中不能暂停") : "暂停与设置"} title={pauseBlocked ? (bossBattleActive ? "Boss 战斗中不能暂停" : "现场互动中不能暂停") : "暂停与设置"} disabled={pauseBlocked} onClick={() => setPaused(true)}>Ⅱ</button>
    </div>
  );
}

function BattlePanel() {
  const [collapsed, setCollapsed] = useState(true);
  const profile = useProfiles((state) => state.profiles.find((item) => item.id === state.activeProfileId));
  const startBoss = useGame((state) => state.startCampaignBoss);
  const abandonBoss = useProfiles((state) => state.abandonBoss);
  const useSkill = useProfiles((state) => state.useBattleSkill);
  const openLearning = useGame((state) => state.setLearningOpen);
  const playerPosition = useGame((state) => state.pos);
  const progress = profile?.battleProgress;
  const activeBoss = progress ? getBoss(progress.activeBossId) : undefined;
  const lastBoss = progress ? getBoss(progress.lastBossId) : undefined;
  const chapterComplete = !!profile && isChapterComplete(profile.campaignProgress, profile.campaignProgress.activeChapterId);
  const availableBosses = profile && progress
    ? getAvailableBosses(progress, profile.campaignProgress.completedQuestIds).filter((boss) => boss.chapterId === profile.campaignProgress.activeChapterId)
    : [];
  const activeChapterId = profile?.campaignProgress.activeChapterId ?? "ch1";
  const atBossArena = !!profile && isWithinChapterBossArenaReach(playerPosition, activeChapterId);
  useEffect(() => {
    if (progress?.activeBossId || availableBosses.length > 0) setCollapsed(false);
  }, [progress?.activeBossId, availableBosses.length]);
  if (!profile || !progress) return null;
  if (!activeBoss && (profile.campaignProgress.activeQuestId || chapterComplete)) return null;
  const skills = Object.entries(BATTLE_SKILLS) as [BattleSkillId, typeof BATTLE_SKILLS[BattleSkillId]][];
  const battlePhase = getBossPhase(progress);
  const coverageReady = !!activeBoss
    && progress.completedObjectiveIds.length >= activeBoss.minimumUniqueObjectives
    && activeBoss.requiredSubjects.every((subject) => progress.coveredSubjects.includes(subject));
  const latestDefeated = [...progress.defeatedBossIds].reverse().find((id) => getBoss(id)?.chapterId === profile.campaignProgress.activeChapterId);
  if (!activeBoss && availableBosses.length === 0 && !latestDefeated) return null;

  return (
    <section className="panel-sm absolute right-3 top-16 z-10 max-h-[70vh] w-[min(310px,calc(100vw-24px))] overflow-y-auto" aria-label="章节训练挑战">
      <button
        className="flex min-h-10 w-full items-center justify-between gap-2 text-sm font-bold"
        aria-expanded={!collapsed}
        onClick={() => setCollapsed((value) => !value)}
      >
        <span>{activeBoss ? "⚔️ " + activeBoss.title + " · " + progress.bossHealth + "/" + activeBoss.maxHealth : "⚔️ 本章最后一节课 · Boss（" + availableBosses.length + "）"}</span>
        <span>{collapsed ? "展开" : "收起"}</span>
      </button>
      {!collapsed && (activeBoss ? (
        <>
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-muted-foreground">⚔️ 正在挑战</p>
              <h2 className="font-display text-lg text-primary">{activeBoss.title}</h2>
              <p className="text-xs text-muted-foreground">{activeBoss.subtitle} · {activeBoss.requiredPhase === "transfer" ? "独立迁移挑战" : "情境应用挑战"}</p>
              {activeBoss.scenarioTitle && <p className="mt-2 text-xs font-semibold text-foreground">{activeBoss.scenarioTitle}</p>}
              {activeBoss.scenarioDescription && <p className="mt-1 max-w-[250px] text-xs leading-relaxed text-muted-foreground">{activeBoss.scenarioDescription}</p>}
              {activeBoss.requiredPhase === "transfer" && <p className="mt-1 text-xs text-secondary-foreground">进阶挑战：所有题目都要求把已学知识迁移到新情境中。</p>}
              {battlePhase && <p className="text-xs font-semibold text-secondary-foreground">{battlePhase.title}</p>}
            </div>
            <span className="chip">{activeBoss.tier === "final" ? "全年综合 Boss" : "章节 Boss"}</span>
          </div>
          <div className="mt-3 flex items-center justify-between text-sm">
            <span>守护者生命值</span><strong>{progress.bossHealth}/{activeBoss.maxHealth}</strong>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-destructive transition-all" style={{ width: `${(progress.bossHealth / activeBoss.maxHealth) * 100}%` }} />
          </div>
          <div className="mt-3 flex items-center justify-between text-sm">
            <span>玩家生命值</span><strong>{progress.playerHealth}/{100}</strong>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-success transition-all" style={{ width: `${progress.playerHealth}%` }} />
          </div>
          <div className="mt-2 flex items-center justify-between text-sm">
            <strong className="text-primary">⚡ {progress.combo} 连击</strong>
            <span>能量 {progress.energy}/100 · 护盾 {progress.shieldCharges}</span>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">已完成评估目标：{progress.completedObjectiveIds.length}/{activeBoss.minimumUniqueObjectives}</p>
          <p className="text-xs text-muted-foreground">学科覆盖：{activeBoss.requiredSubjects.map((subject) => `${subject === "chinese" ? "语文" : subject === "math" ? "数学" : "英语"}${progress.coveredSubjects.includes(subject) ? " ✓" : " ·"}`).join("　")}</p>
          {!coverageReady && <p className="text-xs font-semibold text-secondary-foreground">还需要覆盖更多不同知识目标和学科，才能完成最后一击。</p>}
          <button className="btn-primary mt-3 w-full" onClick={() => openLearning(true)}>继续挑战学习</button>
          <button className="btn-secondary mt-2 w-full" onClick={() => { if (profile) abandonBoss(profile.id); setCollapsed(false); }}>退出挑战，重新选择难度</button>
          <div className="mt-2 grid grid-cols-3 gap-1">
            {skills.map(([id, skill]) => (
              <button
                key={id}
                className="btn-secondary px-1 py-2 text-xs"
                disabled={progress.energy < skill.cost || (progress.bossHealth <= skill.damage && !coverageReady)}
                onClick={() => { if (profile) useSkill(id, profile.id); }}
                title={`${skill.title}：${skill.description}；消耗 ${skill.cost} 能量`}
              >
                {skill.title}<br />{skill.cost} 能量
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">答对会攻击守护者并积累能量；答错或超时会遭到反击并损失生命，知识护盾可以抵消一次。</p>
          <p className="mt-2 text-xs font-semibold text-success">累计战斗奖励：⭐ {progress.earnedXp} XP · 🪙 {progress.earnedCoins} 金币</p>
        </>
      ) : (
        <>
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg text-primary">⚔️ 本章最后一节课：Boss</h2>
            <span className="text-xs text-muted-foreground">自由选择难度</span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">基础或进阶任选其一；击败后即可开启下一章。</p>
          {lastBoss && progress.lastOutcome && (
            <p className={progress.lastOutcome === "defeat" ? "mt-2 rounded-lg bg-destructive/10 p-2 text-xs text-destructive" : "mt-2 rounded-lg bg-muted p-2 text-xs"}>
              {progress.lastOutcome === "defeat" ? `上次挑战：${lastBoss.title} 击败了你。学习记录已保留，可以重新挑战。`
                : progress.lastOutcome === "retreat" ? `上次挑战：你主动退出了 ${lastBoss.title}，没有获得胜利奖励。`
                  : `上次挑战：你已击败 ${lastBoss.title}。`}
            </p>
          )}
          {availableBosses[0]?.scenarioTitle && <p className="mt-3 text-sm font-semibold text-foreground">{availableBosses[0].scenarioTitle}</p>}
          {availableBosses[0]?.scenarioDescription && <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{availableBosses[0].scenarioDescription}</p>}
          {availableBosses.map((boss) => (
            <div key={boss.id} className="mt-2 rounded-xl bg-muted p-3">
              <div className="flex items-center justify-between gap-2">
                <strong>{boss.title}</strong>
                <span className="text-xs font-bold text-primary">{boss.difficulty === "advanced" ? "进阶难度" : boss.difficulty === "basic" ? "基础难度" : "遭遇战"}</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{boss.subtitle} · {boss.requiredPhase === "transfer" ? "独立迁移挑战" : "情境应用挑战"}</p>
              <button className="btn-primary mt-2 w-full" disabled={!atBossArena} onClick={() => { if (profile) startBoss(boss.id); openLearning(true); }}>开始挑战</button>
              {!atBossArena && <p className="mt-2 text-xs text-muted-foreground">{BOSS_ARENA_GUIDANCE[activeChapterId] ?? "先走到本章守护者所在场地，再开始挑战。"}</p>}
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
  const nextChapterId = getNextCampaignChapterId(campaignProgress.activeChapterId);
  const completedCount = campaignQuests.filter((quest) => campaignProgress.completedQuestIds.includes(quest.id)).length;
  const activeQuest = getCampaignQuest(campaignProgress.activeQuestId);
  const nextQuest = getNextCampaignQuest(campaignProgress);
  const chapterComplete = isChapterComplete(campaignProgress, campaignProgress.activeChapterId);
  const activeQuestStation = getWorldActivityForQuest(activeQuest?.id);
  const waypoint = getQuestWaypoint({
    ...p,
    crossedBridge: campaignProgress.crossedBridge,
  }, campaignProgress);
  const campaignObjective = activeQuest
    ? (activeQuestStation
      ? `前往${WORLD_STATION_LABELS[activeQuestStation]}完成现场互动：${activeQuest.title}`
      : `完成本节主线课程：${activeQuest.title}`)
    : (waypoint?.label ?? (chapterComplete
      ? campaignProgress.activeChapterId === "ch8" ? "五年级远征已完成" : `本章已通关，准备进入${getCampaignChapterTitle(nextChapterId ?? "ch8")}`
      : "本章主线课程已完成。选择基础或进阶 Boss，击败它进入下一章"));
  const reopen = () => useGame.setState({ mathOpen: true, feedback: null });
  const enterNextChapter = () => useGame.getState().advanceToNextChapter();
  return (
    <div className="panel-sm absolute left-3 top-3 z-10 w-[min(320px,calc(100vw-260px))]">
      <button className="flex w-full items-center justify-between gap-2 text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="font-display text-lg text-primary">📜 {chapterTitle}</span>
        <span className="text-sm font-bold text-muted-foreground">{completedCount}/{campaignQuests.length}</span>
      </button>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${campaignQuests.length ? (completedCount / campaignQuests.length) * 100 : 0}%` }} />
      </div>
      <p className="mt-2 text-base font-bold text-foreground" data-testid="objective">➡️ 下一步：{campaignObjective}</p>
      {chapterComplete && nextChapterId && (
        <button className="btn-primary mt-3 w-full" onClick={enterNextChapter}>
          进入下一章：{getCampaignChapterTitle(nextChapterId)} →
        </button>
      )}
      {chapterComplete && !nextChapterId && (
        <section className="mt-3 rounded-xl border border-primary/30 bg-primary/5 p-3" aria-label="全年远征结局">
          <p className="text-sm font-bold text-primary">✦ 星辰网络，重新点亮</p>
          <p className="mt-2 text-sm leading-relaxed text-foreground">
            最后一枚晶石归位，星辰中枢重新亮起。晨光村、知识森林、智慧之城与文明遗迹的信号重新连成一线。你把阅读、表达、计算、空间想象和推理带进同一场远征，帮助伙伴们重新建立联系。
          </p>
          <p className="mt-2 text-xs font-semibold text-muted-foreground">全年主线已通关：58 项委托 · 150 个课程目标纳入远征路线</p>
          <p className="mt-2 text-xs text-muted-foreground">主线通关不代表每个知识点都已掌握。你仍可以继续使用练习和知识卡，巩固需要复习的内容。</p>
        </section>
      )}
      {p.stage === "clue" && <button className="btn-secondary mt-2 w-full" onClick={reopen}>打开数学挑战</button>}
      {open && (
        <div className="mt-2 space-y-1 border-t pt-2">
          <p className="text-xs font-bold text-muted-foreground">本章主线进度：{completedCount}/{campaignQuests.length} 节课</p>
          {activeQuest ? (
            <>
              <p className="text-sm font-semibold">{activeQuest.title}</p>
              <p className="text-xs text-muted-foreground">{activeQuest.storyBeat ?? activeQuest.learningGoals.join("；")}</p>
            </>
          ) : nextQuest ? (
            <p className="text-sm text-muted-foreground">下一节课：{nextQuest.title}。完成当前目标后，故事会继续推进。</p>
          ) : chapterComplete ? (
            <p className="text-sm text-success">本章 Boss 已击败，章节通关。</p>
          ) : (
            <p className="text-sm text-muted-foreground">所有主线课程已完成。现在可以自由选择基础或进阶 Boss。</p>
          )}
        </div>
      )}
    </div>
  );
}

function InteractControl({ touch }: { touch: boolean }) {
  const nearby = useGame((s) => s.nearby);
  const busy = useGame((s) => !!s.dialog || s.mathOpen || s.learningOpen || s.poetAcademyOpen || !!s.worldActivityId || s.celebrate || s.paused || s.help);
  const interact = useGame((s) => s.interact);
  if (!nearby || busy) return null;
  const isWorldClue = nearby === "forest-pattern-stone" || nearby === "city-blueprint-board" || nearby === "heritage-inscription";
  const isWorldActivity = nearby in WORLD_ACTIVITY_QUESTS;
  return (
    <div className="absolute bottom-6 right-6 z-10 flex flex-col items-end gap-2">
      {!touch && <div className="chip text-lg">按 <kbd className="kbd">E</kbd> {isWorldActivity ? "开始现场互动" : isWorldClue ? "查看线索" : `和${NPC_NAME[nearby]}说话`}</div>}
      <button className="interact-btn" onClick={interact}>{isWorldActivity ? "🧩 开始互动" : isWorldClue ? "🔎 查看线索" : "💬 对话"}<br /><span className="text-sm">{NPC_NAME[nearby]}</span></button>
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
  const script = getDialog(dialog.npc, stage, campaignProgress);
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
  const musicVolume = useAudioSettings((state) => state.musicVolume);
  const sfxVolume = useAudioSettings((state) => state.sfxVolume);
  const setMusicVolume = useAudioSettings((state) => state.setMusicVolume);
  const setSfxVolume = useAudioSettings((state) => state.setSfxVolume);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => { if (!open) setConfirm(false); }, [open]);
  if (!open) return null;
  return (
    <div className="modal-backdrop" role="dialog" aria-label="暂停">
      <div className="panel w-full max-w-sm text-center">
        <h2 className="font-display text-3xl text-primary">休息一下</h2>
        <p className="mt-1 text-sm text-muted-foreground">进度会自动保存在这台设备上</p>
        <div className="mt-5 flex flex-col gap-3">
          <LearnerProfilesPanel />
          <section className="rounded-xl bg-muted/70 p-3 text-left">
            <h3 className="font-bold">声音设置</h3>
            <label className="mt-2 block text-sm" htmlFor="music-volume">背景音乐音量 · {Math.round(musicVolume * 100)}%</label>
            <input id="music-volume" className="mt-1 w-full" type="range" min="0" max="1" step="0.05" value={musicVolume}
              onChange={(event) => { setMusicVolume(Number(event.target.value)); applyAudioSettings(); }} />
            <label className="mt-3 block text-sm" htmlFor="sfx-volume">游戏音效音量 · {Math.round(sfxVolume * 100)}%</label>
            <input id="sfx-volume" className="mt-1 w-full" type="range" min="0" max="1" step="0.05" value={sfxVolume}
              onChange={(event) => { setSfxVolume(Number(event.target.value)); applyAudioSettings(); }} />
          </section>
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
          <li><kbd className="kbd">Esc</kbd>：关闭当前窗口；Boss 战斗期间不可暂停，请使用退出按钮</li>
          {touch && <li>触屏：左下摇杆走路，滑动屏幕转视角，点「对话」按钮聊天</li>}
        </ul>
        <p className="mt-3 text-sm text-muted-foreground">头顶有 <b className="text-primary">！</b> 的村民有事找你哦。</p>
        <button className="btn-primary mt-5 w-full" onClick={() => setHelp(false)}>知道啦</button>
      </div>
    </div>
  );
}