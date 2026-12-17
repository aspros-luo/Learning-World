import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {describe,expect,it} from "vitest";
import {buildCurriculumCoverage} from "./coverage";
import type {Campaign,CurriculumMap} from "./coverage";
const curriculum=JSON.parse(readFileSync(resolve(process.cwd(),"src/game/content/curriculum/grade-5.json"),"utf8")) as CurriculumMap;
const campaign=JSON.parse(readFileSync(resolve(process.cwd(),"src/game/content/campaigns/grade-5-main.json"),"utf8")) as Campaign;
const starterExercises=JSON.parse(readFileSync(resolve(process.cwd(),"src/game/learning/grade-5-starter.json"),"utf8")).exercises as Array<{id:string;objectiveId:string;phase:string;context:string;hint?:string;explanation?:string;answer:{kind:string;accepted:string[]};responseRubric?:{minimumCharacters:number;criteria:Array<{id:string;label:string}>;exemplar:string}}>;
const knowledgeCards=JSON.parse(readFileSync(resolve(process.cwd(),"src/game/learning/grade-5-knowledge-cards.json"),"utf8")).cards as Array<{objectiveId:string;title:string;summary:string;example:string}>;
describe("Grade 5 production curriculum coverage",()=>{
 it("maps every current Chinese and Math knowledge point and English competency objective to a mainline quest",()=>{
  const r=buildCurriculumCoverage(curriculum,campaign);
  expect(r.totalUnits).toBe(33);
  expect(r.linkedUnits).toBe(33);
  expect(r.totalKnowledgePoints).toBe(150);
  expect(r.linkedKnowledgePoints).toBe(150);
  expect(r.issues.filter(x=>["UNKNOWN_UNIT_REFERENCE","UNKNOWN_KNOWLEDGE_POINT_REFERENCE","UNKNOWN_LANGUAGE_OBJECTIVE_REFERENCE","SUBJECT_MISMATCH","DUPLICATE_KNOWLEDGE_POINT_ID","DUPLICATE_LANGUAGE_OBJECTIVE_ID","QUEST_WITHOUT_MASTERY_GATE","SUBJECT_SOURCE_MODE_MISMATCH","DUPLICATE_UNIT_ID","DUPLICATE_QUEST_ID","UNKNOWN_ACTIVITY_OBJECTIVE_REFERENCE","DUPLICATE_ACTIVITY_OBJECTIVE_ID","ACTIVITY_OBJECTIVE_SOURCE_MISMATCH","UNIT_WITHOUT_QUEST","KNOWLEDGE_POINT_WITHOUT_QUEST","LANGUAGE_OBJECTIVE_WITHOUT_QUEST"].includes(x.code))).toEqual([]);
 });
 it("teaches, practices, gives feedback, and transfers every one of the 150 objectives",()=>{
  const objectiveIds=new Set(curriculum.subjects.flatMap(subject=>[
   ...subject.units.flatMap(unit=>unit.knowledgePoints.map(point=>point.id)),
   ...(subject.languageObjectives??[]).map(objective=>objective.id),
  ]));
  expect(objectiveIds.size).toBe(150);
  expect(knowledgeCards).toHaveLength(150);
  for(const id of objectiveIds){
   const items=starterExercises.filter(exercise=>exercise.objectiveId===id);
   expect(items.map(exercise=>exercise.phase).sort(),id).toEqual(["apply","review","transfer","understand"]);
   expect(new Set(items.map(exercise=>exercise.context)).size,id).toBe(4);
   expect(items.every(exercise=>exercise.hint&&exercise.explanation),id).toBe(true);
   expect(knowledgeCards.find(card=>card.objectiveId===id)?.example,id).toBeTruthy();
  }
 });
 it("requires complete self-review rubrics for every open-ended mainline response",()=>{
  const openResponses=starterExercises.filter(exercise=>exercise.answer.kind==="text"&&exercise.answer.accepted.length===0);
  expect(openResponses.length).toBeGreaterThan(0);
  expect(openResponses.every(exercise=>!!exercise.responseRubric)).toBe(true);
  for(const exercise of openResponses){
   const rubric=exercise.responseRubric!;
   expect(rubric.minimumCharacters,exercise.id).toBeGreaterThanOrEqual(15);
   expect(rubric.criteria.length,exercise.id).toBeGreaterThanOrEqual(3);
   expect(new Set(rubric.criteria.map(item=>item.id)).size,exercise.id).toBe(rubric.criteria.length);
   expect(rubric.criteria.every(item=>item.label.trim().length>0),exercise.id).toBe(true);
   expect(rubric.exemplar.trim().length,exercise.id).toBeGreaterThan(0);
  }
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
