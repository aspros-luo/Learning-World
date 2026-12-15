import { describe, expect, it } from "vitest";
import { poetLessons } from "./index";

describe("poet lesson content", () => {
  it("keeps the first lesson traceable and textbook mapping explicitly pending", () => {
    const lesson = poetLessons[0];
    expect(lesson).toBeDefined();
    expect(lesson?.title).toBe("悯农（其二）");
    expect(lesson?.poet.name).toBe("李绅");
    expect(lesson?.originalText).toHaveLength(4);
    expect(lesson?.sources.length).toBeGreaterThan(0);
    expect(lesson?.textbookMappings[0]?.status).toBe("pending");
  });

  it("keeps cross-disciplinary practice separate from the poem's historical content", () => {
    const challenge = poetLessons[0]?.challenges[0];
    expect(challenge?.answer).toBe(9);
    expect(36 / 4).toBe(challenge?.answer);
    expect(challenge?.explanation).toContain("不是诗句中真实发生的故事");
  });
  it("provides source-linked Grade 5 poems for the Heritage chapter", () => {
    const gradeFive = poetLessons.filter((lesson) => lesson.gradeBand === "5-6");
    expect(gradeFive).toHaveLength(6);
    for (const lesson of gradeFive) {
      expect(lesson.objectiveIds?.length).toBeGreaterThan(0);
      expect(lesson.sources.length).toBeGreaterThan(0);
      expect(lesson.textbookMappings.every((mapping) => mapping.grade === 5 && mapping.status === "pending")).toBe(true);
      expect(lesson.verification).toBe("textbook-mapping-pending");
    }
  });

});
