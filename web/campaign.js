// ── Campaign mode (2026-11-17) ──────────────────────────────────────────────────────────────────
// A ladder of Rinks (Club → House → Pro). Help drops and the Receiver's clock appears as you climb; win enough
// matches at a Rink to move up. Progress and Reputations are saved with your Claude login (db, private to you),
// or in this browser when that isn't available. Reputation never affects play: it records how people play.
const CAMP_RINKS = [
  { id: 'saltmarket', name: 'Saltmarket Club', tier: 'Club', rink: 'club', clock: 0, deck: 'training', ai: 'easy', need: 2,
    blurb: "Coach Hollis's teaching Rink, behind the fish stalls. Every kind of help, no clock.", lean: 'No lean, on purpose: every Element, mostly plain Effects — learn the basics.',
    opp: [{ id: 'pell', name: 'Pell', persona: 'pell' }, { id: 'brin', name: 'Brin', persona: 'brin' }] },
  { id: 'ropewalk', name: 'The Ropewalk', tier: 'Club', rink: 'club', clock: 0, deck: 'training', ai: 'clever', need: 2,
    blurb: "The rope-makers' crew: tension, pulling, things sent flying. Training cards, full help.", lean: 'Air and Space — Redirects and Deflects. Long Rallies; the Puck never stays put.',
    pool: { id: 'ropewalk', base: 'training', els: ['air', 'space'], kinds: ['redirect', 'deflect'], weight: 3 },
    opp: [{ id: 'wren', name: 'Wren', persona: 'wren' }, { id: 'tamsin', name: 'Tamsin', persona: 'tamsin' }] },
  { id: 'tarstreet', name: 'Tar Street House', tier: 'House', rink: 'house', clock: 45, deck: 'standard', ai: 'clever', need: 2,
    blurb: "The chandlers' street: tar, pitch and candle flame. Your first house Rink — less help, and a 45-second clock.", lean: 'Fire and Darkness — give the Collider an Element, then Destroy it.',
    pool: { id: 'tarstreet', base: 'standard', els: ['fire', 'darkness'], kinds: ['destroys', 'grant', 'strip', 'destroyedBy'], weight: 3 },
    opp: [{ id: 'vessa', name: 'Vessa', persona: 'vessa' }, { id: 'orrin', name: 'Orrin', persona: 'orrin' }] },
  { id: 'harbor', name: 'Harbor Hall', tier: 'House', rink: 'house', clock: 30, deck: 'standard', ai: 'clever', need: 2,
    blurb: 'The docks of the port town: sea, ice and cargo. Four seats and a 30-second clock.', lean: 'Water and Cold — strong Blocks, Parry, the sea turning to ice. Break the walls.',
    pool: { id: 'harbor', base: 'standard', els: ['water', 'cold'], kinds: ['parry', 'immune', 'onDestroys', 'shift'], weight: 3 },
    opp: [{ id: 'dace', name: 'Dace', persona: 'dace' }, { id: 'marrow', name: 'Marrow', persona: 'marrow' }, { id: 'ilse', name: 'Ilse', persona: 'ilse' }] },
  { id: 'city', name: 'The City Rink', tier: 'Pro', rink: 'pro', clock: 30, deck: 'standard', ai: 'clever', need: 3,
    blurb: 'Neutral, city-owned, inside the circle. Pro help (cards only), a 30-second clock, and the city\'s best Cobblers across the table.', lean: 'No lean — the widest mix. Unconditional Unblockable, Destroys, Redirect and Deflect only at Legendary.',
    pool: { id: 'city', base: 'standard', weight: 1, exclude: ['Phantom Arrow', 'Blink Dagger', 'Void Maw', 'Doom Clock', 'Meteor', 'Wrecking Ball', 'Black Hole', 'Magic Mirror', 'Gust Fan', 'Counter Rune'] },
    opp: [{ id: 'seraphine', name: 'Seraphine', persona: 'seraphine' }, { id: 'kade', name: 'Kade', persona: 'kade' }, { id: 'rook', name: 'Rook', persona: 'rook' }] },
];
// Table size per Rink (Tim, 2026-11-26): each Rink has its own odds, with some variation. The regulars (opp) sit
// first; extra seats come from the Rink's bench. Odds are for the whole table, you included.
const CAMP_TABLES = {
  saltmarket: { odds: { 2: 0.30, 3: 0.55, 4: 0.15 },             bench: ['corvo', 'wren'] },
  ropewalk:   { odds: { 2: 0.15, 3: 0.50, 4: 0.30, 5: 0.05 },   bench: ['orrin', 'pell', 'corvo'] },
  tarstreet:  { odds: { 2: 0.20, 3: 0.50, 4: 0.25, 5: 0.05 },   bench: ['kade', 'pell', 'tamsin'] },
  harbor:     { odds: { 2: 0.05, 3: 0.25, 4: 0.50, 5: 0.20 },   bench: ['brin', 'corvo'] },
  city:       { odds: { 2: 0.05, 3: 0.20, 4: 0.45, 5: 0.30 },   bench: ['vessa', 'dace', 'orrin'] },
};
function campOddsText(id) { const o = (CAMP_TABLES[id] || {}).odds || {}; return Object.keys(o).map(n => `${n}: ${Math.round(o[n] * 100)} %`).join(' · '); }
function campSizeText(r) {
  const o = (CAMP_TABLES[r.id] || {}).odds; if (!o) return (r.opp.length + 1) + ' players';
  const ks = Object.keys(o).map(Number), top = ks.reduce((a, k) => o[k] > o[a] ? k : a, ks[0]);
  return `${Math.min(...ks)}–${Math.max(...ks)} players, usually ${top}`;
}
function campSeat(r, mine) {
  const t = CAMP_TABLES[r.id] || { odds: { [r.opp.length + 1]: 1 }, bench: [] };
  let x = Math.random(), n = r.opp.length + 1;
  for (const k of Object.keys(t.odds)) { if (x < t.odds[k]) { n = +k; break; } x -= t.odds[k]; }
  const ok = id => id !== mine;
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const regulars = shuffle(r.opp.map(o => o.persona).filter(ok)), bench = shuffle(t.bench.filter(id => ok(id) && !r.opp.some(o => o.persona === id)));
  return [...regulars, ...bench].slice(0, n - 1).map(id => ({ id, name: PERSONAS[id].name, persona: id }));
}
const CAMP = { save: null, db: null, uid: null, where: 'none', loading: null, active: null, pending: null, rec: null };

// ── saving ──
function campBlank() {
  const last = UI.lastConfig && UI.lastConfig.players && UI.lastConfig.players.find(p => !p.ai);
  return { v: 1, name: (last && last.name) || 'You', persona: 'random', created: Date.now(), rinks: {}, unlocked: 0, champion: false, rep: {}, opponents: {}, history: [] };
}
async function campLoad() {
  if (CAMP.save) return CAMP.save;
  if (CAMP.loading) return CAMP.loading;
  CAMP.loading = (async () => {
    try {
      const use = window.claude && window.claude.use;
      if (use) {
        const [db, user] = await Promise.all([use('db'), use('user')]);
        if (db && user) {
          const id = await user.id();
          if (id) {
            CAMP.db = db; CAMP.uid = id;
            const ref = db.collection('data/users/' + id).doc('campaign');
            const snap = await Promise.race([ref.get(), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 10000))]);
            const data0 = snap && (typeof snap.data === 'function' ? snap.data() : snap);
            const data = data0 ? JSON.parse(JSON.stringify(data0)) : data0;   // the store's snapshots are frozen: keep an editable copy
            CAMP.where = 'account';
            CAMP.save = data && data.v ? data : campBlank();
            return CAMP.save;
          }
        }
      }
    } catch (e) { console.warn('Campaign: account save unavailable', e); CAMP.db = null; }
    try { const s = JSON.parse(localStorage.getItem('cc-campaign') || 'null'); CAMP.where = 'browser'; CAMP.save = s && s.v ? s : campBlank(); }
    catch (e) { CAMP.where = 'none'; CAMP.save = campBlank(); }
    return CAMP.save;
  })();
  return CAMP.loading;
}
let campWriting = Promise.resolve();
// Two devices (or two open tabs) each hold their own copy. A save never replaces the account copy outright:
// it reads it first and merges, so results recorded elsewhere are kept. (2026-11-19)
function campMerge(l, r) {
  if (!r || !r.v || r === l) return l;
  l.results = Object.assign({}, r.results || {}, l.results || {});
  const counted = {};
  for (const k in l.results) { const [rk, w] = l.results[k]; const c = counted[rk] || (counted[rk] = { played: 0, won: 0 }); c.played++; c.won += w ? 1 : 0; }
  const rinks = {};
  for (const id of new Set([...Object.keys(l.rinks || {}), ...Object.keys(r.rinks || {}), ...Object.keys(counted)])) {
    const a = (l.rinks || {})[id] || {}, b = (r.rinks || {})[id] || {}, c = counted[id] || {};
    rinks[id] = { played: Math.max(a.played || 0, b.played || 0, c.played || 0), won: Math.max(a.won || 0, b.won || 0, c.won || 0) };
  }
  l.rinks = rinks;
  l.unlocked = Math.max(l.unlocked || 0, r.unlocked || 0);
  l.champion = !!(l.champion || r.champion);
  if ((r.rep && r.rep.games || 0) > (l.rep && l.rep.games || 0)) l.rep = r.rep;
  l.opponents = l.opponents || {};
  for (const id in (r.opponents || {})) if ((r.opponents[id].games || 0) > ((l.opponents[id] || {}).games || 0)) l.opponents[id] = r.opponents[id];
  const seen = new Set(), hist = [];
  for (const h of [...(r.history || []), ...(l.history || [])]) { const k = h.at + ':' + h.seed; if (!seen.has(k)) { seen.add(k); hist.push(h); } }
  l.history = hist.sort((a, b) => a.at - b.at).slice(-30);
  if ((r.touched || 0) > (l.touched || 0)) { l.name = r.name; l.persona = r.persona; l.myPersona = r.myPersona; l.touched = r.touched; }
  l.ipCleared = Math.max(l.ipCleared || 0, r.ipCleared || 0);
  const ips = [l.inProgress, r.inProgress].filter(x => x && x.at > l.ipCleared).sort((a, b) => b.at - a.at);
  if (ips[0]) l.inProgress = ips[0]; else delete l.inProgress;
  return l;
}
async function campRemote() {
  const ref = CAMP.db.collection('data/users/' + CAMP.uid).doc('campaign');
  const snap = await Promise.race([ref.get(), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 10000))]);
  const d = snap && (typeof snap.data === 'function' ? snap.data() : snap);
  return d ? JSON.parse(JSON.stringify(d)) : d;   // frozen snapshot → editable copy
}
// pick up what other devices saved (when the Campaign opens, and before each match)
async function campRefresh() {
  if (!CAMP.save || !CAMP.db || !CAMP.uid) return CAMP.save;
  try { campMerge(CAMP.save, await campRemote()); if (CAMP.save.myPersona) campRegisterPersona(CAMP.save.myPersona); } catch (e) { console.warn('Campaign: refresh failed', e); }
  return CAMP.save;
}
function campStore() {
  const s = CAMP.save; if (!s) return;
  s.history = s.history.slice(-30);
  if (CAMP.db && CAMP.uid) {   // one write at a time, merged with the account copy
    campWriting = campWriting.then(async () => {
      try { campMerge(s, await campRemote()); } catch (e) { console.warn('Campaign: could not read before saving', e); }
      await CAMP.db.collection('data/users/' + CAMP.uid).doc('campaign').set(JSON.parse(JSON.stringify(s)));
    }).catch(e => { console.warn('Campaign: save failed, keeping a browser copy', e); try { localStorage.setItem('cc-campaign', JSON.stringify(s)); } catch (e2) {} });
  } else { try { localStorage.setItem('cc-campaign', JSON.stringify(s)); } catch (e) {} }
}

// ── Reputation: recorded from what happens on the table ──
function repBlank() {
  return { games: 0, wins: 0, score: 0, rallies: 0, receives: 0, blocks: 0, blocksHeld: 0, hits: 0, choseHit: 0,
    cobs: 0, cards: 0, str: 0, enh: 0, boo: 0, pucks: 0, puckPow: 0, tablePuckPow: 0, tablePucks: 0,
    lateN: 0, latePow: 0, earlyN: 0, earlyPow: 0, unb: 0, unbLate: 0, els: {} };
}
function repAdd(a, b) {
  for (const k in b) {
    if (k === 'els') { a.els = a.els || {}; for (const e in b.els) a.els[e] = (a.els[e] || 0) + b.els[e]; }
    else a[k] = (a[k] || 0) + (b[k] || 0);
  }
  return a;
}
// record one game as it is played (called after every render)
function campObserve() {
  const g = UI.game, R = CAMP.rec;
  if (!R || !g || R.g !== g) return;
  const P = R.per;
  const note = (pid) => P[pid] || (P[pid] = repBlank());
  const cobInfo = (cr, pid) => {
    const s = note(pid); s.cobs++; s.cards += 1 + cr.str.length + cr.enh.length + cr.boo.length;
    s.str += cr.str.length; s.enh += cr.enh.length; s.boo += cr.boo.length;
    for (const c of [cr.core, ...cr.str]) for (const e of (c.def.comp || [])) if (e !== 'power') s.els[e] = (s.els[e] || 0) + 1;
  };
  for (; R.seen < g.log.length; R.seen++) {
    const l = g.log[R.seen], a = l.anim || {};
    if (/^Rally \d+$/.test(l.text)) { R.rallies++; continue; }
    if (a.t === 'serve' && g.pong && g.pong.cr) {
      const cr = g.pong.cr, from = a.from, to = a.to;
      let pow = 0, unb = false; try { const r = calc(g, cr, null, PH.PLAY); pow = r.power; unb = !!r.unblockable; } catch (e) {}
      if (!/becomes the new Puck/.test(l.text)) cobInfo(cr, from);
      const s = note(from), late = to != null && g.players[to].hand.length <= 2;
      s.pucks++; s.puckPow += pow; R.tablePow += pow; R.tablePucks++;
      if (late) { s.lateN++; s.latePow += pow; } else { s.earlyN++; s.earlyPow += pow; }
      if (unb) { s.unb++; if (late) s.unbLate++; }
      if (to != null) note(to).receives++;
    } else if (a.t === 'cast' && a.role === 'block' && g.block) { cobInfo(g.block, a.R); note(a.R).blocks++; R.lastBlocker = a.R; R.blockOpen = true; }
    else if ((a.t === 'redirect' || a.t === 'deflect') && a.to != null) { note(a.to).receives++; }
    else if (a.t === 'hit') { note(a.R).hits++; if (R.blockOpen && R.lastBlocker === a.R) R.blockFailed = true; }
    else if (/chooses to Take the Hit/.test(l.text)) { const p = g.players.find(p => l.text.startsWith(p.name + ' ')); if (p) note(p.id).choseHit++; }
    if (R.blockOpen && (a.t === 'serve' || a.t === 'hit' || a.t === 'redirect' || a.t === 'deflect')) {   // the Block's exchange is over
      if (!R.blockFailed && a.t !== 'hit') note(R.lastBlocker).blocksHeld++;
      R.blockOpen = false; R.blockFailed = false;
    }
  }
  if (g.over && !R.done) { R.done = true; campFinish(g, R); }
}
function campFinish(g, R) {
  const s = CAMP.save, rink = CAMP_RINKS.find(r => r.id === CAMP.active);
  if (!s || !rink) return;
  const me = g.players.find(p => !p.ai);
  const order = g.scores.slice().sort((a, b) => b.score - a.score);
  for (const p of g.players) {
    const r = R.per[p.id] || repBlank();
    r.games = 1; r.wins = g.winners.includes(p.id) ? 1 : 0; r.score = (g.scores.find(x => x.id === p.id) || {}).score || 0; r.rallies = R.rallies;
    r.tablePuckPow = R.tablePow; r.tablePucks = R.tablePucks;
    if (p === me) s.rep = repAdd(s.rep && s.rep.games != null ? s.rep : repBlank(), r);
    else if (p.persona && PERSONAS[p.persona]) s.opponents[p.persona] = repAdd(s.opponents[p.persona] || repBlank(), r);   // keyed by character (seats vary)
  }
  const won = g.winners.includes(me.id);
  const rr = s.rinks[rink.id] || (s.rinks[rink.id] = { played: 0, won: 0 });
  rr.played++; if (won) rr.won++;
  (s.results || (s.results = {}))[g.opts.seed + '-' + Date.now()] = [rink.id, won ? 1 : 0];
  const idx = CAMP_RINKS.indexOf(rink);
  let moved = '';
  if (rr.won >= rink.need && idx === s.unlocked) {
    if (idx + 1 < CAMP_RINKS.length) { s.unlocked = idx + 1; moved = `${CAMP_RINKS[idx + 1].name} is open.`; }
    else if (!s.champion) { s.champion = true; moved = 'You are champion of the City Rink.'; }
  }
  s.history.push({ at: Date.now(), rink: rink.id, won, place: order.findIndex(x => x.id === me.id) + 1, score: (order.find(x => x.id === me.id) || {}).score || 0, rallies: R.rallies, seed: g.opts.seed });
  CAMP.lastResult = { rink: rink.id, won, moved };
  campStore();
  render();
}

// ── reading a Reputation ──
function repRead(r) {
  if (!r || !r.games) return { line: 'No games yet.', tags: [], rows: [] };
  const pct = x => Math.round(x * 100) + '%';
  const per = (a, b) => b ? a / b : 0;
  const mods = r.str + r.enh + r.boo;
  const avgPow = per(r.puckPow, r.pucks), tableAvg = per(r.tablePuckPow, r.tablePucks), cpc = per(r.cards, r.cobs);
  const lateRatio = r.lateN >= 2 && r.earlyN >= 2 ? per(per(r.latePow, r.lateN), per(r.earlyPow, r.earlyN)) : null;
  const elTotal = Object.values(r.els || {}).reduce((a, b) => a + b, 0);
  const lean = Object.entries(r.els || {}).sort((a, b) => b[1] - a[1])[0];
  const tags = [];
  if (r.games >= 1 && tableAvg) { const k = avgPow / tableAvg; if (k >= 1.15) tags.push(['Hits hard', 'Pucks well above the table average']); else if (k <= 0.85) tags.push(['Plays light', 'Pucks below the table average']); }
  if (r.cobs >= 4) { if (cpc >= 2.4) tags.push(['Big builder', 'Large Cobs']); else if (cpc <= 1.4) tags.push(['Lean builder', 'Mostly one-card Cobs']); }
  if (mods >= 5) {
    if (r.boo / mods >= 0.25) tags.push(['Booster', 'Plays lots of Boosts']);
    if (r.enh / mods >= 0.3) tags.push(['Enhancer', 'Plays lots of Enhances']);
    if (r.str / mods >= 0.8) tags.push(['Stacker', 'Almost always Strengthens']);
  }
  if (r.receives >= 4) { const h = per(r.choseHit, r.receives); if (h >= 0.25) tags.push(['Ducks', 'Often chooses to Take the Hit']); else if (h <= 0.05) tags.push(['Never ducks', 'Almost always Blocks']); }
  if (r.blocks >= 4) { const w = per(r.blocksHeld, r.blocks); if (w >= 0.7) tags.push(['Wall', 'Blocks usually hold']); }
  if (lateRatio != null) { if (lateRatio >= 1.2) tags.push(['Closer', 'Saves the big Pucks for when hands run low']); else if (lateRatio <= 0.85) tags.push(['Leads strong', 'Big Pucks early in the Rally']); }
  if (r.unb >= 2 && per(r.unbLate, r.unb) >= 0.6) tags.push(['Holds Unblockable', 'Unblockable Pucks come late']);
  if (lean && elTotal >= 8 && lean[1] / elTotal >= 0.22) tags.push([`Leans ${EL_LABEL[lean[0]] || lean[0]}`, `${pct(lean[1] / elTotal)} of their Element icons`]);
  const rows = [
    ['Record', `${r.wins}–${r.games - r.wins} (${pct(per(r.wins, r.games))})`],
    ['Average Collection', (per(r.score, r.games)).toFixed(1)],
    ['Rallies played', r.rallies],
    ['Pucks sent', `${r.pucks}${r.pucks ? ` · average Total Power ${avgPow.toFixed(1)}${tableAvg ? ` (table ${tableAvg.toFixed(1)})` : ''}` : ''}`],
    ['Cards per Cob', r.cobs ? cpc.toFixed(2) : '—'],
    ['Modifiers', mods ? `Strengthen ${pct(r.str / mods)} · Enhance ${pct(r.enh / mods)} · Boost ${pct(r.boo / mods)}` : '—'],
    ['Blocks', r.blocks ? `${r.blocks} · held ${pct(per(r.blocksHeld, r.blocks))}` : '—'],
    ['Chose to Take the Hit', r.receives ? `${r.choseHit} of ${r.receives} Receives` : '—'],
    ['Timing', lateRatio != null ? `late Pucks ${lateRatio >= 1 ? '+' : ''}${Math.round((lateRatio - 1) * 100)}% vs early` : 'not enough Pucks yet'],
  ];
  return { line: `${r.wins}–${r.games - r.wins} · ${pct(per(r.wins, r.games))} wins`, tags, rows };
}
function repHTML(r, compact) {
  const x = repRead(r);
  const tags = x.tags.length ? `<div class="rep-tags">${x.tags.map(([t, d]) => `<span class="rep-tag" title="${esc(d)}">${esc(t)}</span>`).join('')}</div>` : (r && r.games ? '<div class="muted small">No clear habits yet.</div>' : '');
  if (compact) return `<div class="rep-line">${esc(x.line)}</div>${tags}`;
  return `<div class="rep-line">${esc(x.line)}</div>${tags}<table class="rep-tbl">${x.rows.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(String(v))}</td></tr>`).join('')}</table>`;
}

// ── screens ──
async function openCampaign(focus) {
  openModal('Campaign', '<p class="muted">Loading your Campaign…</p>');
  await campLoad(); const s = await campRefresh();
  if (!s) return;
  const where = CAMP.where === 'account' ? 'Saved with your account' : CAMP.where === 'browser' ? 'Saved in this browser only' : 'Not saved';
  const ladder = CAMP_RINKS.map((r, i) => {
    const st = s.rinks[r.id] || { played: 0, won: 0 }, open = i <= s.unlocked, done = st.won >= r.need;
    return `<div class="camp-rink ${open ? '' : 'locked'} ${done ? 'done' : ''} ${focus === r.id ? 'focus' : ''}">
      <div class="camp-rh"><b>${esc(r.name)}</b><span class="camp-tier t-${r.tier.toLowerCase()}">${r.tier}</span></div>
      <div class="muted">${esc(r.blurb)}</div>
      <div class="camp-lean"><b>Lean:</b> ${esc(r.lean || '')}${r.pool ? ` <span class="muted">· ${campPoolSize(r)} cards in the pool, ${CARD_DATA.filter(d => d.rink === r.pool.id).length} found only here</span>` : ''}</div>
      <div class="camp-meta">${r.deck === 'training' ? 'Training deck' : 'Standard deck'} · ${esc(campSizeText(r))} · ${r.clock ? r.clock + ' s clock' : 'no clock'} · ${open ? `${st.won} of ${r.need} wins${done ? ' ✓' : ''} · ${st.played} played` : 'locked'}</div>
      ${open ? `<button class="btn small ghost camp-scoutbtn" type="button" data-act="campscout" aria-expanded="false">Scout the table ▸</button>
        <div class="camp-scout" hidden><p class="muted small">Table size: ${esc(campOddsText(r.id))}. Regulars sit first; the rest sometimes join.</p>${[...r.opp, ...((CAMP_TABLES[r.id] || {}).bench || []).map(id => ({ id, name: PERSONAS[id].name, persona: id, bench: true }))].map(o => `<div class="camp-opp"><b>${esc(o.name)}</b>${o.bench ? ' <span class="muted small">(sometimes)</span>' : ''} <span class="muted">${PERSONAS[o.persona] ? esc(PERSONAS[o.persona].moment + ' — ' + PERSONAS[o.persona].text) : 'no persona'}</span>${PERSONAS[o.persona] && PERSONAS[o.persona].blurb ? `<div class="small"><i>${esc(PERSONAS[o.persona].blurb)}</i></div>` : ''}${repHTML(s.opponents[o.id], !(s.opponents[o.id] && s.opponents[o.id].games))}</div>`).join('')}</div>
        <button class="btn ${i === s.unlocked && !s.champion ? 'primary' : ''}" data-act="campplay" data-rink="${r.id}">Play at ${esc(r.name)}</button>` : ''}
    </div>`;
  }).join('');
  const hist = s.history.slice(-8).reverse().map(h => { const r = CAMP_RINKS.find(x => x.id === h.rink); return `<li>${h.won ? '<b class="camp-w">Won</b>' : `<span class="muted">${ordinal(h.place)}</span>`} · ${esc(r ? r.name : h.rink)} · Collection ${h.score} · ${h.rallies} Rallies</li>`; }).join('');
  const personaOpts = [...(s.myPersona ? ['me'] : []), 'random', ...PERSONA_IDS, 'none'].map(p => `<option value="${p}" ${s.persona === p ? 'selected' : ''}>${p === 'me' ? esc(s.myPersona.name) + ' (yours)' : p === 'random' ? 'Random character' : p === 'none' ? 'None' : esc((PERSONAS[p] || {}).name || p)}</option>`).join('');
  const mine = s.myPersona ? `<div class="camp-mine"><div class="cato-card sm">${cardHTML({ uid: 0, def: DEFS['persona-me'] })}</div><div><b>${esc(s.myPersona.name)}</b><div class="muted small">${esc(s.myPersona.moment)} — ${esc(s.myPersona.text)}<br>Ranking ${s.myPersona.ranking} (draft)</div><button class="btn small ghost" data-act="interview">Redo the interview</button></div></div>`
    : (typeof tutDone === 'function' && !tutDone())
      ? `<div class="camp-mine none"><button class="btn primary" data-act="mode-tutorial">Play the tutorial</button><span class="muted small">Coach Hollis interviews you and writes your persona card when you finish it. <a href="#" data-act="interview">Skip straight to the interview</a></span></div>`
      : `<div class="camp-mine none"><button class="btn primary" data-act="interview">Get your own persona</button><span class="muted small">Coach Hollis writes your persona card from a short interview.</span></div>`;
  $('#modal .sheet-body').innerHTML = `<div class="camp">
    <section class="camp-me"><div class="camp-rh"><input id="campName" class="camp-name" value="${esc(s.name)}" aria-label="Your name" maxlength="24">${s.champion ? '<span class="camp-tier t-pro">Champion</span>' : ''}</div>
      ${mine}
      <label class="muted small">Play as <select id="campPersona">${personaOpts}</select></label>
      <h3>Reputation</h3>${repHTML(s.rep)}
      <p class="muted small">Reputation is a record of how you play. It never changes the rules or the cards. ${where}.</p></section>
    <section><h3>The Rinks</h3>${ladder}</section>
    ${hist ? `<section><h3>Recent matches</h3><ul class="camp-hist">${hist}</ul></section>` : ''}
    <div class="row"><button class="btn ghost" data-act="setup">Quick game instead</button></div></div>`;
  const sel = document.getElementById('campPersona'); if (sel) sel.onchange = () => { s.persona = sel.value; s.touched = Date.now(); campStore(); };
  const nm = document.getElementById('campName'); if (nm) nm.onchange = () => { s.name = nm.value.trim() || 'You'; s.touched = Date.now(); campStore(); };
}
function campPoolSize(r) {
  const ex = new Set(r.pool.exclude || []), sig = CARD_DATA.filter(d => d.rink === r.pool.id).length;
  return (r.pool.base === 'training' ? CARD_DATA.filter(d => d.training && !ex.has(d.name)).length : CARD_DATA.filter(d => (d.training || d.standard) && !ex.has(d.name)).length) + sig;
}
function ordinal(n) { return n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th'); }
function campPlay(rinkId) {
  const s = CAMP.save, r = CAMP_RINKS.find(x => x.id === rinkId);
  if (!s || !r) return;
  campRegisterPersona(s.myPersona);
  const seated = campSeat(r, s.persona);   // if you play one of this Rink's characters, they don't sit across from you
  const players = [{ name: s.name, ai: false, persona: s.persona === 'me' && !s.myPersona ? 'random' : (s.persona || 'random') }, ...seated.map(o => ({ name: o.name, ai: true, persona: o.persona }))];
  CAMP.pending = r.id;
  campRefresh();
  closeModal();
  startGame({ players, aiLevel: r.ai, deckMode: r.pool ? 'rink' : r.deck, rinkPool: r.pool || null, boostMode: 'per', rink: r.rink, clock: r.clock, fling: true, monoT1: true, drawRule: 'receive', defl: 'half' });
}

// ── hooks into the playtest ──
const campStartGame0 = startGame;
startGame = function (cfg) {
  CAMP.active = CAMP.pending; CAMP.pending = null; CAMP.lastResult = null;
  const keep = UI.lastConfig;
  campStartGame0(cfg);
  if (CAMP.active) { UI.lastConfig = keep; try { localStorage.setItem('cc-last-setup', JSON.stringify(keep)); } catch (e) {} }   // a Campaign match doesn't overwrite your quick-game setup
  CAMP.rec = CAMP.active ? { g: UI.game, per: {}, seen: 0, rallies: 0, tablePow: 0, tablePucks: 0, done: false } : null;
};
const campFollow0 = follow;
follow = function () { campFollow0(); try { campObserve(); } catch (e) { console.error('Campaign record', e); } };
const campOverHTML0 = overHTML;
overHTML = function () {
  const base = campOverHTML0();
  if (!CAMP.active) return base;
  const r = CAMP_RINKS.find(x => x.id === CAMP.active), s = CAMP.save, st = s && s.rinks[r.id], lr = CAMP.lastResult;
  const line = `<div class="camp-result"><b>${esc(r.name)}</b> · ${st ? `${st.won} of ${r.need} wins` : ''}${lr && lr.moved ? ` · <b class="camp-w">${esc(lr.moved)}</b>` : ''}</div>`;
  return base.replace(/<div class="row"><button class="btn primary" data-act="again">Play again<\/button><button class="btn" data-act="setup">Change setup<\/button><\/div>/,
    `${line}<div class="row"><button class="btn primary" data-act="campagain">Play again here</button><button class="btn" data-act="campaign">Campaign</button></div>`);
};
const campOpenSetup0 = openSetup;
openSetup = function () {
  campOpenSetup0();
  const f = document.getElementById('setupForm');
  if (f && !document.getElementById('campEntry')) {
    const d = document.createElement('div'); d.id = 'campEntry'; d.className = 'camp-entry';
    d.innerHTML = '<button class="btn primary" type="button" data-act="campaign">Campaign</button><span class="muted">Climb from club Rinks to the City Rink. Your progress and Reputation are saved.</span>';
    f.insertBefore(d, f.firstChild);
  }
};
document.addEventListener('click', ev => {
  const t = ev.target.closest('[data-act]'); if (!t) return;
  const act = t.dataset.act;
  if (act === 'campaign') { ev.preventDefault(); openCampaign(CAMP.active); }
  else if (act === 'campplay') { ev.preventDefault(); campPlay(t.dataset.rink); }
  else if (act === 'campagain') { ev.preventDefault(); if (CAMP.active) campPlay(CAMP.active); }
  else if (act === 'campscout') { ev.preventDefault(); const box = t.nextElementSibling, open = box.hidden; box.hidden = !open; t.setAttribute('aria-expanded', open); t.textContent = open ? 'Hide the scouting ▾' : 'Scout the table ▸'; }
});
// start loading early so the first Campaign screen is quick
window.addEventListener('DOMContentLoaded', () => { setTimeout(() => { campLoad(); }, 1500); });

