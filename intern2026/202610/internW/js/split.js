// 英文と日本語訳を、一文ずつに分けて組にする（セリフを一文ずつ訳つきで表示するため）
// 英文：ピリオドなどで区切る（Ms. Mr. は区切らない）。ごく短いかけら・引用だけのかけらは、前の文にくっつける
// 日本語：。！？ で区切る。数が合わないときは、手で組にした表（OVERRIDE）を使い、それでも合わなければ全体を1組にする
import { OVERRIDE } from './data/pairs_override.js?v=23';
const ABBR = /\b(Ms|Mr|Mrs|Dr|St)\.$/;
export function splitEn(s) {
  const raw = String(s).trim().split(/(?<=[.?!]["”']?)\s+(?=["“']?[A-Z0-9])/);
  const out = [];
  raw.forEach(x => { x = x.trim(); if (!x) return; const prev = out[out.length - 1]; const wcount = x.split(/\s+/).length; if (prev && (ABBR.test(prev) || /^["“]/.test(x) && !/[.?!]["”]$/.test(prev) === false && wcount <= 3 || wcount <= 2 && !/[?!]$/.test(x) && out.length)) out[out.length - 1] = prev + ' ' + x; else out.push(x); });
  return out;
}
export const splitJa = s => String(s).trim().split(/(?<=[。！？!?])(?![」』）)])/).map(x => x.trim()).filter(Boolean);
export function pairs(en, ja) {
  const key = String(en).slice(0, 48);
  if (OVERRIDE[key]) return OVERRIDE[key];
  const E = splitEn(en), J = splitJa(ja);
  if (E.length > 1 && E.length === J.length) return E.map((e, i) => [e, J[i]]);
  return [[en, ja]];
}
