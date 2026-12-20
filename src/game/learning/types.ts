export type Subject = "chinese" | "math" | "english";
export type LearningPhase = "understand" | "apply" | "transfer" | "review";
export type AssessmentDifficulty = "basic" | "advanced";
export type MasteryStatus = "new" | "learning" | "review" | "mastered";
export type AnswerSpec =
 | { kind:"number"; accepted:number[]; tolerance?:number }
 | { kind:"choice"; accepted:string[] }
 | { kind:"text"; accepted:string[]; caseSensitive?:boolean };
export interface ResponseRubric {
  intro: string;
  minimumCharacters: number;
  criteria: { id: string; label: string }[];
  exemplar: string;
}

export interface Exercise {
 id:string; templateId?:string; objectiveId:string; subject:Subject; phase:LearningPhase;
 context:string; contextText?:string; prompt:string; choices?:{id:string;label:string}[];
 assessmentDifficulty?:AssessmentDifficulty; assessmentPoolId?:string; transferEvidence?:string; applicationEvidence?:string;
 campaignQuestId?:string;
 responseRubric?: ResponseRubric;
 answer:AnswerSpec; hint:string; explanation:string;
}
export interface LearningAttempt {
 id:string; exerciseId:string; objectiveId:string; subject:Subject; phase:LearningPhase;
 correct:boolean; answer:string; attemptedAt:number; contextKey:string; templateId?:string; assessmentMode?:"objective"|"self-review";
}
export interface ObjectiveProgress {
 objectiveId:string; subject:Subject; status:MasteryStatus; attempts:number;
 correctAttempts:number; successfulPhases:LearningPhase[]; distinctContexts:string[];
 verifiedPhases?:LearningPhase[]; selfAssessmentAttempts?:number;
 intervalDays:number; easeFactor:number; dueAt:number|null; lastAttemptAt:number|null;
 masteredAt:number|null;
}
export interface LearningRecord {
 schemaVersion:1; attempts:LearningAttempt[]; objectives:Record<string,ObjectiveProgress>;
}

export interface KnowledgeCard {
  objectiveId: string;
  subject: Subject;
  title: string;
  summary: string;
  remember: string;
  example: string;
}
