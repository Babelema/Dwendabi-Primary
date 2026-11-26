// Reusable UI helpers. Uses append/textContent only, never innerHTML, so user input stays safe.
window.SMS = window.SMS || {};
SMS.ui = (function () {
  const $ = (s, r = document) => r.querySelector(s);
  function h(tag, a, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(a || {})) {
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'class') e.className = v; else e.setAttribute(k, v);
    }
    kids.flat(Infinity).forEach(c => { if (c != null) e.append(c); }); // strings become text nodes
    return e;
  }
  function toast(m, t = 'ok') { const e = h('div', { class: 'toast ' + t, role: 'status' }, m); document.body.append(e); setTimeout(() => e.remove(), 3200); }
  const cedi = n => 'GH₵ ' + (Number(n) || 0).toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  function fillSelect(s, opts, first) {
    s.replaceChildren(); if (first != null) s.append(h('option', { value: '' }, first));
    opts.forEach(o => s.append(h('option', { value: typeof o === 'object' ? o.v : o }, typeof o === 'object' ? o.t : o)));
  }
  function modal(title, body) {
    const o = h('div', { class: 'modal-bg', onclick: e => { if (e.target === o) o.remove(); } },
      h('div', { class: 'modal' }, h('h3', {}, title), body, h('button', { class: 'btn btn-ghost no-print', onclick: () => o.remove() }, 'Close')));
    document.body.append(o); return o;
  }
  // Validated form from field definitions. Throwing inside onSubmit shows an error and keeps the input.
  function buildForm(fields, onSubmit, submitText, onClear) {
    const el = h('form', { class: 'form-grid', novalidate: '' }), inputs = {};
    fields.forEach(d => {
      const i = d.type === 'select' ? h('select', { name: d.name }) : h('input', { name: d.name, type: d.type || 'text' });
      if (d.type === 'select') fillSelect(i, d.options || [], d.first || 'Select...');
      if (d.ph) i.placeholder = d.ph;
      if (d.type === 'number') { i.min = '0'; i.step = '0.01'; }
      inputs[d.name] = i;
      el.append(h('label', {}, d.label + (d.req ? ' *' : ''), i, h('small', { class: 'err' })));
    });
    const submit = h('button', { class: 'btn', type: 'submit' }, submitText);
    el.append(h('div', { class: 'form-actions' }, submit, h('button', { class: 'btn btn-ghost', type: 'button', onclick: onClear }, 'Clear form')));
    const get = () => Object.fromEntries(fields.map(d => [d.name, inputs[d.name].value.trim()]));
    function check(v) {
      let ok = true; const today = new Date().toISOString().slice(0, 10);
      fields.forEach(d => {
        const x = v[d.name]; let m = '';
        if (d.req && !x) m = 'This field is required';
        else if (x && d.pattern && !d.pattern.test(x)) m = d.msg || 'Invalid format';
        else if (x && d.noFuture && x > today) m = 'Date cannot be in the future';
        else if (x && d.positive && !(parseFloat(x) > 0)) m = 'Enter an amount above 0';
        inputs[d.name].parentNode.querySelector('.err').textContent = m; if (m) ok = false;
      });
      return ok;
    }
    el.addEventListener('submit', e => { e.preventDefault(); const v = get(); if (!check(v)) return;
      try { onSubmit(v); } catch (x) { toast(x.message, 'err'); } });
    return { el, inputs, get, set: v => fields.forEach(d => { inputs[d.name].value = v[d.name] ?? ''; }),
      reset() { el.reset(); el.querySelectorAll('.err').forEach(s => { s.textContent = ''; }); }, setLabel: t => { submit.textContent = t; } };
  }
  // Generic list + form + search/filter page, shared by Students and Teachers (no duplicated code).
  function crudPage(c) {
    const D = SMS.data; let editId = null;
    const form = buildForm(c.fields, save, 'Save ' + c.label.toLowerCase(), reset);
    $('#form-host').append(form.el);
    const tbody = $('#tbody'), q = $('#search'), flt = $('#filter');
    q.placeholder = c.hint; fillSelect(flt, c.filterOptions, 'All classes');
    $('#thead').append(h('tr', {}, c.cols.map(x => h('th', {}, x[0])), h('th', {}, 'Actions')));
    const btn = (t, fn, cls = '') => h('button', { class: 'btn btn-sm btn-ghost ' + cls, onclick: fn }, t);
    function save(v) {
      const dup = D.list(c.key).some(r => r.id !== editId && String(r[c.uniq]).trim().toLowerCase() === v[c.uniq].toLowerCase());
      if (dup) throw new Error(c.uniqLabel + ' already exists.');
      if (editId) { D.update(c.key, editId, v); toast(c.label + ' updated'); }
      else { D.add(c.key, { ...c.defaults, ...v }); toast(c.label + ' registered'); }
      reset(); render();
    }
    function reset() { editId = null; form.reset(); form.setLabel('Save ' + c.label.toLowerCase()); }
    function render() {
      const all = D.list(c.key), s = q.value.trim().toLowerCase(), f = flt.value;
      const rows = all.filter(r => (!f || r[c.filterField] === f) && (!s || c.search.some(k => String(r[k] || '').toLowerCase().includes(s))));
      $('#total').textContent = all.length; // total always counts ALL records
      tbody.replaceChildren();
      rows.forEach(r => tbody.append(h('tr', {}, c.cols.map(x => h('td', {}, r[x[1]] || '—')),
        h('td', {}, h('div', { class: 'actions' }, btn('View', () => view(r)), btn('Edit', () => edit(r)), btn('Delete', () => del(r), 'danger'))))));
      $('#empty').hidden = rows.length > 0;
      $('#empty').textContent = all.length ? 'No records match your search or filter.' : 'No ' + c.label.toLowerCase() + 's registered yet.';
    }
    function view(r) { modal(c.label + ' details', h('dl', { class: 'details' }, c.fields.map(d => [h('dt', {}, d.label), h('dd', {}, r[d.name] || '—')]))); }
    function edit(r) { editId = r.id; form.set(r); form.setLabel('Update ' + c.label.toLowerCase()); form.el.scrollIntoView({ behavior: 'smooth' }); }
    function del(r) {
      if (!confirm('Delete this ' + c.label.toLowerCase() + ' record? This cannot be undone.')) return;
      try { D.remove(c.key, r.id); if (editId === r.id) reset(); render(); toast(c.label + ' deleted'); } catch (e) { toast(e.message, 'err'); }
    }
    q.addEventListener('input', render); flt.addEventListener('change', render); render();
  }
  // ---- PDF helpers: window.print() does nothing in Android WebView apps, so PDFs are built in JavaScript ----
  const pdfClean = t => String(t).replace(/[ɛɔƐƆ]/g, c => ({ 'ɛ': 'e', 'ɔ': 'o', 'Ɛ': 'E', 'Ɔ': 'O' }[c])).replace(/[—–]/g, '-').replace(/·/g, '|')
    .replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[^\x20-\xFF]/g, '?').replace(/[\\()]/g, '\\$&');
  const pdfBytes = str => Uint8Array.from(str, c => c.charCodeAt(0) & 255);
  // One A4 page. Coordinates are in points measured from the TOP-left corner.
  function pdfPage() {
    const W = 595, H = 842, ops = []; let img = null;
    const api = {
      T: (x, y, t, size = 10, bold) => ops.push('BT /' + (bold ? 'F2' : 'F1') + ' ' + size + ' Tf ' + x + ' ' + (H - y) + ' Td (' + pdfClean(t) + ') Tj ET'),
      C: (y, t, size, bold) => api.T(Math.max(20, Math.round((W - pdfClean(t).length * size * 0.52) / 2)), y, t, size, bold),
      L: (x1, y1, x2, y2) => ops.push('0.7 G ' + x1 + ' ' + (H - y1) + ' m ' + x2 + ' ' + (H - y2) + ' l S 0 G'),
      fill: (x, y, w, ht, col) => ops.push(col + ' rg ' + x + ' ' + (H - y - ht) + ' ' + w + ' ' + ht + ' re f 0 g'),
      box: (x, y, w, ht) => ops.push('0 G ' + x + ' ' + (H - y - ht) + ' ' + w + ' ' + ht + ' re S'),
      // Decodes ANY image the browser can show (jpeg/png/webp) and embeds raw RGB pixels, so it can't fail on file-format quirks.
      async photo(dataUrl, x, y, size) {
        if (!dataUrl) return false;
        try {
          const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = dataUrl; });
          const c = document.createElement('canvas'); c.width = c.height = 160; const g = c.getContext('2d');
          g.fillStyle = '#fff'; g.fillRect(0, 0, 160, 160); g.drawImage(im, 0, 0, 160, 160); // white behind transparent areas
          const px = g.getImageData(0, 0, 160, 160).data, rgb = new Uint8Array(160 * 160 * 3);
          for (let i = 0, j = 0; i < px.length; i += 4) { rgb[j++] = px[i]; rgb[j++] = px[i + 1]; rgb[j++] = px[i + 2]; }
          img = rgb; ops.push('q ' + size + ' 0 0 ' + size + ' ' + x + ' ' + (H - y - size) + ' cm /Im1 Do Q'); return true;
        } catch (e) { return false; }
      },
      build() {
        const content = ops.join('\n'), o = [], B = pdfBytes;
        o[1] = [B('<</Type/Catalog/Pages 2 0 R>>')]; o[2] = [B('<</Type/Pages/Kids[3 0 R]/Count 1>>')];
        o[3] = [B('<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 6 0 R/Resources<</Font<</F1 4 0 R/F2 5 0 R>>' + (img ? '/XObject<</Im1 7 0 R>>' : '') + '>>>>')];
        o[4] = [B('<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>')];
        o[5] = [B('<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>')];
        o[6] = [B('<</Length ' + content.length + '>>\nstream\n' + content + '\nendstream')];
        if (img) o[7] = [B('<</Type/XObject/Subtype/Image/Width 160/Height 160/ColorSpace/DeviceRGB/BitsPerComponent 8/Length ' + img.length + '>>\nstream\n'), img, B('\nendstream')];
        const out = [B('%PDF-1.4\n')], offs = []; let pos = out[0].length;
        for (let i = 1; i < o.length; i++) { offs[i] = pos; [B(i + ' 0 obj\n'), ...o[i], B('\nendobj\n')].forEach(p => { out.push(p); pos += p.length; }); }
        let x = 'xref\n0 ' + o.length + '\n0000000000 65535 f \n';
        for (let i = 1; i < o.length; i++) x += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
        out.push(B(x + 'trailer\n<</Size ' + o.length + '/Root 1 0 R>>\nstartxref\n' + pos + '\n%%EOF'));
        return new Blob(out, { type: 'application/pdf' });
      }
    };
    return api;
  }
  // Delivery: Android share sheet first (choose Save, Drive, WhatsApp or Print), then a normal download, plus a manual link.
  async function deliverPdf(blob, name, slot) {
    const url = URL.createObjectURL(blob), file = new File([blob], name + '.pdf', { type: 'application/pdf' });
    slot.replaceChildren(h('a', { href: url, download: name + '.pdf', target: '_blank', class: 'btn btn-ghost' }, 'PDF did not open? Tap here'));
    try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; } }
    catch (e) { if (e.name === 'AbortError') return; }
    const a = h('a', { href: url, download: name + '.pdf' }); document.body.append(a); a.click(); a.remove();
    toast('PDF created. If nothing downloads, tap the link under the buttons.');
  }
  return { $, h, toast, cedi, fillSelect, modal, buildForm, crudPage, pdfPage, deliverPdf };
})();
