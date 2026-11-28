/* Pré-tri des agnelles (PC, onglet « À trier ») : deux lots « Proposées à garder / à écarter » (réglage de compte `preTriAgnelles`, hors DB.lots),
   « Ajouter ces N à … » après filtrage (filtres vidés ensuite), déplacement d'un lot à l'autre, bandeau Annuler = listes exactes d'avant, « Retirer »
   par agnelle et par sélection, case du n° colorée selon la proposition, AUCUNE décision écrite par le pré-tri ; Garder / Écarter individuels qui
   enregistrent (même à l'inverse de la proposition), l'agnelle sort de « À trier » et compte « confirmée » dans son lot, Annuler = fiche exacte ;
   saisie d'un n° = ligne en évidence (même cachée par un filtre) ; lots d'une autre campagne ignorés ; jamais dans l'onglet Lots ; Feuille de tri
   avec la colonne Proposition. Jeu fictif. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const browser = await chromium.launch(LAUNCH);
const erreurs = [];
const pc = await (await browser.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();
pc.on('pageerror', e => erreurs.push(e.message));
const dialogues = []; pc.on('dialog', d => { dialogues.push(d.type()); d.accept(); });
await pc.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test' }; });
await pc.goto(URL_APP, { waitUntil: 'load' }); await pc.waitForTimeout(300);
await pc.evaluate(() => {
  DB = migrateData({}); window.__saves = 0; saveData = function () { window.__saves++; return true; }; DB.campagneDebut = 2026; DB.campagneInitialisee = true;
  const mere = (i, date, code, nb) => ({ id: 'm' + i, eid: '25000000451' + String(1000 + i), numeroCourtTravailSieol: String(600 + i), statut: 'active', mouvements: [], sanitaire: [],
    agnelages: [{ id: 'a' + i, date, campagne: 2026, codeRepro: code, lambs: Array.from({ length: nb }, (_, k) => ({ id: 'l' + i + k, eid: '2500000045' + String(71000 + i * 3 + k), sexe: k === 0 ? 'Femelle' : 'Mâle' })) }] });
  DB.brebis = [mere(1, '2026-11-02', 'IA', 2), mere(2, '2026-11-04', 'MN', 1), mere(3, '2026-11-19', 'IA', 1), mere(4, '2026-11-06', 'MN', 1), mere(5, '2026-11-08', 'IA', 1)];
  DB.bilanLactation = [1, 4, 4, 2, 3].map((c, i) => ({ eid: DB.brebis[i].eid, campagne: 2025, lactTotale: [412, 318, 300, 350, 330][i], classeParQuart: c }));
  DB.agnelles = []; DB.lots = [];
  window.__xl = []; window.__f = [];
  buildXlsxWorkbook = async (f) => { window.__xl.push(JSON.parse(JSON.stringify(f))); return new Uint8Array([1]); };
  saveOrShareBinaryFile = async (n, b) => { window.__f.push({ n, b: Array.from(b) }); };
  triPcEtat = null; render('agnelles');
});
const E = i => pc.evaluate(i => DB.brebis[i].agnelages[0].lambs[0].eid, i);
const e1 = await E(0), e2 = await E(1), e3 = await E(2), e4 = await E(3), e5 = await E(4);
const etatPt = () => pc.evaluate(() => JSON.stringify(DB.preTriAgnelles || null));
const decisions = () => pc.evaluate(() => [DB.agnelles.length, DB.brebis.map(b => b.agnelages[0].lambs[0].triStatut || null)]);
const lignes = () => pc.evaluate(() => [...document.querySelectorAll('#ta-table-atrier tr[data-eid]')].map(r => r.dataset.eid.slice(-5)));
eq((await lignes()).sort(), ['71003', '71006', '71009', '71012', '71015'], '5 agnelles à trier');
check(!(await pc.$('.pt-ajouter')), 'sans filtre : pas de « Ajouter ces N à »');
check(/Aucune agnelle/.test(await pc.textContent('#pt-lot-garder')) && /Aucune agnelle/.test(await pc.textContent('#pt-lot-ecarter')), 'lots vides');
check(!(await pc.$('#tc-panneau')) && !(await pc.$('#tc-valider')) && !(await pc.$('#tc-lot')), 'plus de panneau Critères, ni « Valider le tri », ni « Créer un lot de recherche »');

// 1. classe ≤ 3 → Proposées à garder (filtres vidés ensuite), rien de décidé
await pc.click('.fe-btn[data-fe-col="classe"]'); await pc.selectOption('#fe-v', '3'); await pc.click('#fe-filtrer');
eq(await pc.evaluate(() => [...document.querySelectorAll('.pt-ajouter')].map(b => b.textContent.trim())), ['Ajouter ces 3 à : Proposées à garder', 'Ajouter ces 3 à : Proposées à écarter'], 'après filtrage : deux boutons « Ajouter ces 3 à »');
check(await pc.evaluate(() => [...document.querySelectorAll('.pt-ajouter')].every(b => b.classList.contains('btn-secondary') && !!b.querySelector('.pastille-pt'))), 'boutons blancs à pastille');
const avant1 = await decisions();
await pc.click('.pt-ajouter[data-sens="garder"]');
eq(JSON.parse(await etatPt()), { campagne: 2026, garder: [e1, e4, e5], ecarter: [] }, 'lot « Proposées à garder » écrit sur le compte');
eq(await decisions(), avant1, 'le pré-tri n\'enregistre aucune décision');
eq([await pc.evaluate(() => etatEntonnoir('pretri').filtres.length), (await lignes()).length], [0, 5], 'filtres vidés après l\'ajout');
check(/3 agnelles → Proposées à garder/.test(await pc.textContent('#tri-toast')), 'bandeau');
eq(await pc.evaluate(() => (DB.lots || []).length), 0, 'jamais dans DB.lots');
eq(await pc.evaluate(e => document.querySelector(`tr[data-eid="${e}"] .pt-num`).className, e1), 'pt-num g', 'case du n° vert pâle (proposée à garder)');
eq(await pc.evaluate(e => document.querySelector(`tr[data-eid="${e}"] .pt-num`).className, e2), 'pt-num n', 'case grise hors pré-tri');
check(/3 à confirmer · 0 confirmée/.test(await pc.textContent('#pt-lot-garder')), 'lot : 3 à confirmer');

// 2. lactation ≥ 340 → Proposées à écarter : la n° e1 (412) et e4 (350) sont DÉPLACÉES ; Annuler = listes exactes d'avant
await pc.click('.fe-btn[data-fe-col="lact"]'); await pc.selectOption('#fe-op', 'supEg'); await pc.fill('#fe-v', '340'); await pc.click('#fe-filtrer');
const avant2 = await etatPt();
await pc.click('.pt-ajouter[data-sens="ecarter"]');
eq(JSON.parse(await etatPt()), { campagne: 2026, garder: [e5], ecarter: [e1, e4] }, 'déplacées d\'un lot à l\'autre : une agnelle dans un seul lot');
check(/dont 2 déplacées/.test(await pc.textContent('#tri-toast')), 'bandeau : déplacées');
eq(await pc.evaluate(e => document.querySelector(`tr[data-eid="${e}"] .pt-num`).className, e1), 'pt-num e', 'case ambre pâle (proposée à écarter)');
await pc.click('#tri-toast-annuler');
eq(await etatPt(), avant2, 'Annuler : listes exactes d\'avant');
await pc.click('.fe-btn[data-fe-col="lact"]'); await pc.selectOption('#fe-op', 'supEg'); await pc.fill('#fe-v', '340'); await pc.click('#fe-filtrer');
await pc.click('.pt-ajouter[data-sens="ecarter"]');

// 3. Retirer une agnelle, puis par sélection ; Annuler
await pc.click(`.pt-retirer[data-eid="${e5}"]`);
eq(JSON.parse(await etatPt()).garder, [], 'Retirer : n° retirée du lot');
await pc.click('#tri-toast-annuler');
eq(JSON.parse(await etatPt()).garder, [e5], 'Annuler le retrait');
await pc.check(`.pt-lot-sel[data-eid="${e1}"]`); await pc.check(`.pt-lot-sel[data-eid="${e4}"]`);
await pc.click('.pt-retirer-sel[data-sens="ecarter"]');
eq(JSON.parse(await etatPt()).ecarter, [], 'Retirer la sélection');
await pc.click('#tri-toast-annuler');
eq(JSON.parse(await etatPt()).ecarter, [e1, e4], 'Annuler : sélection remise');

// 4. décision individuelle sur PC, à l'inverse de la proposition : Garder la n° e1 (proposée à écarter)
await pc.click(`.ta-garder[data-eid="${e1}"]`);
eq(await pc.evaluate(e => [DB.agnelles.map(a => a.eid), DB.brebis[0].agnelages[0].lambs[0].triStatut, document.querySelectorAll(`#ta-table-atrier tr[data-eid="${e}"]`).length], e1), [[e1], 'gardée', 0], 'Garder enregistre ; l\'agnelle sort de « À trier »');
check(/1 à confirmer · 1 confirmée/.test(await pc.textContent('#pt-lot-ecarter')) && /Gardée/.test(await pc.textContent('#pt-lot-ecarter')), 'dans son lot : confirmée (gardée)');
eq(JSON.parse(await etatPt()).ecarter, [e1, e4], 'le lot n\'est pas réécrit (confirmée = état de l\'agnelle)');
const avantGarde = await pc.evaluate(() => JSON.stringify(DB.brebis));
await pc.click('#tri-toast-annuler');
eq(await pc.evaluate(() => [DB.agnelles.length, DB.brebis[0].agnelages[0].lambs[0].triStatut || null]), [0, null], 'Annuler : agnelle remise à trier, fiche retirée');
check(/2 à confirmer · 0 confirmée/.test(await pc.textContent('#pt-lot-ecarter')), 'redevient à confirmer');
await pc.click(`.ta-ecarter[data-eid="${e4}"]`);
eq(await pc.evaluate(() => DB.brebis[3].agnelages[0].lambs[0].triStatut), 'écartée', 'Écarter enregistre');
check(/Écartée/.test(await pc.textContent('#pt-lot-ecarter')), 'confirmée (écartée) dans le lot');
check(!(await pc.$('.pt-ajouter[data-sens="ecarter"][data-masse]')), 'jamais de Garder / Écarter en masse');

// 5. saisie d'un n° : ligne en évidence, même cachée par un filtre
await pc.click('.fe-btn[data-fe-col="classe"]'); await pc.selectOption('#fe-v', '1'); await pc.click('#fe-filtrer');
await pc.fill('#ta-q', e2.slice(-5)); await pc.press('#ta-q', 'Enter'); await pc.waitForTimeout(100);
check(await pc.evaluate(e => { const r = document.querySelector(`#ta-table-atrier tr.sel[data-eid="${e}"]`); return !!r && /hors filtres/.test(r.textContent) && !!r.querySelector('.ta-garder'); }, e2), 'n° tapé : ligne en évidence (hors filtres), Garder / Écarter possibles');

// 6. Feuille de tri : colonne Proposition ; lignes affichées
await pc.evaluate(() => { triPcEtat.surligne = null; effacerEntonnoir('pretri'); render('agnelles'); });
await pc.evaluate(() => { window.__xl = []; return exporterAgnellesTriXlsx('aTrier', lignesImpressionPreTri(triPcEtat, lignesPreTriPc(triAgnellesDonnees()))); });
const xl = await pc.evaluate(() => window.__xl[0].length ? window.__xl[0][0].rows : null);
check(xl && xl[0].includes('Proposition'), 'Feuille de tri : colonne Proposition');
const iP = xl[0].indexOf('Proposition');
eq(xl.slice(1).map(r => r[0] + ':' + r[iP]).sort(), ['71003:À écarter', '71006:—', '71009:—', '71015:À garder'], 'Feuille de tri : propositions');

// 7. autre campagne : lots ignorés, rien de repris
await pc.evaluate(() => { DB.campagneDebut = 2027; triPcEtat = null; render('agnelles'); });
check(/Aucune agnelle/.test(await pc.textContent('#pt-lot-garder')) && /Aucune agnelle/.test(await pc.textContent('#pt-lot-ecarter')), 'campagne suivante : lots vides (rien d\'une campagne à l\'autre)');
eq(await pc.evaluate(() => preTriCampagne()), { garder: [], ecarter: [] }, 'preTriCampagne vide');
await pc.evaluate(() => { DB.campagneDebut = 2026; render('lots'); });
check(!/Proposées à/.test(await pc.evaluate(() => document.body.innerText)), 'onglet Lots : les lots de pré-tri n\'y apparaissent pas');
eq(dialogues, [], 'aucune boîte native');
check(!erreurs.length, 'aucune erreur JS ' + erreurs.join(' | '));
await browser.close();
console.log('test_pretri_agnelles : OK');
