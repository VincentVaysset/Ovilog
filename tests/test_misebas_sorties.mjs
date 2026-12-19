/* Mises bas des brebis SORTIES (vente, mort, inventaire) : une brebis sortie après sa mise bas de la campagne compte dans les mises bas faites
   ET dans les attendues (Accueil mobile et PC, écran Mises bas mobile et PC : 7 / 4 / 3 avant, 7 / 4 / 3 après la sortie des brebis qui ont mis bas, 6 / 4 / 2 après la vente
   de celle qui n'a pas mis bas ; vente groupée de toutes d'un coup : même résultat) ; les restantes
   ne changent pas ; une brebis vendue sans mise bas ne compte nulle part ; la sortie ne retire rien de la fiche (mise bas, agneaux, soins) et la
   mise bas reste dans la liste des mises bas et dans le Registre › Agnelage (mobile et PC). Une entrée archivée au registre compte comme une
   fiche vivante. Échoue avec le code d'avant (sorties retirées des faites). Aucune donnée réelle. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';

const browser = await chromium.launch(LAUNCH);
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));

async function ouvrir(desktop) {
  const ctx = await browser.newContext({ viewport: desktop ? { width: 1400, height: 900 } : { width: 400, height: 860 } });
  const page = await ctx.newPage();
  if (desktop) await page.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test' }; });
  page.on('pageerror', e => { throw new Error('PAGEERROR: ' + e.message); });
  page.on('dialog', d => d.accept());
  await page.goto(URL_APP, { waitUntil: 'load' });
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const eid = n => '25000000045' + String(n).padStart(4, '0');
    const fiche = (n, mb) => ({ id: 'b' + n, eid: eid(n), statut: 'active', createdAt: 1, echographies: [], notes: [], modesRepro: [], controleLaitier: [],
      sanitaire: [{ id: 's' + n, date: '2026-11-03', produit: 'Produit A', type: 'Traitement' }], mouvements: [{ id: 'm' + n, type: 'Entrée', date: '2024-01-01' }],
      agnelages: mb ? [{ id: 'a' + n, date: '2026-11-0' + n, campagne: 2027, lambs: [{ id: 'l' + n, sexe: 'Mâle', eid: '25000000046' + String(n).padStart(4, '0') }, { id: 'f' + n, sexe: 'Femelle' }] }] : [] });
    DB.campagneDebut = 2027; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true;
    // b1 présente avec mise bas ; b2, b3, b4 : mise bas puis vente / mort / inventaire ; b5 : vendue sans mise bas ; b6, b7 présentes sans mise bas
    DB.brebis = [fiche(1, true), fiche(2, true), fiche(3, true), fiche(4, true), fiche(5, false), fiche(6, false), fiche(7, false)];
    DB.beliers = []; DB.agnelles = []; DB.registre = { brebis: {}, beliers: {}, agnelles: {} };
    saveData(DB);
  });
  return { ctx, page };
}
const chiffres = page => page.evaluate(() => {
  const s = dashboardStatsData(), st = miseBasRapideStats(misebasCampagneRows());
  return { faites: s.misesBasActives, attendues: s.troupeauAMettreBas, restantes: s.misesBasRestantes, pct: s.pctMisesBasRealisees, liste: st.misesBas, attenduesEcran: st.cb.troupeauAMettreBas, restantesEcran: st.cb.misesBasRestantes };
});
// Dans l'appli, les sorties se font d'un coup ; le test les découpe pour isoler l'effet de chacune
const sortirApresMiseBas = page => page.evaluate(() => {
  const cfg = CATEGORIE_ANIMAL_CONFIG.brebis, f = id => DB.brebis.find(s => s.id === id);
  cfg.applySortie(f('b2'), TYPE_MVT.VENTE, null, 'Acheteur C', '2026-12-01', null);
  cfg.applySortie(f('b3'), TYPE_MVT.MORT, 'Maladie', null, '2026-12-01', null);
  cfg.applySortie(f('b4'), SORTIE_INVENTAIRE, null, null, '2026-12-01', 'MC-inv');
  saveData(DB);
});
const vendreSansMiseBas = page => page.evaluate(() => {
  CATEGORIE_ANIMAL_CONFIG.brebis.applySortie(DB.brebis.find(s => s.id === 'b5'), TYPE_MVT.VENTE, null, 'Acheteur C', '2026-12-01', null);
  saveData(DB);
  return DB.brebis.map(s => s.statut);
});
// Vente GROUPÉE (chemin de l'écran Mouvements) : brebis qui ont mis bas et pleine sans mise bas, tout part d'un coup
const venteGroupee = page => page.evaluate(() => new Promise(res => {
  const an = id => { const o = DB.brebis.find(s => s.id === id); return { id: o.id, eid: o.eid, obj: o }; };
  appliquerMouvementCollectifPc({ categorie: 'brebis', type: TYPE_MVT.VENTE, acheteur: 'Acheteur C', date: '2026-12-01', animaux: ['b2', 'b3', 'b4', 'b5'].map(an) }, () => res(DB.brebis.map(s => s.statut)));
}));
const attendu = (faites, attendues, restantes) => ({ faites, attendues, restantes, pct: Math.min(100, Math.round(faites / attendues * 100)), liste: 4, attenduesEcran: attendues, restantesEcran: restantes });

for (const desktop of [false, true]) {
  const nom = desktop ? 'PC' : 'mobile';
  const { ctx, page } = await ouvrir(desktop);
  // avant : 7 présentes, 4 mises bas, 3 restantes
  eq(await chiffres(page), attendu(4, 7, 3), nom + ' : avant les sorties (7 / 4 / 3)');
  // 1) sorties des brebis qui ont mis bas : 4 présentes + 3 sorties après mise bas = 7 attendues, rien ne bouge
  await sortirApresMiseBas(page);
  eq(await chiffres(page), attendu(4, 7, 3), nom + ' : après la sortie des 3 brebis qui ont mis bas (7 / 4 / 3)');
  // 2) vente de la brebis SANS mise bas : attendues − 1, restantes − 1
  eq(await vendreSansMiseBas(page), ['active', 'vendue', 'morte', 'sortie inventaire', 'vendue', 'active', 'active'], nom + ' : statuts après les sorties');
  eq(await chiffres(page), attendu(4, 6, 2), nom + ' : après la vente de la brebis sans mise bas (6 / 4 / 2)');
  // rien n'est retiré des fiches, ni de l'appareil
  eq(await page.evaluate(() => {
    const loc = JSON.parse(localStorage.getItem('troupeau_data_v1'));
    return [DB.brebis, loc.brebis].map(L => L.filter(s => ['b2', 'b3', 'b4'].includes(s.id)).map(s => [s.agnelages.length, s.agnelages[0].lambs.length, s.sanitaire.length].join('/')));
  }), [['1/2/1', '1/2/1', '1/2/1'], ['1/2/1', '1/2/1', '1/2/1']], nom + ' : mise bas, agneaux et soin gardés (base et stockage)');

  // Accueil affiché
  await page.evaluate(() => render('home'));
  await page.waitForTimeout(300);
  if (desktop) {
    const t = await page.textContent('#apc-mises-bas');
    check(/4\s*brebis ont mis bas sur 6 attendues/.test(t), 'PC : Accueil « 4 brebis ont mis bas sur 6 attendues » : ' + t);
    check(/6 attendues = 3 brebis présentes − 0 vide définitive \+ 3 sorties après mise bas\./.test(t), 'PC : ligne grise des attendues avec les sorties après mise bas : ' + t);
  } else {
    const t = await page.textContent('#ac-mises-bas');
    check(/4\s*sur 6 brebis/.test(t) && /67\s*%/.test(t), 'mobile : Accueil « 4 sur 6 brebis », 67 % : ' + t);
  }
  // écran Mises bas : les 4 mises bas listées (sorties comprises), tuiles
  await page.evaluate(() => render('misebas-rapide'));
  await page.waitForTimeout(300);
  await page.evaluate(() => { const b = document.getElementById('btn-voir-toutes-mb'); if (b) b.click(); });
  const tuiles = await page.textContent('#mb-tuiles');
  if (desktop) check(/Mises bas\s*4\s*sur 6 attendues/.test(tuiles) && /Restantes\s*2\s*66,7 % réalisé/.test(tuiles), 'PC : tuiles Mises bas « 4 sur 6 attendues », Restantes 2 : ' + tuiles);
  else check(/Mises bas\s*4/.test(tuiles) && /Restantes\s*2/.test(tuiles), 'mobile : tuiles Mises bas 4, Restantes 2 : ' + tuiles);
  eq(await page.evaluate(() => misebasCampagneRows().map(r => r.sheepId).sort()), ['b1', 'b2', 'b3', 'b4'], nom + ' : liste des mises bas, sorties comprises');

  // Registre › Agnelage : la mise bas de chaque brebis sortie y figure
  for (const n of ['0002', '0003', '0004']) {
    const t = await page.evaluate(n => { registreView = 'agnelage'; registreFiltre = n; render('registre'); return document.getElementById('app').innerText; }, n);
    check(t.includes(n), nom + ' : Registre › Agnelage montre la mise bas de la brebis sortie n°…' + n);
  }

  // entrée ARCHIVÉE au registre (fiche retirée du troupeau vivant) : compte pareil
  eq(await page.evaluate(() => {
    const b2 = DB.brebis.find(s => s.id === 'b2'), data = JSON.parse(JSON.stringify(b2)); delete data.id;
    archiverDansRegistre('brebis', b2.eid, data);
    DB.brebis = DB.brebis.filter(s => s.id !== 'b2');
    const s = dashboardStatsData();
    return [s.misesBasActives, s.troupeauAMettreBas, s.misesBasRestantes];
  }), [4, 6, 2], nom + ' : brebis vendue archivée au registre, toujours comptée');
  await ctx.close();

  // Vente groupée, tout d'un coup (3 brebis qui ont mis bas + 1 pleine sans mise bas) : même résultat final
  const g = await ouvrir(desktop);
  eq(await chiffres(g.page), attendu(4, 7, 3), nom + ' : vente groupée, avant (7 / 4 / 3)');
  eq(await venteGroupee(g.page), ['active', 'vendue', 'vendue', 'vendue', 'vendue', 'active', 'active'], nom + ' : vente groupée, statuts');
  eq(await chiffres(g.page), attendu(4, 6, 2), nom + ' : vente groupée, après (6 / 4 / 2)');
  eq(await g.page.evaluate(() => DB.brebis.filter(s => ['b2', 'b3', 'b4'].includes(s.id)).map(s => [s.agnelages.length, s.agnelages[0].lambs.length, s.sanitaire.length].join('/'))), ['1/2/1', '1/2/1', '1/2/1'], nom + ' : vente groupée, fiches intactes');
  await g.ctx.close();
}
await browser.close();
console.log('test_misebas_sorties : OK');
