# Learning World Boss System

## Product intent

Boss 是每章主线的综合评估节点，不是独立刷怪玩法，也不是额外的课程入口。

- 主线委托负责首次教学、情境应用和明确声明的迁移活动。
- 学习手册负责知识查阅、巩固和延迟复习。
- 章节 Boss 检验本章已学目标能否在新情境中应用。
- 第八章全年最终 Boss 检验跨章节目标的应用/迁移能力。
- Boss 胜利只解锁剧情，不直接认证长期掌握。
- 开放表达题通过自检 rubric 后可以计入本场剧情挑战覆盖，但它不是机器评分，也不增加 verifiedPhases 或客观 correctAttempts；界面必须明确标注“自评提交/非自动评分”，不得显示成系统已判定全文正确。

## Chapter progression

| Chapter | Basic Boss | Advanced Boss | Mainline unlock | Assessment scope |
|---|---|---|---:|---:|
| ch1 晨光村 | 暴雨守卫 | 暴雨守卫·风暴形态 | 10项委托 | 12个目标，基础/进阶均最低8/12 |
| ch2 知识森林 | 迷雾树灵 | 迷雾树灵·远古形态 | 9项委托 | 22个目标，基础/进阶均最低11/22 |
| ch3 智慧之城 | 齿轮巨像 | 齿轮巨像·核心形态 | 7项委托 | 14个目标，基础/进阶均最低7/14 |
| ch4 诗与文明 | 回响守护者 | 回响守护者·共鸣形态 | 11项委托 | 22个目标，基础/进阶均最低11/22 |
| ch5 信号试炼 | 中继站守卫 | 中继站守卫·核心形态 | 5项委托 | 7个目标，基础/进阶均最低5/7 |
| ch6 记忆之门 | 档案守门人 | 档案守门人·记忆试炼 | 4项委托 | 17个目标，基础/进阶均最低12/17 |
| ch7 地下工坊 | 工坊核心 | 工坊核心·精密试炼 | 3项委托 | 21个目标，基础/进阶均最低15/21 |
| ch8 全年终章 | 星辰知识守护者 | 星辰知识守护者·终极形态 | 全年58项委托 | 全年150个目标，基础/进阶均最低75/150 |

第一至第七章各有基础/进阶两种章节Boss。第八章只有全年最终Boss，不再额外设置同章章节Boss。每种难度均可自由选择，击败任意一个版本即可推进剧情；进阶版不是基础版的强制前置。

**最终Boss的两个难度必须具有完全相同的全年解锁门槛和评估范围**：均要求完成 ch1-ch8 全部58项委托，均通过 `assessmentChapterIds` 覆盖 ch1-ch8，从而评估全部150个课程目标。进阶版不能只要求第五章任务，也不能只评估上册目标。

## Assessment scope and content

- Boss题库位于 `src/game/learning/grade-5-boss.json`，与普通练习 `grade-5-starter.json` 和知识卡片分离。
- 当前题库包含760条Boss专用评估题：ch1 48、ch2 88、ch3 56、ch4 88、ch5 28、ch6 68、ch7 84、全年最终题池300。自动化完整性检查不等于逐题教学质量审核；答案、解释、情境和迁移效度仍需人工复核。
- ch1-ch3为每个目标、每种难度配置多个不同情境的专用变体；ch4-ch7和全年最终题池目前至少有一条专用题覆盖每个目标/难度组合。
- 全年最终Boss运行时会额外纳入前七章中同一目标、同一阶段、同一难度的已审核Boss题，保留原始题目ID和templateId，让全年挑战能从更大的Boss专用题池中选择，而不是把普通主线题复制成“新题”。
- Boss专用题与普通主线练习使用不同的题目ID和情境；更换故事名词但保留同一题面，不算真正的新评估。
- 不同章节的学科覆盖要求按 Boss 配置决定。ch1-ch5要求语文、数学、英语；ch6和ch7的目标范围是语文与数学，不应强制要求没有对应目标的英语题。
- `getBossObjectiveIds` 根据 Boss 的 `assessmentChapterIds` 和 Campaign 的课程来源 ID 推导评估范围，不在战斗代码里复制知识点列表。
- `minimumUniqueObjectives` 是通关所需的不同目标数量门槛，不等于题库总目标数。基础/进阶两种难度分别要求不同覆盖量，但都必须满足配置的学科覆盖。
- Boss题目顺序按学习者ID与该Boss自己的挑战次数生成稳定随机序列，并按学科分组交错；同一学习者挑战不同Boss时，重试计数互不污染，重开同一Boss则轮换题目变式。

## 2026-12-18 reliability and assessment audit

### Settlement and learner isolation

- Answer hits and damaging skills now share one authoritative victory-settlement function for XP, coins, outcome, and defeated-Boss idempotency.
- Every battle command, including `startBoss`, accepts the intended learner's explicit profile ID; delayed timers, answer callbacks, skills, and HUD controls never resolve ownership from whichever learner happens to be selected at callback time.
- Victory settlement is idempotent even if a stale/corrupt encounter state replays a defeated Boss: XP, coins, defeated-Boss history, and chapter unlock cannot be granted twice.
- The profile store applies battle and chapter progression through one shared settlement helper, so both victory paths commit the same learner-scoped state transition.
- Regression tests cover answer-vs-skill reward parity, duplicate reward prevention, profile switching during an encounter, and restoration of two learners' independent active encounters.
- Accounting boundary: Boss `earnedXp`/`earnedCoins` are cumulative counters inside each learner's `BattleProgress`. The top-bar XP/coins remain in the device-level `useGame` save and are not changed by Boss rewards. Merging those balances would require moving the game wallet into learner profiles; this audit deliberately does not silently change that ownership model.

### Difficulty validity

- Basic and advanced assessments now require the same number of distinct objectives for each Boss pair. Advanced no longer claims stronger measurement merely by sampling more objectives.
- Per-question time allowance is identical across tiers. A shorter timer would measure speed and pressure tolerance, not transfer.
- The remaining distinction must come from the task itself: basic asks learners to apply a taught method in a practical situation; advanced must require learners to identify which knowledge applies in a genuinely new context, choose a strategy, work through constraints or multiple steps, and verify or explain the result.
- A basic-tier application audit also found 14 objective/pool pairs across Chapters 6–7 and the full-year final whose prompts were closer to rule recall or isolated conversion than practical application. Their 21 basic variants now use familiar, concrete tasks (inventory, equipment checks, packing, capacity records, route shares), with `applicationEvidence` metadata and regression coverage.
- A content audit of the current 760-question pack initially flagged 36 of 195 paired objective/pool groups whose basic and advanced prompts retain the same question skeleton after numeric substitutions and boilerplate are removed. Examples include factor counting, divisibility tests, prime checks, cuboid surface area, volume, cube counts, volume conversion, displacement, common multiples, fraction comparison, and decimal-to-fraction conversion. This is a conservative structural flag, not a complete pedagogical quality score. All 36 flagged objective/pool pairs (52 advanced variants) have now been rewritten with a concrete decision context, a strategy-and-result selection, and an explicit transfer-evidence rationale. These edits remove the identical prompt skeletons, but they do not by themselves prove transfer mastery: classroom observation and response-process review are still required.
- Therefore, the current transfer phase tag is not sufficient evidence that an item measures transfer. These flagged pairs require content redesign and human review before the advanced Boss can be described as a validated transfer assessment.

### Content acceptance rubric

1. Basic / application: a learner must interpret a familiar practical situation, select relevant information, and apply a taught concept; raw recall or an isolated arithmetic drill is insufficient. The 21 rewritten basic variants carry `applicationEvidence` metadata for authoring and review.
2. Advanced / transfer: the surface context must be meaningfully unfamiliar, and the learner must decide which concept or strategy applies. Prefer at least one of: competing strategies, a changed constraint, linked steps, incomplete/noisy information, or a result that must be checked against a real-world condition.
3. Changing only values, units, names, or story decoration does not create a transfer item.
4. The advanced item must assess the same target knowledge as its basic counterpart; it may change the reasoning demand, not silently introduce untaught prerequisite content.
5. Every open-response transfer item must show its self-assessment rubric and must not be represented as automatically machine-scored.
6. The 36 rewritten variants carry `transferEvidence` metadata describing the reasoning move being assessed. This is an authoring/review aid, not a substitute for observing the learner's reasoning; answer-only auto-scoring cannot prove the full transfer process.
## Audio feedback and retry rotation

- `src/game/audio/engine.ts` uses Web Audio synthesis to generate original exploration/Boss background loops and short sound effects locally; it does not request remote audio files.
- Music and SFX have independent enable switches and volume controls. Preferences persist separately from learner learning records and are clamped during hydration so malformed local settings cannot produce invalid volume values.
- The scene follows the active learner's Boss state: world exploration music plays outside battle and the Boss loop takes over during an encounter. Audio initialization is triggered by the user's start interaction so autoplay restrictions do not block the game.
- Question selection excludes previously seen exercise IDs and recently seen template families whenever alternatives exist. Template-family recency is bounded; exact question exposure remains recorded for the learner.
- Retry selection uses a per-Boss counter. A retry against a different Boss starts from that Boss's own variant sequence rather than inheriting another Boss's attempt count.

## Unlock and battle invariants

1. Boss必须完成其 `requiredQuestIds` 中的全部主线委托后才可挑战。
2. 游戏还必须验证玩家实际到达当前章节Boss场地，不能从远处HUD直接开战。
3. 基础Boss只接受 `apply` 阶段的学习证据；进阶Boss只接受 `transfer` 阶段。
4. 一个目标在同一次Boss战中只能计入一次，不能重复刷伤害、连击或能量。
5. 正确答案形成命中、连击与能量；不按答题速度奖励。
6. 每道Boss题都有独立倒计时：基础与进阶难度均为选择题20秒、数值题30秒、开放表达90秒；难度差异不通过压缩答题时间制造。倒计时截止时间保存在当前学习者的战斗进度中，切换页面或重新加载不会重置计时。战斗期间不能暂停。
7. 错答或超时会触发Boss反击：普通章节Boss基础难度扣10点生命、进阶扣15点；全年最终Boss分别扣12/18点。知识护盾可以抵消下一次反击。
8. 玩家生命值为100，玩家生命归零时本场战斗失败；Boss生命归零时，仍须达到不同目标数量和必需学科覆盖，才算击败Boss，否则Boss生命值停在1，继续完成有效目标。
9. 玩家可以主动撤退；撤退不算胜利、不发放本场胜利奖励，并清除本次战斗临时进度，但不删除学习证据、历史击败记录或此前已获得奖励。
10. 第八章最终Boss基础/进阶版本必须都要求全年58项委托，且都覆盖150个目标；任何一版不得提前解锁。
11. 任一难度的Boss胜利都会关闭该章节的另一个难度入口；不能通过直接调用领域状态操作重新开始已通关章节的备用难度。
12. 活动Boss存档只有在Boss仍存在、属于当前学习者章节、所需委托均已完成、没有冲突中的活动委托且章节尚未通关时才恢复；不一致的战斗状态安全清理，保留有效学习记录与既有奖励。
13. 每个Boss单独维护重试计数；旧存档只有全局挑战计数时，迁移时为正在进行的Boss补种计数，避免新Boss第一次挑战错误地跳到第二道变式。

## Implementation boundaries

- `src/game/battle/system.ts`：Boss定义、难度、任务门槛、评估范围与纯战斗规则。
- `src/game/learning/boss-assessment.ts`：按Boss配置解析专用评估题池；缺题不能静默回退普通练习。
- `src/game/learning/profiles.ts`：按学习者保存Boss进度，并在胜利后写入章节通关状态。
- `src/game/ui/LearningStudio.tsx`：把有效学习证据转换为Boss命中，驱动持久化倒计时、超时判错、受击反馈与技能。
- `src/game/ui/BossBattleStage.tsx` 与 `boss-battle.css`：左右角色对峙、双方生命条、连击/能量、题目计时与攻击动画。
- `src/game/ui/Hud.tsx`：显示Boss入口、难度选择、战斗状态和奖励。
- `src/game/scene/BossAvatar.tsx` 与 `src/game/sim/world.ts`：呈现Boss、场地坐标、碰撞和可达空间。
- `src/game/sim/navigation.ts`：根据当前章节、委托和Boss状态生成唯一下一目标。

## Regression requirements

- 每章基础/进阶Boss必须共享同一组本章 `requiredQuestIds`。
- 第八章两个最终Boss必须共享全年58项 `requiredQuestIds`，且 `assessmentChapterIds` 必须完整覆盖 ch1-ch8。
- 最终Boss两种难度的 `getBossObjectiveIds` 都必须等于150个课程目标。
- 测试必须验证缺少任意一项全年委托时，最终Boss两种难度都不可开始。
- Boss专用题池必须覆盖每个目标的基础/进阶变体，答案引用必须有效，题目ID必须唯一；同一目标的不同题面通过 `templateId` 关联并进入防重复选择。
- Boss题目的规范化题干和情境材料不得与同一目标的普通练习完全重复；只更换NPC或故事包装不算独立评估。
- 完整交付还需要逐题人工核对正确答案、解释、情境新颖度和难度梯度；自动化覆盖率不能代替教学审核。

## Deferred work

- 为角色攻击、受击和Boss阶段切换补充更丰富的帧动画与粒子效果；当前已具备基础位移动画和程序合成音效。
- 为NPC对话、拾取物品、委托完成和章节切换增加环境音效，并在真实设备上平衡音乐与音效音量。
- 扩充 ch2-ch8 Boss题库的多变式覆盖，避免重复挑战时只换题序。
- Mac 与 iPad 完整试玩和难度平衡。
- 真实教材核验与题目答案、解释和教学质量审核。

Boss必须保持为学习证据的可视化评估层，不要把课程掌握逻辑迁入战斗代码。
