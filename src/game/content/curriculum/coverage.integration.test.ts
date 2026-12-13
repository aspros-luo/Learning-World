import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildCurriculumCoverage } from "./coverage";
import type { Campaign, CurriculumMap } from "./coverage";

const curriculum = JSON.parse(
  readFileSync(new URL("./grade-5.json", import.meta.url), "utf8"),
) as CurriculumMap;
const campaign = JSON.parse(
  readFileSync(new URL("../campaigns/grade-5-main.json", import.meta.url), "utf8"),
) as Campaign;

describe("Grade 5 production curriculum coverage", () => {
  it("maps every currently declared unit and knowledge point to a subject-matched quest with a mastery gate", () => {
    const report = buildCurriculumCoverage(curriculum, campaign);

    expect(report.totalUnits).toBeGreaterThan(0);
    expect(report.totalKnowledgePoints).toBeGreaterThan(0);
    expect(report.linkedUnits).toBe(report.totalUnits);
    expect(report.linkedKnowledgePoints).toBe(report.totalKnowledgePoints);

    const structuralErrors = report.issues.filter((issue) =>
      [
        "UNIT_WITHOUT_QUEST",
        "KNOWLEDGE_POINT_WITHOUT_QUEST",
        "UNKNOWN_UNIT_REFERENCE",
        "UNKNOWN_KNOWLEDGE_POINT_REFERENCE",
        "SUBJECT_MISMATCH",
        "DUPLICATE_KNOWLEDGE_POINT_ID",
        "QUEST_WITHOUT_MASTERY_GATE",
      ].includes(issue.code),
    );
    expect(structuralErrors).toEqual([]);
  });

  it("does not declare the campaign ready while textbook evidence and a subject map are incomplete", () => {
    const report = buildCurriculumCoverage(curriculum, campaign);

    expect(report.ready).toBe(false);
    expect(report.subjects.english.totalKnowledgePoints).toBe(0);
    expect(report.issues.map((issue) => issue.code)).toContain("SUBJECT_NOT_VERIFIED");
    expect(report.issues.map((issue) => issue.code)).toContain("EMPTY_SUBJECT");
  });
});
