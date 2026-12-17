interface BossBattleStageProps {
  playerHealth: number;
  maxPlayerHealth: number;
  bossHealth: number;
  maxBossHealth: number;
  timeLeft: number;
  timeLimit: number;
  combo: number;
  energy: number;
  shieldCharges: number;
  playerName: string;
  bossName: string;
  animation: "player-attack" | "boss-attack" | "shield-activate" | null;
  animationKey: number;
}

function HealthBar({ label, value, max, side }: { label: string; value: number; max: number; side: "player" | "boss" }) {
  const percent = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  return (
    <div className={`boss-arcade-health boss-arcade-health-${side}`}>
      <div className="boss-arcade-health-label"><span>{label}</span><strong>{value}/{max}</strong></div>
      <div className="boss-arcade-health-track"><div className="boss-arcade-health-fill" style={{ width: `${percent}%` }} /></div>
    </div>
  );
}

export function BossBattleStage(props: BossBattleStageProps) {
  const timerPercent = Math.max(0, Math.min(100, (props.timeLeft / Math.max(1, props.timeLimit)) * 100));
  return (
    <section className="boss-arcade-stage" aria-label="Boss 对战场地">
      <div className="boss-arcade-topline">
        <span>LEARNING WORLD · DUEL ARENA</span>
        <span>实时战斗 · 不可暂停</span>
      </div>
      <div className="boss-arcade-fighters">
        <div className={`boss-arcade-fighter boss-arcade-player ${props.animation === "player-attack" ? "is-attacking" : props.animation === "shield-activate" ? "is-shielding" : ""}`} key={`player-${props.animationKey}`}>
          <svg viewBox="0 0 120 142" role="img" aria-label="玩家角色" className="boss-arcade-sprite">
            <ellipse cx="60" cy="132" rx="35" ry="7" fill="#071b35" opacity=".5" />
            <path d="M34 67 Q60 50 86 67 L92 111 Q60 126 28 111 Z" fill="#2479b8" stroke="#b9e7ff" strokeWidth="3" />
            <path d="M39 72 L60 92 L81 72 L78 111 L42 111 Z" fill="#f0c46b" />
            <circle cx="60" cy="39" r="22" fill="#f2c89b" stroke="#fff0d0" strokeWidth="3" />
            <path d="M37 37 Q39 8 63 13 Q82 15 84 38 L72 30 L52 30 L42 43 Z" fill="#4a2c25" />
            <path d="M29 75 L12 100 L21 107 L44 86" fill="#2479b8" stroke="#b9e7ff" strokeWidth="3" />
            <path d="M87 76 L104 97 L96 105 L78 91" fill="#2479b8" stroke="#b9e7ff" strokeWidth="3" />
            <path d="M47 110 L43 132 L56 132 L62 112 M70 111 L76 132 L89 132 L83 108" fill="#203d61" stroke="#b9e7ff" strokeWidth="3" />
            <path d="M101 91 L116 34 L121 36 L108 98 Z" fill="#e6edf5" stroke="#8bd6ff" strokeWidth="2" />
            <path d="M98 93 L110 97" stroke="#e6b85c" strokeWidth="6" strokeLinecap="round" />
            <path d="M44 40 Q51 46 57 41 M65 41 Q71 46 77 40" fill="none" stroke="#5b3528" strokeWidth="2" />
          </svg>
          <span className="boss-arcade-fighter-name">{props.playerName}</span>
          <span className="boss-arcade-fighter-tag">PLAYER 1</span>
        </div>
        <div className="boss-arcade-vs" aria-hidden="true">VS</div>
        <div className={`boss-arcade-fighter boss-arcade-enemy ${props.animation === "boss-attack" ? "is-attacking" : ""}`} key={`enemy-${props.animationKey}`}>
          <svg viewBox="0 0 130 142" role="img" aria-label="Boss 守护者" className="boss-arcade-sprite">
            <ellipse cx="65" cy="132" rx="42" ry="7" fill="#071b35" opacity=".55" />
            <path d="M31 64 L14 38 L40 45 L49 22 L66 42 L85 20 L91 47 L117 35 L101 70 L110 112 Q65 133 20 112 Z" fill="#7546a8" stroke="#e7c6ff" strokeWidth="3" />
            <path d="M38 68 Q65 53 92 68 L86 112 Q65 121 42 112 Z" fill="#3d285f" />
            <path d="M37 76 L16 92 L25 112 L49 92 M93 76 L115 91 L105 112 L82 92" fill="#7546a8" stroke="#e7c6ff" strokeWidth="3" />
            <path d="M43 44 L55 55 L65 43 L75 55 L88 43" fill="none" stroke="#f6df8c" strokeWidth="4" />
            <path d="M44 68 L59 74 L52 82 Z M86 68 L71 74 L78 82 Z" fill="#ffdb6b" />
            <path d="M53 94 Q65 103 77 94" fill="none" stroke="#ffd1c8" strokeWidth="4" strokeLinecap="round" />
            <path d="M47 112 L40 132 L56 132 L64 116 M78 112 L86 132 L102 132 L89 110" fill="#382653" stroke="#d9b6ff" strokeWidth="3" />
          </svg>
          <span className="boss-arcade-fighter-name">{props.bossName}</span>
          <span className="boss-arcade-fighter-tag">BOSS</span>
        </div>
      </div>
      <div className="boss-arcade-health-grid">
        <HealthBar label="玩家生命" value={props.playerHealth} max={props.maxPlayerHealth} side="player" />
        <HealthBar label="守护者生命" value={props.bossHealth} max={props.maxBossHealth} side="boss" />
      </div>
      <div className="boss-arcade-status">
        <strong>{props.combo} HIT COMBO</strong>
        <span>能量 {props.energy}/100</span>
        <span>护盾 × {props.shieldCharges}</span>
      </div>
      <div className="boss-arcade-timer">
        <div className="boss-arcade-timer-label"><span>本题剩余时间</span><strong className={props.timeLeft <= 5 ? "is-critical" : ""}>{props.timeLeft}s</strong></div>
        <div className="boss-arcade-timer-track"><div className={props.timeLeft <= 5 ? "is-critical" : ""} style={{ width: `${timerPercent}%` }} /></div>
      </div>
    </section>
  );
}
