(function () {
  // admin.html can open this page as a preview of changes that aren't saved yet.
  let S = window.SITE;
  if (/[?&]preview\b/.test(location.search)) {
    try { S = JSON.parse(localStorage.getItem('draft')) || S; } catch (e) {}
    document.title = 'Preview: ' + document.title;
  }
  const $ = (id) => document.getElementById(id);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  // Builds elements with textContent only, so nothing from GitHub is ever treated as HTML.
  function el(tag, props = {}, ...kids) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (k.startsWith('--')) node.style.setProperty(k, v);
      else node.setAttribute(k, v);
    }
    node.append(...kids);
    return node;
  }
  const isWeb = (u) => /^https?:\/\//i.test(u || '');
  const outLink = (text, href) => el('a', { href, target: '_blank', rel: 'noopener', text });

  /* ---------- once something scrolls into view ---------- */
  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.remove('wait'); seen.unobserve(e.target); }
  }, { threshold: 0.2 });
  const revealLater = (node) => { if (!still.matches) { node.classList.add('wait'); seen.observe(node); } };

  /* ---------- nav and theme ---------- */
  const nav = $('nav'), root = document.documentElement, themeBtn = $('theme');
  const navLinks = [...nav.querySelectorAll('nav a')];
  const spy = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const a = navLinks.find((l) => l.hash === '#' + e.target.id);
      if (e.isIntersecting) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    }
  }, { rootMargin: '-45% 0px -54%' });
  navLinks.forEach((a) => spy.observe(document.querySelector(a.hash)));

  function tint() { document.querySelector('meta[name="theme-color"]').content = root.dataset.theme === 'dark' ? '#05070B' : '#E6ECF2'; }
  function setTheme(t) {
    root.dataset.theme = t;
    try { localStorage.setItem('theme', t); } catch (e) {}
    label(); tint();
  }
  const label = () => themeBtn.setAttribute('aria-label', `Switch to ${root.dataset.theme === 'dark' ? 'light' : 'dark'} mode`);
  themeBtn.addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    if (!document.startViewTransition || still.matches) return setTheme(next);
    const b = themeBtn.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(() => setTheme(next)).ready.then(() => {
      root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 650, easing: 'cubic-bezier(.6, 0, .2, 1)', pseudoElement: '::view-transition-new(root)' });
    }).catch(() => {});
  });
  label(); tint();

  /* ---------- resume ---------- */
  const R = S.resume || {};
  if (/^[\w .()-]+\.pdf$/i.test(R.file || '')) document.querySelectorAll('[data-resume]').forEach((a) => { a.href = R.file; a.hidden = false; });
  $('resumeSummary').textContent = R.summary || '';
  const resumeRow = (x) => el('li', {},
    el('b', {}, isWeb(x.link) ? outLink(x.title, x.link) : x.title),
    ...[x.place, x.when, x.note].filter(Boolean).map((t) => el('span', { text: t })));
  $('education').append(...(R.education || []).map(resumeRow));
  $('certs').append(...(R.certifications || []).map(resumeRow));

  /* ---------- pinned projects ---------- */
  const slug = (t) => 'p-' + t.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const pic = (src, alt, cls = '') => el('img', { src, alt, class: cls, loading: 'lazy' });
  function projectLinks(p) {
    const row = el('p', { class: 'links' });
    if (isWeb(p.live)) row.append(outLink('Open it', p.live));
    if (isWeb(p.code)) row.append(outLink('Read the code', p.code));
    return row.childNodes.length ? [row] : [];
  }
  const pinned = S.projects.filter((p) => p.pinned);
  // Each pinned project is one stop on the flight. The planet sits on the other side from the words.
  pinned.forEach((p, i) => {
    const demo = p.demo && document.querySelector(`[data-demo="${CSS.escape(p.demo)}"]`);
    const panel = el('div', { class: 'panel' }, el('h3', { text: p.title }), el('p', { class: 'lead', text: p.text }));
    if (p.details) panel.append(el('p', { text: p.details }));
    if (p.skills.length) panel.append(el('p', { class: 'stack', text: p.skills.join(', ') }));
    panel.append(...projectLinks(p));
    if (p.image) panel.append(el('div', { class: 'shot' }, pic(p.image, `Screenshot of ${p.title}`, p.imageDark ? 'on-light' : ''),
      ...(p.imageDark ? [pic(p.imageDark, `Screenshot of ${p.title} in dark mode`, 'on-dark')] : [])));
    if (demo) panel.append(demo);
    $('projects').append(el('article', { class: `stop ${i % 2 ? 'right' : 'left'}`, id: slug(p.title) }, panel));
  });

  /* ============================================================
     Book Exchange: college matching, ported from college_matching.py
     ============================================================ */
  const ABBR = { univ: 'university', uni: 'university', varsity: 'university', clg: 'college', coll: 'college', col: 'college', inst: 'institute', instt: 'institute', tech: 'technology', engg: 'engineering', eng: 'engineering', mgmt: 'management', sci: 'science', govt: 'government', natl: 'national', intl: 'international' };
  const STOP = new Set(['of', 'the', 'and', 'for', 'at', 'in']);
  const GENERIC = ['university', 'college', 'institute', 'technology', 'technological', 'science', 'sciences', 'school', 'academy', 'education', 'higher'];
  const normalize = (s) => s.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const tokens = (s) => normalize(s).split(' ').filter(Boolean).map((w) => Object.hasOwn(ABBR, w) ? ABBR[w] : w).filter((w) => !STOP.has(w));
  const matchKey = (s) => tokens(s).sort().join(' ');

  // Same result as Python's difflib.SequenceMatcher(None, a, b).ratio() for short strings
  function ratio(a, b) {
    function matched(alo, ahi, blo, bhi) {
      let bi = alo, bj = blo, size = 0, prev = {};
      for (let i = alo; i < ahi; i++) {
        const row = {};
        for (let j = blo; j < bhi; j++) if (a[i] === b[j]) {
          const k = row[j] = (prev[j - 1] || 0) + 1;
          if (k > size) { bi = i - k + 1; bj = j - k + 1; size = k; }
        }
        prev = row;
      }
      return size ? size + matched(alo, bi, blo, bj) + matched(bi + size, ahi, bj + size, bhi) : 0;
    }
    return a.length + b.length ? (2 * matched(0, a.length, 0, b.length)) / (a.length + b.length) : 1;
  }
  const genericCache = new Map();
  const isGeneric = (w) => {
    if (!genericCache.has(w)) genericCache.set(w, GENERIC.includes(w) || GENERIC.some((g) => ratio(w, g) >= 0.85));
    return genericCache.get(w);
  };
  const distinctive = (key) => key.split(' ').filter((w) => !isGeneric(w)).join(' ');
  function similarity(a, b) {
    const ka = matchKey(a), kb = matchKey(b);
    if (!ka || !kb) return 0;
    if (ka === kb) return 1;
    const compact = normalize(a).replace(/ /g, '');
    if (compact.length >= 2 && compact === tokens(b).map((w) => w[0]).join('')) return 0.95;
    const da = distinctive(ka), db = distinctive(kb);
    return da && db ? ratio(da, db) : ratio(ka, kb);
  }
  function searchColleges(query, limit = 10) {
    const q = normalize(query);
    if (!q) return [];
    const best = new Map();
    const bump = (id, rank, why) => { if (!best.has(id) || rank < best.get(id).rank) best.set(id, { rank, why }); };
    COLLEGES.forEach(([name, , aliases], id) => {
      [name, ...aliases].forEach((raw, k) => {
        const s = normalize(raw), what = k ? `also known as ${raw}` : 'name';
        if (s === q) bump(id, 0, k ? `known as ${raw}` : 'exact name');
        else if (s.startsWith(q)) bump(id, 1, k ? what : 'starts the same');
        else if (q.length >= 3 && s.includes(q)) bump(id, 2, k ? what : 'contains it');
      });
    });
    if (q.length >= 4 && best.size < limit) {
      COLLEGES.map(([name, , aliases], id) => [id, Math.max(...[name, ...aliases].map((x) => similarity(query, x)))])
        .filter(([, s]) => s >= 0.75).sort((a, b) => b[1] - a[1]).slice(0, limit)
        .forEach(([id], i) => bump(id, 3 + i / 100, 'similar name'));
    }
    return [...best].sort((a, b) => a[1].rank - b[1].rank || (COLLEGES[a[0]][0] < COLLEGES[b[0]][0] ? -1 : 1))
      .slice(0, limit).map(([id, m]) => ({ name: COLLEGES[id][0], city: COLLEGES[id][1], why: m.why }));
  }
  window.searchColleges = searchColleges;

  const college = $('college');
  function showMatches() {
    const hits = searchColleges(college.value).slice(0, 4);
    $('matches').replaceChildren(...(hits.length
      ? hits.map((h) => el('li', {}, el('b', { text: h.name }), el('span', { text: h.why })))
      : [el('li', { class: 'none', text: college.value.trim() ? 'No match. In the app, you could add this college.' : 'Start typing a college name.' })]));
  }
  college.addEventListener('input', showMatches);
  ['DU', 'univeristy of delhi', 'jamia', 'bombay iit'].forEach((q) => {
    const b = el('button', { type: 'button', text: q });
    b.addEventListener('click', () => { college.value = q; showMatches(); });
    $('tries').append(b);
  });
  showMatches();

  /* ---------- Book Exchange: sliding window rate limit ---------- */
  const MAX = 5, SPAN = 10000, hits = [];
  const win = $('window'), sendOut = $('sendOut');
  let limiterTimer = 0;
  $('send').addEventListener('click', () => {
    const now = performance.now();
    while (hits.length && now - hits[0] > SPAN) hits.shift();
    const ok = hits.length < MAX;
    if (ok) hits.push(now);
    const bar = el('i', { class: ok ? '' : 'no' });
    win.append(bar);
    const go = bar.animate({ transform: ['translateX(0)', `translateX(${-win.clientWidth}px)`] }, { duration: SPAN });
    go.onfinish = () => bar.remove();
    if (win.children.length > 60) win.firstChild.remove();
    say();
    clearInterval(limiterTimer);
    limiterTimer = setInterval(say, 250);
  });
  function say() {
    const now = performance.now();
    while (hits.length && now - hits[0] > SPAN) hits.shift();
    const text = !hits.length ? 'Ready'
      : hits.length < MAX ? `Sent. ${MAX - hits.length} left`
      : `429 Too Many Requests. Try again in ${Math.ceil((SPAN - (now - hits[0])) / 1000)}s`;
    if (sendOut.textContent !== text) sendOut.textContent = text;
    if (!hits.length) clearInterval(limiterTimer);
  }

  /* ---------- Work Done Tracker ---------- */
  let minutes = 270, step = 30;
  const DAY = 1440;
  const hoursText = (m) => (m / 60).toFixed(1).replace(/\.0$/, '') + 'h';
  const stepText = (m) => (m === 30 ? '30 mins' : hoursText(m));
  for (let i = 0; i < 48; i++) $('day').append(el('i'));
  [30, 60, 90, 120, 180, 240].forEach((m) => $('step').append(el('option', { value: m, text: stepText(m) })));
  function showHours() {
    $('hours').textContent = hoursText(minutes);
    [...$('day').children].forEach((c, i) => c.classList.toggle('on', i < minutes / 30));
    $('plus').textContent = '+' + stepText(step);
    $('minus').textContent = '−' + stepText(step);
    $('plus').disabled = minutes >= DAY;
    $('minus').disabled = minutes <= 0;
    Space.setHours(minutes); // the ring round its planet has 48 half-hour blocks
  }
  const add = (d) => { minutes = Math.max(0, Math.min(DAY, minutes + d)); showHours(); };
  $('plus').addEventListener('click', () => add(step));
  $('minus').addEventListener('click', () => add(-step));
  $('step').addEventListener('change', (e) => { step = +e.target.value; showHours(); });
  showHours();

  /* ---------- Aurelia: one config, one site ---------- */
  const cafe = $('cafe');
  [['Copper', '#A85C38'], ['Forest', '#2F6B4F'], ['Plum', '#7A3B69'], ['Harbour', '#2A6496'], ['Brick', '#B23A34']].forEach(([name, c], i) => {
    const r = el('input', { type: 'radio', name: 'accent', value: c, 'aria-label': name });
    r.checked = i === 0;
    $('swatches').append(el('label', { '--c': c, title: name }, r));
  });
  function showCafe() {
    const name = $('cafeName').value.trim() || 'Your café';
    cafe.querySelectorAll('[data-name]').forEach((n) => { n.textContent = name; });
    cafe.style.setProperty('--acc', $('swatches').querySelector(':checked').value);
    Space.setAccent($('swatches').querySelector(':checked').value);
    $('config').querySelectorAll('[data-sec]').forEach((c) => { cafe.querySelector(`[data-show="${c.dataset.sec}"]`).hidden = !c.checked; });
  }
  $('config').addEventListener('input', showCafe);
  $('config').addEventListener('submit', (e) => e.preventDefault());
  showCafe();

  /* ---------- horizontal bars ---------- */
  const bar = (name, value, width, i, unit = '') =>
    el('div', { class: 'bar' }, el('span', { text: name }), el('i', { '--v': width, '--i': i }), el('b', { text: value + unit }));

  const lectures = [['Welcome', 96], ['Setup', 91], ['Components', 84], ['State', 79], ['Effects', 52], ['Routing', 47], ['Deploying', 41]];
  let worst = 1;
  lectures.forEach((l, i) => { if (i && lectures[i - 1][1] - l[1] > lectures[worst - 1][1] - lectures[worst][1]) worst = i; });
  $('drop').append(...lectures.map(([n, v], i) => bar(n, v, v, i, '%')));
  $('drop').children[worst].classList.add('worst');
  $('dropNote').textContent = `The biggest drop is at “${lectures[worst][0]}”, down ${lectures[worst - 1][1] - lectures[worst][1]} points. That’s the lecture to fix.`;
  revealLater($('drop'));

  /* ---------- projects that aren't pinned, plus GitHub repos tagged "portfolio" ---------- */
  function projectCard(p) {
    const card = el('article', { id: slug(p.title) });
    if (p.image) card.append(pic(p.image, `Screenshot of ${p.title}`));
    card.append(el('h4', {}, p.title + ' ', el('span', { text: p.year || '' })), el('p', { text: p.text || '' }));
    if (p.skills.length) card.append(el('p', { class: 'stack', text: p.skills.join(', ') }));
    card.append(...projectLinks(p));
    return card;
  }
  const repoUrl = (u) => (u || '').toLowerCase().replace(/\/+$/, '');
  function showProjects(extra = []) {
    const known = new Set(S.projects.map((p) => repoUrl(p.code)));
    const all = [...extra.filter((p) => !known.has(repoUrl(p.code))), ...S.projects.filter((p) => !p.pinned)];
    $('more').replaceChildren(...all.map(projectCard));
    $('moreBlock').hidden = !all.length;
  }
  showProjects();

  /* ---------- GitHub: five top repositories, then everything ---------- */
  const niceDate = (d) => new Date(d).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
  const LANG = { JavaScript: '#E3B505', TypeScript: '#3178C6', Python: '#4B8BBE', HTML: '#E34C26', CSS: '#7A52B3', 'C++': '#F34B7D', Java: '#B07219' };
  const repoName = (r) => r.name.replace(/-/g, ' ');
  function describe(r) {
    const p = S.projects.find((x) => repoUrl(x.code) === repoUrl(r.html_url));
    return (r.description || (p && p.text) || 'No description yet').trim();
  }
  function showRepos(repos) {
    const chosen = (S.topRepos || []).map((n) => repos.find((r) => r.name === n)).filter(Boolean);
    const top = [...chosen, ...repos.filter((r) => !chosen.includes(r))].slice(0, 5);
    $('topRepos').replaceChildren(...top.map((r) => el('li', {},
      el('b', {}, outLink(repoName(r), r.html_url)),
      el('p', { text: describe(r) }),
      el('p', { class: 'meta' },
        ...(r.language ? [el('span', { class: 'lang', '--c': LANG[r.language] || 'var(--muted)', text: r.language })] : []),
        ...(r.stargazers_count ? [el('span', { text: `${r.stargazers_count} star${r.stargazers_count === 1 ? '' : 's'}` })] : []),
        el('span', { text: 'Updated ' + niceDate(r.pushed_at) })))));
    $('repos').replaceChildren(...repos.map((r) => el('li', {}, el('a', { href: r.html_url, target: '_blank', rel: 'noopener' },
      el('b', { text: repoName(r) }),
      el('span', { text: describe(r) }),
      el('span', { text: r.language || '' }),
      el('span', { text: niceDate(r.pushed_at) })))));
    count = repos.length;
    allLabel();
  }
  let count = 0;
  const allLabel = () => { $('allRepos').textContent = $('repos').hidden ? `Show all ${count} repositories` : 'Hide the full list'; };
  $('allRepos').addEventListener('click', () => {
    $('repos').hidden = !$('repos').hidden;
    $('allRepos').setAttribute('aria-expanded', String(!$('repos').hidden));
    allLabel();
  });
  function useRepos(list, live) {
    const repos = list.filter((r) => !r.fork && isWeb(r.html_url)).sort((a, b) => (a.pushed_at < b.pushed_at ? 1 : -1));
    $('ghState').textContent = live ? 'Live from GitHub' : '';
    showRepos(repos);
    showProjects(repos.filter((r) => (r.topics || []).includes('portfolio')).map((r) => ({
      title: repoName(r), year: String(new Date(r.created_at).getFullYear()), text: r.description,
      skills: r.language ? [r.language] : [], live: r.homepage, code: r.html_url
    })));
  }
  useRepos(S.savedRepos, false);
  fetch(`https://api.github.com/users/${S.github}/repos?per_page=100&sort=pushed`)
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((list) => { if (Array.isArray(list) && list.length) useRepos(list, true); })
    .catch(() => {}); // the saved list is already showing

  /* ---------- LeetCode ---------- */
  // The daily job's numbers win, unless higher ones were typed in on the edit page.
  const solved = (x) => (x ? x.easy + x.medium + x.hard : 0);
  const L = solved(window.LEETCODE) >= solved(S.leetcode) ? window.LEETCODE : S.leetcode, total = L.easy + L.medium + L.hard;
  $('lcTotal').textContent = total;
  [['easy', 'var(--easy)'], ['medium', 'var(--sun)'], ['hard', 'var(--hard)']].forEach(([k, c]) => $('legend').append(el('span', { '--c': c, text: `${L[k]} ${k}` })));
  const top = Math.max(...Object.values(L.topics));
  $('topics').append(...Object.entries(L.topics).map(([n, v], i) => bar(n, v, (v / top) * 100, i)));
  revealLater($('topics'));
  $('lcNote').textContent = `A problem can count towards several topics. Longest streak: ${L.streak} days. Updated ${L.updated}.`;

  /* ---------- linked list, line by line ---------- */
  const CODE = ['ListNode* reverse(ListNode* head) {', '  ListNode *prev = nullptr, *curr = head;', '  while (curr) {', '    ListNode* next = curr->next;', '    curr->next = prev;', '    prev = curr;', '    curr = next;', '  }', '  return prev;', '}'];
  $('code').append(...CODE.map((line) => el('span', { text: line })));
  const N = 5, NS = 'http://www.w3.org/2000/svg', ll = $('ll'), X = (i) => 40 + i * 108;
  const s = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text) e.textContent = text; ll.append(e); return e; };
  const nodes = [], arrows = [], ptrs = {};
  for (let i = 0; i < N; i++) {
    const g = s('g', {});
    g.append(s('rect', { x: X(i), y: 44, width: 56, height: 48, rx: 4 }), s('text', { x: X(i) + 28, y: 75 }, String(i + 1)));
    nodes.push(g);
    if (i < N - 1) arrows.push(s('path', { class: 'arrow', d: `M${X(i) + 62} 68h40m-9 -8l9 8l-9 8` }));
  }
  [['prev', 122], ['curr', 28], ['next', 144]].forEach(([k, y]) => { ptrs[k] = s('text', { class: 'ptr', x: 0, y }, k); });
  let st, playing = 0;
  function drawList() {
    [...$('code').children].forEach((c, i) => c.classList.toggle('now', i === st.line));
    nodes.forEach((g, i) => g.classList.toggle('cur', i === st.curr));
    // Arrow i links node i to i+1. Flipped once node i+1 points back at node i.
    arrows.forEach((a, i) => {
      a.classList.toggle('flip', st.done > i + 1);
      a.classList.toggle('off', st.done === i + 1);
    });
    for (const k in ptrs) {
      const v = st[k];
      const shown = v !== null && v >= 0 && v < N;
      ptrs[k].style.opacity = shown ? 1 : 0;
      if (shown) ptrs[k].style.transform = `translateX(${X(v) + 28}px)`;
    }
    $('llStep').disabled = st.line === 8;
  }
  function resetList() { stop(); st = { line: 1, prev: null, curr: 0, next: null, done: 0 }; drawList(); }
  function stepList() {
    const L2 = st.line;
    if (L2 === 8) return false;
    if (L2 === 1) st.line = 2;
    else if (L2 === 2) { if (st.curr < N) { st.line = 3; st.next = st.curr + 1; } else st.line = 8; }
    else if (L2 === 3) { st.line = 4; st.done = st.curr + 1; }
    else if (L2 === 4) { st.line = 5; st.prev = st.curr; }
    else if (L2 === 5) { st.line = 6; st.curr = st.next; }
    else if (L2 === 6) st.line = 2;
    drawList();
    return st.line !== 8;
  }
  function stop() { clearInterval(playing); playing = 0; $('llPlay').textContent = 'Play'; }
  $('llStep').addEventListener('click', () => { stop(); stepList(); });
  $('llReset').addEventListener('click', resetList);
  $('llPlay').addEventListener('click', () => {
    if (playing) return stop();
    if (st.line === 8) resetList();
    $('llPlay').textContent = 'Pause';
    playing = setInterval(() => { if (!stepList()) stop(); }, 480);
  });
  resetList();

  /* ---------- skills ---------- */
  // A skill's proof is every project that lists it, so adding a project updates this by itself.
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();
  const usesOf = (name) => [
    ...S.projects.filter((p) => [...p.skills, ...(p.also || [])].some((s) => same(s, name))).map((p) => ({ label: p.title, link: '#' + slug(p.title) })),
    ...((S.skillProof || {})[name] || [])];
  let picked = null;
  function pick(btn, name, uses) {
    if (picked) picked.setAttribute('aria-pressed', 'false');
    picked = btn; btn.setAttribute('aria-pressed', 'true');
    const n = [...document.querySelectorAll('.skill-group button')].indexOf(btn);
    Space.lit = uses.map((_, k) => (n * 5 + k * 7) % 34); Space.wake && Space.wake();
    const items = uses.map((u) => el('li', {}, isWeb(u.link) ? outLink(u.label, u.link) : u.link ? el('a', { href: u.link, text: u.label }) : u.label));
    $('proof').replaceChildren(el('h3', { class: 'sub', text: name }), el('ul', {}, ...items));
  }
  for (const [group, skills] of Object.entries(S.skills)) {
    const row = el('div');
    for (const name of skills) {
      const uses = usesOf(name);
      const b = el('button', { type: 'button', 'aria-pressed': 'false', text: name });
      b.addEventListener('click', () => pick(b, name, uses));
      row.append(b);
      if (name === 'FastAPI' || !picked) pick(b, name, uses);
    }
    $('skillGroups').append(el('div', { class: 'skill-group' }, el('p', { text: group }), row));
  }
  /* ---------- the flight: one world for each part of the page ---------- */
  if (Space.ok) {
    root.classList.add('gl');
    const others = S.projects.filter((p) => !p.pinned).map((p) => p.title);
    const side = (id) => ($(id).classList.contains('right') ? -1 : 1);
    Space.build([
      { kind: 'hero', el: $('hero') },
      ...pinned.map((p) => ({ kind: 'project', el: $(slug(p.title)), project: p, side: side(slug(p.title)) })),
      ...(others.length ? [{ kind: 'moons', el: $('moreBlock'), names: others, name: 'More projects', side: side('moreBlock') }] : []),
      { kind: 'station', el: $('github'), name: 'GitHub', side: side('github') },
      { kind: 'asteroids', el: $('dsa'), name: 'LeetCode asteroids' },
      { kind: 'stars', el: $('skills'), name: 'Skills' },
      { kind: 'open', el: $('resume'), name: 'Resume' },
      { kind: 'hole', el: $('contact'), name: 'Contact', side: 1 }
    ], [L.easy, L.medium, L.hard]);
    showHours(); showCafe();
  }
  $('learning').append(...S.learning.map((x) => el('li', {}, el('b', { text: x.title }), x.text)));
  $('path').style.setProperty('--n', S.path.length);
  $('path').append(...S.path.map((p, i) => el('li', { '--i': i }, el('time', { text: p.when }), el('b', { text: p.title }), el('p', { text: p.text }))));

  /* ---------- copy email ---------- */
  $('copy').addEventListener('click', async () => {
    const b = $('copy');
    try { await navigator.clipboard.writeText('divya.1000xdev@gmail.com'); b.textContent = 'Copied'; }
    catch (e) { b.textContent = 'Press and hold the address to copy'; }
    setTimeout(() => { b.textContent = 'Copy email'; }, 2200);
  });
  if (Space.ok) Space.start();
})();
