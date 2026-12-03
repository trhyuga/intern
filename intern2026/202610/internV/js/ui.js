// ============================================================
//  画面：戦闘中の表示（HUD）、野営地（出撃・武器・スキル・記録・設定）、結果
// ============================================================
import { THREE, G, on, emit, clamp } from './core.js?v=37';
import { S, save, reset, exportCode, importCode, SLOTS, slotData, slotInfo, saveSlot, loadSlot, deleteSlot, WEAPONS, WEAPON_ORDER, PARTS, PART_SLOTS, SKILLS, SKILL_ORDER, TREE, CHAPTERS, xpNeed, buildOf, weaponLevelCost, weaponMaxLv, canLearn, nodeCost, UNLOCKS, aidLv, AID } from './progress.js?v=37';
import { gunStats } from './weapons.js?v=37';
import { sfx, setVolume, getVolume, setSilentPlay, audioSessionSupported } from './audio.js?v=37';
import { setWake, wakeSupported } from './wake.js?v=37';
import { canFullscreen, needsHomeScreen, isStandalone, enterFullscreen } from './fullscreen.js?v=37';
import { requestGyro } from './input.js?v=37';
import { LORE, campTalk, FRAGMENTS, receptionTalk, rumorOf } from './story.js?v=37';
import { boonList, BOONS, BOON_ORDER, VOWS, VOW_ORDER } from './boons.js?v=37';
import { RANKS, HUNTS, DRILLS, ALLIES, ALLY_ORDER, PROF_NEED, DRILL_DAILY, MEDAL, guild, rankIndex, met, profLv, drillsLeftToday, bountyName, BOND_NAMES, bondTier } from './guild.js?v=37';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function show(id, on = true) { const el = document.getElementById(id); if (el) el.classList.toggle('show', on); }

// ============ HUD ============
const H = {};
export function initHUD() {
  ['hpfill', 'hpghost', 'hptext', 'h-lv', 'h-xp', 'h-cr', 'h-time', 'ammo', 'mag', 'wname', 'swaphint', 'compass', 'obj', 'bossbar', 'banner', 'toast', 'bossintro', 'levelup', 'dmgnums', 'dirs'].forEach(id => H[id] = document.getElementById(id));
  H.cross = $('#hud .cross'); H.hitm = $('#hud .hitm'); H.hurt = $('#hud .hurtflash'); H.vig = $('#hud .vignette'); H.white = $('#hud .flashwhite'); H.slow = $('#hud .timeslow'); H.scope = $('#hud .scopefx');
  H.sk = [$('#hud .sk1'), $('#hud .sk2')]; emit('rune'); H.adsBtn = $('#hud .btn.ads'); H.hpbar = $('#hud .hpbar');
  if (!G.isTouch) document.getElementById('hud').classList.add('notouch');
  // ダメージの向き（8方向）
  for (let k = 0; k < 8; k++) { const i = document.createElement('i'); i.style.transform = `rotate(${k * 45}deg)`; H.dirs.appendChild(i); }
  for (let k = 0; k < 24; k++) { const d = document.createElement('div'); d.className = 'dn'; d.style.display = 'none'; H.dmgnums.appendChild(d); dnPool.push({ el: d, life: 0 }); }
}

export function showHUD(v) { show('hud', v); }

export function refreshHUD() {
  const pl = G.player; if (!pl) return;
  const k = clamp(pl.hp / pl.maxHp, 0, 1);
  H.hpfill.style.width = k * 100 + '%'; H.hpghost.style.width = k * 100 + '%';
  H.hptext.textContent = Math.ceil(pl.hp);
  H.hpbar.classList.toggle('low', k < 0.3);
  H['h-lv'].textContent = S.level; H['h-xp'].style.width = (S.xp / xpNeed(S.level) * 100) + '%';
  H['h-cr'].textContent = G.run ? G.run.crystals : 0;
  const g = pl.arsenal.gun;
  H.ammo.textContent = g.ammo; H.mag.textContent = g.st.mag; H.wname.textContent = g.st.name + (g.st.lv > 1 ? ' +' + (g.st.lv - 1) : '');
  H.ammo.classList.toggle('low', g.ammo <= Math.ceil(g.st.mag * 0.25));
  H.swaphint.style.display = pl.arsenal.guns.length > 1 ? '' : 'none';
  H.sk.forEach((b, i) => {
    const id = pl.skills[i];
    b.style.display = id ? '' : 'none'; if (!id) return;
    b.querySelector('em').textContent = SKILLS[id].icon; b.querySelector('span').textContent = SKILLS[id].name;
  });
}
on('hp', () => { const pl = G.player; if (!pl) return; const k = clamp(pl.hp / pl.maxHp, 0, 1); H.hpfill.style.width = k * 100 + '%'; H.hptext.textContent = Math.ceil(pl.hp); H.hpbar.classList.toggle('low', k < 0.3); });
on('weapon', () => refreshHUD());
on('skills', () => { });

let toastT = 0, bannerT = 0, introT = 0, timeAcc = 0;
export function tickHUD(dt) {
  const pl = G.player; if (!pl) return;
  // 低体力の赤み
  const k = pl.hp / pl.maxHp;
  H.vig.style.background = `radial-gradient(ellipse at center, transparent ${45 + k * 20}%, rgba(120,0,0,${k < 0.35 ? (0.35 - k) * 2 : 0}) 100%)`;
  if (k < 0.25 && !pl.dead) { pl.hbT = (pl.hbT || 0) - dt; if (pl.hbT <= 0) { pl.hbT = 1.1; sfx('heartbeat', 0, 0.5); } }
  // 魔道具の待ち時間
  pl.skills.forEach((id, i) => {
    const b = H.sk[i]; if (!b) return; const cd = pl.skillCDs[i], max = SKILLS[id].cd;
    b.querySelector('.cd').style.setProperty('--p', (cd > 0 ? cd / max * 100 : 0) + '%');
    b.classList.toggle('ready', cd <= 0);
  });
  H.adsBtn.classList.toggle('act', pl.arsenal.ads > 0.5);
  // 構えたときの照準器の黒枠（遠眼鏡のとき）
  const a = pl.arsenal; H.scope.style.opacity = a.gun.st.scope === 'scope2' ? clamp((a.ads - 0.6) * 2.5, 0, 1) : 0;
  H.cross.style.opacity = a.ads > 0.7 && a.gun.st.scope !== 'scope0' ? 0.35 : 1;
  H.cross.classList.toggle('target', pl.autoFiring);
  // 時間
  timeAcc += dt; if (timeAcc > 0.5) { timeAcc = 0; const t = Math.floor(G.run.time); H['h-time'].textContent = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); H['h-cr'].textContent = G.run.crystals; H.ammo.textContent = a.gun.ammo; }
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) H.toast.classList.remove('on'); }
  if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) H.banner.classList.remove('on'); }
  if (introT > 0) { introT -= dt; if (introT <= 0) H.bossintro.classList.remove('on'); }
  // ボスの体力
  if (bossRef) { const b = bossRef; $('#bossbar .bb i').style.width = clamp(b.hp / b.maxHp, 0, 1) * 100 + '%'; if (!b.alive) bossBar(null); }
  // ダメージの数字
  const cam = G.camera, W = window.innerWidth, Hh = window.innerHeight, v = new THREE.Vector3();
  for (const d of dnPool) {
    if (d.life <= 0) continue;
    d.life -= dt; if (d.life <= 0) { d.el.style.display = 'none'; continue; }
    d.p.y += dt * 1.2;
    v.copy(d.p).project(cam);
    if (v.z > 1) { d.el.style.display = 'none'; continue; }
    d.el.style.display = '';
    d.el.style.left = ((v.x + 1) / 2 * W + d.ox) + 'px'; d.el.style.top = ((1 - v.y) / 2 * Hh) + 'px';
    d.el.style.opacity = Math.min(1, d.life * 3);
  }
}

const dnPool = []; let dnHead = 0;
on('dmgNum', (p, dmg, crit) => {
  const d = dnPool[dnHead]; dnHead = (dnHead + 1) % dnPool.length;
  d.p = p.clone(); d.life = 0.8; d.ox = (Math.random() - 0.5) * 30;
  d.el.textContent = Math.round(dmg); d.el.className = 'dn' + (crit ? ' crit' : '');
});
on('hitmark', () => { H.hitm.classList.remove('on'); void H.hitm.offsetWidth; H.hitm.classList.add('on'); });
on('kill', e => { if (e.isTarget) return; H.hitm.classList.add('kill'); setTimeout(() => H.hitm.classList.remove('kill'), 200); });
on('hurt', (ang, d) => {
  H.hurt.style.transition = 'none'; H.hurt.style.opacity = Math.min(1, 0.3 + d / 30); void H.hurt.offsetWidth; H.hurt.style.transition = 'opacity 0.5s'; H.hurt.style.opacity = 0;
  // ang：正面から右回りの角度
  let idx = Math.round(-ang / (Math.PI / 4)); idx = ((idx % 8) + 8) % 8;
  const el = H.dirs.children[idx]; el.style.transition = 'none'; el.style.opacity = 1; void el.offsetWidth; el.style.transition = 'opacity 0.9s'; el.style.opacity = 0;
});
on('flash', () => { H.white.style.transition = 'none'; H.white.style.opacity = 0.7; void H.white.offsetWidth; H.white.style.transition = 'opacity 0.6s'; H.white.style.opacity = 0; });
on('timeslow', v => H.slow.classList.toggle('on', v));
on('toast', t => toast(t));

export function toast(t, dur = 2) { if (!t) return; H.toast.textContent = t; H.toast.classList.add('on'); toastT = dur; }
export function banner(t1, t2, lines = []) {
  H.banner.innerHTML = `<div class="t1">${esc(t1)}</div><div class="t2">${esc(t2)}</div><div class="t3">${lines.map(esc).join('<br>')}</div>`;
  H.banner.classList.add('on'); bannerT = 4.5;
}
export function objective(t, tut) { H.obj.textContent = t || ''; H.obj.classList.toggle('on', !!t); H.obj.classList.toggle('tut', !!tut); }
export function compass(a) {
  if (a === null || !G.player) { H.compass.classList.remove('on'); return; }
  H.compass.classList.add('on');
  // 画面の上が正面
  const fwd = Math.atan2(-Math.sin(G.player.yaw), -Math.cos(G.player.yaw));
  let d = a - fwd; d = Math.atan2(Math.sin(d), Math.cos(d));
  H.compass.querySelector('i').style.transform = `rotate(${-d}rad)`;
}
let bossRef = null;
export function bossBar(b) { bossRef = b; H.bossbar.classList.toggle('on', !!b); if (b) H.bossbar.querySelector('.bn').textContent = b.T.name; }
export function bossIntro(name, line, defeat) {
  H.banner.classList.remove('on'); bannerT = 0;
  H.bossintro.innerHTML = `<div class="bn">${esc(name)}</div><div class="bl">${esc(line)}</div>`;
  H.bossintro.classList.add('on'); introT = (defeat ? 3.6 : 4.5) + Math.max(0, String(line).length - 30) * 0.06; // 長いセリフは、長く出す
}
export function levelUp(lv) { H.levelup.textContent = 'LEVEL UP  ' + lv; H.levelup.classList.remove('on'); void H.levelup.offsetWidth; H.levelup.classList.add('on'); refreshHUD(); }
export function crystalPulse() { const c = $('#hud .crys'); c.classList.remove('pulse'); void c.offsetWidth; c.classList.add('pulse'); H['h-cr'].textContent = G.run ? G.run.crystals : 0; }
export function fragment(n) { banner('聖印の欠片', `SACRED SEAL  ${n} / 7`, ['欠片が、あたたかい光を放っている']); }
export function tutorialHighlight(id) {
  $$('#hud .btn.hl').forEach(b => b.classList.remove('hl'));
  const map = { shoot: '.fire', aim: '.ads', reload: '.reload', sword: '.sword', dash: '.dash', skill: '.sk' };
  if (id && map[id]) $$('#hud .btn' + map[id]).forEach(b => b.classList.add('hl'));
}
export function deathFx() { H.vig.style.background = 'radial-gradient(ellipse at center, rgba(60,0,0,0.5) 0%, rgba(20,0,0,0.95) 100%)'; objective(null); compass(null); bossBar(null); }

// ============ 結果 ============
export function chapterResult(run, next) {
  showHUD(false);
  const ch = CHAPTERS[run.chapter];
  $('#resultpanel').innerHTML = `<h2>${esc(ch.name)} 突破</h2>
    <div class="res-grid"><span>撃破</span><b>${run.kills}</b><span>最大チェイン</span><b>${run.chainMax || 0}</b><span>魂晶（この出撃）</span><b>◆ ${run.crystals}</b><span>経過</span><b>${fmtTime(run.time)}</b><span>騎士のレベル</span><b>${S.level}</b></div>
    ${boonList(run).length ? `<div class="res-note">祝福：${boonList(run).map(b => `${b.icon}${esc(b.name)}${b.n > 1 ? '×' + b.n : ''}`).join('　')}</div>` : ''}
    <div class="res-note">体力が少し回復して、次の章へ進みます。</div>
    <button class="tbtn primary" data-r="next">次の章へ</button>`;
  show('result');
  $('#resultpanel [data-r=next]').onclick = () => { sfx('ok'); show('result', false); next(); };
}
export function runResult(sum) {
  const { kind, run, gained, newFrags } = sum;
  const title = kind === 'dead' ? '力尽きた' : kind === 'retreat' ? '撤退' : '帰還';
  $('#resultpanel').innerHTML = `<h2>${title}</h2>
    <div class="res-grid"><span>到達</span><b>${esc(CHAPTERS[run.chapter].name)}</b><span>撃破</span><b>${run.kills}</b><span>最大チェイン</span><b>${run.chainMax || 0}</b>
    <span>持ち帰った魂晶</span><b>◆ ${gained}${kind === 'dead' || kind === 'retreat' ? '（半分）' : ''}</b><span>得た経験値</span><b>${run.xp}</b>
    <span>上がったレベル</span><b>${run.levelUps}</b><span>経過</span><b>${fmtTime(run.time)}</b></div>
    ${boonList().length ? `<div class="res-note">祝福：${boonList().map(b => `${b.icon}${esc(b.name)}${b.n > 1 ? '×' + b.n : ''}`).join('　')}</div>` : ''}
    ${newFrags.length ? `<div class="res-note">聖印の欠片を手に入れた（${S.fragments.length}/7）</div>` : ''}
    <div class="res-note">${kind === 'dead' ? '魂晶で銃を鍛え、スキルを覚えて、もう一度挑もう。' : ''}</div>
    <button class="tbtn primary" data-r="camp">野営地へ</button>`;
  show('result');
  $('#resultpanel [data-r=camp]').onclick = () => { sfx('ok'); show('result', false); emit('toCamp'); };
}
const fmtTime = t => Math.floor(t / 60) + '分' + String(Math.floor(t % 60)).padStart(2, '0') + '秒';

// ============ 野営地 ============
let tab = 'sortie', armSel = 'bow';
export function openCamp() {
  show('camp'); renderCampHead();
  $$('#camp .tabs button').forEach(b => b.onclick = () => { sfx('ui'); tab = b.dataset.tab; renderCamp(); $('#campmain').scrollTop = 0; });
  renderCamp();
}
function renderCampHead() {
  $('#c-lv').textContent = S.level; $('#c-xp').style.width = (S.xp / xpNeed(S.level) * 100) + '%'; $('#c-cr').textContent = S.crystals;
  const talk = campTalk(S); $('#mentor').innerHTML = `<b>老技師オルド</b>${esc(talk[Math.floor(Date.now() / 9000) % talk.length])}`;
  const skillBtn = $('#camp .tabs [data-tab=skill]'); skillBtn.innerHTML = 'スキル' + (S.sp > 0 ? '<span class="dot"></span>' : '');
  const rk = document.getElementById('c-rank'); if (rk) { const r = RANKS[rankIndex()]; rk.textContent = r.id; rk.title = 'ギルドランク ' + r.id + '「' + r.name + '」'; rk.className = 'rk r' + r.id; }
  const gBtn = $('#camp .tabs [data-tab=guild]'); if (gBtn) gBtn.innerHTML = 'ギルド' + (guild().news.length ? '<span class="dot"></span>' : '');
}
export function renderCamp() {
  $$('#camp .tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  renderCampHead();
  const M = $('#campmain');
  if (tab === 'sortie') M.innerHTML = sortieHTML();
  if (tab === 'arms') M.innerHTML = armsHTML();
  if (tab === 'guild') M.innerHTML = guildHTML();
  if (tab === 'skill') M.innerHTML = skillHTML();
  if (tab === 'record') M.innerHTML = recordHTML();
  if (tab === 'config') M.innerHTML = settingsHTML();
  bindCamp(M);
}

function sortieHTML() {
  let h = `<h3>出撃<small>SORTIE</small></h3>`;
  const cp = S.checkpoint;
  if (cp && CHAPTERS[cp.chapter]) {
    h += `<div class="card on" style="margin-bottom:10px"><div class="nm">中断した出撃があります</div>
      <div class="ds">${esc(CHAPTERS[cp.chapter].name)}・${cp.last > 0 ? '片付けた部屋から' : '章の始まりから'}　体力 ${Math.ceil(cp.hp)} ／ 魂晶 ◆${cp.run.crystals}<br><span class="stat">${fmtDate(cp.date)} の記録</span></div>
      <div class="row"><button class="sbtn go" data-resume>▶ 記録から再開</button><button class="sbtn" data-abandon>あきらめる（魂晶は半分）</button></div></div>`;
  }
  h += `<div class="cards">`;
  if (!S.tutorialDone) h += chapCard(0, true, '操作を覚える短い章。まずはここから。');
  const maxCh = Math.min(5, S.reached);
  for (let i = 1; i <= maxCh; i++) h += chapCard(i, i === S.reached && S.tutorialDone, i === 1 ? '第一章から通して遊ぶと、一回の出撃は20〜30分ほど。' : '途中の章から出撃する。');
  if (S.tutorialDone) h += chapCard(0, false, '操作の練習をもう一度。');
  h += `</div>`;
  // 挑戦の誓約（一度クリアしたら）：選んだぶんだけ、魂晶と経験値が増える
  if (S.clears >= 1) {
    const on = VOW_ORDER.filter(id => S.vows && S.vows[id]);
    h += `<h3 style="margin-top:14px">挑戦の誓約<small>VOWS</small></h3><div class="stat">危険な条件を選ぶと、この出撃で得る魂晶と経験値が増える。${on.length ? `いまの上乗せ <b>+${Math.round(on.reduce((s, id) => s + VOWS[id].reward, 0) * 100)}%</b>` : ''}</div><div class="vows">`;
    VOW_ORDER.forEach(id => { const v = VOWS[id], act = !!(S.vows && S.vows[id]);
      h += `<button class="vow ${act ? 'on' : ''}" data-vow="${id}"><span class="vi">${v.icon}</span><span class="vn">${esc(v.name)}</span><span class="vd">${esc(v.desc)}</span><span class="vr">魂晶・経験値 +${Math.round(v.reward * 100)}%</span></button>`; });
    h += `</div>`;
  }
  if (aidLv() > 0) {
    const al = aidLv();
    h += `<div class="card on" style="margin-top:12px"><div class="nm">ギルドの加護　${al} 段</div><div class="ds">倒れ続けるあなたを、ギルドが後押ししている。クリアすると元に戻る。<br>経験値 +${al * 15}%・魂晶 +${al * 10}%・魔物の体力 -${al * 4}%・攻撃 -${al * 6}%・部屋を片付けると体力 +${al * 8}%${al >= 2 ? '・魔物の数も減る' : ''}${AID.boons() ? `・祝福を ${AID.boons()} つ持って出撃` : ''}${al >= 3 ? '・ルーンゲージ満タンで出撃・ボスの頭守りがゆるむ' : ''}</div></div>`;
  }
  // 出撃前の取引：継承（周回1回〜）・冒険者保険（周回3回〜）
  if (S.clears >= 1) {
    const slots = 1 + (S.clears >= 4 ? 1 : 0) + (S.clears >= 7 ? 1 : 0), hs = S.heirs || [];
    h += `<h3 style="margin-top:14px">ルーンの継承<small>HEIRLOOM</small></h3><div class="stat">祝福を ${slots} つまで預けて、次の主な出撃（第一章〜）に持ち込める。1つ ◆80。預けたものは取り消せば払い戻る。（預け中 ${hs.length}/${slots}）</div><div class="vows">`;
    BOON_ORDER.filter(id => !BOONS[id].rare || S.clears >= 3).forEach(id => {
      const b = BOONS[id], on = hs.includes(id);
      h += `<button class="vow ${on ? 'on' : ''}" data-heir="${id}"><span class="vi">${b.icon}</span><span class="vn">${esc(b.name)}</span><span class="vd">${esc(b.per)}</span><span class="vr">${on ? '預け済み（取り消す）' : '◆80'}</span></button>`;
    });
    h += `</div>`;
  }
  if (S.clears >= 3) {
    h += `<h3 style="margin-top:14px">冒険者保険<small>INSURANCE</small></h3><div class="stat">次に倒れる（または退く）とき、持ち帰る魂晶が半分にならず全部残る。一度きり。</div><div class="row" style="margin-top:6px"><button class="sbtn ${S.insured ? 'go' : ''}" data-insure>${S.insured ? '✓ 加入済み（取り消すと ◆60 戻る）' : '加入する ◆60'}</button></div>`;
  }
  h += `<div class="stat" style="margin-top:10px">クリア <b>${S.clears}</b> 回 ／ 出撃 <b>${S.runs}</b> 回 ／ 聖印の欠片 <b>${S.fragments.length}/7</b>${S.clears ? '　― 周回するほど、魔物は多様に、強くなる' : ''}</div>`;
  return h;
}
function chapCard(i, rec, note) {
  const c = CHAPTERS[i];
  return `<div class="card ${rec ? 'on' : ''}"><div class="chap"><div class="num">${i === 0 ? '序' : i}</div><div><div class="nm">${esc(c.name)}</div><div class="sub">${esc(c.sub)}</div></div></div>
    <div class="ds">${esc(note)}</div><div class="row"><button class="sbtn go" data-go="${i}">${rec ? '▶ 出撃（おすすめ）' : '▶ 出撃'}</button></div></div>`;
}

function statBars(st) {
  const bar = (v, max) => `<i style="width:${clamp(v / max, 0.04, 1) * 100}%"></i>`;
  return `<div class="bars2"><span>威力</span>${bar(st.dmg * st.pellets, 110)}<span>連射</span>${bar(st.rate, 10)}<span>装弾</span>${bar(st.mag, 40)}<span>精度</span>${bar(8 - st.spread, 8)}<span>反動</span>${bar(5 - st.recoil, 5)}</div>`;
}
function armsHTML() {
  let h = `<h3>持ち込む魔導銃<small>LOADOUT</small></h3><div class="stat">二挺まで持って出撃できる。戦いの最中に「持ち替え」で切り替え。</div><div class="cards" style="margin-top:8px">`;
  WEAPON_ORDER.forEach(id => {
    const W = WEAPONS[id], own = !!S.weapons[id], lv = S.weapons[id] || 0, st = gunStats(id);
    const slot = S.loadout.indexOf(id);
    h += `<div class="card ${slot >= 0 ? 'on' : ''} ${own ? '' : 'lock'}"><div class="nm">${esc(W.name)} ${own ? `<span class="stat">Lv${lv}</span>` : ''}</div><div class="sub">${W.sub}</div>
      <div class="ds">${esc(W.desc)}</div>${statBars(st)}<div class="row">`;
    if (!own) h += `<button class="sbtn" data-buyw="${id}" ${S.crystals < W.cost ? 'disabled' : ''}>入手 ◆${W.cost}</button>`;
    else {
      h += `<button class="sbtn" data-slot="${id}:0">${slot === 0 ? '✓ ' : ''}一番手</button><button class="sbtn" data-slot="${id}:1">${slot === 1 ? '✓ ' : ''}二番手</button>`;
      if (lv < weaponMaxLv()) h += `<button class="sbtn" data-upw="${id}" ${S.crystals < weaponLevelCost(lv) ? 'disabled' : ''}>強化 ◆${weaponLevelCost(lv)}</button>`;
      h += `<button class="sbtn" data-arm="${id}">${armSel === id ? '▼ 改造中' : '改造'}</button>`;
    }
    h += `</div></div>`;
  });
  h += `</div>`;
  if (S.weapons[armSel]) {
    const b = buildOf(armSel);
    h += `<h3 style="margin-top:16px">改造：${esc(WEAPONS[armSel].name)}<small>PARTS</small></h3><div class="stat">部品は一度手に入れれば、どの銃にも付け替えられる。</div>`;
    PART_SLOTS.forEach(([slot, label]) => {
      h += `<div style="margin:10px 0 4px;font-size:13px;color:var(--gold)">${label}</div><div class="cards">`;
      PARTS[slot].forEach(p => {
        const own = !!S.parts[p.id], eq = b[slot] === p.id, locked = !own && (p.unlock || 0) > S.clears;
        h += `<div class="card ${eq ? 'on' : ''} ${own ? '' : 'lock'}"><div class="nm" style="font-size:13px">${esc(p.name)}</div><div class="ds">${esc(p.desc)}</div><div class="row">`;
        if (locked) h += `<span class="stat">🔒 周回 ${p.unlock} 回で解放</span>`;
        else if (!own) h += `<button class="sbtn" data-buyp="${p.id}" ${S.crystals < p.cost ? 'disabled' : ''}>入手 ◆${p.cost}</button>`;
        else if (!eq) h += `<button class="sbtn" data-eqp="${slot}:${p.id}">付ける</button>`;
        else h += `<span class="stat">✓ 装着中</span>`;
        h += `</div></div>`;
      });
      h += `</div>`;
    });
  }
  return h;
}

function skillHTML() {
  let h = `<h3>スキルツリー<small>SKILL TREE ― 残り ${S.sp} 点</small></h3><div class="stat">レベルが上がるたびに1点。三つの系統を自由に伸ばせる。</div><div class="tree" style="margin-top:8px">`;
  for (const key in TREE) {
    const br = TREE[key];
    h += `<div class="branch" style="color:${br.color}"><h4>${br.name}</h4>`;
    br.nodes.forEach((n, i) => {
      const got = !!S.tree[n.id], can = canLearn(key, i);
      h += `<div class="node ${got ? 'got' : ''} ${can ? 'can' : ''}" ${can ? `data-learn="${key}:${i}"` : ''}><b>${got ? '✓ ' : ''}${esc(n.name)} <span style="display:inline;color:var(--dim);font-size:10px">${got ? '' : nodeCost(i) + '点'}</span></b><span>${esc(n.desc)}</span>${can ? '<span style="color:var(--gold)">タップで習得</span>' : ''}</div>`;
    });
    h += `</div>`;
  }
  h += `</div><h3 style="margin-top:16px">魔道具<small>ARCANA ― 二つ持ち込める</small></h3><div class="cards">`;
  SKILL_ORDER.forEach(id => {
    const sk = SKILLS[id], own = !!S.skills[id], slot = S.skillLoadout.indexOf(id), locked = !own && (sk.unlock || 0) > S.clears;
    h += `<div class="card ${slot >= 0 ? 'on' : ''} ${own ? '' : 'lock'}"><div class="nm">${sk.icon} ${esc(sk.name)}</div><div class="ds">${esc(sk.desc)}<br><span class="stat">待ち時間 ${sk.cd}秒</span></div><div class="row">`;
    if (locked) h += `<span class="stat">🔒 周回 ${sk.unlock} 回で解放</span>`;
    else if (!own) h += `<button class="sbtn" data-buys="${id}" ${S.crystals < sk.cost ? 'disabled' : ''}>入手 ◆${sk.cost}</button>`;
    else h += `<button class="sbtn" data-sks="${id}:0">${slot === 0 ? '✓ ' : ''}一つ目</button><button class="sbtn" data-sks="${id}:1">${slot === 1 ? '✓ ' : ''}二つ目</button>`;
    h += `</div></div>`;
  });
  return h + `</div>`;
}

function recordHTML() {
  let h = `<h3>聖印の欠片<small>SACRED SEAL ${S.fragments.length}/7</small></h3><div class="frags">`;
  for (let i = 0; i < 7; i++) h += `<i class="${S.fragments.includes(i) ? 'on' : ''}"></i>`;
  h += `</div><div class="stat">${FRAGMENTS.map((f, i) => `${S.fragments.includes(i) ? '◆' : '◇'} ${esc(f)}`).join('　')}</div>`;
  h += `<div class="stat" style="margin-top:6px">${S.clears >= 1 ? '脇道の祠は、魔王を一度倒した後の出撃で現れる。' : '魔王を倒すと、何かがわかるかもしれない。'}</div>`;
  h += `<h3 style="margin-top:14px">戦いの記録<small>RECORD</small></h3><div class="res-grid" style="max-width:420px"><span>騎士のレベル</span><b>${S.level}</b><span>出撃</span><b>${S.runs}</b><span>クリア</span><b>${S.clears}${S.trueClear ? '（真の結末）' : ''}</b><span>倒れた回数</span><b>${S.deaths}</b><span>倒した魔物</span><b>${S.kills}</b></div>`;
  h += `<h3 style="margin-top:14px">周回の解放<small>NEW GAME+</small></h3><div class="stat">魔王を倒して周回を重ねるほど、新しい品や仕組みが増える。</div><div class="stat" style="margin-top:4px">${UNLOCKS.map(u => `${S.clears >= u.at ? '◆' : '◇'} 周回${u.at}回：${esc(u.name)}${S.clears >= u.at ? '' : '（未解放）'}`).join('<br>')}</div>`;
  h += `<h3 style="margin-top:14px">断章<small>FRAGMENTS OF LORE</small></h3>`;
  LORE.forEach(l => {
    const open = l.need === 'frag' ? S.fragments.length > 0 : l.need === 'true' ? S.trueClear : S.clears >= l.need;
    h += open ? `<div class="lore"><b>${esc(l.title)}</b>${esc(l.text)}</div>` : `<div class="lore" style="opacity:.4"><b>？？？</b>まだ読めない（${l.need === 'frag' ? '聖印の欠片を手に入れる' : l.need === 'true' ? '真の結末を見る' : 'クリア ' + l.need + ' 回'}）</div>`;
  });
  h += `<h3 style="margin-top:14px">セーブデータ<small>SAVE SLOTS</small></h3>` + slotsHTML(true);
  if (S.clears >= 1) h += `<div class="row" style="margin-top:8px"><button class="sbtn" data-replay="normal">結末をもう一度見る</button>${S.trueClear ? '<button class="sbtn" data-replay="true">真の結末をもう一度見る</button>' : ''}</div>`;
  return h;
}

// ============ セーブの枠 ============
const fmtDate = t => { if (!t) return ''; const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
function infoText(i) {
  if (!i) return '（空き）';
  return `Lv ${i.level} ／ クリア ${i.clears}${i.trueClear ? '（真）' : ''} ／ 聖印 ${i.frags}/7 ／ ◆${i.crystals}${i.run ? `<br><span style="color:var(--gold)">中断中：${esc(i.run)}</span>` : ''}`;
}
// canSave：いまの状態を枠に保存できる（野営地から）
export function slotsHTML(canSave) {
  let h = `<div class="stat" style="margin-bottom:6px">いまの進み具合はいつも「自動」に保存されます。別に残しておきたいときは、枠1〜${SLOTS}に保存できます。</div>`;
  h += `<div class="card"><div class="nm" style="font-size:13px">自動（いま遊んでいる記録）</div><div class="ds">${infoText(slotInfo(S))}</div></div>`;
  for (let n = 1; n <= SLOTS; n++) {
    const d = slotData(n), i = d && slotInfo(d.profile);
    h += `<div class="card" style="margin-top:6px"><div class="nm" style="font-size:13px">枠${n}${d ? `　<span class="stat">${fmtDate(d.date)}</span>` : ''}</div><div class="ds">${infoText(i)}</div><div class="row">
      ${canSave ? `<button class="sbtn" data-ssave="${n}">ここに保存</button>` : ''}
      ${d ? `<button class="sbtn" data-sload="${n}">読み込む</button><button class="sbtn" data-sdel="${n}" style="border-color:var(--red)">消す</button>` : ''}</div></div>`;
  }
  return h;
}
// done：読み込んだあとに呼ぶ
export function bindSlots(root, rerender, done) {
  root.querySelectorAll('[data-ssave]').forEach(b => b.onclick = () => {
    const n = +b.dataset.ssave;
    if (slotData(n) && !confirm(`枠${n}には記録があります。上書きしますか？`)) return;
    if (saveSlot(n)) { sfx('ok'); toastCamp(`枠${n}に保存しました`); } else { sfx('ng'); alert('保存できませんでした（端末の空き容量が足りない可能性があります）。'); }
    rerender();
  });
  root.querySelectorAll('[data-sload]').forEach(b => b.onclick = () => {
    const n = +b.dataset.sload;
    if (!confirm(`枠${n}の記録を読み込みます。いまの「自動」の記録は、枠${n}の内容に置き換わります。よろしいですか？\n（残しておきたいときは、先に別の枠へ保存してください）`)) return;
    if (loadSlot(n)) { sfx('levelup'); done ? done() : rerender(); } else { sfx('ng'); alert('読み込めませんでした。'); }
  });
  root.querySelectorAll('[data-sdel]').forEach(b => b.onclick = () => {
    const n = +b.dataset.sdel;
    if (!confirm(`枠${n}の記録を消します。元に戻せません。よろしいですか？`)) return;
    deleteSlot(n); sfx('ui'); rerender();
  });
}
function toastCamp(t) { const m = document.getElementById('mentor'); if (m) m.innerHTML = `<b>記録</b>${esc(t)}`; }

// タイトルから開く「つづきから」
export function openLoadModal(onLoaded, onClose) {
  const P = $('#setpanel');
  const render = () => {
    P.innerHTML = `<h3>つづきから<small>LOAD</small></h3>` + slotsHTML(false) + `<button class="tbtn primary" data-cont>自動の記録で続ける</button><button class="tbtn" data-close>もどる</button>`;
    bindSlots(P, render, () => { show('settings', false); onLoaded(); });
    P.querySelector('[data-cont]').onclick = () => { sfx('ok'); show('settings', false); onLoaded(); };
    P.querySelector('[data-close]').onclick = () => { sfx('ui'); show('settings', false); onClose && onClose(); };
  };
  render(); show('settings');
}

// ============ 設定 ============
export function settingsHTML() {
  const st = S.settings, v = getVolume();
  const tog = (k, label, note) => `<div class="setrow"><label>${label}${note ? `<small>${note}</small>` : ''}</label><button class="tog ${st[k] ? 'on' : ''}" data-tog="${k}"></button></div>`;
  const rng = (k, label, min, max, step, val, note) => `<div class="setrow"><label>${label}${note ? `<small>${note}</small>` : ''}</label><input type="range" min="${min}" max="${max}" step="${step}" value="${val}" data-rng="${k}"></div>`;
  return `<h3>設定<small>SETTINGS</small></h3>
    <details class="howto"><summary>遊び方のまとめ</summary>
      <p><b>基本</b>　${G.isTouch ? '左を動かして歩き、右をなぞって見回す。「撃つ」で射撃、「覗く」で狙いやすく、「剣」で近くの敵を斬る。動きながら「回避」で素早く避け、止まって押すと跳ぶ。' : 'WASD で歩き、マウスで見回す（まず画面をクリックして固定）。左クリックで撃ち、右クリックで覗く。F で剣、Space で回避、Q / E で魔道具、Esc で一時停止。'}頭を狙うと会心の一撃。魔物が赤く光ったら攻撃の合図です。</p>
      <p><b>必殺「ルーンブレイド」</b>　敵を倒すとルーンゲージが貯まり、満ちたら${G.isTouch ? '青い「ルーン」ボタン' : ' C キー'}で前方を一気に斬り払う。敵の弾も消え、少しのあいだ無敵。</p>
      <p><b>ルーンの祝福</b>　部屋を片付けるたびに3つから1つ選ぶ、その出撃だけの強化。同じものを重ねるほど強くなる。</p>
      <p><b>チェイン</b>　4秒以内に次を倒すと連鎖。続くほど魂晶が増え、節目で体力が少し戻る。</p>
      <p><b>冒険者ギルド</b>　野営地の「ギルド」で、狩場（気軽に鍛える）・訓練場（腕を磨く）・依頼・仲間を使える。ランクが上がると新しい場所が開く。</p>
      <p><b>挑戦の誓約</b>　一度クリアしたら、出撃前に危険な条件を選べる。そのぶん魂晶と経験値が増える。</p>
    </details>
    ${tog('gyro', 'ジャイロで狙う', 'スマホを傾けて照準を微調整（iPhone では許可を求めます）')}
    ${rng('gyroSens', 'ジャイロの感度', 0.3, 2.5, 0.1, st.gyroSens)}
    ${tog('gyroInvert', 'ジャイロの向きを反転', '動きが逆に感じるときに')}
    ${rng('lookSens', 'なぞる視点の感度', 0.4, 2.2, 0.1, st.lookSens)}
    ${rng('aimAssist', '照準の補助', 0, 1, 0.1, st.aimAssist, '敵の近くで照準が少し吸い付く（タッチ操作のとき）')}
    ${tog('autoFire', '自動射撃', '照準が敵に重なると自動で撃つ（タッチ操作のとき）')}
    ${tog('vibrate', '振動', '対応している端末のみ')}
    ${needsHomeScreen() ? `<div class="setrow"><label>全画面で遊ぶ<small>iPhone の Safari では、ホーム画面に追加して開くと全画面になります</small></label><button class="sbtn" data-ui2="homeguide">方法を見る</button></div>`
      : isStandalone() ? `<div class="setrow"><label>全画面<small>ホーム画面から開いているので、全画面で動いています</small></label></div>`
      : canFullscreen() ? tog('fullscreen', '横向きで全画面にする', '画面に触れたとき、全画面にして横向きに固定します') : ''}
    ${tog('wake', '遊んでいる間、画面を消さない', wakeSupported() ? '自動でスリープしないようにします' : 'この端末・ブラウザでは使えないようです（iPhone は iOS 16.4 以降）')}
    ${tog('silentPlay', 'マナーモード中も音を鳴らす', audioSessionSupported() ? '消音スイッチを入れていても音を出します' : 'この端末・ブラウザでは切り替えられないようです')}
    <div class="setrow"><label>画質<small>カクつくときは「軽い」に</small></label><div class="seg">${['auto', 'high', 'low'].map(q => `<button data-q="${q}" class="${st.quality === q ? 'on' : ''}">${{ auto: '自動', high: '高い', low: '軽い' }[q]}</button>`).join('')}</div></div>
    ${rng('vbgm', '音楽の音量', 0, 1, 0.05, v.bgm)}
    ${rng('vse', '効果音の音量', 0, 1, 0.05, v.se)}
    <div class="setrow"><label>オープニングをもう一度見る</label><button class="sbtn" data-ui2="opening">再生</button></div>
    <div class="setrow"><label>記録を書き出す<small>文字の列をコピーします。ホーム画面のアプリと Safari のあいだや、別の端末へ記録を移せます</small></label><button class="sbtn" data-ui2="export">書き出す</button></div>
    <div class="setrow"><label>記録を読み込む<small>書き出した文字の列を貼り付けます（いまの記録は置き換わります）</small></label><button class="sbtn" data-ui2="import">読み込む</button></div>
    <div class="setrow"><label>記録を消して最初から<small>レベル・武器・聖印などがすべて消えます</small></label><button class="sbtn" data-ui2="reset" style="border-color:var(--red)">消去</button></div>`;
}

export function bindSettings(root, rerender) {
  root.querySelectorAll('[data-tog]').forEach(b => b.onclick = async () => {
    const k = b.dataset.tog;
    if (k === 'gyro' && !S.settings.gyro) {
      const ok = await requestGyro();
      if (!ok) { sfx('ng'); alert('ジャイロを使えませんでした。端末の設定で「モーションと画面の向き」へのアクセスを許可してください。'); return; }
    }
    S.settings[k] = !S.settings[k]; save(); sfx('ui');
    if (k === 'wake') setWake(S.settings.wake);
    if (k === 'silentPlay') setSilentPlay(S.settings.silentPlay);
    if (k === 'fullscreen' && S.settings.fullscreen) enterFullscreen();
    rerender();
  });
  root.querySelectorAll('[data-rng]').forEach(r => r.oninput = () => {
    const k = r.dataset.rng, val = parseFloat(r.value);
    if (k === 'vbgm' || k === 'vse') { const v = getVolume(); v[k === 'vbgm' ? 'bgm' : 'se'] = val; setVolume(v.bgm, v.se); if (k === 'vse') sfx('ui'); return; }
    S.settings[k] = val; save();
  });
  root.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { S.settings.quality = b.dataset.q; save(); emit('quality'); sfx('ui'); rerender(); });
  root.querySelectorAll('[data-ui2]').forEach(b => b.onclick = () => {
    const a = b.dataset.ui2;
    if (a === 'opening') emit('ui', 'opening');
    if (a === 'homeguide') show('homeguide');
    if (a === 'export') {
      const code = exportCode();
      const done = () => alert('記録をコピーしました。読み込む側の「記録を読み込む」に貼り付けてください。');
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(done, () => prompt('この文字の列をすべてコピーしてください', code));
      else prompt('この文字の列をすべてコピーしてください', code);
    }
    if (a === 'import') {
      const code = prompt('書き出した記録（ASHEN1: で始まる文字の列）を貼り付けてください');
      if (code === null) return;
      if (!confirm('いまの記録は、貼り付けた記録に置き換わります。よろしいですか？')) return;
      if (importCode(code)) { sfx('levelup'); alert('記録を読み込みました。'); emit('ui', 'loaded'); }
      else { sfx('ng'); alert('読み込めませんでした。文字の列が途中で切れていないか確かめてください。'); }
    }
    if (a === 'reset') { if (confirm('本当に記録を消しますか？') && confirm('もう一度確認します。消したら元に戻せません。')) { reset(); location.reload(); } }
  });
}

function bindCamp(M) {
  const rerender = () => renderCamp();
  const buy = (cost, fn) => { if (S.crystals < cost) { sfx('ng'); return; } S.crystals -= cost; fn(); save(); sfx('ok'); rerender(); };
  M.querySelectorAll('[data-go]').forEach(b => b.onclick = () => {
    if (S.checkpoint && !confirm('中断した出撃があります。新しく出撃すると、中断した出撃はあきらめたことになります（魂晶は半分を持ち帰ります）。よろしいですか？')) return;
    sfx('ok'); emit('ui', 'go', +b.dataset.go);
  });
  M.querySelectorAll('[data-resume]').forEach(b => b.onclick = () => { sfx('ok'); emit('ui', 'resume'); });
  M.querySelectorAll('[data-abandon]').forEach(b => b.onclick = () => { if (!confirm('中断した出撃をあきらめますか？（持っていた魂晶の半分を持ち帰ります）')) return; emit('ui', 'abandon'); rerender(); });
  bindSlots(M, rerender, () => { emit('ui', 'loaded'); });
  M.querySelectorAll('[data-buyw]').forEach(b => b.onclick = () => { const id = b.dataset.buyw; buy(WEAPONS[id].cost, () => { S.weapons[id] = 1; if (!S.loadout[1]) S.loadout[1] = id; armSel = id; }); });
  M.querySelectorAll('[data-upw]').forEach(b => b.onclick = () => { const id = b.dataset.upw; buy(weaponLevelCost(S.weapons[id]), () => { S.weapons[id]++; }); });
  M.querySelectorAll('[data-slot]').forEach(b => b.onclick = () => {
    const [id, si] = b.dataset.slot.split(':'); const i = +si, other = 1 - i;
    if (S.loadout[other] === id) S.loadout[other] = S.loadout[i];
    S.loadout[i] = id;
    if (!S.loadout[0]) { S.loadout[0] = S.loadout[1]; S.loadout[1] = null; }
    if (S.loadout[0] === S.loadout[1]) S.loadout[1] = null;
    save(); sfx('ui'); rerender();
  });
  M.querySelectorAll('[data-arm]').forEach(b => b.onclick = () => { armSel = b.dataset.arm; sfx('ui'); rerender(); setTimeout(() => { const el = M.querySelector('h3:nth-of-type(2)'); if (el) el.scrollIntoView({ behavior: 'smooth' }); }, 30); });
  M.querySelectorAll('[data-buyp]').forEach(b => b.onclick = () => { const id = b.dataset.buyp; let p; for (const k in PARTS) { const f = PARTS[k].find(x => x.id === id); if (f) p = [k, f]; } if ((p[1].unlock || 0) > S.clears) return; buy(p[1].cost, () => { S.parts[id] = 1; S.build[armSel] = { ...buildOf(armSel), [p[0]]: id }; }); });
  M.querySelectorAll('[data-eqp]').forEach(b => b.onclick = () => { const [slot, id] = b.dataset.eqp.split(':'); S.build[armSel] = { ...buildOf(armSel), [slot]: id }; save(); sfx('ui'); rerender(); });
  M.querySelectorAll('[data-learn]').forEach(b => b.onclick = () => { const [k, i] = b.dataset.learn.split(':'); if (!canLearn(k, +i)) return; S.sp -= nodeCost(+i); S.tree[TREE[k].nodes[+i].id] = true; save(); sfx('levelup'); rerender(); });
  M.querySelectorAll('[data-buys]').forEach(b => b.onclick = () => { const id = b.dataset.buys; if ((SKILLS[id].unlock || 0) > S.clears) return; buy(SKILLS[id].cost, () => { S.skills[id] = 1; }); });
  M.querySelectorAll('[data-sks]').forEach(b => b.onclick = () => {
    const [id, si] = b.dataset.sks.split(':'); const i = +si, other = 1 - i;
    if (S.skillLoadout[other] === id) S.skillLoadout[other] = S.skillLoadout[i];
    S.skillLoadout[i] = id; save(); sfx('ui'); rerender();
  });
  M.querySelectorAll('[data-replay]').forEach(b => b.onclick = () => emit('ui', 'replay', b.dataset.replay));
  bindSettings(M, rerender);
  M.querySelectorAll('[data-heir]').forEach(b => b.onclick = () => {
    const id = b.dataset.heir, hs = S.heirs || (S.heirs = []), slots = 1 + (S.clears >= 4 ? 1 : 0) + (S.clears >= 7 ? 1 : 0), i = hs.indexOf(id);
    if (i >= 0) { hs.splice(i, 1); S.crystals += 80; }
    else if (hs.length < slots && S.crystals >= 80 && (!BOONS[id].rare || S.clears >= 3)) { hs.push(id); S.crystals -= 80; }
    else return;
    save(); sfx('ui'); rerender(); renderCampHead && renderCampHead();
  });
  M.querySelectorAll('[data-insure]').forEach(b => b.onclick = () => {
    if (S.insured) { S.insured = false; S.crystals += 60; }
    else if (S.crystals >= 60 && S.clears >= 3) { S.insured = true; S.crystals -= 60; }
    else return;
    save(); sfx('ui'); rerender(); renderCampHead && renderCampHead();
  });
  M.querySelectorAll('[data-vow]').forEach(b => b.onclick = () => { S.vows = S.vows || {}; const id = b.dataset.vow; S.vows[id] = !S.vows[id]; save(); sfx('ui'); rerender(); });
  M.querySelectorAll('[data-hunt]').forEach(b => b.onclick = () => { sfx('ok'); emit('ui', 'hunt', b.dataset.hunt); });
  M.querySelectorAll('[data-drill]').forEach(b => b.onclick = () => { sfx('ok'); emit('ui', 'drill', b.dataset.drill); });
  M.querySelectorAll('[data-partner]').forEach(b => b.onclick = () => { const g = guild(), id = b.dataset.partner; g.partner = g.partner === id ? null : id; save(); sfx('ui'); rerender(); });
}

// ============ 冒険者ギルド ============
function guildHTML() {
  const g = guild(), ri = rankIndex(), R = RANKS[ri], N = RANKS[ri + 1];
  let h = `<h3>冒険者ギルド<small>ADVENTURERS' GUILD</small></h3>`;
  // お知らせ（昇格・新しい仲間）
  if (g.news.length) { h += `<div class="gnews">${g.news.map(n => `<div>◆ ${esc(n)}</div>`).join('')}</div>`; g.news = []; save(); setTimeout(renderCampHead, 0); }
  // ランク
  const k = N ? (g.pts - R.need) / (N.need - R.need) : 1;
  h += `<div class="recept"><b>受付嬢セラ</b>${esc(receptionTalk(S.clears || 0, R.id))}</div>`;
  if (S.clears >= 1) h += `<div class="recept"><b>酒場の噂</b>${rumorOf(S.clears).map(esc).join('<br>')}</div>`;
  h += `<div class="grank"><div class="gbadge r${R.id}"><b>${R.id}</b></div><div class="ginfo">
    <div class="nm">ランク ${R.id}　${esc(R.name)}</div>
    <div class="gbar"><i style="width:${clamp(k, 0, 1) * 100}%"></i></div>
    <div class="stat">ギルドの点（GP） <b>${g.pts}</b>${N ? `　／　次のランク ${N.id} まで <b>${N.need - g.pts}</b>` : '　／　最高のランク'}</div>
    <div class="ds">${esc(R.perk)}${N ? `<br><span class="stat">次：${esc(N.perk)}</span>` : ''}</div></div></div>
    <div class="stat" style="margin:4px 0 2px">GP は、章のボス・狩場の踏破・訓練のメダル・依頼で貯まる。</div>`;
  // 依頼の掲示板
  h += `<h3 style="margin-top:14px">依頼の掲示板<small>BOUNTIES</small></h3><div class="cards">`;
  g.bounties.forEach(b => {
    h += `<div class="card"><div class="nm" style="font-size:13px">${esc(bountyName(b))}</div>
      <div class="gbar sm"><i style="width:${b.got / b.need * 100}%"></i></div>
      <div class="ds">${b.got} / ${b.need} 体　報酬 ◆${b.cr}・GP +${b.pts}</div></div>`;
  });
  h += `</div><div class="stat" style="margin-top:4px">本筋の章でも狩場でも、倒せば数えられる。達成すると、すぐに報酬が入る（これまでの達成 ${g.bountyDone} 件）。</div>`;
  // 狩場
  h += `<h3 style="margin-top:14px">狩場<small>HUNTING GROUNDS</small></h3><div class="stat">本筋とは別に、気軽に鍛える場所。魂晶と経験値は本筋の6〜8割だが、自分で退けば全部持ち帰れる。</div><div class="cards" style="margin-top:6px">`;
  HUNTS.forEach(H => {
    const open = ri >= H.rank, rec = g.hunts[H.id];
    h += `<div class="card ${open ? '' : 'lock'}"><div class="nm">${esc(H.name)} <span class="stat">${H.lv}</span></div><div class="sub">${H.sub}</div>
      <div class="ds">${esc(H.desc)}</div>
      <div class="stat">${H.endless ? `自己ベスト：${rec && rec.wave ? '第 ' + rec.wave + ' 波' : 'まだ記録なし'}　自己ベストを超えた波ごとに GP +4` : `ヌシ：${esc(H.nushiName)}　踏破 GP +${H.pts}${rec ? `（踏破 ${rec.clears} 回）` : '（初回は2倍）'}`}</div>
      <div class="row">${open ? `<button class="sbtn go" data-hunt="${H.id}">${H.endless ? '▶ 闘技場に挑む' : '▶ 狩りに出る'}</button>` : `<span class="stat">ランク ${RANKS[H.rank].id} から</span>`}</div></div>`;
  });
  h += `</div>`;
  // 訓練場
  const left = drillsLeftToday();
  h += `<h3 style="margin-top:14px">訓練場<small>TRAINING YARD</small></h3><div class="stat">メダルを取るとGP。熟練の段が上がると、少しだけ強くなる（各5段まで）。熟練が伸びるのは1日 ${DRILL_DAILY} 回まで（今日は残り <b>${left}</b> 回）。</div><div class="cards" style="margin-top:6px">`;
  DRILLS.forEach(D => {
    const rec = g.drills[D.id] || { best: 0, prof: 0, medal: 0 }, lv = profLv(D.id);
    const nx = PROF_NEED[lv + 1];
    h += `<div class="card"><div class="nm">${esc(D.name)} <span class="medal m${rec.medal}">${rec.medal ? MEDAL[rec.medal] : ''}</span></div><div class="sub">${D.sub}</div>
      <div class="ds">${esc(D.desc)}</div>
      <div class="stat">最高 <b>${rec.best}</b> ${D.unit}　メダル 銅${D.medals[0]}・銀${D.medals[1]}・金${D.medals[2]}</div>
      <div class="stat">${esc(D.prof)}　<b>${lv}</b> / 5 段</div>
      <div class="gbar sm"><i style="width:${nx ? (rec.prof - PROF_NEED[lv]) / (nx - PROF_NEED[lv]) * 100 : 100}%"></i></div>
      <div class="row"><button class="sbtn go" data-drill="${D.id}">▶ 挑戦</button></div></div>`;
  });
  h += `</div>`;
  // 仲間
  const canPick = ri >= 3;
  h += `<h3 style="margin-top:14px">仲間<small>COMPANIONS</small></h3><div class="stat">仲間は呼べば来るとは限らない。危ないときに駆けつけたり、ふらりと加勢に来たりする。${canPick ? '狩場には、出会った仲間を一人指名して連れて行ける。' : 'ランク C になると、狩場に仲間を指名できる。'}</div><div class="cards" style="margin-top:6px">`;
  ALLY_ORDER.forEach(id => {
    const A = ALLIES[id], m = met(id), rec = g.allies[id];
    if (!m) { h += `<div class="card lock"><div class="nm">？？？</div><div class="ds">${esc(A.how)}</div></div>`; return; }
    h += `<div class="card ${g.partner === id ? 'on' : ''}"><div class="nm"><span class="adot" style="background:${A.color}"></span>${esc(A.name)}</div><div class="sub">${A.sub}</div>
      <div class="ds">${esc(A.desc)}</div><div class="stat">ともに倒した魔物 ${rec.assists} 体　／　親しさ <b>${BOND_NAMES[bondTier(id)]}</b></div>
      ${canPick ? `<div class="row"><button class="sbtn" data-partner="${id}">${g.partner === id ? '✓ 狩場に指名中' : '狩場に指名する'}</button></div>` : ''}</div>`;
  });
  h += `</div>`;
  return h;
}

// 狩場の結果
export function huntResult(sum) {
  const { kind, run, gained, pts, first, metSaint, H, best, prevBest, reached } = sum;
  showHUD(false);
  const title = H.endless ? (reached > 0 ? `${H.name}　第 ${reached} 波を突破` : H.name) : kind === 'clear' ? `${H.name} 踏破` : kind === 'dead' ? '力尽きた' : '狩りを切り上げた';
  $('#resultpanel').innerHTML = `<h2>${esc(title)}</h2>
    <div class="res-grid"><span>撃破</span><b>${run.kills}</b><span>持ち帰った魂晶</span><b>◆ ${gained}${kind === 'dead' ? (H.endless ? '（8割）' : '（半分）') : ''}</b>
    <span>得た経験値</span><b>${run.xp}</b>${H.endless ? `<span>自己ベスト</span><b>第 ${Math.max(reached, prevBest || 0)} 波${best ? '　更新！' : ''}</b><span>最大チェイン</span><b>${run.chainMax || 0}</b>` : ''}${pts ? `<span>ギルドの点</span><b>GP +${pts}${first ? '（初回）' : ''}</b>` : ''}<span>経過</span><b>${fmtTime(run.time)}</b></div>
    ${metSaint ? `<div class="res-note">聖女ミリアを守り抜いた。<br>${esc(ALLIES.milia.hello)}<br>冒険者ギルドの仲間になった。</div>` : ''}
    ${H.id === 'crypt' && !met('milia') ? `<div class="res-note">${kind === 'clear' ? '聖女は倒れてしまった……。' : '聖女は、まだ地下墓に取り残されている。'}もう一度、地下墓へ向かおう。</div>` : ''}
    <button class="tbtn primary" data-r="camp">野営地へ</button>`;
  show('result');
  $('#resultpanel [data-r=camp]').onclick = () => { sfx('ok'); show('result', false); emit('toCamp'); };
}
// 訓練の結果
export function drillResult(r, retry) {
  const D = r.D;
  $('#resultpanel').innerHTML = `<h2>${esc(D.name)}　${r.score} ${D.unit}</h2>
    <div class="res-big medal m${r.medal}">${r.medal ? MEDAL[r.medal] + 'メダル' : 'メダルなし'}${r.best ? '　<small>自己ベスト！</small>' : ''}</div>
    <div class="res-grid"><span>熟練点</span><b>${r.profGain ? '+' + r.profGain : '今日はもう伸びない'}</b><span>熟練の段</span><b>${r.lv} / 5${r.lvUp ? '　段が上がった！' : ''}</b>
    ${r.pts ? `<span>ギルドの点</span><b>GP +${r.pts}</b>` : ''}<span>今日の残り</span><b>${drillsLeftToday()} 回</b></div>
    <div class="res-note">${esc(D.prof)}</div>
    <div class="row" style="justify-content:center;gap:10px"><button class="tbtn" data-r="retry">もう一度</button><button class="tbtn primary" data-r="camp">野営地へ</button></div>`;
  show('result');
  $('#resultpanel [data-r=camp]').onclick = () => { sfx('ok'); show('result', false); emit('toCamp'); };
  $('#resultpanel [data-r=retry]').onclick = () => { sfx('ok'); show('result', false); retry(); };
}

// ルーンゲージ（必殺ボタンのふち）
on('rune', () => {
  const r = (G.run && G.run.rune) || 0;
  // 序章（操作の練習）と訓練場では、必殺は使わないので隠す
  const hide = !!(G.run && (G.run.mode === 'drill' || (G.run.mode === 'main' && G.run.chapter === 0)));
  document.querySelectorAll('#runegauge, #hud .btn.ult').forEach(el => { el.style.visibility = hide ? 'hidden' : ''; });
  const g = document.getElementById('runegauge');
  if (g) { g.querySelector('i').style.width = r + '%'; g.classList.toggle('ready', r >= 100); }
  const b = document.querySelector('#hud .btn.ult'); if (!b) return;
  b.style.setProperty('--p', r + '%'); b.classList.toggle('ready', r >= 100);
});

// 必殺のカットイン（技の名前を大きく見せる）
on('cutin', (t, sub) => {
  const el = document.getElementById('cutin'); if (!el) return;
  el.innerHTML = `<b>${esc(t)}<small>${esc(sub || '')}</small></b>`;
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
});

// 連続撃破（チェイン）の表示
let chainEl = null;
function chainRefs() { if (!chainEl) chainEl = { box: document.getElementById('chain'), n: document.getElementById('chain-n'), l: document.getElementById('chain-l'), bar: document.getElementById('chain-bar') }; return chainEl; }
export function chain(n, t) {
  const c = chainRefs(); if (!c.box) return;
  if (n < 2) { c.box.classList.remove('on'); return; }
  c.n.textContent = n; c.box.classList.add('on');
  c.box.classList.remove('hit'); void c.box.offsetWidth; c.box.classList.add('hit');
  c.box.dataset.tier = n >= 30 ? 4 : n >= 20 ? 3 : n >= 10 ? 2 : n >= 5 ? 1 : 0;
}
export function chainTick(k) { const c = chainRefs(); if (c.bar) c.bar.style.width = clamp(k, 0, 1) * 100 + '%'; }
export function chainMilestone(label) {
  const c = chainRefs(); if (!c.l) return;
  c.l.textContent = label; c.l.classList.remove('on'); void c.l.offsetWidth; c.l.classList.add('on');
}

// ルーンの祝福を選ぶ（3つの中から1つ。キーボードは 1・2・3）
let boonKey = null;
export function openBoon(choices, pick) {
  const row = document.getElementById('boonrow');
  row.innerHTML = choices.map((b, i) => `<button class="bcard ${b.rare ? 'rare' : ''}" data-b="${b.id}">
    <span class="bkey">${i + 1}</span><span class="bicon">${b.icon}</span><span class="bname">${esc(b.name)}</span>
    <span class="bdesc">${esc(b.per)}</span>
    <span class="bstack">${b.have ? `いま ${b.have} 段 → ${b.have + 1} 段` : '新しい祝福'}${b.rare ? '　<b>希少</b>' : ''}</span></button>`).join('');
  show('boon');
  let chosen = false;
  const done = (id, byClick) => {
    if (chosen) return; chosen = true;
    document.removeEventListener('keydown', boonKey); show('boon', false);
    // 同じキーが、選んだ直後のゲームに届いて武器を持ち替えないよう、すこし遅らせる
    setTimeout(() => { pick(id); if (byClick && !G.isTouch) { try { const r = G.renderer.domElement.requestPointerLock(); if (r && r.catch) r.catch(() => { }); } catch (e) { } } }, 60);
  };
  row.querySelectorAll('[data-b]').forEach(el => el.onclick = () => { sfx('ok'); done(el.dataset.b, true); });
  boonKey = e => { const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code); if (i >= 0 && choices[i]) { e.preventDefault(); sfx('ok'); done(choices[i].id, false); } };
  document.addEventListener('keydown', boonKey);
}
// 一時停止の画面に、いま効いている祝福を並べる
export function pauseBoons() {
  const el = document.getElementById('pauseboons'); if (!el) return;
  const l = boonList();
  const vw = G.run && G.run.vows ? VOW_ORDER.filter(id => G.run.vows[id]) : [];
  el.innerHTML = (vw.length ? `<div class="pbtitle">挑戦の誓約</div>` + vw.map(id => `<div class="pbrow"><span class="bicon">${VOWS[id].icon}</span><b>${esc(VOWS[id].name)}</b>　<span>${esc(VOWS[id].desc)}</span></div>`).join('') : '') + (l.length ? `<div class="pbtitle">いま効いている祝福</div>` + l.map(b => `<div class="pbrow"><span class="bicon">${b.icon}</span><b>${esc(b.name)}</b>${b.n > 1 ? ` ×${b.n}` : ''}　<span>${esc(b.desc(b.n))}</span></div>`).join('') : '');
}

// 仲間のひとこと／癒しの数字と画面のふち
const sayQ = []; let sayBusy = false;
function showSay() {
  const el = document.getElementById('allysay'); if (!el || sayBusy || !sayQ.length) return;
  const [name, color, text] = sayQ.shift(); sayBusy = true;
  el.innerHTML = `<span class="adot" style="background:${color}"></span><b>${esc(name)}</b>${esc(text)}`;
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  setTimeout(() => { el.classList.remove('on'); setTimeout(() => { sayBusy = false; showSay(); }, 350); }, 2800);
}
// 2人が同時に話すときは、順番に出す
on('allySay', (name, color, text) => { if (sayQ.length > 3) sayQ.shift(); sayQ.push([name, color, text]); showSay(); });
on('healNum', (p, amt) => {
  if (amt < 1) return;
  const d = dnPool[dnHead]; dnHead = (dnHead + 1) % dnPool.length;
  d.p = p.clone(); d.life = 1.1; d.ox = (Math.random() - 0.5) * 20;
  d.el.textContent = '+' + Math.round(amt); d.el.className = 'dn heal';
});
on('healfx', () => { const el = document.querySelector('#hud .healflash'); if (!el) return; el.style.transition = 'none'; el.style.opacity = 0.6; void el.offsetWidth; el.style.transition = 'opacity 1.1s'; el.style.opacity = 0; });

// 戦闘中の仲間の体力
let alliesQ = false;
on('allies', () => {
  if (alliesQ) return; alliesQ = true;
  requestAnimationFrame(() => { alliesQ = false; renderAllies(); });
});
function renderAllies() {
  const box = document.getElementById('allies'); if (!box) return;
  box.innerHTML = G.allies.filter(a => a.alive).map(a => `<div class="ally"><span class="adot" style="background:${a.D.color}"></span><span class="an">${esc(a.D.name)}</span><span class="abar"><i style="width:${clamp(a.hp / a.maxHp, 0, 1) * 100}%"></i></span></div>`).join('');
}

// 一時停止やタイトルから開く設定
export function openSettingsModal(back) {
  const P = $('#setpanel');
  const render = () => { P.innerHTML = settingsHTML() + `<button class="tbtn primary" data-close>もどる</button>`; bindSettings(P, render); P.querySelector('[data-close]').onclick = () => { sfx('ui'); show('settings', false); back && back(); }; };
  render(); show('settings');
}
