/* サイコス — 画面と進行（iPhone縦画面向け） */
(function () {
  const S = SAI;
  const SND = S.snd;
  const $ = (s, r = document) => r.querySelector(s);
  const PCOL = ['#ff7a59', '#4cc9f0', '#9be564', '#c77dff'];
  const app = $('#app');
  let G = null;
  const UI = { phase: 'idle', tab: 'slots', viewPos: {}, hl: {}, log: [], speed: 1, rollRes: null, endRes: null, cur: 0, tiles: [], finalSaid: false };
  let wn = 0;
  // 復帰して記録を早送りしているあいだは待たない（ときどきだけ画面を休ませる）
  const wait = (ms) => (NET.catching && ++wn % 40 ? Promise.resolve() : new Promise((r) => setTimeout(r, NET.catching ? 0 : ms * UI.speed)));

  function h(tag, props, ...kids) {
    const e = document.createElement(tag);
    if (props) for (const k in props) {
      const v = props[k];
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v;
      else if (k === 'style') e.style.cssText = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat(9)) { if (kid == null || kid === false) continue; e.append(kid.nodeType ? kid : document.createTextNode(kid)); }
    return e;
  }
  const icon = (n, cls = '') => h('span', { class: 'ic ' + cls, html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${S.ICONS[n]}</svg>` });
  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const face = (n, cls = '') => h('div', { class: 'dieface ' + cls }, PIPS[n].map((i) => h('i', { style: `left:${[24, 50, 76][i % 3]}%;top:${[24, 50, 76][(i / 3) | 0]}%` })));
  const fa = (n, css, cls = '') => { const e = face(n, cls); e.style.cssText = css; return e; };
  const cur = () => G.players[G.cur];
  const humans = () => G.players.filter((p) => !p.cpu).length;
  const NET = S.net;
  const crnd = (n) => Math.floor(Math.random() * n);                     // 見た目だけの乱数（ゲームの乱数列は使わない）
  // 復帰中（UI.replay）は、自分の席も「記録の再現」として他の人と同じ扱いにする
  const isMe = (p) => !p.cpu && (!NET.on || (p.id === UI.me && !UI.replay));              // この端末で操作する人
  const isRemote = (p) => NET.on && !p.cpu && (p.id !== UI.me || !!UI.replay);             // 別の端末で操作する人
  // 別の端末の人の操作を待つ。切断の印（auto）が来たら、その席をCPU代行に切り替えて返す
  async function remote(p, until) {
    const m = await NET.pump(p.seat, until, (mm) => applyCmd(p, mm));
    if (m.k === 'auto') goAuto(p);
    return m;
  }
  function goAuto(p) {
    p.auto = true; p.cpu = true;
    say(`${p.name}${p.id === UI.me ? '（あなた）' : ''}が切断中：CPUが代わりに進めます`);
    if (!NET.catching) toast(`${p.name}：切断中（CPU代行）`);
  }
  function endReplay() { UI.replay = false; NET.endCatch(true); SND.quiet(false); if (UI.speed0 != null) { UI.speed = UI.speed0; UI.speed0 = null; } }
  const send = (m) => { if (NET.on) NET.send(m); };
  const pc = (p) => (p.monster ? '#ff6b7a' : PCOL[p.id % 4]);

  /* ---------- 共通部品 ---------- */
  function sheet(render, o = {}) {
    return new Promise((res) => {
      const ov = h('div', { class: 'ov' + (o.center ? ' center' : '') });
      const box = h('div', { class: 'sheet' });
      const close = (v) => { ov.classList.add('out'); setTimeout(() => ov.remove(), 220); res(v); };
      box.append(render(close));
      ov.append(box);
      if (!o.lock) ov.addEventListener('click', (e) => { if (e.target === ov) close(null); });
      app.append(ov);
      requestAnimationFrame(() => requestAnimationFrame(() => ov.classList.add('in')));
    });
  }
  function toast(t) { const e = h('div', { class: 'toast' }, t); app.append(e); setTimeout(() => e.remove(), 1800); }
  function say(t) { UI.log.unshift(t); if (UI.log.length > 80) UI.log.pop(); const m = $('#msg'); if (m) m.textContent = t; if (UI.tab === 'log') renderPanel(); }
  function floatText(t, color) { const b = $('#board'); if (!b) return; const e = h('div', { class: 'float', style: color ? `color:${color}` : '' }, t); b.append(e); setTimeout(() => e.remove(), 1200); }
  function cardEl(c, o = {}) {
    const d = S.def(c);
    return h('div', { class: `card t${c.tier} k-${c.kind}${o.big ? ' big' : ''}${o.mini ? ' mini' : ''}${o.dis ? ' dis' : ''}`, onclick: o.onclick },
      h('div', { class: 'cband' }, h('span', { class: 'kind' }, c.kind === 'move' ? '移動' : 'バトル'), h('span', { class: 'cost' + (o.price != null && o.price < S.cost(c) ? ' sale' : '') }, o.price != null ? o.price : S.cost(c))),
      icon(d.i, 'cic'), h('div', { class: 'cn' + (d.n.length > 6 ? ' long' : '') }, d.n), h('div', { class: 'cd' }, S.desc(c)), h('div', { class: 'ctier' }, S.TIERS[c.tier].n));
  }
  const miniEl = (c) => h('span', { class: `mc t${c.tier} k-${c.kind}` }, icon(S.def(c).i));


  /* ---------- サウンド設定・カード図鑑 ---------- */
  function togRow(label, sub, key, slim) {
    const b = h('button', { class: 'tg mdt' }, '');
    const paint = () => { b.textContent = SND.st[key] ? 'ON' : 'OFF'; b.className = 'tg mdt' + (SND.st[key] ? ' on' : ''); };
    b.onclick = () => { SND.unlock(); SND.toggle(key); paint(); };
    paint();
    return h('div', { class: 'prow mdrow' + (slim ? ' slim' : '') }, h('div', { class: 'nm' }, h('div', {}, label), h('small', {}, sub)), b);
  }
  const soundRows = (slim) => [togRow('効果音', 'カード・移動・ダメージなどの音', 'sfx', slim), togRow('BGM', 'タイトルとゲーム中の音楽', 'bgm', slim)];
  function showSound() {
    sheet((close) => h('div', {}, h('h3', {}, 'サウンド'), h('div', { class: 'setup', style: 'max-width:none;margin-top:8px' }, soundRows()),
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => close() }, '閉じる'))));
  }
  function showDex() {
    let kind = 'move';
    sheet((close) => {
      const list = h('div', { class: 'dex' }), tabs = h('div', { class: 'seg' });
      function draw() {
        tabs.innerHTML = '';
        [['move', '移動カード'], ['battle', 'バトルカード']].forEach(([k, n]) => tabs.append(h('button', { class: kind === k ? 'on' : '', onclick: () => { kind = k; draw(); } }, n)));
        list.innerHTML = '';
        (kind === 'move' ? S.MOVE : S.BATTLE).forEach((d, type) => {
          const cs = [0, 1, 2].map((tier) => ({ kind, type, tier }));
          list.append(h('div', { class: 'dexc k-' + kind },
            h('div', { class: 'dh' }, icon(d.i, 'dic'), h('b', {}, d.n), h('small', {}, kind === 'move' ? '移動' : 'バトル')),
            cs.map((c) => h('div', { class: 'dr t' + c.tier }, h('span', { class: 'dt' }, S.TIERS[c.tier].n), h('span', { class: 'dd' }, S.desc(c)), h('span', { class: 'dp' }, 'コスト' + S.cost(c))))));
        });
        list.scrollTop = 0;
      }
      draw();
      return h('div', {}, h('h3', {}, 'カード図鑑'),
        h('p', { class: 'lead' }, '全16種類。小・中・強で、効果の大きさとコストが変わります'), tabs, list,
        h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => close() }, '閉じる')));
    });
  }

  /* ---------- タイトル ---------- */
  function showTitle() {
    app.innerHTML = '';
    let manual = true; try { manual = localStorage.getItem('saikosu.manualDice') !== '0'; } catch (e) {}
    const st = { n: 3, cpu: [false, true, true, true], manual };
    const sec = h('section', { id: 'title', class: 'screen' });
    const rows = h('div'), seg = h('div', { class: 'seg' });
    function draw() {
      seg.innerHTML = '';
      [2, 3, 4].forEach((n) => seg.append(h('button', { class: st.n === n ? 'on' : '', onclick: () => { st.n = n; draw(); } }, n + '人')));
      rows.innerHTML = '';
      for (let i = 0; i < st.n; i++) rows.append(h('div', { class: 'prow' },
        h('i', { class: 'dot', style: `background:${PCOL[i]};color:${PCOL[i]}` }), h('div', { class: 'nm' }, 'プレイヤー ' + (i + 1)),
        h('button', { class: 'tg' + (st.cpu[i] ? ' cpu' : ''), onclick: () => { st.cpu[i] = !st.cpu[i]; draw(); } }, st.cpu[i] ? 'CPU' : '人間')));
    }
    draw();
    const mdBtn = h('button', { class: 'tg' + (st.manual ? '' : ' cpu'), onclick: () => { st.manual = !st.manual; try { localStorage.setItem('saikosu.manualDice', st.manual ? '1' : '0'); } catch (e) {} mdBtn.textContent = st.manual ? 'ON' : 'OFF'; mdBtn.className = 'tg mdt' + (st.manual ? ' on' : ''); } }, st.manual ? 'ON' : 'OFF');
    mdBtn.className = 'tg mdt' + (st.manual ? ' on' : '');
    const mdRow = h('div', { class: 'prow mdrow slim' }, h('div', { class: 'nm' }, h('div', {}, 'ダイスを自分で振る')), mdBtn);
    sec.append(
      h('div', { class: 'hero' }, h('img', { src: 'img/board.jpg', alt: '', draggable: 'false' })),
      h('div', { class: 'logowrap' }, h('div', { class: 'logo' }, h('span', { class: 'lb' }, 'サイコス'), h('span', { class: 'lf' }, 'サイコス')), h('div', { class: 'logoline' }, h('i'), h('b', {}, 'SAIKOSU'), h('i'))),
      h('div', { class: 'setup' }, h('h4', {}, 'プレイ人数', h('span', { class: 'hint' }, '　人間を2人以上にすると1台を回して対戦')), seg, rows, mdRow, soundRows(true)),
      h('div', { class: 'tbtns' }, h('button', { class: 'btn sub2 small', onclick: showRules }, 'ルール'), h('button', { class: 'btn sub2 small', onclick: showDex }, 'カード図鑑'), h('button', { class: 'btn sub2 small', onclick: () => showOnline() }, 'オンライン'), h('button', { class: 'btn', onclick: () => start(st) }, 'ゲーム開始')));
    SND.bgm('title');
    app.append(sec);
  }

  /* ---------- オンライン対戦（ロビー） ---------- */
  function startOnline(info) {
    let manual = true; try { manual = localStorage.getItem('saikosu.manualDice') !== '0'; } catch (e) {}
    NET.onLobby = null; UI.netGone = false;
    // 接続が切れた：同じ端末で開き直して、同じ席に戻る（部屋が残っていれば親に、親がいなければ後継の親に自動でつなぎ直す）
    const reconnect = (title, text) => {
      if (UI.netGone) return; UI.netGone = true; SND.quiet(false);
      sheet((close) => h('div', {}, h('h3', {}, title), h('p', { class: 'lead' }, text), h('div', { class: 'row' }, h('button', { class: 'btn sub2', onclick: () => { NET.session.clear(); location.href = location.pathname; } }, 'やめる'),
        h('button', { class: 'btn', onclick: () => location.reload() }, '今すぐ再接続'))), { lock: true, center: true });
      setTimeout(() => location.reload(), 1800);
    };
    NET.onClose = (why) => (why === 'migrate'
      ? reconnect('親が交代します', '新しい親の部屋につなぎ直しています…')
      : reconnect('接続が切れました', '同じ席につなぎ直しています…（戻るまでは、あなたの席はCPUが代わりに進めます）'));
    // 自分の席がCPU代行にされた（親が切断と判断した）
    NET.onKicked = () => reconnect('つなぎ直します', '通信が不安定だったため、あなたの席をCPUが代わりに進めています。つなぎ直して、あなたの次の番から戻ります…');
    // 自分が親を引き継いだ
    NET.onTakeover = () => { say('親が切れたため、あなたが親を引き継ぎました'); toast('親を引き継ぎました'); render(); };
    // ホスト側：参加者の切断／復帰
    NET.onPeer = (seat, up) => {
      const p = G && G.players.find((x) => x.seat === seat); if (!p) return;
      if (up) { say(`${p.name}が再接続しました（次の番から戻ります）`); toast(`${p.name}：再接続`); }
      else { say(`${p.name}の接続が切れました。CPUが代わりに進めます`); toast(`${p.name}：切断`); }
      render();
    };
    NET.onCaught = () => {
      if (UI.speed0 != null) { UI.speed = UI.speed0; UI.speed0 = null; } SND.quiet(false); if (UI.replay) say('再接続しました。あなたの番になったら操作できます');
      if (NET.wasHost && !NET.host && !UI.offered) { UI.offered = true; setTimeout(offerHandback, 600); }
    };
    start({ n: info.n, cpu: Array.from({ length: info.n }, (_, i) => i >= info.n - (info.cpu | 0)), manual }, { seed: info.seed, seat: info.seat, n: info.n, names: info.names, resume: !!info.resume });
  }
  // 元の親が戻ってきて、いまの状況に追いついた：親に戻るかどうかを尋ねる
  function offerHandback() {
    if (!NET.on || NET.host || G.ended) return;
    sheet((close) => h('div', {}, h('h3', {}, '親に戻りますか？'), h('p', { class: 'lead' }, 'この部屋はもともとあなたが親でした。戻ると、全員の画面が数秒止まり、部屋が切り替わってあなたが親になります。このまま参加者として遊び続けることもできます。'),
      h('div', { class: 'row' }, h('button', { class: 'btn sub2', onclick: () => close() }, 'このまま'), h('button', { class: 'btn', onclick: () => { close(); NET.handback(); } }, '親に戻る'))), { center: true });
  }
  // 画面を開き直したとき、保存してある記録から対戦に戻る
  function resumeFlow(rec) {
    sheet((close) => {
      const msg = h('p', { class: 'lead' }, '対戦に戻っています…');
      const quit = () => { NET.session.clear(); NET.onLobby = null; NET.reset(); close(); };
      const fail = (t) => { msg.textContent = t; };
      const begin = (m) => { close(); startOnline({ seed: m.seed, n: m.n, seat: m.seat, names: m.names, cpu: m.cpu, resume: true }); };
      NET.onLobby = (m) => {
        if (m.k === 'resume') begin(m);
        else if (m.k === 'lobby' && m.full) { NET.session.clear(); fail('この対戦には戻れませんでした（終わった、または席が無効です）。'); NET.reset(); }
        else if (m.k === 'gone') fail('接続が切れました。');
      };
      const asGuest = (codes, token, retryMs, onErr) => NET.joinRoom(codes, '', (ev) => { if (ev.error) onErr(ev.error); else if (ev.connected) msg.textContent = '接続しました。ゲームの経過を受け取っています…'; }, { token, retryMs, wasHost: rec.wasHost });
      (async () => {
        try { await NET.load(); } catch (e) { return fail('PeerJSを読み込めませんでした。通信状況を確かめてください。'); }
        const gaveUp = (e) => { fail(netErr(e) + '（「やめる」でタイトルへ）'); };
        if (rec.role === 'guest') return asGuest(NET.codesFor(rec, true), rec.token, 90000, gaveUp);
        // 親だった端末：後継の親が引き継いでいれば、その部屋に参加者として入る。いなければ、同じ部屋を作り直す
        const tk = rec.tokens || {};
        const hostAgain = () => { msg.textContent = '部屋を作り直しています…'; NET.hostResume(rec, (ev) => { if (ev.error) fail(netErr(ev.error)); else if (ev.ready) { close(); startOnline({ seed: rec.seed, n: rec.n, seat: rec.seat, names: rec.names, cpu: rec.cpu, resume: true }); } }); };
        asGuest(NET.codesFor(rec, false), tk[rec.seat], 3500, hostAgain);
      })();
      return h('div', {}, h('h3', {}, '対戦に戻る'), msg, h('div', { class: 'row' }, h('button', { class: 'btn sub2', onclick: quit }, 'やめる')));
    }, { lock: true, center: true });
  }
  const NET_ERR = { 'peer-unavailable': '部屋が見つかりません。コードを確かめてください（部屋をつくった人が画面を開いたままか確認してください）。', network: 'ネットワークに接続できません。', 'server-error': '取り次ぎサーバーに接続できません。', 'socket-error': '取り次ぎサーバーに接続できません。', 'socket-closed': '取り次ぎサーバーとの接続が切れました。', 'browser-incompatible': 'このブラウザはオンライン対戦に対応していません。' };
  const netErr = (t) => NET_ERR[t] || `接続できませんでした（${t}）`;
  function showOnline(prefill) {
    sheet((close) => {
      const body = h('div', {});
      const quit = () => { NET.onLobby = null; NET.reset(); close(); };
      const set = (...kids) => { body.innerHTML = ''; body.append(...kids); };
      const row = (...b) => h('div', { class: 'row' }, ...b);
      const nick = h('input', { class: 'roomin nick', maxlength: 8, placeholder: 'ニックネーム', value: NET.nick.get(), autocomplete: 'off' });
      const nickRow = () => h('div', { class: 'nickrow' }, h('label', {}, '名前（ニックネーム）'), nick);
      const myNick = () => { const v = NET.clean(nick.value); NET.nick.set(v); return v; };
      const roster = (names, me) => h('div', { class: 'roster' }, names.map((nm, i) => h('div', { class: 'rr' + (i === me ? ' me' : '') }, h('span', { class: 'rn' }, i + 1), h('span', {}, nm || 'プレイヤー' + (i + 1)), i === 0 ? h('small', {}, '親') : null, i === me ? h('small', {}, 'あなた') : null)));
      function menu() {
        NET.onLobby = null; NET.reset();
        set(h('h3', {}, 'オンライン対戦'), h('p', { class: 'lead' }, '別々のスマホ同士で対戦します（2〜4人）。部屋をつくった人が「親」になり、ほかの人は部屋コードで入ります。全員がこのページを開いておいてください。'), nickRow(),
          row(h('button', { class: 'btn', onclick: hostFlow }, '部屋をつくる'), h('button', { class: 'btn', onclick: () => joinFlow() }, '部屋に入る')), row(h('button', { class: 'btn sub2', onclick: quit }, '閉じる')));
      }
      async function hostFlow() {
        const name = myNick();
        set(h('h3', {}, '部屋をつくる'), h('p', { class: 'lead' }, '準備中…'));
        try { await NET.load(); } catch (e) { return fail('PeerJSを読み込めませんでした。通信状況を確かめてください。'); }
        let code = null, names = [name], cpu = 0;
        const draw = () => {
          const link = location.origin + location.pathname + '?room=' + code, count = names.length, total = count + cpu;
          const inp = h('input', { class: 'roomlink', readonly: 'readonly', value: link, onclick: (e) => e.target.select() });
          const cp = h('button', { class: 'btn sub2 small', onclick: async () => { try { await navigator.clipboard.writeText(link); cp.textContent = 'コピーしました'; } catch (e) { inp.select(); cp.textContent = '選択しました'; } } }, 'リンクをコピー');
          set(h('h3', {}, '部屋をつくる'), h('p', { class: 'lead' }, 'ほかの人に、この部屋コードかリンクを伝えてください'), h('div', { class: 'roomcode' }, code), h('div', { class: 'rl' }, inp, cp),
            h('p', { class: 'lead' }, `参加者 ${count} 人 ＋ CPU ${cpu} 人（合計 ${total} / 4 人）`), roster(names.concat(Array.from({ length: cpu }, (_, i) => 'CPU' + (i + 1))), 0),
            h('div', { class: 'row' }, h('span', { class: 'lead sm' }, 'CPUの人数'), h('button', { class: 'btn sub2 small', disabled: cpu <= 0, onclick: () => { cpu = NET.setCpu(cpu - 1); draw(); } }, '−'), h('b', {}, String(cpu)), h('button', { class: 'btn sub2 small', disabled: count + cpu >= 4, onclick: () => { cpu = NET.setCpu(cpu + 1); draw(); } }, '＋')),
            row(h('button', { class: 'btn sub2', onclick: menu }, 'やめる'), h('button', { class: 'btn', disabled: total < 2, onclick: () => { const info = NET.startGame(); close(); startOnline(info); } }, total < 2 ? '2人以上で開始' : `${total}人で開始`)));
        };
        NET.hostRoom(name, (ev) => { if (ev.error) return fail(netErr(ev.error)); if (ev.code) code = ev.code; if (ev.names) names = ev.names; if (ev.cpu != null) cpu = ev.cpu; if (code) draw(); });
      }
      async function joinFlow(code0) {
        const inp = h('input', { class: 'roomin', maxlength: 8, placeholder: '部屋コード', autocapitalize: 'characters', value: code0 || '' });
        const msg = h('p', { class: 'lead' }, 'ホストに教えてもらったコードを入力してください');
        const go = async () => {
          const code = inp.value.trim(); if (!code) return;
          const name = myNick();
          msg.textContent = '接続しています…';
          try { await NET.load(); } catch (e) { msg.textContent = 'PeerJSを読み込めませんでした。通信状況を確かめてください。'; return; }
          NET.onLobby = (m) => {
            if (m.k === 'lobby') {
              if (m.full) { msg.textContent = 'この部屋は満員か、すでに始まっています。'; NET.reset(); }
              else set(h('h3', {}, '部屋に入りました'), h('p', { class: 'lead' }, `参加者 ${m.count} 人${m.cpu ? ' ＋ CPU ' + m.cpu + ' 人' : ''}。ホストが開始するのを待っています…`), roster((m.names || []).concat(Array.from({ length: m.cpu | 0 }, (_, i) => 'CPU' + (i + 1))), m.seat), row(h('button', { class: 'btn sub2', onclick: () => { quit(); } }, 'やめる')));
            }
            else if (m.k === 'start') { close(); startOnline({ seed: m.seed, n: m.n, seat: m.seat, names: m.names, cpu: m.cpu }); }
            else if (m.k === 'gone') msg.textContent = '接続が切れました。';
          };
          NET.joinRoom(code, name, (ev) => { if (ev.error) { msg.textContent = netErr(ev.error); NET.reset(); } else if (ev.connected) msg.textContent = '接続しました。ホストが開始するのを待っています…'; });
        };
        set(h('h3', {}, '部屋に入る'), nickRow(), inp, msg, row(h('button', { class: 'btn sub2', onclick: menu }, '戻る'), h('button', { class: 'btn', onclick: go }, 'つなぐ')));
      }
      function fail(t) { set(h('h3', {}, 'オンライン対戦'), h('p', { class: 'lead' }, t), row(h('button', { class: 'btn', onclick: menu }, '戻る'))); }
      if (prefill) joinFlow(prefill); else menu();
      return body;
    }, { lock: true, center: true });
  }
  function showRules() {
    sheet((close) => h('div', {}, h('h3', {}, 'あそびかた'), h('div', { class: 'rules', html: `
      <h4>目的</h4><p>コインを得点に交換して <b>100点</b> を目指します。20ラウンド終了でも終わり、いちばん得点が高い人の勝ちです。</p>
      <h4>1手番の流れ</h4><ul><li><b>① ロール</b>：サイコロを振り、出目と同じ番号のスロットにあるカード（移動用）が発動。連鎖もあり、同じカードは1手番に1回まで。</li><li><b>② 移動</b>：出目の数だけ進み、止まったマスの効果。</li><li><b>③ ショップ</b>：場のカードは競売、伏せの山札は固定価格。1手番に最大5枚。</li><li><b>④ ビルド</b>：手札をスロットに置く（コスト無し・枚数制限なし）。外すときはコストの半額を払い、捨て札へ。</li></ul>
      <h4>マス</h4><ul><li>コイン：額＋自分の周回数（スタートの通過回数）</li><li>カード：山から1枚引く（スタートは中、ほかは小）</li><li>バトル：相手を1人選び、掛け金を決めて勝負</li><li>モンスター：スライム・ゴーレム・ドラゴンのどれかがランダムに現れ、1対1で戦う（強いほど出にくい）。勝つと銀行から報酬、負けると少しだけコインを失う</li></ul>
      <h4>バトル</h4><p>止まった人が先攻。HPは20。交互にサイコロを振り、出目がダメージ。出目のスロットのバトル用カードも発動。勝者は掛け金を奪い、銀行から少額ももらいます。</p>
      <h4>カード</h4><p>枠の色が強さです：<b>銅＝小</b>／<b>銀＝中</b>／<b>金＝強</b>。青い帯が移動用、赤い帯がバトル用。</p>
      <div class="pics"><img src="img/cards_move.jpg" alt=""><img src="img/cards_battle.jpg" alt=""></div>
      <h4>得点</h4><p>コインは手番中いつでも 1コイン＝1点 に交換できます。交換したぶんは戻せません。</p>
      <h4>競売</h4><p>開始価格はカードのコスト。ただし場に売れ残ったカードは、2ラウンドごとに1コインずつ安くなります（最低でもコストの半分・切り上げ）。最低1コインずつ上乗せして、誰も上げなくなったら最高額の人が落札。</p>
      <p style="margin-top:12px;color:#8d97bb">※カードの効果の数値は試作用の叩き台です。</p>` }),
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => close() }, '閉じる'))));
  }

  /* ---------- 開始 ---------- */
  async function start(st, net) {
    UI.manual = !!st.manual && !q.has('demo');
    if (net) S.seed(net.seed); else S.unseed();   // オンライン対戦は全員が同じ種の乱数で動かす
    let cfg = Array.from({ length: st.n }, (_, i) => ({ cpu: st.cpu[i] }));
    const hc = cfg.filter((c) => !c.cpu).length;
    let hi = 0, ci = 0;
    cfg.forEach((c, i) => { c.name = c.cpu ? 'CPU' + (++ci) : (hc === 1 ? 'あなた' : 'プレイヤー' + (++hi)); c.seat = i; if (net) c.name = i === net.seat ? 'あなた' : ((net.names && net.names[i]) || 'プレイヤー' + (i + 1)); });
    // 先手決め：サイコロで大きい出目の人から（同点は振り直し）
    let cand = cfg.map((_, i) => i), shown = [];
    while (cand.length > 1) {
      const rolls = cand.map((i) => ({ i, r: S.rnd(6) + 1 })); shown.push(rolls);
      const mx = Math.max(...rolls.map((x) => x.r)); cand = rolls.filter((x) => x.r === mx).map((x) => x.i);
    }
    const first = cand[0];
    const dieCell = (x, fixed) => h('div', { style: 'text-align:center' }, h('div', { style: 'font-size:11px;color:#8d97bb;margin-bottom:4px' }, cfg[x.i].name), fixed ? fa(x.r, 'width:46px;height:46px;border-radius:13px') : h('div', { class: 'qdie' }, '?'));
    if (net && net.resume) { /* 復帰：先手決めは終わっているので飛ばす（乱数は同じだけ使い済み） */ }
    else if (!(UI.manual && hc > 0 && !net)) {
      SND.sfx('roll'); setTimeout(() => SND.sfx('land'), 420 * UI.speed);
      await sheet((close) => h('div', {}, h('h3', {}, '先手決め'), h('p', { class: 'lead' }, 'サイコロの大きい目の人から始めます'),
        shown.map((rs, k) => h('div', { class: 'srow', style: 'justify-content:center;gap:16px' }, k ? h('small', { style: 'color:#8d97bb' }, '振り直し') : null, rs.map((x) => dieCell(x, true)))),
        h('p', { class: 'lead', style: 'margin-top:14px' }, `先手は ${cfg[first].name}`),
        h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => close() }, 'はじめる'))), { lock: true, center: true });
    } else {
      // 人間がボタンで振る（出目は先に決めた乱数のとおり。確率やルールは変わらない）
      await sheet((close) => {
        const list = h('div'), foot = h('p', { class: 'lead', style: 'margin-top:14px;min-height:22px' }), row = h('div', { class: 'row' });
        const box = h('div', {}, h('h3', {}, '先手決め'), h('p', { class: 'lead' }, 'サイコロの大きい目の人から始めます'), list, foot, row);
        (async () => {
          for (let k = 0; k < shown.length; k++) {
            const rs = shown[k], cells = rs.map((x) => dieCell(x, false));
            list.append(h('div', { class: 'srow', style: 'justify-content:center;gap:16px' }, k ? h('small', { style: 'color:#8d97bb' }, '振り直し') : null, cells));
            const b = h('button', { class: 'btn' }, 'サイコロを振る'); row.innerHTML = ''; row.append(b);
            await new Promise((r) => { b.onclick = r; });
            row.innerHTML = ''; SND.sfx('roll');
            for (let i = 0; i < 8; i++) { cells.forEach((c) => { c.lastChild.replaceWith(fa(crnd(6) + 1, 'width:46px;height:46px;border-radius:13px')); }); await wait(70); }
            rs.forEach((x, j) => cells[j].lastChild.replaceWith(fa(x.r, 'width:46px;height:46px;border-radius:13px'))); SND.sfx('land');
            await wait(400);
          }
          foot.textContent = `先手は ${cfg[first].name}`;
          row.append(h('button', { class: 'btn', onclick: () => close() }, 'はじめる'));
        })();
        return box;
      }, { lock: true, center: true });
    }
    cfg = cfg.slice(first).concat(cfg.slice(0, first));
    G = S.newGame(cfg);
    G.players.forEach((p, i) => { p.seat = cfg[i].seat; });
    UI.me = net ? cfg.findIndex((c) => c.seat === net.seat) : 0;
    UI.replay = !!(net && net.resume);
    if (UI.replay) { UI.speed0 = UI.speed; UI.speed = 0.0005; SND.quiet(true); }
    SND.bgm('game');
    Object.assign(UI, { phase: 'idle', tab: 'slots', viewPos: {}, hl: {}, log: [], cur: 0, finalSaid: false });
    buildGame();
    say(`${cur().name}の番からスタート`);
    loop();
  }


  /* ---------- 盤面の背景（森と遺跡）。SVGで描く ---------- */
  function sceneSVG() {
    let seed = 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    const pine = (x, y, sc, c1, c2) => `<g transform="translate(${x} ${y}) scale(${sc})"><rect x="-3" y="22" width="6" height="12" fill="#1a1109"/><path d="M0-34 L15-6 H-15Z" fill="${c1}"/><path d="M0-22 L19 8 H-19Z" fill="${c2}"/><path d="M0-8 L23 24 H-23Z" fill="${c1}"/></g>`;
    const oak = (x, y, sc, c) => `<g transform="translate(${x} ${y}) scale(${sc})"><rect x="-4" y="6" width="8" height="26" fill="#22160b"/><circle cx="0" cy="-6" r="19" fill="${c}"/><circle cx="-13" cy="4" r="13" fill="${c}"/><circle cx="13" cy="4" r="13" fill="${c}"/><circle cx="-5" cy="-12" r="9" fill="rgba(255,255,255,.07)"/></g>`;
    const pillar = (x, y, hgt, broken) => `<g transform="translate(${x} ${y})"><rect x="-9" y="${-hgt}" width="18" height="${hgt}" fill="#6f8478"/><rect x="-9" y="${-hgt}" width="6" height="${hgt}" fill="rgba(255,255,255,.14)"/><rect x="-12" y="-4" width="24" height="6" fill="#586b60"/>${broken ? `<path d="M-9 ${-hgt} l5 -5 l4 4 l5 -6 l5 7Z" fill="#6f8478"/>` : `<rect x="-12" y="${-hgt - 6}" width="24" height="7" fill="#7f958a"/>`}<path d="M-9 ${-hgt / 2} q5 8 0 16" stroke="#3f7a43" stroke-width="3" fill="none"/></g>`;
    let t = '';
    // 外周の木（奥→手前）
    const spots = [[18, 18], [60, 8], [110, 14], [170, 6], [235, 12], [290, 8], [345, 16], [382, 24], [10, 80], [392, 90], [8, 160], [394, 170], [10, 250], [392, 262], [10, 340], [392, 350], [16, 420], [60, 432], [120, 426], [190, 434], [250, 428], [315, 432], [370, 424], [394, 416]];
    spots.forEach(([x, y], i) => { const sc = 0.9 + rnd() * 0.6; t += i % 3 === 0 ? oak(x, y + 10, sc, i % 2 ? '#2a5a35' : '#1f4a2b') : pine(x, y + 14, sc, i % 2 ? '#1d4d2f' : '#17402a', '#256339'); });
    // 中央の遺跡（石の広場・柱・アーチ）
    const ruins = `<ellipse cx="200" cy="225" rx="118" ry="132" fill="rgba(120,150,130,.10)" stroke="rgba(170,205,185,.30)" stroke-width="2"/>
      <ellipse cx="200" cy="225" rx="96" ry="108" fill="none" stroke="rgba(170,205,185,.20)" stroke-width="1.5" stroke-dasharray="3 7"/>
      <ellipse cx="200" cy="225" rx="66" ry="74" fill="rgba(10,25,18,.35)" stroke="rgba(240,200,98,.22)" stroke-width="2"/>
      ${Array.from({ length: 16 }, (_, i) => { const a = i / 16 * Math.PI * 2; return `<circle cx="${200 + Math.cos(a) * 82}" cy="${225 + Math.sin(a) * 92}" r="2" fill="rgba(240,200,98,.35)"/>`; }).join('')}
      ${pillar(120, 168, 54, true)}${pillar(282, 172, 62, false)}${pillar(112, 300, 40, true)}${pillar(290, 296, 48, true)}
      <path d="M156 118 V86 a44 44 0 0 1 88 0 V118" fill="none" stroke="#6f8478" stroke-width="9" opacity=".75"/><path d="M156 118 V86 a44 44 0 0 1 88 0 V118" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="3" opacity=".75"/>`;
    // 蛍
    let ff = ''; for (let i = 0; i < 14; i++) ff += `<circle class="ff" style="animation-delay:${(rnd() * 4).toFixed(1)}s" cx="${(30 + rnd() * 340).toFixed(0)}" cy="${(30 + rnd() * 380).toFixed(0)}" r="${(1.4 + rnd() * 1.4).toFixed(1)}" fill="#e8ff9a"/>`;
    return `<svg viewBox="0 0 400 450" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      <defs><radialGradient id="gr" cx="50%" cy="48%" r="70%"><stop offset="0" stop-color="#2c5a3d"/><stop offset=".55" stop-color="#16382a"/><stop offset="1" stop-color="#0a1c14"/></radialGradient>
      <radialGradient id="gl" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="rgba(240,220,140,.28)"/><stop offset="1" stop-color="rgba(240,220,140,0)"/></radialGradient></defs>
      <rect width="400" height="450" fill="url(#gr)"/>
      <ellipse cx="200" cy="225" rx="170" ry="190" fill="url(#gl)"/>
      ${t}${ruins}
      <ellipse cx="90" cy="360" rx="120" ry="26" fill="rgba(200,230,210,.07)"/><ellipse cx="320" cy="110" rx="110" ry="22" fill="rgba(200,230,210,.07)"/>
      ${ff}</svg>`;
  }

  /* ---------- ゲーム画面の骨組み ---------- */
  function buildGame() {
    app.innerHTML = '';
    const g = h('section', { id: 'game', class: 'screen' },
      h('div', { class: 'hud' }, h('div', { class: 'rd', id: 'rd' }),
        h('div', { class: 'hb' }, h('button', { id: 'spd', onclick: () => { UI.speed = UI.speed === 1 ? 0.4 : 1; $('#spd').textContent = UI.speed === 1 ? '×1' : '×2'; } }, '×1'),
          h('button', { onclick: showDex }, '図鑑'), h('button', { onclick: showRules }, 'ルール'), h('button', { onclick: showSound }, '音'), h('button', { onclick: quit }, '中断'))),
      h('div', { class: 'players', id: 'players' }),
      h('div', { id: 'boardWrap' }, h('div', { id: 'board' }, h('div', { class: 'scene', html: sceneSVG() }), h('svg', { id: 'ring' }), h('div', { id: 'center' }, h('button', { id: 'die', onclick: () => rollClick() }, face(6)), h('div', { id: 'hint' })))),
      h('div', { id: 'msg' }),
      h('div', { id: 'dock' }, h('div', { class: 'tabs', id: 'tabs' }), h('div', { id: 'panel' })),
      h('div', { id: 'bar' }));
    app.append(g);
    const b = $('#board');
    UI.tiles = S.BOARD.map((t, i) => {
      const e = h('div', { class: 'tile ' + (t.t === 'card' ? 'tcard d' + t.d : t.t) + (t.t === 'coin' ? ' r' + Math.min(4, t.v) : '') });
      e.append(h('span', { class: 'ix' }, i + 1));
      if (t.t === 'coin') e.append(h('span', { class: 'tn' }, t.v));
      else if (t.t === 'card') e.append(icon('card'), h('span', { class: 'tt' }, S.TIERS[t.d].n));
      else if (t.t === 'monster') e.append(icon('monster'), h('span', { class: 'tt' }, '魔物'));
      else e.append(icon('swords'));
      if (t.start) e.append(icon('flag', 'flag'));
      b.append(e); return e;
    });
    UI.tokens = G.players.map((p) => { const e = h('div', { class: 'token', style: `--c:${pc(p)}` }, p.name.replace(/[^A-Za-z0-9]/g, '').slice(-1) || p.name[0]); b.append(e); return e; });
    new ResizeObserver(layout).observe($('#boardWrap'));
    render(); layout();
  }
  function quit() { sheet((close) => h('div', {}, h('h3', {}, 'ゲームを中断しますか？'), h('p', { class: 'lead' }, NET.on ? '中断すると、あなたの席はCPUが代わりに進めます（あとから戻ることはできなくなります）。' : '進行中のゲームは保存されません。'),
    h('div', { class: 'row' }, h('button', { class: 'btn sub2', onclick: () => close() }, 'つづける'), h('button', { class: 'btn danger', onclick: () => { NET.session.clear(); location.reload(); } }, '中断する'))), { center: true }); }

  let geo = null;
  function layout() {
    const b = $('#board'); if (!b || !G) return;
    const W = b.clientWidth, H = b.clientHeight, ts = Math.max(34, Math.min(46, W * 0.115));
    const rx = W / 2 - ts / 2 - 4, ry = H / 2 - ts / 2 - 4, n = S.BOARD.length;
    geo = { W, H, ts, pos: [] };
    b.style.setProperty('--ts', ts + 'px');
    UI.tiles.forEach((e, i) => {
      const th = ((i - S.START) / n) * 2 * Math.PI + Math.PI / 2;
      const x = W / 2 + rx * Math.cos(th), y = H / 2 + ry * Math.sin(th);
      geo.pos[i] = [x, y]; e.style.cssText = `left:${x}px;top:${y}px;width:${ts}px;height:${ts}px`;
    });
    const ring = $('#ring'); ring.setAttribute('viewBox', `0 0 ${W} ${H}`);
    ring.innerHTML = `<ellipse cx="${W / 2}" cy="${H / 2}" rx="${rx}" ry="${ry}" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="2" stroke-dasharray="3 7"/>`;
    placeTokens();
  }
  function placeTokens() {
    if (!geo) return;
    const at = {};
    G.players.forEach((p) => { const pos = UI.viewPos[p.id] != null ? UI.viewPos[p.id] : p.pos; (at[pos] = at[pos] || []).push(p); });
    for (const pos in at) at[pos].forEach((p, k, a) => {
      const [x, y] = geo.pos[pos], off = a.length > 1 ? (k - (a.length - 1) / 2) * 13 : 0;
      const t = UI.tokens[p.id]; t.style.left = x + off + 'px'; t.style.top = y + (a.length > 1 ? (k % 2 ? 7 : -7) : 0) + 'px';
      t.classList.toggle('act', p === cur() && !G.ended);
    });
  }

  /* ---------- 描画 ---------- */
  function render() {
    if (!G || !$('#rd')) return;
    $('#rd').innerHTML = `ラウンド <b>${G.round}</b> / ${S.ROUNDS}` + (G.final ? '<span class="fin">最終ラウンド</span>' : '');
    const pl = $('#players'); pl.innerHTML = '';
    G.players.forEach((p) => pl.append(h('button', { class: 'chip' + (p === cur() ? ' act' : ''), style: `--c:${pc(p)}`, onclick: () => viewPlayer(p) },
      h('div', { class: 'top' }, h('i'), p.name, p.laps ? `・${p.laps}周` : ''), h('div', { class: 'sc' }, p.score, h('small', {}, '点')),
      h('div', { class: 'co' }, icon('coin'), p.coins), h('div', { class: 'bar', style: `width:${Math.min(100, p.score)}%` }))));
    const cp = cur();
    UI.tiles.forEach((e, i) => { if (S.BOARD[i].t === 'coin') $('.tn', e).textContent = S.coinAt(cp, i); });
    placeTokens(); renderPanel(); renderBar();
    const d = $('#die'); d.classList.toggle('can', UI.phase === 'roll' && isMe(cp));
    $('#hint').textContent = UI.phase === 'roll' && isMe(cp) ? 'タップして振る' : '';
  }
  function renderPanel() {
    const p = NET.on ? G.players[UI.me] : cur(), tabs = $('#tabs'), pn = $('#panel'); if (!tabs) return;
    tabs.innerHTML = '';
    [['slots', 'スロット'], ['hand', `手札 ${p.hand.length}`], ['log', 'ログ']].forEach(([k, t]) => tabs.append(h('button', { class: UI.tab === k ? 'on' : '', onclick: () => { UI.tab = k; renderPanel(); } }, t)));
    pn.innerHTML = '';
    if (UI.tab === 'slots') pn.append(slotsEl(p, (s) => slotSheet(p, s)));
    else if (UI.tab === 'hand') pn.append(h('div', { class: 'hand' }, p.hand.length ? p.hand.map((c) => cardEl(c, { onclick: () => handSheet(p, c) })) : h('div', { class: 'none' }, '手札はありません')));
    else pn.append(h('div', { class: 'log' }, UI.log.map((t) => h('div', {}, t))));
  }
  function slotsEl(p, onclick) {
    return h('div', { class: 'slots' }, p.slots.map((cs, s) => h('button', { class: 'slot' + (UI.hl[p.id + ':' + s] ? ' hl' : ''), onclick: () => onclick(s) },
      face(s + 1, 'sm pip'), cs.length ? h('div', { class: 'stack' }, cs.slice(0, 6).map(miniEl)) : h('div', { class: 'empty' }, '空'), cs.length ? h('span', { class: 'n' }, cs.length + '枚') : null)));
  }
  function renderBar() {
    const bar = $('#bar'); bar.innerHTML = ''; const p = cur(), mine = isMe(p) && !G.ended;
    const conv = h('button', { class: 'btn sub2 conv', disabled: !mine || !['roll', 'shop', 'build'].includes(UI.phase) || p.coins < 1, onclick: () => convertSheet(p) }, icon('coin'), '得点へ');
    let main;
    if (UI.phase === 'roll' && mine) main = h('button', { class: 'btn', onclick: rollClick }, icon('dice'), 'サイコロを振る');
    else if (UI.phase === 'build' && mine) main = h('button', { class: 'btn', onclick: endClick }, 'ターン終了');
    else main = h('button', { class: 'btn sub2', disabled: true }, p.cpu || isRemote(p) ? `${p.name} が考え中…` : '…');
    bar.append(conv, main);
    if (NET.on && NET.host && isRemote(p) && !G.ended && UI.phase !== 'busy') bar.append(h('button', { class: 'btn sub2 small', onclick: () => NET.forceAuto(p.seat) }, 'CPUに任せる'));
  }
  function viewPlayer(p) {
    sheet((close) => h('div', {}, h('h3', {}, `${p.name}`), h('p', { class: 'lead' }, `${p.score}点 ・ コイン${p.coins} ・ 手札${p.hand.length}枚 ・ ${p.laps}周`),
      h('div', { style: 'height:170px;border-radius:16px;background:rgba(0,0,0,.25)' }, slotsEl(p, () => { })), h('div', { class: 'row' }, h('button', { class: 'btn sub2', onclick: () => close() }, '閉じる'))));
  }
  function slotSheet(p, s) {
    const canEdit = UI.phase === 'build' && p === cur() && isMe(p);
    sheet((close) => {
      const box = h('div', {}, h('h3', {}, `スロット ${s + 1}`), h('p', { class: 'lead' }, `出目が${s + 1}のときに発動（${p.slots[s].length}枚）`));
      if (!p.slots[s].length) box.append(h('p', { class: 'lead' }, '何も置かれていません'));
      p.slots[s].forEach((c, i) => box.append(h('div', { class: 'cardrow' }, miniEl(c),
        h('div', { class: 'tx' }, h('b', {}, `${S.name(c)}（${S.TIERS[c.tier].n}）`), h('div', {}, S.desc(c) + (c.target != null ? ` 〔先：${[].concat(c.target).map((x) => x + 1).join('・')}〕` : ''))),
        canEdit ? h('button', { class: 'btn sub2', disabled: p.coins < S.removeCost(c), onclick: () => { if (S.remove(G, p, s, i)) { send({ k: 'remove', s, i }); say(`${p.name}：「${S.name(c)}」を外した（-${S.removeCost(c)}コイン）`); close(); render(); } } }, `外す ${S.removeCost(c)}`) : null)));
      box.append(h('div', { class: 'row' }, h('button', { class: 'btn sub2', onclick: () => close() }, '閉じる')));
      return box;
    });
  }
  async function handSheet(p, c) {
    const canPlace = UI.phase === 'build' && p === cur() && isMe(p);
    const slot = await sheet((close) => {
      const box = h('div', {}, h('h3', {}, S.name(c)), h('p', { class: 'lead' }, `${S.TIERS[c.tier].n} ・ ${c.kind === 'move' ? '移動用' : 'バトル用'} ・ コスト${S.cost(c)}`), h('div', { class: 'center-card' }, cardEl(c, { big: true })));
      if (canPlace) {
        box.append(h('p', { class: 'lead', style: 'margin:0' }, 'どのスロットに置く？'),
          h('div', { class: 'grid6' }, p.slots.map((cs, s) => h('button', { onclick: () => close(s) }, face(s + 1, 'sm'), `${cs.length}枚`))));
      } else box.append(h('p', { class: 'lead' }, 'ビルドの時間にスロットへ置けます'));
      box.append(h('div', { class: 'row' }, h('button', { class: 'btn sub2', onclick: () => close(null) }, '閉じる')));
      return box;
    });
    if (slot == null) return;
    let target = null; const d = S.def(c);
    if (c.kind === 'move' && d.k === 'pick') {
      const need = d.tn[c.tier]; const chosen = [];
      while (chosen.length < need) {
        const t = await sheet((close) => h('div', {}, h('h3', {}, '発動先のスロット'), h('p', { class: 'lead' }, `出目が${slot + 1}のとき、続けて発動させるスロットを選びます（${chosen.length + 1}/${need}）`),
          h('div', { class: 'grid6' }, p.slots.map((cs, s) => h('button', { class: chosen.includes(s) ? 'on' : '', onclick: () => close(s) }, face(s + 1, 'sm'), `${cs.length}枚`)))));
        if (t == null) return; chosen.push(t);
      }
      target = chosen;
    }
    const idx = p.hand.indexOf(c); S.place(G, p, idx, slot, target); send({ k: 'place', hi: idx, slot, target });
    say(`${p.name}：「${S.name(c)}」をスロット${slot + 1}に置いた`); render();
  }
  function convertSheet(p) {
    let n = p.coins;
    sheet((close) => {
      const val = h('b', {}, n), rng = h('input', { type: 'range', class: 'rng', min: 1, max: p.coins, value: n, oninput: (e) => { n = +e.target.value; val.textContent = n; } });
      return h('div', {}, h('h3', {}, 'コインを得点にする'), h('p', { class: 'lead' }, `1コイン＝1点。現在 ${p.score}点 / コイン${p.coins}。交換は戻せません。`),
        h('div', { class: 'stepper' }, h('button', { onclick: () => { n = Math.max(1, n - 1); rng.value = n; val.textContent = n; } }, '−'), val, h('button', { onclick: () => { n = Math.min(p.coins, n + 1); rng.value = n; val.textContent = n; } }, '＋')),
        rng, h('div', { class: 'row' }, h('button', { class: 'btn sub2', onclick: () => close() }, 'やめる'), h('button', { class: 'btn', onclick: () => { S.convert(G, p, n); send({ k: 'convert', n }); say(`${p.name}：${n}コインを${n}点に交換`); floatText(`+${n}点`); close(); render(); } }, '交換する')));
    }, { center: true });
  }

  /* ---------- 進行 ---------- */
  async function loop() {
    while (!G.ended) {
      await playTurn(cur());
      S.endTurn(G); UI.phase = 'idle'; render();
    }
    showResult();
  }
  async function playTurn(p) {
    UI.tab = 'slots'; UI.phase = 'idle'; render();
    if (!NET.on && !p.cpu && humans() > 1) await sheet((close) => h('div', {}, h('h3', {}, `${p.name}の番です`), h('p', { class: 'lead' }, '端末を渡してください'), h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => close() }, '開始'))), { lock: true, center: true });
    // CPU代行中の席：親が「戻す」と決めたら（接続が戻っていれば）人間に操作を返す。全員が同じ合図を受け取る
    if (NET.on && p.auto) {
      const c = await NET.ctlNext(p.seat);
      if (c.back) { p.auto = false; p.cpu = false; say(`${p.name}が戻ってきました`); if (p.seat === NET.me && !NET.pending(p.seat)) endReplay(); }
    }
    say(`${p.name}の番`); if (isMe(p)) SND.sfx('turn');
    UI.phase = 'roll'; render();
    if (p.cpu) await wait(700); else if (isMe(p)) await new Promise((r) => { UI.rollRes = r; }); else await remote(p, 'roll');
    UI.phase = 'busy'; render();
    // ① ロール
    const R = S.doRoll(G, p);
    await rollAnim(R.roll); say(`${p.name}：出目 ${R.roll}`); await wait(350);
    await playEvents(R.ctx.ev, p); render();
    // ② 移動
    const steps = R.roll + R.ctx.move;
    const M = S.movePlayer(G, p, steps);
    say(`${p.name}：${steps}マス進む`);
    for (const pos of M.path) { UI.viewPos[p.id] = pos; placeTokens(); SND.sfx('step'); await wait(210); }
    delete UI.viewPos[p.id];
    if (M.lapped) { say(`${p.name}：スタート通過！周回数 ${p.laps}（コインマスの額 +1）`); floatText('周回 ' + p.laps, '#fff'); SND.sfx('lap'); await wait(500); }
    await landing(p); render();
    // ③ ショップ
    UI.phase = 'shop'; render();
    if (G.round < S.ROUNDS + 1) { if (p.cpu) await cpuShop(p); else if (isMe(p)) { await humanShop(p); send({ k: 'shopdone' }); } else { const m = await remote(p, 'shopdone'); if (m.k === 'auto') await cpuShop(p); } }
    // ④ ビルド
    let cpuBuild = p.cpu;
    if (cpuBuild) {
    } else if (isMe(p)) {
      UI.phase = 'build'; UI.tab = p.hand.length ? 'hand' : 'slots'; render();
      say('手札をスロットに置いて「ターン終了」');
      await new Promise((r) => { UI.endRes = r; });
      send({ k: 'end' });
    } else {
      UI.phase = 'build'; render(); say(`${p.name}が手札を置いています…`);
      const m = await remote(p, 'end');
      if (m.k === 'auto') cpuBuild = true; else render();
    }
    if (cpuBuild) { S.AI.build(G, p); S.AI.convert(G, p); render(); await wait(500); }
    if (G.final && !UI.finalSaid) { UI.finalSaid = true; say('100点到達！このラウンドを終えて決着'); toast('最終ラウンド'); }
  }
  function rollClick() { if (UI.phase === 'roll' && UI.rollRes && isMe(cur())) { send({ k: 'roll' }); const r = UI.rollRes; UI.rollRes = null; r(); } }
  // 別の端末の人の操作を、こちらの画面にも反映する（オンライン対戦）
  async function applyCmd(p, m) {
    if (m.k === 'convert') { S.convert(G, p, m.n); say(`${p.name}：${m.n}コインを${m.n}点に交換`); floatText(`+${m.n}点`); }
    else if (m.k === 'place') { const c = p.hand[m.hi]; S.place(G, p, m.hi, m.slot, m.target); if (c) say(`${p.name}：「${S.name(c)}」をスロット${m.slot + 1}に置いた`); }
    else if (m.k === 'remove') { const c = p.slots[m.s] && p.slots[m.s][m.i]; if (S.remove(G, p, m.s, m.i) && c) say(`${p.name}：「${S.name(c)}」を外した`); }
    else if (m.k === 'deck') { const c = S.buyDeck(G, p, m.t); if (c) say(`${p.name}：${S.TIERS[m.t].n}の山札から購入`); }
    else if (m.k === 'up') await runAuction(p, m.t, m.i);
    render();
  }
  async function endClick() {
    const p = cur();
    const last = G.final || G.round >= S.ROUNDS;
    if (p.coins > 0 && last) {
      const a = await sheet((close) => h('div', {}, h('h3', {}, 'コインが残っています'), h('p', { class: 'lead' }, `得点になるのは交換したぶんだけです（残り${p.coins}コイン）。`),
        h('div', { class: 'row' }, h('button', { class: 'btn sub2', onclick: () => close('back') }, '戻る'), h('button', { class: 'btn sub2', onclick: () => close('end') }, 'そのまま終了'), h('button', { class: 'btn', onclick: () => close('conv') }, '全部交換して終了'))), { center: true, lock: true });
      if (a === 'back') return; if (a === 'conv') { send({ k: 'convert', n: p.coins }); S.convert(G, p, p.coins); }
    }
    if (UI.endRes) { const r = UI.endRes; UI.endRes = null; r(); }
  }
  async function rollAnim(v) {
    const d = $('#die'); d.classList.add('rolling'); SND.sfx('roll');
    for (let i = 0; i < 8; i++) { d.innerHTML = ''; d.append(face(crnd(6) + 1)); await wait(70); }
    d.classList.remove('rolling'); d.innerHTML = ''; d.append(face(v)); SND.sfx('land');
  }
  async function playEvents(ev, p) {
    let fx = null, fxbox = null, combo = null, nfx = 0;
    const labelOf = (k) => {
      const lab = [];
      for (let j = k + 1; j < ev.length && ev[j].t !== 'fire'; j++) {
        const x = ev[j];
        if (x.t === 'coin') lab.push(`${x.n > 0 ? '＋' : '−'}${Math.abs(x.n)}コイン`); else if (x.t === 'step') lab.push(`＋${x.n}マス`);
        else if (x.t === 'draw') lab.push('カード獲得'); else if (x.t === 'extraRoll') lab.push(`追加出目${x.r}${x.ok === false ? '（無効）' : ''}`);
        else if (x.t === 'note') lab.push(x.s);
      }
      return lab;
    };
    for (let k = 0; k < ev.length; k++) {
      const e = ev[k];
      if (e.t === 'fire') {
        const key = p.id + ':' + e.slot; UI.hl[key] = 1; renderPanelSlots(); say(`${e.slot + 1}番「${S.name(e.card)}」が発動`); SND.sfx('fire');
        const board = $('#board');
        if (board && !fx) { fxbox = h('div', { class: 'fxbox' }); combo = h('div', { class: 'combo' }); fx = h('div', { class: 'fxwrap mfx' }, fxbox, combo); board.append(fx); }
        if (fx) {
          nfx++; const lab = labelOf(k); if (!lab.length) lab.push(S.def(e.card).k === 'chain' ? '連鎖！' : '発動');
          fxbox.append(h('div', { class: 'fxc' }, h('span', { class: 'fxs' }, `${e.slot + 1}番`), cardEl(e.card, { mini: true }), h('i', { class: 'burst' }), h('div', { class: 'fxl' }, lab.join('　'))));
          if (nfx >= 2) { combo.textContent = `COMBO ×${nfx}`; combo.className = 'combo on'; combo.style.animation = 'none'; void combo.offsetWidth; combo.style.animation = ''; if (nfx >= 3) SND.sfx('lap'); }
        }
        await wait(nfx >= 2 ? 520 : 560); delete UI.hl[key]; renderPanelSlots();
      } else if (e.t === 'coin') { SND.sfx(e.n > 0 ? 'coin' : 'lose'); floatText((e.n > 0 ? '+' : '') + e.n, e.n > 0 ? '#f0c862' : '#ff8a97'); say(`${e.n > 0 ? '+' : ''}${e.n}コイン`); await wait(300); }
      else if (e.t === 'extraRoll') { await rollAnim(e.r); say(`追加ロール：${e.r}${e.ok === false ? '（無効）' : ''}`); await wait(350); }
      else if (e.t === 'step') say(`追加移動 +${e.n}マス`);
      else if (e.t === 'draw') { SND.sfx('card'); say(`${S.name(e.card)}（${S.TIERS[e.card.tier].n}）を引いた`); await wait(300); }
      else if (e.t === 'note') say(e.s);
    }
    if (fx) { await wait(nfx >= 2 ? 650 : 250); fx.classList.add('out'); setTimeout(() => fx.remove(), 250); }
    render();
  }
  function renderPanelSlots() { if (UI.tab === 'slots') renderPanel(); }
  async function landing(p) {
    const L = S.landing(G, p); render();
    if (L.t === 'coin') { SND.sfx('coin'); say(`${p.name}：コインマス +${L.n}コイン`); floatText('+' + L.n, '#f0c862'); await wait(650); }
    else if (L.t === 'card') {
      if (!L.card) { say('山札がありません'); await wait(500); return; }
      say(`${p.name}：${S.TIERS[L.d].n}の山から「${S.name(L.card)}」を引いた`); SND.sfx('card');
      if (isMe(p)) await sheet((close) => h('div', {}, h('h3', {}, 'カードを獲得！'), h('p', { class: 'lead' }, `${S.TIERS[L.d].n}の山から引きました`), h('div', { class: 'center-card' }, cardEl(L.card, { big: true })), h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => close() }, '手札に加える'))), { lock: true, center: true });
      else await wait(650);
    } else if (L.t === 'monster') await doMonster(p, L.m);
    else await doBattle(p);
  }

  /* ---------- バトル ---------- */
  async function doBattle(p) {
    say(`${p.name}：バトルマス！`); SND.sfx('battle');
    const opps = G.players.filter((x) => x !== p);
    let opp, bet;
    if (p.cpu) { opp = S.AI.pickOpp(G, p); bet = S.AI.bet(G, p, opp); await wait(500); }
    else if (isRemote(p)) {
      const m = await remote(p, 'bet');
      if (m.k === 'auto') { opp = S.AI.pickOpp(G, p); bet = S.AI.bet(G, p, opp); } else { opp = G.players[m.opp]; bet = m.n; }
      await wait(400);
    } else {
      opp = opps.length === 1 ? opps[0] : await sheet((close) => h('div', {}, h('h3', {}, 'バトルする相手は？'), h('p', { class: 'lead' }, '1人を指名します'),
        opps.map((o) => h('button', { class: 'opp', style: `--c:${pc(o)}`, onclick: () => close(o) }, h('i'), h('span', { class: 'nm' }, o.name), h('small', {}, `${o.score}点 ・ ${o.coins}コイン`)))), { lock: true });
      const mx = Math.min(p.coins, opp.coins); bet = 0;
      if (mx > 0) bet = await sheet((close) => {
        let n = Math.min(mx, Math.ceil(mx / 3)); const val = h('b', {}, n);
        const rng = h('input', { type: 'range', class: 'rng', min: 0, max: mx, value: n, oninput: (e) => { n = +e.target.value; val.textContent = n; } });
        return h('div', {}, h('h3', {}, '掛け金'), h('p', { class: 'lead' }, `${opp.name}との勝負。勝てば掛け金を奪い、負ければ失います（最大${mx}）`),
          h('div', { class: 'stepper' }, h('button', { onclick: () => { n = Math.max(0, n - 1); rng.value = n; val.textContent = n; } }, '−'), val, h('button', { onclick: () => { n = Math.min(mx, n + 1); rng.value = n; val.textContent = n; } }, '＋')),
          rng, h('div', { class: 'row' }, h('button', { class: 'btn danger', onclick: () => close(n) }, '勝負！')));
      }, { lock: true });
      send({ k: 'bet', opp: opp.id, n: bet });
    }
    const R = S.runBattle(G, p, opp, bet);
    await battleView(p, opp, bet, R); render();
  }
  async function doMonster(p, m) {
    say(`${p.name}：モンスターマス！ ${m.e}${m.n}が現れた`); SND.sfx('battle');
    if (isMe(p)) await sheet((close) => h('div', {}, h('h3', {}, 'モンスター出現！'), h('div', { class: 'mon-big' }, m.e), h('div', { class: 'mon-n' }, m.n),
      h('p', { class: 'lead' }, `体力 ${m.hp} ／ 攻撃 出目＋${m.atk} ／ 倒すと ${m.reward}コイン（＋銀行）／ 負けると ${m.penalty}コイン失う`),
      h('div', { class: 'row' }, h('button', { class: 'btn danger', onclick: () => close() }, '戦う！'))), { lock: true, center: true });
    else await wait(600);
    const R = S.runMonster(G, p, m);
    await battleView(p, R.mon, 0, R); render();
  }
  async function battleView(a, b, bet, R) {
    let skip = false;
    await sheet((close) => {
      const hpb = {}, hpv = {}, fi = {};
      const fighter = (x) => { hpb[x.id] = h('div', { style: 'width:100%' }); hpv[x.id] = h('div', { class: 'hv' }, `HP ${x.maxHp || S.HP}/${x.maxHp || S.HP}`); fi[x.id] = h('div', { class: 'fi', style: `--c:${pc(x)}` }, h('div', { class: 'nm' }, h('i'), x.name), h('div', { class: 'hpb' }, hpb[x.id]), hpv[x.id]); return fi[x.id]; };
      const dieBox = h('div', { class: 'bd' }, face(6)), line = h('div', { class: 'bl' }, R.monster ? `${R.monster.n}（倒すと${R.monster.reward}コイン）` : `掛け金 ${bet}コイン`), okb = h('button', { class: 'btn', disabled: true, onclick: () => close() }, 'OK'), skb = h('button', { class: 'btn sub2', onclick: () => { skip = true; if (tapRes) { const f = tapRes; tapRes = null; f(); } } }, 'スキップ');
      let tapRes = null;
      const rlb = h('button', { class: 'btn', style: 'display:none', onclick: () => { if (tapRes) { const f = tapRes; tapRes = null; f(); } } }, 'ダイスを振る');
      const fxbox = h('div', { class: 'fxbox' }), combo = h('div', { class: 'combo' });
      const box = h('div', { class: 'battle' }, h('h3', {}, 'バトル'), h('div', { class: 'arena' }, fighter(a), h('div', { class: 'vs' }, 'VS'), fighter(b)), dieBox, h('div', { class: 'fxwrap' }, fxbox, combo), line, h('div', { class: 'row' }, skb, rlb, okb));
      (async () => {
        await wait(500);
        for (const r of R.rounds) {
          const at = r.atk === a.id ? a : b, df = at === a ? b : a;
          if (UI.manual && isMe(at) && !skip) {
            line.innerHTML = `${at.name}の攻撃！<br>ダイスを振ってください`; rlb.style.display = ''; okb.style.display = 'none';
            await new Promise((r) => { tapRes = r; });
            rlb.style.display = 'none'; okb.style.display = '';
          }
          if (!skip) SND.sfx('roll');
          for (let i = 0; i < (skip ? 1 : 6); i++) { dieBox.innerHTML = ''; dieBox.append(face(crnd(6) + 1)); await wait(60); }
          dieBox.innerHTML = ''; dieBox.append(face(r.roll));
          // カード効果を1枚ずつ叩きつけて見せる（連鎖が続くとコンボ表示）
          fxbox.innerHTML = ''; combo.className = 'combo'; combo.textContent = '';
          const fires = r.ev.map((e, k) => ({ e, k })).filter((x) => x.e.t === 'fire');
          if (!fires.length) fxbox.append(h('div', { class: 'fxnone' }, `出目${r.roll}${r.bonus ? `＋${r.bonus}` : ''}：発動するカードなし`));
          let nfx = 0;
          for (const { e, k } of fires) {
            const lab = [];
            for (let j = k + 1; j < r.ev.length && r.ev[j].t !== 'fire'; j++) {
              const x = r.ev[j];
              if (x.t === 'dmg') lab.push(`＋${x.n}ダメージ`); else if (x.t === 'heal') lab.push(`HP＋${x.n}`);
              else if (x.t === 'note') lab.push(x.s); else if (x.t === 'extraRoll') lab.push(`追加出目${x.r}${x.ok === false ? '（無効）' : ''}`);
            }
            const dk = S.def(e.card).k;
            if (!lab.length) lab.push(dk === 'chain' ? '連鎖！' : '発動');
            nfx++;
            fxbox.append(h('div', { class: 'fxc' + (skip ? ' quick' : '') }, cardEl(e.card, { mini: true }), h('i', { class: 'burst' }), h('div', { class: 'fxl' }, lab.join('　'))));
            if (nfx >= 2) { combo.textContent = `COMBO ×${nfx}`; combo.className = 'combo on'; combo.style.animation = 'none'; void combo.offsetWidth; combo.style.animation = ''; }
            if (!skip) { SND.sfx('fire'); await wait(460); } else await wait(30);
          }
          const names = r.ev.filter((e) => e.t === 'fire').map((e) => S.name(e.card));
          let t = `${at.name}の攻撃！ 出目${r.roll}${r.bonus ? `＋${r.bonus}` : ''}`;
          if (names.length) t += `／${names.join('・')}`;
          t += `<br>→ ${r.dmg}ダメージ` + (r.red ? `（防御-${r.red}）` : '') + (r.back ? `　カウンター${r.back}！` : '');
          line.innerHTML = t; SND.sfx(r.dmg > 0 ? 'hit' : 'block'); fi[df.id].classList.add('hit'); setTimeout(() => fi[df.id].classList.remove('hit'), 420);
          [a, b].forEach((x) => { const v = r.hp[x.id], mx = x.maxHp || S.HP; hpb[x.id].style.width = (v / mx * 100) + '%'; hpb[x.id].parentNode.classList.toggle('low', v <= 6); hpv[x.id].textContent = `HP ${v}/${mx}`; });
          await wait(skip ? 120 : 1000);
        }
        if (R.monster) {
          const won = R.winner === a;
          line.innerHTML = won ? `<b style="color:#f0c862">${R.monster.n}を倒した！</b><br>報酬 ${R.reward}コイン＋銀行 ${R.bonus}コイン` : `<b style="color:#ff8a97">${R.monster.n}に敗れた…</b><br>${R.penalty}コイン失った`;
          say(won ? `${a.name}が${R.monster.n}を倒した（+${R.reward + R.bonus}コイン）` : `${a.name}は${R.monster.n}に敗れた（-${R.penalty}コイン）`); SND.sfx(won ? (a.cpu ? 'lose' : 'win') : (a.cpu ? 'win' : 'lose'));
          if (won && R.monster.id === 'dragon') floatText('ドラゴン討伐！', '#f0c862');
        } else {
        line.innerHTML = `<b style="color:#f0c862">${R.winner.name} の勝利！</b><br>掛け金 ${R.win}コイン＋銀行 ${R.bonus}コイン`;
        say(`${R.winner.name}がバトルに勝利（+${R.win + R.bonus}コイン）`); SND.sfx((NET.on ? R.winner.id !== UI.me : R.winner.cpu) ? 'lose' : 'win'); }
        skb.style.display = 'none'; okb.disabled = false;
        if ((a.cpu && b.cpu) || NET.catching) { await wait(1600); close(); }
      })();
      return box;
    }, { lock: true });
  }

  /* ---------- ショップ ---------- */
  /* ---- 競売ステージ（人間が参加している対局では、CPU同士の競りも見えるように表示する） ---- */
  let stage = null;
  const hasHuman = () => G.players.some((x) => !x.cpu);
  function openStage(card, buyer, price) {
    const ov = h('div', { class: 'ov center auc' }), box = h('div', { class: 'sheet' });
    const priceB = h('b', {}), leadS = h('span', {}), logE = h('div', { class: 'alog' }), act = h('div', { class: 'aact' });
    const rows = {};
    G.players.forEach((q) => {
      const coin = h('b', {}), st = h('em', {});
      rows[q.id] = { el: h('div', { class: 'arow' + (q.cpu ? '' : ' me') }, h('span', { class: 'an' }, q.name), h('span', { class: 'at' }, q.cpu ? `${S.AI.tag(q)}` : (NET.on ? (q.id === UI.me ? 'あなた' : 'ライバル') : (G.players.filter((x) => !x.cpu).length > 1 ? '人間' : 'あなた'))), h('span', { class: 'ac' }, '💰', coin), st), coin, st };
    });
    box.append(h('h3', {}, '競売'), h('div', { class: 'acard' }, cardEl(card, { price: S.price(card) }), h('div', { class: 'aprice' }, h('small', {}, '現在の価格'), h('div', {}, priceB, ' コイン'), h('small', {}, '最高入札：', leadS))),
      h('div', { class: 'arows' }, ...G.players.map((q) => rows[q.id].el)), logE, act);
    ov.append(box); app.append(ov); requestAnimationFrame(() => requestAnimationFrame(() => ov.classList.add('in')));
    const o = {
      price, leader: buyer,
      refresh() { priceB.textContent = o.price; leadS.textContent = o.leader.name; G.players.forEach((q) => { rows[q.id].coin.textContent = q.coins; rows[q.id].el.classList.toggle('top', q === o.leader); if (q === o.leader) rows[q.id].st.textContent = '最高入札'; else if (rows[q.id].st.textContent === '最高入札') rows[q.id].st.textContent = ''; }); },
      set(price2, leader) { const up = price2 !== o.price; o.price = price2; o.leader = leader; o.refresh(); if (up) { priceB.classList.remove('pop'); void priceB.offsetWidth; priceB.classList.add('pop'); } },
      status(q, t, cls) { rows[q.id].st.textContent = t; rows[q.id].st.className = cls || ''; },
      log(t, cls) { logE.prepend(h('div', { class: cls || '' }, t)); while (logE.children.length > 6) logE.lastChild.remove(); },
      act(node) { act.innerHTML = ''; if (node) act.append(node); },
      close() { ov.classList.add('out'); setTimeout(() => ov.remove(), 220); stage = null; }
    };
    o.refresh(); return o;
  }
  // CPUの考える時間：即決のこともあれば、迷って数秒かかることもある（接戦ほど長い）
  function thinkMs(q, price, card) {
    const margin = S.AI.value(card, G, q) - price;           // 余裕が小さいほど悩む
    if (Math.random() < 0.2) return 500 + Math.random() * 300;  // たまに即決
    let ms = 1100 + Math.random() * 1300;
    if (margin <= 1.5) ms += 700 + Math.random() * 1200;
    return Math.min(ms, 3800);
  }
  function passWhy(q, price, card) {
    if (q.coins <= price + 1) return '資金が心もとない';
    if (S.AI.value(card, G, q) <= price) return 'この値段では割に合わない';
    return '様子見';
  }
  async function askBid(q, price, card, leader) {
    if (isRemote(q)) {
      stage.status(q, '考え中…', 'think');
      const m = await remote(q, 'bid');
      if (m.k !== 'auto') {
        if (m.n) { SND.sfx('bid'); stage.set(m.n, q); stage.status(q, '最高入札'); stage.log(`${q.name}が ${m.n}コインで入札`, 'bidl'); say(`${q.name}：${m.n}コインで入札`); }
        else { stage.status(q, 'パス', 'pass'); stage.log(`${q.name}はパス`); say(`${q.name}：パス`); }
        return m.n;
      }
    }
    if (q.cpu) {
      if (stage && stage.hold) { const w = stage.hold; stage.hold = 0; await wait(w); }
      if (stage) { stage.status(q, '考え中…', 'think'); await wait(thinkMs(q, price, card)); } else await wait(300);
      const b = S.AI.bid(G, q, price, card, leader);
      if (b) { say(`${q.name}：${b}コインで入札`); if (stage) { SND.sfx('bid'); stage.set(b, q); stage.status(q, '最高入札'); stage.log(`${q.name}が ${b}コインで入札`, 'bidl'); } }
      else { say(`${q.name}：パス`); if (stage) { stage.status(q, 'パス', 'pass'); stage.log(`${q.name}はパス（${passWhy(q, price, card)}）`); } }
      return b;
    }
    if (stage) {
      return new Promise((res) => {
        let n = price + 1; const val = h('b', {});
        const upd = () => { val.textContent = n; }; upd();
        stage.status(q, !NET.on && G.players.filter((x) => !x.cpu).length > 1 ? '入札の番' : 'あなたの番', 'think');
        stage.act(h('div', {}, h('p', { class: 'lead' }, `${q.name}：入札しますか？（所持 ${q.coins}コイン）`),
          h('div', { class: 'stepper' }, h('button', { onclick: () => { n = Math.max(price + 1, n - 1); upd(); } }, '−'), val, h('button', { onclick: () => { n = Math.min(q.coins, n + 1); upd(); } }, '＋')),
          h('div', { class: 'row' }, h('button', { class: 'btn sub2', onclick: () => { stage.act(null); stage.status(q, 'パス', 'pass'); stage.log(`${q.name}はパス`); send({ k: 'bid', n: 0 }); res(0); } }, 'パス'),
            h('button', { class: 'btn', onclick: () => { stage.act(null); SND.sfx('bid'); stage.set(n, q); stage.log(`${q.name}が ${n}コインで入札`, 'bidl'); send({ k: 'bid', n }); res(n); } }, '入札'))));
      });
    }
    return sheet((close) => {
      let n = price + 1; const val = h('b', {});
      const upd = () => { val.textContent = n; }; upd();
      return h('div', {}, h('h3', {}, `${q.name}：入札しますか？`), h('p', { class: 'lead' }, `「${S.name(card)}」現在 ${price}コイン（${leader.name}）／所持 ${q.coins}コイン`),
        h('div', { class: 'center-card' }, cardEl(card)),
        h('div', { class: 'stepper' }, h('button', { onclick: () => { n = Math.max(price + 1, n - 1); upd(); } }, '−'), val, h('button', { onclick: () => { n = Math.min(q.coins, n + 1); upd(); } }, '＋')),
        h('div', { class: 'row' }, h('button', { class: 'btn sub2', onclick: () => close(0) }, 'パス'), h('button', { class: 'btn', onclick: () => close(n) }, '入札')));
    }, { lock: true, center: true });
  }
  async function runAuction(buyer, t, i) {
    const card = G.shop[t][i];
    say(`${buyer.name}：「${S.name(card)}」の競売を開始（${S.price(card)}コイン〜）`);
    if (hasHuman()) { stage = openStage(card, buyer, S.price(card)); stage.log(`${buyer.name}が「${S.name(card)}」の競売を開始（${S.price(card)}コイン〜）`); SND.sfx('bid'); await wait(buyer.cpu ? 1800 : 900); } else await wait(500);
    const noted = new Set();
    const onSkip = (q, price) => {
      const key = q.id + ':' + price; if (!stage || noted.has(key)) return; noted.add(key);
      stage.status(q, '資金不足', 'pass'); if (isMe(q)) stage.hold = 1400; stage.log(q.cpu ? `${q.name}は資金不足で参加できません（所持${q.coins}コイン）` : `${!NET.on && G.players.filter((x) => !x.cpu).length > 1 ? q.name : (isMe(q) ? 'あなた' : q.name)}は所持${q.coins}コインのため、${price}コイン超の入札はできません`);
    };
    const r = await S.auction(G, buyer, card, askBid, onSkip);
    S.buyFaceUp(G, r.winner, t, i, r.price);
    say(`${r.winner.name}が${r.price}コインで落札`);
    if (stage) { SND.sfx('coin'); stage.set(r.price, r.winner); stage.act(h('div', { class: 'awin' }, `${r.winner.name}が ${r.price}コインで落札！`)); stage.log(`${r.winner.name}が ${r.price}コインで落札`, 'bidl'); render(); await wait(1100); stage.close(); await wait(250); } else { render(); await wait(600); }
    return r;
  }
  async function cpuShop(p) {
    await S.AI.shop(G, p, {
      auction: (pp, t, i) => runAuction(pp, t, i),
      deck: async (pp, t) => { const c = S.buyDeck(G, pp, t); if (c) { say(`${pp.name}：${S.TIERS[t].n}の山札から購入`); render(); await wait(600); } }
    });
  }
  async function humanShop(p) {
    let bought = 0;
    await sheet((close) => {
      const box = h('div', { class: 'shop' });
      function draw() {
        box.innerHTML = '';
        box.append(h('h3', {}, 'ショップ'), h('div', { class: 'sh-top' }, h('span', {}, `購入 ${bought}/${S.MAX_BUY}（競り勝った分）`), h('span', {}, 'コイン ', h('b', {}, p.coins))), h('p', { class: 'saleNote' }, '売れ残りの場のカードは、2ラウンドごとに開始価格が1コイン下がります（最低でもコストの半分）'));
        for (let t = 0; t < 3; t++) {
          const fr = S.TIERS[t].n, full = bought >= S.MAX_BUY;
          box.append(h('div', { class: `srow t${t}` }, h('div', { class: 'lab' }, fr),
            G.shop[t].map((c, i) => h('button', { onclick: () => buyUp(t, i), disabled: full }, cardEl(c, { dis: full || p.coins < S.price(c), price: S.price(c) }))),
            h('button', { class: 'deckbtn', disabled: full || p.coins < S.DECK_PRICE[t], onclick: () => buyDeck(t) }, icon('card'), `山札`, h('small', {}, S.DECK_PRICE[t] + 'コイン'))));
        }
        box.append(h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => close() }, 'ショップを終える')));
        render();
      }
      async function buyUp(t, i) {
        const c = G.shop[t][i]; if (!c) return;
        if (p.coins < S.price(c)) { toast('コインが足りません'); return; }
        const ok = await sheet((cl) => h('div', {}, h('h3', {}, '競売を始める'), h('div', { class: 'center-card' }, cardEl(c, { big: true })),
          h('p', { class: 'lead' }, `開始価格 ${S.price(c)}コイン${S.price(c) < S.cost(c) ? `（売れ残りで ${S.cost(c)} から値下がり）` : ''}。ほかの人が上乗せしなければ落札です`), h('div', { class: 'row' }, h('button', { class: 'btn sub2', onclick: () => cl(false) }, 'やめる'), h('button', { class: 'btn', onclick: () => cl(true) }, '開始'))), { center: true, lock: true });
        if (!ok) return;
        send({ k: 'up', t, i });
        const r = await runAuction(p, t, i);
        if (r.winner === p) bought++;
        draw();
      }
      async function buyDeck(t) { const c = S.buyDeck(G, p, t); if (c) { send({ k: 'deck', t }); bought++; say(`${S.TIERS[t].n}の山札から「${S.name(c)}」を購入`); await sheet((cl) => h('div', {}, h('h3', {}, 'カードを獲得！'), h('div', { class: 'center-card' }, cardEl(c, { big: true })), h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => cl() }, 'OK'))), { center: true, lock: true }); } draw(); }
      draw(); return box;
    }, { lock: true });
  }

  /* ---------- 結果 ---------- */
  // 100点到達：ファンファーレと勝利演出（タップで飛ばせる）
  async function victory(w) {
    const colors = ['#f0c862', '#ff6b7a', '#5ec8ff', '#8be36a', '#c79bff', '#fff3c0'];
    const conf = Array.from({ length: 46 }, () => h('i', { style: `left:${Math.random() * 100}%;background:${colors[crnd(colors.length)]};animation-delay:${(Math.random() * 1.6).toFixed(2)}s;animation-duration:${(2.2 + Math.random() * 1.6).toFixed(2)}s;transform:rotate(${crnd(360)}deg)` }));
    const ov = h('div', { class: 'vict' }, h('div', { class: 'rays' }), ...conf,
      h('div', { class: 'vbox' }, h('div', { class: 'vcrown' }, '👑'), h('div', { class: 'vt' }, 'VICTORY'), h('div', { class: 'vn', style: `color:${pc(w)}` }, w.name), h('div', { class: 'vs' }, `${w.score}点 ・ 100点に到達！`), h('small', {}, 'タップでスキップ')));
    app.append(ov); requestAnimationFrame(() => ov.classList.add('in'));
    SND.bgm(null); SND.sfx('fanfare');
    await new Promise((r) => { ov.onclick = r; wait(4200).then(r); });
    ov.classList.add('out'); setTimeout(() => ov.remove(), 300);
  }
  async function showResult() {
    const rk = S.ranking(G), top = rk[0].score;
    if (NET.on) NET.session.clear();
    if (G.final && rk[0].score >= S.GOAL) await victory(rk[0]);
    SND.bgm(null); if (!(G.final && rk[0].score >= S.GOAL && !rk[0].cpu)) SND.sfx(rk[0].cpu ? 'bad' : 'win');
    sheet((close) => h('div', {}, h('h3', {}, 'ゲーム終了'), h('p', { class: 'lead' }, G.final ? '100点に到達しました' : `${S.ROUNDS}ラウンドが終わりました`),
      rk.map((p, i) => h('div', { class: 'rank' + (p.score === top ? ' first' : '') }, h('div', { class: 'no' }, p.score === top ? '👑' : i + 1), h('div', { class: 'nm', style: `color:${pc(p)}` }, p.name, h('small', {}, `コイン${p.coins}・${p.laps}周`)), h('div', { class: 'pt' }, p.score + '点'))),
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => location.reload() }, 'もう一度遊ぶ'))), { lock: true, center: true });
  }

  const q = new URLSearchParams(location.search);
  if (q.has('fast')) UI.speed = 0.03;
  document.addEventListener('pointerdown', () => SND.unlock());
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('button') && !e.target.closest('#die')) SND.sfx('click'); });
  let sess0 = NET.session.get();
  const room0 = (q.get('room') || '').toUpperCase();
  if (sess0 && room0 && room0 !== sess0.gcode && room0 !== sess0.code && !NET.codesFor(sess0, false).includes(room0)) { NET.session.clear(); sess0 = null; }   // 別の部屋の招待リンクなら、古い記録は捨てる
  if (sess0 && !q.has('demo')) { showTitle(); resumeFlow(sess0); }
  else if (room0 && !q.has('demo')) { showTitle(); showOnline(room0); } else if (q.has('demo')) { SND.disable(); window.addEventListener('load', () => start({ n: 3, cpu: [true, true, true, true] })); } else showTitle();
})();
