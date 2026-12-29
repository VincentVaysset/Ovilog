/* Petit fabricant de fichiers .xlsx pour les tests d'import : vrais nombres, vraies dates, formats de nombre, cases fusionnées, onglets cachés, date 1904.
   Case : texte | null | { n: nombre, f: 'format Excel' } | { d: 'aaaa-mm-jj', f } | { e: '#N/A' }. Aucune dépendance. */
import { deflateRawSync } from 'zlib';
const ech = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const lettre = i => (i >= 26 ? lettre(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + i % 26);
export const serie = iso => Math.round(Date.parse(iso + 'T00:00:00Z') / 86400000) + 25569;
const TABLE = Array.from({ length: 256 }, (x, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = b => { let c = 0xFFFFFFFF; for (const x of b) c = TABLE[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
export function zip(fichiers) {
  const corps = [], central = []; let o = 0;
  for (const [nom, texte] of Object.entries(fichiers)) {
    const n = Buffer.from(nom), brut = Buffer.from(texte), c = deflateRawSync(brut), h = Buffer.alloc(30), z = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(8, 8); h.writeUInt32LE(crc(brut), 14); h.writeUInt32LE(c.length, 18); h.writeUInt32LE(brut.length, 22); h.writeUInt16LE(n.length, 26);
    z.writeUInt32LE(0x02014b50, 0); z.writeUInt16LE(20, 4); z.writeUInt16LE(20, 6); z.writeUInt16LE(8, 10); z.writeUInt32LE(crc(brut), 16); z.writeUInt32LE(c.length, 20); z.writeUInt32LE(brut.length, 24); z.writeUInt16LE(n.length, 28); z.writeUInt32LE(o, 42);
    corps.push(h, n, c); central.push(z, n); o += 30 + n.length + c.length;
  }
  const cd = Buffer.concat(central), f = Buffer.alloc(22), nb = Object.keys(fichiers).length;
  f.writeUInt32LE(0x06054b50, 0); f.writeUInt16LE(nb, 8); f.writeUInt16LE(nb, 10); f.writeUInt32LE(cd.length, 12); f.writeUInt32LE(o, 16);
  return Buffer.concat([...corps, cd, f]);
}
export function xlsx(onglets, opts = {}) {
  const formats = [], chaines = [], style = f => { if (!f) return 0; let i = formats.indexOf(f); if (i < 0) i = formats.push(f) - 1; return i + 1; }, chaine = t => { let i = chaines.indexOf(t); if (i < 0) i = chaines.push(t) - 1; return i; };
  const p = opts.prefixe ? 'x:' : '', ns = `xmlns${p ? ':x' : ''}="http://schemas.openxmlformats.org/spreadsheetml/2006/main"`, T = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', M = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const F = {};
  onglets.forEach((o, k) => {
    const L = o.lignes.map((r, i) => (r && r.some(c => c !== null && c !== undefined && c !== '') ? `<${p}row r="${i + 1}"${(o.cachees || []).includes(i + 1) ? ' hidden="1"' : ''}>` + r.map((c, j) => {
      if (c === null || c === undefined || c === '') return '';
      const ref = `r="${lettre(j)}${i + 1}"`;
      if (typeof c === 'object' && c.e) return `<${p}c ${ref} t="e"><${p}v>${c.e}</${p}v></${p}c>`;
      if (typeof c === 'object') return `<${p}c ${ref} s="${style(c.d ? c.f || 'dd/mm/yyyy' : c.f)}"><${p}v>${c.d ? serie(c.d) - (opts.date1904 ? 1462 : 0) : c.n}</${p}v></${p}c>`;
      return `<${p}c ${ref} t="s"><${p}v>${chaine(String(c))}</${p}v></${p}c>`;
    }).join('') + `</${p}row>` : '')).join('');
    F[`xl/worksheets/sheet${k + 1}.xml`] = `${T}<${p}worksheet ${ns}><${p}sheetData>${L}</${p}sheetData>${o.fusions ? `<${p}mergeCells>${o.fusions.map(z => `<${p}mergeCell ref="${z}"/>`).join('')}</${p}mergeCells>` : ''}</${p}worksheet>`;
  });
  F['xl/workbook.xml'] = `${T}<${p}workbook ${ns} xmlns:r="${M}"><${p}workbookPr${opts.date1904 ? ' date1904="1"' : ''}/><${p}sheets>${onglets.map((o, k) => `<${p}sheet name="${ech(o.nom)}" sheetId="${k + 1}"${o.cache ? ' state="hidden"' : ''} r:id="rId${k + 1}"/>`).join('')}</${p}sheets></${p}workbook>`;
  F['xl/_rels/workbook.xml.rels'] = `${T}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${onglets.map((o, k) => `<Relationship Id="rId${k + 1}" Type="${M}/worksheet" Target="worksheets/sheet${k + 1}.xml"/>`).join('')}<Relationship Id="rIdS" Type="${M}/styles" Target="styles.xml"/><Relationship Id="rIdT" Type="${M}/sharedStrings" Target="sharedStrings.xml"/></Relationships>`;
  F['xl/styles.xml'] = `${T}<${p}styleSheet ${ns}><${p}numFmts>${formats.map((f, i) => `<${p}numFmt numFmtId="${164 + i}" formatCode="${ech(f)}"/>`).join('')}</${p}numFmts><${p}cellXfs><${p}xf numFmtId="0"/>${formats.map((f, i) => `<${p}xf numFmtId="${164 + i}"/>`).join('')}</${p}cellXfs></${p}styleSheet>`;
  F['xl/sharedStrings.xml'] = `${T}<${p}sst ${ns}>${chaines.map(t => `<${p}si><${p}t xml:space="preserve">${ech(t)}</${p}t></${p}si>`).join('')}</${p}sst>`;
  F['_rels/.rels'] = `${T}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${M}/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
  const type = (o, t) => `<Override PartName="/${o}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.${t}+xml"/>`;
  F['[Content_Types].xml'] = `${T}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${type('xl/workbook.xml', 'sheet.main')}${type('xl/styles.xml', 'styles')}${type('xl/sharedStrings.xml', 'sharedStrings')}${onglets.map((o, k) => type(`xl/worksheets/sheet${k + 1}.xml`, 'worksheet')).join('')}</Types>`;
  return zip(F);
}
