/* Effectif présent, UNE seule fonction (27/12), PC et mobile. Bug corrigé : au registre, un bélier présent (statut « actif ») était compté sorti, et une agnelle
   devenue brebis était comptée deux fois (brebis présente + agnelle sortie) ; la Déclaration la comptait aussi deux fois (brebis + agnelle de plus de 6 mois).
   1. Accueil, listes, Inventaire, Registre (PC, mobile, PDF), Réglementaire : même chiffre, lu À L'ÉCRAN. 2. Agnelle devenue brebis = une brebis, une seule
   fois, même vendue ou morte ensuite. 3. Déclaration : même effectif au jour même, sauf les agnelles de moins de 6 mois ; avant le passage, une agnelle.
   4. Vraie bascule de campagne : le total du registre ne bouge pas. 5. Aucun agneau dans ces comptes. Échoue avec le code d'avant. Jeu fictif, 000456. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const browser = await chromium.launch(LAUNCH);
/* 5 brebis présentes (dont 2 anciennes agnelles), 1 brebis vendue et 1 morte au registre (dont 2 anciennes agnelles : une vendue encore en fiche, une morte archivée),
   2 béliers présents (statut « actif » et statut vide) et 1 vendu, 2 agnelles présentes (10 mois, 1 mois) et 1 vendue ; 3 agneaux sous leur mère */
const jeu = () => {
  DB = migrateData({}); window.OvilogSync = window.OvilogSync || {}; window.OvilogSync.reglagesAdmin = () => ({ connu: true, data: { notificationEde: true, notifierAPartirDu: '2026-10-01' } });
  DB.exploitation = Object.assign(DB.exploitation || {}, { indicatifMarquage: '000456', campagneMoisDebut: 10, campagneJourDebut: 1 });
  DB.campagneDebut = 2026; DB.campagneInitialisee = true; DB.campagneDateDemarrage = '2026-10-01'; DB.lots = []; DB.mouvementsCollectifs = [];
  const E = n => '2500000456' + n, achat = d => [{ type: 'Entrée', cause: 'Achat', date: d }], passage = { type: 'Entrée', cause: 'Renouvellement (agnelle devenue brebis)', date: '2026-10-01' };
  const tri = d => [{ type: 'Naissance', date: d }, { type: 'Entrée', cause: 'Tri (renouvellement)', date: d }];
  const f = (id, n, mouvements, o) => Object.assign({ id, eid: E(n), statut: 'active', createdAt: 1, dateEntree: mouvements[0].date, echographies: [], agnelages: [], sanitaire: [], notes: [], controleLaitier: [], modesRepro: [], videesDefinitives: [], mouvements }, o || {});
  DB.brebis = [
    f('b1', '31001', achat('2024-03-01'), { agnelages: [{ id: 'm1', date: '2026-11-10', campagne: 2026, lambs: ['71101', '71102', '71103'].map((n, i) => ({ id: 'l' + i, eid: E(n), sexe: i ? 'Femelle' : 'Mâle', mouvements: [], sanitaire: [] })) }] }),
    f('b2', '31002', achat('2024-03-01')), f('b3', '31003', achat('2024-03-01')),
    f('b4', '61004', [passage]), f('b5', '61005', [passage]),
    f('b6', '61006', [passage, { type: 'Vente', date: '2026-11-15' }], { statut: 'vendue' })];
  DB.beliers = [f('r1', '41001', achat('2024-03-01'), { statut: 'actif' }), f('r2', '41002', achat('2024-03-01'), { statut: undefined }), f('r3', '41003', achat('2024-03-01').concat({ type: 'Vente', date: '2026-11-02' }), { statut: 'vendu' })];
  DB.agnelles = [f('a1', '71001', tri('2026-02-10'), { statut: undefined, origine: 'née' }), f('a2', '71002', tri('2026-11-20'), { statut: undefined, origine: 'née' })];
  const R = (n, mouvements) => ({ [E(n)]: { mouvements } });
  DB.registre = { brebis: Object.assign(R('61007', [passage, { type: 'Mort', cause: 'Accident', date: '2026-10-20' }]), R('21008', achat('2023-01-01').concat({ type: 'Vente', date: '2025-05-01' }))), beliers: {},
    agnelles: Object.assign(R('61004', tri('2025-11-05')), R('61005', tri('2025-11-06')), R('61006', tri('2025-11-07')), R('61007', tri('2025-11-08')), R('61009', tri('2025-11-09').concat({ type: 'Vente', date: '2026-01-15' }))) };
  poserIdsElements(DB);
};
const ATTENDU = { brebis: 5, beliers: 2, agnelles: 2, total: 9 };
for (const pc of [true, false]) {
  const T = pc ? 'PC' : 'mobile';
  const ctx = await browser.newContext({ viewport: pc ? { width: 1400, height: 1000 } : { width: 390, height: 844 } });
  if (pc) await ctx.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
  const page = await ctx.newPage(); await page.clock.setFixedTime(new Date('2026-12-20T09:00:00'));
  const erreurs = []; page.on('pageerror', e => erreurs.push(e.message)); page.on('dialog', d => d.accept()); page.on('download', d => d.cancel().catch(() => {}));
  await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);
  await page.evaluate(jeu);
  const ecran = vue => page.evaluate(v => { render(v); return { titre: document.getElementById('page-title') ? document.getElementById('page-title').textContent : pageTitle.textContent, texte: document.getElementById('app').innerText.replace(/\s+/g, ' ') }; }, vue);
  const n = sel => page.evaluate(s => { const e = document.querySelector(s); return e ? parseInt(e.textContent.replace(/\D/g, ''), 10) : null; }, sel);

  // ---------- 1. un seul chiffre, lu à l'écran
  eq(await page.evaluate(() => effectifPresent()), ATTENDU, T + ' : effectifPresent');
  await ecran('home');
  if (pc) eq([await n('#compteur-brebis-actives .n'), await n('#compteur-beliers-actifs .n'), await n('#compteur-agnelles-actives .n')], [5, 2, 2], T + ' : Accueil');
  else eq([await n('#ac-tuile-brebis .reg-tuile-v'), await n('#ac-tuile-beliers .reg-tuile-v'), await n('#ac-tuile-agnelles .reg-tuile-v')], [5, 2, 2], T + ' : Accueil');
  eq([(await ecran('list')).titre, (await ecran('beliers')).titre, (await ecran('agnelles-inventaire')).titre], ['Brebis (5)', 'Béliers (2)', 'Agnelles (2)'], T + ' : titres des listes');
  eq(await page.evaluate(() => ['brebis', 'beliers', 'agnelles'].map(k => inventaireActifsItems(k).length)), [5, 2, 2], T + ' : Inventaire');
  const registre = async () => {
    const o = {};
    for (const v of pc ? ['agnelage', 'mouvements', 'sanitaire'] : ['mouvements']) {
      await page.evaluate(x => { registreView = x; }, v); const t = (await ecran('registre')).texte;
      o[v] = pc ? (t.match(/Animaux au registre (\d+) (\d+) actifs · (\d+) sortis hors agneaux/) || []).slice(1).map(Number) : (t.match(/Animaux au registre (\d+) hors agneaux Actifs (\d+)/) || []).slice(1).map(Number);
    }
    return o;
  };
  // 9 présents + sortis : brebis 61006 (vendue), 61007 (morte), 21008 ; bélier 41003 ; agnelle 61009 = 5 ; 14 animaux
  eq(await registre(), pc ? { agnelage: [14, 9, 5], mouvements: [14, 9, 5], sanitaire: [14, 9, 5] } : { mouvements: [14, 9] }, T + ' : Registre à l\'écran');
  // ce que compte chaque chiffre : mobile et PDF sous chaque compte, PC une fois
  await page.evaluate(() => { registreView = 'mouvements'; }); const tm = (await ecran('registre')).texte, X = 'mouvements, agneaux compris';
if (!pc) eq(['Entrées', 'Sorties'].filter(l => !new RegExp(l + ' \\d+ ' + X).test(tm)), [], T + ' : « ' + X + ' » sous chaque compte de mouvements : ' + tm.slice(0, 500));
  else {   // PC : dit une seule fois, sous « Mouvements enregistrés » ; le pourcentage suffit ailleurs ; les 6 tuiles sur UNE ligne
    check(/Mouvements enregistrés \d+ toutes campagnes, agneaux compris Entrées/.test(tm) && !tm.includes(X), T + ' : textes des tuiles : ' + tm.slice(0, 500));
    for (const w of [1200, 1280, 1366, 1600, 1920]) {
      await page.setViewportSize({ width: w, height: 1000 }); await ecran('registre');
      const t = await page.evaluate(() => [...document.querySelectorAll('#pc-registre-kpis .tuile-pc')].map(x => [Math.round(x.getBoundingClientRect().top), x.scrollWidth <= x.clientWidth + 1]));
      eq([t.length, new Set(t.map(x => x[0])).size, t.every(x => x[1])], [6, 1, true], T + ' ' + w + ' px : 6 tuiles sur une ligne, rien ne déborde');
    }
    await page.setViewportSize({ width: 1400, height: 1000 });
  }
  eq(await page.evaluate(() => { const o = buildPdfTableCharte; let t = null; buildPdfTableCharte = a => { t = a.tuiles.map(x => [x.label, x.sous || '']); return o(a); }; saveOrShareBinaryFile = async () => {}; return exportRegistrePdf().then(() => { buildPdfTableCharte = o; return t; }); }),
    [['Animaux au registre', 'hors agneaux'], ['Actifs', ''], ['Entrées', X], ['Sorties', X]], T + ' : mêmes textes dans le PDF');
  const ind = await page.evaluate(() => { const a = registreIndicateursPc().animaux, c = a.parCategorie; return { b: [c.brebis.total, c.brebis.actifs, c.brebis.sortis], r: [c.beliers.total, c.beliers.actifs, c.beliers.sortis], a: [c.agnelles.total, c.agnelles.actifs, c.agnelles.sortis], pdf: registreTuiles('mouvements').slice(0, 2).map(t => t.valeur) }; });
  eq(ind, { b: [8, 5, 3], r: [3, 2, 1], a: [3, 2, 1], pdf: [14, 9] }, T + ' : bélier présent = actif ; anciennes agnelles comptées comme brebis seulement, vendue et morte comprises ; tuiles du PDF');
  eq(await page.evaluate(() => { const R = chiffresReglementaire().registre; return [R.present, R.brebis, R.beliers, R.agnelles]; }), [9, 5, 2, 2], T + ' : Réglementaire');
  if (pc) check(/Effectif présent 9 5 brebis · 2 béliers · 2 agnelles/.test((await ecran('reglementaire')).texte), T + ' : Réglementaire à l\'écran : ' + (await ecran('reglementaire')).texte.slice(0, 400));

  // ---------- 3. Déclaration
  const decl = j => page.evaluate(d => ['brebis', 'belier', 'agnelle'].map(t => effectifADate(t, d)), j);
  eq(await decl('2026-12-20'), [5, 2, 1], T + ' : Déclaration au jour même : même effectif, sans l\'agnelle d\'un mois');
  eq(await decl('2026-07-01'), [3, 3, 4], T + ' : avant le passage : les 4 futures brebis sont des agnelles (de plus de 6 mois), pas encore des brebis');
  eq(await decl('2026-10-01'), [7, 3, 1], T + ' : le jour du passage : brebis, plus agnelles');
  eq(await page.evaluate(() => { const r = declarationAnnuelleChiffres(2027).recensement; return [r.brebis, r.beliers, r.agnelles]; }), [5, 2, 1], T + ' : recensement au 1er janvier 2027');

  // ---------- 5. les agneaux n'entrent pas dans ces comptes
  const sans = await page.evaluate(() => { const t = JSON.stringify([effectifPresent(), registreIndicateursPc().animaux]); DB.brebis[0].agnelages = []; const u = JSON.stringify([effectifPresent(), registreIndicateursPc().animaux]); return t === u; });
  check(sans, T + ' : aucun agneau dans l\'effectif présent ni dans « Animaux au registre »');

  // ---------- 4. vraie bascule : 2 agnelles deviennent brebis, aucun animal de plus ni de moins au registre
  await page.evaluate(jeu); await page.clock.setFixedTime(new Date('2027-10-05T09:00:00'));
  const b = await page.evaluate(async () => { saveData(DB); const av = registreIndicateursPc().animaux, r = await executerChangementCampagne({ debut: '2027-10-01', fin: '2028-09-30' }), ap = registreIndicateursPc().animaux; return { ok: !!(r && r.ok), av: [av.total, av.actifs, av.sortis], ap: [ap.total, ap.actifs, ap.sortis], e: effectifPresent(), decl: ['brebis', 'belier', 'agnelle'].map(t => effectifADate(t, '2028-01-01')) }; });
  eq([b.ok, b.av, b.e, b.decl], [true, [14, 9, 5], { brebis: 7, beliers: 2, agnelles: 0, total: 9 }, [7, 2, 0]], T + ' : bascule');
  eq(b.ap, b.av, T + ' : le registre compte les mêmes animaux avant et après la bascule');
  check(!erreurs.length, T + ' : erreurs JS : ' + erreurs.slice(0, 3).join(' | '));
  await ctx.close();
  console.log('OK ' + T + ' : 9 présents partout (Accueil, listes, Inventaire, Registre, PDF, Réglementaire), 14 au registre, Déclaration sans double compte, bascule sans animal en plus.');
}
await browser.close();
console.log('TEST_EFFECTIF_PRESENT : TOUT VERT');
