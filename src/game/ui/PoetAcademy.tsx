import { useState } from "react";
import { poetLessons } from "../content/poets";

export function PoetAcademy() {
 const [open,setOpen]=useState(false);
 const [showChallenge,setShowChallenge]=useState(false);
 const lesson=poetLessons[0];
 if(!lesson)return null;
 return <>
  <button className="poet-entry" onClick={()=>{setOpen(true);setShowChallenge(false);}}>📜 诗人大讲堂</button>
  {open&&<div className="modal-backdrop poet-backdrop" role="dialog" aria-modal="true" aria-label="诗人大讲堂">
   <article className="panel poet-panel">
    <header className="flex items-start justify-between gap-3">
     <div><p className="text-sm font-bold tracking-widest text-secondary-foreground">POET'S ACADEMY · 第一讲</p><h2 className="font-display mt-1 text-3xl text-primary">{lesson.title}</h2><p className="mt-1 text-base text-muted-foreground">{lesson.subtitle}</p></div>
     <button className="icon-btn shrink-0" aria-label="关闭诗人大讲堂" onClick={()=>setOpen(false)}>✕</button>
    </header>
    <div className="poet-scroll mt-4">
     <section className="poet-card"><h3 className="font-display text-xl text-primary">👨‍🏫 认识诗人 · {lesson.poet.name}</h3><p className="mt-2 text-base">{lesson.poet.dynasty} · {lesson.poet.dates} · 字{lesson.poet.courtesyName}</p><p className="mt-2 leading-relaxed">{lesson.poet.introduction}</p></section>
     <section className="poet-card"><h3 className="font-display text-xl text-primary">🎋 诗词课堂</h3><div className="poem-lines mt-3">{lesson.originalText.map(line=><p key={line}>{line}</p>)}</div><p className="mt-3 text-sm text-muted-foreground">跟着节奏读一读，再试着背下来。</p></section>
     <section className="poet-card"><h3 className="font-display text-xl text-primary">🔎 字词与诗意</h3><div className="mt-2 grid gap-2 sm:grid-cols-2">{lesson.vocabulary.map(item=><div className="rounded-xl bg-white/70 p-3" key={item.term}><strong>{item.term}</strong><p className="mt-1 text-sm">{item.explanation}</p></div>)}</div><p className="mt-3 leading-relaxed">{lesson.translation}</p><p className="mt-2 leading-relaxed">{lesson.appreciation}</p></section>
     <section className="poet-card"><h3 className="font-display text-xl text-primary">🌾 走进诗里的生活</h3><p className="mt-2 leading-relaxed">{lesson.culturalContext}</p><p className="mt-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-950">珍惜粮食，也要尊重每一份劳动。</p></section>
     <section className="poet-card"><h3 className="font-display text-xl text-primary">🧮 从诗意出发的数学探索</h3>{lesson.challenges.length?lesson.challenges.map(challenge=><div className="mt-2" key={challenge.id}><p className="text-xs font-bold text-muted-foreground">三至四年级 · 平均分与除法</p><p className="mt-2 text-sm leading-relaxed">{challenge.context}</p><p className="mt-2 font-bold">{challenge.question}</p>{showChallenge?<div className="mt-3 rounded-xl bg-emerald-50 p-3 text-emerald-950"><p className="font-bold">参考答案：{challenge.answer}</p><p className="mt-1 text-sm">{challenge.explanation}</p></div>:<button className="btn-secondary mt-3 w-full" onClick={()=>setShowChallenge(true)}>我来挑战</button>}</div>):<p className="mt-2 text-sm text-muted-foreground">这首诗暂时没有独立的数学挑战。先把诗读懂，也是一种收获。</p>}</section>
     <section className="poet-card"><h3 className="font-display text-xl text-primary">⭐ 今天的学习目标</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{lesson.learningObjectives.map(item=><li key={item}>{item}</li>)}</ul><p className="mt-3 text-xs text-muted-foreground">教材映射：{lesson.textbookMappings.map(item=>`${item.edition} · 一年级上册（待官方教材原页核验）`).join("；")}</p></section>
    </div>
    <footer className="mt-4 flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-muted-foreground">诗文与背景已附来源；教材版本映射待核验。</span><button className="btn-primary" onClick={()=>setOpen(false)}>完成本讲</button></footer>
   </article>
  </div>}
 </>;
}