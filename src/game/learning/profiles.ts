import {create} from "zustand";
import {persist} from "zustand/middleware";
import {createAttempt,emptyLearningRecord,recordAttempt} from "./engine";
import type {Exercise,LearningRecord} from "./types";
export interface LearnerProfile {id:string;name:string;createdAt:number;record:LearningRecord;}
interface ProfileState {profiles:LearnerProfile[];activeProfileId:string;addProfile:(name:string)=>void;selectProfile:(id:string)=>void;submit:(exercise:Exercise,answer:string)=>boolean;resetActiveProgress:()=>void;}
const defaultProfile:LearnerProfile={id:"learner-default",name:"小小探险家",createdAt:0,record:emptyLearningRecord};
export const useProfiles=create<ProfileState>()(persist((set,get)=>({
 profiles:[defaultProfile],activeProfileId:defaultProfile.id,
 addProfile:(raw)=>{const name=raw.trim();if(!name)return;const id="learner-"+Date.now()+"-"+Math.random().toString(36).slice(2,7);set(s=>({profiles:[...s.profiles,{id,name,createdAt:Date.now(),record:emptyLearningRecord}],activeProfileId:id}));},
 selectProfile:(id)=>set(s=>s.profiles.some(p=>p.id===id)?{activeProfileId:id}:{}),
 submit:(exercise,answer)=>{const state=get(),profile=state.profiles.find(p=>p.id===state.activeProfileId);if(!profile)return false;const attempt=createAttempt(exercise,answer);set(s=>({profiles:s.profiles.map(p=>p.id===profile.id?{...p,record:recordAttempt(p.record,attempt)}:p)}));return attempt.correct;},
 resetActiveProgress:()=>set(s=>({profiles:s.profiles.map(p=>p.id===s.activeProfileId?{...p,record:emptyLearningRecord}:p)}))
}),{name:"learning-world-profiles-v1",version:1,partialize:s=>({profiles:s.profiles,activeProfileId:s.activeProfileId})}));