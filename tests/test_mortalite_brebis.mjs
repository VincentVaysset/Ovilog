/* Mortalité des brebis de la campagne en cours : UNE fonction (mortaliteBrebisCampagne) et UNE base (baseSortiesBrebisCampagne) pour tous les
   écrans : Accueil PC (carte « Mortalité brebis »), Bilan technique › Synthèse (PC et mobile) et PDF synthèse. Zéro écart entre écrans et appareils.
   Base = brebis présentes au DÉBUT RÉEL de la campagne (jour de la bascule, ici le 29/09, avant le début réglé du 01/10 ; agnelles passées brebis à la
   bascule comptées UNE fois, dans l'effectif de départ ; date d'entrée inconnue = présente depuis toujours) + brebis ENTRÉES pendant la campagne
   (achats datés après le début, encore présentes ou sorties depuis). Sorties, ventes et mortes : même base ; renouvellement : effectif de départ.
   Mortes = mouvements « Mort » de la campagne, fiches ET registre, doublon strictement identique compté une fois ; morte avant le début = hors.
   Causes relevées dans la même boucle : somme = mortes. Jeu synthétique, n° fictifs (indicatif 000456), aucune donnée réelle. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { lirePdfMots } from './lib/pdf_texte.mjs';

const browser = await chromium.launch(LAUNCH);
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));

function jeu() {
  const eid = n => '250000000456' + String(n).padStart(3, '0');
  let k = 0;
  const entree = (d, cause, extra) => Object.assign({ type: 'Entrée', cause: cause || 'Achat', date: d }, extra || {});
  const fiche = (mouvements, extra) => Object.assign({ id: 'f' + (++k), eid: eid(100 + k), statut: 'active', createdAt: 1, echographies: [], agnelages: [], sanitaire: [], notes: [],
    mouvements, controleLaitier: [], modesRepro: [] }, extra || {});
  const morte = (d, cause) => ({ type: 'Mort', cause, date: d });
  DB.campagneDebut = 2026; DB.campagneInitialisee = true; DB.campagneDateDemarrage = '2026-09-29';   // bascule faite le 29/09 (début réglé : 01/10)
  DB.exploitation = Object.assign(DB.exploitation || {}, { nom: 'Exploitation fictive', indicatifMarquage: '000456', typeSuivi: 'cls' });
  const presentes = [1, 2, 3, 4, 5, 6].map(() => fiche([entree('2024-01-01')]));                                              // 6 présentes depuis 2024
  const mortes = [
    fiche([entree('2024-01-01'), morte('2026-10-15', 'Mammite')], { statut: 'morte' }),
    fiche([entree('2024-01-01'), morte('2026-11-02', '')], { statut: 'morte' }),                                                // cause vide = « Non renseignée »
    fiche([entree('2024-01-01'), morte('2026-11-20', 'Mammite'), morte('2026-11-20', 'Mammite')], { statut: 'morte' })          // doublon strictement identique : 1 morte
  ];
  const avantDebut = fiche([entree('2024-01-01'), morte('2026-09-20', 'Accident')], { statut: 'morte' });                     // morte AVANT le début : hors effectif, hors mortes
  const vendue = fiche([entree('2024-01-01'), { type: 'Vente', acheteur: 'Acheteur C', date: '2026-11-10' }], { statut: 'vendue' });
  const agnelles = [1, 2].map(() => fiche([entree('2026-09-29', 'Renouvellement (agnelle devenue brebis)')]));                // passées brebis à la bascule : effectif de départ
  const inconnue = fiche([entree('2026-11-30', 'Création', { dateInconnue: true })], { dateEntree: '' });                     // date d'entrée inconnue : présente depuis toujours
  const achat = fiche([entree('2026-11-05')]);                                                                                // entrée en cours de campagne, présente
  const achatMorte = fiche([entree('2026-11-06'), morte('2026-11-25', 'Accident')], { statut: 'morte' });                     // entrée en cours de campagne puis morte
  DB.brebis = [...presentes, ...mortes, avantDebut, vendue, ...agnelles, inconnue, achat, achatMorte];
  DB.beliers = []; DB.agnelles = []; DB.lots = []; DB.evenementsLots = [];
  // fiche passée au registre seulement (plus dans le troupeau vivant) : morte pendant la campagne
  DB.registre = { brebis: { [eid(999)]: { mouvements: [entree('2024-01-01'), morte('2026-10-20', 'Accident')] } }, beliers: {}, agnelles: {} };
}

async function ouvrir(desktop) {
  const ctx = await browser.newContext({ viewport: desktop ? { width: 1400, height: 900 } : { width: 400, height: 860 } });
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date('2026-12-08T09:00:00'));
  if (desktop) await page.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test' }; });
  page.on('pageerror', e => { throw new Error('PAGEERROR: ' + e.message); });
  await page.goto(URL_APP, { waitUntil: 'load' });
  await page.waitForTimeout(300);
  await page.evaluate('(() => { ' + jeu.toString() + '; jeu(); saveData(DB); })()');
  return { ctx, page };
}

// attendu, calculé à la main : effectif de départ 14 (6 présentes, 3 mortes, 1 vendue, 2 agnelles passées, 1 date inconnue, 1 du registre),
// entrées 2 (les deux achats), base 16 ; mortes 5 (3 + achat mort + registre ; la morte du 20/09 et le doublon hors) ; sorties 6 (5 mortes + 1 vente)
const ATTENDU = { date: '2026-09-29', effectif: 14, entrees: 2, base: 16, mortes: 5, causes: { Accident: 2, Mammite: 2, 'Non renseignée': 1 } };
const resultats = [];

for (const desktop of [false, true]) {
  const nom = desktop ? 'PC' : 'mobile';
  const { ctx, page } = await ouvrir(desktop);
  const M = await page.evaluate(() => mortaliteBrebisCampagne());
  eq(Object.assign({}, M, { causes: Object.fromEntries(Object.entries(M.causes).sort()) }), ATTENDU, nom + ' : mortaliteBrebisCampagne');
  eq(Object.values(M.causes).reduce((a, b) => a + b, 0), M.mortes, nom + ' : somme des causes = mortes');
  const D = await page.evaluate(() => bilanTechniqueData());
  eq(D.ecarts, [], nom + ' : Synthèse sans écart (effectif + entrées − sorties = effectif à date)');
  eq([D.troupeau.date, D.troupeau.effectif, D.troupeau.entreesApres, D.troupeau.baseSorties, D.troupeau.mortes, D.troupeau.sorties, D.troupeau.ventes, D.troupeau.aDate, D.troupeau.agnellesEntrees],
    ['2026-09-29', 14, 2, 16, 5, 6, 1, 10, 2], nom + ' : Troupeau (agnelles passées brebis : une fois, dans l\'effectif de départ)');
  eq([D.troupeau.mortes, D.troupeau.baseSorties], [M.mortes, M.base], nom + ' : Synthèse = mortaliteBrebisCampagne');
  // Synthèse à l'écran : mortes, sorties et ventes sur la MÊME base (16), renouvellement sur l'effectif de départ (14)
  await page.evaluate(() => { bilanCampagneTab = 'synthese'; render('bilan-campagne'); });
  const lignes = await page.evaluate(() => sectionsSynthese(bilanTechniqueData())[0].lignes.map(x => [x.l, x.n, x.p, x.base]));
  const L = Object.fromEntries(lignes.map(x => [x[0], x.slice(1)]));
  eq(L['dont mortes'], ['5', '31,3 %', ''], nom + ' : dont mortes = 5 / 16');
  eq(L['Brebis sorties (toutes causes)'], ['6', '37,5 %', 'effectif + entrées'], nom + ' : sorties = 6 / 16');
  eq(L['dont réformes / ventes'], ['1', '6,3 %', ''], nom + ' : ventes = 1 / 16');
  eq(L['Renouvellement'], ['2', '14,3 %', 'effectif'], nom + ' : renouvellement = 2 / 14 (effectif de départ)');
  const txt = await page.textContent('#bt-synthese');
  for (const m of ['dont mortes', '31,3 %', '37,5 %', 'Entrées en cours de campagne', 'du 29/09/2026']) check(txt.includes(m), nom + ' : Synthèse à l\'écran contient « ' + m + ' »');
  // PDF synthèse : même ligne
  const P = lirePdfMots(await page.evaluate(() => Array.from(buildSyntheseTechniquePdfBytes())));
  const textePdf = P.mots.join(' ');
  check(/dont mortes 5 31,3 %/.test(textePdf), nom + ' : PDF synthèse « dont mortes 5 31,3 % » : ' + textePdf.slice(0, 400));
  check(/Brebis sorties \(toutes causes\) 6 37,5 %/.test(textePdf), nom + ' : PDF synthèse, sorties sur la même base');
  const r = { M, synthese: L['dont mortes'][1], pdf: (textePdf.match(/dont mortes 5 ([\d,]+ %)/) || [])[1] };
  // Accueil PC : même nombre, même taux, même base, mêmes causes
  if (desktop) {
    await page.evaluate(() => render('home'));
    const A = await page.evaluate(() => accueilPcData().mortalite.brebis);
    eq([A.morts, A.effectif, A.entrees, A.base, A.date], [M.mortes, M.effectif, M.entrees, M.base, M.date], 'Accueil PC = mortaliteBrebisCampagne');
    eq(A.causes.reduce((t, c) => t + c[1], 0), M.mortes, 'Accueil PC : somme des causes = morts');
    const carte = await page.textContent('#bloc-mortalite');
    check(/5 morts · 31,3 %/.test(carte), 'Accueil PC : pastille « 5 morts · 31,3 % » : ' + carte);
    check(/Base : 14 brebis au début de la campagne \(29\/09\/2026\) \+ 2 entrées en cours de campagne = 16\./.test(carte), 'Accueil PC : ligne de base : ' + carte);
    check(!/pertes?\b/.test(carte.split('Causes')[0]), 'Accueil PC : « morts », plus « pertes »');
    r.accueil = (carte.match(/5 morts · ([\d,]+ %)/) || [])[1];
  }
  resultats.push(r);
  await ctx.close();
}
// zéro écart entre appareils et écrans
eq(resultats[0].M, resultats[1].M, 'mobile = PC (fonction)');
const taux = [resultats[0].synthese, resultats[0].pdf, resultats[1].synthese, resultats[1].pdf, resultats[1].accueil];
check(taux.every(t => t === '31,3 %'), 'même taux partout (Synthèse mobile et PC, PDF mobile et PC, Accueil PC) : ' + taux.join(' | '));
await browser.close();
console.log('OK mortalité brebis : 5 morts / (14 au début + 2 entrées) = 31,3 % partout (Accueil PC, Synthèse PC et mobile, PDF) ; sorties et ventes sur la même base ; causes = morts.');
console.log('test_mortalite_brebis : OK');
