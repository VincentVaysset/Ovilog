/* Pré-tri des agnelles : confirmation en bergerie (MOBILE). Boutons « Proposées à garder (n) » / « Proposées à écarter (n) » dans À trier, masqués
   quand le lot est vide ; écran de bip : compteurs Confirmées / À confirmer, bips de recherche (trouvé, déjà confirmée, hors pré-tri), fiche courte
   (n°, née le, mère, classe, lactation) + proposition, Garder / Écarter qui ENREGISTRENT (même à l'inverse), bandeau Annuler = fiche exacte ;
   hors pré-tri : « Pas dans le pré-tri » + Garder / Écarter ; rebipée : « Déjà gardée / écartée » + « Changer d'avis » (question de la charte,
   bascule, Annuler = fiche exacte) ; confirmée = sort de « À trier » ; Reconsidérer = de nouveau à confirmer ;
   sans pré-tri, À trier comme avant (Garder / Écarter au bip). Jeu fictif. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const browser = await chromium.launch(LAUNCH);
const erreurs = [];
const m = await (await browser.newContext({ viewport: { width: 400, height: 860 } })).newPage();
m.on('pageerror', e => erreurs.push(e.message));
const dialogues = []; m.on('dialog', d => { dialogues.push(d.type()); d.accept(); });
await m.goto(URL_APP, { waitUntil: 'load' }); await m.waitForTimeout(300);
await m.evaluate(() => {
  DB = migrateData({}); saveData = function () { return true; }; DB.campagneDebut = 2026; DB.campagneInitialisee = true;
  const mere = (i, date, code, nb) => ({ id: 'm' + i, eid: '25000000451' + String(1000 + i), numeroCourtTravailSieol: String(600 + i), statut: 'active', mouvements: [], sanitaire: [],
    agnelages: [{ id: 'a' + i, date, campagne: 2026, codeRepro: code, lambs: Array.from({ length: nb }, (_, k) => ({ id: 'l' + i + k, eid: '2500000045' + String(71000 + i * 3 + k), sexe: k === 0 ? 'Femelle' : 'Mâle' })) }] });
  DB.brebis = [mere(1, '2026-11-02', 'IA', 2), mere(2, '2026-11-04', 'MN', 1), mere(3, '2026-11-19', 'IA', 1), mere(4, '2026-11-06', 'MN', 1)];
  DB.bilanLactation = [1, 4, 4, 2].map((c, i) => ({ eid: DB.brebis[i].eid, campagne: 2025, lactTotale: [412, 318, 300, 350][i], classeParQuart: c }));
  DB.agnelles = []; DB.lots = [];
  window.__bips = []; playBeep = (f) => { window.__bips.push(f); };
  triMobileOnglet = 'aTrier'; triMobileScan = null; render('agnelles');
});
const E = i => m.evaluate(i => DB.brebis[i].agnelages[0].lambs[0].eid, i);
const e1 = await E(0), e2 = await E(1), e3 = await E(2), e4 = await E(3);
// 1. sans pré-tri : aucun bouton, À trier comme avant
eq(await m.evaluate(() => document.querySelectorAll('.pt-ouvrir').length), 0, 'sans pré-tri : boutons masqués');
check(await m.evaluate(() => document.querySelectorAll('.btn-garder').length === 4), 'À trier : Garder / Écarter comme avant');
// 2. pré-tri posé par le PC : garder [e1, e4], écarter [e2]
await m.evaluate(([a, b, c]) => { DB.preTriAgnelles = { campagne: 2026, garder: [a, b], ecarter: [c] }; render('agnelles'); }, [e1, e4, e2]);
eq(await m.evaluate(() => [...document.querySelectorAll('.pt-ouvrir')].map(b => b.textContent.trim())), ['Proposées à garder (2)', 'Proposées à écarter (1)'], 'boutons avec effectif');
await m.click('.pt-ouvrir[data-sens="garder"]');
eq(await m.evaluate(() => [currentView, document.getElementById('page-title').textContent, document.getElementById('scan-pretri').dataset.bips]), ['pretri-agnelles', 'Proposées à garder', 'recherche'], 'écran de bip, bips de recherche');
const tuiles = () => m.evaluate(() => [...document.querySelectorAll('.pt-tuiles .tuile-charte')].map(t => t.querySelector('.l').textContent + ':' + t.querySelector('.n').textContent));
eq(await tuiles(), ['Confirmées:0', 'À confirmer:2'], 'compteurs');
const biper = async v => { await m.evaluate(v => { window.__bips = []; onEidScanned(v); }, v); await m.waitForTimeout(250); return m.evaluate(() => window.__bips); };
// 3. bip d'une agnelle du lot : fiche courte + proposition + Garder / Écarter
const b1 = await biper(e1);
check(b1.length === 2 && b1[0] === 1046, 'bip « trouvé » : ' + JSON.stringify(b1));
const fiche = await m.textContent('#pt-fiche');
check(/n°71003/.test(fiche) && /Née le 02\/11\/2026/.test(fiche) && /Mère 601 · classe 1 · lact\. .* 412,0 L/.test(fiche) && /Proposée à garder/.test(fiche), 'fiche courte : ' + fiche);
check(await m.isVisible('.pt-garder') && await m.isVisible('.pt-ecarter'), 'deux gros boutons');
// 4. confirmer à l'inverse : Écarter la n°71003 (proposée à garder)
await m.click('.pt-ecarter');
eq(await m.evaluate(() => DB.brebis[0].agnelages[0].lambs[0].triStatut), 'écartée', 'Écarter enregistre (à l\'inverse de la proposition)');
eq(await tuiles(), ['Confirmées:1', 'À confirmer:1'], 'compteurs : 1 confirmée');
const avant = await m.evaluate(() => JSON.stringify(DB.brebis));
check(/n°71003<\/b> écartée/.test(await m.innerHTML('#pt-toast')), 'bandeau Annuler');
await m.click('#pt-toast-annuler');
eq(await m.evaluate(() => DB.brebis[0].agnelages[0].lambs[0].triStatut || null), null, 'Annuler : de nouveau à trier');
await biper(e1); await m.click('.pt-garder');
eq(await m.evaluate(e => [DB.agnelles.map(a => a.eid), DB.brebis[0].agnelages[0].lambs[0].triStatut], e1), [[e1], 'gardée'], 'Garder enregistre (fiche d\'agnelle)');
// 5. bip d'une confirmée : déjà, sans boutons
const b2 = await biper(e1);
eq(b2, [440], 'bip « déjà trouvé »');
check(/Déjà gardée/.test(await m.textContent('#pt-fiche')) && !(await m.$('.pt-garder')) && await m.isVisible('.pt-changer'), 'déjà confirmée : « Déjà gardée » + « Changer d\'avis », pas de Garder / Écarter');
// « Changer d'avis » : question de la charte, « Revenir » ne change rien, « Passer en écartée » bascule (fiche d'agnelle retirée), Annuler = fiche exacte
const ficheAvant = await m.evaluate(e => JSON.stringify(DB.agnelles.find(a => a.eid === e)), e1);
await m.click('.pt-changer');
eq(await m.textContent('#qc-titre'), 'Passer n°71003 en écartée ?', 'question de la charte');
await m.waitForTimeout(320); await m.click('#qc-non');
eq(await m.evaluate(e => [DB.agnelles.filter(a => a.eid === e).length, DB.brebis[0].agnelages[0].lambs[0].triStatut], e1), [1, 'gardée'], '« Revenir » : rien de changé');
await m.click('.pt-changer'); await m.waitForTimeout(320); await m.click('#qc-oui');
eq(await m.evaluate(e => [DB.agnelles.filter(a => a.eid === e).length, DB.brebis[0].agnelages[0].lambs[0].triStatut], e1), [0, 'écartée'], 'Changer d\'avis : passée en écartée, fiche d\'agnelle retirée');
check(/n°71003<\/b> écartée/.test(await m.innerHTML('#pt-toast')), 'bandeau Annuler après Changer d\'avis');
eq(await tuiles(), ['Confirmées:1', 'À confirmer:1'], 'compteurs inchangés (toujours confirmée)');
await m.click('#pt-toast-annuler');
eq(await m.evaluate(e => [JSON.stringify(DB.agnelles.find(a => a.eid === e)), DB.brebis[0].agnelages[0].lambs[0].triStatut], e1), [ficheAvant, 'gardée'], 'Annuler : fiche d\'agnelle exacte, gardée');
// dans l'autre sens : écartée → gardée, une seule fiche
await biper(e1); await m.click('.pt-changer'); await m.waitForTimeout(320); await m.click('#qc-oui');
await biper(e1);
check(/Déjà écartée/.test(await m.textContent('#pt-fiche')), 'rebipée : « Déjà écartée »');
await m.click('.pt-changer');
eq(await m.textContent('#qc-titre'), 'Passer n°71003 en gardée ?', 'question dans l\'autre sens');
await m.waitForTimeout(320); await m.click('#qc-oui');
eq(await m.evaluate(e => [DB.agnelles.filter(a => a.eid === e).length, DB.brebis[0].agnelages[0].lambs[0].triStatut], e1), [1, 'gardée'], 'écartée → gardée : une seule fiche');
// 6. bip hors pré-tri : « Pas dans le pré-tri », Garder / Écarter possibles
const b3 = await biper(e3);
eq(b3, [220], 'bip « pas trouvé »');
check(/Pas dans le pré-tri/.test(await m.textContent('#pt-fiche')) && await m.isVisible('.pt-garder'), 'hors pré-tri : message + boutons');
await m.click('.pt-garder');
eq(await m.evaluate(() => DB.brebis[2].agnelages[0].lambs[0].triStatut), 'gardée', 'hors pré-tri : Garder enregistre');
// bip d'une agnelle de l'autre lot
await biper(e2);
check(/Pas dans ce lot : elle est proposée à écarter/.test(await m.textContent('#pt-fiche')), 'autre lot : sa proposition rappelée');
// 7. confirmée = sort de À trier ; Reconsidérer = de nouveau à confirmer
await m.evaluate(() => { triMobileOnglet = 'aTrier'; triMobileScan = null; render('agnelles'); });
check(await m.evaluate(e => !document.querySelector(`#tri-liste [data-eid="${e}"]`), e1), 'confirmée : sort de « À trier »');
await m.evaluate(() => { triMobileOnglet = 'gardees'; render('agnelles'); });
await m.click(`.btn-reconsiderer[data-eid="${e1}"]`);
await m.evaluate(() => { preTriMobile = { sens: 'garder', sel: null, toast: null }; render('pretri-agnelles'); });
eq(await tuiles(), ['Confirmées:0', 'À confirmer:2'], 'Reconsidérer : de nouveau à confirmer');
// 8. retour : À trier ; lot vide = bouton masqué
await m.evaluate(() => document.getElementById('btn-back').click());
eq(await m.evaluate(() => currentView), 'agnelles', 'retour sur le tri');
await m.evaluate(() => { DB.preTriAgnelles.ecarter = []; render('agnelles'); });
eq(await m.evaluate(() => [...document.querySelectorAll('.pt-ouvrir')].map(b => b.dataset.sens)), ['garder'], 'lot vide : son bouton est masqué');
eq(dialogues, [], 'aucune boîte native');
check(!erreurs.length, 'aucune erreur JS ' + erreurs.join(' | '));
await browser.close();
console.log('test_pretri_mobile : OK');
