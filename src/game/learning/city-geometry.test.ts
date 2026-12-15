import { describe, expect, it } from "vitest";
import { calculateCityArea } from "./city-geometry";

const dimensions = {
  base: 8,
  height: 5,
  upperBase: 4,
  triangleHeight: 3,
  gridSide: 1,
  gridCount: 18,
};

describe("City geometry workbench", () => {
  it("calculates the five Chapter 3 area models independently of the UI", () => {
    expect(calculateCityArea("ma5-u6-kp01", dimensions)).toBe(40);
    expect(calculateCityArea("ma5-u6-kp02", { ...dimensions, base: 10, height: 6 })).toBe(30);
    expect(calculateCityArea("ma5-u6-kp03", dimensions)).toBe(30);
    expect(calculateCityArea("ma5-u6-kp04", dimensions)).toBe(52);
    expect(calculateCityArea("ma5-u6-kp05", { ...dimensions, gridSide: 0.5, gridCount: 32 })).toBe(8);
  });

  it("returns no area for an objective outside the city geometry workbench", () => {
    expect(calculateCityArea("en5-reading", dimensions)).toBeNull();
  });
});
