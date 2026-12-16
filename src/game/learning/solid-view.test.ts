import { describe, expect, it } from "vitest";
import { getSolidViewHeights, getSolidViewOccupancy, getSolidViewStacks } from "./solid-view";

describe("solid-view learning model", () => {
  it("matches the first solid-view example's front, left, and top information", () => {
    const stacks = getSolidViewStacks("ma5-u9-kp01");
    expect(getSolidViewHeights(stacks, "front")).toEqual([2, 1, 2]);
    expect(getSolidViewHeights(stacks, "left")).toEqual([2, 2]);
    expect(getSolidViewOccupancy(stacks)).toEqual([[true, true, true], [true, false, false]]);
  });

  it("shows that the same front and left outlines can hide different arrangements", () => {
    const variantA = getSolidViewStacks("ma5-u9-kp03", "a");
    const variantB = getSolidViewStacks("ma5-u9-kp03", "b");
    expect(getSolidViewHeights(variantA, "front")).toEqual([2, 2]);
    expect(getSolidViewHeights(variantB, "front")).toEqual([2, 2]);
    expect(getSolidViewHeights(variantA, "left")).toEqual([2, 2]);
    expect(getSolidViewHeights(variantB, "left")).toEqual([2, 2]);
    expect(getSolidViewOccupancy(variantA)).not.toEqual(getSolidViewOccupancy(variantB));
  });

  it("keeps every projected height non-negative", () => {
    expect(getSolidViewHeights([[0, 0], [0, 0]], "front")).toEqual([0, 0]);
    expect(getSolidViewHeights([[0, 0], [0, 0]], "left")).toEqual([0, 0]);
  });
});
