/* Registre › Mouvements (mobile et PC) : UN nom par événement, à l'affichage seulement (écran, Excel, PDF) : Naissance (agnelles « Naissance »
   et agneaux « Entrée / Naissance »), Achat, Gardée (renouvellement) (tri), Passage d'agnelle à brebis (changement de campagne, seulement), Autre entrée, Vente (Vente, Vendu, Vente reproduction), Mort (Mort,
   Morte), Perte, Mise à jour inventaire, Autoconsommation ; naissance connue au détail d'une entrée (« née le … »). Catégorie en quatre choix : Brebis, Béliers, Agneaux nés (agneaux ET agnelles de
   renouvellement), Agnelles de renouvellement. Sexe affiché sur les lignes d'agneaux (« Naissance · femelle »). Données jamais converties.
   saveData REMPLACÉ ; jeu synthétique (indicatif 000456). */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const browser = await chromium.launch(LAUNCH);

for (const bureau of [false, true]) {
  const nom = bureau ? 'PC' : 'mobile';
  const page = await (await browser.newContext({ viewport: bureau ? { width: 1400, height: 1000 } : { width: 390, height: 844 } })).newPage();
  await page.clock.setFixedTime(new Date('2027-03-20T09:00:00'));
  if (bureau) await page.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test' }; });
  page.on('pageerror', e => { throw new Error('PAGEERROR: ' + e.message); });
  page.on('dialog', d => d.accept());
  await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);
  await page.evaluate(() => {
    DB = migrateData({}); saveData = () => true;
    DB.campagneDebut = 2026; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true;
    const E = (p, n) => '25000000456' + p + String(n).padStart(3, '0');
    const fiche = (n, mvts) => ({ id: 'b' + n, eid: E(9, n), statut: 'active', createdAt: 1, echographies: [], agnelages: [], sanitaire: [], notes: [], mouvements: mvts, controleLaitier: [], modesRepro: [], videesDefinitives: [] });
    const lamb = (n, sexe, mvts, x) => Object.assign({ sexe, adopte: false, eid: E(1, n), sanitaire: [], mouvements: mvts }, x || {});
    DB.brebis = [
      fiche(1, [{ type: 'Entrée', cause: 'Achat', date: '2024-01-01' }, { type: 'Vente reproduction', acheteur: 'Acheteur C', date: '2026-11-02' }]),
      fiche(2, [{ type: 'Entrée', cause: 'Renouvellement (agnelle devenue brebis)', date: '2026-10-05' }, { type: 'Morte', cause: 'Maladie', date: '2026-12-01' }]),
      fiche(3, [{ type: 'Entrée', cause: 'Création (ajout manuel)', date: '2024-01-01' }])
    ];
    DB.brebis[2].agnelages = [{ date: '2026-11-10', campagne: 2026, codeRepro: 'MN', lambs: [
      lamb(1, 'Mâle', [{ type: 'Entrée', cause: 'Naissance', date: '2026-11-10' }, { type: 'Vendu', acheteur: 'Acheteur C', date: '2027-01-15' }], { statutFinal: 'vendu' }),
      lamb(2, 'Femelle', [{ type: 'Entrée', cause: 'Naissance', date: '2026-11-10' }, { type: 'Mort', cause: 'Faiblesse', date: '2026-11-20' }], { statutFinal: 'mort' }),
      lamb(3, 'Femelle', [{ type: 'Entrée', cause: 'Naissance', date: '2026-11-10' }], { triStatut: 'gardée' }),
      lamb(4, 'Femelle', [{ type: 'Entrée', cause: 'Naissance', date: '2026-11-10' }], { triStatut: 'gardée' })] }];
    DB.agnelles = [{ id: 'ag3', eid: E(1, 3), statut: 'active', origine: 'née', sanitaire: [], mouvements: [{ type: 'Naissance', date: '2026-11-10' }, { type: 'Entrée', cause: 'Import (fichier généalogie UNOTEC)', date: '2026-11-10' }] }];
    DB.beliers = [{ id: 'be1', eid: E(8, 1), statut: 'actif', sanitaire: [], mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2025-01-01' }, { type: 'Mise à jour inventaire', date: '2027-02-01' }] }];
    // agnelle gardée au tri (garderAgnelleTri) ; la brebis n°2 est une ancienne agnelle passée brebis : son entrée d'agnelle est archivée au registre
    DB.agnelles.push({ id: 'ag4', eid: E(1, 4), statut: 'active', origine: 'née', sanitaire: [], mouvements: [{ type: 'Naissance', cause: null, date: '2026-11-10' }, { type: 'Entrée', cause: 'Tri (renouvellement)', date: '2027-01-10' }] });
    DB.lots = []; DB.registre = { brebis: {}, beliers: {}, agnelles: { [E(9, 2)]: { mouvements: [{ type: 'Naissance', cause: null, date: '2025-11-01' }, { type: 'Entrée', cause: 'Tri (renouvellement)', date: '2026-01-15' }] } } };
    window.__avant = JSON.stringify(DB);
  });
  const lignes = (f) => page.evaluate(f => registreMouvementsFilteredRows('', Object.assign({ categorie: '', type: '', campagne: '' }, f)).map(r => [numeroVisuel(r.eid), r.categorie, typeAfficheRegistre(r), r.detail]), f || {});
  // ================================================================ 1. un seul nom par événement
  eq(await page.evaluate(() => Array.from(new Set(registreMouvementsRows().map(r => r.type))).sort()),
    ['Achat', 'Autre entrée', 'Gardée (renouvellement)', 'Mise à jour inventaire', 'Mort', 'Naissance', "Passage d'agnelle à brebis", 'Vente', 'Vente reproduction'], nom + ' : menu Type sans doublon (Vente/Vendu, Mort/Morte, Naissance/Entrée)');
  // trois étapes distinctes d'une agnelle : Naissance, tri (Gardée), changement de campagne (Passage) ; Détail : jamais le libellé répété, seulement la naissance connue
  eq(await lignes({ type: 'Gardée (renouvellement)' }), [['61004', 'Agnelle', 'Gardée (renouvellement)', 'née le 10/11/2026'], ['61003', 'Agnelle', 'Gardée (renouvellement)', 'Import (fichier généalogie UNOTEC) · née le 10/11/2026'], ['69002', 'Agnelle', 'Gardée (renouvellement)', 'née le 01/11/2025']], nom + ' : tri = « Gardée (renouvellement) » (agnelle active, archivée, et importée ayant déjà sa « Naissance » : jamais deux naissances), Détail = naissance connue');
  eq(await lignes({ type: "Passage d'agnelle à brebis" }), [['69002', 'Brebis', "Passage d'agnelle à brebis", 'née le 01/11/2025']], nom + ' : « Passage d\'agnelle à brebis » SEULEMENT au changement de campagne (fiche brebis), Détail = naissance connue');
  eq(await lignes({ categorie: 'Agnelle', type: 'Naissance' }).then(x => x.map(l => l[0]).sort()), ['61003', '61004', '69002'], nom + ' : Naissance de chaque agnelle');
  eq(await page.evaluate(() => ['Tri (renouvellement)', 'Renouvellement (agnelle devenue brebis)', 'Renouvellement du troupeau', 'Création (ajout manuel)'].map(c => libelleTypeMouvement({ type: 'Entrée', cause: c }))),
    ['Gardée (renouvellement)', "Passage d'agnelle à brebis", 'Autre entrée', 'Autre entrée'], nom + ' : libellé (fiches, mouvements) : seules les deux causes connues, rien de deviné d\'un mot');
  eq(await lignes({ type: 'Naissance' }), [['61003', 'Agnelle', 'Naissance', ''], ['61004', 'Agnelle', 'Naissance', ''], ['61001', 'Agneau', 'Naissance · mâle', ''], ['61002', 'Agneau', 'Naissance · femelle', ''], ['69002', 'Agnelle', 'Naissance', '']], nom + ' : Naissance : agneaux et agnelle, sexe affiché');
  eq(await lignes({ type: 'Vente' }), [['61001', 'Agneau', 'Vente · mâle', 'Acheteur C']], nom + ' : Vente : l\'ancien « Vendu » compris');
  eq(await lignes({ type: 'Toutes les ventes' }), [['61001', 'Agneau', 'Vente · mâle', 'Acheteur C'], ['69001', 'Brebis', 'Vente reproduction', 'Acheteur C']], nom + ' : « Toutes les ventes » : Vente et Vente reproduction ensemble');
  eq(await lignes({ type: 'Mort' }), [['69002', 'Brebis', 'Mort', 'Maladie'], ['61002', 'Agneau', 'Mort · femelle', 'Faiblesse']], nom + ' : Mort : Mort et Morte réunis');
  eq(await lignes({ type: 'Mise à jour inventaire' }), [['68001', 'Bélier', 'Mise à jour inventaire', '']], nom + ' : mise à jour inventaire : séparée de la perte, détail vide');
  // ================================================================ 2. quatre catégories
  eq(await lignes({ categorie: 'Agneaux nés', type: 'Naissance', campagne: '2026' }).then(x => x.length), 4, nom + ' : Agneaux nés + Naissance + campagne 2027 : tous les agneaux nés, renouvellement compris');
  eq(await lignes({ categorie: 'Agnelle', type: 'Naissance', campagne: '2026' }).then(x => x.map(l => l[0])), ['61003', '61004'], nom + ' : Agnelles de renouvellement seules');
  eq(await lignes({ categorie: 'Agneaux nés', type: 'Vente' }).then(x => x.map(l => l[0])), ['61001'], nom + ' : Agneaux nés + Vente');
  // ================================================================ 3. écran : menus
  await page.evaluate(() => { registreView = 'mouvements'; render('registre'); });
  const menus = await page.evaluate(() => [...document.querySelectorAll('select.registre-col-filter[data-col="categorie"] option')].map(o => o.textContent));
  eq(menus, [bureau ? 'Toutes' : 'Catégorie', 'Brebis', 'Béliers', 'Agneaux nés', 'Agnelles de renouvellement'], nom + ' : menu Catégorie en quatre choix');
  await page.selectOption('select.registre-col-filter[data-col="categorie"]', 'Agneaux nés');
  await page.selectOption('select.registre-col-filter[data-col="type"]', 'Naissance');
  check(/Naissance · femelle/.test(await page.evaluate(() => document.getElementById('app').innerText)), nom + ' : écran : « Naissance · femelle » affiché');
  // ================================================================ 4. compteurs ; données jamais converties
  eq(await page.evaluate(() => { const m = registreIndicateursPc().mouvements; return [m.total, m.entrees, m.ventes, m.morts]; }), [17, 12, 2, 3], nom + ' : compteurs = regroupements du menu Type (naissance d\'agnelle en entrée, vente d\'agneau en vente)');
  check(await page.evaluate(() => JSON.stringify(DB) === window.__avant), nom + ' : rien n\'est écrit (affichage seul)');
  // ================================================================ 5. PDF du registre : libellé en clair, aucun caractère hors de la police (« ? »)
  await page.selectOption('select.registre-col-filter[data-col="categorie"]', '');
  await page.selectOption('select.registre-col-filter[data-col="type"]', '');
  const pdf = await page.evaluate(async () => {
    const textes = [], perdus = [], orig = pdfTextBytes;
    pdfTextBytes = function (t) { textes.push(String(t)); [...String(t)].forEach(ch => { const o = ch.codePointAt(0); if ((o > 255 || (o >= 0x80 && o <= 0x9f)) && !(o in PDF_WINANSI_SPECIALS)) perdus.push(ch); }); return orig(t); };
    const vrai = saveOrShareBinaryFile; saveOrShareBinaryFile = async () => {};
    try { registreView = 'mouvements'; await exportRegistrePdf(); } finally { pdfTextBytes = orig; saveOrShareBinaryFile = vrai; }
    return { passage: textes.filter(t => t === "Passage d'agnelle à brebis").length, gardee: textes.filter(t => t === 'Gardée (renouvellement)').length, tri: textes.some(t => /Tri \(renouvellement\)|agnelle devenue brebis/.test(t)), perdus };
  });
  eq([pdf.passage, pdf.gardee, pdf.tri], [1, 3, false], nom + ' : PDF du registre : « Passage d\'agnelle à brebis » une fois (bascule), « Gardée (renouvellement) » trois fois (tri, et import d\'une agnelle déjà née), aucune cause répétée au détail');
  const xl = await page.evaluate(async () => {
    let feuilles = null; const vraiB = buildXlsxWorkbook, vraiS = saveOrShareBinaryFile;
    buildXlsxWorkbook = async f => { feuilles = JSON.parse(JSON.stringify(f)); return new Uint8Array([1]); }; saveOrShareBinaryFile = async () => {};
    try { await exportRegistreXlsx(); } finally { buildXlsxWorkbook = vraiB; saveOrShareBinaryFile = vraiS; }
    return feuilles.find(f => f.name === 'Mouvements').rows.filter(r => /Gardée|Passage/.test(r[2])).map(r => [r[1], r[2], r[3]]);
  });
  eq(xl.sort(), [['Agnelle', 'Gardée (renouvellement)', 'Import (fichier généalogie UNOTEC) · née le 10/11/2026'], ['Agnelle', 'Gardée (renouvellement)', 'née le 01/11/2025'], ['Agnelle', 'Gardée (renouvellement)', 'née le 10/11/2026'], ['Brebis', "Passage d'agnelle à brebis", 'née le 01/11/2025']], nom + ' : Excel du registre : mêmes libellés, Détail = naissance connue');
  eq(pdf.perdus, [], nom + ' : PDF du registre : aucun caractère absent de la police (imprimé « ? »)');
  console.log('OK ' + nom + ' : registre Mouvements unifié (types, catégories, sexe, compteurs, lecture seule).');
  await page.context().close();
}
await browser.close();
console.log('\nTOUS LES TESTS « REGISTRE : TYPES UNIFIÉS » SONT PASSÉS (jeu synthétique, aucune donnée réelle)');
