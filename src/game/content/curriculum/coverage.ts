export type CurriculumSubject = "chinese" | "math" | "english";
export type CurriculumSourceMode = "textbook" | "competency";
export interface CurriculumKnowledgePoint { id:string; title:string; sourceStatus:"verified"|"provisional"|"pending"; }
export interface CurriculumUnit { id:string; knowledgePoints:CurriculumKnowledgePoint[]; }
export interface LanguageObjective { id:string; domain:string; title:string; description:string; }
export interface CurriculumSubjectMap { id:CurriculumSubject; sourceMode?:CurriculumSourceMode; verification:"verified"|"partial"|"pending"; units:CurriculumUnit[]; languageObjectives?:LanguageObjective[]; }
export interface CurriculumMap { subjects:CurriculumSubjectMap[]; }
export interface CampaignQuest { id:string; subject:CurriculumSubject|"integrated"; sourceUnitIds?:string[]; sourceKnowledgePointIds?:string[]; sourceLanguageObjectiveIds?:string[]; masteryGate?:boolean; }
export interface Campaign { chapters:Array<{quests:CampaignQuest[]}>; }
export interface CoverageIssue { code:"SUBJECT_NOT_VERIFIED"|"EMPTY_SUBJECT"|"UNIT_WITHOUT_QUEST"|"KNOWLEDGE_POINT_WITHOUT_QUEST"|"UNKNOWN_UNIT_REFERENCE"|"UNKNOWN_KNOWLEDGE_POINT_REFERENCE"|"SUBJECT_MISMATCH"|"DUPLICATE_KNOWLEDGE_POINT_ID"|"QUEST_WITHOUT_MASTERY_GATE"|"LANGUAGE_OBJECTIVE_WITHOUT_QUEST"|"UNKNOWN_LANGUAGE_OBJECTIVE_REFERENCE"|"DUPLICATE_LANGUAGE_OBJECTIVE_ID"|"SUBJECT_SOURCE_MODE_MISMATCH"; subject?:CurriculumSubject; id?:string; questId?:string; message:string; }
export interface CoverageReport { ready:boolean; totalUnits:number; linkedUnits:number; totalKnowledgePoints:number; linkedKnowledgePoints:number; subjects:Record<CurriculumSubject,{totalUnits:number;linkedUnits:number;totalKnowledgePoints:number;linkedKnowledgePoints:number;verification:"verified"|"partial"|"pending";sourceMode:CurriculumSourceMode}>; issues:CoverageIssue[]; }
const SUBJECTS:CurriculumSubject[]=["chinese","math","english"];
export function buildCurriculumCoverage(curriculum:CurriculumMap,campaign:Campaign):CoverageReport {
 const quests=campaign.chapters.flatMap(c=>c.quests), issues:CoverageIssue[]=[];
 const unitOwners=new Map<string,CurriculumSubject>(), pointOwners=new Map<string,CurriculumSubject>(), objectiveOwners=new Map<string,CurriculumSubject>();
 const unitLinks=new Set<string>(), pointLinks=new Set<string>(), objectiveLinks=new Set<string>();
 for(const s of curriculum.subjects){
  const mode=s.sourceMode??(s.id==="english"?"competency":"textbook");
  if((mode==="competency")!==(s.id==="english")) issues.push({code:"SUBJECT_SOURCE_MODE_MISMATCH",subject:s.id,message:`${s.id} 的课程来源模式与学科策略不一致`});
  for(const u of s.units??[]){if(unitOwners.has(u.id))issues.push({code:"DUPLICATE_KNOWLEDGE_POINT_ID",subject:s.id,id:u.id,message:`重复的单元 ID：${u.id}`});unitOwners.set(u.id,s.id);
   for(const p of u.knowledgePoints??[]){if(pointOwners.has(p.id))issues.push({code:"DUPLICATE_KNOWLEDGE_POINT_ID",subject:s.id,id:p.id,message:`重复的知识点 ID：${p.id}`});pointOwners.set(p.id,s.id);}}
  for(const o of s.languageObjectives??[]){if(objectiveOwners.has(o.id))issues.push({code:"DUPLICATE_LANGUAGE_OBJECTIVE_ID",subject:s.id,id:o.id,message:`重复的能力目标 ID：${o.id}`});objectiveOwners.set(o.id,s.id);}
 }
 const validate=(ids:string[],owners:Map<string,CurriculumSubject>,links:Set<string>,unknown:CoverageIssue["code"],label:string,q:CampaignQuest)=>{
  for(const id of ids){const owner=owners.get(id);if(!owner)issues.push({code:unknown,id,questId:q.id,message:`任务引用了不存在的${label}：${id}`});
   else if(q.subject!==owner)issues.push({code:"SUBJECT_MISMATCH",subject:owner,id,questId:q.id,message:`任务学科与${label}学科不一致：${q.id} → ${id}`});
   else {links.add(id);if(!q.masteryGate)issues.push({code:"QUEST_WITHOUT_MASTERY_GATE",subject:owner,id,questId:q.id,message:`学习目标关联任务没有掌握门槛：${q.id}`});}}
 };
 for(const q of quests){validate(q.sourceUnitIds??[],unitOwners,unitLinks,"UNKNOWN_UNIT_REFERENCE","课程单元",q);validate(q.sourceKnowledgePointIds??[],pointOwners,pointLinks,"UNKNOWN_KNOWLEDGE_POINT_REFERENCE","知识点",q);validate(q.sourceLanguageObjectiveIds??[],objectiveOwners,objectiveLinks,"UNKNOWN_LANGUAGE_OBJECTIVE_REFERENCE","英语能力目标",q);}
 let totalUnits=0,linkedUnits=0,totalKnowledgePoints=0,linkedKnowledgePoints=0;
 const subjects={} as CoverageReport["subjects"];
 for(const id of SUBJECTS){
  const s=curriculum.subjects.find(x=>x.id===id), mode=s?.sourceMode??(id==="english"?"competency":"textbook"), verification=s?.verification??"pending", units=s?.units??[], points=units.flatMap(u=>u.knowledgePoints??[]), objectives=s?.languageObjectives??[];
  const items=mode==="competency"?objectives:points, linked=mode==="competency"?objectives.filter(o=>objectiveLinks.has(o.id)):points.filter(p=>pointLinks.has(p.id));
  const lu=units.filter(u=>unitLinks.has(u.id)).length;totalUnits+=units.length;linkedUnits+=lu;totalKnowledgePoints+=items.length;linkedKnowledgePoints+=linked.length;
  subjects[id]={totalUnits:units.length,linkedUnits:lu,totalKnowledgePoints:items.length,linkedKnowledgePoints:linked.length,verification,sourceMode:mode};
  if(mode==="textbook"&&verification!=="verified")issues.push({code:"SUBJECT_NOT_VERIFIED",subject:id,message:`${id} 教材来源尚未完成核验`});
  if(mode==="textbook"&&(!units.length||!points.length))issues.push({code:"EMPTY_SUBJECT",subject:id,message:`${id} 尚无可验收的教材知识点`});
  if(mode==="competency"&&!objectives.length)issues.push({code:"EMPTY_SUBJECT",subject:id,message:`${id} 尚无可验收的能力目标`});
  for(const u of units){if(!unitLinks.has(u.id))issues.push({code:"UNIT_WITHOUT_QUEST",subject:id,id:u.id,message:`课程单元尚未关联主线任务：${u.id}`});for(const p of u.knowledgePoints??[])if(!pointLinks.has(p.id))issues.push({code:"KNOWLEDGE_POINT_WITHOUT_QUEST",subject:id,id:p.id,message:`知识点尚未关联主线任务：${p.id}`});}
  for(const o of objectives)if(!objectiveLinks.has(o.id))issues.push({code:"LANGUAGE_OBJECTIVE_WITHOUT_QUEST",subject:id,id:o.id,message:`英语能力目标尚未关联主线任务：${o.id}`});
 }
 return {ready:issues.length===0,totalUnits,linkedUnits,totalKnowledgePoints,linkedKnowledgePoints,subjects,issues};
}