(function () {
  if (document.body.dataset.page !== 'classes' || !SMS.app.isLoggedIn()) return;
  const D = SMS.data, { h, $, modal, cedi, toast, fillSelect } = SMS.ui, tb = $('#tbody');
  function render() {
    tb.replaceChildren();
    const st = D.list('students'), te = D.list('teachers');
    D.list('classes').forEach(c => {
      const n = st.filter(s => s.className === c.name).length; // calculated, never hardcoded
      const t = te.filter(x => x.assignedClass === c.name).map(x => x.fullName).join(', ') || 'Unassigned';
      tb.append(h('tr', {}, h('td', {}, c.name), h('td', {}, n), h('td', {}, t), h('td', {}, cedi(c.expectedFee)),
        h('td', {}, h('div', { class: 'actions' },
          h('button', { class: 'btn btn-sm', onclick: () => students(c) }, 'View students'),
          h('button', { class: 'btn btn-sm btn-ghost', onclick: () => edit(c) }, 'Edit')))));
    });
  }
  function students(c) {
    const l = D.list('students').filter(s => s.className === c.name);
    modal(c.name + ' students (' + l.length + ')', l.length ? h('ul', {}, l.map(s => h('li', {}, s.admissionNo + ' — ' + s.fullName))) : h('p', {}, 'No students in this class yet.'));
  }
  function edit(c) {
    const te = D.list('teachers'), sel = h('select', {}), fee = h('input', { type: 'number', min: '0', step: '0.01', value: c.expectedFee });
    fillSelect(sel, te.map(t => ({ v: t.id, t: t.fullName + (t.assignedClass && t.assignedClass !== c.name ? ' (currently ' + t.assignedClass + ')' : '') })), 'Unassigned');
    const cur = te.find(t => t.assignedClass === c.name); if (cur) sel.value = cur.id;
    const m = modal('Edit ' + c.name, h('div', { class: 'form-grid' }, h('label', {}, 'Class teacher', sel), h('label', {}, 'Expected fee per term (GH₵)', fee), h('button', { class: 'btn', onclick: save }, 'Save class')));
    function save() {
      const f = parseFloat(fee.value); if (isNaN(f) || f < 0) return toast('Enter a valid fee amount.', 'err');
      try {
        te.forEach(t => { // one class teacher per class; the teacher record is the single source of truth
          if (t.id === sel.value) { if (t.assignedClass !== c.name) D.update('teachers', t.id, { assignedClass: c.name }); }
          else if (t.assignedClass === c.name) D.update('teachers', t.id, { assignedClass: '' });
        });
        D.update('classes', c.id, { expectedFee: f }); m.remove(); render(); toast('Class updated');
      } catch (e) { toast(e.message, 'err'); }
    }
  }
  render();
})();
