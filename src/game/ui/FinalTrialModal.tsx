import { useEffect, useState } from "react";
import { useGame } from "../store";

const QUESTIONS = [
  {
    subject: "语文 · 阅读判断",
    context: "调查记录：北侧山路因雨水冲刷暂时封闭；东侧石路干燥，沿途路标清楚；地图必须在日落前送到访客站。",
    prompt: "哪条结论最有证据支持？",
    options: ["北侧山路一定是最快路线。", "东侧石路适合作为送图路线，并且要在日落前抵达。", "先等待所有道路都恢复原状再决定。"],
    answer: 1,
    explanation: "结论同时依据道路状态、路标情况和送达时间要求。"
  },
  {
    subject: "数学 · 综合建模",
    context: "四个营地每个需要18个能量晶体。仓库里共有80个晶体。",
    prompt: "给四个营地各分配足够的晶体后，还剩多少个？",
    options: ["8个", "12个", "18个"],
    answer: 0,
    explanation: "总需求是4×18=72，剩余80−72=8个。"
  },
  {
    subject: "English · Read the instruction",
    context: "“Use the east path. The north path is closed. Deliver the map before sunset.”",
    prompt: "Which plan follows the instruction?",
    options: ["Take the north path after sunset.", "Use the east path and deliver the map before sunset.", "Wait beside the north path."],
    answer: 1,
    explanation: "The instruction says to use the east path and deliver the map before sunset."
  },
  {
    subject: "综合应用 · 形成完整方案",
    context: "你已经确认东侧道路安全、北侧道路封闭；四个营地各需要18个能量晶体，仓库有80个；英语指令要求在日落前沿东侧道路送达地图。",
    prompt: "哪份方案同时符合阅读证据、数学计算和英语指令？",
    options: ["沿北路送图，给每个营地18个晶体，剩余8个。", "日落前沿东路送图，给每个营地18个晶体，并保留8个备用晶体。", "日落后沿东路送图，给每个营地20个晶体。"],
    answer: 1,
    explanation: "东路安全且符合英语指令；4×18=72，80−72=8，因此应保留8个备用晶体。"
  }
] as const;

export function FinalTrialModal() {
  const open = useGame((state) => state.finalTrialOpen);
  const close = useGame((state) => state.closeFinalTrial);
  const complete = useGame((state) => state.completeFinalTrial);
  const [step, setStep] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [feedback, setFeedback] = useState("");
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    if (open) {
      setStep(0);
      setSelected(null);
      setFeedback("");
      setConfirmed(false);
    }
  }, [open]);

  if (!open) return null;
  const question = QUESTIONS[step];
  if (!question) return null;

  const check = () => {
    if (selected === null) return;
    if (selected !== question.answer) {
      setFeedback("这一步还不对。回到情境里找证据，再试一次。");
      return;
    }
    if (step === QUESTIONS.length - 1) {
      complete();
      return;
    }
    setSelected(null);
    setConfirmed(true);
    setFeedback(question.explanation);
  };

  return (
    <div className="modal-backdrop final-trial-backdrop" role="dialog" aria-modal="true" aria-labelledby="final-trial-title">
      <section className="panel w-full max-w-2xl">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold tracking-widest text-muted-foreground">FINAL EXPEDITION · {step + 1}/{QUESTIONS.length}</p>
            <h2 id="final-trial-title" className="font-display text-3xl text-primary">星辰最终试炼</h2>
          </div>
          <button className="icon-btn" aria-label="关闭最终试炼" onClick={close}>✕</button>
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${((step + 1) / QUESTIONS.length) * 100}%` }} />
        </div>
        <p className="mt-4 text-sm font-extrabold text-secondary-foreground">{question.subject}</p>
        <div className="mt-2 rounded-2xl bg-muted p-4 text-base leading-relaxed">{question.context}</div>
        <p className="mt-4 text-lg font-bold">{question.prompt}</p>
        {!confirmed && <div className="mt-3 grid gap-2">
          {question.options.map((option, index) => (
            <button
              key={option}
              type="button"
              aria-pressed={selected === index}
              className={`rounded-xl border-2 p-3 text-left font-semibold transition-colors ${selected === index ? "border-primary bg-secondary" : "border-border bg-white hover:bg-muted"}`}
              onClick={() => { setSelected(index); setFeedback(""); }}
            >
              {String.fromCharCode(65 + index)}. {option}
            </button>
          ))}
        </div>}
        {feedback && <p className="mt-3 text-sm font-semibold" role="status">{feedback}</p>}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-md text-xs text-muted-foreground">这是剧情综合应用挑战，不等同于知识掌握认证。掌握度仍以学习手册中的理解、应用、迁移和延迟复习证据为准。</p>
          {confirmed
            ? <button className="btn-primary" onClick={() => { setStep((current) => current + 1); setConfirmed(false); setFeedback(""); }}>继续下一题</button>
            : <button className="btn-primary" disabled={selected === null} onClick={check}>{step === QUESTIONS.length - 1 ? "完成试炼" : "确认答案"}</button>}
        </div>
      </section>
    </div>
  );
}
