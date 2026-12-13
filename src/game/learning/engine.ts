import type { AnswerSpec, Exercise, LearningAttempt, LearningPhase, LearningRecord, ObjectiveProgress, Subject } from "./types";
export const emptyLearningRecord:LearningRecord={schemaVersion:1,attempts:[],objectives:{}};
export function evaluateAnswer(spec:AnswerSpec,raw:string):boolean {
 const value=raw.trim();
 if(spec.kind==="number"){if(!value||!Number.isFinite(Number(value)))return false;return spec.accepted.some(n=>Math.abs(Number(value)-n)<=(spec.tolerance??0));}
 if(spec.kind==="choice")return spec.accepted.includes(value);
 const normalize=(s:string)=>spec.caseSensitive?s.trim():s.trim().toLocaleLowerCase();
 return spec.accepted.some(x=>normalize(x)===normalize(value));
}
export function createAttempt(exercise:Exercise,raw:string,at=Date.now()):LearningAttempt {
 return {id:`${exercise.id}:${at}:${Math.random().toString(36).slice(2,8)}`,exerciseId:exercise.id,objectiveId:exercise.objectiveId,subject:exercise.subject,phase:exercise.phase,correct:evaluateAnswer(exercise.answer,raw),answer:raw,attemptedAt:at,contextKey:exercise.context};
}
function emptyObjective(objectiveId:string,subject:Subject):ObjectiveProgress {
 return {objectiveId,subject,status:"new",attempts:0,correctAttempts:0,successfulPhases:[],distinctContexts:[],intervalDays:0,easeFactor:2.5,dueAt:null,lastAttemptAt:null,masteredAt:null};
}
export function recordAttempt(record:LearningRecord,attempt:LearningAttempt):LearningRecord {
 const previous=record.objectives[attempt.objectiveId]??emptyObjective(attempt.objectiveId,attempt.subject);
 const attempts=previous.attempts+1, correctAttempts=previous.correctAttempts+(attempt.correct?1:0);
 const successfulPhases=attempt.correct&&!previous.successfulPhases.includes(attempt.phase)?[...previous.successfulPhases,attempt.phase]:!attempt.correct&&attempt.phase==="review"?previous.successfulPhases.filter(p=>p!=="review"):previous.successfulPhases;
 const distinctContexts=attempt.correct&&!previous.distinctContexts.includes(attempt.contextKey)?[...previous.distinctContexts,attempt.contextKey]:previous.distinctContexts;
 const requiredPhases:LearningPhase[]=["understand","apply","transfer","review"];
 const phaseCoverage=requiredPhases.every(phase=>successfulPhases.includes(phase));
 // A correct response alone never grants mastery. Require all four phases and four distinct contexts.
 const candidateMastery=attempt.correct&&phaseCoverage&&distinctContexts.length>=4;
 const intervalDays=attempt.correct?Math.max(1,previous.intervalDays===0?1:Math.round(previous.intervalDays*previous.easeFactor)):1;
 const easeFactor=attempt.correct?Math.max(1.3,previous.easeFactor+0.1):Math.max(1.3,previous.easeFactor-0.2);
 const revokeMastery=!attempt.correct&&attempt.phase==="review"&&previous.status==="mastered";
 const status=candidateMastery?"mastered":revokeMastery?"learning":previous.status==="mastered"?"mastered":attempt.correct?"review":"learning";
 const masteredAt=candidateMastery?attempt.attemptedAt:revokeMastery?null:previous.masteredAt;
 const progress:ObjectiveProgress={...previous,status,attempts,correctAttempts,successfulPhases,distinctContexts,intervalDays,easeFactor,dueAt:attempt.attemptedAt+intervalDays*86400000,lastAttemptAt:attempt.attemptedAt,masteredAt};
 return {schemaVersion:1,attempts:[...record.attempts,attempt],objectives:{...record.objectives,[attempt.objectiveId]:progress}};
}
export function isReviewDue(progress:ObjectiveProgress,now=Date.now()):boolean{return progress.dueAt!==null&&progress.dueAt<=now;}
export function nextExercise(exercises:Exercise[],record:LearningRecord,subject?:Subject):Exercise|undefined {
 const candidates=exercises.filter(e=>!subject||e.subject===subject);
 return candidates.find(e=>e.phase!=="review"&&(!record.objectives[e.objectiveId]||!record.objectives[e.objectiveId]!.successfulPhases.includes(e.phase)))??candidates.find(e=>{const p=record.objectives[e.objectiveId];return e.phase==="review"&&!!p&&p.status!=="mastered"&&isReviewDue(p);});
}
