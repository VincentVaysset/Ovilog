/* Import du « Bilan brebis » de SIEOL en PDF (PC) : PDF SYNTHÉTIQUE fabriqué ici (n° fictifs, aucune donnée réelle), lu par le vrai lecteur pdf.js
   local de l'appli. (1) contrôle BLOQUANT : brebis lues ≠ « Nombre de brebis éditées » = rien d'importé ; (2) PDF conforme : colonnes lues par
   position, campagne = « Campagne précédente », zéros de tête significatifs (« 0117 » ≠ « 117 »), aperçu à part : brebis du PDF absentes
   d'Ovilog, brebis d'Ovilog absentes du PDF, classes hors 1 à 4, différences avec la base (remplacées seulement si la case est cochée) ;
   (3) écriture dans le Bilan de lactation SIEOL, lue par la fiche ; (4) lecteur PDF absent = message clair ; mobile : pas d'import PDF ; (5) VRAI PDF lu sur place si OVILOG_BILAN_BREBIS_PDF et
   OVILOG_BILAN_BREBIS_ATTENDU donnent ses chemins (jamais copié dans le dépôt), sinon sauté. */
import { chromium } from 'playwright';
import fs from 'fs';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { deposerImport, enFichier, enregistrerImport } from './lib/porte_import.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));

// ---- fabrication d'un PDF texte minimal (Helvetica, positions en points comme le Bilan brebis SIEOL)
function pdfTexte(pages) {
  const echap = t => String(t).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)').replace(/[^\x20-\x7e]/g, c => '\\' + c.charCodeAt(0).toString(8).padStart(3, '0'));
  const objets = [];
  const ajouter = s => { objets.push(s); return objets.length; };
  const police = ajouter('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const pagesId = objets.length + 1 + pages.length * 2 + 1;
  const kids = [];
  pages.forEach(items => {
    const flux = 'BT /F1 8 Tf ' + items.map(([x, y, t]) => '1 0 0 1 ' + x + ' ' + y + ' Tm (' + echap(t) + ') Tj').join(' ') + ' ET';
    const contenu = ajouter('<< /Length ' + Buffer.byteLength(flux, 'latin1') + ' >>\nstream\n' + flux + '\nendstream');
    kids.push(ajouter('<< /Type /Page /Parent ' + pagesId + ' 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ' + police + ' 0 R >> >> /Contents ' + contenu + ' 0 R >>'));
  });
  ajouter('<< /Type /Catalog /Pages ' + pagesId + ' 0 R >>');
  const catalogue = objets.length;
  check(ajouter('<< /Type /Pages /Kids [' + kids.map(k => k + ' 0 R').join(' ') + '] /Count ' + kids.length + ' >>') === pagesId, 'numérotation des objets du PDF');
  let out = '%PDF-1.4\n'; const offsets = [];
  objets.forEach((o, i) => { offsets.push(Buffer.byteLength(out, 'latin1')); out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
  const xref = Buffer.byteLength(out, 'latin1');
  out += 'xref\n0 ' + (objets.length + 1) + '\n0000000000 65535 f \n' + offsets.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  out += 'trailer\n<< /Size ' + (objets.length + 1) + ' /Root ' + catalogue + ' 0 R >>\nstartxref\n' + xref + '\n%%EOF';
  return Buffer.from(out, 'latin1');
}
const ENTETE = [[273, 740, 'Bilan brebis'], [53, 720, 'UNOTEC'], [240, 720, 'Campagne précédente : 2026'], [478, 720, 'Campagne'], [533, 720, '2027'],
  [49, 667, 'Numéro'], [87, 667, 'Num'], [185, 667, 'Date'], [337, 667, 'Lact'], [455, 667, 'Class'], [52, 656, 'animal'], [175, 656, 'mise'], [336, 656, 'totale'], [449, 656, 'par quart']];
// une brebis : [n°, date de mise bas | null, lactation totale, durée, classe, décalage vertical du n°]
const ligne = (y, [num, date, lact, duree, classe, dy]) => [[56, y + (dy || 0), num], [96, y, '1']].concat(date ? [[171, y, date], [239, y, '1'], [273, y, '7'], [340, y, lact], [379, y, duree], [420, y, '1900'], [482, y, classe]] : [[146, y, '10'], [273, y, '7'], [308, y, '1'], [437, y, '0'], [482, y, classe]]);
const BREBIS = [['581', '08/12/2025', '306,8', '144', '2', 1], ['583', '03/02/2026', '146,2', '87', '3'], ['0117', '06/11/2025', '410,0', '176', '1', 1], ['117', '07/11/2025', '250,5', '170', '4'],
  ['582', null, '', '', '0'], ['9999', '10/11/2025', '300,0', '160', '2'], ['808', '06/11/2025', '268,2', '176', '4', -1], ['900', '12/11/2025', '280,0', '165', '5']];
// coupe : dernière ligne de la page 1 au ras du bas (y = 4), comme un PDF imprimé dont la ligne suivante est perdue
const fabriquer = (annonce, coupe) => {
  const p1 = ENTETE.concat(...BREBIS.slice(0, 5).map((b, i) => ligne((coupe ? 64 : 640) - 15 * i, b)));
  const p2 = ENTETE.concat(...BREBIS.slice(5).map((b, i) => ligne(640 - 15 * i, b)), [[80, 560, 'Nombre de brebis éditées'], [194, 560, ':'], [200, 560, String(annonce)]]);
  return pdfTexte([p1, p2]);
};

const browser = await chromium.launch(LAUNCH);
const ctx = await browser.newContext({ viewport: { width: 1500, height: 1000 } });
await ctx.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
const page = await ctx.newPage();
await page.clock.setFixedTime(new Date('2026-11-27T09:00:00'));
const erreurs = []; page.on('pageerror', e => erreurs.push(e.message));
page.on('dialog', d => d.accept());
await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);
const jeu = () => page.evaluate(() => {
  DB = migrateData({}); window.__saves = 0;
  DB.campagneDebut = 2026; DB.campagneDateDemarrage = '2026-09-29'; DB.campagneInitialisee = true;
  DB.exploitation = Object.assign(DB.exploitation || {}, { typeSuivi: 'cls' });
  const f = (n, court, extra) => Object.assign({ id: 'b' + n, eid: '2500000129' + String(70000 + n), numeroCourtTravailSieol: court, statut: 'active', createdAt: 1, echographies: [], agnelages: [], sanitaire: [], notes: [], mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2024-01-01' }], controleLaitier: [], modesRepro: [] }, extra || {});
  DB.brebis = [f(1, '581'), f(2, '583'), f(3, '0117'), f(4, '117'), f(5, '582'), f(6, '808'), f(7, '900'), f(8, '700')];
  DB.bilanLactation = [{ eid: DB.brebis[1].eid, campagne: 2025, dateMiseBas: '2026-02-03', lactTotale: 140, dureeTraite: 80, classeParQuart: 4 }];
  DB.registre = { brebis: {}, beliers: {}, agnelles: {} };
  saveData(DB);
});
const porte = async buf => { await page.evaluate(() => { document.querySelectorAll('.sheet-overlay,.modal-overlay,.sup-snack').forEach(x => x.remove()); }); return deposerImport(page, enFichier('Bilan_brebis_test.pdf', buf), { enregistrer: false }); };
const VALEURS = ['581:2:306.8', '583:4:140', '0117:1:410', '117:4:250.5', '582:null:null', '808:4:268.2', '900:null:280'];
const valeurs = () => page.evaluate(() => ['581', '583', '0117', '117', '582', '808', '900'].map(n => { const x = lactationBrebisCampagne(DB.brebis.find(b => b.numeroCourtTravailSieol === n).eid, 2025); return n + ':' + x.classe + ':' + x.lactation; }));

// ===== 0. plus de carte à part (30/12/2026) : le PDF se dépose dans « J'ai reçu un document du technicien »
await jeu();
await page.evaluate(() => { parametresTab = 'imports'; render('parametres'); });
check(await page.evaluate(() => !!document.getElementById('pi-fichier') && !/PDF SIEOL/.test(document.getElementById('app').textContent)), 'zone de dépôt, plus de carte « PDF SIEOL »');
console.log('OK 0 une seule porte.');

// ===== 2 bis. par la porte commune (lot E, 30/12/2026) : PDF déposé dans « J'ai reçu un document du technicien » ; mêmes contrôles bloquants, une question Remplacer | Garder
await jeu(); await porte(fabriquer(9, true));
const p1 = await page.evaluate(() => [document.getElementById('id-refus').textContent, !!document.getElementById('id-enregistrer'), DB.bilanLactation.length]);
check(/8 brebis lues sur 9 annoncées/.test(p1[0]) && /pages 1 et 2/.test(p1[0]) && /demandez un export direct/.test(p1[0]) && !p1[1] && p1[2] === 1, 'porte commune, PDF incomplet : rien d\'importé : ' + JSON.stringify(p1));
await jeu(); await porte(fabriquer(8));
const p3b = await page.evaluate(() => [document.querySelector('#app .imp-titre').textContent, document.getElementById('id-avis').innerText, [...document.querySelectorAll('.rt-fichier .rt-n')].map(e => e.textContent), document.querySelectorAll('#id-deja tbody tr').length]);
check(p3b[0] === 'Bilan brebis · campagne 2026' && /sans mise bas/.test(p3b[1]) && /900 \(5\)/.test(p3b[1]) && /700/.test(p3b[1]), 'porte commune : aperçu : ' + JSON.stringify(p3b)); eq([p3b[2], p3b[3]], [['9999'], 1], 'porte commune : 9999 à retrouver, 583 différente');
await page.waitForTimeout(850); await page.click('.id-deja[data-v=ovilog]'); await page.waitForTimeout(850); await page.click('#id-enregistrer'); await page.waitForTimeout(200);
eq(await valeurs(), VALEURS, 'écrit dans le Bilan SIEOL (0117 et 117 distinctes ; 583 gardée ; classes 5 et 0 « - »)');
eq(await page.evaluate(() => DB.sieolSansMiseBas.length), 1, 'brebis sans mise bas notée à part');
// Remplacer : 583 prend les valeurs du PDF ; Annuler : comme avant
await porte(fabriquer(8)); await page.evaluate(() => document.querySelector('.id-deja[data-v=fichier]').click()); await enregistrerImport(page);
eq((await valeurs())[1], '583:3:146.2', 'Remplacer : 583 prend les valeurs du PDF');
await page.click('#sup-snack-annuler'); await page.waitForTimeout(100);
eq(await valeurs(), VALEURS, 'import annulé : 583 comme avant');
await page.evaluate(() => document.querySelectorAll('.sheet-overlay,.modal-overlay,.sup-snack').forEach(x => x.remove()));
console.log('OK 1 et 2 : incomplet refusé ; lecture par position, zéros de tête significatifs, aperçu, écriture, Remplacer, Annuler.');

// ===== 3. la fiche lit le Bilan importé
await page.evaluate(() => render('detail', 'b1'));
await page.click('.fbp-onglet[data-onglet="carriere"]'); await page.waitForTimeout(150);
const lignesCarriere = await page.evaluate(() => [...document.querySelectorAll('#fbp-carriere tbody tr')].map(tr => [...tr.cells].map(c => c.textContent.trim())));
check(lignesCarriere.some(c => c[0] === '2026' && c[6] === '2'), 'fiche PC (Carrière) : classe 2 de la campagne 2026 importée : ' + JSON.stringify(lignesCarriere));
console.log('OK 3 la fiche lit la classe importée.');

// ===== 4. lecteur PDF absent : message clair ; mobile : pas d'import PDF
const ctx2 = await browser.newContext({ viewport: { width: 1500, height: 1000 } });
await ctx2.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
const p2 = await ctx2.newPage();
await p2.route('**/vendor/pdfjs/**', r => r.fulfill({ status: 404, body: '' }));
await p2.goto(URL_APP, { waitUntil: 'load' }); await p2.waitForTimeout(300);
await p2.evaluate(() => { DB = migrateData({}); DB.campagneDebut = 2026; DB.campagneInitialisee = true; DB.exploitation = Object.assign(DB.exploitation || {}, { typeSuivi: 'cls' }); parametresTab = 'imports'; render('parametres'); });
await p2.setInputFiles('#pi-fichier', { name: 'b.pdf', mimeType: 'application/pdf', buffer: fabriquer(8) });
await p2.waitForSelector('#pi-message .msg-charte', { timeout: 15000 });
check(/Lecteur de PDF absent de cette installation/.test(await p2.textContent('#pi-message')), 'lecteur absent : message clair : ' + await p2.textContent('#pi-message'));
const ctx3 = await browser.newContext({ viewport: { width: 390, height: 844 } });
const p3 = await ctx3.newPage();
await p3.goto(URL_APP, { waitUntil: 'load' }); await p3.waitForTimeout(300);
check(/sur PC/.test(await p3.evaluate(() => chargerLecteurPdf().then(() => 'chargé', e => e.message))), 'mobile : le lecteur PDF n\'est jamais chargé');
check(!erreurs.length, 'erreurs JS : ' + erreurs.slice(0, 3).join(' | '));
console.log('OK 4 lecteur PDF absent : message clair, rien d\'importé ; mobile : aucun chargement.');
// ===== 5. VRAI Bilan brebis (PDF imprimé depuis SIEOL), LU SUR PLACE, jamais copié dans le dépôt (données réelles) :
// OVILOG_BILAN_BREBIS_PDF = chemin du PDF, OVILOG_BILAN_BREBIS_ATTENDU = chemin d'un JSON des valeurs attendues (hors dépôt).
// Absents (GitHub) : section sautée. Lecture : chaque ligne présente lue, colonnes comprises ; refus : document incomplet.
const cheminReel = process.env.OVILOG_BILAN_BREBIS_PDF, cheminAttendu = process.env.OVILOG_BILAN_BREBIS_ATTENDU;
if (cheminReel && cheminAttendu && fs.existsSync(cheminReel) && fs.existsSync(cheminAttendu)) {
  const att = JSON.parse(fs.readFileSync(cheminAttendu, 'utf8'));
  const bytes = fs.readFileSync(cheminReel);
  await page.evaluate(() => { DB = migrateData({}); DB.campagneDebut = 2026; DB.campagneInitialisee = true; DB.exploitation = Object.assign(DB.exploitation || {}, { typeSuivi: 'cls' }); });
  const lu = await page.evaluate(async b64 => {
    const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const l = await lirePdfBilanBrebis(u.buffer);
    const par = {}; l.lignes.forEach(x => { par[x.numero] = x; });
    const rep = {}; l.lignes.forEach(x => { const k = String(x.classe); rep[k] = (rep[k] || 0) + 1; });
    return { n: l.lignes.length, annonce: l.annonce, cp: l.campagnePrecedente, numerosOk: l.lignes.every(x => /^\d+$/.test(x.numero)), uniques: Object.keys(par).length, rep, par,
      bloque: blocagesBilanBrebisPdf(l) };
  }, bytes.toString('base64'));
  eq(lu.n, att.luesReelles, 'PDF réel : lignes lues');
  check(lu.numerosOk && lu.uniques === lu.n, 'PDF réel : chaque ligne a un n° seul, sans doublon (aucune ligne fusionnée) : ' + lu.uniques);
  eq(lu.annonce, att.annonce, 'PDF réel : « Nombre de brebis éditées »'); eq(lu.cp, att.campagnePrecedente, 'PDF réel : campagne précédente');
  Object.entries(att.classes).forEach(([n, c]) => eq(lu.par[n] && lu.par[n].classe, c, 'PDF réel : classe de ' + n));
  Object.entries(att.lignes).forEach(([n, v]) => Object.entries(v).forEach(([k, val]) => eq(lu.par[n] && (lu.par[n][k] === undefined || lu.par[n][k] === '' ? null : lu.par[n][k]), val, 'PDF réel : ' + n + ' ' + k)));
  eq(lu.rep, att.repartitionClasses, 'PDF réel : répartition des classes (toutes les colonnes de classe lues)');
  const txt = lu.bloque.join(' ');
  check(txt.includes(att.luesReelles + ' brebis lues sur ' + att.annonce + ' annoncées'), 'PDF réel : refus « ' + att.luesReelles + ' brebis lues sur ' + att.annonce + ' annoncées » : ' + txt);
  check(txt.includes(att.sauts.length + ' saut(s) de page où une ligne est coupée : ' + att.sauts.join(', ') + '.'), 'PDF réel : les ' + att.sauts.length + ' sauts de page nommés : ' + txt);
  check(txt.includes('Document incomplet : demandez un export direct'), 'PDF réel : « demandez un export direct »');
  // à l'écran : refus, rien d'importé
  const avant = await page.evaluate(() => (DB.bilanLactation || []).length);
  await porte(bytes);
  check(await page.evaluate(() => !!document.getElementById('id-refus') && !document.getElementById('id-enregistrer')), 'PDF réel : import impossible à l\'écran');
  eq(await page.evaluate(() => (DB.bilanLactation || []).length), avant, 'PDF réel : rien d\'écrit');
  console.log('OK 5 PDF réel lu sur place : ' + lu.n + ' lignes, colonnes et classes de contrôle exactes, refusé (' + att.sauts.length + ' sauts de page, export direct demandé).');
} else console.log('-- 5 PDF réel absent (OVILOG_BILAN_BREBIS_PDF / OVILOG_BILAN_BREBIS_ATTENDU) : section sautée.');
await browser.close();
console.log('TOUS LES TESTS « IMPORT BILAN BREBIS PDF » SONT PASSÉS (PDF synthétique, n° fictifs)');
