/* Moyennes TROUPEAU du contrôle laitier (22/12) : UNE fonction, moyennesTroupeauControle, lue par l'Accueil (mobile et PC), l'écran Contrôle laitier
   (mobile et PC) et ses exports.
   1. Résumé SIEOL présent = chiffres officiels (nb_brebis, mL à la traite, L/jour = moy_jour_troupeau_ml tel quel, anomalies) ; sans résumé = calcul sur TOUTES
      les brebis contrôlées (sorties et registre compris), jamais converti en L/jour.
   2. Accueil : mêmes lignes et même texte sur mobile et PC ; « 300 brebis · 1,80 L/jour » ; graphique PC des seuls L/jour.
   3. Écran Contrôle laitier : « SIEOL · N brebis » / « calculé sur N brebis », anomalies du troupeau dans le récapitulatif.
   4. Import du résumé à 60 colonnes : un champ absent du résumé enregistré est AJOUTÉ sans conflit (montré dans l'aperçu, écrit à la confirmation),
      une valeur présente et différente reste un conflit Garder / Remplacer ; « Garder » ajoute quand même les champs absents.
   5. Après un changement de campagne, puis des sorties de brebis : les chiffres troupeau N-1 restent IDENTIQUES.
   6. Sur place seulement (jamais dans le dépôt) : vraie sauvegarde + vrai résumé (OVILOG_CL_SAUVEGARDE, OVILOG_CL_RESUME, chiffres attendus dans
      OVILOG_CL_ATTENDU = « brebis:L/jour:mL à la traite;… », un contrôle par morceau, ex. 300:1,80:1200) ; sinon « SKIP … SAUTÉ ».
   Jeu FICTIF (indicatif 000456), aucune donnée réelle. */
import { chromium } from 'playwright';
import { readFileSync, existsSync } from 'fs';
import { LAUNCH, URL_APP } from './lib/config.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const browser = await chromium.launch(LAUNCH);

async function ouvrir(bureau) {
  const page = await (await browser.newContext({ viewport: bureau ? { width: 1440, height: 1000 } : { width: 390, height: 900 } })).newPage();
  await page.clock.setFixedTime(new Date('2027-01-25T09:00:00'));
  if (bureau) await page.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
  page.on('pageerror', e => { throw new Error('PAGEERROR: ' + e.message); });
  page.__dialogues = []; page.on('dialog', d => { page.__dialogues.push(d.message()); d.accept(); });
  await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);
  await page.evaluate('window.jeu = ' + jeu.toString());   // jeu fictif disponible dans la page
  return page;
}
// Campagne en cours 2026 (affichée 2027), précédente 2025 (affichée 2026). 6 brebis contrôlées en 2025 : 2 vendues depuis, 1 au registre seulement.
function jeu() {
  DB = migrateData({});
  const eid = n => '250000045600' + String(n).padStart(3, '0');
  const ctl = (c, n, q) => ({ campagne: 2025, controle: c, date: ['2026-02-04', '2026-03-25', '2026-05-12'][c - 1], quantite: q, id: 'c' + n + '-' + c });
  const fiche = (n, o) => Object.assign({ id: 'b' + n, eid: eid(n), statut: 'active', createdAt: 1, numeroCourtTravailSieol: String(100 + n), echographies: [], agnelages: [], sanitaire: [], notes: [],
    mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2024-01-01' }], controleLaitier: [], modesRepro: [] }, o || {});
  DB.campagneDebut = 2026; DB.campagneInitialisee = true; DB.campagneDateDemarrage = '2026-10-01';
  DB.exploitation = Object.assign({}, DB.exploitation, { typeSuivi: 'cls', indicatifMarquage: '000456' });
  DB.brebis = [1, 2, 3, 4, 5].map(n => fiche(n, { controleLaitier: [ctl(1, n, 1000 + n * 100), ctl(2, n, 900 + n * 100), ctl(3, n, 700 + n * 100)] }));
  DB.brebis[3].statut = 'vendue'; DB.brebis[3].mouvements.push({ type: 'Vente', acheteur: 'Acheteur C', date: '2026-06-01' });
  DB.brebis[4].statut = 'morte'; DB.brebis[4].mouvements.push({ type: 'Mort', date: '2026-06-10' });
  DB.registre = { brebis: { [eid(9)]: { controleLaitier: [ctl(1, 9, 2000), ctl(2, 9, 1800)], mouvements: [{ type: 'Vente', date: '2026-04-01' }] } }, beliers: {}, agnelles: {} };
  DB.resumeControleLaitier = [];
  window.__saves = 0; saveData = () => { window.__saves++; return true; };
}
const RESUME_2025 = [
  { campagne: 2025, controle: 1, date: '2026-02-04', laitTotal: 30, laitControle: 18.6, coefAc: 1.6, nbBrebis: 12, laitTroupeau: 2505, moyTraiteTroupeau: 1550, anomalies: { 1: { ant: 0, adu: 2, troupeau: 2 }, 8: { ant: 1, adu: 0, troupeau: 1 } } },
  { campagne: 2025, controle: 2, date: '2026-03-25', laitTotal: 28, laitControle: 16.8, coefAc: 1.7, nbBrebis: 12 }   // ancien résumé : sans valeur journalière
];

// ================================================================ 1. la fonction unique
{
  const p = await ouvrir(false);
  await p.evaluate(() => jeu());
  const calc = await p.evaluate(() => Object.values(moyennesTroupeauControle(2025)).map(m => [m.controle, m.source, m.nbBrebis, Math.round(m.mlTraite), m.mlJour]));
  // C1 : brebis 1 à 5 (1100…1500) + registre 2000 = 6 brebis, (1100+1200+1300+1400+1500+2000)/6 = 1417 ; C3 : 5 brebis, (800…1200)/5 = 1000
  eq(calc, [[1, 'calcul', 6, 1417, null], [2, 'calcul', 6, 1300, null], [3, 'calcul', 5, 1000, null]], 'sans résumé : calcul sur toutes les brebis contrôlées, vendues, mortes et registre compris, jamais en L/jour');
  await p.evaluate(r => { DB.resumeControleLaitier = r; }, RESUME_2025);
  const sieol = await p.evaluate(() => Object.values(moyennesTroupeauControle(2025)).map(m => [m.controle, m.source, m.nbBrebis, Math.round(m.mlTraite), m.mlJour]));
  eq(sieol, [[1, 'sieol', 12, 1550, 2505], [2, 'sieol', 12, 1400, null], [3, 'calcul', 5, 1000, null]], 'résumé SIEOL : nb_brebis, moy_traite (sinon éprouvettes ÷ brebis), moy_jour tel quel ; contrôle sans résumé : calcul');
  eq(await p.evaluate(() => [texteLJourTroupeau(2405), texteLJourTroupeau(2368), texteLJourTroupeau(1907), texteLJourTroupeau(2505)].map(t => t.replace(/\u00a0/g, ' '))), ['2,41 L/jour', '2,37 L/jour', '1,91 L/jour', '2,51 L/jour'], 'L/jour arrondi depuis les mL entiers (2 405 mL = 2,41, jamais 2,40)');
  eq(await p.evaluate(() => window.__saves), 0, 'lecture seule : rien d\'enregistré');
  await p.close();
  console.log('OK 1 moyennesTroupeauControle : résumé SIEOL officiel, sinon calcul sur toutes les brebis contrôlées (sorties et registre compris).');
}

// ================================================================ 2. Accueil : mobile et PC identiques
const lignesAccueil = async (p, pc) => { await p.evaluate(() => render('home')); await p.waitForTimeout(150); return p.evaluate(sel => [...document.querySelectorAll(sel + ' .ac-cl2-l')].map(l => [l.querySelector('.ac-cl2-t').textContent, l.querySelector('.ac-cl-n').textContent.replace(/\u00a0/g, ' '), l.querySelector('.ac-cl-n1').textContent.replace(/\u00a0/g, ' ')]), pc ? '#bloc-controle-laitier' : '#ac-controle-laitier'); };
{
  const vues = {};
  for (const pc of [false, true]) {
    const p = await ouvrir(pc);
    await p.evaluate(r => { jeu(); DB.resumeControleLaitier = r; render('home'); }, RESUME_2025);
    await p.waitForTimeout(200);
    vues[pc ? 'pc' : 'mobile'] = await lignesAccueil(p, pc);
    if (pc) {
      const g = await p.evaluate(() => ({ rect: document.querySelectorAll('#bloc-controle-laitier svg rect').length, valeurs: [...document.querySelectorAll('#bloc-controle-laitier svg text.v')].map(t => t.textContent) }));
      eq(g, { rect: 1, valeurs: ['2,51'] }, 'PC : le graphique ne porte que les L/jour (résumé SIEOL), jamais une moyenne à la traite');
    }
    eq(await p.evaluate(() => window.__saves), 0, 'Accueil : rien d\'enregistré');
    await p.close();
  }
  eq(vues.mobile, [['1er contrôle', '—', '12 brebis · 2,51 L/jour'], ['2e contrôle', '—', '12 brebis · 1 400 mL à la traite (SIEOL)'], ['3e contrôle', '—', '1 000 mL à la traite · calculé sur 5 brebis']],
    'Accueil : L/jour du résumé, sinon mL à la traite avec sa source ; campagne en cours sans contrôle : —');
  eq(vues.pc, vues.mobile, 'Accueil PC = Accueil mobile (mêmes lignes, même texte)');
  console.log('OK 2 Accueil : L/jour du résumé SIEOL, mL à la traite sinon, mobile et PC identiques, graphique PC des seuls L/jour.');
}

// ================================================================ 3. écran Contrôle laitier (campagne en cours)
for (const pc of [false, true]) {
  const p = await ouvrir(pc);
  await p.evaluate(() => {
    jeu();
    DB.brebis.forEach((b, i) => { b.controleLaitier.push({ campagne: 2026, controle: 1, date: '2027-01-20', quantite: 2000 + i * 100, id: 'n' + i }); });
    DB.resumeControleLaitier = [{ campagne: 2026, controle: 1, date: '2027-01-20', laitTotal: 40, laitControle: 22.5, nbBrebis: 15, laitTroupeau: 2700, anomalies: { 8: { ant: 0, adu: 3, troupeau: 3 } } }];
    render('controle-laitier');
  });
  await p.waitForTimeout(300);
  const carte = await p.evaluate(() => [...document.querySelectorAll('#cl-moyennes .cl-moy')].map(e => [e.querySelector('.cl-moy-l').textContent, e.querySelector('.cl-moy-v').textContent.replace(/\u00a0/g, ' '), (e.querySelector('.cl-moy-n') || { textContent: '' }).textContent]).filter(x => x[1] !== '—'));
  eq(carte, [['C1', '1 500 mL', 'SIEOL · 15 brebis']], (pc ? 'PC' : 'mobile') + ' : moyenne à la traite du résumé (éprouvettes ÷ brebis), « SIEOL · N brebis »');
  const ano = await p.evaluate(() => (document.getElementById('cl-recap-anomalies') || { textContent: '' }).textContent);
  check(/Anomalies du troupeau \(SIEOL\)/.test(ano) && /08 · Mammite : 3/.test(ano), (pc ? 'PC' : 'mobile') + ' : anomalies du troupeau du résumé dans le récapitulatif : ' + ano);
  eq(await p.evaluate(() => window.__saves), 0, 'Contrôle laitier : rien d\'enregistré');
  await p.close();
}
console.log('OK 3 Contrôle laitier : « SIEOL · N brebis » ou « calculé sur N brebis », anomalies du troupeau du résumé.');

// ================================================================ 4. import du résumé à 60 colonnes : ajouts sans conflit, conflits Garder / Remplacer
const ENTETE = 'num_controle;date_controle;lait_total;lait_controle;nb_brebis;nb_ech;coef_ac;nb_antenaises;nb_adultes;somme_prod_antenaises_l;somme_prod_adultes_l;somme_prod_troupeau_l;moy_traite_antenaises_ml;moy_traite_adultes_ml;moy_traite_troupeau_ml;moy_jour_antenaises_ml;moy_jour_adultes_ml;moy_jour_troupeau_ml;'
  + [1, 2, 3, 4, 5, 6, 7, 8, 9, 11].map(x => `ano${x}_ant;ano${x}_adu;ano${x}_troupeau`).join(';');
const ligne = (c, date, tank, eprouv, nbB, coef, nbA, nbD, mtT, mjT, ano8) => [c, date, tank, eprouv, nbB, 0, coef, nbA, nbD, '1,00', '2,00', '3,00', 1000, 1100, mtT, 1500, 1600, mjT, ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 11].flatMap(x => x === 8 ? [0, ano8, ano8] : [0, 0, 0])].join(';');
async function importer(p, csv, choix) {
  await p.evaluate(() => { parametresTab = 'imports'; renderParametresImports.autres = true; render('parametres'); });
  await p.waitForTimeout(850); await p.click('#btn-import-controle-laitier');
  await p.setInputFiles('#depot-fichier', { name: 'resume.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await p.waitForSelector('#ic-questions'); await p.click('#ic-q-campagne .ic-choix >> nth=0'); await p.waitForTimeout(850); await p.click('#ic-continuer');   // contrôle de la campagne précédente : demandé
  await p.waitForSelector('#ic-enregistrer', { timeout: 5000 });
  const apercu = await p.evaluate(() => ({ ajouts: (document.getElementById('ic-avis') || { innerText: '' }).innerText.replace(/\s+/g, ' ').replace(/\u00a0/g, ' '), conflits: !!document.getElementById('ic-deja'), ecrit: window.__saves }));
  if (choix) await p.click(`.ic-deja[data-v="${choix === 'garder' ? 'ovilog' : 'fichier'}"]`);
  await p.waitForTimeout(850); await p.click('#ic-enregistrer'); await p.waitForSelector('#import-controle-laitier');
  return apercu;
}
{
  const p = await ouvrir(true);
  await p.evaluate(r => { jeu(); DB.resumeControleLaitier = JSON.parse(JSON.stringify(r)).map(x => { delete x.laitTroupeau; delete x.moyTraiteTroupeau; delete x.anomalies; return x; }); }, RESUME_2025);
  // C1 : mêmes valeurs que l'enregistré + champs absents ; C2 : idem ; fichier « 60 colonnes »
  const csv = ENTETE + '\n' + ligne(1, '04/02/2026', 30, '18,6', 12, '1,6', 2, 10, 1550, 2505, 1) + '\n' + ligne(2, '25/03/2026', 28, '16,8', 12, '1,7', 2, 10, 1400, 2380, 0) + '\n';
  const a = await importer(p, csv, null);
  check(!a.conflits, 'champs absents de l\'enregistré : aucun conflit');
  check(/Résumé du C1, .*lait par jour du troupeau 2 505 mL/.test(a.ajouts) && /moyenne à la traite du troupeau 1 550 mL/.test(a.ajouts) && /anomalies du troupeau 08 · Mammite : 1/.test(a.ajouts) && /Résumé du C2, .*lait par jour du troupeau 2 380 mL/.test(a.ajouts), 'aperçu : informations ajoutées, visibles avant la confirmation : ' + a.ajouts);
  eq(a.ecrit, 0, 'rien n\'est écrit avant la confirmation');
  const apres = await p.evaluate(() => DB.resumeControleLaitier.map(r => [r.controle, r.nbBrebis, r.laitTotal, r.laitTroupeau, r.moyTraiteTroupeau, r.anomalies && r.anomalies[8] && r.anomalies[8].troupeau]));
  eq(apres, [[1, 12, 30, 2505, 1550, 1], [2, 12, 28, 2380, 1400, 0]], 'confirmation : champs absents ajoutés, valeurs enregistrées gardées');
  eq((await lignesAccueil(p, true)).map(l => l[2]), ['12 brebis · 2,51 L/jour', '12 brebis · 2,38 L/jour', '1 000 mL à la traite · calculé sur 5 brebis'], 'Accueil après import : L/jour des résumés complétés');
  // valeur présente et DIFFÉRENTE (C1 : 13 brebis au lieu de 12) : conflit ; « Garder » garde 12
  const csv2 = ENTETE + '\n' + ligne(1, '04/02/2026', 30, '18,6', 13, '1,6', 2, 10, 1550, 2505, 1) + '\n';
  const b = await importer(p, csv2, 'garder');
  check(b.conflits, 'valeur présente et différente : conflit Garder / Remplacer');
  eq(await p.evaluate(() => DB.resumeControleLaitier.find(r => r.controle === 1).nbBrebis), 12, '« Garder l\'actuel » : 12 brebis gardées');
  await importer(p, csv2, 'remplacer');
  eq(await p.evaluate(() => DB.resumeControleLaitier.find(r => r.controle === 1).nbBrebis), 13, '« Remplacer » : 13 brebis du fichier');
  eq(await p.evaluate(() => DB.brebis.every(b => b.controleLaitier.length === 3) && Object.keys(DB.registre.brebis).length === 1 && DB.brebis.length === 5), true, 'aucune valeur individuelle touchée, aucune fiche créée');
  await p.close();
  console.log('OK 4 import du résumé : champs absents ajoutés sans conflit (aperçu, écrits à la confirmation), valeur différente = conflit Garder / Remplacer.');
}

// ================================================================ 5. changement de campagne puis sorties : chiffres troupeau N-1 identiques
{
  const p = await ouvrir(false);
  await p.evaluate(r => {
    jeu();
    // campagne EN COURS = 2025 (ses contrôles et ses résumés), avant la bascule vers 2026
    DB.campagneDebut = 2025; DB.campagneDateDemarrage = '2025-10-01';
    DB.resumeControleLaitier = r;
  }, RESUME_2025);
  await p.clock.setFixedTime(new Date('2026-09-30T09:00:00'));
  const avant = await p.evaluate(() => JSON.stringify(Object.values(moyennesTroupeauControle(2025)).map(m => [m.controle, m.source, m.nbBrebis, Math.round(m.mlTraite), m.mlJour, texteMoyenneTroupeauAccueil(m)])));
  const res = await p.evaluate(async () => { const r = await executerChangementCampagne(); return { ok: r && r.ok, campagne: DB.campagneDebut }; });
  eq(res, { ok: true, campagne: 2026 }, 'changement de campagne fait (2025 → 2026)');
  const apresBascule = await p.evaluate(() => JSON.stringify(Object.values(moyennesTroupeauControle(DB.campagneDebut - 1)).map(m => [m.controle, m.source, m.nbBrebis, Math.round(m.mlTraite), m.mlJour, texteMoyenneTroupeauAccueil(m)])));
  eq(apresBascule, avant, 'après le changement de campagne : chiffres troupeau de la campagne devenue N-1 identiques');
  await p.evaluate(() => {
    ['b1', 'b2'].forEach(id => { const b = DB.brebis.find(x => x.id === id); if (b) { b.statut = 'vendue'; b.mouvements.push({ type: 'Vente', acheteur: 'Acheteur C', date: '2026-10-15' }); } });
    const m = DB.brebis.find(x => x.id === 'b3'); if (m) { m.statut = 'morte'; m.mouvements.push({ type: 'Mort', date: '2026-10-20' }); }
  });
  const apresSorties = await p.evaluate(() => JSON.stringify(Object.values(moyennesTroupeauControle(DB.campagneDebut - 1)).map(m => [m.controle, m.source, m.nbBrebis, Math.round(m.mlTraite), m.mlJour, texteMoyenneTroupeauAccueil(m)])));
  eq(apresSorties, avant, 'après des sorties de brebis : chiffres troupeau N-1 toujours identiques (SIEOL et calculés)');
  await p.evaluate(() => render('home'));
  eq((await lignesAccueil(p, false)).map(l => l[2]), ['12 brebis · 2,51 L/jour', '12 brebis · 1 400 mL à la traite (SIEOL)', '1 000 mL à la traite · calculé sur 5 brebis'], 'Accueil : N-1 après bascule et sorties');
  await p.close();
  console.log('OK 5 changement de campagne puis sorties : chiffres troupeau N-1 identiques.');
}

// ================================================================ 6. vrais fichiers, sur place seulement (jamais dans le dépôt)
{
  const S = process.env.OVILOG_CL_SAUVEGARDE, R = process.env.OVILOG_CL_RESUME, A = process.env.OVILOG_CL_ATTENDU;
  if (!S || !R || !A || !existsSync(S) || !existsSync(R)) console.log('SKIP 6 vrais fichiers (OVILOG_CL_SAUVEGARDE, OVILOG_CL_RESUME, OVILOG_CL_ATTENDU absents) : SAUTÉ');
  else {
    const attendu = A.split(';').map(x => x.split(':'));
    const p = await ouvrir(true);
    await p.evaluate(txt => { DB = migrateData(JSON.parse(txt)); window.__saves = 0; saveData = () => { window.__saves++; return true; }; }, readFileSync(S, 'utf8'));
    await importer(p, readFileSync(R, 'utf8'), null);
    const lignes = await lignesAccueil(p, true);
    const pc = lignes.map(l => l[2]);
    const p2 = await ouvrir(false);
    await p2.evaluate(txt => { DB = migrateData(JSON.parse(txt)); saveData = () => true; render('home'); }, await p.evaluate(() => JSON.stringify(DB)));
    eq((await lignesAccueil(p2, false)).map(l => l[2]), pc, 'vrais fichiers : Accueil mobile = PC');
    eq(pc, attendu.map(([b, l]) => b + ' brebis · ' + l + ' L/jour'), 'vrais fichiers : Accueil N-1');
    eq(await p.evaluate(() => Object.values(moyennesTroupeauControle(DB.campagneDebut - 1)).map(m => String(Math.round(m.mlTraite)))), attendu.map(x => x[2]), 'vrais fichiers : mL à la traite N-1');
    await p.close(); await p2.close();
    console.log('OK 6 vrais fichiers : ' + pc.join(' / '));
  }
}
await browser.close();
console.log('test_moyennes_troupeau_sieol : OK');
