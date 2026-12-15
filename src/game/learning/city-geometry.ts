export interface CityGeometryDimensions {
  base: number;
  height: number;
  upperBase: number;
  triangleHeight: number;
  gridSide: number;
  gridCount: number;
}

/** Pure area calculations used by the Chapter 3 measurement workbench. */
export function calculateCityArea(objectiveId: string, dimensions: CityGeometryDimensions): number | null {
  const { base, height, upperBase, triangleHeight, gridSide, gridCount } = dimensions;
  switch (objectiveId) {
    case "ma5-u6-kp01":
      return base * height;
    case "ma5-u6-kp02":
      return base * height / 2;
    case "ma5-u6-kp03":
      return (upperBase + base) * height / 2;
    case "ma5-u6-kp04":
      return base * height + base * triangleHeight / 2;
    case "ma5-u6-kp05":
      return gridSide * gridSide * gridCount;
    default:
      return null;
  }
}
