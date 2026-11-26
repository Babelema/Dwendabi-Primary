// Central data service backed by Firebase Firestore (with offline persistence).
// Design: data is mirrored into an in-memory cache by realtime listeners, so pages keep using the same
// synchronous list/add/update/remove calls. Writes show instantly (even offline) and upload when online.
window.SMS = window.SMS || {};
SMS.data = (function () {
  const NAMES = ['students', 'teachers', 'classes', 'fees', 'exams'];
  const LEGACY = { students: 'schoolManagementStudents', teachers: 'schoolManagementTeachers', classes: 'schoolManagementClasses', fees: 'schoolManagementFees', exams: 'schoolManagementExams' };
  const CLASSES = ['Primary 1', 'Primary 2', 'Primary 3', 'Primary 4', 'Primary 5', 'Primary 6', 'JHS 1', 'JHS 2', 'JHS 3'];
  const cache = {}; NAMES.forEach(n => { cache[n] = []; });
  const col = k => SMS.fb.db.collection(k);
  const list = k => cache[k];
  const sortFn = (a, b) => (a.order || 0) - (b.order || 0) || (a.createdAt || 0) - (b.createdAt || 0);
  function report(e) { console.error(e); if (SMS.ui) SMS.ui.toast('Sync problem: ' + (e.code || e.message || e), 'err'); }

  // Starts realtime listeners; resolves once every collection has delivered its first snapshot (from cache if offline).
  function init() {
    return Promise.all(NAMES.map(k => new Promise(resolve => {
      let first = true; const done = () => { if (first) { first = false; resolve(); } };
      col(k).onSnapshot(snap => {
        const arr = cache[k]; arr.length = 0; // mutate in place so pages holding the array stay current
        snap.docs.forEach(d => arr.push({ ...d.data(), id: d.id })); arr.sort(sortFn); done();
      }, e => { report(e); done(); });
    })));
  }
  function add(k, rec, id) {
    const ref = id ? col(k).doc(id) : col(k).doc(), r = { ...rec, id: ref.id, createdAt: Date.now(), updatedAt: Date.now() };
    cache[k].push(r); const { id: _drop, ...data } = r; ref.set(data).catch(report); return r;
  }
  function update(k, id, changes) {
    const l = cache[k], i = l.findIndex(x => x.id === id); if (i < 0) throw new Error('Record not found');
    const ch = { ...changes, updatedAt: Date.now() }; l[i] = { ...l[i], ...ch, id };
    col(k).doc(id).update(ch).catch(report); return l[i];
  }
  function remove(k, id) {
    const l = cache[k], i = l.findIndex(x => x.id === id); if (i < 0) return;
    l.splice(i, 1); col(k).doc(id).delete().catch(report);
  }
  // Fixed ids mean two devices seeding at once can't create duplicate classes.
  function ensureClasses() {
    CLASSES.forEach((n, i) => { if (!cache.classes.some(c => c.name === n)) add('classes', { name: n, expectedFee: 0, order: i }, 'class-' + n.toLowerCase().replace(/\s+/g, '-')); });
  }
  // One-time helpers to move data saved by the old LocalStorage version into Firebase.
  function legacy() {
    const out = {}; let any = false;
    NAMES.forEach(k => { try { const v = JSON.parse(localStorage.getItem(LEGACY[k])); out[k] = Array.isArray(v) ? v.filter(r => r && r.id) : []; } catch (e) { out[k] = []; } if (out[k].length) any = true; });
    return any ? out : null;
  }
  function importLegacy(data) {
    let n = 0;
    NAMES.forEach(k => (data[k] || []).forEach(r => {
      if (k === 'classes') { const c = cache.classes.find(x => x.name === r.name); if (c && r.expectedFee) { update('classes', c.id, { expectedFee: r.expectedFee }); n++; } return; }
      if (cache[k].some(x => x.id === r.id)) return;
      const { id, ...rest } = r; cache[k].push(r); col(k).doc(id).set(rest).catch(report); n++;
    }));
    NAMES.forEach(k => localStorage.removeItem(LEGACY[k])); return n;
  }
  return { init, list, add, update, remove, ensureClasses, legacy, importLegacy, classNames: () => cache.classes.map(c => c.name) };
})();
