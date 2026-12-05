(function () {
  if (document.body.dataset.page !== 'login') return;
  const f = document.getElementById('login-form'), msg = document.getElementById('msg'), pw = f.password, tg = document.getElementById('toggle-pw');
  document.getElementById('school').textContent = SMS.app.cfg.schoolName;
  const show = (t, c) => { msg.textContent = t; msg.className = 'msg ' + c; };
  if (!SMS.app.configured) show('Firebase is not set up yet. Fill in js/firebase-config.js (see FIREBASE-SETUP.md).', 'err');
  else SMS.fb.auth.onAuthStateChanged(u => { if (u) location.replace('dashboard.html'); }); // already signed in (works offline too)
  tg.addEventListener('click', () => { const hide = pw.type === 'password'; pw.type = hide ? 'text' : 'password'; tg.textContent = hide ? 'Hide' : 'Show'; });
  const friendly = code => ({ 'auth/network-request-failed': 'No internet connection. The first sign-in needs internet.', 'auth/too-many-requests': 'Too many attempts. Try again later.',
    'auth/invalid-email': 'Enter a valid email address.' }[code] || 'Incorrect email or password.');
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const u = f.username.value.trim(), p = pw.value;
    if (!u || !p) return show('Enter both email and password.', 'err');
    if (!SMS.app.configured) return show('Firebase is not set up yet.', 'err');
    show('Signing in…', 'ok');
    try { await SMS.app.login(u, p); show('Login successful. Redirecting…', 'ok'); location.href = 'dashboard.html'; }
    catch (err) { show(friendly(err.code), 'err'); }
  });
})();
