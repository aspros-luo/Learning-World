# Offline question bank architecture

## Runtime boundary

The deployed game is fully offline. Runtime code may select, validate answers against, and explain questions already packaged with the game. It must not call AI services, remote APIs, or network content sources to create a question during play.

Question authoring and expansion happen before release:

1. Draft or derive a candidate question.
2. Bind it to an existing curriculum objective and a specific learning phase.
3. Review the scenario, answer, distractors, explanation, difficulty and response rubric.
4. Run structural and curriculum regression checks.
5. Package only approved questions into the local JSON content packs.

Teacher lesson-plan ingestion and a database-backed authoring workflow are future additions. They must export the same validated offline pack format; a database is not a runtime dependency.

## Question identity

- `id` identifies one exact question shown to a learner.
- `templateId` identifies a family of related variants. It is stable across different values, names or surface contexts that assess the same underlying skill.
- A family must not mix objective, subject, phase or Boss assessment difficulty.
- `objectiveId`, `subject`, `phase` and (for Boss content) `assessmentDifficulty` are hard selection constraints, not ranking hints.

Existing content without `templateId` remains compatible and is treated as its own family until explicitly curated.

## Selection and anti-repeat

`question-bank.ts` is runtime-only and independent of React:

1. Filter by objective, subject, phase and assessment difficulty.
2. Exclude exact question IDs already present in the learner's local attempt history while unseen candidates remain.
3. Prefer template families not seen in the recent template window.
4. If every family is recent, relax only family recency and choose an unseen exact question.
5. If every exact question is exhausted, allow a repeat rather than silently skipping the curriculum objective.
6. Rank eligible candidates with a deterministic hash of learner identity, activity identity, encounter number and question ID. This gives per-learner variation while keeping bug reports reproducible.

Each Boss encounter increments a profile-scoped `battleRunCount`. The count is part of the selection seed: ordering remains stable within an encounter for reproducible debugging, while a later retry gets a different ordering when the eligible pool contains alternatives. The counter is persisted with the learner profile; legacy saves default it to zero.

The current recent-template window is 20 attempts. Exact question exposure is retained for the lifetime of the learner's local learning record. This history is profile-scoped, so switching learners does not leak one learner's question exposure into another learner's selection.

## Validation

`question-bank-validation.ts` is authoring/test-time code and is not imported by the runtime selector. It checks unique question IDs, required fields, visible choice structure and answer references, finite numeric answers and tolerances, text-answer/rubric contracts, and template-family consistency. The starter and Boss content suites run this validation alongside their curriculum coverage, rubric and answer-alignment assertions.

## Current rollout

- Regular learning pack: 621 questions across 150 Grade 5 objectives.
- Boss assessment pack: 626 questions.
- Fifteen objectives are reused by more than one mainline quest. Twenty-one alternate questions now cover those repeated objective/phase combinations so the later quest can present a different context.
- Chapter 1 Boss has 48 questions: two authored variants for each of its 12 objectives at both basic and advanced tiers.
- Chapter 2 Boss has 88 questions: two authored variants for each of its 22 objectives at both basic and advanced tiers. The second variant changes the task context and prompt, not merely option order.
- Chapter 3 Boss has 56 questions: two authored variants for each of its 14 objectives at both basic and advanced tiers. Numeric Math variants use recalculated values and explanations.
- Chapters 4–7 and the final Boss still have one authored question per objective and difficulty. Expanding those pools is ongoing; anti-repeat selection cannot invent a missing variant.

## Non-goals

- No live AI question generation during play.
- No relaxation of curriculum objective, phase or difficulty requirements to find a question.
- No use of repeated exact questions as if they were new evidence.
- No automatic mastery credit from merely seeing or answering a generated variant.
