export type CurriculumSubject = "chinese" | "math" | "english";
export type CurriculumSourceMode = "textbook" | "competency";

export interface CurriculumKnowledgePoint {
  id: string;
  title: string;
  sourceStatus: "verified" | "provisional" | "pending";
}

export interface CurriculumUnit {
  id: string;
  sourceStatus: "verified" | "provisional" | "pending";
  knowledgePoints: CurriculumKnowledgePoint[];
}

export interface LanguageObjective {
  id: string;
  domain: string;
  title: string;
  description: string;
}

export interface CurriculumSubjectMap {
  id: CurriculumSubject;
  sourceMode?: CurriculumSourceMode;
  verification: "verified" | "partial" | "pending";
  units: CurriculumUnit[];
  languageObjectives?: LanguageObjective[];
}

export interface CurriculumMap {
  subjects: CurriculumSubjectMap[];
}

export interface CampaignQuest {
  id: string;
  subject: CurriculumSubject | "integrated";
  sourceUnitIds?: string[];
  sourceKnowledgePointIds?: string[];
  sourceLanguageObjectiveIds?: string[];
  activityObjectiveIds?: string[];
  masteryGate?: boolean;
}

export interface Campaign {
  chapters: Array<{ id: string; quests: CampaignQuest[] }>;
}

export interface CoverageIssue {
  code:
    | "SUBJECT_NOT_VERIFIED"
    | "EMPTY_SUBJECT"
    | "UNIT_WITHOUT_QUEST"
    | "UNIT_SOURCE_NOT_VERIFIED"
    | "KNOWLEDGE_POINT_WITHOUT_QUEST"
    | "UNKNOWN_UNIT_REFERENCE"
    | "UNKNOWN_KNOWLEDGE_POINT_REFERENCE"
    | "SUBJECT_MISMATCH"
    | "DUPLICATE_UNIT_ID"
    | "DUPLICATE_QUEST_ID"
    | "DUPLICATE_KNOWLEDGE_POINT_ID"
    | "KNOWLEDGE_POINT_SOURCE_NOT_VERIFIED"
    | "QUEST_WITHOUT_MASTERY_GATE"
    | "LANGUAGE_OBJECTIVE_WITHOUT_QUEST"
    | "UNKNOWN_LANGUAGE_OBJECTIVE_REFERENCE"
    | "DUPLICATE_LANGUAGE_OBJECTIVE_ID"
    | "SUBJECT_SOURCE_MODE_MISMATCH"
    | "UNKNOWN_ACTIVITY_OBJECTIVE_REFERENCE"
    | "DUPLICATE_ACTIVITY_OBJECTIVE_ID"
    | "ACTIVITY_OBJECTIVE_SOURCE_MISMATCH";
  subject?: CurriculumSubject;
  id?: string;
  questId?: string;
  message: string;
}

export interface CoverageReport {
  ready: boolean;
  totalUnits: number;
  linkedUnits: number;
  totalKnowledgePoints: number;
  linkedKnowledgePoints: number;
  subjects: Record<CurriculumSubject, {
    totalUnits: number;
    linkedUnits: number;
    totalKnowledgePoints: number;
    linkedKnowledgePoints: number;
    verification: "verified" | "partial" | "pending";
    sourceMode: CurriculumSourceMode;
  }>;
  issues: CoverageIssue[];
}

const SUBJECTS: CurriculumSubject[] = ["chinese", "math", "english"];

function unique(values: string[]): string[] {
  return [...new Set(values)].sort();
}

function sameIds(left: string[], right: string[]): boolean {
  return unique(left).join("\\0") === unique(right).join("\\0");
}

export function buildCurriculumCoverage(
  curriculum: CurriculumMap,
  campaign: Campaign,
): CoverageReport {
  const quests = campaign.chapters.flatMap((chapter) => chapter.quests);
  const issues: CoverageIssue[] = [];
  const unitOwners = new Map<string, CurriculumSubject>();
  const pointOwners = new Map<string, CurriculumSubject>();
  const objectiveOwners = new Map<string, CurriculumSubject>();
  const activityOwners = new Map<string, CurriculumSubject>();
  const unitLinks = new Set<string>();
  const pointLinks = new Set<string>();
  const objectiveLinks = new Set<string>();
  const questIds = new Set<string>();

  for (const subject of curriculum.subjects) {
    const mode = subject.sourceMode ?? (subject.id === "english" ? "competency" : "textbook");
    if ((mode === "competency") !== (subject.id === "english")) {
      issues.push({
        code: "SUBJECT_SOURCE_MODE_MISMATCH",
        subject: subject.id,
        message: `${subject.id} 的课程来源模式与学科策略不一致`,
      });
    }

    for (const unit of subject.units ?? []) {
      if (unitOwners.has(unit.id)) {
        issues.push({
          code: "DUPLICATE_UNIT_ID",
          subject: subject.id,
          id: unit.id,
          message: `重复的单元 ID：${unit.id}`,
        });
      }
      unitOwners.set(unit.id, subject.id);
      if (unit.sourceStatus !== "verified") {
        issues.push({
          code: "UNIT_SOURCE_NOT_VERIFIED",
          subject: subject.id,
          id: unit.id,
          message: `课程单元来源尚未核验：${unit.id}`,
        });
      }

      for (const point of unit.knowledgePoints ?? []) {
        if (pointOwners.has(point.id) || objectiveOwners.has(point.id)) {
          issues.push({
            code: "DUPLICATE_KNOWLEDGE_POINT_ID",
            subject: subject.id,
            id: point.id,
            message: `重复的课程目标 ID：${point.id}`,
          });
        }
        pointOwners.set(point.id, subject.id);
        activityOwners.set(point.id, subject.id);
        if (point.sourceStatus !== "verified") {
          issues.push({
            code: "KNOWLEDGE_POINT_SOURCE_NOT_VERIFIED",
            subject: subject.id,
            id: point.id,
            message: `知识点来源尚未核验：${point.id}`,
          });
        }
      }
    }

    for (const objective of subject.languageObjectives ?? []) {
      if (objectiveOwners.has(objective.id) || pointOwners.has(objective.id)) {
        issues.push({
          code: "DUPLICATE_LANGUAGE_OBJECTIVE_ID",
          subject: subject.id,
          id: objective.id,
          message: `重复的能力目标 ID：${objective.id}`,
        });
      }
      objectiveOwners.set(objective.id, subject.id);
      activityOwners.set(objective.id, subject.id);
    }
  }

  const validateReferences = (
    ids: string[],
    owners: Map<string, CurriculumSubject>,
    links: Set<string>,
    unknownCode: CoverageIssue["code"],
    label: string,
    quest: CampaignQuest,
    requireMasteryGate = true,
  ) => {
    for (const id of ids) {
      const owner = owners.get(id);
      if (!owner) {
        issues.push({
          code: unknownCode,
          id,
          questId: quest.id,
          message: `任务引用了不存在的${label}：${id}`,
        });
        continue;
      }

      if (quest.subject !== "integrated" && quest.subject !== owner) {
        issues.push({
          code: "SUBJECT_MISMATCH",
          subject: owner,
          id,
          questId: quest.id,
          message: `任务学科与${label}学科不一致：${quest.id} → ${id}`,
        });
        continue;
      }

      links.add(id);
      if (requireMasteryGate && !quest.masteryGate) {
        issues.push({
          code: "QUEST_WITHOUT_MASTERY_GATE",
          subject: owner,
          id,
          questId: quest.id,
          message: `学习目标关联任务没有掌握门槛：${quest.id}`,
        });
      }
    }
  };

  for (const quest of quests) {
    if (questIds.has(quest.id)) {
      issues.push({
        code: "DUPLICATE_QUEST_ID",
        questId: quest.id,
        message: `重复的主线任务 ID：${quest.id}`,
      });
    }
    questIds.add(quest.id);

    const sourceObjectiveIds = [
      ...(quest.sourceKnowledgePointIds ?? []),
      ...(quest.sourceLanguageObjectiveIds ?? []),
    ];
    const activityObjectiveIds = quest.activityObjectiveIds ?? sourceObjectiveIds;

    if (new Set(activityObjectiveIds).size !== activityObjectiveIds.length) {
      issues.push({
        code: "DUPLICATE_ACTIVITY_OBJECTIVE_ID",
        questId: quest.id,
        message: `任务包含重复的活动目标 ID：${quest.id}`,
      });
    }

    if (!sameIds(activityObjectiveIds, sourceObjectiveIds)) {
      issues.push({
        code: "ACTIVITY_OBJECTIVE_SOURCE_MISMATCH",
        questId: quest.id,
        message: `任务活动目标与课程来源目标不一致：${quest.id}`,
      });
    }

    validateReferences(
      quest.sourceUnitIds ?? [],
      unitOwners,
      unitLinks,
      "UNKNOWN_UNIT_REFERENCE",
      "课程单元",
      quest,
    );
    validateReferences(
      quest.sourceKnowledgePointIds ?? [],
      pointOwners,
      pointLinks,
      "UNKNOWN_KNOWLEDGE_POINT_REFERENCE",
      "知识点",
      quest,
    );
    validateReferences(
      quest.sourceLanguageObjectiveIds ?? [],
      objectiveOwners,
      objectiveLinks,
      "UNKNOWN_LANGUAGE_OBJECTIVE_REFERENCE",
      "英语能力目标",
      quest,
    );
    validateReferences(
      activityObjectiveIds,
      activityOwners,
      new Set<string>(),
      "UNKNOWN_ACTIVITY_OBJECTIVE_REFERENCE",
      "活动目标",
      quest,
      false,
    );
  }

  let totalUnits = 0;
  let linkedUnits = 0;
  let totalKnowledgePoints = 0;
  let linkedKnowledgePoints = 0;
  const subjects = {} as CoverageReport["subjects"];

  for (const id of SUBJECTS) {
    const subject = curriculum.subjects.find((item) => item.id === id);
    const mode = subject?.sourceMode ?? (id === "english" ? "competency" : "textbook");
    const verification = subject?.verification ?? "pending";
    const units = subject?.units ?? [];
    const points = units.flatMap((unit) => unit.knowledgePoints ?? []);
    const objectives = subject?.languageObjectives ?? [];
    const items = mode === "competency" ? objectives : points;
    const linked = mode === "competency"
      ? objectives.filter((objective) => objectiveLinks.has(objective.id))
      : points.filter((point) => pointLinks.has(point.id));
    const linkedUnitCount = units.filter((unit) => unitLinks.has(unit.id)).length;

    totalUnits += units.length;
    linkedUnits += linkedUnitCount;
    totalKnowledgePoints += items.length;
    linkedKnowledgePoints += linked.length;
    subjects[id] = {
      totalUnits: units.length,
      linkedUnits: linkedUnitCount,
      totalKnowledgePoints: items.length,
      linkedKnowledgePoints: linked.length,
      verification,
      sourceMode: mode,
    };

    if (mode === "textbook" && verification !== "verified") {
      issues.push({
        code: "SUBJECT_NOT_VERIFIED",
        subject: id,
        message: `${id} 教材来源尚未完成核验`,
      });
    }
    if (mode === "textbook" && (!units.length || !points.length)) {
      issues.push({
        code: "EMPTY_SUBJECT",
        subject: id,
        message: `${id} 尚无可验收的教材知识点`,
      });
    }
    if (mode === "competency" && !objectives.length) {
      issues.push({
        code: "EMPTY_SUBJECT",
        subject: id,
        message: `${id} 尚无可验收的能力目标`,
      });
    }

    for (const unit of units) {
      if (!unitLinks.has(unit.id)) {
        issues.push({
          code: "UNIT_WITHOUT_QUEST",
          subject: id,
          id: unit.id,
          message: `课程单元尚未关联主线任务：${unit.id}`,
        });
      }
      for (const point of unit.knowledgePoints ?? []) {
        if (!pointLinks.has(point.id)) {
          issues.push({
            code: "KNOWLEDGE_POINT_WITHOUT_QUEST",
            subject: id,
            id: point.id,
            message: `知识点尚未关联主线任务：${point.id}`,
          });
        }
      }
    }

    for (const objective of objectives) {
      if (!objectiveLinks.has(objective.id)) {
        issues.push({
          code: "LANGUAGE_OBJECTIVE_WITHOUT_QUEST",
          subject: id,
          id: objective.id,
          message: `英语能力目标尚未关联主线任务：${objective.id}`,
        });
      }
    }
  }

  return {
    ready: issues.length === 0,
    totalUnits,
    linkedUnits,
    totalKnowledgePoints,
    linkedKnowledgePoints,
    subjects,
    issues,
  };
}
