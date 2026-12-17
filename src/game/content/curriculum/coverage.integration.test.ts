import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {describe,expect,it} from "vitest";
import {buildCurriculumCoverage} from "./coverage";
import type {Campaign,CurriculumMap} from "./coverage";
const curriculum=JSON.parse(readFileSync(resolve(process.cwd(),"src/game/content/curriculum/grade-5.json"),"utf8")) as CurriculumMap;
const campaign=JSON.parse(readFileSync(resolve(process.cwd(),"src/game/content/campaigns/grade-5-main.json"),"utf8")) as Omit<Campaign, "chapters"> & { chapters: Array<{ id: string; title: string; quests: Campaign["chapters"][number]["quests"] }> };
describe("Grade 5 production curriculum coverage",()=>{
 it("maps every current Chinese and Math knowledge point and English competency objective to a mainline quest",()=>{
  const r=buildCurriculumCoverage(curriculum,campaign);
  expect(r.totalUnits).toBe(33);
  expect(r.linkedUnits).toBe(33);
  expect(r.totalKnowledgePoints).toBe(150);
  expect(r.linkedKnowledgePoints).toBe(150);
  expect(r.issues.filter(x=>["UNKNOWN_UNIT_REFERENCE","UNKNOWN_KNOWLEDGE_POINT_REFERENCE","UNKNOWN_LANGUAGE_OBJECTIVE_REFERENCE","SUBJECT_MISMATCH","DUPLICATE_KNOWLEDGE_POINT_ID","DUPLICATE_LANGUAGE_OBJECTIVE_ID","QUEST_WITHOUT_MASTERY_GATE","SUBJECT_SOURCE_MODE_MISMATCH","DUPLICATE_UNIT_ID","DUPLICATE_QUEST_ID","UNKNOWN_ACTIVITY_OBJECTIVE_REFERENCE","DUPLICATE_ACTIVITY_OBJECTIVE_ID","ACTIVITY_OBJECTIVE_SOURCE_MISMATCH","UNIT_WITHOUT_QUEST","KNOWLEDGE_POINT_WITHOUT_QUEST","LANGUAGE_OBJECTIVE_WITHOUT_QUEST"].includes(x.code))).toEqual([]);
 });
 it("keeps textbook evidence provisional and therefore blocks release readiness",()=>{
  const r=buildCurriculumCoverage(curriculum,campaign);
  expect(r.ready).toBe(false);
  expect(r.subjects.chinese.totalKnowledgePoints).toBe(69);
  expect(r.subjects.math.totalKnowledgePoints).toBe(75);
  expect(r.subjects.english.totalKnowledgePoints).toBe(6);
  expect(r.subjects.english.linkedKnowledgePoints).toBe(6);
  expect(r.issues.filter(x=>x.code==="SUBJECT_NOT_VERIFIED").map(x=>x.subject).sort()).toEqual(["chinese","math"]);
  expect(r.issues.filter(x=>x.code==="UNIT_SOURCE_NOT_VERIFIED")).toHaveLength(33);
  expect(r.issues.filter(x=>x.code==="KNOWLEDGE_POINT_SOURCE_NOT_VERIFIED")).toHaveLength(144);
 });
 it("adds 16 second-semester commissions across three narrative chapters",()=>{
  const chapters=campaign.chapters.filter(ch=>["ch6","ch7","ch8"].includes(ch.id));
  expect(chapters.map(ch=>ch.id)).toEqual(["ch6","ch7","ch8"]);
  expect(chapters.reduce((n,ch)=>n+ch.quests.length,0)).toBe(16);
  const mapped=chapters.flatMap(ch=>ch.quests);
  expect(mapped.every(q=>q.masteryGate&&q.sourceUnitIds?.length===1&&q.activityObjectiveIds?.length)).toBe(true);
  expect(new Set(mapped.flatMap(q=>q.activityObjectiveIds??[])).size).toBe(76);
 });
});
