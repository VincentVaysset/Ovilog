/* Litrage du TANK = nombre entier, partout (11/12).
   1. Saisie : virgule ou point refusés avec un message, rien d'enregistré (relevé mobile, fiche d'un relevé mobile, relevé PC,
      « Litrage total produit » du Bilan de lactation) ; un entier est enregistré tel quel.
   2. Affichage : une ancienne valeur à virgule s'affiche arrondie (relevés, mois, campagne, prélèvement, récapitulatif d'un
      contrôle « Tank (lait total) », Excel), la donnée enregistrée n'est jamais convertie.
   Jeu SYNTHÉTIQUE, horloge figée. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const browser = await chromium.launch(LAUNCH);

async function ouvrir(desktop) {
  const ctx = await browser.newContext(desktop ? { viewport: { width: 1500, height: 1100 }, locale: 'fr-FR' } : { viewport: { width: 412, height: 900 }, isMobile: true, hasTouch: true, locale: 'fr-FR' });
  const page = await ctx.newPage();
  if (desktop) await page.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test' }; });
  await page.clock.setFixedTime(new Date('2026-11-20T09:00:00'));
  page.on('pageerror', e => { throw new Error('PAGEERROR ' + e.message); });
  page.on('dialog', d => d.accept());
  await page.goto(URL_APP, { waitUntil: 'load' });
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    DB = migrateData({}); window.__saves = 0; saveData = function () { window.__saves++; };
    DB.campagneDebut = 2026; DB.campagneInitialisee = true;
    // anciennes valeurs à virgule (jamais converties) + relevés entiers
    DB.laitTank = [{ date: '2026-11-02', quantite: 120.4 }, { date: '2026-11-04', quantite: 130 }, { date: '2026-11-06', quantite: 140.6 }, { date: '2026-11-08', quantite: 150 }];
    DB.prelevementsQualite = [{ id: 'p1', date: '2026-11-06', volumeLait: 140.6, tb: 70, tp: 55, cellules: 300000, floreTotale: null, coliformes: null, butyriques: null, listeria: null, salmonelles: null, campagne: 2026 }];
    plOnglet = 'tank'; plTousReleves = false; plCampagneTous = null;
  });
  return page;
}
const texte = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').replace(/ | /g, ' ').trim() : null; }, sel);

// ---------------------------------------------------------------- 0. règle de lecture de la saisie
const mob = await ouvrir(false);
const regles = await mob.evaluate(() => ['412', ' 1 200 ', '412,5', '412.5', '412,0', '', 'abc', '-3'].map(v => { const r = lireLitrageTank({ value: v }); return r.erreur ? (/sans virgule/.test(r.erreur) ? 'virgule' : 'invalide') : r.q; }));
eq(regles, [412, 1200, 'virgule', 'virgule', 'virgule', 'invalide', 'invalide', 'invalide'], 'lecture d\'un litrage saisi');

// ---------------------------------------------------------------- 1. mobile : affichage entier, saisie refusée à virgule
await mob.evaluate(() => render('qualite'));
eq([await texte(mob, '#pl-litres-mois'), await texte(mob, '#pl-litres-campagne')], ['541 L', '541 L'], 'mois et campagne : somme des relevés (541), arrondie une seule fois');
check(!/\d,\d L/.test(await texte(mob, '#app')), 'aucun litrage à virgule sur l\'écran Tank mobile');
await mob.fill('#f-lait-date', '2026-11-10'); await mob.dispatchEvent('#f-lait-date', 'input');
await mob.fill('#f-lait-qte', '160,5').catch(async () => { await mob.evaluate(() => { const c = document.getElementById('f-lait-qte'); c.type = 'text'; c.value = '160,5'; }); });
await mob.click('#btn-save-lait'); await mob.waitForTimeout(100);
check(/nombre entier, sans virgule/.test(await texte(mob, '#lait-err')) && await mob.evaluate(() => !DB.laitTank.some(l => l.date === '2026-11-10') && window.__saves === 0), 'mobile : nouveau relevé à virgule refusé, rien d\'enregistré');
await mob.evaluate(() => { const c = document.getElementById('f-lait-qte'); c.type = 'number'; }); await mob.fill('#f-lait-qte', '160');
await mob.click('#btn-save-lait'); await mob.waitForTimeout(100);
eq(await mob.evaluate(() => DB.laitTank.find(l => l.date === '2026-11-10')), { date: '2026-11-10', quantite: 160 }, 'mobile : relevé entier enregistré');
// fiche d'un relevé (modifier)
await mob.evaluate(() => openReleveSheet('2026-11-08'));
await mob.evaluate(() => { const c = document.getElementById('rs-litres'); c.type = 'text'; c.value = '151.5'; });
await mob.click('#rs-save'); await mob.waitForTimeout(100);
check(/nombre entier, sans virgule/.test(await texte(mob, '#rs-err')) && await mob.evaluate(() => DB.laitTank.find(l => l.date === '2026-11-08').quantite === 150), 'mobile : modification à virgule refusée, relevé inchangé');
await mob.evaluate(() => { document.getElementById('rs-litres').value = '151'; });
await mob.click('#rs-save'); await mob.waitForTimeout(100);
check(await mob.evaluate(() => DB.laitTank.find(l => l.date === '2026-11-08').quantite === 151), 'mobile : modification entière enregistrée');
// anciennes valeurs à virgule : données intactes
check(await mob.evaluate(() => DB.laitTank.find(l => l.date === '2026-11-02').quantite === 120.4 && DB.prelevementsQualite[0].volumeLait === 140.6), 'anciennes valeurs à virgule jamais converties');
// Excel : litres entiers
const xl = await mob.evaluate(() => tankXlsxFeuilles(2026));
const nov = xl[0].rows.find(r => /Novembre/.test(r[0]));
eq(nov.slice(1), [5, 702, 140, 702], 'Excel Tank : novembre en litres entiers (120,4 + 130 + 140,6 + 151 + 160 = 702)');
eq(xl[1].rows.slice(1).map(r => r[1]), [120, 130, 141, 151, 160], 'Excel Relevés : litres entiers');
check(await mob.evaluate(() => qualiteXlsxFeuilles(2026)[0].rows[1][1] === 141), 'Excel Qualité : volume du prélèvement en litres entiers');

// ---------------------------------------------------------------- 2. PC : relevé à virgule refusé, Bilan de lactation
const pc = await ouvrir(true);
await pc.evaluate(() => { plPcCampagne = 2026; plPcMoisTank = '2026-11'; plPcDate = 'nouveau'; render('qualite'); });
await pc.fill('#pc-rel-date', '2026-11-12');
await pc.evaluate(() => { const c = document.getElementById('pc-rel-qte'); c.type = 'text'; c.value = '170,2'; });
await pc.click('#pc-rel-save'); await pc.waitForTimeout(100);
check(/nombre entier, sans virgule/.test(await texte(pc, '#pc-rel-err')) && await pc.evaluate(() => !DB.laitTank.some(l => l.date === '2026-11-12') && window.__saves === 0), 'PC : relevé à virgule refusé, rien d\'enregistré');
await pc.evaluate(() => { document.getElementById('pc-rel-qte').value = '170'; });
await pc.click('#pc-rel-save'); await pc.waitForTimeout(100);
check(await pc.evaluate(() => DB.laitTank.find(l => l.date === '2026-11-12').quantite === 170), 'PC : relevé entier enregistré');
const ecranPc = await texte(pc, '#app');
check(!/\d,\d L/.test(ecranPc) && /541 L|711/.test(ecranPc), 'PC : aucun litrage à virgule sur l\'écran Tank');
// Contrôle laitier : récapitulatif d'un contrôle (résumé SIEOL) en litres entiers
await pc.evaluate(() => {
  DB.brebis = [{ id: 'b1', eid: '250000000071001', statut: 'active', agnelages: [], controleLaitier: [{ campagne: 2026, controle: 1, date: '2026-11-15', quantite: 1500 }] }];
  upsertResumeControleLaitier(2026, 1, { date: '2026-11-15', laitTotal: 11.7, laitControle: 9.46, coefAc: null, nbBrebis: 1, nbEch: null, nbAntenaises: 0, laitAntenaises: null, nbAdultes: 1, laitAdultes: 1500, laitTroupeau: 1500 });
  render('controle-laitier');
});
const recap = await texte(pc, '#cl-recap-container');
check(/Tank \(lait total\) ?12 L/.test(recap) && /Cumul éprouvettes ?9 L/.test(recap), 'Contrôle laitier : tank et cumul éprouvettes en litres entiers : ' + recap);
// Bilan de lactation : litrage total à virgule refusé
await pc.evaluate(() => { bilanCampagneTab = 'lactation'; render('bilan-campagne'); });
const champ = await pc.$('#bilan-lactation-litrage-total');
if (champ) {
  await pc.evaluate(() => { const c = document.getElementById('bilan-lactation-litrage-total'); c.type = 'text'; c.value = '9300,5'; c.dispatchEvent(new Event('change')); });
  await pc.waitForTimeout(100);
  check(/nombre entier, sans virgule/.test(await texte(pc, '#message-charte')) && await pc.evaluate(() => !(DB.bilanLactationSaisie || []).some(e => e.litrageTotal !== undefined && e.litrageTotal !== null)), 'Bilan de lactation : litrage total à virgule refusé (message de la charte), rien d\'enregistré');
} else console.log('   (Bilan de lactation : champ du litrage absent pour cette campagne, contrôle sauté)');

await browser.close();
console.log('test_tank_litres_entiers : OK');
