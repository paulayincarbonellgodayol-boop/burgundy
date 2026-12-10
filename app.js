(() => {
  const D = window.LEDGER_DATA;
  const hash = (t) => { let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return String(h); };
  const BASE = hash(JSON.stringify(D));
  { // changes held by a browser that could not write data.js: use them only while data.js is still the file they were based on
    try { const dr = JSON.parse(localStorage.getItem('bd-draft')); if (dr && dr.base === BASE) { Object.keys(D).forEach((k) => delete D[k]); Object.assign(D, dr.data); } else localStorage.removeItem('bd-draft'); } catch (e) {}
  }
  const HEADER = '// Burgundy Ledger data. Edited from the website (Add transaction) or by Claude.\n// Dates are YYYY-MM-DD. Reload index.html to see changes made by Claude.\nwindow.LEDGER_DATA = ';
  const monthKeys = () => Object.keys(D.months).sort();
  let month = monthKeys().slice(-1)[0];
  const ICONS = {
    overview: '<path d="M4 11.5 12 4l8 7.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>',
    budget: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="M3.5 9.5h17M7.5 14.5h3"/>',
    transactions: '<path d="M7 7h12M16 3.5 19.5 7 16 10.5M17 17H5M8 13.5 4.5 17 8 20.5"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    funds: '<ellipse cx="12" cy="7" rx="7" ry="3"/><path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/>',
    goals: '<path d="M5.5 21V4M5.5 4.5h11l-2 4 2 4h-11"/>',
    insights: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
  };
  const icon = (id) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[id] || ''}</svg>`;
  const views = [
    ['overview', '◫', 'Overview', 'A little more clarity.'],
    ['budget', '▤', 'Budget', 'Plan against reality.'],
    ['transactions', '↔', 'Transactions', 'Every euro, accounted for.'],
    ['calendar', '▦', 'Calendar', 'Every day, at a glance.'],
    ['funds', '◉', 'Sinking funds', 'Small steps add up.'],
    ['goals', '⚑', 'Goals', 'At your own pace.'],
    ['insights', '⌑', 'Insights', 'Where your money goes.'],
  ];
  // The four places a transaction can go. "excess" = money set aside from what is left over (savings, emergency fund, debt).
  const GROUPS = [
    { key: 'flexible', label: 'Flexible expense', plural: 'Flexible expenses' },
    { key: 'fixed', label: 'Fixed expense', plural: 'Fixed expenses' },
    { key: 'sinking', label: 'Sinking fund', plural: 'Sinking funds' },
    { key: 'excess', label: 'Excess', plural: 'Excess' },
  ];
  // Income works like the other groups (sources with many dated entries) but is never counted as spending, so it lives outside GROUPS.
  const ALLG = [...GROUPS, { key: 'income', label: 'Income', plural: 'Income' }];
  const GL = Object.fromEntries(ALLG.map((g) => [g.key, g.label]));
  const getGroup = (m, key) => (key === 'excess' ? (m.excess.allocation = m.excess.allocation || []) : (m[key] = m[key] || []));
  const $ = (s) => document.querySelector(s);
  const eur = (n) => new Intl.NumberFormat('de-DE', { style: 'currency', currency: D.currency }).format(n || 0);
  const sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const pct = (a, b) => (b > 0 ? Math.min(100, Math.max(0, (a / b) * 100)) : 0);
  const fmtDate = (d) => (d ? new Date(d + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '—');
  const fmtLong = (d) => new Date(d + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const cap = (s) => s.trim().replace(/^./, (c) => c.toUpperCase());
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const newId = () => 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const palette = ['#53001d', '#b5667a', '#d9a3ab', '#b7863f', '#5f7d63'];

  /* ---------- normalise older data: every group holds categories with transactions ---------- */
  Object.entries(D.months).forEach(([key, m]) => {
    ALLG.forEach((g) => getGroup(m, g.key).forEach((c, i) => {
      if (!c.id) c.id = slug(c.name);
      if (!Array.isArray(c.transactions)) { // older fixed / sinking / excess lines were a single number: keep it as one editable entry
        c.transactions = [];
        if (c.actual > 0) c.transactions.push({ id: `${key}-${g.key}-${i}-opening`, date: null, name: 'Total from spreadsheet', amount: c.actual });
      }
      delete c.actual;
      c.transactions.forEach((t, n) => { if (!t.id) t.id = `${key}-${c.id}-${n}`; });
    }));
  });

  /* ---------- categories carry over every month ---------- */
  function syncCategories() {
    const keys = Object.keys(D.months).sort();
    ALLG.filter((g) => g.key !== 'income').forEach((g) => {
      const all = [];
      keys.forEach((k) => getGroup(D.months[k], g.key).forEach((c) => { if (!all.some((a) => a.name.toLowerCase() === c.name.toLowerCase())) all.push({ id: c.id, name: c.name }); }));
      const pos = (c) => all.findIndex((a) => a.name.toLowerCase() === c.name.toLowerCase());
      keys.forEach((k) => {
        const list = getGroup(D.months[k], g.key);
        all.forEach((a) => { if (!list.some((c) => c.name.toLowerCase() === a.name.toLowerCase())) list.push({ id: a.id, name: a.name, planned: 0, transactions: [] }); });
        list.sort((x, y) => pos(x) - pos(y));
      });
    });
  }
  syncCategories();

  /* ---------- toast ---------- */
  let toastT;
  const toast = (msg) => { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3800); };

  /* ---------- saving to data.js ---------- */
  const fsa = 'showOpenFilePicker' in window;
  let handle = null, status = fsa ? 'disconnected' : 'unsupported', loadedAt = Date.now();
  let hasDraft = (() => { try { return !!localStorage.getItem('bd-draft'); } catch (e) { return false; } })();
  const saveDraft = () => { try { localStorage.setItem('bd-draft', JSON.stringify({ base: BASE, data: D })); hasDraft = true; } catch (e) {} };
  const idb = () => new Promise((res, rej) => { const r = indexedDB.open('burgundy-demo', 1); r.onupgradeneeded = () => r.result.createObjectStore('h'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const idbGet = async () => { try { const db = await idb(); return await new Promise((res) => { const q = db.transaction('h').objectStore('h').get('data'); q.onsuccess = () => res(q.result); q.onerror = () => res(null); }); } catch (e) { return null; } };
  const idbSet = async (h) => { try { const db = await idb(); db.transaction('h', 'readwrite').objectStore('h').put(h, 'data'); } catch (e) {} };
  const serialize = () => { syncFunds(); D.updated = today(); return HEADER + JSON.stringify(D, null, 1) + ';\n'; };

  async function connect() {
    try {
      const [h] = await window.showOpenFilePicker({ multiple: false, types: [{ description: 'Burgundy data file', accept: { 'text/javascript': ['.js'] } }] });
      if (h.name !== 'data.js') { toast('Please choose the data.js file inside the burgundy-ledger folder.'); return false; }
      handle = h; await idbSet(h); status = 'ready'; loadedAt = (await h.getFile()).lastModified; renderState(); return true;
    } catch (e) { return false; }
  }
  async function ensureWritable() {
    if (!fsa) return true; // fallback: held until downloaded
    if (!handle && !(await connect())) return false;
    try {
      if ((await handle.queryPermission({ mode: 'readwrite' })) !== 'granted' && (await handle.requestPermission({ mode: 'readwrite' })) !== 'granted') { status = 'needs-permission'; renderState(); return false; }
      const f = await handle.getFile();
      if (f.lastModified > loadedAt + 1500) { toast('data.js changed since this page opened. Reload the page, then try again so nothing gets overwritten.'); return false; }
      status = 'ready'; renderState(); return true;
    } catch (e) { toast('Could not reach data.js. Reconnect it from the sidebar.'); status = 'disconnected'; handle = null; renderState(); return false; }
  }
  async function persist() {
    if (!fsa) { saveDraft(); renderState(); return; }
    try { const w = await handle.createWritable(); await w.write(serialize()); await w.close(); loadedAt = (await handle.getFile()).lastModified; $('#updated').textContent = 'Saved ' + fmtLong(D.updated); try { localStorage.removeItem('bd-draft'); } catch (e) {} }
    catch (e) { toast('Saving to data.js failed. Reconnect it from the sidebar.'); status = 'disconnected'; renderState(); }
  }
  function download() {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([serialize()], { type: 'text/javascript' })); a.download = 'data.js'; a.click();
    toast('Downloaded. Replace the data.js in the burgundy-ledger folder with it.');
  }
  function renderState() {
    const el = $('#savestate');
    let top = $('#topsave'); if (!top) { top = document.createElement('div'); top.id = 'topsave'; top.className = 'topsave'; (document.querySelector('.main') || document.body).prepend(top); }
    const html = (k) => status === 'ready' ? '<span class="ok">● Saving to data.js</span>'
      : status === 'unsupported' ? `<span>Saving straight to the file needs Chrome or Edge.${hasDraft ? ' Your changes are held in this browser.' : ''}</span><button class="ghost" id="dl${k}" type="button">Download data.js</button>`
      : `<span>${status === 'needs-permission' ? 'Allow saving to data.js' : 'Connect data.js to save changes'}</span><button class="ghost" id="conn${k}" type="button">${status === 'needs-permission' ? 'Allow' : 'Connect'}</button>`;
    el.innerHTML = html(''); top.innerHTML = html('2');
    ['', '2'].forEach((k) => {
      const c = $('#conn' + k); if (c) c.onclick = async () => { if (handle) { if ((await handle.requestPermission({ mode: 'readwrite' })) === 'granted') { status = 'ready'; renderState(); } } else await connect(); };
      const d = $('#dl' + k); if (d) d.onclick = download;
    });
  }
  async function restore() {
    if (!fsa) return;
    const h = await idbGet();
    if (h) { handle = h; try { status = (await h.queryPermission({ mode: 'readwrite' })) === 'granted' ? 'ready' : 'needs-permission'; if (status === 'ready') loadedAt = Math.max(loadedAt, (await h.getFile()).lastModified); } catch (e) { status = 'disconnected'; handle = null; } }
    renderState();
  }

  /* ---------- data operations ---------- */
  const monthLabel = (key) => new Date(key + '-01T00:00').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  function ensureMonth(key) {
    if (D.months[key]) return D.months[key];
    const prev = monthKeys().filter((k) => k < key).pop() || monthKeys()[0], p = D.months[prev];
    const copy = (list) => list.map((c) => ({ id: c.id, name: c.name, planned: c.planned, transactions: [] }));
    return (D.months[key] = {
      label: monthLabel(key),
      income: copy(p.income.filter((i) => i.planned > 0)),
      fixed: copy(p.fixed), sinking: copy(p.sinking), flexible: copy(p.flexible),
      excess: { planned: p.excess.planned, allocation: copy(p.excess.allocation) },
    });
  }
  function applyOp(op) {
    const m = ensureMonth(op.date.slice(0, 7));
    const list = getGroup(m, op.type);
    let c = list.find((x) => x.name.toLowerCase() === op.category.toLowerCase());
    if (!c) { c = { id: slug(op.category), name: op.category, planned: 0, transactions: [] }; list.push(c); }
    c.transactions.push({ id: op.id, date: op.date, name: op.name, amount: op.amount, ...(op.fund ? { fund: op.fund } : {}) });
    syncCategories();
  }
  const removeTxById = (id) => Object.values(D.months).forEach((m) => ALLG.forEach((g) => getGroup(m, g.key).forEach((c) => { c.transactions = c.transactions.filter((t) => t.id !== id); })));
  const findTx = (id) => { for (const m of Object.values(D.months)) for (const g of ALLG) for (const c of getGroup(m, g.key)) { const t = c.transactions.find((x) => x.id === id); if (t) return { ...t, category: c.name, group: g.key }; } return null; };

  async function deleteTx(id) {
    if (!(await ensureWritable())) return;
    removeTxById(id); await persist(); route(); toast('Transaction deleted.');
  }
  const actBtns = (id, name, kindOf = 'tx') => `<button class="del" data-edit="${esc(id)}" data-kind="${kindOf}" aria-label="Edit ${esc(name)}">✎</button><button class="del" data-id="${esc(id)}" data-kind="${kindOf}" aria-label="Delete ${esc(name)}">×</button>`;
  function wireRowButtons() {
    document.querySelectorAll('.del[data-edit]').forEach((b) => b.onclick = (e) => { e.preventDefault(); e.stopPropagation(); openDialog(findTx(b.dataset.edit)); });
    document.querySelectorAll('.del[data-id]').forEach((b) => b.onclick = (e) => {
      e.preventDefault(); e.stopPropagation();
      if (b.classList.contains('sure')) { deleteTx(b.dataset.id); return; }
      b.classList.add('sure'); b.textContent = 'Delete?'; setTimeout(() => { b.classList.remove('sure'); b.textContent = '×'; }, 3000);
    });
  }

  /* ---------- calculations ---------- */
  const withActual = (list) => list.map((c) => ({ ...c, actual: sum(c.transactions, (t) => t.amount) }));
  function calc(m) {
    const fix = withActual(m.fixed), sin = withActual(m.sinking), flex = withActual(m.flexible), alloc = withActual(m.excess.allocation);
    const inc = withActual(m.income), incP = sum(inc, (i) => i.planned), incA = sum(inc, (i) => i.actual);
    const fixP = sum(fix, (c) => c.planned), fixA = sum(fix, (c) => c.actual);
    const sinP = sum(sin, (c) => c.planned), sinA = sum(sin, (c) => c.actual);
    const flxP = sum(flex, (c) => c.planned), flxA = sum(flex, (c) => c.actual);
    const expP = fixP + sinP + flxP, expA = fixA + sinA + flxA;
    return { inc, fix, sin, flex, alloc, incP, incA, fixP, fixA, sinP, sinA, flxP, flxA, expP, expA, exP: incP - expP, exA: incA - expA, allocA: sum(alloc, (c) => c.actual) };
  }
  function allTx(m, withIncome) {
    return (withIncome ? ALLG : GROUPS).flatMap((g) => getGroup(m, g.key).flatMap((c) => c.transactions.map((t) => ({ ...t, category: c.name, group: g.key }))))
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }

  /* ---------- components ---------- */
  const barRow = (name, sub, planned, actual, label = ['PLANNED', 'ACTUAL'], acts = '') => {
    const over = actual > planned && label[0] !== 'EXPECTED';
    return `<div class="row"><div class="name">${esc(name)}${acts ? `<span class="acts">${acts}</span>` : ''}${sub ? `<small>${esc(sub)}</small>` : ''}</div>
      <div class="num"><small>${label[0]}</small>${eur(planned)}</div>
      <div class="num"><small>${label[1]}</small>${eur(actual)}</div>
      <div class="barcell"><div class="bar ${over ? 'over' : ''}"><i style="width:${pct(actual, planned || actual)}%"></i></div></div></div>`;
  };
  const donut = (parts, centerLabel, centerValue) => {
    const total = sum(parts, (p) => p.value) || 1, r = 80, c = 2 * Math.PI * r;
    let off = 0;
    const segs = parts.filter((p) => p.value > 0).map((p) => {
      const len = (p.value / total) * c, s = `<circle cx="100" cy="100" r="${r}" fill="none" stroke="${p.color}" stroke-width="26" stroke-dasharray="${Math.max(len - 2, 0)} ${c}" stroke-dashoffset="${-off}"/>`;
      off += len; return s;
    }).join('');
    return `<div class="donutwrap"><div class="donut"><svg viewBox="0 0 200 200" role="img" aria-label="Spending split">${segs}</svg>
      <div class="mid"><span class="muted small">${centerLabel}</span><b>${centerValue}</b></div></div></div>
      <div class="legend">${parts.map((p) => `<div><span><i class="dot" style="background:${p.color}"></i>${esc(p.name)}</span><span>${eur(p.value)} · ${(p.value / total * 100).toFixed(1)}%</span></div>`).join('')}</div>`;
  };
  const spendParts = (k, mode) => [
    { name: 'Fixed expenses', value: mode === 'plan' ? k.fixP : k.fixA, color: palette[2] },
    { name: 'Sinking funds', value: mode === 'plan' ? k.sinP : k.sinA, color: palette[1] },
    { name: 'Flexible expenses', value: mode === 'plan' ? k.flxP : k.flxA, color: palette[0] },
    { name: 'Your excess', value: Math.max(mode === 'plan' ? k.exP : k.exA, 0), color: palette[4] },
  ];
  // Savings jars: the level rises with what is saved; a full jar wears the bow and throws confetti once when you arrive.
  const JAR_COLORS = ['#d9a3ab', '#f0c94a', '#8fb573', '#e0344f', '#9a6fa3', '#e8a23a'];
  let jarN = 0;
  const jarSvg = (p, color, paused) => {
    const id = 'jar' + (++jarN), full = p >= 100, y = 100 - 76 * Math.min(p, 100) / 100;
    const body = 'M18 28 Q18 22 24 22 H56 Q62 22 62 28 V94 Q62 104 52 104 H28 Q18 104 18 94 Z';
    const bits = full ? Array.from({ length: 14 }, (_, n) => { const a = (n / 14) * Math.PI * 2, d = 38 + (n % 3) * 12; return `<i class="cf" style="--x:${Math.round(Math.cos(a) * d)}px;--y:${Math.round(Math.sin(a) * d - 14)}px;--r:${n * 47}deg;--c:${JAR_COLORS[n % JAR_COLORS.length]};animation-delay:${(n % 4) * 40}ms"></i>`; }).join('') : '';
    return `<div class="jarbox${paused ? ' paused' : ''}${full ? ' full' : ''}"><svg viewBox="0 0 80 112" role="img" aria-label="${Math.round(p)}% full"><defs><clipPath id="${id}"><path d="${body}"/></clipPath></defs>
      <path d="${body}" fill="#fff" fill-opacity=".45"/>
      <g clip-path="url(#${id})">${p > 0 ? `<g class="liq" style="--lift:${(100 - y).toFixed(1)}px"><path d="M12 ${y} Q22 ${y - 4} 32 ${y} T52 ${y} T72 ${y} V112 H12 Z" fill="${color}"/><circle cx="30" cy="${y + 14}" r="2" fill="#fff" fill-opacity=".55"/><circle cx="46" cy="${y + 26}" r="3" fill="#fff" fill-opacity=".4"/></g>` : ''}</g>
      <path d="${body}" fill="none" stroke="#53001d" stroke-width="1.6" stroke-linejoin="round"/><path d="M25 38 V78" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".7"/>
      <rect x="20" y="10" width="40" height="11" rx="3.5" fill="#f6e4e7" stroke="#53001d" stroke-width="1.4"/>${full ? '<use href="#jarbow" transform="translate(40 58) scale(.52)"/>' : ''}</svg>${bits}</div>`;
  };
  // ---- jars are linked to the budget: money put in = transactions in the linked category, money used = income marked as coming from the jar ----
  const jarList = () => [...D.sinkingFunds.map((f) => ({ f, goal: false })), ...D.goals.map((f) => ({ f, goal: true }))];
  const groupCats = (g) => [...new Set(Object.values(D.months).flatMap((m) => getGroup(m, g).map((c) => c.name)))];
  const sumTx = (g, test) => Object.values(D.months).reduce((a, m) => a + getGroup(m, g).reduce((b, c) => b + c.transactions.filter((t) => test(t, c)).reduce((x, t) => x + t.amount, 0), 0), 0);
  function syncFunds() {
    jarList().forEach(({ f, goal }) => {
      if (!f.id) f.id = 'j' + slug(f.name) + Math.random().toString(36).slice(2, 5);
      const g = goal ? 'excess' : 'sinking';
      if (f.link === undefined) f.link = groupCats(g).find((n) => n.toLowerCase() === f.name.toLowerCase()) || '';
      const dep = f.link ? sumTx(g, (t, c) => c.name.toLowerCase() === f.link.toLowerCase()) : 0, out = sumTx('income', (t) => t.fund === f.id);
      if (f.base === undefined) f.base = Math.round((f.saved - dep + out) * 100) / 100;
      f.saved = Math.round((f.base + dep - out) * 100) / 100;
    });
  }
  // What you need to put in each week or month to reach the target by the due date. Always recalculated, never typed in.
  const periodsLeft = (due, every) => {
    const days = Math.round((new Date(due + 'T00:00:00') - new Date(today() + 'T00:00:00')) / 864e5);
    return days <= 0 ? 1 : Math.max(1, Math.ceil(every === 'week' ? days / 7 : days / 30.4375));
  };
  const needPer = (f) => (!f.due || !(f.target > f.saved) ? 0 : Math.ceil((f.target - f.saved) / periodsLeft(f.due, f.every) * 100) / 100);
  const fundCard = (f, goal) => {
    const left = Math.max(f.target - f.saved, 0), p = pct(f.saved, f.target), paused = f.status === 'paused';
    return `<div class="panel jar"><div>${jarSvg(p, JAR_COLORS[(jarN) % JAR_COLORS.length], paused)}</div><div class="jarinfo"><div class="item" style="padding:0;border:0"><div class="grow"><b>${esc(f.name)}</b><div class="muted small">${f.due ? 'by ' + fmtLong(f.due) : ''}</div></div>
      ${goal ? `<span class="tag ${paused ? 'paused' : ''}">${p >= 100 ? 'reached' : f.status}</span>` : p >= 100 ? '<span class="tag">full</span>' : ''}</div>
      <div class="big" style="margin-top:6px">${eur(f.saved)} <span class="muted small">of ${eur(f.target)}</span></div>
      <div class="muted small" style="margin-top:6px">${p.toFixed(0)}% · ${eur(left)} to go${paused ? ' · contributions paused' : p >= 100 ? '' : f.due ? ` · ${eur(needPer(f))} per ${f.every === 'week' ? 'week' : 'month'}${f.due < today() ? ' (overdue)' : ''}` : ' · add a due date to see what to put in'}</div>
      ${f.link ? `<div class="muted small" style="margin-top:4px">Linked to “${esc(f.link)}” in your budget</div>` : ''}<div class="jarbtns"><button type="button" class="primary sm" data-act="contrib" data-goal="${goal ? 1 : 0}" data-i="${(goal ? D.goals : D.sinkingFunds).indexOf(f)}">Contribute</button><button type="button" class="ghost sm" data-act="edit" data-goal="${goal ? 1 : 0}" data-i="${(goal ? D.goals : D.sinkingFunds).indexOf(f)}">Edit</button></div></div></div>`;
  };
  // Contribute to a jar, or edit / remove it.
  const fdlg = document.createElement('dialog'); fdlg.id = 'fdlg';
  fdlg.innerHTML = '<form id="fForm" method="dialog" novalidate><h2 id="fTitle"></h2><div id="fBody" style="display:grid;gap:14px"></div><div class="formerr" id="fErr" role="alert"></div><div class="formbtns"><button type="button" class="ghost" id="fDel" hidden>Delete</button><span style="flex:1"></span><button type="button" class="ghost" id="fCancel">Cancel</button><button type="submit" class="primary" id="fSave">Save</button></div></form>';
  document.body.appendChild(fdlg);
  let fctx = null;
  const fv = (id) => document.getElementById(id).value;
  function openFund(mode, goal, i) {
    const f = (goal ? D.goals : D.sinkingFunds)[i]; if (!f) return;
    fctx = { mode, goal, i }; $('#fErr').textContent = ''; $('#fDel').hidden = mode !== 'edit';
    $('#fTitle').textContent = mode === 'contrib' ? `Add to ${f.name}` : `Edit ${f.name}`;
    $('#fSave').textContent = mode === 'contrib' ? 'Add to jar' : 'Save';
    $('#fBody').innerHTML = mode === 'contrib'
      ? `<label>What are you doing?<select id="cSign"><option value="1">Putting money in</option><option value="-1">Taking money out</option></select></label>
         <label>Amount (€)<input type="text" id="cAmt" inputmode="decimal" placeholder="0,00" autocomplete="off"></label>
         <label>Date<input type="date" id="cDate" value="${today()}"></label>
         <label>Note (optional)<input type="text" id="cNote" placeholder="e.g. Flights, or what you used it for" autocomplete="off"></label>
         <div class="muted small">${eur(f.saved)} saved of ${eur(f.target)} so far.</div>`
      : `<label>Name<input type="text" id="eName" value="${esc(f.name)}" autocomplete="off"></label>
         <label>Target (€)<input type="text" id="eTarget" inputmode="decimal" value="${String(f.target).replace('.', ',')}" autocomplete="off"></label>
         <label>Saved so far (€)<input type="text" id="eSaved" inputmode="decimal" value="${String(f.saved).replace('.', ',')}" autocomplete="off"></label>
         <label>Due date<input type="date" id="eDue" value="${esc(f.due || '')}"></label>
         <label>Budget category it follows<select id="eLink"><option value="">None yet (created on the first contribution)</option>${groupCats(goal ? 'excess' : 'sinking').map((n) => `<option value="${esc(n)}"${(f.link || '').toLowerCase() === n.toLowerCase() ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
         <label>How often will you put money in?<select id="eEvery"><option value="week"${f.every === 'week' ? ' selected' : ''}>every week</option><option value="month"${f.every !== 'week' ? ' selected' : ''}>every month</option></select></label>
         ${goal ? `<label>Status<select id="eStatus"><option value="active"${f.status !== 'paused' ? ' selected' : ''}>Active</option><option value="paused"${f.status === 'paused' ? ' selected' : ''}>Paused</option></select></label>` : ''}`;
    if (mode === 'edit') {
      $('#fBody').insertAdjacentHTML('beforeend', '<div class="muted small" id="ePlan"></div>');
      const plan = () => { const t = num(fv('eTarget')), sv = num(fv('eSaved')), du = fv('eDue'), ev = fv('eEvery'); $('#ePlan').textContent = !du ? 'Add a due date to see what to put in.' : !(t > sv) ? 'This jar is full. Nothing more to put in.' : `To reach ${eur(t)} by ${fmtLong(du)} you need about ${eur(needPer({ target: t, saved: sv, due: du, every: ev }))} per ${ev}.`; };
      ['eTarget', 'eSaved', 'eDue', 'eEvery'].forEach((id) => document.getElementById(id).addEventListener('input', plan)); plan();
    }
    fdlg.showModal(); (document.getElementById(mode === 'contrib' ? 'cAmt' : 'eName')).focus();
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('.jarbtns button'); if (b) openFund(b.dataset.act, b.dataset.goal === '1', +b.dataset.i); });
  $('#fCancel').onclick = () => fdlg.close();
  $('#fDel').onclick = async () => {
    const { goal, i } = fctx, arr = goal ? D.goals : D.sinkingFunds, f = arr[i];
    if (!confirm(`Delete "${f.name}"? This removes the jar, not any transactions.`)) return;
    if (!(await ensureWritable())) return;
    arr.splice(i, 1); await persist(); fdlg.close(); route(); toast(`${f.name} removed.`);
  };
  $('#fForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const { mode, goal, i } = fctx, f = (goal ? D.goals : D.sinkingFunds)[i];
    if (mode === 'contrib') {
      const amt = num(fv('cAmt')), sign = +fv('cSign'), date = fv('cDate');
      if (!(amt > 0)) { $('#fErr').textContent = 'Please enter an amount above zero.'; return; }
      if (sign < 0 && amt > f.saved) { $('#fErr').textContent = `There is only ${eur(f.saved)} in this jar.`; return; }
      if (!(await ensureWritable())) return;
      const note = cap(fv('cNote')), g = goal ? 'excess' : 'sinking';
      if (sign > 0) { if (!f.link) f.link = f.name; applyOp({ id: newId(), type: g, date, name: note || 'Contribution', amount: amt, category: f.link }); }
      else applyOp({ id: newId(), type: 'income', date, name: note || `Used from ${f.name}`, amount: amt, category: `From ${f.name}`, fund: f.id });
      month = date.slice(0, 7); syncFunds();
      await persist(); fdlg.close(); route();
      toast(sign > 0 ? (f.saved >= f.target ? `${f.name} is full. Well done!` : `${eur(amt)} added to ${f.name}.`) : `${eur(amt)} taken out of ${f.name}.`);
    } else {
      const name = cap(fv('eName')), target = num(fv('eTarget')), saved = num(fv('eSaved'));
      if (!name) { $('#fErr').textContent = 'Please add a name.'; return; }
      if (!(target > 0)) { $('#fErr').textContent = 'Please enter a target above zero.'; return; }
      if (!(saved >= 0)) { $('#fErr').textContent = 'Saved so far cannot be negative.'; return; }
      if (!(await ensureWritable())) return;
      Object.assign(f, { name, target, due: fv('eDue') || undefined, every: fv('eEvery'), link: fv('eLink') });
      syncFunds(); f.base = Math.round((f.base + saved - f.saved) * 100) / 100; syncFunds(); // "saved so far" nudges the opening balance
      f.contribution = needPer(f); // kept in data.js so the file always shows the current plan
      if (goal) f.status = fv('eStatus');
      D.updated = today(); await persist(); fdlg.close(); route(); toast(`${name} updated.`);
    }
  });
  // the bow, defined once for every full jar
  document.body.insertAdjacentHTML('beforeend', '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><g id="jarbow" fill="#53001d"><path d="M0 0 C-10 -14 -30 -20 -38 -10 C-44 -2 -34 10 -18 8 C-10 7 -4 3 0 0 Z"/><path d="M0 0 C10 -14 30 -20 38 -10 C44 -2 34 10 18 8 C10 7 4 3 0 0 Z"/><path d="M-3 3 C-9 14 -15 24 -26 36 L-18 34 L-13 41 C-10 28 -6 16 0 5 Z"/><path d="M3 3 C9 14 15 24 26 36 L18 34 L13 41 C10 28 6 16 0 5 Z"/><ellipse cx="0" cy="0" rx="5" ry="6.5"/></g></defs></svg>');
  // Every list of transactions is printed as receipts: one per type, each with its own paper, header and sign-off.
  const RCPT = {
    income: { title: 'Income', foot: 'Thank you for your hard work.', sign: '+' },
    fixed: { title: 'Fixed expenses', foot: 'See you next month.', sign: '−' },
    sinking: { title: 'Sinking funds', foot: 'Future you says thanks.', sign: '−' },
    flexible: { title: 'Flexible expenses', foot: 'Treat yourself, with intention.', sign: '−' },
    excess: { title: 'Savings', foot: 'Well done.', sign: '' },
  };
  const rcptOpen = new Set();
  document.addEventListener('click', (e) => { const b = e.target.closest('.rmore'); if (!b) return; rcptOpen.has(b.dataset.g) ? rcptOpen.delete(b.dataset.g) : rcptOpen.add(b.dataset.g); route(); });
  function txTable(list, opts = {}) {
    if (!list.length) return '<div class="empty">Nothing here. A suspiciously quiet wallet.</div>';
    return `<div class="rcpts">${['income', 'fixed', 'sinking', 'flexible', 'excess'].filter((g) => list.some((t) => t.group === g)).map((g) => {
      const all = list.filter((t) => t.group === g), R = RCPT[g], open = rcptOpen.has(g), items = all.length > 10 && !open ? all.slice(0, 8) : all;
      return `<div class="rwrap"><article class="rcpt rcpt-${g}"><header><span>${R.title}</span><span>${all.length} item${all.length === 1 ? '' : 's'}</span></header>
        <div class="rlines">${items.map((t) => `<div class="rl"><div class="rd"><div class="rn"><b>${esc(t.name)}</b><span class="dots" aria-hidden="true"></span></div><small>${opts.compact || !t.date ? '' : fmtDate(t.date) + ' · '}${esc(t.category)}</small></div><span class="rm">${R.sign}${eur(t.amount)}</span>${opts.del ? `<span class="racts">${actBtns(t.id, t.name)}</span>` : ''}</div>`).join('')}</div>
        ${all.length > 10 ? `<button type="button" class="rmore" data-g="${g}">${open ? 'Show fewer' : `Show all ${all.length}`}</button>` : ''}<div class="rtotal"><span>Total</span><span>${R.sign}${eur(sum(all, (t) => t.amount))}</span></div><div class="rbar" aria-hidden="true"></div><footer>${R.foot}</footer></article></div>`;
    }).join('')}</div>`;
  }

  /* ---------- views ---------- */
  const V = {
    overview(m, k) {
      const exRate = k.incA > 0 ? (k.exA / k.incA) * 100 : 0;
      return `<div class="cards">
        <div class="card"><div class="label">Income</div><div class="amount">${eur(k.incA)}</div><div class="sub">of ${eur(k.incP)} planned</div></div>
        <div class="card"><div class="label">Expenses</div><div class="amount">${eur(k.expA)}</div><div class="sub">of ${eur(k.expP)} planned</div></div>
        <div class="card dark"><div class="label">Your excess</div><div class="amount">${eur(k.exA)}</div><div class="sub">${eur(k.exP)} planned</div></div>
        <div class="card"><div class="label">Excess rate</div><div class="amount">${exRate.toFixed(1)}%</div><div class="sub">of what came in</div></div></div>
      <div class="grid"><div class="col">
        <div class="panel"><div class="panelhead"><h2>Budget at a glance</h2><a class="link" href="#budget">Full budget →</a></div>
          ${barRow('Income', '', k.incP, k.incA, ['EXPECTED', 'ACTUAL'])}${barRow('Fixed expenses', '', k.fixP, k.fixA)}${barRow('Sinking funds', '', k.sinP, k.sinA)}${barRow('Flexible expenses', '', k.flxP, k.flxA)}</div>
        <div class="panel"><div class="panelhead"><h2>Latest transactions</h2><a class="link" href="#transactions">See all →</a></div>${txTable(allTx(m, true).slice(0, 6), { del: true })}</div></div>
        <div class="col">
        <div class="panel"><div class="panelhead"><h2>How am I spending?</h2></div>${donut(spendParts(k, 'actual'), 'Actual', eur(k.incA))}</div>
        <div class="panel"><div class="panelhead"><h2>Goals</h2><a class="link" href="#goals">All →</a></div>
          ${D.goals.map((g) => `<div class="item"><div class="grow"><b>${esc(g.name)}</b><div class="muted small">${eur(g.saved)} of ${eur(g.target)}</div></div><span class="tag ${g.status === 'paused' ? 'paused' : ''}">${g.status}</span></div>`).join('')}</div>
        </div></div>`;
    },
    budget(m, k) {
      const cat = (c, isInc, stamp) => {
        const left = c.planned - c.actual;
        return `<details class="cat"><summary><div class="row"><div class="name"><span class="chev">›</span>${esc(c.name)}${stamp && c.actual > 0 && c.actual >= c.planned ? '<span class="paid" title="Settled for this month">Paid</span>' : ''}<small>${c.transactions.length} entr${c.transactions.length === 1 ? 'y' : 'ies'}</small></div>
          <div class="num"><small>${isInc ? 'Expected' : 'Planned'}</small>${eur(c.planned)}</div><div class="num"><small>${isInc ? 'Real' : 'Actual'}</small>${eur(c.actual)}</div>
          <div class="barcell"><div class="num ${isInc ? 'pos' : left < 0 ? 'neg' : 'pos'}" style="font-size:12px">${isInc ? (left < 0 ? eur(-left) + ' above plan' : left > 0 ? eur(left) + ' to go' : 'on plan') : left < 0 ? eur(-left) + ' over' : eur(left) + ' left'}</div><div class="bar ${!isInc && left < 0 ? 'over' : ''}"><i style="width:${pct(c.actual, c.planned || c.actual)}%"></i></div></div></div></summary>
          <div class="tx">${[...c.transactions].sort((a, b) => (b.date || '').localeCompare(a.date || '')).map((t) => `<div><span>${fmtDate(t.date)} · <b>${esc(t.name)}</b></span><span>${eur(t.amount)} ${actBtns(t.id, t.name)}</span></div>`).join('') || '<div>Nothing yet</div>'}</div></details>`;
      };
      const list = (arr, isInc, stamp) => (arr.length ? arr.map((c) => cat(c, isInc, stamp)).join('') : '<div class="empty">Nothing here yet, a suspiciously quiet wallet. Use “Add transaction” and choose this type to create the first category.</div>');
      return `<div class="panel">
        <div class="panelhead"><div class="muted small">Plan for ${esc(m.label)}. Planned amounts are per month, so changing them here never touches other months.</div><button class="primary" id="editBudget" type="button">Edit budget</button></div>
        <div class="sec" style="padding-top:0"><span>Income</span><span>${eur(k.incA)} / ${eur(k.incP)}</span></div>
        ${list(k.inc, true)}
        <div class="sec"><span>Fixed expenses</span><span>${eur(k.fixA)} / ${eur(k.fixP)}</span></div>${list(k.fix, false, true)}
        <div class="sec"><span>Sinking funds</span><span>${eur(k.sinA)} / ${eur(k.sinP)}</span></div>${list(k.sin, false, true)}
        <div class="sec"><span>Flexible expenses</span><span>${eur(k.flxA)} / ${eur(k.flxP)}</span></div>${list(k.flex)}
        <div class="sec"><span>Your excess</span><span>${eur(k.exA)} / ${eur(k.exP)}</span></div>
        <div class="muted small" style="margin-bottom:4px">Set aside so far: ${eur(k.allocA)}</div>${list(k.alloc)}
        <div class="note">Excess = everything that came in minus fixed, sinking fund and flexible spending. Real monthly spending stays as it happened; adjust next month's plan instead.</div></div>`;
    },
    calendar(m) {
      const [y, mo] = month.split('-').map(Number), days = new Date(y, mo, 0).getDate(), lead = (new Date(y, mo - 1, 1).getDay() + 6) % 7;
      const spend = GROUPS.filter((g) => g.key !== 'excess').flatMap((g) => getGroup(m, g.key).flatMap((c) => c.transactions.map((t) => ({ ...t, category: c.name, group: g.key }))));
      const dated = spend.filter((t) => t.date), undated = sum(spend.filter((t) => !t.date), (t) => t.amount);
      const byDay = {};
      dated.forEach((t) => { const d = +t.date.slice(8, 10); ((byDay[d] = byDay[d] || {})[t.category] = (byDay[d][t.category] || 0) + t.amount); });
      const cats = [...new Set(calcCatOrder())].filter((n) => dated.some((t) => t.category === n));
      const max = Math.max(1, ...Object.values(byDay).flatMap((o) => Object.values(o)));
      const rad = (v) => 5 + 15 * Math.sqrt(v / max);
      let splurge = null; // biggest single day-and-category in flexible spending
      const fx = {}; dated.filter((t) => t.group === 'flexible').forEach((t) => { const k = `${+t.date.slice(8, 10)}|${t.category}`; fx[k] = (fx[k] || 0) + t.amount; });
      Object.entries(fx).forEach(([k, v]) => { if (!splurge || v > splurge.v) { const [d, c] = k.split('|'); splurge = { d: +d, c, v }; } });
      const colorOf = calColor;
      const names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      let cells = names.map((n) => `<div class="calh">${n}</div>`).join('') + '<div class="calc empty"></div>'.repeat(lead);
      const tdy = today();
      for (let d = 1; d <= days; d++) {
        const o = byDay[d], tot = o ? sum(Object.values(o), (v) => v) : 0, iso = `${month}-${String(d).padStart(2, '0')}`;
        const bubbles = o ? Object.entries(o).sort((a, b) => b[1] - a[1]).map(([n, v]) => `<i class="bub${splurge && splurge.d === d && splurge.c === n ? ' top' : ''}" data-cat="${esc(n)}" data-r="${rad(v)}" style="width:${rad(v) * 2}px;height:${rad(v) * 2}px;background:${colorOf(n)}" title="${esc(n)}: ${eur(v)}"></i>`).join('') : '';
        cells += `<button type="button" class="calc ${iso === tdy ? 'today' : ''} ${o ? 'has' : ''}" data-day="${iso}" style="--i:${d}"><span class="dn">${d}</span>${tot ? `<span class="dt">${eur(tot)}</span>` : ''}<span class="bubs">${bubbles}</span></button>`;
      }
      const tot = sum(dated, (t) => t.amount);
      return `<div class="panel"><div class="panelhead"><div><div class="big">${eur(tot)}</div><div class="muted small">spent in ${esc(m.label)}${dated.length ? ` · bigger bubble = more spent on that category that day · click several days (or shift-click) to add them up` : ''}</div>${splurge ? `<div class="splurge"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z"/></svg><span>Biggest splurge: <b>${esc(splurge.c)}</b>, ${splurge.d} ${esc(m.label.split(' ')[0])} · ${eur(splurge.v)}</span></div>` : ''}</div></div>
        <div class="calgrid">${cells}</div>
        <div class="callegend" id="legend"></div>
        ${undated ? `<div class="note">Plus ${eur(undated)} without a date (imported spreadsheet totals), not shown on the calendar.</div>` : ''}
        <div id="dayDetail"></div></div>`;
    },
    transactions() { return `<div class="panel"><div class="tools"><input id="q" placeholder="Search transactions" aria-label="Search"></div><div class="chips" id="typechips"></div><div class="chips" id="chips"></div><div id="txarea"></div></div>`; },
    funds() {
      const total = sum(D.sinkingFunds, (f) => f.saved), target = sum(D.sinkingFunds, (f) => f.target);
      return `<div class="cardgrid">${D.sinkingFunds.map((f) => fundCard(f, false)).join('')}</div>
        <div class="panel" style="margin-top:16px"><div class="big">${eur(total)} <span class="muted small">saved of ${eur(target)}</span></div><div class="bar" style="height:8px;margin-top:12px"><i style="width:${pct(total, target)}%"></i></div></div>`;
    },
    goals() {
      const active = D.goals.filter((g) => g.status !== 'paused'), paused = D.goals.filter((g) => g.status === 'paused');
      return `<div class="sec" style="padding-top:0">Active</div><div class="cardgrid">${active.map((g) => fundCard(g, true)).join('') || '<div class="empty">No active goals. Dream a little.</div>'}</div>
        ${paused.length ? `<div class="sec">Paused · not counted as a monthly obligation</div><div class="cardgrid">${paused.map((g) => fundCard(g, true)).join('')}</div>` : ''}
        <div class="sec">Debts</div><div class="panel">${D.debts.length ? '' : '<div class="empty" style="padding:0">No debts tracked. Lovely.</div>'}</div>`;
    },
    insights(m, k) {
      const top = [...k.flex].sort((a, b) => b.actual - a.actual).filter((c) => c.actual > 0), max = top[0]?.actual || 1;
      const big = allTx(m).filter((t) => t.group !== 'excess').sort((a, b) => b.amount - a.amount).slice(0, 5);
      return `<div class="grid"><div class="col">
        <div class="panel"><div class="panelhead"><h2>How am I spending my budget?</h2><div class="seg" id="seg"><button class="on" data-m="actual">Actual</button><button data-m="plan">Plan</button></div></div><div id="donutbox"></div></div></div>
        <div class="col"><div class="panel"><h2 style="margin-bottom:10px">Where flexible money went</h2>
          ${top.map((c) => `<div style="margin:10px 0"><div style="display:flex;justify-content:space-between"><span>${esc(c.name)}</span><b style="font-weight:500">${eur(c.actual)}</b></div><div class="bar ${c.actual > c.planned ? 'over' : ''}"><i style="width:${pct(c.actual, max)}%"></i></div></div>`).join('')}</div>
        <div class="panel"><h2 style="margin-bottom:6px">Biggest purchases</h2>${txTable(big, { compact: true })}</div></div></div>`;
    },
  };

  /* ---------- transactions tab: type + multi-category filters, totals ---------- */
  const selTypes = new Set(), selCats = new Set();
  function wireTransactions(m) {
    const draw = () => {
      const q = $('#q').value.toLowerCase();
      const all = allTx(m, true).filter((t) => t.name.toLowerCase().includes(q));
      const byType = selTypes.size ? all.filter((t) => selTypes.has(t.group)) : all;
      $('#typechips').innerHTML = `<button class="chip ${selTypes.size ? '' : 'on'}" data-t="">All types</button>` +
        ALLG.filter((g) => all.some((t) => t.group === g.key) || selTypes.has(g.key)).map((g) => `<button class="chip ${selTypes.has(g.key) ? 'on' : ''}" data-t="${g.key}">${g.label}<small>${eur(sum(all.filter((t) => t.group === g.key), (t) => t.amount))}</small></button>`).join('');
      const keys = [];
      ALLG.forEach((g) => { if (!selTypes.size || selTypes.has(g.key)) getGroup(m, g.key).forEach((c) => keys.push({ key: g.key + '|' + c.name, name: c.name })); });
      [...selCats].forEach((s) => { if (!keys.some((x) => x.key === s)) selCats.delete(s); });
      const inKey = (t) => t.group + '|' + t.category;
      const catTotal = (k) => sum(byType.filter((t) => inKey(t) === k), (t) => t.amount);
      $('#chips').innerHTML = `<button class="chip ${selCats.size ? '' : 'on'}" data-c="">All categories<small>${eur(sum(byType, (t) => t.amount))}</small></button>` +
        keys.filter((x) => catTotal(x.key) > 0 || selCats.has(x.key)).map((x) => `<button class="chip ${selCats.has(x.key) ? 'on' : ''}" data-c="${esc(x.key)}">${esc(x.name)}<small>${eur(catTotal(x.key))}</small></button>`).join('');
      const list = selCats.size ? byType.filter((t) => selCats.has(inKey(t))) : byType;
      const spent = sum(list.filter((t) => t.group !== 'excess' && t.group !== 'income'), (t) => t.amount), set = sum(list.filter((t) => t.group === 'excess'), (t) => t.amount);
      const label = selCats.size ? [...selCats].map((s) => s.split('|')[1]).join(' + ') : selTypes.size ? [...selTypes].map((s) => GL[s]).join(' + ') : 'Everything';
      const names = [...selCats].map((s) => s.split('|')[1]);
      $('#txarea').innerHTML = `<div class="summary"><div><div class="muted small">Total spent · ${esc(label)}</div><div class="big">${eur(spent)}</div></div><div class="muted small">${list.length} transaction${list.length === 1 ? '' : 's'}${set ? ' · ' + eur(set) + ' set aside as excess' : ''}${selCats.size > 1 ? ' · ' + names.map((n, i) => `${esc(n)} ${eur(catTotal([...selCats][i]))}`).join(' · ') : ''}</div></div>` + txTable(list, { total: true, del: true });
      document.querySelectorAll('#typechips .chip').forEach((b) => b.onclick = () => { const t = b.dataset.t; if (!t) selTypes.clear(); else selTypes.has(t) ? selTypes.delete(t) : selTypes.add(t); draw(); });
      document.querySelectorAll('#chips .chip').forEach((b) => b.onclick = () => { const c = b.dataset.c; if (!c) selCats.clear(); else selCats.has(c) ? selCats.delete(c) : selCats.add(c); draw(); });
      wireRowButtons();
    };
    $('#q').oninput = draw; draw();
  }

  /* ---------- add / edit transaction dialog ---------- */
  const TYPES = ALLG.map((g) => [g.key, g.key === 'excess' ? 'Excess (savings, emergency fund, debt)' : g.label]);
  let editingId = null, editingIncome = null, lastType = 'flexible';
  const fillTypes = (editing) => { $('#fType').innerHTML = TYPES.map(([k, l]) => `<option value="${k}">${l}</option>`).join(''); };
  function fillCats(type, selectName) {
    const list = [...getGroup(D.months[month], type)];
    if (type === 'income') Object.keys(D.months).sort().reverse().forEach((k) => D.months[k].income.forEach((c) => { if (!list.some((x) => x.name.toLowerCase() === c.name.toLowerCase())) list.push(c); }));
    $('#fCat').innerHTML = list.map((c) => `<option>${esc(c.name)}</option>`).join('') + `<option value="__new">${type === 'income' ? '+ New income source…' : '+ New category…'}</option>`;
    if (selectName) $('#fCat').value = selectName;
    if (!$('#fCat').value) $('#fCat').selectedIndex = 0;
  }
  function onType() {
    const t = $('#fType').value, inc = t === 'income';
    $('#catWrap').hidden = false;
    $('#catWrap').firstChild.textContent = inc ? 'Income source' : 'Category';
    $('#fNameLabel').textContent = 'Description';
    $('#fName').placeholder = inc ? 'e.g. Weekly allowance' : 'e.g. Condis';
    fillCats(t);
    $('#newCatWrap').hidden = $('#fCat').value !== '__new';
    updJar();
  }
  // Income can come out of a sinking fund or goal jar (e.g. money used on a trip).
  document.getElementById('catWrap').insertAdjacentHTML('beforebegin', '<label id="jarWrap" hidden>Comes out of a jar?<select id="fJar"></select></label>');
  document.getElementById('fJar').addEventListener('change', () => updJar());
  function updJar() {
    const inc = $('#fType').value === 'income', j = inc ? $('#fJar').value : '';
    $('#jarWrap').hidden = !inc;
    if (j) { $('#catWrap').hidden = true; $('#newCatWrap').hidden = true; }
    else if (inc) { $('#catWrap').hidden = false; $('#newCatWrap').hidden = $('#fCat').value !== '__new'; }
  }
  function fillJars(sel) {
    $('#fJar').innerHTML = '<option value="">No, regular income</option>' + jarList().map(({ f, goal }) => `<option value="${esc(f.id)}"${sel === f.id ? ' selected' : ''}>${esc(f.name)}${goal ? ' (goal)' : ''}</option>`).join('');
  }
  function resetDialogFields() { $('#typeWrap').hidden = false; $('#dateWrap').hidden = false; $('#planWrap').hidden = true; $('#amtLabel').textContent = 'Amount (€)'; editingIncome = null; editingId = null; $('#formerr').textContent = ''; }
  function openDialog(tx) {
    if (tx && tx.type === 'click') tx = null; // click event
    resetDialogFields(); fillTypes(!!tx);
    editingId = tx ? tx.id : null;
    $('#dlgTitle').textContent = tx ? 'Edit transaction' : 'Add transaction';
    $('#fDate').value = (today().slice(0, 7) === month ? today() : month + '-01');
    $('#fName').value = ''; $('#fAmount').value = ''; $('#fNewCat').value = '';
    $('#fType').value = tx ? tx.group : lastType; onType();
    if (tx) { $('#fDate').value = tx.date || month + '-01'; $('#fName').value = tx.name; $('#fAmount').value = tx.amount.toFixed(2).replace('.', ','); fillCats(tx.group, tx.category); $('#newCatWrap').hidden = true; }
    $('#saveNote').textContent = status === 'unsupported' ? 'This browser cannot write the file directly: changes are held here until you download data.js.' : '';
    fillJars(tx && tx.fund); updJar();
    $('#dlg').showModal(); $('#fName').focus();
  }
  const num = (s) => Math.round(parseFloat(String(s || '0').replace(/\s/g, '').replace(',', '.')) * 100) / 100;
  async function submitForm(e) {
    e.preventDefault();
    const type = $('#fType').value, name = cap($('#fName').value), date = $('#fDate').value, amount = num($('#fAmount').value);
    const jarId = type === 'income' ? $('#fJar').value : '', jar = jarList().find((x) => x.f.id === jarId);
    const category = jar ? `From ${jar.f.name}` : $('#fCat').value === '__new' ? cap($('#fNewCat').value) : $('#fCat').value;
    const err = !name ? 'Please add a description.' : !/^\d{4}-\d{2}-\d{2}$/.test(date) ? 'Please pick a date.' : !(amount > 0) ? 'Please enter an amount above zero.' : !category ? 'Please choose or name a ' + (type === 'income' ? 'income source.' : 'category.') : '';
    if (err) { $('#formerr').textContent = err; return; }
    if (!(await ensureWritable())) return;
    const op = { id: editingId || newId(), type, date, name, amount, category, ...(jar ? { fund: jar.f.id } : {}) };
    if (editingId) removeTxById(editingId);
    applyOp(op); await persist();
    $('#dlg').close(); month = date.slice(0, 7); lastType = type;
    toast(editingId ? `Updated: ${name}, ${eur(amount)}.` : `Added to ${type === 'income' ? 'income' : GL[type].toLowerCase() + 's'} · ${category}: ${name}, ${eur(amount)}.`); editingId = null; route();
  }

  /* ---------- budget editor ---------- */
  const BGROUPS = [['income', 'Income (expected)'], ['fixed', 'Fixed expenses'], ['sinking', 'Sinking funds'], ['flexible', 'Flexible expenses'], ['excess', 'Excess: money set aside']];
  const fmtIn = (n) => (n || 0).toFixed(2).replace('.', ',');
  const catHasTx = (g, name) => Object.values(D.months).some((m) => getGroup(m, g).some((c) => c.name.toLowerCase() === name.toLowerCase() && c.transactions.length));
  function bRow(g, id, name, planned, locked) {
    return `<div class="brow" data-g="${g}" data-id="${esc(id || '')}" data-orig="${esc(name || '')}">
      <input class="bn" type="text" value="${esc(name || '')}" placeholder="${g === 'income' ? 'e.g. Salary' : 'Category name'}" aria-label="Name" autocomplete="off">
      <input class="bp" type="text" inputmode="decimal" value="${fmtIn(planned)}" aria-label="Planned amount (€)" autocomplete="off">
      ${locked ? '<span class="blocked" title="Has entries, so it can\'t be removed here. Delete its entries first.">in use</span>' : '<button type="button" class="del brm" aria-label="Remove">×</button>'}</div>`;
  }
  function openBudgetEditor() {
    const m = D.months[month];
    $('#bTitle').textContent = 'Budget for ' + m.label;
    $('#bBody').innerHTML = BGROUPS.map(([g, label]) => {
      const rows = getGroup(m, g).map((c) => bRow(g, c.id, c.name, c.planned, g === 'income' ? c.transactions.length > 0 : catHasTx(g, c.name)));
      return `<div class="bsec" data-g="${g}"><div class="bhead"><span>${label}</span><span class="muted">planned €</span></div><div class="blist">${rows.join('')}</div><button type="button" class="ghost badd" data-g="${g}">+ Add ${g === 'income' ? 'income line' : 'category'}</button></div>`;
    }).join('');
    $('#bErr').textContent = '';
    const wire = (root) => {
      root.querySelectorAll('.brm').forEach((b) => b.onclick = () => b.closest('.brow').remove());
      root.querySelectorAll('.bp').forEach((i) => i.onfocus = () => i.select());
    };
    wire($('#bBody'));
    $('#bBody').querySelectorAll('.badd').forEach((b) => b.onclick = () => {
      const list = b.parentElement.querySelector('.blist'); list.insertAdjacentHTML('beforeend', bRow(b.dataset.g, '', '', 0, false));
      wire(list); list.lastElementChild.querySelector('.bn').focus();
    });
    $('#bdlg').showModal();
  }
  async function saveBudget(e) {
    e.preventDefault();
    const m = D.months[month], err = (t) => { $('#bErr').textContent = t; };
    const edits = [];
    for (const [g] of BGROUPS) {
      const rows = [...document.querySelectorAll(`#bBody .brow[data-g="${g}"]`)], seen = new Set();
      for (const r of rows) {
        const name = cap(r.querySelector('.bn').value), raw = r.querySelector('.bp').value, planned = num(raw);
        if (!name) { if (!r.dataset.id) continue; err('Every line needs a name.'); return; }
        if (!(planned >= 0)) { err(`Please enter a valid amount for “${name}”.`); return; }
        if (seen.has(name.toLowerCase())) { err(`“${name}” appears twice in the same section.`); return; }
        seen.add(name.toLowerCase());
        edits.push({ g, id: r.dataset.id, orig: r.dataset.orig, name, planned });
      }
    }
    if (!(await ensureWritable())) return;
    // categories
    ALLG.forEach((gr) => {
      const g = gr.key, rows = edits.filter((x) => x.g === g), kept = new Set();
      const list = getGroup(m, g);
      rows.forEach((x) => {
        let c = x.id && list.find((y) => y.id === x.id && y.name === x.orig);
        if (c) {
          if (c.name !== x.name) Object.values(D.months).forEach((mm) => getGroup(mm, g).forEach((y) => { if (y.name.toLowerCase() === x.orig.toLowerCase()) y.name = x.name; })); // rename everywhere
          c.planned = x.planned;
        } else {
          c = list.find((y) => y.name.toLowerCase() === x.name.toLowerCase());
          if (c) c.planned = x.planned; else list.push({ id: slug(x.name) + '-' + Math.random().toString(36).slice(2, 5), name: x.name, planned: x.planned, transactions: [] });
        }
        kept.add(x.name.toLowerCase());
      });
      // removed rows: drop everywhere, but only if they hold no entries in any month
      if (g === 'income') { m.income = m.income.filter((c) => kept.has(c.name.toLowerCase()) || c.transactions.length); return; } // income lines belong to one month
      list.filter((c) => !kept.has(c.name.toLowerCase()) && !catHasTx(g, c.name)).forEach((c) => Object.values(D.months).forEach((mm) => { const l = getGroup(mm, g); const i = l.findIndex((y) => y.name.toLowerCase() === c.name.toLowerCase()); if (i >= 0) l.splice(i, 1); }));
    });
    syncCategories();
    await persist(); $('#bdlg').close(); route(); toast(`Budget for ${m.label} saved.`);
  }
  const nextMonthKey = (k) => { const [y, mo] = k.split('-').map(Number); return mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, '0')}`; };
  async function createNextMonth() {
    const key = nextMonthKey(monthKeys().slice(-1)[0]);
    if (!(await ensureWritable())) return;
    ensureMonth(key); syncCategories(); await persist();
    month = key; location.hash = '#budget'; route(); toast(`${monthLabel(key)} created with last month's plan. Adjust it below.`); openBudgetEditor();
  }

  const CAL_COLORS = ['#53001d', '#e0344f', '#f0c94a', '#8fb573', '#9a6fa3', '#d9a3ab', '#3f6b78', '#c98a5a', '#7a2a42', '#b5667a', '#b5d18f', '#e8a23a', '#a8434f', '#6b4a5a', '#e07a5f', '#4a5d8f'];
  const calcCatOrder = () => { const out = []; Object.keys(D.months).sort().forEach((k) => GROUPS.filter((g) => g.key !== 'excess').forEach((g) => getGroup(D.months[k], g.key).forEach((c) => { if (!out.includes(c.name)) out.push(c.name); }))); return out; };
  let calSel = new Set(), calAnchor = null, calMonth = null, calClosed = new Set();
  const calColor = (n) => CAL_COLORS[calcCatOrder().indexOf(n) % CAL_COLORS.length];
  function scatterBubbles() {
    document.querySelectorAll('.calc .bubs').forEach((box) => {
      const W = box.clientWidth, H = box.clientHeight; if (W < 20 || H < 20) return;
      const bs = [...box.querySelectorAll('.bub')], k = Math.min(1, Math.min(W, H) * 0.36 / 20), placed = [];
      let seed = 0; const day = +box.closest('.calc').dataset.day.slice(8); seed = day * 9301 + 49297;
      const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
      bs.forEach((b) => {
        const r = Math.max(3, +b.dataset.r * k); b.style.width = b.style.height = r * 2 + 'px';
        let best = null;
        for (let i = 0; i < 60; i++) {
          const x = r + rnd() * Math.max(1, W - 2 * r), y = r + rnd() * Math.max(1, H - 2 * r);
          const clash = placed.reduce((m, p) => Math.max(m, p.r + r + 2 - Math.hypot(p.x - x, p.y - y)), -99);
          if (!best || clash < best.c) best = { x, y, c: clash }; if (clash <= 0) break;
        }
        placed.push({ x: best.x, y: best.y, r }); b.style.left = best.x - r + 'px'; b.style.top = best.y - r + 'px';
      });
    });
  }
  let scatterT;
  window.addEventListener('resize', () => { clearTimeout(scatterT); scatterT = setTimeout(scatterBubbles, 120); });
  function wireCalendar(m) {
    requestAnimationFrame(scatterBubbles);
    document.querySelectorAll('.calc.has').forEach((c) => c.addEventListener('click', () => { c.querySelectorAll('.bub').forEach((b, i) => { b.classList.remove('wob'); void b.offsetWidth; b.style.animationDelay = i * 40 + 'ms'; b.classList.add('wob'); }); }));
    if (calMonth !== month) { calSel = new Set(); calAnchor = null; calMonth = month; }
    const detail = $('#dayDetail'), tipText = 'Click a day to see its spending. Click several days to add them up, or shift-click to select a whole range (handy for a trip).';
    let focus = null;
    const drawLegend = () => {
      const monthTx = allTx(m).filter((t) => t.date && t.group !== 'excess'), src = calSel.size ? monthTx.filter((t) => calSel.has(t.date)) : monthTx;
      const rows = Object.entries(src.reduce((o, t) => ((o[t.category] = (o[t.category] || 0) + t.amount), o), {})).sort((a, b) => b[1] - a[1]);
      if (focus && !rows.some(([c]) => c === focus)) focus = null;
      const cap = calSel.size ? (calSel.size === 1 ? 'Categories on the selected day' : `Categories across the ${calSel.size} selected days`) : `Categories this month`;
      $('#legend').innerHTML = `<div class="legcap">${cap}</div>` + (rows.length ? rows.map(([c, v]) => `<button type="button" class="leg" data-cat="${esc(c)}"><i style="background:${calColor(c)}"></i>${esc(c)}<small>${eur(v)}</small></button>`).join('') : '<span class="muted small">Nothing spent on the selected days.</span>');
      const applyFocus = () => { document.querySelectorAll('.leg').forEach((x) => x.classList.toggle('off', !!focus && x.dataset.cat !== focus)); document.querySelectorAll('.bub').forEach((b) => b.classList.toggle('dim', !!focus && b.dataset.cat !== focus)); };
      document.querySelectorAll('.leg').forEach((l) => l.onclick = () => { focus = focus === l.dataset.cat ? null : l.dataset.cat; applyFocus(); });
      applyFocus();
    };
    const render = () => {
      drawLegend();
      document.querySelectorAll('.calc[data-day]').forEach((c) => c.classList.toggle('sel', calSel.has(c.dataset.day)));
      const dates = [...calSel].sort();
      if (!dates.length) { detail.innerHTML = `<div class="muted small" style="padding-top:14px">${tipText}</div>`; return; }
      const list = allTx(m).filter((t) => calSel.has(t.date) && t.group !== 'excess').sort((a, b) => a.date.localeCompare(b.date));
      const total = sum(list, (t) => t.amount), n = dates.length;
      const contiguous = dates.every((d, i) => i === 0 || (new Date(d) - new Date(dates[i - 1])) === 86400000);
      const label = n === 1 ? fmtLong(dates[0]) : `${n} days · ${contiguous ? `${fmtDate(dates[0])} – ${fmtDate(dates[n - 1])}` : 'selected days'}`;
      const cats = {}; list.forEach((t) => { cats[t.category] = (cats[t.category] || 0) + t.amount; });
      const catRows = Object.entries(cats).sort((a, b) => b[1] - a[1]).map(([c, v]) => `<div class="selcat"><span><i style="background:${calColor(c)}"></i>${esc(c)}</span><span>${eur(v)}<small>${total ? Math.round(v / total * 100) : 0}%</small></span></div>`).join('');
      const byDate = {}; list.forEach((t) => { (byDate[t.date] = byDate[t.date] || []).push(t); });
      const longDay = (d) => new Date(d + 'T00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });
      const groups = dates.map((d) => {
        const items = byDate[d] || [], dsum = sum(items, (t) => t.amount);
        return `<details class="daygrp" data-d="${d}" ${calClosed.has(d) ? '' : 'open'}><summary><span><span class="chev">›</span>${longDay(d)}</span><span class="dgs">${items.length ? `<small>${items.length} item${items.length === 1 ? '' : 's'}</small>` : ''}${eur(dsum)}</span></summary>
          ${items.length ? `<div class="tx">${items.map((t) => `<div><span><b>${esc(t.name)}</b> · ${esc(t.category)}</span><span>${eur(t.amount)} ${actBtns(t.id, t.name)}</span></div>`).join('')}</div>` : '<div class="muted small" style="padding:4px 0 10px 14px">Nothing spent.</div>'}</details>`;
      }).join('');
      detail.innerHTML = `<div class="sec"><span>${label}</span><span>${eur(total)}</span></div>
        <div class="selbar"><span class="muted small">${n > 1 ? `${eur(total / n)} per day on average · ` : ''}${list.length} transaction${list.length === 1 ? '' : 's'}</span><span class="selbtns">${n > 1 ? '<button type="button" class="ghost" id="selToggle">Hide all days</button>' : ''}<button type="button" class="ghost" id="selClear">Clear selection</button></span></div>
        ${catRows ? `<div class="selcats">${catRows}</div>` : ''}
        ${groups}`;
      $('#selClear').onclick = () => { calSel = new Set(); calAnchor = null; render(); };
      const syncToggle = () => { const t = $('#selToggle'); if (t) t.textContent = dates.every((d) => calClosed.has(d)) ? 'Show all days' : 'Hide all days'; };
      detail.querySelectorAll('details.daygrp').forEach((d) => d.addEventListener('toggle', () => { d.open ? calClosed.delete(d.dataset.d) : calClosed.add(d.dataset.d); syncToggle(); }));
      syncToggle();
      if ($('#selToggle')) $('#selToggle').onclick = () => { const allClosed = dates.every((d) => calClosed.has(d)); dates.forEach((d) => (allClosed ? calClosed.delete(d) : calClosed.add(d))); render(); };
      wireRowButtons();
    };
    document.querySelectorAll('.calc[data-day]').forEach((c) => c.onclick = (e) => {
      const iso = c.dataset.day;
      if (e.shiftKey && calAnchor) {
        const [a, b] = [calAnchor, iso].sort();
        document.querySelectorAll('.calc[data-day]').forEach((x) => { if (x.dataset.day >= a && x.dataset.day <= b) calSel.add(x.dataset.day); });
      } else { calSel.has(iso) ? calSel.delete(iso) : calSel.add(iso); calAnchor = iso; }
      render();
    });
    render();
  }

  /* ---------- shell ---------- */
  let lastSig = '';
  function route() {
    const keys = monthKeys();
    if (!D.months[month]) month = keys.slice(-1)[0];
    const id = (location.hash || '#overview').slice(1), v = views.find((x) => x[0] === id) || views[0];
    syncFunds();
    const m = D.months[month], k = calc(m);
    $('#nav').innerHTML = views.map((x) => `<a href="#${x[0]}" class="${x[0] === v[0] ? 'active' : ''}"><span class="ico">${icon(x[0])}</span><span class="lbl" data-short="${x[2] === 'Transactions' ? 'Entries' : x[2] === 'Sinking funds' ? 'Funds' : ''}">${x[2]}</span></a>`).join('');
    $('#eyebrow').textContent = v[2] === 'Overview' ? 'Your monthly ledger' : v[2];
    $('#title').innerHTML = v[0] === 'overview' ? '<b>BURGUNDY.</b> <span>Money with intention</span>' : esc(v[3]);
    let gr = $('#greet'); if (!gr) { gr = document.createElement('div'); gr.id = 'greet'; gr.className = 'greet'; $('#title').after(gr); }
    const hr = new Date().getHours();
    gr.textContent = v[0] !== 'overview' ? '' : hr >= 5 && hr < 12 ? 'Good morning.' : hr >= 12 && hr < 20 ? 'Good afternoon.' : hr >= 20 ? 'Good evening.' : 'Still up? The ledger is open.';
    gr.hidden = !gr.textContent;
    $('#monthLabel').textContent = m.label;
    const i = keys.indexOf(month);
    $('#prev').disabled = i <= 0; $('#next').disabled = false;
    const last = i >= keys.length - 1; $('#next').textContent = last ? '+' : '›'; $('#next').title = last ? 'Create next month' : 'Next month'; $('#next').setAttribute('aria-label', last ? 'Create next month' : 'Next month');
    if (!$('#updated').textContent.startsWith('Saved')) $('#updated').textContent = 'Updated ' + fmtLong(D.updated);
    const sig = id + '|' + month; $('#view').classList.toggle('enter', sig !== lastSig); lastSig = sig; // motion plays when you arrive somewhere, not on every save
    $('#view').innerHTML = V[v[0]](m, k);
    if (v[0] === 'transactions') wireTransactions(m); else if (v[0] === 'calendar') wireCalendar(m); else wireRowButtons();
    if (v[0] === 'budget') $('#editBudget').onclick = openBudgetEditor;
    if (v[0] === 'insights') {
      const draw = (mode) => { $('#donutbox').innerHTML = donut(spendParts(k, mode), mode === 'plan' ? 'Planned income' : 'Actual income', eur(mode === 'plan' ? k.incP : k.incA)); };
      draw('actual');
      document.querySelectorAll('#seg button').forEach((b) => b.onclick = () => { document.querySelectorAll('#seg button').forEach((x) => x.classList.toggle('on', x === b)); draw(b.dataset.m); });
    }
  }
  $('#prev').onclick = () => { const k = monthKeys(); month = k[k.indexOf(month) - 1]; route(); };
  $('#next').onclick = () => { const k = monthKeys(); if (k.indexOf(month) >= k.length - 1) { createNextMonth(); return; } month = k[k.indexOf(month) + 1]; route(); };
  $('#bForm').onsubmit = saveBudget;
  $('#bCancel').onclick = () => $('#bdlg').close();
  $('#addBtn').onclick = () => openDialog();
  $('#cancel').onclick = () => $('#dlg').close();
  $('#form').onsubmit = submitForm;
  $('#fType').onchange = onType;
  $('#fCat').onchange = () => { $('#newCatWrap').hidden = $('#fCat').value !== '__new'; if (!$('#newCatWrap').hidden) $('#fNewCat').focus(); };
  const setTheme = (dark) => { document.body.classList.toggle('dark', dark); $('#theme').textContent = dark ? 'Light mode' : 'Dark mode'; try { localStorage.setItem('bl-theme', dark ? 'dark' : 'light'); } catch (e) {} };
  $('#theme').onclick = () => setTheme(!document.body.classList.contains('dark'));
  try { setTheme(localStorage.getItem('bl-theme') === 'dark'); } catch (e) {}
  window.addEventListener('hashchange', route);
  route(); renderState(); restore();
})();
