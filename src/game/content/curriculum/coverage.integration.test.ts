import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {describe,expect,it} from "vitest";
import {buildCurriculumCoverage} from "./coverage";
import type {Campaign,CurriculumMap} from "./coverage";
const curriculum=JSON.parse(readFileSync(resolve(process.cwd(),"src/game/content/curriculum/grade-5.json"),"utf8")) as CurriculumMap;
const campaign=JSON.parse(readFileSync(resolve(process.cwd(),"src/game/content/campaigns/grade-5-main.json"),"utf8")) as Campaign;
describe("Grade 5 production curriculum coverage",()=>{
it("maps every declared textbook point and English objective to a subject-matched quest with a mastery gate",()=>{const r=buildCurriculumCoverage(curriculum,campaign);expect(r.totalUnits).toBeGreaterThan(0);expect(r.totalKnowledgePoints).toBeGreaterThan(0);expect(r.linkedUnits).toBe(r.totalUnits);expect(r.linkedKnowledgePoints).toBe(r.totalKnowledgePoints);expect(r.issues.filter(x=>["UNIT_WITHOUT_QUEST","KNOWLEDGE_POINT_WITHOUT_QUEST","LANGUAGE_OBJECTIVE_WITHOUT_QUEST","UNKNOWN_UNIT_REFERENCE","UNKNOWN_KNOWLEDGE_POINT_REFERENCE","UNKNOWN_LANGUAGE_OBJECTIVE_REFERENCE","SUBJECT_MISMATCH","DUPLICATE_KNOWLEDGE_POINT_ID","DUPLICATE_LANGUAGE_OBJECTIVE_ID","QUEST_WITHOUT_MASTERY_GATE","SUBJECT_SOURCE_MODE_MISMATCH"].includes(x.code))).toEqual([]);});
it("keeps the campaign unready until Chinese and Math textbook evidence is verified",()=>{const r=buildCurriculumCoverage(curriculum,campaign);expect(r.ready).toBe(false);expect(r.subjects.english.totalKnowledgePoints).toBe(6);expect(r.subjects.english.linkedKnowledgePoints).toBe(6);expect(r.issues.filter(x=>x.code==="SUBJECT_NOT_VERIFIED").map(x=>x.subject).sort()).toEqual(["chinese","math"]);expect(r.issues.some(x=>x.code==="EMPTY_SUBJECT"&&x.subject==="english")).toBe(false);});
});