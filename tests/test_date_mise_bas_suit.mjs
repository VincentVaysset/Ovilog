/* Date d'une mise bas corrigée (lot 5, 27/12) : UNE question, puis la naissance, les soins au bouclage (agneau, agnelle gardée, registre) et la mise à la
   traite calculée suivent ; une date changée à la main ne bouge pas ; « Revenir » n'écrit rien ; « Annuler » remet l'état exact. Naissances déjà
   décalées : une carte sur l'écran Mises bas, une question pour toutes, elle disparaît. PC et mobile, jeu synthétique, échoue avec le code d'avant. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
function check(c, m) { if (!c) throw new Error('FAIL: ' + m); }
const eq = (a, b, m) => check(JSON.stringify(a) === JSON.stringify(b), m + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const browser = await chromium.launch(LAUNCH);
for (const bureau of [false, true]) {
  const nom = bureau ? 'PC' : 'mobile';
  const p = await (await browser.newContext({ viewport: bureau ? { width: 1400, height: 1000 } : { width: 360, height: 800 } })).newPage();
  await p.clock.setFixedTime(new Date('2026-11-20T09:00:00'));
  if (bureau) await p.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test' }; });
  const erreurs = []; p.on('pageerror', e => erreurs.push(e.message)); p.on('dialog', d => { erreurs.push('boîte native : ' + d.message()); d.dismiss(); });
  await p.goto(URL_APP, { waitUntil: 'load' }); await p.waitForTimeout(300);
  const base = () => p.evaluate(() => {
    const E = n => '2500000456' + n, J = '2026-11-05';
    localStorage.clear(); DB = migrateData({}); DB.campagneDebut = 2026; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true;
    const ne = (d) => ({ type: 'Entrée', cause: 'Naissance', date: d }), soin = (d) => ({ date: d, type: 'Traitement', produit: 'Produit A', doseCc: 2, delaiViandeJours: 20, delaiLaitJours: 0, bouclage: true });
    const brebis = n => ({ id: 'b' + n, eid: E(n), statut: 'active', createdAt: 1, dateEntree: '2024-01-01', echographies: [], agnelages: [], sanitaire: [], notes: [], modesRepro: [], controleLaitier: [], mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2024-01-01' }] });
    DB.brebis = [brebis(40001), brebis(40002), brebis(40003)]; DB.beliers = []; DB.lots = [];
    DB.brebis[0].agnelages = [{ date: J, campagne: 2026, codeRepro: 'MN', codeSieolRepro: REPRO_CODE_SIEOL.MN, lambs: [
      { sexe: 'Mâle', adopte: false, eid: E(71001), sanitaire: [soin(J), { date: J, type: 'Traitement', produit: 'Produit B', delaiViandeJours: 0, delaiLaitJours: 0 }], mouvements: [ne(J)] },
      { sexe: 'Femelle', adopte: false, eid: E(71002), triStatut: 'gardée', sanitaire: [soin(J)], mouvements: [ne(J)] },
      { sexe: 'Femelle', adopte: false, eid: E(71003), sanitaire: [soin('2026-11-06')], mouvements: [ne('2026-11-04')] }] }];
    DB.agnelles = [{ id: 'a2', eid: E(71002), origine: 'née', motherEid: E(40001), dateEntree: '2026-11-15', aSevrer: true, sanitaire: [soin(J)], notes: [], mouvements: [{ type: 'Naissance', cause: null, date: J }, { type: 'Entrée', cause: 'Tri (renouvellement)', date: '2026-11-15' }] }];
    DB.registre = { brebis: {}, beliers: {}, agnelles: { [E(71002)]: { eid: E(71002), sanitaire: [soin(J)], mouvements: [{ type: 'Naissance', cause: null, date: J }] } } };
    // n° 40002 : mort-né seul, mise à la traite calculée ; n° 40003 : mise à la traite choisie à la main
    [[1, J], [2, '2026-11-09']].forEach(([i, d]) => { DB.brebis[i].agnelages = [{ date: J, campagne: 2026, codeRepro: 'MN', codeSieolRepro: REPRO_CODE_SIEOL.MN, lambs: [{ sexe: 'Mort-né', adopte: false }] }]; DB.brebis[i].miseTraite = [{ campagne: 2026, date: d, saisieLe: '2026-11-10' }]; });
    saveData(DB); DB = migrateData(JSON.parse(localStorage.getItem(DB_KEY))); saveData(DB);
  });
  const photo = () => p.evaluate(() => JSON.stringify([DB.brebis, DB.agnelles, DB.registre]));
  const dates = () => p.evaluate(() => { const l = DB.brebis[0].agnelages[0], d = x => [x.mouvements[0].date, ...x.sanitaire.map(z => z.date)].map(v => v.slice(8)).join('/'); return [l.date.slice(8), ...l.lambs.map(d), d(DB.agnelles[0]), d(Object.values(DB.registre.agnelles)[0])].join(' '); });
  const corriger = async (id, date) => { await p.evaluate(i => { currentSheepId = i; editContext = { kind: 'agnelages', idx: 0 }; render('add-agnelage', i); }, id); await p.fill('#f-date', date); await p.click('#btn-save-agnelage'); await p.waitForTimeout(60); };
  const question = () => p.evaluate(() => { const q = document.getElementById('question-charte'); return q ? q.innerText.replace(/\s+/g, ' ') : ''; });
  await base();
  const avant = await photo();
  await corriger('b40001', '2026-11-07');
  let q = await question();
  check(/La naissance et les soins au bouclage des 2 agneaux passent aussi au 07\/11\/2026 \(délai d'attente viande jusqu'au 27\/11\/2026\)\. OK \?/.test(q), nom + ' : une question, délai compris : ' + q);
  eq(await photo(), avant, nom + ' : rien n\'est écrit avant la réponse');
  await p.click('#qc-non'); eq(await photo(), avant, nom + ' : « Revenir » : rien n\'est écrit');
  await p.click('#btn-save-agnelage'); await p.waitForTimeout(320); await p.click('#qc-oui'); await p.waitForTimeout(60);
  eq(await question(), '', nom + ' : une seule question');
  eq(await dates(), '07 07/07/05 07/07 04/06 07/07 07/07', nom + ' : naissance et soins au bouclage suivent partout ; autre soin et dates changées à la main ne bougent pas');
  await p.click('.tri-snack button'); await p.waitForTimeout(60);
  eq(await photo(), avant, nom + ' : « Annuler » = état exact d\'avant');
  // date douteuse : la MÊME question
  await corriger('b40001', '2026-11-25'); q = await question();
  check(/postérieure à aujourd/.test(q) && /passent aussi au 25\/11\/2026/.test(q) && /Enregistrer avec cette date/.test(q), nom + ' : date douteuse et suites dans une seule question : ' + q);
  await p.click('#qc-non');
  // mise à la traite calculée : suit ; choisie à la main : ne bouge pas, aucune question
  await corriger('b40002', '2026-11-08'); q = await question(); check(/La mise à la traite passe au 08\/11\/2026\. OK \?/.test(q), nom + ' : mise à la traite dite : ' + q);
  await p.click('#qc-oui'); eq(await p.evaluate(() => DB.brebis[1].miseTraite[0].date), '2026-11-08', nom + ' : mise à la traite calculée suit');
  await p.click('.tri-snack button'); await p.waitForTimeout(40); eq(await photo(), avant, nom + ' : mise à la traite : « Annuler » exact');
  await corriger('b40003', '2026-11-08'); eq([await question(), await p.evaluate(() => [DB.brebis[2].agnelages[0].date, DB.brebis[2].miseTraite[0].date])], ['', ['2026-11-08', '2026-11-09']], nom + ' : mise à la traite choisie à la main : rien ne suit, aucune question');
  // carte des naissances déjà décalées
  await base(); await p.evaluate(() => { DB.brebis[0].agnelages[0].date = '2026-11-08'; DB.brebis[0].agnelages[0].lambs[0].statutFinal = 'vendu'; DB.brebis[0].agnelages[0].lambs[0].mouvements.push({ type: 'Vente', acheteur: 'Acheteur C', date: '2026-11-07' }); saveData(DB); render('misebas-rapide'); });
  const av2 = await photo(), carte = () => p.evaluate(() => { const c = document.getElementById('carte-naissances-decalees'); return c ? c.innerText.replace(/\s+/g, ' ') : ''; });
  check(/^2 agneaux n'ont pas la date de leur mise bas/.test(await carte()) && /naissance 04\/11\/2026 mise bas 08\/11\/2026/.test(await carte()) && !/71001/.test(await carte()), nom + ' : carte (agneau vendu avant la mise bas laissé de côté) : ' + await carte());
  check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), nom + ' : rien ne déborde');
  await p.click('#btn-naissances-decalees'); q = await question(); check(/La naissance des 2 agneaux prend la date de leur mise bas, leurs soins au bouclage aussi/.test(q), nom + ' : une question pour tous : ' + q);
  await p.click('#qc-oui'); await p.waitForTimeout(60);
  eq([await dates(), await carte()], ['08 05/05/05 08/08 08/06 08/08 08/08', ''], nom + ' : naissances corrigées, soin daté à la main gardé, carte partie');
  await p.click('.tri-snack button'); await p.waitForTimeout(60); eq(await photo(), av2, nom + ' : carte : « Annuler » exact'); check(await carte(), nom + ' : la carte revient');
  // stockage relu : enregistré pour de bon
  await p.click('#btn-naissances-decalees'); await p.click('#qc-oui'); await p.waitForTimeout(60);
  eq(await p.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem(DB_KEY)).brebis) === JSON.stringify(DB.brebis)), true, nom + ' : stockage à jour');
  eq(erreurs, [], nom + ' : erreurs');
}
await browser.close();
console.log('OK : test_date_mise_bas_suit');
