# Learning World — Roadmap

Version: 1.0.0  
Status: Active  
Last Updated: 2026-12-31

## 1. Roadmap rules

This roadmap tracks outcomes and acceptance evidence, not activity count.

Priority:
- **P0:** release-blocking baseline and integrity.
- **P1:** core educational and gameplay quality.
- **P2:** usability, performance, and maintainability improvements.
- **P3:** future expansion.

Status:
- **Implemented / unverified:** code or documentation exists, but execution or real-device verification is outstanding.
- **Partially verified:** static/data/test evidence exists, but acceptance is incomplete.
- **Pending:** no sufficient current evidence of completion.
- **Blocked:** cannot proceed until a dependency is resolved.

Do not claim tests passed unless they were executed and recorded. Do not add GitHub Actions CI; the agreed workflow is local verification followed by one consolidated acceptance pass. No publishing/deployment without explicit authorization.

## 2. Current baseline

### Repository

- Repository: aspros-luo/Learning-World
- Documented acceptance branch: feature/learning-world-gameplay-upgrade
- Inspected HEAD on 2026-12-31: 60dc7c13de5035c7d3bd17ab15159dbb74fdc873
- Freeze/reference branch: feature/learning-world-quality-hardening
- fix/learning-world-acceptance is not the final acceptance target.
- PR #1 remains an open draft from the older feature/learning-world-foundation branch to main. It is historical workflow metadata, not the current acceptance definition.

The branch selection follows docs/LOCAL_ACCEPTANCE.md and the decision recorded in commit 353ffe8. It is a documented acceptance baseline, not proof of merge to main or local validation.

### Static content baseline

| Content | Inspected count |
|---|---:|
| Chapters | 8 |
| Mainline commissions | 58 |
| Curriculum objectives | 150 |
| Ordinary exercises | 636 |
| Boss items | 760 (380 basic, 380 advanced) |

Some documents still report 600 or 621 ordinary exercises. Reconcile derived statistics using a repeatable script before treating them as release metrics.

### Evidence boundary

- Architecture, question-bank, Boss, and local acceptance documents exist on the inspected branch.
- package.json defines typecheck, curriculum check, full test, and build scripts.
- Historical commits show fixes for interrupted Boss restoration, learner isolation, market direction answer integrity, and dynamic-obstacle escape.
- Test files and historical fix commits do not prove current tests pass.
- No current local Mac test run, complete browser playthrough, or iPad acceptance was performed while creating this roadmap.
- Textbook verification is partial.
- Learning effectiveness and item-level pedagogical validity are incompletely validated.

## 3. Priority work

## P0-A — Reproducible local acceptance baseline

**Status:** Partially verified — remote branch and documented target identified; local synchronization and execution pending.

**Work**
1. Synchronize local repository with feature/learning-world-gameplay-upgrade.
2. Record branch, commit SHA, working-tree status, Node/npm versions.
3. Install from lockfile with npm ci.
4. Run typecheck, curriculum check, full test suite, and production build.
5. Capture complete output and bundle-size warnings.
6. Fix failures by root cause; do not bypass tests or inflate warning thresholds.
7. Produce one dated local acceptance report.

**Acceptance**
- Local branch/commit match intended remote baseline.
- Local changes are understood and preserved.
- All four command results are recorded as actually executed.
- Failures have reproducible causes or explicit environment blockers.
- No release-readiness claim until browser/device acceptance completes.

**Dependencies:** None. Entry gate for implementation work.

## P0-B — Critical state and progression invariants

**Status:** Implemented / unverified — repository contains guards and regression tests; execution and real-browser verification remain pending.

**Work**
1. Verify answer-kill and skill-kill share the same settlement path.
2. Verify idempotent settlement for rewards, defeated-Boss history, and chapter unlock.
3. Verify active Boss blocks new commissions and chapter switching.
4. Verify defeated Bosses cannot reopen through alternate difficulty or direct state actions.
5. Verify final trial requires a defeated final Boss.
6. Verify restore accepts only a valid Boss for the active learner/chapter with required commissions complete.
7. Verify delayed answer/timer/skill/abandon callbacks cannot mutate the wrong learner.
8. Verify two learners independently restore encounters.
9. Verify malformed/current-version and legacy saves normalize safely while preserving valid evidence.
10. Verify device reset follows shared-device versus learner-profile ownership.

**Acceptance**
- Targeted unit/integration tests pass.
- Browser scenarios cover refresh, reopen, profile switching, interrupted encounters, and duplicate settlement.
- No critical cross-profile, data-loss, duplicate-reward, or progression-bypass defect remains.
- State ownership matches docs/ARCHITECTURE.md.

**Dependencies:** P0-A.

## P1-A — Eight-chapter campaign playthrough

**Status:** Implemented / unverified — eight chapters and 58 commissions exist in inspected campaign data; full fresh-save playthrough pending.

**Work**
1. Complete all eight chapters from a fresh save.
2. Verify next mainline target is clear and reachable.
3. Verify optional exploration never blocks progression.
4. Verify each chapter requires all commissions and a defeated Boss.
5. Verify Chapter 8 final assessment requires full-year progression.
6. Find repeated NPC trips, duplicate task structures, repeated mandatory prompts, and dead ends.
7. Verify Handbook is reference/consolidation only.
8. Verify lazy loading creates no missing assets, blank states, or lost progress.

**Acceptance**
- Fresh-save run completes all chapter handoffs.
- All Boss gates and final trial conditions work.
- No blocking softlock, inaccessible target, or duplicate mandatory task remains.
- Intentional repeated objectives have documented pedagogical rationale and distinct learning demand.

**Dependencies:** P0-A and P0-B.

## P1-B — Mainline teaching and learning-evidence audit

**Status:** Partially verified — 150 objective mappings and 636 ordinary exercises exist; instructional quality has not been fully audited.

**Work**
1. Build an objective-level audit matrix for all 150 Grade 5 objectives.
2. Inspect First Teach, Practice, Feedback, and Transfer for every objective.
3. Ensure teaching explains the concept, not only presents a prompt.
4. Ensure practice requires application and feedback is useful.
5. Ensure transfer changes reasoning context, not only values or decoration.
6. Verify review scheduling and mastery transitions, including delayed-review failure.
7. Audit Chinese open-response rubrics.
8. Audit Mathematics calculations, answers, distractors, explanations, and units.
9. Audit English scaffolding and contextual relevance; do not claim full listening/speaking coverage without evidence.
10. Correct or exclude only verified weak, duplicate, or misleading items.

**Acceptance**
- Every released mainline objective has a reviewed four-stage path.
- Identified defects are corrected or excluded from release scope.
- Open-response self-assessment is transparent.
- Quest/reward completion alone never marks mastery.
- Audit records include source, version, reviewer, and status.

**Dependencies:** P0-A; textbook provenance audit proceeds in parallel.

## P1-C — Boss assessment validity

**Status:** Partially verified — 760 items exist (380 basic/apply, 380 advanced/transfer); structural rewrites are documented, but pedagogical validation remains incomplete.

**Work**
1. Check Boss definitions against chapter scope, commissions, subject coverage, and objective pools.
2. Verify each objective/difficulty pool has valid variants and metadata.
3. Review basic items for practical application in familiar contexts.
4. Review advanced items for meaningful context change, strategy choice, constraints, linked reasoning, and verification.
5. Reject value-only, unit-only, name-only, or decorative changes as transfer evidence.
6. Ensure advanced items do not introduce untaught prerequisites.
7. Review open-response rubrics and scoring claims.
8. Observe learner reasoning where possible, not only final answer correctness.

**Acceptance**
- All release Boss items pass application/transfer rubrics.
- Objective and subject coverage is correct.
- No known answer/prompt mismatch or structural pool mismatch remains.
- Unvalidated transfer claims are explicitly scoped and not described as proven mastery.

**Dependencies:** P0-A and P1-B.

## P1-D — Textbook and curriculum provenance

**Status:** Partially verified — curriculum sources have partial verification states.

**Work**
1. Confirm Chinese and Mathematics copyright pages, ISBN, edition, semester, and unit sequence.
2. Verify lower-semester sources independently; do not infer from upper-semester editions.
3. Compare curriculum JSON mappings with verified contents.
4. Keep provisional status when authoritative evidence is unavailable.
5. Keep English organized by capability goals.

**Acceptance**
- Every official mainline mapping identifies a verified source or remains explicitly provisional and excluded from unsupported coverage claims.
- No unverified edition, ISBN, or unit sequence is presented as confirmed.
- Content changes retain source and review status.

**Dependencies:** Authoritative textbook copyright pages and contents.

## P1-E — Browser, device, and offline acceptance

**Status:** Pending — no current run was performed during roadmap creation.

**Work**
1. Verify Mac Chrome and Safari first launch, exploration, learning, audio, and Boss flows.
2. Verify iPad Safari touch movement, buttons, HUD, overlays, and responsive behavior.
3. Verify audio starts after user gesture and gracefully degrades when unavailable/blocked.
4. Verify refresh/reopen and profile switching with real browser storage.
5. Verify offline play with external network disabled.
6. Record device/browser versions, screenshots, console errors, and failed steps.

**Acceptance**
- Critical controls are reachable and usable.
- Audio failure never blocks gameplay.
- No layout overlap or touch dead zone blocks progression.
- Eight chapters and Boss encounters work on supported acceptance devices.
- Runtime does not require external network.

**Dependencies:** P0-A, P1-A, P0-B.

## P2 — Performance, content infrastructure, and maintainability

**Status:** Pending — historical build notes mentioned chunk-size warnings; current metrics and remaining experience gaps have not been revalidated locally.

**Work**
1. Record production entry and lazy-loaded chunk sizes; measure first-load and chapter transitions on target Mac/iPad.
2. Profile long tasks, avoidable re-renders, expensive scene work, and unnecessary asset loading; optimize only where measurements justify it.
3. Review unclear ownership, circular dependencies, duplicate state, and abstractions that no longer justify their cost.
4. Review Git history for slow/repeated PR work, recurring regressions, and rollbacks; convert verified root causes into focused tests or small validation tools.
5. Evaluate one consistent JSON Schema validation boundary with useful failure messages; avoid duplicated runtime validation scattered across modules.
6. Design and verify learning-evidence export, backup, and restore as needed for family data safety; do not make cloud services a prerequisite.
7. Review Chinese open-response rubric readability, length thresholds, and self-assessment boundaries with a Grade 5 learner.
8. Improve Boss phase transitions, readable attack feedback, and victory presentation without moving learning rules into the battle UI.
9. Expand Boss question variant rotation where repeat encounters still expose too few meaningful alternatives.
10. Complete NPC interaction, item pickup, commission completion, and chapter-transition audio feedback; balance music/SFX on real devices.

**Acceptance**
- Performance measurements include environment details and before/after evidence for each optimization.
- Content schema validation has one clear owner and useful failure messages.
- Backup/export behavior respects learner/device ownership boundaries.
- Rubrics are understandable and do not imply automatic semantic scoring.
- Boss/audio presentation preserves state-machine, assessment, and accessibility invariants.
- No arbitrary warning-threshold increase or speculative framework is introduced.
- Architecture remains understandable to a new engineer.

**Dependencies:** P0-A and stable local build; device-dependent visual/audio work follows P1-E.

## P3 — Future expansion (not current release blockers)

- Complete English listening/speaking and learner-led expression.
- Grade 6 campaign, then Grades 1–4.
- Optional historical textbook packs.
- Poet Lecture Hall expansion using shared Learning Engine.
- Teacher lesson-plan ingestion with provenance/licensing checks, review, and approved offline-pack export.
- School/classroom mode and backend only when a real pilot requirement exists.

Each future capability must support the mission, preserve offline family runtime, have a clear data/security model and acceptance criteria, and avoid a parallel learning engine.

## 4. Dependency overview

~~~mermaid
flowchart TD
  A[P0-A: Local baseline] --> B[P0-B: State invariants]
  B --> C[P1-A: Eight-chapter playthrough]
  B --> D[P1-B: Teaching audit]
  D --> E[P1-C: Boss validity]
  F[P1-D: Textbook provenance] --> D
  C --> G[P1-E: Device/offline acceptance]
  E --> G
  G --> H[P2: Performance and maintainability]
  H --> I[P3: Future expansion]
~~~

Textbook provenance can proceed in parallel with technical baseline work. Performance optimization follows stable build and measurement evidence.

## 5. Immediate execution order

1. Synchronize and run local validation on feature/learning-world-gameplay-upgrade; capture exact commit and results.
2. Fix verified P0 failures in settlement, restoration, profile isolation, or progression.
3. Complete a fresh-save eight-chapter playthrough and record every handoff/Boss gate.
4. Build the 150-objective teaching audit matrix and prioritize defects blocking first teaching or transfer.
5. Audit Boss item validity using application/transfer rubrics.
6. Verify textbook sources and retain provisional status where needed.
7. Run Mac/iPad/offline acceptance.
8. Establish performance baseline and address measured bottlenecks.

## 6. Decision and progress log

| Date | Decision / change | Evidence | Status |
|---|---|---|---|
| 2026-12-31 | Use feature/learning-world-gameplay-upgrade as documented acceptance baseline | docs/LOCAL_ACCEPTANCE.md, commit 353ffe8, remote HEAD 60dc7c1 | Project decision confirmed; local sync pending |
| 2026-12-31 | Do not treat main or PR #1 as current acceptance target | Remote branch and PR metadata; PR #1 targets old foundation branch | Remote metadata verified |
| 2026-12-31 | Use inspected JSON counts: 636 ordinary exercises and 760 Boss items | Parsed content JSON | Verified snapshot; derived docs need reconciliation |
| 2026-12-31 | Keep textbook provenance and learning effectiveness unverified until evidence exists | Curriculum source metadata; no learner outcome baseline | Pending verification |

Update this log for material decisions and roadmap status changes, not routine commits.
