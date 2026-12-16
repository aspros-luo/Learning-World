export type SolidViewDirection = "front" | "left" | "top";
export type SolidViewVariant = "a" | "b";

export function getSolidViewStacks(objectiveId: string, variant: SolidViewVariant = "a"): number[][] {
  if (objectiveId === "ma5-u9-kp01") return [[2, 1, 2], [2, 0, 0]];
  if (objectiveId === "ma5-u9-kp03") {
    return variant === "a" ? [[2, 0], [0, 2]] : [[0, 2], [2, 0]];
  }
  return [[2, 1], [1, 0]];
}

export function getSolidViewHeights(stacks: number[][], direction: Exclude<SolidViewDirection, "top">): number[] {
  if (direction === "front") {
    const columns = stacks[0]?.length ?? 0;
    return Array.from({ length: columns }, (_, column) =>
      Math.max(0, ...stacks.map((row) => row[column] ?? 0)),
    );
  }
  return stacks.map((row) => Math.max(0, ...row));
}

export function getSolidViewOccupancy(stacks: number[][]): boolean[][] {
  return stacks.map((row) => row.map((height) => height > 0));
}
