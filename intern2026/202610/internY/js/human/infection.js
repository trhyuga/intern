// ============================================================
//  感染の進み具合（0〜1）→ 見た目と動きの連続値。状態を持たない純粋な計算だけを置く
//  0 正常 / .15〜.30 初期 / .35〜.55 進行 / .60〜.85 転化 / .85〜 完全
// ============================================================
export const sat = v => Math.max(0, Math.min(1, v));
export const smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export function getVisualInfection(infection) {
  const p = sat(infection);
  return {
    pallor: smooth(.05, .50, p),      // 血の気が引く
    circles: smooth(.08, .60, p),     // 目の下のくま
    mottling: smooth(.22, .85, p),    // まだら
    veins: smooth(.30, .80, p),       // 血管が浮く
    eyeHaze: smooth(.30, .95, p),     // 目の濁り
    eyeRoll: smooth(.55, 1.0, p),     // 白目をむく
    drySkin: smooth(.35, 1.0, p),     // 乾き
    crumble: smooth(.62, 1.0, p),     // ひび・はがれ
    jawSlack: smooth(.48, .96, p),    // あごの脱力
    tension: smooth(.12, .40, p) * (1 - smooth(.55, .85, p) * .75), // 眉間の緊張（途中で強く、最後は抜ける）
    asymmetry: smooth(.25, .85, p),   // 左右差
    hairMess: smooth(.15, .95, p),    // 髪の乱れ
    posture: smooth(.20, 1.0, p),     // 姿勢の崩れ
    gaitChange: smooth(.36, .95, p),  // 歩き方の変化
    lag: smooth(.30, .90, p),         // 首・腕の遅れ
    tremor: smooth(.10, .35, p) * (1 - smooth(.6, .95, p)), // ふるえ
    blinkRate: 1 - smooth(.35, .85, p)
  };
}
