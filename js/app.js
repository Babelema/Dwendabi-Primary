// Shared setup: Firebase Auth session, data loading, and the page shell (sidebar, header, mobile menu).
// Real security is enforced by Firebase Auth + Firestore security rules (see FIREBASE-SETUP.md), not by this front-end code.
window.SMS = window.SMS || {};
SMS.app = (function () {
  const cfg = { schoolName: 'Green Hills Basic School' }; // change school name here
  const root = document.body.dataset.root || '', page = document.body.dataset.page;
  const fc = SMS.firebaseConfig || {}, configured = !!(window.firebase && fc.apiKey && !/^PASTE/.test(fc.apiKey));
  if (configured) {
    firebase.initializeApp(fc);
    SMS.fb = { auth: firebase.auth(), db: firebase.firestore ? firebase.firestore() : null };
    if (SMS.fb.db) SMS.fb.db.enablePersistence({ synchronizeTabs: true }).catch(() => {}); // offline cache; ignore if unsupported
  }
  const isLoggedIn = () => !!(SMS.fb && SMS.fb.auth.currentUser);
  const login = (email, pw) => SMS.fb.auth.signInWithEmailAndPassword(email, pw);
  const logout = () => SMS.fb.auth.signOut().finally(() => { location.href = root + 'index.html'; });
  const loadScript = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.body.append(s); });
  function buildShell() {
    const { h } = SMS.ui;
    const links = [['dashboard', 'Dashboard', 'dashboard.html'], ['students', 'Students', 'pages/students.html'], ['teachers', 'Teachers', 'pages/teachers.html'], ['classes', 'Classes', 'pages/classes.html'], ['fees', 'Fees', 'pages/fees.html'], ['exams', 'Exams', 'pages/exams.html']];
    const nav = h('nav', { class: 'sidebar', id: 'sidebar' }, h('div', { class: 'brand' }, cfg.schoolName),
      links.map(l => h('a', { href: root + l[2], class: l[0] === page ? 'active' : '' }, l[1])),
      h('a', { href: '#', onclick: e => { e.preventDefault(); logout(); } }, 'Logout'));
    const bd = h('div', { class: 'backdrop', onclick: () => { nav.classList.remove('open'); bd.classList.remove('show'); } });
    const toggle = h('button', { class: 'btn btn-ghost menu-btn', 'aria-label': 'Toggle menu', onclick: () => { nav.classList.toggle('open'); bd.classList.toggle('show'); } }, '☰');
    const date = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const bar = h('header', { class: 'topbar' }, toggle,
      h('div', { class: 'grow' }, h('strong', {}, cfg.schoolName), h('div', { class: 'muted' }, 'Welcome back, Administrator · ' + date)),
      h('span', { class: 'badge' }, 'Administrator'), h('button', { class: 'btn btn-ghost', onclick: logout }, 'Logout'));
    document.body.prepend(h('div', { class: 'layout' }, nav, h('div', { class: 'main' }, bar, document.getElementById('content'))), bd);
  }
  if (page !== 'login') {
    const c = document.getElementById('content');
    if (!configured) { const p = document.createElement('p'); p.className = 'msg err'; p.textContent = 'Firebase is not set up. Fill in js/firebase-config.js (see FIREBASE-SETUP.md).'; c.prepend(p); }
    else {
      let booted = false;
      SMS.fb.auth.onAuthStateChanged(user => {
        if (!user) { location.replace(root + 'index.html'); return; }
        if (booted) return; booted = true;
        // Load data first, then build the shell and run this page's script so it always sees real records.
        SMS.data.init().then(() => { SMS.data.ensureClasses(); buildShell(); return loadScript(root + 'js/pages/' + page + '.js'); })
          .catch(e => { const p = document.createElement('p'); p.className = 'msg err'; p.textContent = 'Could not load data: ' + (e.message || e); c.prepend(p); });
      });
    }
  }
  return { cfg, configured, login, logout, isLoggedIn };
})();
