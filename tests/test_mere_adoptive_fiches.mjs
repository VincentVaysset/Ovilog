/* Bouton « Mère adoptive — … — Voir sa fiche » des fiches AGNEAU et AGNELLE (mobile et PC) : il ouvre la fiche de la mère adoptive.
   htmlLienMereAdoptive pose une CLASSE ; le branchement la cherchait par identifiant et le bouton ne réagissait pas. Échoue avec l'ancien
   code. Jeu synthétique. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const browser = await chromium.launch(LAUNCH);
for (const pc of [false, true]) {
  const nom = pc ? 'PC' : 'mobile';
  const page = await (await browser.newContext({ viewport: pc ? { width: 1400, height: 950 } : { width: 390, height: 844 } })).newPage();
  await page.clock.setFixedTime(new Date('2026-12-10T09:00:00'));
  if (pc) await page.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
  const erreurs = []; page.on('pageerror', e => erreurs.push(e.message)); page.on('dialog', d => d.dismiss());
  await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);
  await page.evaluate(() => {
    DB = migrateData({}); DB.campagneDebut = 2026; DB.campagneInitialisee = true; DB.campagneDateDemarrage = '2026-10-01';
    const E = n => '2500000456' + n;
    const f = (id, n, ag) => ({ id, eid: E(n), statut: 'active', createdAt: 1, echographies: [], agnelages: ag || [], sanitaire: [], notes: [], controleLaitier: [], modesRepro: [], mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2021-01-10' }] });
    DB.brebis = [f('m1', '69001', [{ date: '2026-11-20', campagne: 2026, codeRepro: 'MN', lambs: [
      { eid: E('71001'), sexe: 'Mâle', adopte: true, adoptiveEid: E('69002'), sanitaire: [], mouvements: [{ type: 'Entrée', cause: 'Naissance', date: '2026-11-20' }] },
      { eid: E('71002'), sexe: 'Femelle', adopte: true, adoptiveEid: E('69002'), triStatut: 'gardée', sanitaire: [], mouvements: [] }] }]), f('m2', '69002')];
    DB.agnelles = [{ id: 'g1', eid: E('71002'), origine: 'née', motherEid: E('69001'), dateEntree: '2026-12-01', sanitaire: [], notes: [], modesRepro: [], mouvements: [{ type: 'Entrée', cause: 'Tri', date: '2026-12-01' }] }];
    DB.beliers = []; DB.lots = []; DB.registre = { brebis: {}, beliers: {}, agnelles: {} };
    saveData(DB);
  });
  for (const [quoi, ouvrir] of [['agneau', () => { agneauDetailOrigin = 'agneaux'; currentAgneauEid = '250000045671001'; ficheAgneauTabEid = currentAgneauEid; ficheAgneauTab = isDesktopMode() ? 'ensemble' : 'genealogie'; render('agneau-detail'); }],
    ['agnelle', () => { agnelleDetailOrigin = 'agnelles-inventaire'; currentAgnelleId = 'g1'; ficheAgnelleTabId = 'g1'; ficheAgnelleTab = isDesktopMode() ? 'ensemble' : 'genealogie'; render('agnelle-detail'); }]]) {
    await page.evaluate(ouvrir);
    if (!await page.$(`.btn-voir-mere-adoptive-${quoi}-fiche`)) await page.evaluate(q => { if (q === 'agneau') ficheAgneauTab = 'genealogie'; else ficheAgnelleTab = 'genealogie'; render(q + '-detail'); }, quoi);
    const bouton = await page.$(`.btn-voir-mere-adoptive-${quoi}-fiche`);
    check(!!bouton, nom + ' : fiche ' + quoi + ' : bouton « Mère adoptive » présent');
    await bouton.click();
    check(await page.evaluate(() => currentView === 'detail' && currentSheepId === 'm2'), nom + ' : fiche ' + quoi + ' : le bouton ouvre la fiche de la mère adoptive');
  }
  check(!erreurs.length, nom + ' : erreurs JS : ' + erreurs.slice(0, 3).join(' | '));
  console.log('OK ' + nom);
}
await browser.close();
console.log('test_mere_adoptive_fiches : OK');
