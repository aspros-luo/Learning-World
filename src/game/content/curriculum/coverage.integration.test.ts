import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {describe,expect,it} from "vitest";
import {buildCurriculumCoverage} from "./coverage";
import type {Campaign,CurriculumMap} from "./coverage";
const curriculum=JSON.parse(readFileSync(resolve(process.cwd(),"src/game/content/curriculum/grade-5.json"),"utf8")) as CurriculumMap;
const campaign=JSON.parse(readFileSync(resolve(process.cwd(),"src/game/content/campaigns/grade-5-main.json"),"utf8")) as Campaign;
describe("Grade 5 production curriculum coverage",()=>{
it("keeps the currently authored first-semester content linked and exposes all second-semester gaps",()=>{
 const r=buildCurriculumCoverage(curriculum,campaign);
 expect(r.totalUnits).toBe(33);
 expect(r.linkedUnits).toBe(17);
 expect(r.totalKnowledgePoints).toBe(150);
 expect(r.linkedKnowledgePoints).toBe(74);
 expect(r.issues.filter(x=>["UNKNOWN_UNIT_REFERENCE","UNKNOWN_KNOWLEDGE_POINT_REFERENCE","UNKNOWN_LANGUAGE_OBJECTIVE_REFERENCE","SUBJECT_MISMATCH","DUPLICATE_KNOWLEDGE_POINT_ID","DUPLICATE_LANGUAGE_OBJECTIVE_ID","QUEST_WITHOUT_MASTERY_GATE","SUBJECT_SOURCE_MODE_MISMATCH"].includes(x.code))).toEqual([]);
 expect(r.issues.filter(x=>x.code==="UNIT_WITHOUT_QUEST")).toHaveLength(16);
 expect(r.issues.filter(x=>x.code==="KNOWLEDGE_POINT_WITHOUT_QUEST")).toHaveLength(76);
});
it("blocks release until second-semester content and textbook evidence are completed",()=>{
 const r=buildCurriculumCoverage(curriculum,campaign);
 expect(r.ready).toBe(false);
 expect(r.subjects.chinese.totalKnowledgePoints).toBe(69);
 expect(r.subjects.math.totalKnowledgePoints).toBe(75);
 expect(r.subjects.english.totalKnowledgePoints).toBe(6);
 expect(r.subjects.english.linkedKnowledgePoints).toBe(6);
 expect(r.issues.filter(x=>x.code==="SUBJECT_NOT_VERIFIED").map(x=>x.subject).sort()).toEqual(["chinese","math"]);
 expect(r.issues.some(x=>x.code==="EMPTY_SUBJECT"&&x.subject==="english")).toBe(false);
});
});
