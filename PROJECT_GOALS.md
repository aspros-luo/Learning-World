# Learning World — Project Goals

Version: 1.0.0  
Status: Active  
Last Updated: 2026-12-31

## 1. Identity

| Field | Definition |
|---|---|
| Product | Browser-based 3D educational adventure game |
| Primary learner | Grade 5; then Grade 6; then Grades 1–4 |
| Initial subjects | Chinese, Mathematics, English |
| Product owner | Parent / project owner |
| Current stage | Development hardening and consolidated local acceptance |
| Primary workspace | ChatGPT Project: Learning World Agent |
| Code repository | aspros-luo/Learning-World |
| Documented acceptance branch | feature/learning-world-gameplay-upgrade |
| Runtime stack | React, TypeScript, Vite, Three.js, Zustand |
| Runtime requirement | Fully playable offline after packaging |

The learner is the beneficiary; the parent is the product owner and acceptance decision-maker. The experience should be independently usable by the learner without constant adult supervision.

## 2. Mission

Help a Grade 5 learner improve real Chinese, Mathematics, and English capability through a guided adventure where learning is necessary to understand the world, solve problems, cooperate with characters, and progress through a coherent story.

The product must turn curriculum knowledge into usable capability, not merely wrap repetitive worksheets in game presentation.

## 3. Long-term vision

Create a reliable, curriculum-grounded learning world that supports a learner across primary-school years. Move the learner from guided understanding toward independent application and transfer through meaningful exploration, feedback, progression, and learning evidence.

The same validated learning core may later support school/classroom use and teacher-curated content, but these future capabilities must not compromise the current offline family experience.

## 4. Success criteria

Do not invent numeric outcome targets before establishing a baseline.

| Dimension | Desired outcome | Evidence / measurement | Target |
|---|---|---|---|
| Learning improvement | Learner explains and uses knowledge independently | Baseline/follow-up tasks, unfamiliar transfer tasks, delayed retention checks, rubric review | TBD after baseline |
| Curriculum accuracy | Mainline maps to selected curriculum/textbook | Copyright page, ISBN/edition, unit mapping audit | Every released mapping verified or explicitly provisional |
| Teaching completeness | Each mainline objective has teach, practice, feedback, transfer | Objective-level instructional audit and playthrough | All released mainline objectives pass |
| Assessment validity | Basic measures application; advanced measures transfer | Item rubric, paired-item review, learner response-process review | All release Boss items reviewed |
| Gameplay coherence | Learner completes mainline without confusion or redundant steps | Fresh-save playthrough and task-flow observation | All eight chapter handoffs and Boss gates pass |
| Reliability | Progress/rewards/profile identity survive interruption | Automated tests plus browser refresh, restore, profile-switch, retry scenarios | No unresolved critical data-loss, cross-profile, duplicate-settlement, or progression-bypass defect |
| Offline operation | Packaged game works without external services | Network inspection with external access disabled | No runtime AI, remote question, or required external content dependency |
| Device usability | Desktop and iPad touch remain usable | Mac Chrome/Safari and iPad Safari acceptance | All critical interactions pass |
| Maintainability | New engineer can safely understand and change the project | Architecture review, repeated-fix/rollback review | Reduce repeated work; baseline TBD |
| Performance | Initial entry and chapter/content loading are responsive | Bundle analysis and target-device measurements | TBD after measurement |

## 5. Scope and priorities

### Must Have — Current delivery

- Grade 5 full-year campaign with eight coherent chapters.
- Chinese, Mathematics, and English objectives integrated into the mainline.
- First Teach → Practice → Feedback → Transfer learning cycle.
- Clear next-task guidance and meaningful NPC/story integration.
- Learning Handbook for reference and consolidation, not quest dispatch.
- Mandatory chapter Boss assessment before progression.
- Basic application and advanced transfer tiers.
- Valid learning evidence, review scheduling, and mastery behavior.
- Multi-learner isolation for learning and campaign progress.
- Safe save migration, refresh/restore, interrupted encounter recovery.
- Idempotent Boss settlement across answer-based and skill-based victories.
- Offline packaged runtime with pre-generated, validated content.
- Mac browser and iPad touch acceptance.
- Reproducible local validation: typecheck, curriculum check, tests, build, and consolidated playthrough.

### Should Have — After current release blockers

- More complete English listening, speaking, and learner-led expression.
- Improve content quality and variety where audits prove weaknesses.
- Better learning-history and review visibility without creating another progression system.
- Measured performance improvements.
- Better accessibility and learner guidance.
- Automated content statistics and curriculum provenance reports.

### Could Have — Future expansion

- Grade 6, then Grades 1–4.
- Optional older-edition textbook packs.
- Poet Lecture Hall reusing the shared Learning Engine.
- Teacher lesson-plan ingestion, review, and conversion to validated offline packs.
- School/classroom mode with student, teacher, class, assignment, synchronization, and reports.
- Future backend, initially ASP.NET Core + SQLite for a school pilot, only when a real use case exists.

### Out of scope for current milestone

- Commercialization or monetization optimization.
- Runtime AI or network-generated questions.
- Required cloud accounts/services for family gameplay.
- Microservices, Redis, message queues, Kubernetes, cloud SaaS, complex CQRS/Event Sourcing.
- Teacher backend or database authoring before a real pilot requirement.
- Separate Knowledge Lighthouse progression system.
- Quest dispatch inside the Learning Handbook.
- Content volume increases without educational value evidence.

## 6. Subsystem goals

### Game World and Campaign Runtime
- **Purpose:** Present an explorable world and guide story tasks.
- **Responsibilities:** Movement, NPCs, quest availability, chapter progression, world feedback.
- **Non-goals:** Determine academic mastery.
- **Success:** Clear guidance, optional content never blocks progression, all chapter transitions work.
- **Failure:** Softlocks, impossible handoffs, duplicate mandatory activities, progression bypasses.
- **Verification:** Fresh-save playthrough, chapter handoff and browser interaction tests.

### Learning Engine and Content
- **Purpose:** Teach and assess curriculum knowledge with meaningful evidence.
- **Responsibilities:** Learning phases, question selection, answer evaluation, feedback, mastery, delayed review, validation.
- **Non-goals:** Runtime AI/network; completion/rewards as mastery.
- **Success:** Released objectives receive meaningful instruction and assessment.
- **Failure:** Incorrect answers/explanations, superficial transfer, unreviewed rubrics, repetitive prompts.
- **Verification:** Curriculum checks, item/rubric audit, objective-level playthrough, retention/transfer evaluation.

### Boss and Battle
- **Purpose:** Comprehensive assessment with coherent gameplay.
- **Responsibilities:** Encounter state, coverage, combat rules, interruption, victory eligibility, atomic settlement.
- **Non-goals:** Animation/timer/skills bypassing learning requirements.
- **Success:** Basic/advanced measure intended skills; victories settle identically and once.
- **Failure:** Duplicate rewards, profile leakage, restore corruption, invalid unlocks.
- **Verification:** Domain, profile/store, battle, refresh/restore, profile-switch tests.

### Profile and Persistence
- **Purpose:** Preserve learner evidence and device world state by explicit ownership.
- **Responsibilities:** Profiles, device state, migrations, hydration, restoration, reset boundaries.
- **Non-goals:** Silently merging device and learner ownership.
- **Success:** Switching, refresh, reopen, migration preserve correct state.
- **Failure:** Cross-learner contamination, lost evidence, stale callback mutation, duplicate rewards.
- **Verification:** Migration fixtures, malformed-save tests, two-learner integration and browser scenarios.

### Offline runtime
- **Purpose:** Complete experience without runtime network dependency.
- **Responsibilities:** Package approved content/assets and load local modules.
- **Non-goals:** Runtime AI, remote question APIs, mandatory cloud storage.
- **Success:** Chapters, learning activities, Boss assessments, audio remain available offline.
- **Verification:** Network inspection and offline browser run.

## 7. Inspected baseline and evidence limits

The following are repository facts from the acceptance branch inspected on 2026-12-31, not claims of pedagogical approval or local release readiness.

| Item | Inspected count |
|---|---:|
| Campaign chapters | 8 |
| Mainline commissions | 58 |
| Curriculum objectives | 150 (Chinese 69, Mathematics 75, English 6) |
| Ordinary exercises | 636 |
| Boss assessment items | 760 (380 basic, 380 advanced) |

Qualifications:
- Some documents report 600 or 621 ordinary exercises. The inspected JSON count was 636; reconcile derived documentation after confirming branch and data files.
- Textbook sources were marked partial; copyright-page/edition verification remains incomplete.
- Mapping and structural checks do not prove effective first teaching.
- Static inspection does not prove tests were executed or browser behavior works.
- Historical PR test counts are not current test results unless rerun.
- No measured learning improvement baseline currently exists.

## 8. Release criteria

A consolidated Grade 5 release candidate requires:

1. Authoritative acceptance branch/commit identified and local workspace synchronized.
2. npm ci succeeds on target environment.
3. npm run typecheck passes.
4. npm run curriculum:check passes.
5. npm test passes for the complete Vitest suite.
6. npm run build succeeds; chunk sizes and warnings are recorded, not suppressed.
7. Fresh-save playthrough completes all eight chapters and Boss gates, including Chapter 8.
8. Answer-based and skill-based Boss victories settle identically and idempotently.
9. Profile switching, refresh, close/reopen, interrupted lesson/Boss restore, legacy migration, and reset boundaries pass.
10. Mainline teaching/repetition is reviewed; Chinese rubrics and mathematical answers/explanations are checked.
11. Textbook sources are verified or explicitly provisional; no unsupported official-coverage claim.
12. Mac browser and iPad Safari/touch critical flows pass.
13. Offline operation is verified with external network disabled.
14. No unresolved critical/high-severity data-integrity, progression, or learning-content defect remains; accepted residual risks are documented.
15. Documentation matches implementation and content counts.

A green build or test suite alone is not release acceptance. Publishing/deployment requires explicit authorization.

## 9. Goal evaluation and evolution

For every significant task, record the goal, problem evidence, baseline, expected change, acceptance test, possible harm to other goals, and unresolved assumptions.

Do not change targets merely to make an unsuccessful implementation appear successful. Establish a learner baseline before setting quantitative learning-effect targets. Material changes to audience, subject priority, curriculum scope, offline requirements, architecture boundaries, or release criteria require a decision record.
