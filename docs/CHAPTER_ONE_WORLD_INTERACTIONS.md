# Chapter One world interactions

## Purpose

Mainline learning should not be delivered only through NPC dialogue and a question modal. After accepting a Chapter One quest, the player is guided to a physical station in the 3D world. The station hosts a short hands-on activity, then hands off to the formal curriculum lesson.

The station activity is a narrative/exploration interaction. It does **not** grant curriculum mastery or replace the question-bank evidence gates. Formal understand/apply/transfer/review evidence is still required in Learning Studio.

## Quest routing

| World station | Mainline quests | Interaction |
|---|---|---|
| Bridge workshop | ch1-math-number-tools | Arrange the measure → cut → lay bridge-building sequence |
| Records desk | ch1-chinese-observation, ch1-village-charter, ch1-chinese-reconstruction-report | Organize a complete observation record |
| Caravan mailbox | ch1-english-first-contact, ch1-english-caravan-reply | Assemble the English help message in word order |
| Market stall | ch1-market-reconstruction, ch1-math-festival-audit | Select required repair supplies within the budget |
| Festival board | ch1-festival-story, ch1-festival-plan | Arrange the announcement title, event details and invitation |

All ten Chapter One quests map to exactly one station and have distinct activity content, even when they share a physical station. Tests enforce unique quest routing, unique activity titles, valid answer sequences/budget sets, and matching station coordinates for navigation and proximity detection.

## Runtime flow

1. NPC dialogue accepts the quest; Chapter One quests do not immediately open Learning Studio.
2. Quest navigation points to the mapped station. Its marker appears in the 3D world.
3. The player walks into interaction range and presses E or taps the interaction control.
4. The WorldActivityPanel runs the station-specific activity. The player can exit and retry without losing curriculum evidence.
5. Completing the activity opens Learning Studio for the formal learning phases.
6. When all required evidence is complete, the quest closes and navigation points to the next story step.

## Boundaries

- world-activities.ts owns station-to-quest mapping and interaction content.
- world.ts owns physical station coordinates; INTERACTABLES reuses those coordinates.
- navigation.ts and Player.tsx consume the same station map so the waypoint, visible marker and interaction range cannot drift independently.
- store.ts owns the transient open station ID. It is not persisted; reloading returns the player to the world and the active quest can be resumed.
- WorldActivityPanel owns temporary selection state. It is deliberately not saved as mastery evidence.
- Other chapters retain their current lesson entry flow until equivalent world interactions are authored and tested.
