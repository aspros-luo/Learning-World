import lesson from "./min-nong-qi-er.json";
import type { PoemLesson } from "./types";
export const poetLessons: PoemLesson[] = [lesson as PoemLesson];
export function getPoemLesson(id: string): PoemLesson | undefined {
 return poetLessons.find((item) => item.id === id);
}