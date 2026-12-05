(function () {
  if (document.body.dataset.page !== 'fees' || !SMS.app.isLoggedIn()) return;
  const D = SMS.data, { h, $, modal, cedi, toast, fillSelect, buildForm } = SMS.ui, tb = $('#tbody'), TERMS = ['Term 1', 'Term 2', 'Term 3'];
  const form = buildForm([
    { name: 'studentId', label: 'Student', type: 'select', req: 1, options: D.list('students').map(s => ({ v: s.id, t: s.fullName + ' (' + s.admissionNo + ')' })) },
    { name: 'amount', label: 'Amount Paid (GH₵)', type: 'number', req: 1, positive: 1 },
    { name: 'date', label: 'Payment Date', type: 'date', req: 1 },
    { name: 'term', label: 'Academic Term', type: 'select', options: TERMS, req: 1 },
    { name: 'year', label: 'Academic Year', req: 1, ph: 'e.g. 2026/2027', pattern: /^\d{4}(\/\d{4})?$/, msg: 'Use 2026 or 2026/2027' },
    { name: 'method', label: 'Payment Method', type: 'select', options: ['Cash', 'Mobile Money', 'Bank Transfer', 'Cheque'], req: 1 }],
    save, 'Record payment', () => { form.reset(); showInfo(); });
  $('#form-host').append(form.el);
  form.inputs.studentId.addEventListener('change', showInfo);
  fillSelect($('#f-class'), D.classNames(), 'All classes'); fillSelect($('#f-term'), TERMS, 'All terms');
  ['search', 'f-class', 'f-term'].forEach(id => { $('#' + id).addEventListener(id === 'search' ? 'input' : 'change', render); });
  const stu = id => D.list('students').find(s => s.id === id);
  function showInfo() {
    const s = stu(form.inputs.studentId.value), c = s && D.list('classes').find(x => x.name === s.className);
    $('#student-info').textContent = s ? 'Admission No: ' + s.admissionNo + ' · Class: ' + s.className + (c && c.expectedFee ? ' · Expected fee per term: ' + cedi(c.expectedFee) : '')
      : (D.list('students').length ? 'Select a student to see details.' : 'Register a student first, then record fees.');
  }
  function save(v) {
    const s = stu(v.studentId); if (!s) throw new Error('Select a valid student.');
    let ref; do { ref = 'PAY-' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase(); } while (D.list('fees').some(f => f.reference === ref));
    D.add('fees', { studentId: s.id, snap: { fullName: s.fullName, admissionNo: s.admissionNo, className: s.className }, amount: parseFloat(v.amount), date: v.date, term: v.term, year: v.year, method: v.method, reference: ref });
    form.reset(); showInfo(); render(); toast('Payment recorded locally: ' + ref);
  }
  function render() {
    const all = D.list('fees'), q = $('#search').value.trim().toLowerCase(), c = $('#f-class').value, t = $('#f-term').value;
    // Live student record if it still exists; otherwise the snapshot saved with the payment.
    const rows = all.map(f => ({ f, s: stu(f.studentId) || f.snap }))
      .filter(({ f, s }) => (!c || s.className === c) && (!t || f.term === t) && (!q || (s.fullName + ' ' + s.admissionNo).toLowerCase().includes(q)))
      .sort((a, b) => b.f.createdAt - a.f.createdAt);
    $('#total').textContent = cedi(all.reduce((n, f) => n + f.amount, 0));
    $('#shown').textContent = cedi(rows.reduce((n, r) => n + r.f.amount, 0));
    tb.replaceChildren();
    const btn = (l, fn, cls = '') => h('button', { class: 'btn btn-sm btn-ghost ' + cls, onclick: fn }, l);
    rows.forEach(({ f, s }) => tb.append(h('tr', {},
      [f.reference, s.fullName + ' (' + s.admissionNo + ')', s.className, f.term + ' ' + f.year, cedi(f.amount), f.date, f.method].map(v => h('td', {}, v)),
      h('td', {}, h('div', { class: 'actions' }, btn('Receipt', () => receipt(f, s)), btn('History', () => history(f.studentId, s)), btn('Delete', () => del(f), 'danger'))))));
    $('#empty').hidden = rows.length > 0;
  }
  function receipt(f, s) {
    const rows = [['Reference', f.reference], ['Student', s.fullName], ['Admission No.', s.admissionNo], ['Class', s.className], ['Term / Year', f.term + ' ' + f.year], ['Method', f.method], ['Date', f.date], ['Amount', cedi(f.amount)]];
    const slot = h('div', { class: 'no-print', style: 'margin-top:8px' });
    modal('Payment Receipt', h('div', { class: 'receipt' }, h('p', { class: 'muted' }, SMS.app.cfg.schoolName + ' · recorded locally; not a payment gateway confirmation'),
      h('dl', { class: 'details' }, rows.map(r => [h('dt', {}, r[0]), h('dd', {}, r[1])])), h('button', { class: 'btn no-print', onclick: () => receiptPdf(f, s, slot) }, 'Save receipt as PDF'), slot));
  }
  function receiptPdf(f, s, slot) { // real PDF file instead of window.print(), which fails in Android WebView apps
    try {
      const p = SMS.ui.pdfPage(), school = SMS.app.cfg.schoolName;
      p.C(60, school, 16, 1); p.C(82, 'Payment Receipt', 12, 1); p.L(40, 92, 555, 92);
      [['Reference', f.reference], ['Student', s.fullName], ['Admission No.', s.admissionNo], ['Class', s.className], ['Term / Year', f.term + ' ' + f.year], ['Payment method', f.method], ['Date', f.date], ['Amount paid', cedi(f.amount).replace('GH₵', 'GHS')]]
        .forEach((r, i) => { p.T(60, 130 + i * 24, r[0] + ':', 11, 1); p.T(180, 130 + i * 24, r[1], 11); });
      p.T(60, 350, 'Recorded locally. This is not a payment gateway confirmation.', 9);
      SMS.ui.deliverPdf(p.build(), 'Receipt-' + f.reference, slot);
    } catch (e) { toast('Could not create the PDF: ' + e.message, 'err'); }
  }
  function history(id, s) {
    const pays = D.list('fees').filter(f => f.studentId === id), cls = D.list('classes').find(c => c.name === s.className), exp = cls ? cls.expectedFee : 0, g = {};
    pays.forEach(f => { const k = f.term + ' ' + f.year; g[k] = (g[k] || 0) + f.amount; });
    modal('Payment history', h('div', {}, h('p', {}, s.fullName + ' · ' + s.className),
      pays.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'table' }, h('tbody', {}, Object.entries(g).map(([k, v]) =>
        h('tr', {}, h('td', {}, k), h('td', {}, 'Paid ' + cedi(v)), h('td', {}, exp ? 'Outstanding ' + cedi(Math.max(exp - v, 0)) : 'Expected fee not set'))))))
        : h('p', {}, 'No payments recorded.')));
  }
  function del(f) {
    if (!confirm('Delete payment ' + f.reference + '? This cannot be undone.')) return;
    try { D.remove('fees', f.id); render(); toast('Payment deleted'); } catch (e) { toast(e.message, 'err'); }
  }
  showInfo(); render();
})();
