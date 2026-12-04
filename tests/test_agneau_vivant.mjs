/* Agneau relu au moment d'un geste (agneauVivant) : cherché chez SA MÈRE, jamais pris chez une autre mère parce qu'il porte le même identifiant
   (l'identifiant d'un agneau n'est unique que dans la liste de sa mère : deux agneaux identiques de deux mères portent le même identifiant calculé).
   Jeu : deux mères, chacune un agneau sans n° de même sexe (même identifiant) et une agnelle bouclée (identifiant partagé, EID différents). Après une
   réception de synchro qui remplace les fiches par des copies (objets de l'écran orphelins) : « Mort » par la fenêtre de l'agneau sans n° de la
   2e mère, note sur la fiche de l'agnelle de la 2e mère, « Garder » au tri de l'agnelle de la 2e mère : chaque geste va sur l'agneau de la 2e mère,
   celui de la 1re ne change pas. Doute (agneau sans n°, mère inconnue, identifiant porté par deux agneaux) : rien n'est écrit, message
   « … NON enregistrée ». Échoue avec l'ancien code (premier agneau de même identifiant, toutes mères confondues). Jeu synthétique. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const browser = await chromium.launch(LAUNCH);
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
await page.clock.setFixedTime(new Date('2026-12-04T09:00:00'));
const erreurs = []; page.on('pageerror', e => erreurs.push(e.message));
page.on('dialog', d => d.accept());
await page.goto(URL_APP, { waitUntil: 'load' });
await page.waitForTimeout(300);

const jeu = () => page.evaluate(() => {
  try { localStorage.clear(); } catch (e) { /* ignoré */ }
  DB = migrateData({}); DB.campagneDebut = 2026; DB.campagneInitialisee = true; DB.campagneDateDemarrage = '2026-10-01';
  DB.exploitation = Object.assign(DB.exploitation || {}, { indicatifMarquage: '000456' });
  const mere = (i) => ({ id: 'm' + i, eid: '25000001299100' + i, statut: 'active', createdAt: 1, mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2024-01-01' }],
    sanitaire: [], notes: [], echographies: [], controleLaitier: [], modesRepro: [],
    agnelages: [{ id: 'a' + i, date: '2026-11-0' + (i + 2), campagne: 2026, codeRepro: 'MN', lambs: [
      { id: 'hMEMESANSN', sexe: 'Mâle', adopte: false },
      { id: 'hMEMEFEMELLE', eid: '2500000456' + (60000 + i), sexe: 'Femelle', adopte: false }] }] });
  DB.brebis = [mere(1), mere(2)];
  DB.agnelles = []; DB.beliers = []; DB.lots = []; DB.registre = { brebis: {}, beliers: {}, agnelles: {} };
  saveData(DB);
  window.__synchro = () => { DB.brebis = JSON.parse(JSON.stringify(DB.brebis)); };   // réception brute : les objets gardés à l'écran deviennent orphelins
  window.__etat = () => DB.brebis.map(s => s.agnelages[0].lambs.map(l => ({ statut: l.statutFinal || null, mvts: (l.mouvements || []).length, notes: (l.notes || []).length, tri: l.triStatut || null })));
});

// 1. « Mort » par la fenêtre de l'agneau sans n° de la 2e mère, synchro entre l'ouverture et la confirmation
await jeu();
await page.evaluate(() => { showLambSortieModal(DB.brebis[1].agnelages[0].lambs[0], 'mort', () => {}); window.__synchro(); });
await page.click('#lambsortie-confirm');
let e = await page.evaluate(() => window.__etat());
check(e[1][0].statut === 'mort' && e[1][0].mvts === 1, 'mort : agneau de la 2e mère enregistré mort : ' + JSON.stringify(e));
check(e[0][0].statut === null && e[0][0].mvts === 0, 'mort : agneau de la 1re mère inchangé : ' + JSON.stringify(e));
console.log('OK 1 mort d\'un agneau sans n° : sur l\'agneau de la bonne mère, l\'autre agneau de même identifiant inchangé');

// 2. note sur la fiche de l'agnelle bouclée de la 2e mère (écran de l'agneau ouvert, synchro, enregistrer)
await jeu();
await page.evaluate(() => { currentAgneauEid = DB.brebis[1].agnelages[0].lambs[1].eid; editAgneauContext = null; render('add-note-agneau'); window.__synchro(); });
const champ = await page.$('#app textarea');
check(!!champ, 'écran de note de l\'agneau ouvert');
await champ.fill('Boite un peu');
await page.evaluate(() => { const b = [...document.querySelectorAll('#app button')].find(x => /Enregistrer/.test(x.textContent)); b.click(); });
await page.waitForTimeout(100);
e = await page.evaluate(() => window.__etat());
check(e[1][1].notes === 1 && e[0][1].notes === 0, 'note : sur l\'agnelle de la 2e mère seulement : ' + JSON.stringify(e));
console.log('OK 2 note sur une agnelle : sur la bonne agnelle malgré l\'identifiant partagé');

// 3. « Garder » au tri de l'agnelle de la 2e mère, synchro entre l'affichage et le geste
await jeu();
const tri = await page.evaluate(() => {
  const c = triAgnellesDonnees().aTrier.find(x => x.eid === DB.brebis[1].agnelages[0].lambs[1].eid);
  window.__synchro();
  const ag = garderAgnelleTri(c, null);
  return { ag: !!ag, etat: window.__etat(), fiches: DB.agnelles.map(a => a.eid) };
});
check(tri.ag && tri.etat[1][1].tri === 'gardée' && tri.etat[0][1].tri === null, 'tri : agnelle de la 2e mère gardée, celle de la 1re inchangée : ' + JSON.stringify(tri));
check(JSON.stringify(tri.fiches) === JSON.stringify(['250000045660002']), 'tri : une seule fiche d\'agnelle, la bonne : ' + JSON.stringify(tri.fiches));
console.log('OK 3 Garder au tri : la bonne agnelle, une seule fiche');

// 4. doute : agneau sans n°, mère inconnue, identifiant porté par deux agneaux → rien n'est écrit, message
await jeu();
const doute = await page.evaluate(() => {
  const orpheline = JSON.parse(JSON.stringify(DB.brebis[1].agnelages[0].lambs[0]));   // copie, mère inconnue
  const r = { seul: agneauVivant(orpheline), avecMere: agneauVivant(orpheline, DB.brebis[1].eid) === DB.brebis[1].agnelages[0].lambs[0] };
  showLambSortieModal(orpheline, 'mort', () => {});
  document.getElementById('lambsortie-confirm').click();
  r.message = /NON enregistrée/.test(document.body.textContent);
  r.etat = window.__etat();
  return r;
});
check(doute.seul === null, 'doute : sans mère, identifiant porté par deux agneaux = rien de retrouvé : ' + JSON.stringify(doute.seul));
check(doute.avecMere, 'doute levé par la mère : son agneau');
check(doute.message && doute.etat.every(m => m.every(l => l.statut === null && l.mvts === 0)), 'doute : message « NON enregistrée », rien d\'écrit : ' + JSON.stringify(doute));
console.log('OK 4 doute : rien n\'est écrit, message « NON enregistrée »');

check(!erreurs.length, 'erreurs JS : ' + erreurs.slice(0, 3).join(' | '));
await browser.close();
console.log('test_agneau_vivant : OK');
