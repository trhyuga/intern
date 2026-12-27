// ============================================================
//  感染の進み具合（0〜1）→ 見た目と動きの連続値。状態を持たない純粋な計算だけを置く
//  0 正常 / .15〜.30 初期 / .35〜.55 進行 / .60〜.85 転化 / .85〜 完全
// ============================================================
export const sat = v => Math.max(0, Math.min(1, v));
export const smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export function getVisualInfection(infection) {
  const p = sat(infection);
  return {
    pallor: smooth(.02, .70, p),      // 血の気が引く
    circles: smooth(.05, .53, p),     // 目の下のくま
    mottling: smooth(.18, 1.05, p),    // まだら
    veins: smooth(.25, 1.05, p),       // 血管が浮く
    eyeHaze: smooth(.20, .96, p),     // 目の濁り
    eyeRoll: smooth(.60, 1.0, p),     // 視線が上へ外れる
    drySkin: smooth(.18, .95, p),     // 乾き
    crumble: smooth(.66, 1.0, p),     // ひび
    jawSlack: smooth(.52, 1.02, p),    // あごの脱力
    tension: smooth(.05, .33, p) * (1 - smooth(.55, .88, p) * .75), // 眉間の緊張（早くから出て、最後は抜ける）
    asymmetry: smooth(.22, .88, p),   // 左右差
    hairMess: smooth(.15, .95, p),    // 髪の乱れ
    posture: smooth(.12, 1.1, p),     // 姿勢の崩れ
    gaitChange: smooth(.26, .95, p),  // 歩き方の変化
    lag: smooth(.24, .90, p),         // 首・腕の遅れ
    tremor: smooth(.07, .33, p) * (1 - smooth(.6, .95, p)), // ふるえ
    fatigue: smooth(.04, .36, p) * (1 - smooth(.62, .95, p) * .6), // だるさ：まぶたが重く、口角が下がる（25%で分かるように）
    scuff: smooth(.45, 1, p),         // 転んだりこすれたりした跡の目安（感染そのものでは汚れない）
    blinkRate: 1 - smooth(.30, .88, p)
  };
}
