# Learning World Battle System

## Product intent

Combat is a visible feedback layer for learning evidence, not a separate RPG and not a punishment for mistakes.

- Daily exploration and ordinary commissions remain the default learning loop.
- Chapter BOSS encounters act as chapter/unit practice.
- The midterm BOSS acts as a provisional first-half assessment.
- The final BOSS acts as a provisional whole-grade assessment.
- Teacher-authored lesson plans and custom side quests remain deferred.

## Encounter progression

| Encounter | Unlock condition | Assessment scope |
|---|---|---|
| Broken Bridge Guardian | Chapter 1 Chinese commission completed | The required Chinese commission objectives; introduces combos and skills |
| Thorn Ranger | Chapter 2 Chinese commission completed | The required Chinese commission objectives; an early forest encounter |
| Mistwood Warden | All Chapter 2 subject commissions completed | All mapped Chapter 2 source objectives |
| Chronology Sentinel (midterm) | All Chapter 1 and Chapter 2 commissions completed | All mapped source objectives from Chapters 1–2 |
| Gear Colossus | All Chapter 3 subject commissions completed | All mapped Chapter 3 source objectives |
| Echo Keeper | All Chapter 4 subject commissions completed | All mapped Chapter 4 source objectives |
| Star Knowledge Guardian (final) | All Chapter 5 subject commissions completed | All 74 currently mapped source objectives across the five chapters |

The midterm scope currently uses Chapters 1–2 as a provisional game boundary. It must be reconciled with the actual textbook/semester schedule before being described as an official school midterm. The final encounter currently uses all 74 mapped objectives; this is not proof that the official Grade 5 curriculum is fully covered.

BOSS encounters are currently optional and do not block the main campaign. This avoids unexpectedly locking existing saves or turning story progression into a test gate. Mandatory assessment gates require a separate product decision and migration plan.

## Combat rules

1. A valid correct learning attempt on a new objective creates one hit.
2. A hit increases combo, deals damage, and adds energy. No speed bonus is granted.
3. An objective can contribute only once per encounter; repeating it cannot farm damage, combo, energy, or rewards.
4. A wrong answer resets combo only. It does not remove health, energy, objective evidence, or earned rewards.
5. A BOSS victory requires the configured number of distinct objectives and coverage of every required subject.
6. Skills spend energy and have distinct roles: Lightning Strike deals burst damage, Knowledge Shield protects one combo from a wrong answer, and Final Burst deals heavy damage. Skills cannot bypass objective/subject coverage.
7. Health thresholds provide three readable phases: opening, guarded, and final.
8. Battle progress, defeated BOSS IDs, and accumulated battle rewards are stored per learner, not in the shared world save.

## Implementation boundaries

- `src/game/battle/system.ts` owns pure BOSS definitions and battle rules.
- `src/game/learning/profiles.ts` persists battle progress with each learner profile and migrates older saves.
- `src/game/ui/LearningStudio.tsx` converts accepted learning evidence into battle hits and presents skill controls/feedback.
- `src/game/ui/Hud.tsx` presents unlocked encounters and battle status.
- `src/game/scene/BossAvatar.tsx` renders the current chapter's unlocked or active guardian in the 3D world.
- The battle layer reads campaign source objective mappings; it does not duplicate the curriculum list or modify mastery rules.

## Deferred work

- Distinct BOSS attack patterns and phase-specific mechanics.
- Full attack/impact/victory animations, audio, and richer character art.
- Human playtesting and balance tuning on Mac and iPad.
- Teacher-uploaded lesson plans, AI extraction, reviewed custom objectives, and teacher-created BOSS/side quests.
- Official semester/unit exam mapping based on verified textbook editions.

Keep the BOSS system as a reusable assessment wrapper. Do not move curriculum mastery logic into combat code, and do not let custom teacher content mutate the official campaign.
