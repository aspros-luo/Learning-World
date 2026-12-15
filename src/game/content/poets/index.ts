import lesson from "./min-nong-qi-er.json";
import shiEr from "./shi-er.json";
import tiLinAnDi from "./ti-lin-an-di.json";
import jiHaiZaShi from "./ji-hai-za-shi.json";
import shanJuQiuMing from "./shan-ju-qiu-ming.json";
import fengQiaoYeBo from "./feng-qiao-ye-bo.json";
import zaoChun from "./zao-chun-cheng-shui-bu.json";
import type { PoemLesson } from "./types";

export const poetLessons: PoemLesson[] = [
  lesson as PoemLesson,
  shiEr as PoemLesson,
  tiLinAnDi as PoemLesson,
  jiHaiZaShi as PoemLesson,
  shanJuQiuMing as PoemLesson,
  fengQiaoYeBo as PoemLesson,
  zaoChun as PoemLesson,
];

export function getPoemLesson(id: string): PoemLesson | undefined {
  return poetLessons.find((item) => item.id === id);
}
