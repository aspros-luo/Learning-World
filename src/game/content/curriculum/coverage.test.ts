import {describe,expect,it} from "vitest";
import {buildCurriculumCoverage} from "./coverage";
import type {Campaign,CurriculumMap} from "./coverage";
const curriculum:CurriculumMap={subjects:[
{id:"chinese",sourceMode:"textbook",verification:"verified",units:[{id:"zh-u1",knowledgePoints:[{id:"zh-k1",title:"阅读",sourceStatus:"verified"}]}]},
{id:"math",sourceMode:"textbook",verification:"verified",units:[{id:"ma-u1",knowledgePoints:[{id:"ma-k1",title:"运算",sourceStatus:"verified"}]}]},
{id:"english",sourceMode:"competency",verification:"verified",units:[],languageObjectives:[{id:"en-dialogue",domain:"dialogue",title:"日常对话",description:"完成对话"}]}]};
const campaign:Campaign={chapters:[{quests:[
{id:"zh",subject:"chinese",sourceUnitIds:["zh-u1"],sourceKnowledgePointIds:["zh-k1"],masteryGate:true},
{id:"ma",subject:"math",sourceUnitIds:["ma-u1"],sourceKnowledgePointIds:["ma-k1"],masteryGate:true},
{id:"en",subject:"english",sourceLanguageObjectiveIds:["en-dialogue"],masteryGate:true}]}]};
describe("buildCurriculumCoverage",()=>{
it("validates textbook and competency subjects using their own source models",()=>{const r=buildCurriculumCoverage(curriculum,campaign);expect(r.ready).toBe(true);expect(r.subjects.english.sourceMode).toBe("competency");expect(r.subjects.english.linkedKnowledgePoints).toBe(1);});
it("does not require English textbook units or ISBN evidence",()=>{const r=buildCurriculumCoverage(curriculum,campaign);expect(r.issues.some(x=>x.subject==="english"&&["EMPTY_SUBJECT","SUBJECT_NOT_VERIFIED"].includes(x.code))).toBe(false);});
it("requires objective links and mastery gates",()=>{const r=buildCurriculumCoverage(curriculum,{chapters:[{quests:[{id:"en",subject:"english",sourceLanguageObjectiveIds:["en-dialogue"],masteryGate:false}]}]});expect(r.issues.map(x=>x.code)).toContain("QUEST_WITHOUT_MASTERY_GATE");expect(r.issues.map(x=>x.code)).not.toContain("LANGUAGE_OBJECTIVE_WITHOUT_QUEST");});
it("rejects cross-subject and unknown objective references",()=>{const r=buildCurriculumCoverage(curriculum,{chapters:[{quests:[{id:"bad",subject:"math",sourceLanguageObjectiveIds:["en-dialogue","missing"],masteryGate:true}]}]});expect(r.issues.map(x=>x.code)).toContain("SUBJECT_MISMATCH");expect(r.issues.map(x=>x.code)).toContain("UNKNOWN_LANGUAGE_OBJECTIVE_REFERENCE");});
});