/* N° DE TRAVAIL (lot D, 30/12/2026 ; PC et téléphone) : « Chez vous, la brebis 51056 s'appelle 556 ? ». Règle : 1er chiffre du n° d'ordre, puis les 3 derniers sans les zéros du
   début, 2 chiffres au moins. Jamais d'office : proposés, l'éleveur confirme. Deux brebis au même n°, ou n° déjà porté : rien de proposé. N° déjà pris tapé à la main : dit, jamais
   bloqué. Un n° rempli entre-temps par un autre appareil est gardé. « Je n'ai pas de technicien » : plus demandé. Jeu SYNTHÉTIQUE. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
const check = (c, m) => { if (!c) throw new Error('FAIL: ' + m); };
const eq = (a, b, m) => check(JSON.stringify(a) === JSON.stringify(b), m + ' : ' + JSON.stringify(a) + ' au lieu de ' + JSON.stringify(b));
const nav = await chromium.launch(LAUNCH), err = [];
for (const pc of [true, false]) {
  const ctx = await nav.newContext(pc ? { viewport: { width: 1400, height: 1000 } } : { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), ou = pc ? 'PC' : 'téléphone';
  if (pc) await ctx.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
  const p = await ctx.newPage(); await p.clock.setFixedTime(new Date('2026-12-30T09:00:00'));
  p.on('pageerror', e => err.push(e.message)); p.on('dialog', d => { err.push('boîte : ' + d.message()); d.accept(); });
  await p.goto(URL_APP, { waitUntil: 'load' }); await p.waitForTimeout(200);
  const depart = brebis => p.evaluate(brebis => {
    document.querySelectorAll('.modal-overlay, .sup-snack, .sheet-overlay').forEach(x => x.remove());
    DB = migrateData({}); DB.campagneDebut = 2026; DB.exploitation = Object.assign(DB.exploitation || {}, { nom: 'Élevage du Test', typeSuivi: 'cls', indicatifMarquage: '000456' });
    DB.brebis = brebis.map(([onze, t], i) => ({ id: 'b' + i, eid: '2500' + onze, numeroCourtTravailSieol: t || null, statut: 'active', createdAt: 1, dateEntree: null, echographies: [], sanitaire: [], notes: [], mouvements: [], modesRepro: [], agnelages: [], controleLaitier: [] }));
    numerosTravailEtat = null; numerosTravailOrigine = 'list'; saveData(DB); render('numeros-travail');
  }, brebis);
  let dernier = 0;
  const clic = async s => { await p.waitForTimeout(Math.max(0, 850 - (Date.now() - dernier))); await p.click(s); dernier = Date.now(); await p.waitForTimeout(80); };
  const lignes = () => p.$$eval('.nt-ligne', l => l.map(e => [e.querySelector('b').textContent.slice(-12), e.querySelector('input').value, e.querySelector('span').textContent])), nums = () => p.evaluate(() => DB.brebis.map(b => b.numeroCourtTravailSieol || null)), titre = () => p.textContent('#app .imp-titre, #app .imp-titre2');
  eq(await p.evaluate(() => ['00045651056', '00045662001', '00045601034', '00045621140', '00045680008', '00045610100', '00045610000'].map(numeroTravailDeduit)), ['556', '601', '034', '2140', '808', '1100', '100'], 'la règle');

  await depart([['00045651056'], ['00045652056'], ['00045662001'], ['00045601034'], ['00045621140', '2140'], ['00078921140'], ['00078931125']]);
  eq(await titre(), 'Chez vous, la brebis 62001 s\'appelle 601 ?', ou + ' : question sur une brebis sans doublon, née ici'); eq(await nums(), [null, null, null, null, '2140', null, null], 'rien d\'office');
  await clic('#nt-oui'); eq(await titre(), '3 n° proposés, 3 à taper', ou + ' : bilan'); eq(await p.textContent('#nt-confirmer'), 'Confirmer les 3', 'bouton');
  const L = await lignes(); eq(L.slice(0, 3).map(x => x[1]), ['', '', ''], 'en double : en haut, vides');
  check(L.slice(0, 3).filter(x => /Ce serait 556, comme FR 000456 5[12]056/.test(x[2])).length === 2 && L.slice(0, 3).some(x => /Ce serait 2140, comme FR 000456 21140/.test(x[2])), 'en double : dit (' + JSON.stringify(L) + ')');
  eq(L.slice(3).map(x => x.slice(0, 2)).sort(), [['000456 01034', '034'], ['000456 62001', '601'], ['000789 31125', '3125']], 'proposés'); check(L.some(x => x[1] === '3125' && /Acheté : vérifiez/.test(x[2])), 'achetée : signalée');
  const k = L.findIndex(x => /21140/.test(x[0])), champ = p.locator('.nt-champ').nth(k); await champ.fill('2140');
  check(/Même n° que FR 000456 21140/.test((await lignes())[k][2]), 'n° déjà pris : dit'); eq(await p.textContent('#nt-confirmer'), 'Confirmer les 4', 'jamais bloqué');
  await p.evaluate(() => { DB.brebis[2].numeroCourtTravailSieol = '777'; });   // un autre appareil l'a rempli entre-temps
  await clic('#nt-confirmer'); eq(await nums(), [null, null, '777', '034', '2140', '2140', '3125'], ou + ' : confirmés, le n° venu d\'ailleurs gardé'); eq(await p.evaluate(() => [DB.brebis[6].numeroLongTravailSieol, currentView]), ['230125', 'list'], 'n° complet déduit, retour à la liste');
  await p.click('.sup-snack button'); await p.waitForTimeout(150); eq(await nums(), [null, null, '777', null, '2140', null, null], 'Annuler');

  await depart([['00045651056'], ['00045662001']]); await clic('#nt-non'); eq([await titre(), (await lignes()).map(x => x[1])], ['2 brebis sans n° de travail', ['', '']], ou + ' : « Non, autrement » : rien de proposé');
  await clic('#nt-confirmer'); check(/Aucun n° à confirmer/.test(await p.textContent('#nt-message')), 'rien à confirmer : dit');
  await p.locator('.nt-champ').first().fill('12'); await clic('#nt-plus-tard'); await p.evaluate(() => render('numeros-travail')); eq((await lignes())[0][1], '12', '« Plus tard » garde ce qui est tapé');
  await clic('#nt-changer'); await clic('#nt-sans'); eq(await p.evaluate(() => [DB.numerosTravail, currentView]), ['sans', 'list'], 'pas de technicien : retenu');
  await p.evaluate(() => apresAjoutAnimaux('brebis')); eq(await p.evaluate(() => currentView), 'list', 'plus demandé');
  check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rien ne déborde'); await ctx.close();
}
eq(err, [], 'erreurs JavaScript');
await nav.close(); console.log('test_numeros_travail : TOUT VERT');
