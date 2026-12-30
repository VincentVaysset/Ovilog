/* N° DE TRAVAIL (lot D, 30/12/2026 ; PC et téléphone) : un exemple PAR ANNÉE (« 80008 → 808, 01034 → 034, 51056 → 556 »),
   année fausse décochée = ses cases restent vides, les autres années sont proposées (retouche du 30/12/2026 : la règle a des exceptions selon les années). Règle : 1er chiffre du n° d'ordre, puis les 3 derniers sans les zéros du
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

  const annees = () => p.$$eval('.nt-annee', l => l.map(e => [e.querySelector('.a').textContent, e.querySelector('.x').textContent.replace(/^n°/, ''), e.querySelector('.n').textContent, e.querySelector('input').checked]));
  // une année par ligne, un exemple chacune : né ici, sans doublon, n° raccourci de préférence
  await depart([['00045680008'], ['00045681234'], ['00045601034'], ['00045651056'], ['00045652056'], ['00045653007'], ['00045662001'], ['00045621140', '2140'], ['00078921140'], ['00078931125']]);
  eq(await titre(), 'N° de travail : c\'est bien ça ?', ou + ' : la question');
  eq(await annees(), [['2018', '80008 → 808', '2 brebis', true], ['2020', '01034 → 034', '1 brebis', true], ['2022', '21140 → 2140', '1 brebis · acheté', true], ['2023', '31125 → 3125', '1 brebis · acheté', true], ['2025', '53007 → 507', '3 brebis', true], ['2026', '62001 → 601', '1 brebis', true]], ou + ' : un exemple par année');
  eq(await nums(), [null, null, null, null, null, null, null, '2140', null, null], 'rien d\'office');
  // une année fausse : décochée, ses cases restent vides, les autres sont proposées
  await p.click('.nt-annee input[data-an="2018"]'); await clic('#nt-oui'); eq(await titre(), '4 n° proposés, 5 à taper', ou + ' : bilan'); eq(await p.textContent('#nt-confirmer'), 'Confirmer les 4', 'bouton');
  const L = await lignes(); eq(L.slice(0, 3).map(x => x[1]), ['', '', ''], 'en double : en haut, vides');
  check(L.slice(0, 3).filter(x => /Ce serait 556, comme FR 000456 5[12]056/.test(x[2])).length === 2 && L.slice(0, 3).some(x => /Ce serait 2140, comme FR 000456 21140/.test(x[2])), 'en double : dit (' + JSON.stringify(L) + ')');
  eq(L.filter(x => /^000456 8/.test(x[0])), [['000456 80008', '', ''], ['000456 81234', '', '']], '2018 décochée : vides');
  eq(L.filter(x => x[1]).map(x => x.slice(0, 2)).sort(), [['000456 01034', '034'], ['000456 53007', '507'], ['000456 62001', '601'], ['000789 31125', '3125']], 'proposés'); check(L.some(x => x[1] === '3125' && /Acheté : vérifiez/.test(x[2])), 'achetée : signalée');
  const k8 = L.findIndex(x => /80008/.test(x[0])); await p.locator('.nt-champ').nth(k8).fill('208'); eq((await lignes())[k8][2], '', '2018 : un autre genre de n° ne fait plus de remarque');
  const k = L.findIndex(x => /21140/.test(x[0])), champ = p.locator('.nt-champ').nth(k); await champ.fill('2140');
  check(/Même n° que FR 000456 21140/.test((await lignes())[k][2]), 'n° déjà pris : dit'); eq(await p.textContent('#nt-confirmer'), 'Confirmer les 6', 'jamais bloqué');
  await p.evaluate(() => { DB.brebis[6].numeroCourtTravailSieol = '777'; });   // un autre appareil l'a rempli entre-temps
  await clic('#nt-confirmer'); eq(await nums(), ['208', null, '034', null, null, '507', '777', '2140', '2140', '3125'], ou + ' : confirmés, le n° venu d\'ailleurs gardé'); eq(await p.evaluate(() => [DB.brebis[9].numeroLongTravailSieol, currentView]), ['230125', 'list'], 'n° complet déduit, retour à la liste');
  await p.click('.sup-snack button'); await p.waitForTimeout(150); eq(await nums(), [null, null, null, null, null, null, '777', '2140', null, null], 'Annuler'); await p.evaluate(() => document.getElementById('message-charte')?.remove());
  // ce qui est retenu : les années répondues ; une année nouvelle est demandée, elle seule
  eq(await p.evaluate(() => DB.numerosTravail), { annees: { 2018: false, 2020: true, 2022: true, 2023: true, 2025: true, 2026: true } }, 'réponse retenue, année par année');
  await p.evaluate(() => render('numeros-travail')); check(!(await p.$('#nt-question')), 'pas redemandé');
  await p.evaluate(() => { DB.brebis.push(Object.assign({}, DB.brebis[0], { id: 'n1', eid: '250000045641012' })); render('numeros-travail'); }); eq((await annees()).map(x => x[0]), ['2024'], 'une année nouvelle : demandée, elle seule');
  await clic('#nt-oui'); await clic('#nt-changer'); eq((await annees()).map(x => [x[0], x[3]]), [['2018', false], ['2020', true], ['2022', true], ['2023', true], ['2024', true], ['2025', true]], '« Changer la réponse » : toutes les années, comme répondu');
  // des brebis déjà numérotées de l'année ne suivent pas la règle : décochée d'avance, et montré
  await depart([['00045621140', '1140'], ['00045621141', '1141'], ['00045621142', '2142'], ['00045621500'], ['00045651056']]);
  eq(await annees(), [['2022', '21500 → 2500', '1 brebis · chez vous, 21140 s\'appelle 1140', false], ['2025', '51056 → 556', '1 brebis', true]], ou + ' : année contredite par le troupeau');
  // réponse d'une version d'avant (« Oui » pour tout le troupeau) : la question par année est posée
  await depart([['00045651056'], ['00045662001']]); await p.evaluate(() => { DB.numerosTravail = 'regle'; numerosTravailEtat = null; render('numeros-travail'); }); eq((await annees()).length, 2, 'ancienne réponse : redemandé');
  await p.click('.nt-annee input >> nth=0'); await p.click('.nt-annee input >> nth=1'); await clic('#nt-oui'); eq([await titre(), (await lignes()).map(x => x[1])], ['2 brebis sans n° de travail', ['', '']], ou + ' : tout décoché : rien de proposé');
  await clic('#nt-confirmer'); check(/Aucun n° à confirmer/.test(await p.textContent('#nt-message')), 'rien à confirmer : dit');
  await p.locator('.nt-champ').first().fill('12'); await clic('#nt-plus-tard'); await p.evaluate(() => render('numeros-travail')); eq((await lignes())[0][1], '12', '« Plus tard » garde ce qui est tapé');
  await clic('#nt-changer'); await clic('#nt-sans'); eq(await p.evaluate(() => [DB.numerosTravail, currentView]), ['sans', 'list'], 'pas de technicien : retenu');
  await p.evaluate(() => apresAjoutAnimaux('brebis')); eq(await p.evaluate(() => currentView), 'list', 'plus demandé');
  check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rien ne déborde'); await ctx.close();
}
eq(err, [], 'erreurs JavaScript');
await nav.close(); console.log('test_numeros_travail : TOUT VERT');
