/* AGNELLES DÉJÀ ACHETÉES, SANS DATE DE NAISSANCE (décision du propriétaire, 30/12/2026 ; PC et mobile). La Déclaration demande « Ces N agnelles ont sans doute plus de 6 mois. Les
   compter ? » : seulement celles dont la campagne de naissance est terminée d'après la boucle ; une case par bête, nombre avant / après ; posée une seule fois, on peut changer d'avis ;
   on note la réponse, jamais une date de naissance ; Annuler = données exactes d'avant. Fichier du vendeur redéposé : la vraie date passe avant la réponse.
   Troupeau de départ : les naissances du fichier sont gardées ; une fiche déjà enregistrée ne change pas. Bêtes INVENTÉES. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { xlsx } from './lib/classeur.mjs';
const check = (c, m) => { if (!c) throw new Error('FAIL: ' + m); };
const eq = (a, b, m) => check(JSON.stringify(a) === JSON.stringify(b), m + ' : ' + JSON.stringify(a) + ' au lieu de ' + JSON.stringify(b));
const nav = await chromium.launch(LAUNCH), err = [];
async function ouvrir(pc, jour) {
  const ctx = await nav.newContext({ viewport: pc ? { width: 1400, height: 1000 } : { width: 390, height: 844 }, acceptDownloads: true });
  if (pc) await ctx.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
  const p = await ctx.newPage(); await p.clock.setFixedTime(new Date(jour + 'T09:00:00'));
  p.on('pageerror', e => err.push(e.message)); p.on('dialog', d => { err.push('boîte : ' + d.message()); d.accept(); });
  await p.goto(URL_APP, { waitUntil: 'load' }); await p.waitForTimeout(200);
  let dernier = 0; p.clic = async s => { await p.waitForTimeout(Math.max(0, 850 - (Date.now() - dernier))); await p.click(s); dernier = Date.now(); await p.waitForTimeout(100); };
  p.texte = s => p.$eval(s, e => e.innerText.replace(/\s+/g, ' ').trim()); return p;
}
// Élevage 000456, campagne 2027 (depuis le 01/08/2026), Ovilog commencé en 2025
const troupeau = () => {
  DB = migrateData({}); DB.campagneDebut = 2026; DB.campagneDateDebut = '2026-08-01'; DB.campagneDateFin = '2027-07-31'; DB.campagneInitialisee = true; DB.campagneDateDemarrage = '2026-08-01';
  DB.exploitation = Object.assign(DB.exploitation || {}, { nom: 'Élevage du Test', typeSuivi: 'cls', indicatifMarquage: '000456', campagneMoisDebut: 8, campagneJourDebut: 1 });
  const a = (id, onze, d, plus) => Object.assign({ id, eid: '2500' + onze, origine: 'achetée', createdAt: Date.parse(d + 'T10:00:00'), dateEntree: d, pere: '', mere: '', sanitaire: [], mouvements: [{ id: 'm' + id, type: 'Entrée', cause: 'Achat', date: d }] }, plus);
  DB.brebis = [a('b1', '00045651056', '2025-09-01', { statut: 'active', echographies: [], agnelages: [], notes: [], controleLaitier: [], modesRepro: [] })];
  DB.agnelles = [
    ...[1, 2, 3, 4, 5].map(i => a('v' + i, '0007896109' + i, '2026-10-15')),        // boucle 6, campagne 2026 terminée : à demander
    a('n1', '00078971001', '2026-11-20'),                                            // boucle de la campagne en cours : jamais demandée
    a('d1', '00078961050', '2026-10-15', { dateNaissance: '2026-01-10' }),           // naissance connue : comptée, jamais demandée
    a('p1', '00078961060', '2026-05-15'),                                            // achetée depuis plus de 6 mois : déjà comptée
    a('s1', '00078961070', '2026-10-15', { statut: 'vendue', mouvements: [{ id: 'ms1', type: 'Entrée', cause: 'Achat', date: '2026-10-15' }, { id: 'ms2', type: 'Vente', date: '2026-12-01' }] }),   // sortie avant le 1er janvier
    a('x1', '00078961080', '2027-01-10'),                                            // achetée après le 1er janvier
    a('i1', '00045661090', '2026-10-15', { origine: 'née', mouvements: [{ id: 'mi1', type: 'Naissance', date: '2025-11-02' }, { id: 'mi2', type: 'Entrée', cause: 'Tri (renouvellement)', date: '2026-10-15' }] })   // née ici
  ];
  saveData(DB); declarationAnneeSelectionnee = 2027; render('declaration-annuelle');
};
const agnelles = p => p.evaluate(() => declarationAnnuelleChiffres(2027).recensement.agnelles), reste = p => p.evaluate(() => { const c = declarationAnnuelleChiffres(2027); delete c.recensement.agnelles; delete c.ageAgnelles; return JSON.stringify(c); });
const reponses = p => p.evaluate(() => DB.agnelles.map(a => (a.mouvements[0].plusDeSixMois || '-')).join(' ')), base = p => p.evaluate(() => JSON.stringify(DB)), stock = p => p.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem(DB_KEY)).agnelles));
for (const pc of [true, false]) {
  const q = pc ? 'PC' : 'mobile', p = await ouvrir(pc, '2027-01-15'); await p.evaluate(troupeau); await p.waitForTimeout(100);
  eq(await agnelles(p), 3, q + ' : avant toute réponse, comme avant'); const avant = await base(p), autres = await reste(p);
  const T = await p.texte('#decl-age'); check(T.startsWith('Ces 5 agnelles ont sans doute plus de 6 mois. Les compter ?') && [1, 2, 3, 4, 5].every(i => T.includes('FR 000789 6109' + i)) && !/71001|61050|61060|61070|61080|61090/.test(T), q + ' : question ' + T);
  check(/01\/01\/2027 : 3 → 8/.test(T) && /Compter ces 5 agnelles/.test(T), q + ' : avant / après ' + T); check(!/EID/.test(T), q + ' : EID');
  eq(await base(p), avant, q + ' : rien d\'écrit avant la réponse');
  check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), q + ' : rien ne déborde');
  await p.click('.decl-age-case[data-eid="250000078961093"]'); check(/3 → 7/.test(await p.texte('#decl-age-compte')), q + ' : une case décochée'); eq(await p.texte('#decl-age-oui'), 'Compter les 4 agnelles cochées', q);
  await p.clic('#decl-age-oui'); eq([await agnelles(p), await reponses(p)], [7, 'oui oui non oui oui - - - - - -'], q + ' : réponse notée');
  check(await p.evaluate(() => DB.agnelles.filter(a => a.dateNaissance).length === 1), q + ' : aucune date de naissance inventée'); eq(await reste(p), autres, q + ' : rien d\'autre ne change dans la Déclaration');
  check((await stock(p)).includes('"plusDeSixMois":"oui"'), q + ' : gardé sur l\'appareil'); check(!(await p.$('#decl-age')), q + ' : question posée une seule fois');
  eq(await p.texte('#decl-age-dit'), '4 agnelles achetées sans date de naissance : comptées d\'après votre réponse (1 pas comptée). Changer', q);
  await p.click('.tri-snack button'); await p.waitForTimeout(150); eq(await base(p), avant, q + ' : Annuler = données exactes d\'avant'); check(await p.$('#decl-age'), q + ' : la question revient');
  // « Ne pas les compter », puis changer d'avis
  await p.clic('#decl-age-non'); eq([await agnelles(p), !!(await p.$('#decl-age'))], [3, false], q + ' : non = comme avant, plus demandé'); check(/5 agnelles achetées sans date de naissance : pas comptées/.test(await p.texte('#decl-age-dit')), q);
  await p.evaluate(() => { saveData(DB); render('home'); render('declaration-annuelle'); }); check(!(await p.$('#decl-age')), q + ' : écran rouvert, pas redemandé');
  await p.clic('#decl-age-changer'); check(/3 → 3/.test(await p.texte('#decl-age-compte')) && (await p.texte('#decl-age-oui')) === 'N\'en compter aucune', q + ' : ' + await p.texte('#decl-age-compte'));
  for (const i of [1, 2]) await p.click(`.decl-age-case[data-eid="25000007896109${i}"]`); await p.clic('#decl-age-oui'); eq([await agnelles(p), await reponses(p)], [5, 'oui oui non non non - - - - - -'], q + ' : avis changé');
  await p.clic('#decl-age-changer'); check(/5 → 5/.test(await p.texte('#decl-age-compte')), q + ' : rouvert avec les réponses ' + await p.texte('#decl-age-compte')); await p.clic('#decl-age-non'); eq(await agnelles(p), 5, q + ' : Annuler ne change rien');
  // une nouvelle agnelle : elle seule est demandée
  await p.evaluate(() => { DB.agnelles.push({ id: 'v9', eid: '250000078961099', origine: 'achetée', createdAt: Date.now(), dateEntree: '2026-12-20', sanitaire: [], mouvements: [{ id: 'mv9', type: 'Entrée', cause: 'Achat', date: '2026-12-20' }] }); saveData(DB); render('declaration-annuelle'); });
  check(/^Cette agnelle a sans doute plus de 6 mois. La compter \?/.test(await p.texte('#decl-age')) && (await p.$$('.decl-age-case')).length === 1, q + ' : elle seule');
  await p.evaluate(() => { DB.agnelles.pop(); saveData(DB); render('declaration-annuelle'); });
  // autres 1ers janviers, PDF, Réglementaire
  eq(await p.evaluate(() => [2026, 2027].map(a => agnellesAgeAConfirmer(a).length)), [0, 5], q + ' : 1er janvier où elles n\'étaient pas là');
  const pdf = await p.evaluate(() => new TextDecoder('latin1').decode(buildDeclarationAnnuellePdfBytes(2027, declarationAnnuelleChiffres(2027)))); check(/2 agnelles achet.es sans date de naissance : compt.es d'apr.s la r.ponse de l'.leveur/.test(pdf), q + ' : le PDF le dit');
  if (!pc) { await p.close(); continue; }
  // ---------- fichier du vendeur redéposé : la vraie date passe avant la réponse ----------
  const LISTE = [['N° officiel', 'Né le'], ['FR00078961091', '20/10/2026'], ['FR00078961092', '02/03/2026'], ['FR00078961093', '15/02/2026'], ['FR00078961094', '10/11/2025'], ['FR00045651056', '01/02/2025']];
  const deposer = async (L, mode) => { await p.evaluate(m => { parametresTab = 'imports'; render('parametres'); ouvrirDepotAnimaux(m, 'agnelle'); }, mode); await p.setInputFiles('#da-fichier', { name: 'vendeur.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.from(xlsx([{ nom: 'Feuil1', lignes: L }])) }); await p.waitForFunction(() => currentView === 'import-animaux'); await p.waitForTimeout(150); if (await p.$('#ia-questions')) await p.clic('#ia-continuer'); };
  const av = await base(p); await deposer(LISTE, 'achat'); const A = await p.texte('#ia-avis');
  check(/3 dates de naissance ajoutées à des agnelles déjà achetées/.test(A) && /au 01\/01\/2027 : 5 → 7\./.test(A) && /pas gardée : .*61091 \(20\/10\/2026\)/.test(A) && /n'est ajoutée qu'aux agnelles achetées/.test(A), 'aperçu : ' + A); eq(await base(p), av, 'aperçu : rien d\'écrit');
  await p.clic('#ia-enregistrer'); await p.waitForTimeout(150); eq(await p.evaluate(() => [DB.agnelles.slice(0, 5).map(a => a.dateNaissance || null), DB.brebis[0].dateNaissance || null]), [[null, '2026-03-02', '2026-02-15', '2025-11-10', null], null], 'fiches des agnelles achetées complétées, elles seules');
  eq(await agnelles(p), 7, 'la vraie date passe avant la réponse « non »');
  await p.evaluate(() => { DB.agnelles[1].dateNaissance = '2026-09-10'; }); eq(await agnelles(p), 6, 'et avant la réponse « oui »');
  await p.close();
}
// ---------- Troupeau de départ : naissances gardées, fiches déjà là jamais touchées ----------
{
  const p = await ouvrir(true, '2026-10-20');
  await p.evaluate(() => { DB = migrateData({}); DB.campagneDebut = 2026; DB.campagneDateDebut = '2026-08-01'; DB.campagneDateFin = '2027-07-31'; DB.exploitation = Object.assign(DB.exploitation || {}, { nom: 'Élevage du Test', indicatifMarquage: '000456', campagneMoisDebut: 8, campagneJourDebut: 1 }); saveData(DB); });
  const L = [['N° officiel', 'Né le'], ['FR00045661001', '05/11/2025'], ['FR00045661002', '15/07/2026'], ['FR00045661003', ''], ['FR00045661004', '15/12/2026']];
  const deposer = async lignes => { await p.evaluate(() => { parametresTab = 'imports'; render('parametres'); ouvrirDepotAnimaux('depart', 'agnelle'); }); await p.setInputFiles('#da-fichier', { name: 'troupeau.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.from(xlsx([{ nom: 'Feuil1', lignes }])) }); await p.waitForFunction(() => currentView === 'import-animaux'); await p.waitForTimeout(150); if (await p.$('#ia-questions')) await p.clic('#ia-continuer'); };
  await deposer(L); const A = await p.texte('#ia-avis'); check(/2 dates de naissance gardées/.test(A) && /Naissance après l'entrée ou dans le futur, pas gardée : .*61004/.test(A), 'départ, aperçu : ' + A); await p.clic('#ia-enregistrer'); await p.waitForTimeout(150);
  eq(await p.evaluate(() => DB.agnelles.map(a => [a.eid.slice(-5), a.dateNaissance || null])), [['61001', '2025-11-05'], ['61002', '2026-07-15'], ['61003', null], ['61004', null]], 'départ : naissances gardées');
  await p.clock.setFixedTime(new Date('2027-01-15T09:00:00'));
  const lire = sans => p.evaluate(sans => { const L = DB.agnelles; if (sans) DB.agnelles = L.map(a => { const x = Object.assign({}, a); delete x.dateNaissance; return x; }); const n = effectifADate('agnelle', '2027-01-01'); DB.agnelles = L; return n; }, sans);
  eq([await lire(true), await lire(false), await p.evaluate(() => agnellesAgeAConfirmer(2027).length)], [4, 3, 0], 'départ, Déclaration au 01/01/2027 : 4 d\'après la boucle, 3 avec les vraies dates ; aucune question');
  // troupeau déjà enregistré : le même fichier redéposé ne change rien
  await p.evaluate(() => { delete DB.agnelles[0].dateNaissance; saveData(DB); }); const av = await p.evaluate(() => JSON.stringify(DB)); await deposer(L); check(!(await p.$('#ia-enregistrer')) && /n'est ajoutée qu'aux agnelles achetées/.test(await p.texte('#ia-avis')), 'troupeau déjà enregistré : rien à enregistrer'); eq(await p.evaluate(() => JSON.stringify(DB)), av, 'troupeau déjà enregistré : inchangé');
}
eq(err, [], 'erreurs JavaScript'); console.log('TEST AGNELLES ACHETÉES SANS NAISSANCE : TOUT VERT'); await nav.close();
