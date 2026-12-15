import { useEffect, useState } from "react";
import { poetLessons } from "../content/poets";
import { useProfiles } from "../learning/profiles";
import { useGame } from "../store";

export function PoetAcademy() {
  const open = useGame((state) => state.poetAcademyOpen);
  const setOpen = useGame((state) => state.setPoetAcademyOpen);
  const [showChallenge, setShowChallenge] = useState(false);
  const [selectedId, setSelectedId] = useState("");
  const activeChapterId = useProfiles((state) =>
    state.profiles.find((profile) => profile.id === state.activeProfileId)?.campaignProgress.activeChapterId ?? "ch1",
  );
  useEffect(() => { if (activeChapterId !== "ch4") setOpen(false); }, [activeChapterId, setOpen]);
  const lessons = poetLessons.filter((item) => item.gradeBand === "5-6");
  const lesson = lessons.find((item) => item.id === selectedId) ?? lessons[0];
  if (activeChapterId !== "ch4" || !lesson) return null;

  return (
    <>
      <button className="poet-entry" onClick={() => { setOpen(true); setShowChallenge(false); }}>
        📜 诗人大讲堂
      </button>
      {open && (
        <div className="modal-backdrop poet-backdrop" role="dialog" aria-modal="true" aria-label="诗人大讲堂">
          <article className="panel poet-panel">
            <header className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold tracking-widest text-secondary-foreground">POET'S ACADEMY · 五年级诗词专题</p>
                <h2 className="font-display mt-1 text-3xl text-primary">{lesson.title}</h2>
                <p className="mt-1 text-base text-muted-foreground">{lesson.subtitle}</p>
              </div>
              <button className="icon-btn shrink-0" aria-label="关闭诗人大讲堂" onClick={() => setOpen(false)}>✕</button>
            </header>
            <label className="mt-3 block text-sm font-semibold" htmlFor="poem-lesson-select">选择诗词</label>
            <select
              id="poem-lesson-select"
              className="btn-secondary mt-1 w-full"
              value={lesson.id}
              onChange={(event) => { setSelectedId(event.target.value); setShowChallenge(false); }}
            >
              {lessons.map((item) => <option key={item.id} value={item.id}>{item.title} · {item.poet.name}</option>)}
            </select>
            <div className="poet-scroll mt-4">
              <section className="poet-card">
                <h3 className="font-display text-xl text-primary">👨‍🏫 认识诗人 · {lesson.poet.name}</h3>
                <p className="mt-2 text-base">{lesson.poet.dynasty}{lesson.poet.dates ? ` · ${lesson.poet.dates}` : ""}{lesson.poet.courtesyName ? ` · 字${lesson.poet.courtesyName}` : ""}</p>
                <p className="mt-2 leading-relaxed">{lesson.poet.introduction}</p>
              </section>
              <section className="poet-card">
                <h3 className="font-display text-xl text-primary">🎋 诗词课堂</h3>
                <div className="poem-lines mt-3">{lesson.originalText.map((line) => <p key={line}>{line}</p>)}</div>
                <p className="mt-3 text-sm text-muted-foreground">跟着节奏读一读，再试着背下来。</p>
              </section>
              <section className="poet-card">
                <h3 className="font-display text-xl text-primary">🔎 字词与诗意</h3>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {lesson.vocabulary.map((item) => (
                    <div className="rounded-xl bg-white/70 p-3" key={item.term}>
                      <strong>{item.term}</strong><p className="mt-1 text-sm">{item.explanation}</p>
                    </div>
                  ))}
                </div>
                <p className="mt-3 leading-relaxed">{lesson.translation}</p>
                <p className="mt-2 leading-relaxed">{lesson.appreciation}</p>
              </section>
              <section className="poet-card">
                <h3 className="font-display text-xl text-primary">🏛️ 走进诗里的时代与生活</h3>
                <p className="mt-2 leading-relaxed">{lesson.culturalContext}</p>
              </section>
              {lesson.challenges.length > 0 && (
                <section className="poet-card">
                  <h3 className="font-display text-xl text-primary">🧮 跨学科探索</h3>
                  {lesson.challenges.map((challenge) => (
                    <div className="mt-2" key={challenge.id}>
                      <p className="text-xs font-bold text-muted-foreground">{challenge.gradeBand} 年级数学情境</p>
                      <p className="mt-2 text-sm leading-relaxed">{challenge.context}</p>
                      <p className="mt-2 font-bold">{challenge.question}</p>
                      {showChallenge ? (
                        <div className="mt-3 rounded-xl bg-emerald-50 p-3 text-emerald-950">
                          <p className="font-bold">参考答案：{challenge.answer}</p>
                          <p className="mt-1 text-sm">{challenge.explanation}</p>
                        </div>
                      ) : (
                        <button className="btn-secondary mt-3 w-full" onClick={() => setShowChallenge(true)}>我来挑战</button>
                      )}
                    </div>
                  ))}
                </section>
              )}
              <section className="poet-card">
                <h3 className="font-display text-xl text-primary">⭐ 今天的学习目标</h3>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{lesson.learningObjectives.map((item) => <li key={item}>{item}</li>)}</ul>
                <p className="mt-3 text-xs text-muted-foreground">
                  教材映射：{lesson.textbookMappings.map((item) => `${item.edition} · 五年级${item.term === "first" ? "上" : "下"}册（待官方教材原页核验）`).join("；")}
                </p>
                <div className="mt-2 flex flex-wrap gap-2 text-xs">
                  <span className="text-muted-foreground">诗文来源：</span>
                  {lesson.sources.map((source) => (
                    <a key={source.url} href={source.url} target="_blank" rel="noreferrer" className="font-semibold text-primary underline">
                      {source.label}
                    </a>
                  ))}
                </div>
              </section>
            </div>
            <footer className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">诗文内容可用于学习；教材版本映射仍待核验。</span>
              <button className="btn-primary" onClick={() => setOpen(false)}>完成本讲</button>
            </footer>
          </article>
        </div>
      )}
    </>
  );
}
