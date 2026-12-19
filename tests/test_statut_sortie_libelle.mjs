/* Statut d'un animal sorti : UN libellé, celui du registre, sans distinction de sexe (LIBELLE_STATUT_SORTIE, libelleStatutBrebis), partout, mobile
   compris : fiche brebis (« Statut actuel : Vendu » sur mobile, pastille sur PC), fiche bélier (mobile et PC), message d'un EID déjà porté par un
   animal sorti (verifierEidUnique) ; jamais les codes internes « vendue », « morte »… à l'écran. Contrôle du source : aucun statut brut affiché.
   Jeu synthétique. */
import { chromium } from 'playwright';
import { readFileSync } from 'fs';
import { LAUNCH, URL_APP } from './lib/config.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const browser = await chromium.launch(LAUNCH);
const erreurs = [];
const jeu = () => {
  try { localStorage.clear(); } catch (e) { /* ignoré */ }
  DB = migrateData({}); DB.campagneDebut = 2026; DB.campagneInitialisee = true; DB.campagneDateDemarrage = '2026-10-01';
  const f = (id, n, statut, type) => ({ id, eid: '2500000456' + n, statut, createdAt: 1, echographies: [], agnelages: [], sanitaire: [], notes: [], controleLaitier: [], modesRepro: [],
    mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2020-09-01' }, { type, date: '2026-11-20' }] });
  DB.brebis = [f('bv', '31001', 'vendue', 'Vente'), f('bm', '31002', 'morte', 'Mort'), f('bp', '31003', 'perdue', 'Perte')];
  DB.beliers = [f('rv', '21001', 'vendu', 'Vente'), f('rm', '21002', 'mort', 'Mort')];
  DB.agnelles = []; DB.lots = []; DB.registre = { brebis: {}, beliers: {}, agnelles: {} };
  saveData(DB);
};
for (const pc of [false, true]) {
  const nom = pc ? 'PC' : 'mobile';
  const page = await (await browser.newContext({ viewport: pc ? { width: 1400, height: 950 } : { width: 390, height: 844 } })).newPage();
  if (pc) await page.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
  page.on('pageerror', e => erreurs.push(e.message));
  await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);
  await page.evaluate(jeu);
  const r = await page.evaluate(pc => {
    const t = () => document.getElementById('app').innerText;
    const o = {};
    [['bv', 'Vendu'], ['bm', 'Mort'], ['bp', 'Perdu']].forEach(([id]) => {
      ficheBrebisTabSheepId = id; ficheBrebisTab = 'ident'; detailOrigin = 'list'; render('detail', id);
      o[id] = pc ? document.querySelector('.fbp-pastilles .reg-pastille').textContent : (t().match(/Statut actuel : (\S+)/) || [])[1];
      o[id + '-brut'] = /\b(vendue|morte|perdue)\b/.test(t());
    });
    [['rv'], ['rm']].forEach(([id]) => {
      currentBelierId = id; render('belier-detail');
      o[id] = pc ? document.querySelector('#fiche-belier-pc .fbp-pastilles .reg-pastille').textContent : (t().match(/Statut actuel : (\S+)/) || [])[1];
      o[id + '-brut'] = /\b(vendu|mort)\b(?! \()/.test((document.querySelector(pc ? '#fiche-belier-pc .fbp-bandeau' : '#app .card') || {}).innerText || '');
    });
    o.conflitBrebis = verifierEidUnique('250000045631001').statutLabel;
    o.conflitBelier = verifierEidUnique('250000045621002').statutLabel;
    return o;
  }, pc);
  eq([r.bv, r.bm, r.bp], ['Vendu', 'Mort', 'Perdu'], nom + ' : fiche brebis, libellé du registre');
  check(!r['bv-brut'] && !r['bm-brut'] && !r['bp-brut'], nom + ' : aucun code interne (« vendue », « morte », « perdue ») sur la fiche brebis');
  eq([r.rv, r.rm], ['Vendu', 'Mort'], nom + ' : fiche bélier, libellé du registre (pastille du bandeau sur PC)');
  check(!r['rv-brut'] && !r['rm-brut'], nom + ' : aucun code interne sur la fiche bélier');
  eq([r.conflitBrebis, r.conflitBelier], ['une brebis sortie (Vendu)', 'un bélier sorti (Mort)'], nom + ' : EID déjà porté par un animal sorti');
}
// source : plus aucun statut brut affiché
const src = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8');
for (const motif of ['Statut actuel : <strong>${sheep.statut}', 'Statut actuel : <strong>${belier.statut}', "'une brebis ' + sheep.statut", "'un bélier ' + belier.statut", "' de \"' + statutAvant + '\" à \"' + fv.statut", ">${belier.statut}</span>", "? b.statut : 'Actif'", "${actif ? 'Actif' : b.statut}"])
  check(!src.includes(motif), 'source : statut brut affiché (« ' + motif + ' »)');
check(!erreurs.length, 'erreurs JS : ' + erreurs.slice(0, 3).join(' | '));
await browser.close();
console.log('test_statut_sortie_libelle : OK');
