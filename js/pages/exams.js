(function () {
  if (document.body.dataset.page !== 'exams' || !SMS.app.isLoggedIn()) return;
  const D = SMS.data, { h, $, modal, toast, fillSelect } = SMS.ui;
  const SUBJECTS = ['English Language', 'Mathematics', 'Integrated Science', 'Social Studies', 'Religious and Moral Education', 'Computing', 'Creative Arts', 'Ghanaian Language', 'French'];
  const TERMS = ['Term 1', 'Term 2', 'Term 3'], CA_EACH = 10, EXAM_MAX = 100; // 3 CA tests x 10 = 30% ; exam marked out of 100 and scaled to 70%
  // Grading scale (1 = best, 9 = lowest). Edit here to match your school's policy.
  const GRADES = [[80, '1', 'Highest'], [70, '2', 'Higher'], [60, '3', 'High'], [55, '4', 'High Average'], [50, '5', 'Average'], [45, '6', 'Low Average'], [40, '7', 'Low'], [35, '8', 'Lower'], [0, '9', 'Lowest']];
  const grade = t => GRADES.find(g => t >= g[0]);
  const stu = id => D.list('students').find(s => s.id === id);
  const ord = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
  const sel = $('#student'), term = $('#term'), year = $('#year'), remarks = $('#remarks'), photo = $('#photo-prev'), file = $('#photo-file');
  const r1 = n => Math.round(n * 10) / 10;
  // Converts raw entries to weighted marks: CA = c1+c2+c3 (30%), exam = raw x 0.7 (70%). Older records fall back to stored ca/ex.
  const calc = v => { const ca = v.c1 === undefined ? r1((v.ca || 0) * 0.75) : r1(v.c1 + v.c2 + v.c3), ex = v.c1 === undefined ? r1((v.ex || 0) * 7 / 6) : r1(v.exam * 0.7); return { ca, ex, t: r1(ca + ex) }; };
  const sum = rec => r1(Object.values(rec.scores).reduce((a, v) => a + calc(v).t, 0));
  const avg = rec => sum(rec) / Object.keys(rec.scores).length;
  const find = () => D.list('exams').find(e => e.studentId === sel.value && e.term === term.value && e.year === year.value.trim());

  fillSelect(sel, D.list('students').map(s => ({ v: s.id, t: s.fullName + ' (' + s.admissionNo + ', ' + s.className + ')' })), 'Select student');
  fillSelect(term, TERMS, 'Select term'); fillSelect($('#f-class'), D.classNames(), 'All classes'); fillSelect($('#f-term'), TERMS, 'All terms');

  const rows = SUBJECTS.map(name => {
    const mk = (max, l) => h('input', { type: 'number', min: '0', max, step: '0.5', class: 'score-input', 'aria-label': name + ' ' + l });
    const c = [mk(CA_EACH, 'CA 1'), mk(CA_EACH, 'CA 2'), mk(CA_EACH, 'CA 3')], ex = mk(EXAM_MAX, 'exam');
    const caT = h('td', {}), exT = h('td', {}), tot = h('td', {}), gr = h('td', {}), r = { name, c, ex };
    r.upd = () => { // live calculation as marks are typed
      const all = [...c, ex];
      if (all.every(i => i.value === '')) { [caT, exT, tot, gr].forEach(t => { t.textContent = ''; }); return; }
      const v = calc({ c1: Number(c[0].value) || 0, c2: Number(c[1].value) || 0, c3: Number(c[2].value) || 0, exam: Number(ex.value) || 0 });
      caT.textContent = v.ca; exT.textContent = v.ex; tot.textContent = v.t; gr.textContent = v.t > 100 ? '—' : grade(v.t)[1] + ' (' + grade(v.t)[2] + ')';
    };
    [...c, ex].forEach(i => i.addEventListener('input', r.upd));
    $('#score-body').append(h('tr', {}, h('td', {}, name), c.map(i => h('td', {}, i)), caT, h('td', {}, ex), exT, tot, gr)); return r;
  });

  function showPhoto() {
    const s = stu(sel.value);
    $('#student-info').textContent = s ? 'Admission No: ' + s.admissionNo + ' · Class: ' + s.className : 'Select a student to begin.';
    if (s && s.passport) { photo.src = s.passport; photo.hidden = false; } else { photo.removeAttribute('src'); photo.hidden = true; }
  }
  // Load saved scores for the chosen student/term/year, or clear the grid.
  function load() {
    showPhoto(); const rec = find();
    rows.forEach(r => { const v = rec && rec.scores[r.name], ok = v && v.c1 !== undefined; r.c.forEach((i, k) => { i.value = ok ? v['c' + (k + 1)] : ''; i.classList.remove('bad'); }); r.ex.value = ok ? v.exam : ''; r.ex.classList.remove('bad'); r.upd(); });
    remarks.value = rec ? rec.remarks || '' : '';
  }
  [sel, term].forEach(e => e.addEventListener('change', load)); year.addEventListener('input', load);
  $('#clear').addEventListener('click', () => { sel.value = ''; term.value = ''; year.value = ''; load(); });

  file.addEventListener('change', () => {
    const s = stu(sel.value), f = file.files[0]; if (!f) return;
    if (!s) { toast('Select a student first.', 'err'); file.value = ''; return; }
    if (!f.type.startsWith('image/')) { toast('Choose an image file.', 'err'); file.value = ''; return; }
    const img = new Image(), url = URL.createObjectURL(f);
    img.onload = () => { // centre-crop to a small square so LocalStorage doesn't fill up
      const c = document.createElement('canvas'), side = Math.min(img.width, img.height); c.width = c.height = 240;
      c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 240, 240); URL.revokeObjectURL(url);
      try { D.update('students', s.id, { passport: c.toDataURL('image/jpeg', 0.8) }); showPhoto(); toast('Passport picture saved'); } catch (e) { toast(e.message, 'err'); }
      file.value = '';
    };
    img.onerror = () => toast('Could not read that image.', 'err'); img.src = url;
  });

  $('#save').addEventListener('click', () => {
    const s = stu(sel.value); if (!s) return toast('Select a student.', 'err');
    if (!term.value || !/^\d{4}(\/\d{4})?$/.test(year.value.trim())) return toast('Choose a term and enter a valid year, e.g. 2026/2027.', 'err');
    const scores = {}; let bad = false;
    rows.forEach(r => {
      const inputs = [...r.c, r.ex]; inputs.forEach(i => i.classList.remove('bad'));
      if (inputs.every(i => i.value.trim() === '')) return; // subject not taken
      const n = inputs.map(i => Number(i.value.trim() || 0));
      inputs.forEach((i, k) => { if (isNaN(n[k]) || n[k] < 0 || n[k] > (k < 3 ? CA_EACH : EXAM_MAX)) { bad = true; i.classList.add('bad'); } });
      scores[r.name] = { c1: n[0], c2: n[1], c3: n[2], exam: n[3] };
    });
    if (bad) return toast('Each CA must be 0–' + CA_EACH + ' and the exam 0–' + EXAM_MAX + '.', 'err');
    if (!Object.keys(scores).length) return toast('Enter at least one subject score.', 'err');
    const data = { studentId: s.id, snap: { fullName: s.fullName, admissionNo: s.admissionNo, className: s.className }, term: term.value, year: year.value.trim(), scores, remarks: remarks.value.trim() };
    try { const old = find(); if (old) D.update('exams', old.id, data); else D.add('exams', data); toast(old ? 'Scores updated' : 'Scores saved'); render(); } catch (e) { toast(e.message, 'err'); }
  });

  function render() {
    const q = $('#search').value.trim().toLowerCase(), c = $('#f-class').value, t = $('#f-term').value, tb = $('#tbody');
    const list = D.list('exams').map(e => ({ e, s: stu(e.studentId) || e.snap }))
      .filter(({ e, s }) => (!c || s.className === c) && (!t || e.term === t) && (!q || (s.fullName + ' ' + s.admissionNo).toLowerCase().includes(q)))
      .sort((a, b) => b.e.createdAt - a.e.createdAt);
    tb.replaceChildren();
    const btn = (l, fn, cls = '') => h('button', { class: 'btn btn-sm btn-ghost ' + cls, onclick: fn }, l);
    list.forEach(({ e, s }) => tb.append(h('tr', {}, [s.fullName + ' (' + s.admissionNo + ')', s.className, e.term + ' ' + e.year, Object.keys(e.scores).length, avg(e).toFixed(1)].map(v => h('td', {}, v)),
      h('td', {}, h('div', { class: 'actions' }, btn('Report card', () => report(e)), btn('Edit', () => edit(e)), btn('Delete', () => del(e), 'danger'))))));
    $('#empty').hidden = list.length > 0;
  }
  function edit(e) { sel.value = e.studentId; term.value = e.term; year.value = e.year; load(); $('#student').scrollIntoView({ behavior: 'smooth' }); }
  function del(e) { if (!confirm('Delete these exam results?')) return; try { D.remove('exams', e.id); load(); render(); toast('Results deleted'); } catch (x) { toast(x.message, 'err'); } }

  function report(rec) {
    const s = stu(rec.studentId) || rec.snap, entries = Object.entries(rec.scores), total = sum(rec), a = avg(rec);
    const peers = D.list('exams').filter(e => e.term === rec.term && e.year === rec.year && (stu(e.studentId) || e.snap).className === s.className);
    const pos = peers.filter(p => sum(p) > total).length + 1;
    const slot = h('div', { class: 'no-print', style: 'margin-top:8px' });
    const body = h('div', { class: 'report' },
      h('h4', {}, SMS.app.cfg.schoolName), h('h4', {}, 'Terminal Report Card'),
      h('div', { class: 'rhead' }, s.passport ? h('img', { src: s.passport, alt: 'Passport picture' }) : h('div', { class: 'nophoto' }, 'No passport picture'),
        h('dl', { class: 'details', style: 'flex:1;margin:0' }, [['Name', s.fullName], ['Admission No.', s.admissionNo], ['Class', s.className], ['Term / Year', rec.term + ' ' + rec.year]].map(r => [h('dt', {}, r[0]), h('dd', {}, r[1])]))),
      h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
        h('thead', {}, h('tr', {}, ['Subject', 'CA (30)', 'Exam (70)', 'Total (100)', 'Grade', 'Remark'].map(x => h('th', {}, x)))),
        h('tbody', {}, entries.map(([n, v]) => { const m = calc(v), g = grade(m.t); return h('tr', {}, [n, m.ca, m.ex, m.t, g[1], g[2]].map(x => h('td', {}, x))); })))),
      h('p', {}, 'Total: ' + total + ' · Average: ' + a.toFixed(1) + ' · Position: ' + ord(pos) + ' of ' + peers.length + ' in ' + s.className),
      h('p', {}, 'Teacher\'s remarks: ' + (rec.remarks || '—')),
      h('div', { class: 'sign' }, h('span', {}, 'Class teacher: ____________'), h('span', {}, 'Head teacher: ____________')),
      h('div', { class: 'actions no-print' },
        h('button', { class: 'btn', onclick: () => downloadPdf({ s, rec, entries, total, a, pos, n: peers.length }, 'ReportCard-' + s.fullName.replace(/\s+/g, '_') + '-' + rec.term.replace(' ', '') + '-' + rec.year.replace('/', '-'), slot) }, 'Save as PDF')), slot);
    modal('Report card', body).firstChild.style.maxWidth = '800px';
  }
  // PDF-START
  async function buildPdf(d) {
    const p = SMS.ui.pdfPage(), { T, C, L } = p, school = SMS.app.cfg.schoolName;
    C(48, school, 16, 1); C(68, 'Terminal Report Card', 12, 1); L(40, 78, 555, 78);
    [['Name:', d.s.fullName], ['Admission No.:', d.s.admissionNo], ['Class:', d.s.className], ['Term / Year:', d.rec.term + ' ' + d.rec.year]]
      .forEach((r, i) => { T(40, 112 + i * 18, r[0], 10, 1); T(125, 112 + i * 18, r[1], 10); });
    p.box(475, 110, 80, 80); if (!(await p.photo(d.s.passport, 475, 110, 80))) T(488, 154, 'No photo', 9);
    const xs = [44, 240, 300, 365, 430, 470]; let y = 222;
    p.fill(40, y - 14, 515, 20, '0.92 0.96 0.93');
    ['Subject', 'CA (30)', 'Exam (70)', 'Total (100)', 'Grade', 'Remark'].forEach((t, i) => T(xs[i], y + 8, t, 9, 1)); y += 26;
    d.entries.forEach(([n, v]) => { const m = calc(v), g = grade(m.t); [n, m.ca, m.ex, m.t, g[1], g[2]].forEach((t, i) => T(xs[i], y + 4, t, 9)); L(40, y + 10, 555, y + 10); y += 20; });
    y += 14; T(40, y, 'Total: ' + d.total + '     Average: ' + d.a.toFixed(1) + '     Position: ' + ord(d.pos) + ' of ' + d.n + ' in ' + d.s.className, 11, 1); y += 24;
    const rem = 'Teacher\'s remarks: ' + (d.rec.remarks || '-'); for (let i = 0; i < rem.length; i += 95) { T(40, y, rem.slice(i, i + 95), 10); y += 14; }
    T(40, 780, 'Class teacher: ______________________', 10); T(330, 780, 'Head teacher: ______________________', 10);
    T(40, 812, school + ' - Terminal Report Card', 8);
    return p.build();
  }
  // PDF-END
  async function downloadPdf(d, name, slot) { let blob; try { blob = await buildPdf(d); } catch (e) { return toast('Could not create the PDF: ' + e.message, 'err'); } SMS.ui.deliverPdf(blob, name, slot); }

  ['search', 'f-class', 'f-term'].forEach(id => $('#' + id).addEventListener(id === 'search' ? 'input' : 'change', render));
  load(); render();
})();
