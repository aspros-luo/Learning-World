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
| ch1 晨光村 | 暴雨守卫 | 暴雨守卫·风暴形态 | 10项委托 | 12个目标，最低8/12或12/12 |
| ch2 知识森林 | 迷雾树灵 | 迷雾树灵·远古形态 | 9项委托 | 22个目标，最低11/22或18/22 |
| ch3 智慧之城 | 齿轮巨像 | 齿轮巨像·核心形态 | 7项委托 | 14个目标，最低7/14或12/14 |
| ch4 诗与文明 | 回响守护者 | 回响守护者·共鸣形态 | 11项委托 | 22个目标，最低11/22或18/22 |
| ch5 信号试炼 | 中继站守卫 | 中继站守卫·核心形态 | 5项委托 | 7个目标，最低5/7或6/7 |
| ch6 记忆之门 | 档案守门人 | 档案守门人·记忆试炼 | 4项委托 | 17个目标，最低12/17或12/17 |
| ch7 地下工坊 | 工坊核心 | 工坊核心·精密试炼 | 3项委托 | 21个目标，最低15/21或15/21 |
| ch8 全年终章 | 星辰知识守护者 | 星辰知识守护者·终极形态 | 全年58项委托 | 全年150个目标，最低75/150或120/150 |

第一至第七章各有基础/进阶两种章节Boss。第八章只有全年最终Boss，不再额外设置同章章节Boss。每种难度均可自由选择，击败任意一个版本即可推进剧情；进阶版不是基础版的强制前置。

**最终Boss的两个难度必须具有完全相同的全年解锁门槛和评估范围**：均要求完成 ch1-ch8 全部58项委托，均通过 `assessmentChapterIds` 覆盖 ch1-ch8，从而评估全部150个课程目标。进阶版不能只要求第五章任务，也不能只评估上册目标。

## Assessment scope and content

- Boss题库位于 `src/game/learning/grade-5-boss.json`，与普通练习 `grade-5-starter.json` 和知识卡片分离。
- 当前题库共1,060条专用评估题：ch1 48、ch2 88、ch3 56、ch4 88、ch5 28、ch6 68、ch7 84、ch8全年最终题池600。每个目标在基础 apply 与进阶 transfer 难度下各有两道独立重试变式。
- 第一至第七章每个目标均配置基础 apply 与进阶 transfer 评估变体。
- 第八章最终题池覆盖150个全年目标，每个目标各有一条基础应用和一条进阶迁移题。
- Boss题库必须与主线练习使用不同的题目 ID 和情境；更换故事名词但保留同一题面，不算真正的新评估。
- 不同章节的学科覆盖要求按 Boss 配置决定。ch1-ch5要求语文、数学、英语；ch6和ch7的目标范围是语文与数学，不应强制要求没有对应目标的英语题。
- `getBossObjectiveIds` 根据 Boss 的 `assessmentChapterIds` 和 Campaign 的课程来源 ID 推导评估范围，不在战斗代码里复制知识点列表。
- `minimumUniqueObjectives` 是通关所需的不同目标数量门槛，不等于题库总目标数。基础/进阶两种难度分别要求不同覆盖量，但都必须满足配置的学科覆盖。

## Unlock and battle invariants

1. Boss必须完成其 `requiredQuestIds` 中的全部主线委托后才可挑战。
2. 游戏还必须验证玩家实际到达当前章节Boss场地，不能从远处HUD直接开战。
3. 基础Boss只接受 `apply` 阶段的学习证据；进阶Boss只接受 `transfer` 阶段。
4. 一个目标在同一次Boss战中只能计入一次，不能重复刷伤害、连击或能量。
5. 正确答案形成命中、连击与能量；不按答题速度奖励。
6. 错答只中断连击；知识护盾可以抵消一次连击中断，不扣生命、能量、学习证据或已获得奖励。
7. 生命值归零时，仍须达到不同目标数量和必需学科覆盖，才算击败Boss；否则生命值停在1，继续完成有效目标。
8. 退出Boss只清除本次战斗临时状态，不删除学习证据、历史击败记录或已获得奖励。
9. 第八章最终Boss基础/进阶版本必须都要求全年58项委托，且都覆盖150个目标；任何一版不得提前解锁。

## Implementation boundaries

- `src/game/battle/system.ts`：Boss定义、难度、任务门槛、评估范围与纯战斗规则。
- `src/game/learning/boss-assessment.ts`：按Boss配置解析专用评估题池；缺题不能静默回退普通练习。
- `src/game/learning/profiles.ts`：按学习者保存Boss进度，并在胜利后写入章节通关状态。
- `src/game/ui/LearningStudio.tsx`：把有效学习证据转换为Boss命中，展示题目、反馈与技能。
- `src/game/ui/Hud.tsx`：显示Boss入口、难度选择、战斗状态和奖励。
- `src/game/scene/BossAvatar.tsx` 与 `src/game/sim/world.ts`：呈现Boss、场地坐标、碰撞和可达空间。
- `src/game/sim/navigation.ts`：根据当前章节、委托和Boss状态生成唯一下一目标。

## Regression requirements

- 每章基础/进阶Boss必须共享同一组本章 `requiredQuestIds`。
- 第八章两个最终Boss必须共享全年58项 `requiredQuestIds`，且 `assessmentChapterIds` 必须完整覆盖 ch1-ch8。
- 最终Boss两种难度的 `getBossObjectiveIds` 都必须等于150个课程目标。
- 测试必须验证缺少任意一项全年委托时，最终Boss两种难度都不可开始。
- Boss专用题池必须覆盖每个目标的基础/进阶变体，答案引用必须有效，题目ID必须唯一。
- Boss题目的规范化题干和情境材料不得与同一目标的普通练习完全重复；只更换NPC或故事包装不算独立评估。
- 完整交付还需要逐题人工核对正确答案、解释、情境新颖度和难度梯度；自动化覆盖率不能代替教学审核。

## Deferred work

- Boss专属攻击模式与阶段演出。
- 更完整的命中、受击、胜利动画和音效。
- Mac 与 iPad 完整试玩和难度平衡。
- 真实教材核验与题目答案、解释和教学质量审核。

Boss必须保持为学习证据的可视化评估层，不要把课程掌握逻辑迁入战斗代码。
