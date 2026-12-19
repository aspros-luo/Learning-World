import {describe,expect,it} from "vitest";
import {createAttempt,emptyLearningRecord,evaluateAnswer,isReviewDue,nextExercise,canAttemptExercise,recordAttempt,getExercisesForQuest} from "./engine";
import type {Exercise} from "./types";
const exercise=(phase:Exercise["phase"],context:string):Exercise=>({id:`e-${phase}-${context}`,objectiveId:"ma-decimal-multiply",subject:"math",phase,context,prompt:"2.4 × 3 = ?",answer:{kind:"number",accepted:[7.2]},hint:"把2.4看作24个十分之一。",explanation:"24个十分之一乘3是72个十分之一，即7.2。"});
describe("learning engine",()=>{
it("checks numeric, choice and normalized text answers",()=>{expect(evaluateAnswer({kind:"number",accepted:[7.2],tolerance:.01},"7.20")).toBe(true);expect(evaluateAnswer({kind:"choice",accepted:["b"]},"a")).toBe(false);expect(evaluateAnswer({kind:"text",accepted:["Hello"]}," hello ")).toBe(true);});
it("allows an explicitly completed response rubric without pretending to parse free-form meaning",()=>{const writing:Exercise={...exercise("apply","forest-story"),answer:{kind:"text",accepted:[]},responseRubric:{intro:"检查故事是否讲清楚。",minimumCharacters:8,criteria:[{id:"order",label:"顺序清楚"},{id:"detail",label:"细节具体"}],exemplar:"示例表达。"}};const answer="勇士听见小鸟呼救，先观察树枝是否牢固，再轻轻托住鸟巢，把它放回稳固的树枝上。小鸟安稳下来后，他又检查周围，确认没有危险才离开。";const selfReview={checkedCriterionIds:["order","detail"],evidenceByCriterion:{order:"先观察树枝是否牢固",detail:"轻轻托住鸟巢"}};expect(createAttempt(writing,answer,1000).correct).toBe(false);expect(createAttempt(writing,answer,1000,selfReview).correct).toBe(true);expect(createAttempt(writing,answer,1000,selfReview).assessmentMode).toBe("self-review");
 let record=emptyLearningRecord;
 for(const [phase,context] of [["understand","one"],["apply","two"],["transfer","three"],["review","four"]] as const){const item=exercise(phase,context);const attempt=createAttempt(phase==="apply"?writing:item,phase==="apply"?answer:"7.2",1000,phase==="apply"?selfReview:undefined);record=recordAttempt(record,attempt);}
 expect(record.objectives["ma-decimal-multiply"]?.successfulPhases).toHaveLength(4);
 expect(record.objectives["ma-decimal-multiply"]?.verifiedPhases).toEqual(["understand","transfer","review"]);
 expect(record.objectives["ma-decimal-multiply"]?.selfAssessmentAttempts).toBe(1);
 expect(record.objectives["ma-decimal-multiply"]?.status).not.toBe("mastered");});
it("does not confuse game rewards or one correct answer with mastery",()=>{const a=createAttempt(exercise("understand","garden"),"7.2",1000);const r=recordAttempt(emptyLearningRecord,a);expect(r.objectives["ma-decimal-multiply"]?.status).toBe("review");expect(r.objectives["ma-decimal-multiply"]?.masteredAt).toBeNull();});
it("recommends an unlocked phase even when content is not ordered by phase",()=>{
 const understand=exercise("understand","garden");
 const apply=exercise("apply","market");
 const transfer=exercise("transfer","workshop");
 let r=recordAttempt(emptyLearningRecord,createAttempt(understand,"7.2",1000));
 expect(nextExercise([transfer,apply,understand],r,"math")?.phase).toBe("apply");
});
it("prefers quest-specific transfer variants and excludes them from handbook review",()=>{
 const generic=exercise("transfer","generic-context");
 const questSpecific={...exercise("transfer","quest-context"),campaignQuestId:"ch1-report"};
 expect(getExercisesForQuest([generic,questSpecific],"ch1-report","ma-decimal-multiply","transfer")).toEqual([questSpecific]);
 expect(getExercisesForQuest([generic,questSpecific],"ch2-report","ma-decimal-multiply","transfer")).toEqual([generic]);
 let record=emptyLearningRecord;
 record=recordAttempt(record,createAttempt(exercise("understand","first"),"7.2",1000));
 record=recordAttempt(record,createAttempt(exercise("apply","second"),"7.2",2000));
 expect(nextExercise([questSpecific],record,"math")).toBeUndefined();
});
it("unlocks learning phases in order and only unlocks review when due",()=>{
 const understand=exercise("understand","garden");
 const apply=exercise("apply","market");
 const transfer=exercise("transfer","workshop");
 const review=exercise("review","home");
 let r=emptyLearningRecord;
 expect(canAttemptExercise(understand,r,1000)).toBe(true);
 expect(canAttemptExercise(apply,r,1000)).toBe(false);
 expect(canAttemptExercise(transfer,r,1000)).toBe(false);
 expect(canAttemptExercise(review,r,1000)).toBe(false);
 r=recordAttempt(r,createAttempt(understand,"7.2",1000));
 expect(canAttemptExercise(apply,r,1000)).toBe(true);
 expect(canAttemptExercise(transfer,r,1000)).toBe(false);
 r=recordAttempt(r,createAttempt(apply,"7.2",2000));
 expect(canAttemptExercise(transfer,r,2000)).toBe(true);
 expect(canAttemptExercise(review,r,2000)).toBe(false);
 r=recordAttempt(r,createAttempt(transfer,"7.2",3000));
 const reviewDueAt=r.objectives["ma-decimal-multiply"]!.dueAt!;
 expect(canAttemptExercise(review,r,reviewDueAt-1)).toBe(false);
 expect(canAttemptExercise(review,r,reviewDueAt)).toBe(true);
});
it("keeps mastered objectives in the queue for their next delayed review",()=>{
 let r=emptyLearningRecord;
 for(const [phase,context] of [["understand","garden"],["apply","market"],["transfer","workshop"],["review","home"]] as const)
  r=recordAttempt(r,createAttempt(exercise(phase,context),"7.2",1000));
 const mastered=r.objectives["ma-decimal-multiply"]!;
 expect(mastered.status).toBe("mastered");
 const notDue={...r,objectives:{...r.objectives,"ma-decimal-multiply":{...mastered,dueAt:Date.now()+86400000}}};
 expect(nextExercise([exercise("review","later")],notDue,"math")).toBeUndefined();
 const overdue={...r,objectives:{...r.objectives,"ma-decimal-multiply":{...mastered,dueAt:0}}};
 expect(nextExercise([exercise("review","later")],overdue,"math")?.phase).toBe("review");
});
it("requires understanding, application, transfer and distinct contexts",()=>{let r=emptyLearningRecord;for(const [phase,context] of [["understand","garden"],["apply","market"],["transfer","workshop"],["review","home"]] as const)r=recordAttempt(r,createAttempt(exercise(phase,context),"7.2",1000));expect(r.objectives["ma-decimal-multiply"]?.status).toBe("mastered");});
it("keeps mastery after a non-review mistake but revokes it after a failed delayed review",()=>{
 let r=emptyLearningRecord;
 for(const [phase,context] of [["understand","garden"],["apply","market"],["transfer","workshop"],["review","home"]] as const)
  r=recordAttempt(r,createAttempt(exercise(phase,context),"7.2",1000));
 expect(r.objectives["ma-decimal-multiply"]?.status).toBe("mastered");
 const dueAt=r.objectives["ma-decimal-multiply"]!.dueAt!;
 const interval=r.objectives["ma-decimal-multiply"]!.intervalDays;
 r=recordAttempt(r,createAttempt(exercise("apply","new-market"),"0",2000));
 expect(r.objectives["ma-decimal-multiply"]?.status).toBe("mastered");
 expect(r.objectives["ma-decimal-multiply"]?.masteredAt).toBe(1000);
 expect(r.objectives["ma-decimal-multiply"]?.dueAt).toBe(dueAt);
 expect(r.objectives["ma-decimal-multiply"]?.intervalDays).toBe(interval);
 r=recordAttempt(r,createAttempt(exercise("review","later-home"),"0",dueAt));
 expect(r.objectives["ma-decimal-multiply"]?.status).toBe("learning");
 expect(r.objectives["ma-decimal-multiply"]?.masteredAt).toBeNull();
});
it("grows the interval only after a successful delayed review and resets it after a failed review",()=>{
 let r=emptyLearningRecord;
 r=recordAttempt(r,createAttempt(exercise("understand","garden"),"7.2",1000));
 r=recordAttempt(r,createAttempt(exercise("apply","market"),"7.2",2000));
 r=recordAttempt(r,createAttempt(exercise("transfer","workshop"),"7.2",3000));
 const firstDueAt=r.objectives["ma-decimal-multiply"]!.dueAt!;
 r=recordAttempt(r,createAttempt(exercise("apply","market-again"),"7.2",4000));
 expect(r.objectives["ma-decimal-multiply"]?.intervalDays).toBe(1);
 expect(r.objectives["ma-decimal-multiply"]?.dueAt).toBe(firstDueAt);
 expect(isReviewDue(r.objectives["ma-decimal-multiply"]!,firstDueAt-1)).toBe(false);
 expect(isReviewDue(r.objectives["ma-decimal-multiply"]!,firstDueAt)).toBe(true);
 r=recordAttempt(r,createAttempt(exercise("review","home"),"7.2",firstDueAt));
 expect(r.objectives["ma-decimal-multiply"]?.intervalDays).toBe(3);
 const secondDueAt=r.objectives["ma-decimal-multiply"]!.dueAt!;
 expect(secondDueAt).toBe(firstDueAt+3*86400000);
 r=recordAttempt(r,createAttempt(exercise("review","later-home"),"0",secondDueAt));
 expect(r.objectives["ma-decimal-multiply"]?.intervalDays).toBe(1);
 expect(r.objectives["ma-decimal-multiply"]?.dueAt).toBe(secondDueAt+86400000);
});
});
