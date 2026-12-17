# Learning engine

The learning engine is independent of React, Three.js, the campaign renderer, and XP/reward rules.

- Every exercise belongs to one subject and one stable learning objective.
- Exercises are classified as understand, apply, transfer, or review.
- A correct answer is evidence, not mastery.
- Mastery requires verified understand/apply/transfer/review phases in distinct contexts.
- Successful attempts schedule spaced review; an incorrect review shortens the interval.
- Objective progress is persisted separately from game rewards and story completion.
- Open-ended Chinese writing uses an explicit response rubric, not fixed-answer string matching.
- Completing a self-review rubric may complete the story activity and count as participation in a Boss challenge, but it is not machine grading: it does not increase verified phases or objective mastery.
- Because the current family build has no adult-review or semantic-grading workflow, open responses remain self-reviewed rather than being falsely labeled mastered.
- The shared exercise schema supports both the regular grade pack and the dedicated Boss assessment pack, including response rubrics and assessment metadata.

## Content ownership

- `grade-5-starter.json`: ordinary learning exercises, four phases per curriculum objective.
- `grade-5-knowledge-cards.json`: reference and explanation cards.
- `grade-5-boss.json`: assessment-only variants for chapter and full-year Boss challenges.
- `schema.json`: structural contract for regular and Boss exercise packs.
- `coverage.integration.test.ts`: cross-checks curriculum, campaign, exercises, cards and Boss pools.

Do not move curriculum mapping, mastery policy or campaign progression into the rendering layer.


## Offline question bank and anti-repeat

- All runtime selection uses questions already packaged with the game; no network or model call is allowed.
- `templateId` groups related surface variants. A learner seeing one member of a family should count as having recently seen that family.
- Selection is constrained by objective, phase, subject and assessment difficulty before recency is considered.
- Exact question IDs already seen by a learner are excluded for the lifetime of that local record while an unseen alternative exists. Recent template families are also avoided when alternatives exist. Recency may be relaxed only when the eligible pool is exhausted; curriculum and difficulty constraints are never relaxed.
- A seed makes candidate ordering reproducible for debugging and regression tests.
- Existing content without `templateId` remains compatible and is treated as its own family until it is explicitly curated into a variant family.
- This selector does not generate content. New variants must be authored, validated and packaged before release.
