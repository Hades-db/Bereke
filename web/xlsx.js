/* Чтение и запись Excel (.xlsx) и CSV без сторонних библиотек: шаблон и загрузка каталога, выгрузка заказов. */
const Xlsx = (() => {
  const enc = new TextEncoder(), dec = new TextDecoder();
  const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = (b) => { let c = 0xFFFFFFFF; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const xml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
  const colName = (i) => (i >= 26 ? colName(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + i % 26);

  function zip(files) {
    const parts = [], dir = []; let at = 0;
    const head = (sig, name, data, extra) => {
      const v = new DataView(new ArrayBuffer(sig === 0x04034b50 ? 30 : 46)), o = sig === 0x04034b50 ? 4 : 6;
      v.setUint32(0, sig, true); if (o === 6) v.setUint16(4, 20, true);
      v.setUint16(o, 20, true); v.setUint16(o + 2, 0x0800, true); v.setUint16(o + 8, 0x21, true);
      v.setUint32(o + 10, crc(data), true); v.setUint32(o + 14, data.length, true); v.setUint32(o + 18, data.length, true); v.setUint16(o + 22, name.length, true);
      if (extra != null) v.setUint32(42, extra, true);
      return new Uint8Array(v.buffer);
    };
    for (const [n, text] of files) {
      const name = enc.encode(n), data = enc.encode(text), h = head(0x04034b50, name, data);
      dir.push(head(0x02014b50, name, data, at), name); parts.push(h, name, data); at += h.length + name.length + data.length;
    }
    const size = dir.reduce((s, x) => s + x.length, 0), end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, at, true);
    return new Blob([...parts, ...dir, end.buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  /* rows: массив массивов, первая строка — заголовки; числа остаются числами */
  function write(rows, sheet = 'Лист1') {
    const widths = rows[0].map((_, c) => Math.min(48, Math.max(9, ...rows.slice(0, 200).map((r) => String(r[c] ?? '').length + 2))));
    const body = rows.map((r, i) => `<row r="${i + 1}">${r.map((v, c) => { const ref = `r="${colName(c)}${i + 1}"${i ? '' : ' s="1"'}`; return v == null || v === '' ? '' : typeof v === 'number' ? `<c ${ref}><v>${v}</v></c>` : `<c ${ref} t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`; }).join('')}</row>`).join('');
    const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006', T = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
    return zip([
      ['[Content_Types].xml', `${H}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${T}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${T}worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${T}styles+xml"/></Types>`],
      ['_rels/.rels', `${H}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', `${H}<workbook xmlns="${M}" xmlns:r="${R}"><sheets><sheet name="${xml(sheet)}" sheetId="1" r:id="rId1"/></sheets></workbook>`],
      ['xl/_rels/workbook.xml.rels', `${H}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', `${H}<styleSheet xmlns="${M}"><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>`],
      ['xl/worksheets/sheet1.xml', `${H}<worksheet xmlns="${M}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${body}</sheetData></worksheet>`],
    ]);
  }
  function save(rows, name, sheet) { const a = document.createElement('a'); a.href = URL.createObjectURL(write(rows, sheet)); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }

  async function unzip(buf) {
    const v = new DataView(buf), u = new Uint8Array(buf), out = {}; let e = buf.byteLength - 22;
    while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('Это не файл Excel .xlsx');
    let p = v.getUint32(e + 16, true);
    for (let n = v.getUint16(e + 10, true); n > 0; n--) {
      const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true), name = dec.decode(u.subarray(p + 46, p + 46 + nl));
      if (/^xl\/(sharedStrings|workbook|_rels\/workbook\.xml|worksheets\/[^/]+)\.(xml|rels)$/.test(name)) {
        const s = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), raw = u.subarray(s, s + size);
        out[name] = method ? await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : dec.decode(raw);
      }
      p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    return out;
  }
  async function readXlsx(buf) {
    const f = await unzip(buf), doc = (t) => new DOMParser().parseFromString(t, 'application/xml'), all = (n, t) => [...n.getElementsByTagNameNS('*', t)];
    const text = (n) => all(n, 't').filter((t) => t.parentNode.localName !== 'rPh').map((t) => t.textContent).join('');
    const strings = f['xl/sharedStrings.xml'] ? all(doc(f['xl/sharedStrings.xml']), 'si').map(text) : [];
    let path = Object.keys(f).filter((n) => n.startsWith('xl/worksheets/')).sort()[0];
    try { // первый лист книги, а не первый файл в архиве
      const rid = all(doc(f['xl/workbook.xml']), 'sheet')[0].getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
      const t = all(doc(f['xl/_rels/workbook.xml.rels']), 'Relationship').find((r) => r.getAttribute('Id') === rid).getAttribute('Target');
      const q = t.startsWith('/') ? t.slice(1) : 'xl/' + t; if (f[q]) path = q;
    } catch { /* берём первый найденный лист */ }
    if (!path) throw new Error('В файле нет листов');
    return all(doc(f[path]), 'row').map((row) => {
      const r = [];
      all(row, 'c').forEach((c, k) => {
        const ref = (c.getAttribute('r') || '').replace(/\d/g, ''), i = ref ? [...ref].reduce((s, ch) => s * 26 + ch.charCodeAt(0) - 64, 0) - 1 : k, t = c.getAttribute('t'), val = all(c, 'v')[0];
        r[i] = t === 's' ? strings[+val.textContent] : t === 'inlineStr' ? text(c) : val ? val.textContent : '';
      });
      return Array.from(r, (x) => String(x ?? '').trim());
    });
  }
  function readCsv(text) {
    text = text.replace(/^\ufeff/, ''); const first = text.split(/\r?\n/)[0], sep = [';', '\t', ','].sort((a, b) => first.split(b).length - first.split(a).length)[0];
    const rows = [[]]; let cur = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
      else if (c === '"' && !cur.trim()) { q = true; cur = ''; }
      else if (c === sep) { rows[rows.length - 1].push(cur.trim()); cur = ''; }
      else if (c === '\n') { rows[rows.length - 1].push(cur.trim()); cur = ''; rows.push([]); }
      else if (c !== '\r') cur += c;
    }
    rows[rows.length - 1].push(cur.trim());
    return rows;
  }
  async function read(file) {
    if (file.size > 5 * 1024 * 1024) throw new Error('Файл больше 5 МБ');
    const buf = await file.arrayBuffer(), zipped = new Uint8Array(buf)[0] === 0x50;
    if (!zipped && /\.xls$/i.test(file.name)) throw new Error('Старый формат .xls не поддерживается: сохраните файл как .xlsx');
    let rows;
    if (zipped) rows = await readXlsx(buf);
    else { let t = dec.decode(buf); if (t.includes('\ufffd')) t = new TextDecoder('windows-1251').decode(buf); rows = readCsv(t); } // Excel на Windows сохраняет CSV в cp1251
    return rows.filter((r) => r.some(Boolean));
  }
  return { save, read, write };
})();
