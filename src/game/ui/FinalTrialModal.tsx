import { useEffect, useState } from "react";
import { useGame } from "../store";

const QUESTIONS = [
  {
    subject: "语文 · 阅读判断",
    context: "天刚亮，山谷里还有薄雾。小禾听见东边传来三声短促的鸟鸣。她没有立刻出发，而是把声音方向和地图上的溪流位置对照，才决定沿着东侧小路寻找队友。",
    prompt: "哪条信息最能说明小禾不是凭感觉选择路线？",
    options: ["她看见山谷里有薄雾。", "她把鸟鸣方向和地图上的溪流位置进行对照。", "她决定沿着小路寻找队友。"],
    answer: 1,
    explanation: "她把现场观察与地图信息相互印证，再作出判断。"
  },
  {
    subject: "数学 · 综合建模",
    context: "四个营地每个需要 18 个能量晶体。仓库里共有 80 个晶体。",
    prompt: "给四个营地各分配足够的晶体后，还剩多少个？",
    options: ["8 个", "12 个", "18 个"],
    answer: 0,
    explanation: "先算总需求：4 × 18 = 72，再算剩余：80 − 72 = 8。"
  },
  {
    subject: "English · Read the instruction",
    context: "“Walk past the fountain. Turn left at the blue tower. Wait beside the stone gate.”",
    prompt: "Where should the explorer wait?",
    options: ["Beside the fountain.", "At the blue tower.", "Beside the stone gate."],
    answer: 2,
    explanation: "The last instruction says: “Wait beside the stone gate.”"
  }
] as const;

export function FinalTrialModal() {
  const open = useGame((state) => state.finalTrialOpen);
  const close = useGame((state) => state.closeFinalTrial);
  const complete = useGame((state) => state.completeFinalTrial);
  const [step, setStep] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    if (open) {
      setStep(0);
      setSelected(null);
      setFeedback("");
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
    setStep((current) => current + 1);
    setSelected(null);
    setFeedback("正确！你已经把这一科的信息用在新情境中了。");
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
        <div className="mt-3 grid gap-2">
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
        </div>
        {feedback && <p className="mt-3 text-sm font-semibold" role="status">{feedback}</p>}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-md text-xs text-muted-foreground">这是剧情综合应用挑战，不等同于知识掌握认证。掌握度仍以学习手册中的理解、应用、迁移和延迟复习证据为准。</p>
          <button className="btn-primary" disabled={selected === null} onClick={check}>{step === QUESTIONS.length - 1 ? "完成试炼" : "确认答案"}</button>
        </div>
      </section>
    </div>
  );
}
