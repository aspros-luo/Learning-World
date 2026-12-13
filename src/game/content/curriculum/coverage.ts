export type CurriculumSubject = "chinese" | "math" | "english";

export interface CurriculumKnowledgePoint {
  id: string;
  title: string;
  sourceStatus: "verified" | "provisional" | "pending";
}

export interface CurriculumUnit {
  id: string;
  knowledgePoints: CurriculumKnowledgePoint[];
}

export interface CurriculumSubjectMap {
  id: CurriculumSubject;
  verification: "verified" | "partial" | "pending";
  units: CurriculumUnit[];
}

export interface CurriculumMap {
  subjects: CurriculumSubjectMap[];
}

export interface CampaignQuest {
  id: string;
  subject: CurriculumSubject | "integrated";
  sourceUnitIds?: string[];
  sourceKnowledgePointIds?: string[];
  masteryGate?: boolean;
}

export interface Campaign {
  chapters: Array<{ quests: CampaignQuest[] }>;
}

export interface CoverageIssue {
  code:
    | "SUBJECT_NOT_VERIFIED"
    | "EMPTY_SUBJECT"
    | "UNIT_WITHOUT_QUEST"
    | "KNOWLEDGE_POINT_WITHOUT_QUEST"
    | "UNKNOWN_UNIT_REFERENCE"
    | "UNKNOWN_KNOWLEDGE_POINT_REFERENCE"
    | "SUBJECT_MISMATCH"
    | "DUPLICATE_KNOWLEDGE_POINT_ID"
    | "QUEST_WITHOUT_MASTERY_GATE";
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
  }>;
  issues: CoverageIssue[];
}

const SUBJECTS: CurriculumSubject[] = ["chinese", "math", "english"];

export function buildCurriculumCoverage(
  curriculum: CurriculumMap,
  campaign: Campaign,
): CoverageReport {
  const quests = campaign.chapters.flatMap((chapter) => chapter.quests);
  const issues: CoverageIssue[] = [];
  const reportSubjects = {} as CoverageReport["subjects"];
  const unitOwners = new Map<string, CurriculumSubject>();
  const pointOwners = new Map<string, CurriculumSubject>();
  const unitQuestLinks = new Set<string>();
  const pointQuestLinks = new Set<string>();

  for (const subject of curriculum.subjects) {
    for (const unit of subject.units) {
      if (unitOwners.has(unit.id)) {
        issues.push({
          code: "DUPLICATE_KNOWLEDGE_POINT_ID",
          subject: subject.id,
          id: unit.id,
          message: `重复的课程单元 ID：${unit.id}`,
        });
      }
      unitOwners.set(unit.id, subject.id);
      for (const point of unit.knowledgePoints) {
        if (pointOwners.has(point.id)) {
          issues.push({
            code: "DUPLICATE_KNOWLEDGE_POINT_ID",
            subject: subject.id,
            id: point.id,
            message: `重复的知识点 ID：${point.id}`,
          });
        }
        pointOwners.set(point.id, subject.id);
      }
    }
  }

  for (const quest of quests) {
    for (const unitId of quest.sourceUnitIds ?? []) {
      const owner = unitOwners.get(unitId);
      if (!owner) {
        issues.push({
          code: "UNKNOWN_UNIT_REFERENCE",
          id: unitId,
          questId: quest.id,
          message: `任务引用了不存在的课程单元：${unitId}`,
        });
      } else if (quest.subject !== owner) {
        issues.push({
          code: "SUBJECT_MISMATCH",
          subject: owner,
          id: unitId,
          questId: quest.id,
          message: `任务学科与课程单元学科不一致：${quest.id} → ${unitId}`,
        });
      } else {
        unitQuestLinks.add(unitId);
      }
    }

    for (const pointId of quest.sourceKnowledgePointIds ?? []) {
      const owner = pointOwners.get(pointId);
      if (!owner) {
        issues.push({
          code: "UNKNOWN_KNOWLEDGE_POINT_REFERENCE",
          id: pointId,
          questId: quest.id,
          message: `任务引用了不存在的知识点：${pointId}`,
        });
      } else if (quest.subject !== owner) {
        issues.push({
          code: "SUBJECT_MISMATCH",
          subject: owner,
          id: pointId,
          questId: quest.id,
          message: `任务学科与知识点学科不一致：${quest.id} → ${pointId}`,
        });
      } else {
        pointQuestLinks.add(pointId);
        if (!quest.masteryGate) {
          issues.push({
            code: "QUEST_WITHOUT_MASTERY_GATE",
            subject: owner,
            id: pointId,
            questId: quest.id,
            message: `知识点关联任务没有掌握门槛：${quest.id}`,
          });
        }
      }
    }
  }

  let totalUnits = 0;
  let totalKnowledgePoints = 0;
  let linkedUnits = 0;
  let linkedKnowledgePoints = 0;

  for (const subjectId of SUBJECTS) {
    const subject = curriculum.subjects.find((item) => item.id === subjectId);
    const verification = subject?.verification ?? "pending";
    const units = subject?.units ?? [];
    const points = units.flatMap((unit) => unit.knowledgePoints);
    const subjectLinkedUnits = units.filter((unit) => unitQuestLinks.has(unit.id)).length;
    const subjectLinkedPoints = points.filter((point) => pointQuestLinks.has(point.id)).length;

    totalUnits += units.length;
    totalKnowledgePoints += points.length;
    linkedUnits += subjectLinkedUnits;
    linkedKnowledgePoints += subjectLinkedPoints;

    reportSubjects[subjectId] = {
      totalUnits: units.length,
      linkedUnits: subjectLinkedUnits,
      totalKnowledgePoints: points.length,
      linkedKnowledgePoints: subjectLinkedPoints,
      verification,
    };

    if (verification !== "verified") {
      issues.push({
        code: "SUBJECT_NOT_VERIFIED",
        subject: subjectId,
        message: `${subjectId} 教材来源尚未完成核验`,
      });
    }
    if (units.length === 0 || points.length === 0) {
      issues.push({
        code: "EMPTY_SUBJECT",
        subject: subjectId,
        message: `${subjectId} 尚无可验收的课程知识点`,
      });
    }
    for (const unit of units) {
      if (!unitQuestLinks.has(unit.id)) {
        issues.push({
          code: "UNIT_WITHOUT_QUEST",
          subject: subjectId,
          id: unit.id,
          message: `课程单元尚未关联主线任务：${unit.id}`,
        });
      }
      for (const point of unit.knowledgePoints) {
        if (!pointQuestLinks.has(point.id)) {
          issues.push({
            code: "KNOWLEDGE_POINT_WITHOUT_QUEST",
            subject: subjectId,
            id: point.id,
            message: `知识点尚未关联主线任务：${point.id}`,
          });
        }
      }
    }
  }

  return {
    ready: issues.length === 0,
    totalUnits,
    linkedUnits,
    totalKnowledgePoints,
    linkedKnowledgePoints,
    subjects: reportSubjects,
    issues,
  };
}
