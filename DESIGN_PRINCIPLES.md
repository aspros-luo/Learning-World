# Learning World — Design Principles

Version: 1.0.0  
Status: Active  
Last Updated: 2026-12-31

This document defines Learning World-specific product and engineering constraints. It complements, and does not replace, the five Universal Agent governance documents.

## 1. Authority and evidence

Learning World optimizes for genuine learning, reliable gameplay, and long-term maintainability—not feature count, question count, play time, or code volume.

Use these evidence labels in reviews:
- **Verified fact**: confirmed by current repository files, executed tests, measurements, or reproducible behavior.
- **Confirmed decision**: explicitly agreed product or architecture direction; implementation may still be incomplete.
- **Hypothesis / pending verification**: plausible but not supported by sufficient evidence.

When documents and implementation conflict, inspect current code, tests, and history. Do not silently assume either is authoritative.

## 2. Education before engagement

- Every mainline learning objective follows **First Teach → Practice → Feedback → Transfer**.
- Teaching explains the concept before independent use. A question, objective mapping, or quest reference alone is not teaching.
- Practice requires the learner to use the target knowledge.
- Feedback explains why an answer or strategy is correct or incorrect and gives a useful next step.
- Transfer changes the situation meaningfully and requires the learner to decide how to apply knowledge.
- Game rewards, XP, coins, completion animations, and play time are engagement feedback, never evidence of mastery.
- One correct answer or one completed quest is not sufficient evidence of durable mastery.
- Delayed review supports retention. Ordinary practice must not silently reset a scheduled review interval.

## 3. Curriculum and content integrity

- Priority: Grade 5, then Grade 6, then Grades 1–4. Initial subjects: Chinese, Mathematics, and English.
- Chinese and Mathematics mainline content must identify its selected curriculum/textbook baseline. Record publisher, ISBN, edition, semester, unit, and verification status where available.
- Do not claim textbook alignment is verified when copyright page, edition, ISBN, or relevant contents have not been confirmed.
- English is a contextual capability strand, not a mechanical translation of Chinese quests. Build instruction comprehension, vocabulary, sentence construction, dialogue, reading, listening, and expression progressively.
- Game-task completion and subject mastery are separate facts.
- Questions require stable identity and explicit subject, objective, phase, difficulty, and variant-family metadata where applicable.
- Changing only values, units, names, or decorative story details does not create a substantively different question or transfer assessment.
- Chinese open expression requires task-specific rubrics and meaningful feedback. Self-assessment must be visible; do not claim automatic semantic scoring when none exists.
- Generated content remains a candidate until reviewed, validated, and approved. Structural validity is not pedagogical validity.

## 4. Mainline, story, and gameplay

- Integrate learning into exploration, NPC interactions, meaningful tasks, and story consequences.
- Keep mainline progression clear and sufficiently guided. The next action should be understandable without unnecessary NPC backtracking.
- Optional exploration, collectibles, and side quests must not block the mainline.
- Preserve the Learning Handbook as a reference and consolidation tool, not a second mainline dispatcher.
- Knowledge Lighthouse is not a separate system and must not return as a mandatory progression layer.
- Campaign Runtime controls story/task availability; Learning Engine evaluates learning evidence.
- Avoid repetitive travel, duplicate task systems, and repeated mandatory exercises disguised as new content.
- Repeated objectives need a pedagogical reason and a materially different learning demand.

## 5. Boss assessment

- A chapter Boss is a mandatory comprehensive assessment gate. Chapter progression requires all required mainline commissions and a defeated chapter Boss.
- Basic Boss measures practical application of taught knowledge in a familiar, concrete situation.
- Advanced Boss measures transfer: identify applicable knowledge in a meaningfully new context, choose a strategy, handle constraints or linked steps, and where appropriate verify or explain the result.
- Phase labels, difficulty labels, more questions, shorter timers, or story decoration do not prove assessment validity.
- Advanced items must not introduce untaught prerequisites or rely on unfair time pressure.
- Boss completion enforces distinct-objective and subject-coverage requirements.
- Answer-based and skill-based victories use the same eligibility and settlement rules.
- Victory settlement is atomic and idempotent: rewards, defeated-Boss history, chapter unlock, and completion evidence commit once, including retries, stale callbacks, refresh, and replayed state.
- Interrupting a Boss must not erase valid learning evidence or previously earned rewards.
- Chapter 8 is the year-end comprehensive assessment and depends on full-year progression.

## 6. Learner identity and persistence

- Learning evidence, mastery, question history, campaign commissions, chapter progress, tutorial milestones, Boss progress, and per-Boss retries belong to an individual learner.
- Device-level world state (currently shared position, XP/coin wallet, and reward-claim markers) remains device-scoped unless a deliberate decision changes ownership.
- Do not merge device and learner state merely to simplify implementation.
- Delayed answers, timers, skills, or abandon callbacks must never mutate the wrong learner after profile switching.
- Refresh, close/reopen, interruption, and restoration preserve valid progress and safely reject stale/inconsistent encounters.
- Migrations are deterministic and defensive, preserving valid historical learning evidence.
- Device reset follows the documented ownership contract.
- Family profiles and future school identities remain separate by default.

## 7. Runtime and content architecture

- The packaged game remains fully playable offline.
- Runtime AI, remote question generation, external question-bank APIs, and network-dependent learning flows are prohibited.
- Author, generate, review, validate, and package content before release.
- Use structured, versioned content (currently JSON with schema and automated validation) and stable identifiers.
- Programmatic variants are allowed. AI may assist offline authoring, but generated content must be reviewed and validated before packaging.
- Runtime consumes approved normalized content and does not depend on authoring tools or source formats.
- Future teacher-plan ingestion/database authoring must export the same validated offline content-pack format.
- Keep React + TypeScript + Vite + Vitest + Three.js + Zustand unless evidence demonstrates a material limitation.
- Do not introduce microservices, Redis, message queues, Kubernetes, cloud SaaS, complex CQRS/Event Sourcing, or a server backend for the current family/offline milestone without a demonstrated requirement and explicit architectural review.
- Preserve useful lazy-loading boundaries for chapter scenes, Learning Studio, and Boss-only content.

## 8. Responsibilities and simplicity

- **Game World:** world presentation, movement, NPCs, interactions, visual feedback.
- **Campaign Runtime:** chapter/quest availability, story progression, quest completion conditions.
- **Learning Engine:** learning phases, answer evaluation, feedback, review scheduling, mastery evidence.
- **Content System:** versioned curriculum, activities, questions, rubrics, knowledge cards.
- **Battle System:** Boss rules, state transitions, victory eligibility, encounter restoration.
- **Profile/Persistence:** learner/device ownership, migrations, hydration, durable writes.

Keep dependencies explicit and directional. Presentation code must not become the authority for mastery or reward settlement. Prefer explicit state transitions over hidden UI conventions. Every abstraction and dependency must justify its cognitive and maintenance cost. Optimize for an engineer unfamiliar with the project.

Remove obsolete code only after checking its historical purpose, migration impact, and tests. Compatibility fields may remain for real save migration but must not drive new product behavior.

## 9. Reliability and change discipline

- Treat Boss settlement, chapter handoff, profile switching, save restoration, and reward claiming as critical state transitions.
- Enforce invariants at domain/action and persistence boundaries when UI-only guards can be bypassed.
- Critical actions are idempotent or guarded against duplicate execution.
- Reject invalid state without discarding unrelated valid progress.
- A build or unit-test pass does not prove full gameplay correctness.
- Never suppress warnings, weaken assertions, or skip tests to obtain a green result.
- For consequential changes, inspect current implementation, tests, governance, and Git history; consider a credible alternative and strongest counterargument; assess second-order effects; implement the smallest coherent change; add regression coverage; report exact verification results.

## 10. Devices and accessibility

- Browser desktop is the initial family experience; iPad Safari/touch compatibility is an explicit acceptance concern.
- Critical controls remain reachable on small screens and touch devices.
- Guidance and feedback must be understandable to a Grade 5 learner.
- English difficulty must not block core story progression; scaffold and gradually reduce assistance.
- Audio is supplementary. Unsupported APIs or blocked autoplay must not block gameplay.
- Performance thresholds remain TBD until measured on target devices.

## 11. Principle evolution

Change these principles only when new evidence, confirmed product decisions, or changed constraints justify it. Record the previous rule, evidence, rationale, alternatives, impact, approval, and effective version. Never silently weaken educational, reliability, or offline acceptance criteria.
