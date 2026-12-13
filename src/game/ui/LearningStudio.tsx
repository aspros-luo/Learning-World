import {useEffect,useMemo,useState} from "react";
import pack from "../learning/grade-5-starter.json";
import type {Exercise,Subject} from "../learning/types";
import {useProfiles} from "../learning/profiles";
import {useGame} from "../store";
const exercises=pack.exercises as unknown as Exercise[];
const subjectNames:Record<Subject,string>={chinese:"语文",math:"数学",english:"英语"};
const phaseNames={understand:"理解",apply:"情境应用",transfer:"独立迁移",review:"延迟复习"};
export function LearningStudio(){
 const [open,setOpen]=useState(false),[subject,setSubject]=useState<Subject>("math"),[selected,setSelected]=useState(exercises[0]?.id??""),[answer,setAnswer]=useState(""),[feedback,setFeedback]=useState<"correct"|"wrong"|null>(null),[showHint,setShowHint]=useState(false),[newName,setNewName]=useState("");
 const learningRequested=useGame(s=>s.learningOpen),consumeLearningRequest=useGame(s=>s.consumeLearningStudioRequest);
 useEffect(()=>{if(learningRequested){setOpen(true);consumeLearningRequest();}},[learningRequested,consumeLearningRequest]);
 const profiles=useProfiles(s=>s.profiles),activeId=useProfiles(s=>s.activeProfileId),select=useProfiles(s=>s.selectProfile),add=useProfiles(s=>s.addProfile),submit=useProfiles(s=>s.submit);
 const profile=profiles.find(p=>p.id===activeId)??profiles[0];
 const available=useMemo(()=>exercises.filter(e=>e.subject===subject),[subject]);
 const exercise=exercises.find(e=>e.id===selected&&e.subject===subject)??available[0];
 const progress=profile?.record.objectives[exercise?.objectiveId??""];
 const reviewBlocked=exercise?.phase==="review"&&!!progress?.dueAt&&progress.dueAt>Date.now();
 const done=profile?Object.values(profile.record.objectives).filter(p=>p.status==="mastered").length:0;
 const changeSubject=(s:Subject)=>{setSubject(s);setSelected(exercises.find(e=>e.subject===s)?.id??"");setAnswer("");setFeedback(null);setShowHint(false);};
 const close=()=>{setOpen(false);setFeedback(null);setAnswer("");};
 return <>
 <button className="poet-entry learning-entry" onClick={()=>setOpen(true)}>📚 学习手册</button>
 {open&&<div className="modal-backdrop learning-backdrop" role="dialog" aria-modal="true" aria-label="学习手册">
 <article className="panel learning-panel">
 <header className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold tracking-widest text-secondary-foreground">LEARNING STUDIO</p><h2 className="font-display text-3xl text-primary">学习手册</h2><p className="text-sm text-muted-foreground">掌握知识，不靠一次答对。</p></div><button className="icon-btn" onClick={close} aria-label="关闭学习手册">✕</button></header>
 <div className="learning-profile flex flex-wrap items-center gap-2"><label htmlFor="learner-profile">学习者</label><select id="learner-profile" value={activeId} onChange={e=>select(e.target.value)}>{profiles.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><form className="flex gap-1" onSubmit={e=>{e.preventDefault();add(newName);setNewName("");}}><input aria-label="新学习者名称" value={newName} onChange={e=>setNewName(e.target.value)} placeholder="添加学习者" maxLength={16}/><button className="btn-secondary" type="submit" disabled={!newName.trim()}>添加</button></form><span className="ml-auto text-sm">已掌握目标：{done}</span></div>
 <nav className="flex gap-2">{(["chinese","math","english"] as Subject[]).map(s=><button key={s} className={subject===s?"btn-primary":"btn-secondary"} onClick={()=>changeSubject(s)}>{subjectNames[s]}</button>)}</nav>
 <div className="learning-body"><aside className="learning-list">{available.map(e=><button key={e.id} className={exercise?.id===e.id?"learning-item selected":"learning-item"} onClick={()=>{setSelected(e.id);setAnswer("");setFeedback(null);setShowHint(false);}}><strong>{phaseNames[e.phase]}</strong><span>{e.id}</span></button>)}</aside>
 {exercise&&<section className="learning-exercise"><div className="flex justify-between gap-2"><span className="chip">{phaseNames[exercise.phase]}</span><span className="text-xs text-muted-foreground">{progress?.status==="mastered"?"已掌握":progress?"练习 "+progress.attempts+" 次":"尚未开始"}</span></div><p className="mt-3 text-sm text-muted-foreground">{exercise.contextText}</p><h3 className="mt-2 text-xl font-bold">{exercise.prompt}</h3>
 {exercise.choices?<div className="mt-4 grid gap-2">{exercise.choices.map(c=><button key={c.id} className={answer===c.id?"btn-primary text-left":"btn-secondary text-left"} onClick={()=>{setAnswer(c.id);setFeedback(null);}}>{c.id.toUpperCase()}. {c.label}</button>)}</div>:<input className="learning-answer mt-4" value={answer} onChange={e=>{setAnswer(e.target.value);setFeedback(null);}} placeholder="写下你的答案"/>}
 <div className="mt-4 flex flex-wrap gap-2"><button className="btn-primary" disabled={!answer.trim()||reviewBlocked} onClick={()=>{const correct=submit(exercise,answer);setFeedback(correct?"correct":"wrong");}}>{feedback==="correct"?"再试一次":"提交答案"}</button><button className="btn-secondary" onClick={()=>setShowHint(!showHint)}>{showHint?"收起提示":"给我提示"}</button></div>
 {reviewBlocked&&<p className="feedback mt-3">⏳ 这项目标的延迟复习还没到时间。建议到期后再回来，避免把短时记忆当成长期掌握。</p>}{showHint&&<p className="feedback mt-3">💡 {exercise.hint}</p>}{feedback&&<div className="feedback mt-3" role="status">{feedback==="correct"?"回答正确！这只是一次学习证据。":"这次还不正确，看看提示，再试一次。"}<p className="mt-1 text-sm">{exercise.explanation}</p></div>}
 {progress&&<p className="mt-3 text-xs text-muted-foreground">学习证据：{progress.successfulPhases.length}/3 个阶段 · {progress.distinctContexts.length} 个不同情境 · 下次复习：{progress.dueAt?new Date(progress.dueAt).toLocaleDateString():"待安排"}</p>}
 <p className="mt-4 text-xs text-muted-foreground">当前为示范内容包；题目和开放式评价仍需扩充。语文开放表达不会被简单的字符串匹配判定掌握。</p></section>}</div>
 </article></div>}
 </>;
}