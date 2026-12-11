/* Linux Essentials 2.0 practice exams (exam 010)
 * Everything runs in the browser; progress is kept in localStorage.
 */
(function () {
  'use strict';

  // ------------------------------------------------------------------
  // Exam metadata (official v2.0 objectives and weights)
  // ------------------------------------------------------------------
  const TOPICS = {
    '011': 'The Linux Operating System and Open Source Software',
    '012': 'Command Line Basics',
    '013': 'Data Processing',
    '014': 'Linux System Administration Basics',
    '015': 'Security and File System Permissions'
  };
  const OBJ = [
    ['011.1', 2, 'Linux Distributions'],
    ['011.2', 2, 'Major Open Source Applications'],
    ['011.3', 1, 'Open Source Software and Licensing'],
    ['011.4', 2, 'Linux Usage'],
    ['012.1', 3, 'Command Line Usage'],
    ['012.2', 2, 'Documentation, Man Pages and Usage Information'],
    ['012.3', 2, 'Files, Directories and Paths'],
    ['012.4', 2, 'File and Directory Management'],
    ['013.1', 2, 'File Archives and Compression'],
    ['013.2', 3, 'Redirections and String Processing'],
    ['013.3', 4, 'Shell Scripting Basics'],
    ['014.1', 1, 'Linux Installation and Provisioning'],
    ['014.2', 2, 'Computer Hardware and Device Access'],
    ['014.3', 3, 'Processes and Log Messages'],
    ['014.4', 2, 'Network Configuration'],
    ['015.1', 2, 'Remote Logins, File Transfers and Elevated Permissions'],
    ['015.2', 2, 'User and Group Management'],
    ['015.3', 2, 'File System Permissions and Ownership'],
    ['015.4', 1, 'Special Directories and Files']
  ].map(([id, w, title]) => ({ id, w, title, topic: id.slice(0, 3) }));
  const OBJMAP = Object.fromEntries(OBJ.map(o => [o.id, o]));

  const EXAM = { count: 40, minutes: 60, passScaled: 500, passPct: 0.65 };
  const READY = { exams: 3, avgPct: 0.75, topicPct: 0.70, topicMin: 10, coverage: 0.80 };
  const STORE_KEY = 'le2sim.v1';
  const THEME_KEY = 'le2sim.theme';
  const LOCALE = 'en-US';
  const TYPE_LABEL = { s: 'Single choice', m: 'Multiple choice', f: 'Fill in the blank' };
  const MODE_LABEL = { exam: 'Mock exam', practice: 'Practice', errors: 'Mistake review', unseen: 'Unseen', quick: 'Quick', retry: 'Retry mistakes' };
  // Study notes (study/*.js), keyed by objective
  const STUDY = window.STUDY || {};
  const OFFICIAL_URL = 'https://learning.lpi.org/en/learning-materials/learning-materials/';

  // ------------------------------------------------------------------
  // Question bank with stable IDs (hash of the question text)
  // ------------------------------------------------------------------
  function hash(s) {
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
  }
  const Q = [];
  const QMAP = {};
  (window.QB || []).forEach(raw => {
    let id = raw.o + '-' + hash(raw.q + '|' + (raw.code || ''));
    while (QMAP[id]) id += 'x';
    const q = Object.assign({}, raw, { id });
    // Retired questions (x: 1) are out of the exam scope: they are never drawn
    // or counted, but stay in QMAP so past attempts can still be reviewed.
    if (!raw.x) Q.push(q);
    QMAP[id] = q;
  });

  // ------------------------------------------------------------------
  // Dynamic questions (questions/gen.js): each template is one entry of the
  // bank, but every test gets a freshly generated variant. Variants have IDs
  // G:<template>:<seed> and are rebuilt from the seed; statistics are kept per
  // template (G:<template>).
  // ------------------------------------------------------------------
  const OPTS = 5; // LPI items show five options
  const QGEN = window.QGEN || { templates: [], make: () => null };
  const newSeed = () => 1 + Math.floor(Math.random() * 2147483646);
  function variant(tid, seed) {
    const id = `G:${tid}:${seed}`;
    if (QMAP[id]) return QMAP[id];
    const made = QGEN.make(tid, seed);
    if (!made) return null;
    const q = Object.assign(made, { id, gen: tid });
    delete q.v;
    QMAP[id] = q;
    return q;
  }
  QGEN.templates.forEach(t => {
    const sample = variant(t.id, 1);
    if (!sample) return;
    const q = Object.assign({}, sample, { id: 'G:' + t.id, gen: t.id, tpl: true });
    Q.push(q);
    QMAP[q.id] = q;
  });
  const statKey = id => /^G:[^:]+:/.test(id) ? id.replace(/:[^:]+$/, '') : id;
  function registerVariants(s) {
    const ids = [];
    (s.attempts || []).forEach(a => (a.items || []).forEach(it => ids.push(it.qid)));
    if (s.current) (s.current.items || []).forEach(it => ids.push(it.qid));
    ids.forEach(id => { const m = /^G:([^:]+):(\d+)$/.exec(id); if (m) variant(m[1], +m[2]); });
  }

  // ------------------------------------------------------------------
  // Storage
  // ------------------------------------------------------------------
  function blank() { return { v: 1, attempts: [], qstats: {}, current: null, studied: {}, term: { stats: {}, read: {} } }; }
  // Progress saved while the bank was in Portuguese uses the old question IDs
  // and titles; rewrite them so statistics and history carry over.
  const LEGACY_TITLES = {
    'Simulado oficial': 'Mock exam', 'Rápido · 10 questões': 'Quick · 10 questions',
    'Revisão de erros': 'Mistake review', 'Questões inéditas': 'Unseen questions',
    'Refazer erradas': 'Retry mistakes', 'Treino geral': 'General practice',
    'Treino do banco filtrado': 'Filtered bank practice'
  };
  // Question IDs change when a question's text is revised; QB_RENAMED_IDS
  // (questions/renamed-ids.js) maps the old IDs to the new ones. Mappings are
  // followed as a chain (Portuguese ID -> English ID -> revised ID).
  function migrate(s) {
    const map = Object.assign({}, window.QB_LEGACY_IDS || {}, window.QB_RENAMED_IDS || {});
    const fix = id => { for (let i = 0; i < 10 && map[id] && map[id] !== id; i++) id = map[id]; return id; };
    const title = t => LEGACY_TITLES[t] || String(t || '').replace(/^Treino\b/, 'Practice').replace(/ objetivos$/, ' objectives');
    const qstats = {};
    Object.entries(s.qstats || {}).forEach(([id, st]) => { qstats[fix(id)] = st; });
    s.qstats = qstats;
    (s.attempts || []).forEach(a => { a.title = title(a.title); (a.items || []).forEach(it => { it.qid = fix(it.qid); }); });
    if (s.current) { s.current.title = title(s.current.title); (s.current.items || []).forEach(it => { it.qid = fix(it.qid); }); }
    registerVariants(s);
    return s;
  }
  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) return migrate(Object.assign(blank(), JSON.parse(raw)));
    } catch (e) { /* storage unavailable */ }
    return blank();
  }
  let S = load();
  S.term = Object.assign({ stats: {}, read: {} }, S.term || {});
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); }
    catch (e) { toast('Could not save in the browser (storage blocked or full).'); }
  }

  // ------------------------------------------------------------------
  // Utilities
  // ------------------------------------------------------------------
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  let app = $('#app');
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  const pctTxt = (x, d = 0) => (x == null || isNaN(x)) ? '—' : (x * 100).toFixed(d) + '%';
  function fmtTime(sec) {
    sec = Math.max(0, Math.round(sec));
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    const mm = String(m).padStart(2, '0'), ss = String(s).padStart(2, '0');
    return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
  }
  function fmtDur(sec) {
    sec = Math.round(sec || 0);
    if (sec < 60) return sec + 's';
    const m = Math.floor(sec / 60), s = sec % 60;
    if (m < 60) return `${m}min ${String(s).padStart(2, '0')}s`;
    return `${Math.floor(m / 60)}h ${m % 60}min`;
  }
  const fmtDate = ts => new Date(ts).toLocaleString(LOCALE, { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
  const dayKey = ts => { const d = new Date(ts); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  function shuffle(a) {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const range = n => Array.from({ length: n }, (_, i) => i);
  let toastTimer;
  function toast(msg) {
    let t = $('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
    t.textContent = msg;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.remove(), 3200);
  }

  // LPI scale 200–800, passing at 500. LPI does not publish the conversion;
  // here 500 maps to ~65% correct (the usual community estimate).
  function scaled(pct) {
    const P = EXAM.passPct;
    return Math.round(pct <= P ? 200 + 300 * (pct / P) : 500 + 300 * ((pct - P) / (1 - P)));
  }

  // ------------------------------------------------------------------
  // Grading
  // ------------------------------------------------------------------
  function normFill(s) {
    return String(s).trim().replace(/^[$#]\s+/, '').replace(/\s+/g, ' ').replace(/\s*;$/, '');
  }
  function isAnswered(q, resp) {
    if (resp == null) return false;
    if (q.t === 'm') return resp.length > 0;
    if (q.t === 'f') return normFill(resp) !== '';
    return true;
  }
  function isCorrect(q, resp) {
    if (!isAnswered(q, resp)) return false;
    if (q.t === 's') return resp === q.c;
    if (q.t === 'm') {
      const a = resp.slice().sort(), b = q.c.slice().sort();
      return a.length === b.length && a.every((v, i) => v === b[i]);
    }
    const n = normFill(resp);
    const nNoSudo = n.replace(/^sudo /, '');
    return q.c.some(c => { const k = normFill(c); return k === n || k === nNoSudo; });
  }
  function respText(q, resp) {
    if (!isAnswered(q, resp)) return '<span class="muted">(no answer)</span>';
    if (q.t === 'f') return `<code>${esc(resp)}</code>`;
    const arr = q.t === 'm' ? resp : [resp];
    return arr.map(i => esc(q.a[i])).join(' <b>+</b> ');
  }
  function correctText(q) {
    if (q.t === 'f') return q.c.map(c => `<code>${esc(c)}</code>`).join(' or ');
    const arr = q.t === 'm' ? q.c : [q.c];
    return arr.map(i => esc(q.a[i])).join(' <b>+</b> ');
  }
  function instruction(q) {
    if (q.t === 'f') return 'Type the answer';
    if (q.t === 'm') { const n = q.c.length; return `Choose ${['', 'ONE', 'TWO', 'THREE', 'FOUR'][n] || n} correct answers`; }
    return 'Choose ONE correct answer';
  }

  // ------------------------------------------------------------------
  // Statistics
  // ------------------------------------------------------------------
  function recordStat(qid, ok) {
    const st = S.qstats[qid] || (S.qstats[qid] = { n: 0, r: 0, h: [], last: 0 });
    st.n++; if (ok) st.r++;
    st.h.push(ok ? 1 : 0);
    if (st.h.length > 6) st.h.shift();
    st.last = Date.now();
  }
  function qStatus(qid) {
    const st = S.qstats[qid];
    if (!st || !st.n) return 'unseen';
    const h = st.h;
    if (h[h.length - 1] === 0) return 'wrong';
    if (h.length >= 2 && h[h.length - 2] === 1) return 'mastered';
    return 'right';
  }
  // "Recent" accuracy: average of the latest answers (up to 6) for each question in the group
  function groupStats(qs) {
    let ans = 0, ok = 0, seen = 0, lastOk = 0, mastered = 0;
    qs.forEach(q => {
      const st = S.qstats[q.id];
      if (!st || !st.n) return;
      seen++;
      ans += st.h.length; ok += st.h.reduce((a, b) => a + b, 0);
      if (st.h[st.h.length - 1] === 1) lastOk++;
      if (qStatus(q.id) === 'mastered') mastered++;
    });
    return { total: qs.length, seen, ans, ok, acc: ans ? ok / ans : null, coverage: qs.length ? seen / qs.length : 0, dominio: qs.length ? lastOk / qs.length : 0, mastered };
  }
  const qsOfObj = id => Q.filter(q => q.o === id);
  const qsOfTopic = t => Q.filter(q => q.o.slice(0, 3) === t);
  const exams = () => S.attempts.filter(a => a.mode === 'exam').sort((a, b) => a.date - b.date);

  function streakDays() {
    const days = new Set(S.attempts.map(a => dayKey(a.date)));
    if (!days.size) return 0;
    let d = new Date(); let n = 0;
    if (!days.has(dayKey(d))) { d.setDate(d.getDate() - 1); if (!days.has(dayKey(d))) return 0; }
    while (days.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }

  function readiness() {
    const ex = exams();
    const last3 = ex.slice(-3);
    const avg3 = last3.length ? last3.reduce((s, a) => s + a.pct, 0) / last3.length : null;
    const lastExam = ex[ex.length - 1];
    const topics = Object.keys(TOPICS).map(t => ({ t, ...groupStats(qsOfTopic(t)) }));
    const topicsOk = topics.every(t => t.ans >= READY.topicMin && t.acc >= READY.topicPct);
    const minTopic = Math.min(...topics.map(t => (t.ans >= READY.topicMin ? t.acc : 0)));
    const cov = groupStats(Q).coverage;
    const checks = [
      { ok: ex.length >= READY.exams, label: `Take at least ${READY.exams} complete mock exams`, detail: `${ex.length} of ${READY.exams} done` },
      { ok: avg3 != null && last3.length >= READY.exams && avg3 >= READY.avgPct, label: `Average of the last 3 mock exams ≥ ${pctTxt(READY.avgPct)}`, detail: avg3 == null ? 'no mock exams yet' : `current average ${pctTxt(avg3, 1)} (${scaled(avg3)} points)` },
      { ok: !!(lastExam && lastExam.passed), label: 'Pass (≥ 500) the latest mock exam', detail: lastExam ? `latest: ${lastExam.scaled} points` : 'no mock exams yet' },
      { ok: topicsOk, label: `All 5 topics at ≥ ${pctTxt(READY.topicPct)} accuracy (min. ${READY.topicMin} answers each)`, detail: 'weakest topic: ' + (isFinite(minTopic) ? pctTxt(minTopic) : '—') },
      { ok: cov >= READY.coverage, label: `Have seen ≥ ${pctTxt(READY.coverage)} of the question bank`, detail: `current coverage ${pctTxt(cov)}` }
    ];
    const score =
      0.40 * (avg3 == null ? 0 : Math.min(1, avg3 / READY.avgPct) * Math.min(1, last3.length / READY.exams)) +
      0.15 * Math.min(1, ex.length / READY.exams) +
      0.25 * Math.min(1, (isFinite(minTopic) ? minTopic : 0) / READY.topicPct) +
      0.20 * Math.min(1, cov / READY.coverage);
    const all = checks.every(c => c.ok);
    const status = all ? 'Ready for the exam' : score >= 0.75 ? 'Almost there' : score >= 0.4 ? 'Making progress' : 'Getting started';
    return { checks, score: all ? 1 : Math.min(score, 0.99), status, all };
  }

  // ------------------------------------------------------------------
  // Building tests
  // ------------------------------------------------------------------
  function priority(q) {
    const s = qStatus(q.id);
    const p = s === 'unseen' ? 3 : s === 'wrong' ? 4 : s === 'right' ? 1.5 : 0.6;
    // a dynamic entry stands for many variants, so it is drawn more often
    return q.tpl ? p * 2.5 : p;
  }
  // weighted sampling without replacement (Efraimidis–Spirakis)
  function pick(pool, n, weighted) {
    if (!weighted) return shuffle(pool).slice(0, n);
    return pool.map(q => ({ q, k: Math.pow(Math.random(), 1 / priority(q)) }))
      .sort((a, b) => b.k - a.k).slice(0, n).map(x => x.q);
  }
  function buildExam() {
    const out = [];
    OBJ.forEach(o => out.push(...pick(qsOfObj(o.id), o.w, true)));
    return shuffle(out);
  }
  // Options shown for a question: every correct answer plus distractors drawn
  // from the question's pool, up to OPTS options, in random order. Sometimes a
  // distractor at least as long as the correct answer is forced in; with the
  // current bank, 0.3 makes both "pick the longest option" and "avoid the
  // longest option" score about 20%, the same as a blind guess among five.
  function buildPerm(q) {
    if (q.t === 'f') return null;
    const right = q.t === 'm' ? q.c : [q.c];
    const wrong = shuffle(range(q.a.length).filter(i => !right.includes(i)));
    const chosen = wrong.slice(0, Math.max(0, OPTS - right.length));
    const target = Math.max(...right.map(i => q.a[i].length));
    const isLong = i => q.a[i].length >= target;
    const long = wrong.find(isLong);
    if (chosen.length && long != null && !chosen.some(isLong) && Math.random() < 0.3) chosen[chosen.length - 1] = long;
    return shuffle(right.concat(chosen));
  }
  function startSession({ mode, title, qs, timeLimit = 0, feedback = false, showObj = true }) {
    qs = qs.map(q => q.tpl ? variant(q.gen, newSeed()) : q).filter(Boolean);
    if (!qs.length) { toast('No questions available for this filter.'); return; }
    S.current = {
      id: 'a' + Date.now().toString(36),
      mode, title, timeLimit, feedback, showObj,
      start: Date.now(), elapsed: 0, idx: 0,
      items: qs.map(q => ({ qid: q.id, perm: buildPerm(q), resp: q.t === 'm' ? [] : null, flag: false, time: 0, checked: false }))
    };
    save();
    go('quiz');
  }
  function startExam() {
    startSession({ mode: 'exam', title: 'Mock exam', qs: buildExam(), timeLimit: EXAM.minutes * 60, feedback: false, showObj: false });
  }
  function startObjPractice(objId) {
    if (S.current && !confirm('A test is in progress. Discard it and start this practice?')) return;
    startSession({ mode: 'practice', title: `Practice ${objId} · ${OBJMAP[objId].title}`, qs: pick(qsOfObj(objId), 10, true), feedback: true });
  }

  // ------------------------------------------------------------------
  // Routing
  // ------------------------------------------------------------------
  let route = { view: 'dashboard', arg: null };
  function go(view, arg) { location.hash = '#/' + view + (arg ? '/' + arg : ''); }
  function parseHash() {
    const p = location.hash.replace(/^#\/?/, '').split('/');
    return { view: p[0] || 'dashboard', arg: p[1] || null, arg2: p[2] || null };
  }
  function render() {
    route = parseHash();
    hideTip();
    // fresh container for each view: drops the previous view's listeners
    const fresh = app.cloneNode(false); app.replaceWith(fresh); app = fresh;
    $$('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.view === route.view || (route.view === 'quiz' && b.dataset.view === 'new') || (route.view === 'result' && b.dataset.view === 'history')));
    const views = { dashboard: viewDashboard, study: viewStudy, new: viewNew, quiz: viewQuiz, result: viewResult, history: viewHistory, bank: viewBank, about: viewAbout, terminal: viewTerminal };
    (views[route.view] || viewDashboard)(route.arg, route.arg2);
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', render);
  $('#tabs').addEventListener('click', e => { const b = e.target.closest('button[data-view]'); if (b) go(b.dataset.view); });

  // ------------------------------------------------------------------
  // Tooltip and modal
  // ------------------------------------------------------------------
  const tip = $('#tooltip');
  function showTip(evt, html) {
    tip.innerHTML = html; tip.hidden = false;
    const pad = 14, r = tip.getBoundingClientRect();
    let x = evt.clientX + pad, y = evt.clientY + pad;
    if (x + r.width > window.innerWidth - 8) x = evt.clientX - r.width - pad;
    if (y + r.height > window.innerHeight - 8) y = evt.clientY - r.height - pad;
    tip.style.left = Math.max(8, x) + 'px'; tip.style.top = Math.max(8, y) + 'px';
  }
  function hideTip() { tip.hidden = true; }
  function modal(html, bind) {
    $('#modalBody').innerHTML = html;
    $('#modal').hidden = false;
    bind && bind($('#modalBody'));
  }
  function closeModal() { $('#modal').hidden = true; }
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal' || e.target.closest('[data-close]')) closeModal(); });

  function resumeBanner() {
    const c = S.current;
    if (!c) return '';
    const done = c.items.filter(it => isAnswered(QMAP[it.qid], it.resp)).length;
    return `<div class="card section" style="border-color:var(--accent)">
      <div class="row"><div><b>Test in progress:</b> ${esc(c.title)} · ${done}/${c.items.length} answered${c.timeLimit ? ' · ' + fmtTime(c.timeLimit - c.elapsed) + ' left' : ''}</div>
      <span class="spacer"></span>
      <button class="btn primary sm" data-act="resume">Resume</button>
      <button class="btn sm danger" data-act="discard">Discard</button></div></div>`;
  }
  function bindResume(root) {
    root.addEventListener('click', e => {
      const a = e.target.closest('[data-act]'); if (!a) return;
      if (a.dataset.act === 'resume') go('quiz');
      if (a.dataset.act === 'discard') { if (confirm('Discard the test in progress? Its answers will not be counted.')) { S.current = null; save(); render(); } }
    });
  }

  // ------------------------------------------------------------------
  // Charts (simple SVG)
  // ------------------------------------------------------------------
  function lineChart(points) {
    // points: [{x: idx, y: scaled, a: attempt}]
    const W = 720, H = 260, m = { l: 40, r: 16, t: 14, b: 28 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const n = points.length;
    const xs = i => m.l + (n === 1 ? iw / 2 : (i / (n - 1)) * iw);
    const ys = v => m.t + ih - ((v - 200) / 600) * ih;
    let g = '';
    [200, 350, 500, 650, 800].forEach(v => {
      g += `<line class="gridline" x1="${m.l}" x2="${W - m.r}" y1="${ys(v)}" y2="${ys(v)}"/>`;
      g += `<text x="${m.l - 8}" y="${ys(v) + 4}" text-anchor="end">${v}</text>`;
    });
    const path = points.map((p, i) => `${i ? 'L' : 'M'}${xs(i).toFixed(1)},${ys(p.y).toFixed(1)}`).join('');
    const area = n > 1 ? `<path class="area" d="${path}L${xs(n - 1)},${ys(200)}L${xs(0)},${ys(200)}Z"/>` : '';
    const step = Math.max(1, Math.ceil(n / 10));
    let xl = '';
    points.forEach((p, i) => { if (i % step === 0 || i === n - 1) xl += `<text x="${xs(i)}" y="${H - 8}" text-anchor="middle">#${i + 1}</text>`; });
    const dots = points.map((p, i) => `<circle class="dot ${p.a.passed ? '' : 'fail'}" cx="${xs(i)}" cy="${ys(p.y)}" r="4.5"/>`).join('');
    const colW = n === 1 ? iw : iw / (n - 1);
    const hits = points.map((p, i) => `<rect class="hit" data-i="${i}" x="${xs(i) - colW / 2}" y="${m.t}" width="${colW}" height="${ih}"/>`).join('');
    return `<div class="chart" data-chart="line"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Mock exam score trend">
      <g class="axis">${g}${xl}</g>
      <line class="threshold" x1="${m.l}" x2="${W - m.r}" y1="${ys(500)}" y2="${ys(500)}"/>
      <text class="lbl" x="${W - m.r}" y="${ys(500) - 6}" text-anchor="end">pass · 500</text>
      ${area}<path class="series" d="${path}"/>
      <line class="cross" x1="0" x2="0" y1="${m.t}" y2="${m.t + ih}" visibility="hidden"/>
      ${dots}${hits}</svg></div>`;
  }
  function bindLineChart(root, points) {
    const c = $('[data-chart="line"]', root); if (!c) return;
    const svg = $('svg', c), cross = $('.cross', svg);
    svg.addEventListener('mousemove', e => {
      const r = e.target.closest('.hit'); if (!r) return;
      const i = +r.dataset.i, p = points[i];
      const cx = $$('.dot', svg)[i].getAttribute('cx');
      cross.setAttribute('x1', cx); cross.setAttribute('x2', cx); cross.setAttribute('visibility', 'visible');
      showTip(e, `<b>Mock exam #${i + 1}</b> · ${fmtDate(p.a.date)}<br>${p.a.scaled} points · ${p.a.ok}/${p.a.n} (${pctTxt(p.a.pct)})<br>${p.a.passed ? 'Passed' : 'Failed'} · ${fmtDur(p.a.dur)}`);
    });
    svg.addEventListener('mouseleave', () => { cross.setAttribute('visibility', 'hidden'); hideTip(); });
    svg.addEventListener('click', e => { const r = e.target.closest('.hit'); if (r) go('result', points[+r.dataset.i].a.id); });
  }
  function columnChart(days, unit) {
    // days: [{key, label, n, ok}]; unit: 'day' | 'week'
    unit = unit || 'day';
    const W = 720, H = 180, m = { l: 34, r: 8, t: 12, b: 26 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const max = Math.max(10, ...days.map(d => d.n));
    const nice = Math.ceil(max / 10) * 10;
    const bw = iw / days.length;
    const lstep = Math.max(1, Math.ceil(days.length / 10));
    const ys = v => m.t + ih - (v / nice) * ih;
    let g = '';
    [0, nice / 2, nice].forEach(v => {
      g += `<line class="${v ? 'gridline' : 'baseline'}" x1="${m.l}" x2="${W - m.r}" y1="${ys(v)}" y2="${ys(v)}"/>`;
      g += `<text x="${m.l - 6}" y="${ys(v) + 4}" text-anchor="end">${v}</text>`;
    });
    let bars = '', labels = '';
    days.forEach((d, i) => {
      const x = m.l + i * bw + 2, w = Math.max(2, bw - 4), h = ys(0) - ys(d.n);
      if (d.n) {
        const r = Math.min(4, w / 2, h);
        const y0 = ys(d.n), y1 = ys(0);
        bars += `<path class="colbar" d="M${x},${y1}V${y0 + r}Q${x},${y0} ${x + r},${y0}H${x + w - r}Q${x + w},${y0} ${x + w},${y0 + r}V${y1}Z"/>`;
      }
      bars += `<rect class="hit" data-i="${i}" x="${m.l + i * bw}" y="${m.t}" width="${bw}" height="${ih}"/>`;
      if ((days.length - 1 - i) % lstep === 0) labels += `<text x="${m.l + i * bw + bw / 2}" y="${H - 8}" text-anchor="middle">${d.label}</text>`;
    });
    return `<div class="chart" data-chart="cols"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Questions answered per ${unit}"><g class="axis">${g}${labels}</g>${bars}</svg></div>`;
  }
  function bindColumnChart(root, days) {
    const c = $('[data-chart="cols"]', root); if (!c) return;
    const svg = $('svg', c);
    svg.addEventListener('mousemove', e => {
      const r = e.target.closest('.hit'); if (!r) return;
      const d = days[+r.dataset.i];
      showTip(e, `<b>${d.full}</b><br>${d.n} questions answered${d.n ? `<br>${d.ok} correct (${pctTxt(d.ok / d.n)})` : ''}`);
    });
    svg.addEventListener('mouseleave', hideTip);
  }
  function barRows(rows, target) {
    return `<div class="bars">${rows.map(r => `
      <div class="bar-row" data-tip="${esc(r.tip || '')}">
        <div class="name" title="${esc(r.name)}">${r.nameHtml || esc(r.name)}</div>
        <div class="bar-track">${r.val != null ? `<div class="bar-fill" style="width:${Math.max(0, Math.min(1, r.val)) * 100}%"></div>` : ''}${target != null ? `<div class="bar-target" style="left:${target * 100}%"></div>` : ''}</div>
        <div class="val">${r.val != null ? pctTxt(r.val) : '—'}</div>
      </div>`).join('')}</div>`;
  }
  function bindBarTips(root) {
    $$('.bar-row[data-tip]', root).forEach(el => {
      if (!el.dataset.tip) return;
      el.addEventListener('mousemove', e => showTip(e, el.dataset.tip));
      el.addEventListener('mouseleave', hideTip);
    });
  }
  function gauge(score) {
    const r = 70, C = 2 * Math.PI * r;
    return `<div class="gauge"><svg viewBox="0 0 180 180">
      <circle cx="90" cy="90" r="${r}" fill="none" stroke="var(--surface-2)" stroke-width="14"/>
      <circle cx="90" cy="90" r="${r}" fill="none" stroke="var(--accent)" stroke-width="14" stroke-linecap="round"
        stroke-dasharray="${(C * score).toFixed(1)} ${C.toFixed(1)}"/></svg>
      <div class="center"><div><b>${Math.round(score * 100)}%</b><span>readiness</span></div></div></div>`;
  }

  // ------------------------------------------------------------------
  // VIEW: Dashboard
  // ------------------------------------------------------------------
  function viewDashboard() {
    const ex = exams();
    const all = S.attempts;
    const totalAns = all.reduce((s, a) => s + a.n, 0);
    const totalOk = all.reduce((s, a) => s + a.ok, 0);
    const totalTime = all.reduce((s, a) => s + a.items.reduce((t, it) => t + (it.time || 0), 0), 0);
    const last5 = ex.slice(-5);
    const avg5 = last5.length ? last5.reduce((s, a) => s + a.scaled, 0) / last5.length : null;
    const best = ex.length ? Math.max(...ex.map(a => a.scaled)) : null;
    const passRate = ex.length ? ex.filter(a => a.passed).length / ex.length : null;
    const bank = groupStats(Q);
    const rd = readiness();
    let trend = '';
    if (ex.length >= 2) {
      const d = ex[ex.length - 1].scaled - ex[ex.length - 2].scaled;
      trend = d === 0 ? 'same as previous' : (d > 0 ? '▲ +' : '▼ ') + d + ' vs. previous';
    }

    const kpi = (label, value, hint) => `<div class="card kpi"><div class="label">${label}</div><div class="value">${value}</div><div class="hint">${hint || '&nbsp;'}</div></div>`;

    const topicRows = Object.keys(TOPICS).map(t => {
      const g = groupStats(qsOfTopic(t));
      const w = OBJ.filter(o => o.topic === t).reduce((s, o) => s + o.w, 0);
      return { name: `${t} · ${TOPICS[t]}`, nameHtml: `<b>${t}</b> ${esc(TOPICS[t])}`, val: g.acc, tip: `<b>Topic ${t}</b> · ${w} questions on the exam<br>Recent accuracy: ${pctTxt(g.acc)} (${g.ok}/${g.ans} answers)<br>Coverage: ${g.seen}/${g.total} questions seen` };
    });

    const objRows = OBJ.map(o => ({ o, g: groupStats(qsOfObj(o.id)) }));
    const weak = objRows.filter(r => r.g.ans >= 3).sort((a, b) => (a.g.acc - b.g.acc) || (b.o.w - a.o.w)).slice(0, 5);
    const types = ['s', 'm', 'f'].map(t => ({ t, g: groupStats(Q.filter(q => q.t === t)) }));

    const points = ex.map((a, i) => ({ x: i, y: a.scaled, a }));

    app.innerHTML = `
      <h1>Performance dashboard</h1>
      <p class="sub">Track your progress until you are ready for exam 010 (Linux Essentials 2.0).</p>
      ${resumeBanner()}
      <div class="card section">
        <div class="ready">
          ${gauge(rd.score)}
          <div>
            <div class="row" style="margin-bottom:10px"><h2 style="margin:0">${esc(rd.status)}</h2>
              <span class="badge ${rd.all ? 'good' : rd.score >= 0.75 ? 'warn' : ''}">${rd.checks.filter(c => c.ok).length}/${rd.checks.length} criteria</span></div>
            <ul class="checklist">${rd.checks.map(c => `<li><span class="mark ${c.ok ? 'ok' : 'no'}">${c.ok ? '✓' : '✕'}</span><div>${esc(c.label)}<div class="detail">${esc(c.detail)}</div></div></li>`).join('')}</ul>
            <div class="row" style="margin-top:14px">
              <button class="btn primary" data-go="exam">Take a mock exam (40 questions · 60 min)</button>
              <button class="btn" data-go="new">Other modes</button>
            </div>
          </div>
        </div>
      </div>

      <div class="kpis section">
        ${kpi('Mock exams', ex.length, `${all.length} session${all.length === 1 ? '' : 's'} in total`)}
        ${kpi('Average (last 5)', avg5 == null ? '—' : Math.round(avg5), avg5 == null ? '200–800 scale' : trend || '200–800 scale')}
        ${kpi('Best score', best == null ? '—' : best, 'passing: 500')}
        ${kpi('Pass rate', pctTxt(passRate), ex.length ? `${ex.filter(a => a.passed).length} of ${ex.length} mock exams` : 'on mock exams')}
        ${kpi('Overall accuracy', pctTxt(totalAns ? totalOk / totalAns : null), `${totalOk}/${totalAns} answers`)}
        ${kpi('Bank coverage', pctTxt(bank.coverage), `${bank.seen}/${bank.total} questions seen`)}
        ${kpi('Mastered questions', bank.mastered, 'correct the last 2 times')}
        ${kpi('Avg. time/question', totalAns ? fmtDur(totalTime / totalAns) : '—', 'on the exam: 90s per question')}
        ${kpi('Study streak', streakDays() + (streakDays() === 1 ? ' day' : ' days'), 'consecutive days with tests')}
      </div>

      <div class="grid cols-2 section">
        <div class="card">
          <h2>Mock exam scores</h2>
          ${points.length ? lineChart(points) + '<p class="small muted" style="margin:8px 0 0">Filled dot: passed · hollow dot: failed. Click a dot to open that mock exam.</p>' : '<div class="empty">Take your first mock exam to see your score trend.</div>'}
        </div>
        <div class="card">
          <h2>Accuracy by topic</h2>
          ${barRows(topicRows, READY.topicPct)}
          <p class="small muted" style="margin:10px 0 0">Average of your latest answers to each question. The vertical mark is the ${pctTxt(READY.topicPct)} target.</p>
        </div>
      </div>

      <div class="grid cols-2 section">
        <div class="card">
          <div id="activityCard">${activityCard()}</div>
        </div>
        <div class="card">
          <h2>Weak spots</h2>
          ${weak.length ? `<table><tbody>${weak.map(r => `<tr><td><b>${r.o.id}</b> ${esc(r.o.title)}<div class="small muted">weight ${r.o.w} · ${r.g.ok}/${r.g.ans} answers correct</div></td><td class="num">${pctTxt(r.g.acc)}</td><td class="num"><div class="row" style="justify-content:flex-end;flex-wrap:nowrap"><button class="btn sm" data-study="${r.o.id}">Study</button><button class="btn sm" data-train="${r.o.id}">Practice</button></div></td></tr>`).join('')}</tbody></table>` : '<div class="empty">Answer at least 3 questions from an objective to identify weak spots.</div>'}
          <h3 style="margin-top:18px">By question type</h3>
          ${barRows(types.map(x => ({ name: TYPE_LABEL[x.t], val: x.g.acc, tip: `${TYPE_LABEL[x.t]}: ${x.g.ok}/${x.g.ans} answers correct` })))}
        </div>
      </div>

      <div class="card section">
        <div class="row"><h2 style="margin:0">Performance by objective</h2><span class="spacer"></span><span class="small muted">The weight indicates how many questions from the objective appear on the exam.</span></div>
        <div class="table-wrap" style="margin-top:10px"><table>
          <thead><tr><th>Objective</th><th class="num">Weight</th><th class="num">Bank</th><th>Coverage</th><th>Recent accuracy</th><th class="num">Mastered</th><th></th></tr></thead>
          <tbody>${objRows.map(({ o, g }) => `<tr>
            <td><b>${o.id}</b> ${esc(o.title)}</td>
            <td class="num">${o.w}</td>
            <td class="num">${g.total}</td>
            <td><span class="mini"><i style="width:${g.coverage * 100}%"></i></span><span class="small">${g.seen}/${g.total}</span></td>
            <td><span class="mini"><i style="width:${(g.acc || 0) * 100}%"></i></span><span class="small">${pctTxt(g.acc)}</span></td>
            <td class="num">${g.mastered}</td>
            <td class="num"><div class="row" style="justify-content:flex-end;flex-wrap:nowrap"><button class="btn sm" data-study="${o.id}">Study</button><button class="btn sm" data-train="${o.id}">Practice</button></div></td></tr>`).join('')}</tbody>
        </table></div>
      </div>`;

    bindResume(app);
    bindLineChart(app, points);
    bindColumnChart(app, activity.buckets);
    bindBarTips(app);
    app.addEventListener('click', dashClicks);
  }

  // activity chart: 4 months by default, filterable from 1 month to 1 year
  const ACT_RANGES = [1, 3, 4, 6, 12];
  const ACT_KEY = STORE_KEY + ':activityMonths';
  let actMonths = 4;
  try { const v = +localStorage.getItem(ACT_KEY); if (ACT_RANGES.includes(v)) actMonths = v; } catch (e) { /* storage unavailable */ }
  let activity = { buckets: [] };
  function activityData(months) {
    // daily columns for 1 month, weekly (Monday to Sunday) for longer ranges
    const unit = months <= 1 ? 'day' : 'week';
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const start = new Date(today); start.setMonth(start.getMonth() - months); start.setDate(start.getDate() + 1);
    if (unit === 'week') start.setDate(start.getDate() - (start.getDay() + 6) % 7);
    const step = unit === 'day' ? 1 : 7;
    const buckets = [], bmap = {};
    for (const d = new Date(start); d <= today; d.setDate(d.getDate() + step)) {
      const end = new Date(d); end.setDate(end.getDate() + step - 1);
      const b = { key: dayKey(d), label: d.toLocaleDateString(LOCALE, { day: '2-digit', month: '2-digit' }), n: 0, ok: 0,
        full: unit === 'day' ? d.toLocaleDateString(LOCALE, { weekday: 'long', day: '2-digit', month: 'long' })
          : `Week of ${d.toLocaleDateString(LOCALE, { day: '2-digit', month: 'short' })} – ${end.toLocaleDateString(LOCALE, { day: '2-digit', month: 'short', year: 'numeric' })}` };
      buckets.push(b);
      for (let i = 0; i < step; i++) { const x = new Date(d); x.setDate(x.getDate() + i); bmap[dayKey(x)] = b; }
    }
    const active = new Set();
    S.attempts.forEach(a => { const k = dayKey(a.date), b = bmap[k]; if (b) { b.n += a.n; b.ok += a.ok; active.add(k); } });
    return { unit, buckets, total: buckets.reduce((s, b) => s + b.n, 0), activeDays: active.size };
  }
  function activityCard() {
    activity = activityData(actMonths);
    const label = m => m === 12 ? '1 year' : m + (m === 1 ? ' month' : ' months');
    const a = activity;
    return `<div class="row" style="margin-bottom:10px"><h2 style="margin:0">Activity in the last ${label(actMonths)}</h2><span class="spacer"></span>
        <div class="seg" role="group" aria-label="Activity period">${ACT_RANGES.map(m => `<button data-months="${m}" class="${m === actMonths ? 'active' : ''}" aria-pressed="${m === actMonths}">${m === 12 ? '1y' : m + 'm'}</button>`).join('')}</div></div>
      ${S.attempts.length ? columnChart(a.buckets, a.unit) + `<p class="small muted" style="margin:8px 0 0">${a.total} questions answered · ${a.activeDays} active day${a.activeDays === 1 ? '' : 's'} · one column per ${a.unit}.</p>` : '<div class="empty">No activity recorded yet.</div>'}`;
  }
  function dashClicks(e) {
    const r = e.target.closest('[data-months]');
    if (r) {
      actMonths = +r.dataset.months;
      try { localStorage.setItem(ACT_KEY, actMonths); } catch (err) { /* storage unavailable */ }
      hideTip();
      const card = $('#activityCard', app);
      card.innerHTML = activityCard();
      bindColumnChart(card, activity.buckets);
      return;
    }
    const t = e.target.closest('[data-train],[data-go],[data-study]');
    if (!t) return;
    if (t.dataset.study) go('study', t.dataset.study);
    else if (t.dataset.train) startObjPractice(t.dataset.train);
    else if (t.dataset.go === 'exam') confirmStartExam();
    else go(t.dataset.go);
  }
  function confirmStartExam() {
    if (S.current && !confirm('A test is in progress. Discard it and start a new mock exam?')) { go('quiz'); return; }
    modal(`<h2>Mock exam</h2>
      <p>${EXAM.count} questions distributed by the official objective weights, with a ${EXAM.minutes}-minute limit, just like exam 010.</p>
      <ul class="small" style="color:var(--text-2)">
        <li>No feedback during the exam; you can flag questions for review.</li>
        <li>Multiple choice questions only count if every correct answer is selected.</li>
        <li>For fill-in-the-blank questions, type the exact command or path.</li>
        <li>When time runs out, the exam is submitted automatically. Passing: 500 out of 800 (≈ ${pctTxt(EXAM.passPct)}).</li>
      </ul>
      <div class="row" style="margin-top:16px"><span class="spacer"></span><button class="btn" data-close>Cancel</button><button class="btn primary" id="goExam">Start now</button></div>`,
      root => $('#goExam', root).addEventListener('click', () => { closeModal(); startExam(); }));
  }

  // ------------------------------------------------------------------
  // VIEW: Study notes
  // ------------------------------------------------------------------
  function viewStudy(id) {
    if (id && STUDY[id] && OBJMAP[id]) studyObjective(id); else studyIndex();
  }
  function studyIndex() {
    const notes = OBJ.filter(o => STUDY[o.id]);
    const done = notes.filter(o => S.studied[o.id]).length;
    app.innerHTML = `
      <h1>Study notes</h1>
      <p class="sub">Study notes organized by exam objective. Read them before or after practicing. For the full official material, see the free LPI Learning Materials.</p>
      ${resumeBanner()}
      <div class="kpis">
        <div class="card kpi"><div class="label">Objectives studied</div><div class="value">${done}/${notes.length}</div><div class="hint">marked as studied</div></div>
        <div class="card kpi"><div class="label">Official material</div><div class="value" style="font-size:18px;margin-top:8px">Free</div><div class="hint"><a href="${OFFICIAL_URL}" target="_blank" rel="noopener">LPI Learning Materials</a></div></div>
      </div>
      <div class="study-index section">
        ${Object.keys(TOPICS).map(t => `<div class="card topic">
          <h3><span class="badge accent">${t}</span> ${esc(TOPICS[t])}</h3>
          ${OBJ.filter(o => o.topic === t && STUDY[o.id]).map(o => {
            const g = groupStats(qsOfObj(o.id)), st = STUDY[o.id];
            return `<a class="study-obj" href="#/study/${o.id}">
              <span class="t"><b>${o.id}</b> ${esc(o.title)}<small>weight ${o.w} · accuracy ${pctTxt(g.acc)}</small></span>
              ${S.studied[o.id] ? '<span class="badge good">✓ studied</span>' : '<span class="badge">to study</span>'}</a>`;
          }).join('')}
        </div>`).join('')}
      </div>`;
    bindResume(app);
  }
  function studyObjective(id) {
    const o = OBJMAP[id], st = STUDY[id];
    const list = OBJ.filter(x => STUDY[x.id]);
    const i = list.findIndex(x => x.id === id);
    const prev = list[i - 1], next = list[i + 1];
    const g = groupStats(qsOfObj(id));
    const studiedBtn = () => S.studied[id] ? '✓ Studied' : 'Mark as studied';
    const navLink = (x, label) => x ? `<a class="btn sm" href="#/study/${x.id}" title="${esc(x.title)}">${label}</a>` : '';
    app.innerHTML = `
      <div class="row small" style="margin-bottom:8px"><a href="#/study">← All objectives</a><span class="muted">· Topic ${o.topic} · ${esc(TOPICS[o.topic])}</span></div>
      <h1>${o.id} ${esc(o.title)}</h1>
      <p class="sub">${esc(st.intro)}</p>
      ${resumeBanner()}
      <div class="row" style="margin-bottom:18px">
        <span class="badge">weight ${o.w}</span>
        <span class="badge">${g.total} questions in the bank</span>
        <span class="badge ${g.acc == null ? '' : g.acc >= READY.topicPct ? 'good' : 'warn'}">accuracy ${pctTxt(g.acc)}</span>
        <span class="spacer"></span>
        <button class="btn sm" id="sDone">${studiedBtn()}</button>
        <button class="btn sm primary" data-train="${id}">Practice 10 questions</button>
      </div>
      <div class="study-layout">
        <nav class="card study-toc" aria-label="Sections">
          <h3>Sections</h3>
          <ol>${st.sections.map((s, k) => `<li><a href="#/study/${id}" data-sec="s${k}">${esc(s.h)}</a></li>`).join('')}
            <li><a href="#/study/${id}" data-sec="remember"><b>Remember for the exam</b></a></li></ol>
          <div class="row" style="margin-top:12px">${navLink(prev, '← ' + (prev ? prev.id : ''))}<span class="spacer"></span>${navLink(next, (next ? next.id : '') + ' →')}</div>
        </nav>
        <div class="study-doc">
          <div class="card">
            ${st.sections.map((s, k) => `<section id="s${k}">
              <h2>${esc(s.h)}</h2>
              ${s.body}</section>`).join('')}
          </div>
          <div class="remember section" id="remember">
            <h2>Remember for the exam</h2>
            <ul>${st.remember.map(r => `<li>${r}</li>`).join('')}</ul>
          </div>
          <div class="row section">
            ${navLink(prev, '← ' + (prev ? prev.id + ' ' + esc(prev.title) : ''))}
            <span class="spacer"></span>
            <button class="btn primary" data-train="${id}">Practice ${id} now</button>
            ${navLink(next, (next ? next.id + ' ' + esc(next.title) : '') + ' →')}
          </div>
        </div>
      </div>`;
    bindResume(app);
    app.addEventListener('click', e => {
      const sec = e.target.closest('[data-sec]');
      if (sec) { e.preventDefault(); const el = document.getElementById(sec.dataset.sec); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      const t = e.target.closest('[data-train]');
      if (t) startObjPractice(t.dataset.train);
    });
    $('#sDone').onclick = () => {
      if (S.studied[id]) delete S.studied[id]; else S.studied[id] = Date.now();
      save();
      $('#sDone').textContent = studiedBtn();
    };
  }

  // ------------------------------------------------------------------
  // VIEW: New test
  // ------------------------------------------------------------------
  function viewNew() {
    const wrong = Q.filter(q => qStatus(q.id) === 'wrong');
    const unseen = Q.filter(q => qStatus(q.id) === 'unseen');
    app.innerHTML = `
      <h1>New test</h1>
      <p class="sub">Choose a mode. The mock exam reproduces the exam format; the others are for practice.</p>
      ${resumeBanner()}
      <div class="modes section">
        <button class="mode" data-mode="exam"><b>Mock exam</b><p>40 questions distributed by objective weight, 60 minutes, results only at the end.</p><span class="meta">Counts toward readiness and score trend</span></button>
        <button class="mode" data-mode="quick"><b>Quick · 10 questions</b><p>10 random questions from all topics, with immediate feedback and explanations.</p><span class="meta">≈ 10 minutes</span></button>
        <button class="mode" data-mode="errors" ${wrong.length ? '' : 'disabled'}><b>Review mistakes</b><p>Questions whose latest answer was wrong, with feedback.</p><span class="meta">${wrong.length} questions pending</span></button>
        <button class="mode" data-mode="unseen" ${unseen.length ? '' : 'disabled'}><b>Unseen questions</b><p>Only questions you have not answered yet, to increase coverage.</p><span class="meta">${unseen.length} not seen yet</span></button>
      </div>

      <div class="card section">
        <h2>Custom practice</h2>
        <div class="row" style="margin-bottom:12px">
          <button class="btn sm" data-sel="all">Select all</button>
          <button class="btn sm" data-sel="none">Clear all</button>
          <span class="small muted" id="selInfo"></span>
        </div>
        <div class="objpick">
          ${Object.keys(TOPICS).map(t => `<div class="objgroup">
            <h3><input type="checkbox" data-topic="${t}" checked> ${t} · ${esc(TOPICS[t])}</h3>
            ${OBJ.filter(o => o.topic === t).map(o => {
              const g = groupStats(qsOfObj(o.id));
              return `<label><input type="checkbox" name="obj" value="${o.id}" checked><span><b>${o.id}</b> ${esc(o.title)} <span class="muted small">· weight ${o.w} · ${g.total} q · accuracy ${pctTxt(g.acc)}</span></span></label>`;
            }).join('')}
          </div>`).join('')}
        </div>
        <div class="row section" style="gap:16px; align-items:flex-end">
          <label class="field"><span>Number of questions</span>
            <select id="pCount"><option>10</option><option selected>20</option><option>30</option><option>40</option><option>60</option><option value="0">All in filter</option></select></label>
          <label class="field"><span>Time</span>
            <select id="pTime"><option value="0">No limit</option><option value="90">90s per question (exam pace)</option><option value="60">60s per question</option></select></label>
          <label class="field"><span>Grading</span>
            <select id="pFb"><option value="1">Feedback after each question</option><option value="0">Only at the end</option></select></label>
          <label class="field"><span>Selection</span>
            <select id="pPri"><option value="1">Prioritize wrong and unseen</option><option value="0">Fully random</option></select></label>
          <span class="spacer"></span>
          <button class="btn primary" id="pStart">Start practice</button>
        </div>
      </div>`;

    bindResume(app);
    const updInfo = () => {
      const sel = $$('input[name=obj]:checked').map(i => i.value);
      const n = Q.filter(q => sel.includes(q.o)).length;
      $('#selInfo').textContent = `${sel.length} objectives · ${n} questions available`;
      Object.keys(TOPICS).forEach(t => {
        const boxes = $$(`input[name=obj]`).filter(i => i.value.startsWith(t));
        const tb = $(`input[data-topic="${t}"]`);
        tb.checked = boxes.every(b => b.checked);
        tb.indeterminate = !tb.checked && boxes.some(b => b.checked);
      });
    };
    updInfo();
    app.addEventListener('change', e => {
      if (e.target.dataset.topic) $$('input[name=obj]').filter(i => i.value.startsWith(e.target.dataset.topic)).forEach(i => { i.checked = e.target.checked; });
      updInfo();
    });
    $$('[data-sel]').forEach(b => b.addEventListener('click', () => { $$('input[name=obj]').forEach(i => { i.checked = b.dataset.sel === 'all'; }); updInfo(); }));
    $$('.mode').forEach(b => b.addEventListener('click', () => {
      const m = b.dataset.mode;
      if (m === 'exam') return confirmStartExam();
      if (S.current && !confirm('A test is in progress. Discard it and start another one?')) return;
      if (m === 'quick') startSession({ mode: 'quick', title: 'Quick · 10 questions', qs: pick(Q, 10, true), feedback: true });
      if (m === 'errors') startSession({ mode: 'errors', title: 'Mistake review', qs: shuffle(wrong).slice(0, 40), feedback: true });
      if (m === 'unseen') startSession({ mode: 'unseen', title: 'Unseen questions', qs: shuffle(unseen).slice(0, 20), feedback: true });
    }));
    $('#pStart').addEventListener('click', () => {
      const sel = $$('input[name=obj]:checked').map(i => i.value);
      if (!sel.length) return toast('Select at least one objective.');
      if (S.current && !confirm('A test is in progress. Discard it and start another one?')) return;
      const pool = Q.filter(q => sel.includes(q.o));
      const n = +$('#pCount').value || pool.length;
      const per = +$('#pTime').value;
      const qs = pick(pool, n, $('#pPri').value === '1');
      startSession({ mode: 'practice', title: sel.length === OBJ.length ? 'General practice' : `Practice · ${sel.length > 3 ? sel.length + ' objectives' : sel.join(', ')}`, qs, timeLimit: per * qs.length, feedback: $('#pFb').value === '1' });
    });
  }

  // ------------------------------------------------------------------
  // VIEW: Quiz
  // ------------------------------------------------------------------
  let ticker = null, lastTick = 0, saveCount = 0;
  function startTicker() {
    lastTick = Date.now();
    if (ticker) return;
    ticker = setInterval(() => {
      const c = S.current;
      const now = Date.now();
      const dt = Math.min(90, (now - lastTick) / 1000);
      lastTick = now;
      if (!c || route.view !== 'quiz') return;
      c.elapsed += dt;
      const it = c.items[c.idx];
      if (it && !(c.feedback && it.checked)) it.time += dt;
      const t = $('#timer');
      if (t) {
        if (c.timeLimit) {
          const left = c.timeLimit - c.elapsed;
          t.textContent = fmtTime(left);
          t.classList.toggle('low', left <= 300);
          if (left <= 0) { finish(true); return; }
        } else t.textContent = fmtTime(c.elapsed);
      }
      if (++saveCount % 5 === 0) save();
    }, 1000);
  }

  function viewQuiz() {
    const c = S.current;
    if (!c) { go('new'); return; }
    c.items = c.items.filter(it => QMAP[it.qid]);
    if (!c.items.length) { S.current = null; save(); go('new'); return; }
    c.idx = Math.min(c.idx, c.items.length - 1);
    startTicker();
    drawQuiz();
  }

  function drawQuiz() {
    const c = S.current;
    const it = c.items[c.idx];
    const q = QMAP[it.qid];
    const answered = c.items.filter(x => isAnswered(QMAP[x.qid], x.resp)).length;
    const locked = c.feedback && it.checked;
    const showRes = locked;
    const ok = showRes && isCorrect(q, it.resp);

    let body = '';
    if (q.t === 'f') {
      body = `<div class="fill"><input type="text" id="fillIn" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="type here…" value="${esc(it.resp || '')}" ${locked ? 'disabled' : ''}></div>`;
    } else {
      body = `<div class="opts">${it.perm.map((orig, p) => {
        const sel = q.t === 'm' ? it.resp.includes(orig) : it.resp === orig;
        const isRight = q.t === 'm' ? q.c.includes(orig) : q.c === orig;
        let cls = sel ? 'checked' : '';
        if (showRes) cls = isRight ? 'right' : (sel ? 'wrong' : '');
        return `<label class="opt ${cls} ${locked ? 'locked' : ''}" data-orig="${orig}">
          <input type="${q.t === 'm' ? 'checkbox' : 'radio'}" name="opt" ${sel ? 'checked' : ''} ${locked ? 'disabled' : ''}>
          <span class="key">${p + 1}</span><span class="txt">${esc(q.a[orig])}</span></label>`;
      }).join('')}</div>`;
    }

    const fb = showRes ? `<div class="feedback ${ok ? 'ok' : 'ko'}"><b>${ok ? '✓ Correct' : '✕ Incorrect'}</b>
      ${!ok ? `<div class="small" style="margin-bottom:6px">Correct answer: ${correctText(q)}</div>` : ''}
      <div class="small">${esc(q.e)}</div>
      ${STUDY[q.o] ? `<div class="small" style="margin-top:6px"><a href="#/study/${q.o}">Study notes for ${q.o}</a> (your progress is saved)</div>` : ''}</div>` : '';

    const last = c.idx === c.items.length - 1;
    const needsConfirm = c.feedback && !it.checked;

    app.innerHTML = `
      <div class="quiz-head">
        <button class="btn sm ghost" id="qExit" title="Exit (progress is saved)">← Exit</button>
        <b>${esc(c.title)}</b>
        <div class="progress" title="${answered} of ${c.items.length} answered"><div style="width:${(answered / c.items.length) * 100}%"></div></div>
        <span class="small muted">${answered}/${c.items.length}</span>
        <span class="timer" id="timer" title="${c.timeLimit ? 'Time remaining' : 'Time elapsed'}">${fmtTime(c.timeLimit ? c.timeLimit - c.elapsed : c.elapsed)}</span>
      </div>
      <div class="card qcard">
        <div class="qmeta">
          <span class="badge">Question ${c.idx + 1} of ${c.items.length}</span>
          ${c.showObj ? `<span class="badge accent">${q.o} · ${esc(OBJMAP[q.o].title)}</span>` : ''}
          ${it.flag ? '<span class="badge warn">● Flagged for review</span>' : ''}
        </div>
        <p class="qtext">${esc(q.q)}</p>
        ${q.code ? `<pre class="qcode">${esc(q.code)}</pre>` : ''}
        <div class="instr">${instruction(q)}</div>
        ${body}
        ${fb}
        <div class="qnav">
          <button class="btn" id="qPrev" ${c.idx === 0 ? 'disabled' : ''}>← Previous</button>
          <button class="btn" id="qFlag">${it.flag ? 'Unflag' : 'Flag for review'}</button>
          <span class="spacer"></span>
          ${needsConfirm ? `<button class="btn primary" id="qCheck">Check answer</button>` : ''}
          ${!last ? `<button class="btn ${needsConfirm ? '' : 'primary'}" id="qNext">Next →</button>` : ''}
          <button class="btn ${last && !needsConfirm ? 'primary' : ''}" id="qFinish">Review and finish</button>
        </div>
        <p class="small muted" style="margin:14px 0 0">Shortcuts: keys 1–${it.perm ? it.perm.length : 0} select answers · Enter ${c.feedback ? 'checks/advances' : 'advances'} · ← → navigate · M flags for review</p>
      </div>
      <div class="card section">
        <h3>Question map</h3>
        <div class="qgrid">${c.items.map((x, i) => {
          const qq = QMAP[x.qid];
          let cls = isAnswered(qq, x.resp) ? 'ans' : '';
          if (c.feedback && x.checked) cls = isCorrect(qq, x.resp) ? 'r' : 'w';
          return `<button data-jump="${i}" class="${cls} ${x.flag ? 'flag' : ''} ${i === c.idx ? 'cur' : ''}">${i + 1}</button>`;
        }).join('')}</div>
        <div class="legend-inline"><span><i style="background:var(--accent-soft);border-color:var(--accent)"></i>answered</span><span><i></i>blank</span><span><i style="background:var(--warn);border-color:var(--warn);border-radius:50%"></i>flagged</span>${c.feedback ? '<span><i style="background:var(--good-soft);border-color:var(--good)"></i>correct</span><span><i style="background:var(--bad-soft);border-color:var(--bad)"></i>wrong</span>' : ''}</div>
      </div>`;

    // events
    $('#qExit').onclick = () => { save(); go('dashboard'); };
    $('#qPrev').onclick = () => move(-1);
    if ($('#qNext')) $('#qNext').onclick = () => move(1);
    $('#qFlag').onclick = () => { it.flag = !it.flag; save(); drawQuiz(); };
    if ($('#qCheck')) $('#qCheck').onclick = check;
    $('#qFinish').onclick = askFinish;
    $$('[data-jump]').forEach(b => b.onclick = () => { c.idx = +b.dataset.jump; save(); drawQuiz(); });
    if (!locked) {
      $$('.opt').forEach(el => el.addEventListener('click', e => { e.preventDefault(); choose(+el.dataset.orig); }));
      const fi = $('#fillIn');
      if (fi) {
        fi.addEventListener('input', () => { it.resp = fi.value; });
        fi.addEventListener('change', save);
        setTimeout(() => fi.focus(), 0);
      }
    }
  }
  function choose(orig) {
    const c = S.current, it = c.items[c.idx], q = QMAP[it.qid];
    if (c.feedback && it.checked) return;
    if (q.t === 'm') {
      const i = it.resp.indexOf(orig);
      if (i >= 0) it.resp.splice(i, 1); else it.resp.push(orig);
    } else it.resp = orig;
    save(); drawQuiz();
  }
  function check() {
    const c = S.current, it = c.items[c.idx], q = QMAP[it.qid];
    if (!isAnswered(q, it.resp)) { toast('Answer before checking (or move on to skip).'); return; }
    it.checked = true; save(); drawQuiz();
  }
  function move(d) {
    const c = S.current;
    c.idx = Math.max(0, Math.min(c.items.length - 1, c.idx + d));
    save(); drawQuiz();
  }
  function askFinish() {
    const c = S.current;
    const blankN = c.items.filter(x => !isAnswered(QMAP[x.qid], x.resp)).length;
    const flagN = c.items.filter(x => x.flag).length;
    modal(`<h2>Finish ${c.mode === 'exam' ? 'mock exam' : 'test'}?</h2>
      <p>${c.items.length - blankN} of ${c.items.length} questions answered.</p>
      ${blankN ? `<p class="badge bad">${blankN} blank (counted as wrong)</p>` : ''}
      ${flagN ? `<p class="badge warn">${flagN} flagged for review</p>` : ''}
      ${c.timeLimit ? `<p class="small muted">Time remaining: ${fmtTime(c.timeLimit - c.elapsed)}</p>` : ''}
      <div class="row" style="margin-top:16px">
        ${blankN ? '<button class="btn" id="mBlank">Go to first blank</button>' : ''}
        ${flagN ? '<button class="btn" id="mFlag">Go to first flagged</button>' : ''}
        <span class="spacer"></span>
        <button class="btn" data-close>Keep answering</button>
        <button class="btn primary" id="mFinish">Finish and grade</button>
      </div>`, root => {
      $('#mFinish', root).onclick = () => { closeModal(); finish(false); };
      if ($('#mBlank', root)) $('#mBlank', root).onclick = () => { c.idx = c.items.findIndex(x => !isAnswered(QMAP[x.qid], x.resp)); closeModal(); drawQuiz(); };
      if ($('#mFlag', root)) $('#mFlag', root).onclick = () => { c.idx = c.items.findIndex(x => x.flag); closeModal(); drawQuiz(); };
    });
  }
  function finish(timeout) {
    const c = S.current;
    if (!c) return;
    const items = c.items.map(x => {
      const q = QMAP[x.qid];
      return { qid: x.qid, perm: x.perm, resp: x.resp, ok: isCorrect(q, x.resp), ans: isAnswered(q, x.resp), time: Math.round(x.time), flag: x.flag };
    });
    items.forEach(x => { if (c.mode === 'exam' || x.ans) recordStat(statKey(x.qid), x.ok); });
    const ok = items.filter(x => x.ok).length;
    const pct = items.length ? ok / items.length : 0;
    const a = {
      id: c.id, mode: c.mode, title: c.title, start: c.start, date: Date.now(),
      dur: Math.round(c.elapsed), limit: c.timeLimit, timeout: !!timeout,
      n: items.length, ok, pct, scaled: scaled(pct), passed: scaled(pct) >= EXAM.passScaled, items
    };
    S.attempts.push(a);
    S.current = null;
    save();
    closeModal();
    if (timeout) toast('Time is up: the test was submitted automatically.');
    go('result', a.id);
  }

  document.addEventListener('keydown', e => {
    if (route.view !== 'quiz' || !S.current || !$('#modal').hidden) return;
    const c = S.current, it = c.items[c.idx], q = QMAP[it.qid];
    const inInput = e.target.tagName === 'INPUT';
    if (e.key === 'Enter') {
      e.preventDefault();
      if (inInput) { it.resp = e.target.value; save(); }
      if (c.feedback && !it.checked && isAnswered(q, it.resp)) return check();
      if (c.idx < c.items.length - 1) move(1); else askFinish();
      return;
    }
    if (inInput || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^[1-9]$/.test(e.key) && q.t !== 'f') {
      const p = +e.key - 1;
      if (p < it.perm.length) choose(it.perm[p]);
    } else if (e.key === 'ArrowRight') move(1);
    else if (e.key === 'ArrowLeft') move(-1);
    else if (e.key === 'm' || e.key === 'M') { it.flag = !it.flag; save(); drawQuiz(); }
  });

  // ------------------------------------------------------------------
  // VIEW: Result
  // ------------------------------------------------------------------
  function viewResult(id) {
    const a = S.attempts.find(x => x.id === id);
    if (!a) { app.innerHTML = '<div class="empty">Attempt not found.</div>'; return; }
    const isExam = a.mode === 'exam';
    const items = a.items.filter(x => QMAP[x.qid]);
    const byObj = {}, byTopic = {};
    items.forEach(x => {
      const o = QMAP[x.qid].o, t = o.slice(0, 3);
      (byObj[o] = byObj[o] || { n: 0, ok: 0 }); byObj[o].n++; byObj[o].ok += x.ok ? 1 : 0;
      (byTopic[t] = byTopic[t] || { n: 0, ok: 0 }); byTopic[t].n++; byTopic[t].ok += x.ok ? 1 : 0;
    });
    // retired questions still count in this attempt's score, but are not retried
    const wrongIds = items.filter(x => !x.ok && !QMAP[x.qid].x).map(x => x.qid);
    const avgT = items.length ? items.reduce((s, x) => s + (x.time || 0), 0) / items.length : 0;
    const exList = exams();
    const exNum = isExam ? exList.findIndex(x => x.id === a.id) + 1 : 0;

    app.innerHTML = `
      <div class="row"><h1>${esc(a.title)}${isExam ? ` #${exNum}` : ''}</h1><span class="spacer"></span><span class="muted small">${fmtDate(a.date)}</span></div>
      <p class="sub">${MODE_LABEL[a.mode] || a.mode} · ${a.n} questions · duration ${fmtDur(a.dur)}${a.limit ? ` of ${fmtDur(a.limit)}` : ''}${a.timeout ? ' · ended by timeout' : ''}</p>
      <div class="card">
        <div class="result-hero">
          <div>
            <div class="bigscore">${a.scaled}<small> / 800</small></div>
            <div class="row" style="margin-top:10px">
              <span class="badge ${a.passed ? 'good' : 'bad'}">${a.passed ? '✓ Passed' : '✕ Failed'}${isExam ? '' : ' (estimate)'}</span>
              <span class="badge">${a.ok}/${a.n} correct · ${pctTxt(a.pct, 1)}</span>
            </div>
          </div>
          <div>
            <div class="scale"><div class="fill" style="width:${((a.scaled - 200) / 600) * 100}%;background:${a.passed ? 'var(--good)' : 'var(--bad)'}"></div><div class="pass" style="left:50%"></div></div>
            <div class="scale-labels"><span>200</span><span>500 · pass</span><span>800</span></div>
            <p class="small muted" style="margin:12px 0 0">Estimated score on the LPI scale (200–800, passing at 500 ≈ ${pctTxt(EXAM.passPct)} correct; the official conversion is not published).
            Average time per question: <b>${fmtDur(avgT)}</b> (on the real exam: 90s).</p>
          </div>
        </div>
        <div class="row" style="margin-top:16px">
          ${wrongIds.length ? `<button class="btn primary" id="rRetry">Retry the ${wrongIds.length} wrong answers</button>` : ''}
          <button class="btn" id="rExam">New mock exam</button>
          <button class="btn" id="rDash">Go to dashboard</button>
        </div>
      </div>
      <div class="grid cols-2 section">
        <div class="card"><h2>By topic</h2>
          ${barRows(Object.keys(TOPICS).filter(t => byTopic[t]).map(t => ({ name: `${t} · ${TOPICS[t]}`, nameHtml: `<b>${t}</b> ${esc(TOPICS[t])}`, val: byTopic[t].ok / byTopic[t].n, tip: `${byTopic[t].ok}/${byTopic[t].n} correct` })), EXAM.passPct)}
          <p class="small muted" style="margin:10px 0 0">The vertical mark indicates ${pctTxt(EXAM.passPct)} (estimated passing line).</p>
        </div>
        <div class="card"><h2>By objective</h2>
          <div class="table-wrap"><table><thead><tr><th>Objective</th><th class="num">Correct</th><th class="num">%</th></tr></thead><tbody>
          ${OBJ.filter(o => byObj[o.id]).map(o => `<tr><td><b>${o.id}</b> ${esc(o.title)}</td><td class="num">${byObj[o.id].ok}/${byObj[o.id].n}</td><td class="num">${pctTxt(byObj[o.id].ok / byObj[o.id].n)}</td></tr>`).join('')}
          </tbody></table></div>
        </div>
      </div>
      <div class="card section">
        <div class="row"><h2 style="margin:0">Answer review</h2><span class="spacer"></span>
          <button class="btn sm" data-f="all">All (${items.length})</button>
          <button class="btn sm" data-f="wrong">Wrong (${items.filter(x => !x.ok).length})</button>
          <button class="btn sm" data-f="flag">Flagged (${items.filter(x => x.flag).length})</button>
        </div>
        <div id="revList" style="margin-top:14px"></div>
      </div>`;

    const drawList = f => {
      const list = items.map((x, i) => ({ x, i })).filter(({ x }) => f === 'all' || (f === 'wrong' && !x.ok) || (f === 'flag' && x.flag));
      $('#revList').innerHTML = list.length ? list.map(({ x, i }) => {
        const q = QMAP[x.qid];
        return `<div class="review-item">
          <div class="qmeta"><span class="badge ${x.ok ? 'good' : 'bad'}">${x.ok ? '✓' : '✕'} Question ${i + 1}</span><span class="badge accent">${q.o} · ${esc(OBJMAP[q.o].title)}</span><span class="badge">${TYPE_LABEL[q.t]}</span>${x.flag ? '<span class="badge warn">flagged</span>' : ''}<span class="small muted">${fmtDur(x.time)}</span></div>
          <p class="qtext">${esc(q.q)}</p>${q.code ? `<pre class="qcode">${esc(q.code)}</pre>` : ''}
          <div class="ans"><b>Your answer:</b> ${respText(q, x.resp)}</div>
          ${x.ok ? '' : `<div class="ans"><b>Correct:</b> ${correctText(q)}</div>`}
          <div class="exp">${esc(q.e)}${STUDY[q.o] ? ` <a href="#/study/${q.o}">Study ${q.o}</a>` : ''}</div></div>`;
      }).join('') : '<div class="empty">Nothing in this filter.</div>';
      $$('[data-f]').forEach(b => b.classList.toggle('primary', b.dataset.f === f));
    };
    drawList(wrongIds.length ? 'wrong' : 'all');
    $$('[data-f]').forEach(b => b.onclick = () => drawList(b.dataset.f));
    bindBarTips(app);
    if ($('#rRetry')) $('#rRetry').onclick = () => {
      if (S.current && !confirm('A test is in progress. Discard it?')) return;
      startSession({ mode: 'retry', title: 'Retry mistakes', qs: shuffle(wrongIds.map(id => QMAP[id])), feedback: true });
    };
    $('#rExam').onclick = confirmStartExam;
    $('#rDash').onclick = () => go('dashboard');
  }

  // ------------------------------------------------------------------
  // VIEW: History
  // ------------------------------------------------------------------
  function viewHistory() {
    const list = S.attempts.slice().sort((a, b) => b.date - a.date);
    const exIdx = Object.fromEntries(exams().map((a, i) => [a.id, i + 1]));
    app.innerHTML = `
      <h1>Attempt history</h1>
      <p class="sub">All sessions are saved in this browser. Export a backup so you don't lose your progress.</p>
      ${resumeBanner()}
      <div class="card section">
        <div class="row" style="margin-bottom:12px">
          <select id="hFilter"><option value="">All modes</option>${Object.entries(MODE_LABEL).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
          <span class="spacer"></span>
          <button class="btn sm" id="hExport">Export backup (JSON)</button>
          <label class="btn sm">Import backup<input type="file" id="hImport" accept="application/json,.json" hidden></label>
          <button class="btn sm danger" id="hReset">Erase everything</button>
        </div>
        <div class="table-wrap" id="hTable"></div>
      </div>`;
    const draw = () => {
      const f = $('#hFilter').value;
      const rows = list.filter(a => !f || a.mode === f);
      $('#hTable').innerHTML = rows.length ? `<table><thead><tr><th>Date</th><th>Mode</th><th class="num">Questions</th><th class="num">Correct</th><th class="num">%</th><th class="num">Score</th><th class="num">Duration</th><th>Result</th><th></th></tr></thead><tbody>
        ${rows.map(a => `<tr data-id="${a.id}" style="cursor:pointer">
          <td>${fmtDate(a.date)}</td>
          <td>${esc(a.title)}${a.mode === 'exam' ? ` <span class="muted">#${exIdx[a.id]}</span>` : ''}</td>
          <td class="num">${a.n}</td><td class="num">${a.ok}</td><td class="num">${pctTxt(a.pct)}</td>
          <td class="num"><b>${a.scaled}</b></td><td class="num">${fmtDur(a.dur)}</td>
          <td>${a.mode === 'exam' ? `<span class="badge ${a.passed ? 'good' : 'bad'}">${a.passed ? 'Passed' : 'Failed'}</span>` : '<span class="muted small">practice</span>'}</td>
          <td class="num"><button class="btn sm ghost danger" data-del="${a.id}" title="Delete attempt">✕</button></td></tr>`).join('')}
        </tbody></table>` : '<div class="empty">No attempts yet.</div>';
    };
    draw();
    bindResume(app);
    $('#hFilter').onchange = draw;
    $('#hTable').addEventListener('click', e => {
      const d = e.target.closest('[data-del]');
      if (d) {
        e.stopPropagation();
        if (confirm('Delete this attempt from the history? (Per-question statistics already recorded are kept.)')) {
          S.attempts = S.attempts.filter(a => a.id !== d.dataset.del); save(); viewHistory();
        }
        return;
      }
      const tr = e.target.closest('tr[data-id]');
      if (tr) go('result', tr.dataset.id);
    });
    $('#hExport').onclick = () => {
      const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url; link.download = `le2-practice-backup-${dayKey(Date.now())}.json`;
      document.body.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    $('#hImport').onchange = e => {
      const f = e.target.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const d = JSON.parse(r.result);
          if (!d || !Array.isArray(d.attempts) || typeof d.qstats !== 'object') throw new Error('format');
          if (!confirm(`Import ${d.attempts.length} attempts? This REPLACES the current data in this browser.`)) return;
          S = migrate(Object.assign(blank(), d)); save(); toast('Backup imported.'); viewHistory();
        } catch (err) { toast('Invalid file.'); }
      };
      r.readAsText(f);
    };
    $('#hReset').onclick = () => {
      if (confirm('Erase ALL history and statistics? This cannot be undone.') && confirm('Are you sure? Consider exporting a backup first.')) {
        S = blank(); save(); toast('Data erased.'); viewHistory();
      }
    };
  }

  // ------------------------------------------------------------------
  // VIEW: Question bank
  // ------------------------------------------------------------------
  function viewBank() {
    app.innerHTML = `
      <h1>Question bank</h1>
      <p class="sub">${Q.filter(q => !q.tpl).length} fixed questions and ${Q.filter(q => q.tpl).length} dynamic ones (a new variant every time) covering the 19 objectives of version 2.0. Use it to study: the answer stays hidden until you reveal it.</p>
      <div class="card">
        <div class="row">
          <select id="bObj"><option value="">All objectives</option>${OBJ.map(o => `<option value="${o.id}">${o.id} · ${esc(o.title)}</option>`).join('')}</select>
          <select id="bStatus"><option value="">Any status</option><option value="unseen">Not seen</option><option value="wrong">Wrong last time</option><option value="right">Right last time</option><option value="mastered">Mastered</option></select>
          <select id="bType"><option value="">All types</option><option value="s">Single choice</option><option value="m">Multiple choice</option><option value="f">Fill in the blank</option><option value="g">Dynamic (new variant each time)</option></select>
          <input type="search" id="bSearch" placeholder="Search text (e.g. chmod, /etc/shadow)" style="flex:1;min-width:200px">
        </div>
        <div class="row" style="margin-top:10px"><span class="small muted" id="bInfo"></span><span class="spacer"></span><button class="btn sm" id="bPractice">Practice with this filter</button></div>
      </div>
      <div id="bList" class="section"></div>
      <div class="row section"><span class="spacer"></span><button class="btn" id="bMore" hidden>Show more</button><span class="spacer"></span></div>`;
    let limit = 40, filtered = [];
    const draw = () => {
      const o = $('#bObj').value, st = $('#bStatus').value, ty = $('#bType').value, s = $('#bSearch').value.trim().toLowerCase();
      filtered = Q.filter(q => (!o || q.o === o) && (!ty || (ty === 'g' ? q.tpl : q.t === ty)) && (!st || qStatus(q.id) === st) &&
        (!s || (q.q + ' ' + (q.code || '') + ' ' + (q.a || []).join(' ') + ' ' + q.e + ' ' + (q.t === 'f' ? q.c.join(' ') : '')).toLowerCase().includes(s)));
      $('#bInfo').textContent = `${filtered.length} questions found`;
      const stLabel = { unseen: ['', 'not seen'], wrong: ['bad', 'wrong last time'], right: ['accent', 'right last time'], mastered: ['good', 'mastered'] };
      $('#bList').innerHTML = filtered.length ? filtered.slice(0, limit).map(q => {
        const sx = S.qstats[q.id]; const [cls, lbl] = stLabel[qStatus(q.id)];
        return `<div class="review-item">
          <div class="qmeta"><span class="badge accent">${q.o}</span><span class="badge">${TYPE_LABEL[q.t]}</span>${q.tpl ? '<span class="badge warn" title="Each test generates a new variant of this question">dynamic · sample variant</span>' : ''}<span class="badge ${cls}">${lbl}</span>${sx ? `<span class="small muted">${sx.r}/${sx.n} correct</span>` : ''}</div>
          <p class="qtext">${esc(q.q)}</p>${q.code ? `<pre class="qcode">${esc(q.code)}</pre>` : ''}
          ${q.a ? `<ol class="small" style="margin:0 0 4px;padding-left:20px;color:var(--text-2)">${q.a.map(x => `<li style="white-space:pre-wrap">${esc(x)}</li>`).join('')}</ol>` : ''}
          <details><summary>Show answer and explanation</summary>
            <div class="ans" style="margin-top:8px"><b>Correct:</b> ${correctText(q)}</div>
            <div class="exp">${esc(q.e)}</div></details></div>`;
      }).join('') : '<div class="empty">No questions in this filter.</div>';
      $('#bMore').hidden = filtered.length <= limit;
    };
    draw();
    ['#bObj', '#bStatus', '#bType'].forEach(s => $(s).onchange = () => { limit = 40; draw(); });
    $('#bSearch').oninput = () => { limit = 40; draw(); };
    $('#bMore').onclick = () => { limit += 40; draw(); };
    $('#bPractice').onclick = () => {
      if (!filtered.length) return toast('No questions in the filter.');
      if (S.current && !confirm('A test is in progress. Discard it?')) return;
      startSession({ mode: 'practice', title: 'Filtered bank practice', qs: pick(filtered, Math.min(40, filtered.length), true), feedback: true });
    };
  }

  // ------------------------------------------------------------------
  // VIEW: Terminal (command-line handbook + drills typed in a console)
  // Data: terminal/tstudy*.js (handbook), terminal/tdrills.js (drills),
  // terminal/tshell.js (answer checking and generated drills).
  // ------------------------------------------------------------------
  const TSTUDY = window.TSTUDY || [];
  const TSMAP = Object.fromEntries(TSTUDY.map(m => [m.id, m]));
  const TDRILL = window.TDRILL || [];
  const TSH = window.TSH || null;
  const TGENS = TSH ? TSH.gens : {};
  const T_KIND = { cmd: 'Type the command', out: 'Type the exact output', fix: 'Fix the command', ans: 'Type the answer' };
  const T_LEVEL = ['', 'Basic', 'Intermediate', 'Hard'];
  const T_MODES = [
    ['mix', 'Mixed drill', '20 intermediate and hard drills from every module.'],
    ['hard', 'Hard drill', '20 drills of the hardest level only.'],
    ['cmd', 'Write the command', '20 drills where you type the exact command line.'],
    ['out', 'Predict the output', '20 drills where you type exactly what the terminal prints.'],
    ['gen', 'Generated drills', '15 fresh exercises built at random (chmod, cd, globs, cut, head/tail, links, exit codes).'],
    ['unseen', 'Unseen drills', 'Up to 20 drills you have never answered.'],
    ['retry', 'Retry mistakes', 'Up to 20 drills whose last attempt was wrong.']
  ];
  let TS = null; // current drill session, kept in memory

  const tDrillsOf = m => TDRILL.filter(d => d.m === m);
  const tGensOf = m => Object.keys(TGENS).filter(k => TGENS[k].m === m);
  const tStatId = d => d.gen ? 'G:' + d.gen : d.id;
  const tStat = id => S.term.stats[id];
  function tGroup(ids) {
    let n = 0, r = 0, seen = 0;
    ids.forEach(id => { const st = S.term.stats[id]; if (st) { seen++; n += st.n; r += st.r; } });
    return { seen, total: ids.length, acc: n ? r / n : null };
  }
  function tRecord(id, ok) {
    const st = S.term.stats[id] || (S.term.stats[id] = { n: 0, r: 0, last: 0, ok: null });
    st.n++; if (ok) st.r++;
    st.last = Date.now(); st.ok = ok ? 1 : 0;
    save();
  }
  function tMakeGen(key) {
    const g = TGENS[key];
    return Object.assign({ id: 'G:' + key, m: g.m, gen: key }, g.make());
  }
  function tBuild(key) {
    const [mode, mod] = key.split(':');
    const lim = (arr, n) => shuffle(arr).slice(0, n);
    let items = [], title = '';
    if (mode === 'mod' && TSMAP[mod]) {
      title = TSMAP[mod].title;
      items = shuffle(tDrillsOf(mod)).sort((a, b) => a.l - b.l); // easier ones first
      tGensOf(mod).forEach(g => items.push(tMakeGen(g), tMakeGen(g)));
    } else if (mode === 'gen') {
      const ks = Object.keys(TGENS);
      title = 'Generated drills';
      items = shuffle(Array.from({ length: 15 }, (_, i) => tMakeGen(ks[i % ks.length])));
    } else {
      const m = T_MODES.find(x => x[0] === mode);
      title = m ? m[1] : 'Drill';
      const pool = {
        mix: TDRILL.filter(d => d.l >= 2),
        hard: TDRILL.filter(d => d.l === 3),
        cmd: TDRILL.filter(d => d.t === 'cmd' || d.t === 'fix'),
        out: TDRILL.filter(d => d.t === 'out'),
        unseen: TDRILL.filter(d => !tStat(d.id)),
        retry: TDRILL.filter(d => { const s = tStat(d.id); return s && s.ok === 0; })
      }[mode] || [];
      items = lim(pool, 20);
    }
    return tSession(key, title, items);
  }
  const tSession = (key, title, items) => ({ key, title, items, i: 0, res: items.map(() => ({ tries: [], done: false, ok: null, revealed: false, hinted: false })), start: Date.now() });
  function tStart(key) {
    TS = null;
    const h = '#/terminal/drill/' + key;
    if (location.hash === h) render(); else location.hash = h;
  }

  function viewTerminal(arg, arg2) {
    if (arg === 'learn' && TSMAP[arg2]) return termLearn(arg2);
    if (arg === 'drill' && arg2) return termDrill(arg2);
    termIndex();
  }

  function termIndex() {
    const all = tGroup(TDRILL.map(d => d.id));
    const read = TSTUDY.filter(m => S.term.read[m.id]).length;
    const wrong = TDRILL.filter(d => { const s = tStat(d.id); return s && s.ok === 0; }).length;
    app.innerHTML = `
      <h1>Terminal</h1>
      <p class="sub">Everything the exam can ask you to type at the command line. Read a module of the handbook, then drill it: you type real commands and exact outputs in a console. Every output and file-system effect that can be reproduced was checked in real Bash.</p>
      <div class="kpis">
        <div class="card kpi"><div class="label">Drills answered</div><div class="value">${all.seen}/${all.total}</div><div class="hint">+ ${Object.keys(TGENS).length} generators of fresh drills</div></div>
        <div class="card kpi"><div class="label">Accuracy (first try)</div><div class="value">${pctTxt(all.acc)}</div><div class="hint">over all attempts</div></div>
        <div class="card kpi"><div class="label">Handbook modules read</div><div class="value">${read}/${TSTUDY.length}</div><div class="hint">marked as read</div></div>
        <div class="card kpi"><div class="label">To retry</div><div class="value">${wrong}</div><div class="hint">last attempt wrong</div></div>
      </div>
      <div class="card section">
        <h2>Start a drill</h2>
        <div class="modes">${T_MODES.map(([k, t, p]) => `<button class="mode" data-tdrill="${k}"><b>${esc(t)}</b><p>${esc(p)}</p></button>`).join('')}</div>
        <p class="small muted" style="margin-bottom:0">In the console: <b>Enter</b> checks a command, <b>Ctrl+Enter</b> checks a multi-line output, <b>↑</b> recalls your last attempt, and <b>Enter</b> again goes to the next drill. Grouped short options (<code>-la</code> = <code>-l -a</code>), equivalent quotes and a leading <code>sudo</code> are accepted where they do not change the meaning.</p>
      </div>
      <div class="card section" style="margin-top:16px">
        <h2>Modules</h2>
        <table class="tbl term-mods"><thead><tr><th>Module</th><th>Objectives</th><th class="num">Drills</th><th>Accuracy</th><th></th></tr></thead><tbody>
        ${TSTUDY.map(m => {
          const ids = tDrillsOf(m.id).map(d => d.id).concat(tGensOf(m.id).map(g => 'G:' + g));
          const g = tGroup(ids);
          return `<tr>
            <td><a href="#/terminal/learn/${m.id}"><b>${esc(m.title)}</b></a>${S.term.read[m.id] ? ' <span class="badge good">✓ read</span>' : ''}<div class="small muted">${esc(m.intro)}</div></td>
            <td class="small">${m.obj.join(', ')}</td>
            <td class="num">${tDrillsOf(m.id).length}${tGensOf(m.id).length ? ' <span class="muted small">+gen</span>' : ''}</td>
            <td>${g.seen ? `<span class="badge ${g.acc >= 0.8 ? 'good' : g.acc >= 0.6 ? 'warn' : 'bad'}">${pctTxt(g.acc)}</span> <span class="small muted">${g.seen}/${g.total}</span>` : '<span class="muted small">not started</span>'}</td>
            <td><div class="row" style="justify-content:flex-end;flex-wrap:nowrap"><a class="btn sm" href="#/terminal/learn/${m.id}">Read</a><button class="btn sm primary" data-tdrill="mod:${m.id}">Drill</button></div></td></tr>`;
        }).join('')}
        </tbody></table>
      </div>`;
    app.addEventListener('click', e => {
      const b = e.target.closest('[data-tdrill]');
      if (b) tStart(b.dataset.tdrill);
    });
  }

  function termLearn(id) {
    const m = TSMAP[id];
    const i = TSTUDY.indexOf(m), prev = TSTUDY[i - 1], next = TSTUDY[i + 1];
    const readBtn = () => S.term.read[id] ? '✓ Read' : 'Mark as read';
    const nav = (x, label) => x ? `<a class="btn sm" href="#/terminal/learn/${x.id}" title="${esc(x.title)}">${label}</a>` : '';
    const n = tDrillsOf(id).length;
    app.innerHTML = `
      <div class="row small" style="margin-bottom:8px"><a href="#/terminal">← Terminal</a><span class="muted">· Handbook · objectives ${m.obj.join(', ')}</span></div>
      <h1>${esc(m.title)}</h1>
      <p class="sub">${esc(m.intro)}</p>
      <div class="row" style="margin-bottom:18px">
        ${m.obj.map(o => OBJMAP[o] ? `<a class="badge" href="#/study/${o}" title="${esc(OBJMAP[o].title)}">${o}</a>` : '').join('')}
        <span class="badge">${n} drills${tGensOf(id).length ? ' + generated' : ''}</span>
        <span class="spacer"></span>
        <button class="btn sm" id="tRead">${readBtn()}</button>
        <button class="btn sm primary" data-tdrill="mod:${id}">Drill this module</button>
      </div>
      <div class="study-layout">
        <nav class="card study-toc" aria-label="Sections">
          <h3>Sections</h3>
          <ol>${m.sections.map((s, k) => `<li><a href="#/terminal/learn/${id}" data-sec="t${k}">${esc(s.h)}</a></li>`).join('')}
            <li><a href="#/terminal/learn/${id}" data-sec="traps"><b>Exam traps</b></a></li></ol>
          <div class="row" style="margin-top:12px">${nav(prev, '← Prev')}<span class="spacer"></span>${nav(next, 'Next →')}</div>
        </nav>
        <div class="study-doc">
          <div class="card">${m.sections.map((s, k) => `<section id="t${k}"><h2>${esc(s.h)}</h2>${s.body}</section>`).join('')}</div>
          <div class="remember section" id="traps"><h2>Exam traps</h2><ul>${m.traps.map(t => `<li>${t}</li>`).join('')}</ul></div>
          <div class="row section">
            ${nav(prev, '← ' + (prev ? esc(prev.title) : ''))}
            <span class="spacer"></span>
            <button class="btn primary" data-tdrill="mod:${id}">Drill this module (${n})</button>
            ${nav(next, (next ? esc(next.title) : '') + ' →')}
          </div>
        </div>
      </div>`;
    app.addEventListener('click', e => {
      const sec = e.target.closest('[data-sec]');
      if (sec) { e.preventDefault(); const el = document.getElementById(sec.dataset.sec); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      const b = e.target.closest('[data-tdrill]');
      if (b) tStart(b.dataset.tdrill);
    });
    $('#tRead').onclick = () => {
      if (S.term.read[id]) delete S.term.read[id]; else S.term.read[id] = Date.now();
      save();
      $('#tRead').textContent = readBtn();
    };
  }

  // grading -----------------------------------------------------------
  function tGrade(d, input) {
    if (!TSH) return false;
    if (d.grade) return d.grade(input);
    if (d.t === 'out') { const v = TSH.normOut(input); return d.a.some(a => TSH.normOut(a) === v); }
    if (d.t === 'ans') { const v = String(input).trim().replace(/\s+/g, ' '); return d.a.some(a => a === v); }
    return d.a.some(a => TSH.sameCmd(a, input, { fl: d.fl, sudo: d.sudo }));
  }
  function tAnswers(d) { return d.show || d.a; }
  function tHint(d) {
    if (d.h) return d.h;
    const a = tAnswers(d)[0];
    if (d.t === 'out') { const n = a.split('\n').length; return `The output has ${n} line${n > 1 ? 's' : ''}.`; }
    if (d.t === 'ans') return `The answer has ${a.length} character${a.length > 1 ? 's' : ''}.`;
    return `The command starts with ${a.split(/\s+/)[0]}`;
  }

  // console rendering -------------------------------------------------
  function tPrompt(root) { return `<span class="tp">${root ? 'root@linux:~#' : 'student@linux:~$'}</span>`; }
  function tLines(text, root) {
    return String(text).split('\n').map(l => {
      const m = /^([$#]) (.*)$/.exec(l);
      if (m && (m[1] === '$' || root)) return `<div class="tl">${tPrompt(m[1] === '#')}<span class="tc">${esc(m[2])}</span></div>`;
      return `<div class="tl to">${l ? esc(l) : '&nbsp;'}</div>`;
    }).join('');
  }

  function termDrill(key) {
    if (!TS || TS.key !== key) {
      if (key === 'again') { go('terminal'); return; }
      TS = tBuild(key);
    }
    app.addEventListener('click', e => {
      const b = e.target.closest('[data-tact]');
      if (b) tAct(b.dataset.tact);
      const s = e.target.closest('[data-tdrill]');
      if (s) tStart(s.dataset.tdrill);
    });
    app.addEventListener('keydown', e => {
      const r = TS && TS.res[TS.i];
      if (!r) return;
      if (e.target.id === 'tin') {
        const multi = e.target.tagName === 'TEXTAREA';
        if (e.key === 'Enter' && (!multi || e.ctrlKey || e.metaKey)) { e.preventDefault(); tAct('check'); }
        else if (e.key === 'ArrowUp' && !multi && r.tries.length) { e.preventDefault(); e.target.value = r.tries[r.tries.length - 1]; }
      } else if (e.key === 'Enter' && r.done && !e.target.closest('button, a')) { e.preventDefault(); tAct('next'); }
    });
    tRender();
  }

  function tAct(a) {
    const d = TS.items[TS.i], r = TS.res[TS.i];
    if (a === 'check' && !r.done) {
      const el = $('#tin'), val = el ? el.value : '';
      if (!val.trim()) { el && el.focus(); return; }
      const ok = tGrade(d, val);
      r.tries.push(val);
      if (r.tries.length === 1) { r.ok = ok; tRecord(tStatId(d), ok); }
      if (ok) r.done = true;
      tRender();
    } else if (a === 'hint') { r.hinted = true; tRender(); }
    else if (a === 'reveal' && !r.done) {
      if (!r.tries.length) { r.ok = false; tRecord(tStatId(d), false); }
      r.revealed = true; r.done = true; tRender();
    } else if (a === 'next' || a === 'skip') { TS.i++; tRender(); }
    else if (a === 'prev' && TS.i > 0) { TS.i--; tRender(); }
    else if (a === 'end') { TS.i = TS.items.length; tRender(); }
    else if (a === 'again-wrong') {
      const items = TS.items.filter((d2, k) => TS.res[k].ok !== true).map(d2 => d2.gen ? tMakeGen(d2.gen) : d2);
      TS = tSession('again', 'Retry: ' + TS.title.replace(/^Retry: /, ''), items);
      const h = '#/terminal/drill/again';
      if (location.hash === h) render(); else location.hash = h;
    }
  }

  function tRender() {
    if (!TS.items.length) {
      app.innerHTML = `<div class="row small" style="margin-bottom:8px"><a href="#/terminal">← Terminal</a></div>
        <h1>${esc(TS.title)}</h1><div class="empty">No drills in this selection yet.</div>`;
      return;
    }
    if (TS.i >= TS.items.length) return tSummary();
    const d = TS.items[TS.i], r = TS.res[TS.i];
    const mod = TSMAP[d.m];
    const pct = Math.round(100 * TS.i / TS.items.length);
    const root = !!d.root;
    // console body
    let body = d.ctx ? tLines(d.ctx, root) : '';
    let inputHtml = '';
    if (d.t === 'out') {
      const cmdLines = String(d.cmd || '').split('\n');
      body += cmdLines.map((c, k) => k === 0 ? `<div class="tl">${tPrompt(root)}<span class="tc">${esc(c)}</span></div>` : tLines(c, true)).join('');
      if (r.done) body += `<div class="tl ${r.revealed ? 'to' : 'tok'}">${esc(r.revealed ? tAnswers(d)[0] : r.tries[r.tries.length - 1])}</div>`;
      else inputHtml = `<textarea id="tin" class="tin" rows="${Math.max(2, ((r.tries[r.tries.length - 1] || '').match(/\n/g) || []).length + 2)}" spellcheck="false" autocomplete="off" autocapitalize="off" placeholder="type the exact output here, then Ctrl+Enter"></textarea>`;
    } else {
      r.tries.forEach((t, k) => {
        const last = k === r.tries.length - 1;
        if (last && r.done) return;
        body += `<div class="tl">${d.t === 'ans' ? '<span class="tp">answer:</span>' : tPrompt(root)}<span class="tc">${esc(t)}</span></div><div class="tl tbad">✗ not accepted</div>`;
      });
      if (r.done) {
        const shown = r.revealed ? tAnswers(d)[0] : r.tries[r.tries.length - 1];
        body += `<div class="tl">${d.t === 'ans' ? '<span class="tp">answer:</span>' : tPrompt(root)}<span class="tc">${esc(shown)}</span></div>`;
        if (d.res && d.t !== 'ans') body += tLines(d.res, false);
      } else {
        inputHtml = `<div class="tl tin-line">${d.t === 'ans' ? '<span class="tp">answer:</span>' : tPrompt(root)}<input id="tin" class="tin" type="text" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="${esc(T_KIND[d.t])}"></div>`;
      }
    }
    if (!r.done && d.t === 'out' && r.tries.length) body += `<div class="tl tbad">✗ not accepted (${r.tries.length} attempt${r.tries.length > 1 ? 's' : ''})</div>`;
    // feedback
    let fb = '';
    if (r.hinted && !r.done) fb += `<div class="tfb hint"><b>Hint:</b> ${esc(tHint(d))}</div>`;
    if (r.done) {
      const ans = tAnswers(d);
      const status = r.revealed ? '<span class="badge bad">Answer shown</span>' : r.ok ? '<span class="badge good">✓ Correct on the first try</span>' : `<span class="badge warn">✓ Solved after ${r.tries.length} attempts</span>`;
      const ansHtml = d.t === 'out'
        ? `<pre class="tans">${esc(ans[0])}</pre>`
        : (d.grade ? '<div class="small muted">Any command with the same effect is accepted, for example:</div>' : '') +
          `<div class="tans-list">${ans.slice(0, 6).map(x => `<code>${esc(x)}</code>`).join('')}${ans.length > 6 ? `<span class="small muted">+ ${ans.length - 6} equivalent forms</span>` : ''}</div>`;
      fb += `<div class="tfb ${r.ok ? 'good' : r.revealed ? 'bad' : 'warn'}">
        <div class="row">${status}<span class="spacer"></span>${mod ? `<a class="small" href="#/terminal/learn/${mod.id}">Handbook: ${esc(mod.title)}</a>` : ''}</div>
        <div class="small muted" style="margin-top:8px">${d.t === 'out' ? 'Expected output' : 'Accepted answer' + (ans.length > 1 ? 's' : '')}</div>
        ${ansHtml}
        <p style="margin:8px 0 0">${esc(d.e)}</p></div>`;
    }
    const btns = r.done
      ? `<button class="btn" data-tact="prev" ${TS.i ? '' : 'disabled'}>← Previous</button><span class="spacer"></span><button class="btn ghost" data-tact="end">End session</button><button class="btn primary" data-tact="next" id="tNext">${TS.i === TS.items.length - 1 ? 'Finish' : 'Next →'}</button>`
      : `<button class="btn" data-tact="hint" ${r.hinted ? 'disabled' : ''}>Hint</button><button class="btn" data-tact="reveal">Show answer</button><button class="btn ghost" data-tact="skip">Skip</button><span class="spacer"></span><button class="btn ghost" data-tact="end">End session</button><button class="btn primary" data-tact="check">Check (${d.t === 'out' ? 'Ctrl+Enter' : 'Enter'})</button>`;
    app.innerHTML = `
      <div class="row small" style="margin-bottom:8px"><a href="#/terminal">← Terminal</a><span class="muted">· ${esc(TS.title)}</span></div>
      <div class="row" style="margin-bottom:8px">
        <h1 style="margin:0">${T_KIND[d.t]}</h1><span class="spacer"></span>
        <span class="badge">${TS.i + 1} / ${TS.items.length}</span>
        ${mod ? `<span class="badge accent">${esc(mod.title)}</span>` : ''}
        <span class="badge ${d.l === 3 ? 'warn' : ''}">${T_LEVEL[d.l] || ''}</span>
        ${d.gen ? '<span class="badge">generated</span>' : ''}
      </div>
      <div class="tprog"><div style="width:${pct}%"></div></div>
      <p class="qtext">${esc(d.q)}</p>
      <div class="term">
        <div class="term-bar"><i></i><i></i><i></i><span>${root ? 'root' : 'student'}@linux: ~ — bash</span></div>
        <div class="term-body">${body}${inputHtml}</div>
      </div>
      ${fb}
      <div class="row section">${btns}</div>`;
    const tin = $('#tin');
    if (tin) {
      if (d.t === 'out' && r.tries.length) tin.value = r.tries[r.tries.length - 1];
      tin.addEventListener('input', () => { if (tin.tagName === 'TEXTAREA') tin.rows = Math.max(2, tin.value.split('\n').length + 1); });
      tin.focus();
    } else if ($('#tNext')) $('#tNext').focus();
  }

  function tSummary() {
    const n = TS.items.length, okN = TS.res.filter(r => r.ok === true).length;
    const done = TS.res.filter(r => r.tries.length || r.revealed).length;
    const wrong = TS.res.filter(r => r.ok !== true).length;
    const pct = done ? okN / done : null;
    app.innerHTML = `
      <div class="row small" style="margin-bottom:8px"><a href="#/terminal">← Terminal</a></div>
      <h1>${esc(TS.title)}: results</h1>
      <div class="kpis">
        <div class="card kpi"><div class="label">Correct on the first try</div><div class="value">${okN}/${done}</div><div class="hint">${pctTxt(pct)} of the answered drills</div></div>
        <div class="card kpi"><div class="label">Skipped</div><div class="value">${n - done}</div><div class="hint">of ${n} drills</div></div>
        <div class="card kpi"><div class="label">Time</div><div class="value">${fmtDur((Date.now() - TS.start) / 1000)}</div><div class="hint">this session</div></div>
      </div>
      <div class="row section">
        ${wrong ? `<button class="btn primary" data-tact="again-wrong">Retry the ${wrong} missed or skipped</button>` : ''}
        ${TS.key !== 'again' ? `<button class="btn" data-tdrill="${esc(TS.key)}">New session of the same kind</button>` : ''}
        <a class="btn" href="#/terminal">Back to Terminal</a>
      </div>
      <div class="card section">
        <table class="tbl"><thead><tr><th></th><th>Drill</th><th>Your first answer</th><th>Accepted</th></tr></thead><tbody>
        ${TS.items.map((d, k) => {
          const r = TS.res[k];
          const st = r.ok === true ? '<span class="badge good">✓</span>' : (r.tries.length || r.revealed) ? '<span class="badge bad">✗</span>' : '<span class="badge">skipped</span>';
          return `<tr><td>${st}</td><td class="small"><b>${esc(T_KIND[d.t])}</b> · ${esc(d.q)}${d.cmd ? `<div><code>${esc(d.cmd.split('\n')[0])}</code></div>` : ''}</td>
            <td>${r.tries.length ? `<pre class="tsum">${esc(r.tries[0])}</pre>` : '<span class="muted">—</span>'}</td>
            <td><pre class="tsum">${esc(tAnswers(d)[0])}</pre></td></tr>`;
        }).join('')}
        </tbody></table>
      </div>`;
  }

  // ------------------------------------------------------------------
  // VIEW: About the exam
  // ------------------------------------------------------------------
  function viewAbout() {
    app.innerHTML = `
      <div class="about">
      <h1>About the Linux Essentials 2.0 exam</h1>
      <p class="sub">A summary of the exam format, used as the basis for this simulator.</p>
      <div class="grid cols-3">
        <div class="card kpi"><div class="label">Questions</div><div class="value">40</div><div class="hint">exam 010</div></div>
        <div class="card kpi"><div class="label">Duration</div><div class="value">60 min</div><div class="hint">≈ 90 seconds per question</div></div>
        <div class="card kpi"><div class="label">Passing score</div><div class="value">500</div><div class="hint">on a 200 to 800 scale</div></div>
      </div>
      <div class="grid cols-2 section">
        <div class="card">
          <h2>Question format</h2>
          <ul>
            <li><b>Single choice</b>: one correct answer among five options (the vast majority).</li>
            <li><b>Multiple choice</b>: five options; the question says how many to select ("Choose TWO correct answers"). It only counts if you get all of them right.</li>
            <li><b>Fill in the blank</b>: you type an exact command, option, or path.</li>
            <li><b>In this app</b>: options are drawn from a larger pool of plausible distractors, so the same question can show different wrong answers, and dynamic questions generate a new variant (names, numbers, permissions, patterns) every time.</li>
            <li>The objective weights add up to 40: each weight point is roughly one question. This app's mock exam follows that distribution.</li>
            <li>LPI does not publish how correct answers convert to the 200–800 scale. This app assumes that 500 corresponds to ~65% (26 out of 40).</li>
          </ul>
          <h2 style="margin-top:18px">What changed from 1.6 to 2.0</h2>
          <ul>
            <li>Distributions grouped into families (Debian, Enterprise Linux, SUSE, Alpine), kernel vs. userspace, release life cycle, and Android.</li>
            <li>Package managers (apt, dnf, zypper, apk) and new applications (VS Code/VSCodium, GPG, R, Jitsi, BigBlueButton, Moodle, Git/GitLab/Forgejo).</li>
            <li>Licensing: proprietary software, digital autonomy, and digital sovereignty.</li>
            <li>Linux usage: VMs, containers, cloud, HPC, embedded systems, vi/nano, MFA, passkeys, encryption, and USB.</li>
            <li>Regex now uses <b>ERE</b> (grep -E) and uniq; scripts with if (files and equality) and for (lists and globs).</li>
            <li>Installation: ISO, images, dual boot, and WSL. Hardware: /dev/nvme*, /dev/null, /dev/zero, /dev/urandom, /sys, kernel modules.</li>
            <li>systemctl and journalctl; networking with IPv6, SLAAC, DHCPv6, ip -6 route, and resolvectl (ifconfig, route, and netstat were dropped).</li>
            <li>SSH: ssh, scp, ssh-keygen, and ~/.ssh/authorized_keys; users with w, last, and wtmpdb.</li>
          </ul>
        </div>
        <div class="card">
          <h2>Objectives and weights</h2>
          <table><thead><tr><th>Objective</th><th class="num">Weight</th><th class="num">In bank</th></tr></thead><tbody>
            ${Object.keys(TOPICS).map(t => `<tr><td colspan="3" style="background:var(--surface-2)"><b>${t}</b> ${esc(TOPICS[t])}</td></tr>` +
              OBJ.filter(o => o.topic === t).map(o => `<tr><td>${o.id} ${esc(o.title)}</td><td class="num">${o.w}</td><td class="num">${qsOfObj(o.id).length}</td></tr>`).join('')).join('')}
            <tr><td><b>Total</b></td><td class="num"><b>${OBJ.reduce((s, o) => s + o.w, 0)}</b></td><td class="num"><b>${Q.length}</b></td></tr>
          </tbody></table>
        </div>
      </div>
      <div class="card section">
        <h2>How to use the app to tell whether you are ready</h2>
        <ol>
          <li>Study an objective in the <b>Study</b> tab , then practice only that objective, with feedback.</li>
          <li>At the end of the day, use <b>Review mistakes</b> until nothing is pending.</li>
          <li>Once you have covered the material, take <b>mock exams</b> under real conditions: 60 minutes and no notes.</li>
          <li>Consider yourself ready when all 5 dashboard criteria are green: 3 mock exams, average ≥ 75%, latest one passed, every topic ≥ 70%, and coverage ≥ 80%.</li>
        </ol>
        <p class="small">Sources: <a href="https://wiki.lpi.org/wiki/Linux_Essentials_Objectives_V2.0" target="_blank" rel="noopener">official v2.0 objectives (LPI Wiki)</a> ·
        <a href="https://wiki.lpi.org/wiki/LinuxEssentials_Summary_Version_1.6_To_2.0" target="_blank" rel="noopener">changes 1.6 → 2.0</a> ·
        <a href="${OFFICIAL_URL}" target="_blank" rel="noopener">LPI Learning Materials (free)</a>.</p>
      </div>
      </div>`;
  }

  // ------------------------------------------------------------------
  // Theme
  // ------------------------------------------------------------------
  function applyTheme(t) {
    if (t) document.documentElement.setAttribute('data-theme', t); else document.documentElement.removeAttribute('data-theme');
  }
  try { applyTheme(localStorage.getItem(THEME_KEY)); } catch (e) { /* ignore */ }
  $('#themeToggle').addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme') ||
      (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    const next = cur === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    try { localStorage.setItem(THEME_KEY, next); } catch (e) { /* ignore */ }
  });

  window.addEventListener('beforeunload', () => { if (S.current) save(); });
  render();
})();
