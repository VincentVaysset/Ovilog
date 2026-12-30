/* NAISSANCE D'UN ANIMAL ACHETÉ (lot E, 30/12/2026 ; PC) : la date donnée par le fichier du vendeur est gardée (`dateNaissance`), montrée sur la fiche (« née le … »), copiée sur la
   brebis au changement de campagne et au registre. Déclaration, agnelles de plus de 6 mois : comptées d'après leur NAISSANCE, plus d'après leur date d'achat ; sans naissance connue :
   comme avant. Rien d'autre ne change (brebis, béliers, agneaux, ratio). Naissance future ou après l'achat : pas gardée, dite. Agnelles déjà achetées : jamais touchées.
   Avant / après calculés sur la même base (la date retirée = la règle d'avant). Bêtes INVENTÉES. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { xlsx } from './lib/classeur.mjs';
const check = (c, m) => { if (!c) throw new Error('FAIL: ' + m); };
const eq = (a, b, m) => check(JSON.stringify(a) === JSON.stringify(b), m + ' : ' + JSON.stringify(a) + ' au lieu de ' + JSON.stringify(b));
const nav = await chromium.launch(LAUNCH), ctx = await nav.newContext({ viewport: { width: 1400, height: 1000 } }), err = [];
await ctx.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
const p = await ctx.newPage(); await p.clock.setFixedTime(new Date('2026-12-12T09:00:00'));
p.on('pageerror', e => err.push(e.message)); p.on('dialog', d => { if (!/^Aucune mise bas n'est enregistrée/.test(d.message())) err.push('boîte : ' + d.message()); d.accept(); });
await p.goto(URL_APP, { waitUntil: 'load' }); await p.waitForTimeout(200);
let dernier = 0; const clic = async s => { await p.waitForTimeout(Math.max(0, 850 - (Date.now() - dernier))); await p.click(s); dernier = Date.now(); await p.waitForTimeout(80); };
const texte = s => p.$eval(s, e => e.innerText.replace(/\s+/g, ' ').trim());
// Élevage 000456, campagne 2027 (début 01/08/2026), Ovilog commencé en 2025 ; 2 brebis, 1 bélier, et 2 agnelles achetées AVANT cette version, sans naissance
await p.evaluate(() => {
  DB = migrateData({}); DB.campagneDebut = 2026; DB.campagneDateDebut = '2026-08-01'; DB.campagneDateFin = '2027-07-31'; DB.campagneInitialisee = true; DB.campagneDateDemarrage = '2026-08-01';
  DB.exploitation = Object.assign(DB.exploitation || {}, { nom: 'Élevage du Test', typeSuivi: 'cls', indicatifMarquage: '000456', campagneMoisDebut: 8, campagneJourDebut: 1 });
  const t = Date.parse('2025-09-01T10:00:00'), achat = (d, x) => Object.assign({ createdAt: t, dateEntree: d, pere: '', mere: '', sanitaire: [], mouvements: [{ id: 'm' + d, type: 'Entrée', cause: 'Achat', date: d }] }, x);
  const b = (i, onze) => achat('2025-09-01', { id: 'b' + i, eid: '2500' + onze, statut: 'active', echographies: [], agnelages: [], notes: [], controleLaitier: [], modesRepro: [] });
  DB.brebis = [b(1, '00045651056'), b(2, '00045641018')]; DB.beliers = [achat('2025-09-01', { id: 'be1', eid: '250000078931001', statut: 'actif' })];
  DB.agnelles = [achat('2026-10-15', { id: 'g1', eid: '250000078961091', origine: 'achetée' }), achat('2026-11-20', { id: 'g2', eid: '250000078961092', origine: 'achetée' })];
  saveData(DB); parametresTab = 'imports'; render('parametres');
});
const anciennes = await p.evaluate(() => JSON.stringify(DB.agnelles));
// liste du vendeur : n° officiel et naissance seulement
const LISTE = [['N° officiel', 'Né le'], ['FR00078961001', '10/05/2026'], ['FR00078961002', '20/06/2026'], ['FR00078961003', '05/11/2025'], ['FR00078971004', '08/11/2026'], ['FR00078961005', ''], ['FR00078961006', '15/01/2027']];
await p.evaluate(() => ouvrirDepotAnimaux('achat', 'agnelle')); await p.setInputFiles('#da-fichier', { name: 'vendeur.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.from(xlsx([{ nom: 'Feuil1', lignes: LISTE }])) });
await p.waitForFunction(() => currentView === 'import-animaux'); await p.waitForTimeout(150); if (await p.$('#ia-questions')) await clic('#ia-continuer');
const A = await texte('#ia-avis'); check(/4 dates de naissance gardées/.test(A) && /Naissance après l'achat ou dans le futur, pas gardée : .*61006 \(15\/01\/2027\)/.test(A), 'aperçu : ' + A);
await p.fill('#ia-date', '2026-11-01'); await p.click('#app .imp-titre'); await p.waitForTimeout(400); check(/3 dates de naissance gardées/.test(await texte('#ia-avis')), 'date d\'achat changée : la naissance d\'après l\'achat n\'est plus gardée'); await p.fill('#ia-date', '2026-12-12'); await p.click('#app .imp-titre'); await p.waitForTimeout(400);
await clic('#ia-enregistrer'); await p.waitForTimeout(150);
eq(await p.evaluate(() => DB.agnelles.slice(2).map(a => [a.eid.slice(-5), a.dateNaissance || null, a.dateEntree])), [['61001', '2026-05-10', '2026-12-12'], ['61002', '2026-06-20', '2026-12-12'], ['61003', '2025-11-05', '2026-12-12'], ['71004', '2026-11-08', '2026-12-12'], ['61005', null, '2026-12-12'], ['61006', null, '2026-12-12']], 'naissances gardées');
eq(await p.evaluate(() => JSON.stringify(DB.agnelles.slice(0, 2))), anciennes, 'agnelles déjà achetées : rien de changé');
eq(await p.evaluate(() => [naissancePhrase('250000078961001', null, 'née'), naissancePhrase('250000078961005', null, 'née')]), ['née le 10/05/2026', 'campagne 2026'], 'fiche : la date si elle est connue');

// ---------- Déclaration : avant / après ----------
await p.clock.setFixedTime(new Date('2027-01-15T09:00:00'));
const decl = await p.evaluate(() => {
  const lire = () => ['2026-07-01', '2027-01-01', '2027-07-01'].map(d => ['brebis', 'belier', 'agnelle'].map(t => effectifADate(t, d))), tout = () => [2025, 2026, 2027].map(a => { const c = declarationAnnuelleChiffres(a); return JSON.stringify(c); });
  const apres = lire(), T = tout(), garde = DB.agnelles; DB.agnelles = garde.map(a => { const x = Object.assign({}, a); delete x.dateNaissance; return x; }); const avant = lire(), T0 = tout(); DB.agnelles = garde;
  return { avant, apres, T0, T };
});
eq(decl.avant, [[2, 1, 0], [2, 1, 0], [2, 1, 8]], 'AVANT (date d\'achat) : 01/07/2026, 01/01/2027, 01/07/2027');
eq(decl.apres, [[2, 1, 0], [2, 1, 3], [2, 1, 8]], 'APRÈS (naissance) : au 01/01/2027, les 3 agnelles nées avant le 01/07/2026 comptent');
const sansAgnelles = L => L.map(t => t.replace(/"agnelles":\d+/g, '"agnelles":_')); eq(sansAgnelles(decl.T), sansAgnelles(decl.T0), 'rien d\'autre ne change dans la Déclaration');
// ---------- Changement de campagne : la date suit la bête ----------
await p.clock.setFixedTime(new Date('2027-08-01T09:00:00'));
const suite = await p.evaluate(async () => { await executerChangementCampagne({ debut: '2027-08-01', fin: '2028-07-31' }); const b = DB.brebis.find(x => x.eid === '250000078961001'), g = Object.values(DB.registre.agnelles).find(x => x && x.dateNaissance === '2026-05-10'); return [b && b.dateNaissance, !!g, effectifADate('agnelle', '2027-01-01'), effectifADate('brebis', '2027-08-02')]; });
eq(suite, ['2026-05-10', true, 3, 10], 'devenue brebis : naissance gardée, Déclaration du 01/01/2027 inchangée');
eq(err, [], 'erreurs JavaScript');
console.log('Déclaration au 01/01/2027, agnelles de plus de 6 mois : avant ' + decl.avant[1][2] + ', après ' + decl.apres[1][2] + ' ; brebis et béliers inchangés.');
console.log('TEST NAISSANCE D\'UN ANIMAL ACHETÉ : TOUT VERT'); await nav.close();
