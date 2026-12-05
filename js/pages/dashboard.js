(function () {
  if (document.body.dataset.page !== 'dashboard' || !SMS.app.isLoggedIn()) return;
  const D = SMS.data, { h, $, cedi } = SMS.ui, students = D.list('students');
  // Every number comes from saved records.
  $('#stat-students').textContent = students.length;
  $('#stat-teachers').textContent = D.list('teachers').length;
  $('#stat-classes').textContent = D.list('classes').length;
  $('#stat-fees').textContent = cedi(D.list('fees').reduce((n, f) => n + f.amount, 0));
  const recent = [...students].sort((a, b) => b.createdAt - a.createdAt).slice(0, 5);
  recent.forEach(s => $('#recent-body').append(h('tr', {}, [s.admissionNo, s.fullName, s.className, s.gender, s.status].map(v => h('td', {}, v)))));
  $('#recent-empty').hidden = recent.length > 0;
  const old = D.legacy(); // one-time move of data saved by the old LocalStorage version
  if (old) { $('#migrate-card').hidden = false; $('#migrate-btn').addEventListener('click', () => { const n = D.importLegacy(old); SMS.ui.toast(n + ' records uploaded'); setTimeout(() => location.reload(), 1500); }); }
})();
