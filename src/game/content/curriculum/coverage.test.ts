import { describe, expect, it } from "vitest";
import { buildCurriculumCoverage } from "./coverage";
import type { Campaign, CurriculumMap } from "./coverage";

const curriculum: CurriculumMap = {
  subjects: [
    {
      id: "chinese",
      sourceMode: "textbook",
      verification: "verified",
      units: [{
        id: "zh-u1",
        sourceStatus: "verified",
        knowledgePoints: [{ id: "zh-k1", title: "阅读", sourceStatus: "verified" }],
      }],
    },
    {
      id: "math",
      sourceMode: "textbook",
      verification: "verified",
      units: [{
        id: "ma-u1",
        sourceStatus: "verified",
        knowledgePoints: [{ id: "ma-k1", title: "计算", sourceStatus: "verified" }],
      }],
    },
    {
      id: "english",
      sourceMode: "competency",
      verification: "verified",
      units: [],
      languageObjectives: [{
        id: "en-o1",
        domain: "reading",
        title: "阅读",
        description: "理解简单信息。",
      }],
    },
  ],
};

const validCampaign: Campaign = {
  chapters: [{
    id: "test-chapter",
    quests: [
      {
        id: "zh-q1",
        subject: "chinese",
        sourceUnitIds: ["zh-u1"],
        sourceKnowledgePointIds: ["zh-k1"],
        activityObjectiveIds: ["zh-k1"],
        masteryGate: true,
      },
      {
        id: "ma-q1",
        subject: "math",
        sourceUnitIds: ["ma-u1"],
        sourceKnowledgePointIds: ["ma-k1"],
        activityObjectiveIds: ["ma-k1"],
        masteryGate: true,
      },
      {
        id: "en-q1",
        subject: "english",
        sourceLanguageObjectiveIds: ["en-o1"],
        activityObjectiveIds: ["en-o1"],
        masteryGate: true,
      },
    ],
  }],
};

describe("buildCurriculumCoverage", () => {
  it("accepts a fully verified campaign whose activity objectives match its curriculum sources", () => {
    const report = buildCurriculumCoverage(curriculum, validCampaign);
    expect(report.ready).toBe(true);
    expect(report.totalUnits).toBe(2);
    expect(report.linkedUnits).toBe(2);
    expect(report.totalKnowledgePoints).toBe(3);
    expect(report.linkedKnowledgePoints).toBe(3);
    expect(report.issues).toEqual([]);
  });

  it("blocks readiness when a textbook unit source is still provisional", () => {
    const provisional: CurriculumMap = {
      ...curriculum,
      subjects: curriculum.subjects.map((subject) => subject.id === "math"
        ? {
          ...subject,
          units: [{ ...subject.units[0]!, sourceStatus: "provisional" as const }],
        }
        : subject),
    };
    const report = buildCurriculumCoverage(provisional, validCampaign);
    expect(report.ready).toBe(false);
    expect(report.issues).toContainEqual(expect.objectContaining({
      code: "UNIT_SOURCE_NOT_VERIFIED",
      id: "ma-u1",
    }));
  });

  it("blocks readiness when an individual textbook objective is still provisional", () => {
    const provisional: CurriculumMap = {
      ...curriculum,
      subjects: curriculum.subjects.map((subject) => subject.id === "math"
        ? {
          ...subject,
          units: [{
            ...subject.units[0]!,
            knowledgePoints: [{
              ...subject.units[0]!.knowledgePoints[0]!,
              sourceStatus: "provisional" as const,
            }],
          }],
        }
        : subject),
    };
    const report = buildCurriculumCoverage(provisional, validCampaign);
    expect(report.ready).toBe(false);
    expect(report.issues).toContainEqual(expect.objectContaining({
      code: "KNOWLEDGE_POINT_SOURCE_NOT_VERIFIED",
      id: "ma-k1",
    }));
  });

  it("rejects an activity objective that differs from the quest curriculum source", () => {
    const campaign: Campaign = {
      chapters: [{
    id: "test-chapter",
        quests: [{
          ...validCampaign.chapters[0]!.quests[0]!,
          activityObjectiveIds: ["ma-k1"],
        }],
      }],
    };
    const report = buildCurriculumCoverage(curriculum, campaign);
    expect(report.issues.map((issue) => issue.code)).toContain("ACTIVITY_OBJECTIVE_SOURCE_MISMATCH");
    expect(report.issues).toContainEqual(expect.objectContaining({
      code: "SUBJECT_MISMATCH",
      id: "ma-k1",
      questId: "zh-q1",
    }));
  });

  it("rejects unknown and duplicate activity objective references", () => {
    const campaign: Campaign = {
      chapters: [{
    id: "test-chapter",
        quests: [{
          ...validCampaign.chapters[0]!.quests[0]!,
          activityObjectiveIds: ["zh-k1", "unknown", "zh-k1"],
        }],
      }],
    };
    const report = buildCurriculumCoverage(curriculum, campaign);
    expect(report.issues.map((issue) => issue.code)).toEqual(expect.arrayContaining([
      "ACTIVITY_OBJECTIVE_SOURCE_MISMATCH",
      "UNKNOWN_ACTIVITY_OBJECTIVE_REFERENCE",
      "DUPLICATE_ACTIVITY_OBJECTIVE_ID",
    ]));
  });

  it("rejects duplicate unit IDs with a unit-specific diagnostic", () => {
    const duplicated: CurriculumMap = {
      ...curriculum,
      subjects: curriculum.subjects.map((subject) => subject.id === "math"
        ? { ...subject, units: [{ ...subject.units[0]!, id: "zh-u1" }] }
        : subject),
    };
    const report = buildCurriculumCoverage(duplicated, validCampaign);
    expect(report.issues).toContainEqual(expect.objectContaining({
      code: "DUPLICATE_UNIT_ID",
      id: "zh-u1",
    }));
  });

  it("rejects duplicate campaign quest IDs because progress is keyed by quest ID", () => {
    const duplicated: Campaign = {
      chapters: [{
    id: "test-chapter",
        quests: [
          ...validCampaign.chapters[0]!.quests,
          { ...validCampaign.chapters[0]!.quests[0]!, id: "ma-q1" },
        ],
      }],
    };
    const report = buildCurriculumCoverage(curriculum, duplicated);
    expect(report.issues).toContainEqual(expect.objectContaining({
      code: "DUPLICATE_QUEST_ID",
      questId: "ma-q1",
    }));
  });

  it("allows an integrated quest to cover objectives from more than one subject", () => {
    const integrated: Campaign = {
      chapters: [{
    id: "test-chapter",
        quests: [{
          id: "integrated-q1",
          subject: "integrated",
          sourceKnowledgePointIds: ["zh-k1", "ma-k1"],
          activityObjectiveIds: ["zh-k1", "ma-k1"],
          masteryGate: true,
        }],
      }],
    };
    const report = buildCurriculumCoverage(curriculum, integrated);
    expect(report.issues.filter((issue) =>
      issue.code === "SUBJECT_MISMATCH" || issue.code === "ACTIVITY_OBJECTIVE_SOURCE_MISMATCH",
    )).toEqual([]);
  });
});
