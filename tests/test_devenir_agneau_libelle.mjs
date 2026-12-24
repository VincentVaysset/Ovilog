/* Devenir d'un agneau : UN libellé, celui de devenirAgneauFiche, partout où l'on montre la situation d'UN agneau : pastille de la fiche
   (mobile et PC), liste Agneaux PC, cartes de la liste Agneaux mobile. Quatre cas qui disaient autre chose avant : sous sa mère (« Sous la
   mère », avant « En attente »), adopté par une autre brebis active (« Adopté par … »), sorti en inventaire (« Mise à jour inventaire »,
   avant « Inventaire » sur mobile), femelle gardée au tri (« Gardée (renouvellement) »). « En attente » ne nomme plus que le GROUPE des agneaux pas encore
   réglés : onglet mobile « En attente », phrase PC « N en attente sur … » (jamais « en attente de devenir »). Échoue avec l'ancien code.
   Jeu synthétique. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const browser = await chromium.launch(LAUNCH);
const jeu = () => {
  try { localStorage.clear(); } catch (e) { /* ignoré */ }
  DB = migrateData({}); DB.campagneDebut = 2026; DB.campagneInitialisee = true; DB.campagneDateDemarrage = '2026-10-01';
  const E = n => '2500000456' + n;
  const f = (id, eid, x) => Object.assign({ id, eid, statut: 'active', createdAt: 1, echographies: [], agnelages: [], sanitaire: [], notes: [], controleLaitier: [], modesRepro: [],
    mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2022-01-01' }] }, x || {});
  const ag = (n, sexe, x) => Object.assign({ eid: E(n), sexe, adopte: false, sanitaire: [], mouvements: [{ type: 'Entrée', cause: 'Naissance', date: '2026-11-10' }] }, x || {});
  DB.brebis = [
    f('m1', E('69001'), { agnelages: [{ date: '2026-11-10', campagne: 2026, codeRepro: 'MN', lambs: [
      ag('71001', 'Mâle'),                                                                                     // sous la mère
      ag('71002', 'Femelle', { adopte: true, adoptiveEid: E('69002') }),                                       // adopté par m2
      ag('71003', 'Mâle', { statutFinal: 'inventaire', mouvements: [{ type: 'Entrée', cause: 'Naissance', date: '2026-11-10' }, { type: SORTIE_INVENTAIRE, date: '2027-01-15' }] }),
      ag('71004', 'Femelle', { triStatut: 'gardée' })] }] }),                                                 // gardée au tri
    f('m2', E('69002'))];
  DB.beliers = []; DB.agnelles = []; DB.lots = []; DB.registre = { brebis: {}, beliers: {}, agnelles: {} };
  saveData(DB);
};
const ATTENDU = { '71001': 'Sous la mère', '71002': 'Adopté par n°69002', '71003': 'Mise à jour inventaire', '71004': 'Gardée (renouvellement)' };
for (const pc of [false, true]) {
  const nom = pc ? 'PC' : 'mobile';
  const page = await (await browser.newContext({ viewport: pc ? { width: 1400, height: 950 } : { width: 390, height: 844 } })).newPage();
  await page.clock.setFixedTime(new Date('2027-02-10T09:00:00'));
  if (pc) await page.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
  const erreurs = []; page.on('pageerror', e => erreurs.push(e.message)); page.on('dialog', d => d.dismiss());
  await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);
  await page.evaluate(jeu);
  const r = await page.evaluate(pc => {
    const o = { fiche: {}, liste: {} };
    const devenirs = Object.fromEntries(['71001', '71002', '71003', '71004'].map(n => { const l = DB.brebis[0].agnelages[0].lambs.find(x => x.eid.endsWith(n)); return [n, devenirAgneauFiche(l, DB.brebis[0])]; }));
    o.devenirs = devenirs;
    // fiche : la pastille de statut porte exactement le devenir
    ['71001', '71002', '71003', '71004'].forEach(n => {
      currentAgneauEid = '2500000456' + n; ficheAgneauTabEid = null; agneauDetailOrigin = 'agneaux'; render('agneau-detail');
      const t = [...document.querySelectorAll('#app .badge, #app .reg-pastille, #app .fbp-pastilles span')].map(e => e.textContent.trim());
      o.fiche[n] = t.includes(devenirs[n]) && !t.includes('En attente');
    });
    render('agneaux');
    const txt = document.getElementById('app').innerText;
    o.groupe = pc ? /2 en attente sur 3 agneau\(x\) bouclé\(s\)\./.test(txt) : [...document.querySelectorAll('.ag-onglets .tab-btn')].map(b => b.textContent.trim());
    o.deDevenir = /en attente de devenir/i.test(txt);
    const lire = () => { if (pc) [...document.querySelectorAll('#app [id^="agneau-item-"]')].forEach(c => { const n = (c.textContent.match(/n°(\d{5})/) || [])[1]; o.liste[n] = [...c.querySelectorAll('.badge')].map(b => b.textContent.trim()); });
      else document.querySelectorAll('.ag-carte').forEach(c => { const n = (c.querySelector('.al-num').textContent.match(/\d{5}/) || [])[0]; o.liste[n] = [c.querySelector('.reg-pastille').textContent.trim()]; }); };
    lire();
    if (!pc) { agneauxMobileTab = 'inventaire'; render('agneaux'); lire(); }
    return o;
  }, pc);
  eq(r.devenirs, ATTENDU, nom + ' : devenirAgneauFiche des quatre cas');
  eq(r.fiche, { '71001': true, '71002': true, '71003': true, '71004': true }, nom + ' : pastille de la fiche = devenir, jamais « En attente »');
  for (const n of ['71001', '71002', '71003']) check((r.liste[n] || []).includes(ATTENDU[n]), nom + ' : liste Agneaux, n°' + n + ' : ' + JSON.stringify(r.liste[n]) + ' attendu « ' + ATTENDU[n] + ' »');
  if (pc) check(r.groupe === true, 'PC : phrase de groupe « 2 en attente sur 3 agneau(x) bouclé(s). »');
  else eq(r.groupe, ['En attente (2)', 'Vendus (0)', 'Morts (0)', 'Inventaire (1)'], 'mobile : onglet de groupe « En attente »');
  check(!r.deDevenir, nom + ' : plus jamais « en attente de devenir »');
  check(!erreurs.length, nom + ' : erreurs JS : ' + erreurs.slice(0, 3).join(' | '));
  console.log('OK ' + nom);
}
await browser.close();
console.log('test_devenir_agneau_libelle : OK');
