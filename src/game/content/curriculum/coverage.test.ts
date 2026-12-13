import { describe, expect, it } from "vitest";
import { buildCurriculumCoverage } from "./coverage";
import type { Campaign, CurriculumMap } from "./coverage";

const curriculum: CurriculumMap = {
  subjects: [
    {
      id: "chinese",
      verification: "verified",
      units: [{
        id: "zh-u1",
        knowledgePoints: [{ id: "zh-k1", title: "阅读理解", sourceStatus: "verified" }],
      }],
    },
    { id: "math", verification: "verified", units: [] },
    { id: "english", verification: "pending", units: [] },
  ],
};

const campaign: Campaign = {
  chapters: [{
    quests: [{
      id: "quest-zh",
      subject: "chinese",
      sourceUnitIds: ["zh-u1"],
      sourceKnowledgePointIds: ["zh-k1"],
      masteryGate: true,
    }],
  }],
};

describe("buildCurriculumCoverage", () => {
  it("reports point-level coverage and refuses readiness while a subject is unverified", () => {
    const report = buildCurriculumCoverage(curriculum, campaign);

    expect(report.totalKnowledgePoints).toBe(1);
    expect(report.linkedKnowledgePoints).toBe(1);
    expect(report.subjects.chinese.linkedKnowledgePoints).toBe(1);
    expect(report.ready).toBe(false);
    expect(report.issues.map((issue) => issue.code)).toContain("SUBJECT_NOT_VERIFIED");
    expect(report.issues.map((issue) => issue.code)).toContain("EMPTY_SUBJECT");
  });

  it("detects missing knowledge-point quest links", () => {
    const incomplete: Campaign = { chapters: [{ quests: [] }] };
    const report = buildCurriculumCoverage(curriculum, incomplete);

    expect(report.issues.map((issue) => issue.code)).toContain("KNOWLEDGE_POINT_WITHOUT_QUEST");
    expect(report.ready).toBe(false);
  });

  it("detects subject mismatches and missing mastery gates", () => {
    const invalid: Campaign = {
      chapters: [{
        quests: [{
          id: "wrong-quest",
          subject: "math",
          sourceUnitIds: ["zh-u1"],
          sourceKnowledgePointIds: ["zh-k1"],
          masteryGate: false,
        }],
      }],
    };
    const report = buildCurriculumCoverage(curriculum, invalid);

    expect(report.issues.filter((issue) => issue.code === "SUBJECT_MISMATCH")).toHaveLength(2);
  });
});
