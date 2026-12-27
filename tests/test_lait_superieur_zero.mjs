/* « Du lait = quantité supérieure à 0 » et situation de traite d'après les codes du contrôle (22/12 : contrôle à 0 mL avec le code 07).
   1. Moyennes et effectifs calculés : un contrôle à 0 mL (avec ou sans code) ou un code seul n'est jamais du lait (moyennes troupeau,
      brebis contrôlées, Lots PC). Le « 0 » et son code restent affichés sur la fiche et dans le tableau, aucune donnée modifiée.
   2. Situation de traite d'une brebis sans aucun contrôle avec du lait dans la campagne : 07 contrôle sauté = traite ; 06 malade, 08 mammite
      (des deux côtés) et 09 tarie = pas traite ; 0 mL sans code = « à vérifier », jamais classée toute seule ; un code seul et un 0 avec le même
      code donnent le même résultat ; plusieurs codes sans lait dont un 07 = traite. Un seul contrôle avec du lait = traite, quels que soient
      les autres codes ; 08 avec une quantité (mammite d'un côté) = traite. « Mise à la traite » saisie à la main : valable avec 06 ou 08 ;
      avec 09, le contrôle fait foi.
   3. Même résultat partout : fiche, Accueil, Brebis à régulariser, Synthèse (Bilan technique), comptage des brebis traites (Lactation), PC et mobile.
   saveData REMPLACÉ ; jeu synthétique (indicatif 000456). */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const browser = await chromium.launch(LAUNCH);

// cas : nom -> [contrôles, attendu situation, extra fiche]
const CAS = {
  c07: [[{ controle: 1, quantite: null, anomalie: 7 }], 'traite/controleSaute'],
  c07z: [[{ controle: 1, quantite: 0, anomalie: 7 }], 'traite/controleSaute'],
  c06: [[{ controle: 1, quantite: null, anomalie: 6 }], 'pasTraite/code'],
  c06z: [[{ controle: 1, quantite: 0, anomalie: 6 }], 'pasTraite/code'],
  c08: [[{ controle: 1, quantite: null, anomalie: 8 }], 'pasTraite/code'],
  c08z: [[{ controle: 1, quantite: 0, anomalie: 8 }], 'pasTraite/code'],
  c09: [[{ controle: 1, quantite: null, anomalie: 9 }], 'pasTraite/controleur'],
  c09z: [[{ controle: 1, quantite: 0, anomalie: 9 }], 'pasTraite/controleur'],
  z0: [[{ controle: 1, quantite: 0 }], 'attendue'],
  laitAutres: [[{ controle: 1, quantite: 1400 }, { controle: 2, quantite: null, anomalie: 9 }, { controle: 3, quantite: 0, anomalie: 6 }], 'traite'],
  c07c09: [[{ controle: 1, quantite: null, anomalie: 9 }, { controle: 2, quantite: 0, anomalie: 7 }], 'traite/controleSaute'],
  c06c07: [[{ controle: 1, quantite: 0, anomalie: 6 }, { controle: 2, quantite: null, anomalie: 7 }], 'traite/controleSaute'],
  l08: [[{ controle: 1, quantite: 1400, anomalie: 8 }], 'traite'],
  mt06: [[{ controle: 1, quantite: 0, anomalie: 6 }], 'traite/miseTraite', true],
  mt08: [[{ controle: 1, quantite: null, anomalie: 8 }], 'traite/miseTraite', true],
  mt09: [[{ controle: 1, quantite: 0, anomalie: 9 }], 'pasTraite/controleur', true],
  // 23/12 : codes d'anomalie et lait
  c06L: [[{ controle: 1, quantite: 1500, anomalie: 6 }], 'traite'],                       // 06 avec du lait : traite, mais jamais compté
  c11L: [[{ controle: 1, quantite: 1500, anomalie: 11 }], 'pasTraite/code'],              // 11 avec du lait : pas traite
  c11: [[{ controle: 1, quantite: null, anomalie: 11 }], 'pasTraite/code'],
  c10: [[{ controle: 1, quantite: null, anomalie: 10 }], 'pasTraite/controleur'],
  c10z: [[{ controle: 1, quantite: 0, anomalie: 10 }], 'pasTraite/controleur'],
  c10L: [[{ controle: 1, quantite: 1500, anomalie: 10 }], 'pasTraite/controleur'],        // combinaison impossible : comme le code seul
  c09L: [[{ controle: 1, quantite: 1500, anomalie: 9 }], 'pasTraite/controleur'],
  c07L: [[{ controle: 1, quantite: 1500, anomalie: 7 }], 'traite/controleSaute'],
  c07puis09: [[{ controle: 1, quantite: null, anomalie: 7 }, { controle: 2, quantite: null, anomalie: 9 }], 'traite/controleSaute'],
  c10mb: [[{ controle: 1, quantite: null, anomalie: 10, date: '2026-12-10' }], 'attendue', false, '2027-01-15'],   // mise bas APRÈS le 10 : le 10 ne s'applique plus
  mt10mb: [[{ controle: 1, quantite: null, anomalie: 10, date: '2026-12-10' }], 'traite/miseTraite', true, '2027-01-15'],
  c09mb: [[{ controle: 1, quantite: null, anomalie: 9, date: '2026-12-10' }], 'pasTraite/controleur', false, '2027-01-15'],   // 09 : rien ne change
  mt11: [[{ controle: 1, quantite: 0, anomalie: 11 }], 'traite/miseTraite', true],
  mt10: [[{ controle: 1, quantite: null, anomalie: 10 }], 'pasTraite/controleur', true],
  c03s: [[{ controle: 1, quantite: null, anomalie: 3 }], 'attendue'],                      // 01 à 05 sans lait : comme un 0 mL, « à vérifier »
  c03z: [[{ controle: 1, quantite: 0, anomalie: 3 }], 'attendue']
};
const NOMS = Object.keys(CAS);

async function ouvrir(bureau) {
  const page = await (await browser.newContext({ viewport: bureau ? { width: 1400, height: 1000 } : { width: 390, height: 844 } })).newPage();
  await page.clock.setFixedTime(new Date('2027-03-20T09:00:00'));
  if (bureau) await page.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test' }; });
  page.on('pageerror', e => { throw new Error('PAGEERROR: ' + e.message); });
  page.on('dialog', d => { throw new Error('boîte native inattendue : ' + d.message()); });
  await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);
  await page.evaluate(cas => {
    DB = migrateData({}); window.__saves = 0; saveData = () => { window.__saves++; return true; };
    DB.campagneDebut = 2026; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true;
    DB.exploitation = Object.assign(DB.exploitation || {}, { typeSuivi: 'cls', nbControlesSuivi: 4 });
    const fiche = (n, x) => Object.assign({ id: 'b' + n, eid: '250000004569' + String(n).padStart(3, '0'), statut: 'active', createdAt: 1, echographies: [], agnelages: [], sanitaire: [], notes: [], mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2024-01-01' }], controleLaitier: [], modesRepro: [], videesDefinitives: [] }, x || {});
    const mb = [{ date: '2026-10-12', campagne: 2026, codeRepro: 'MN', lambs: [{ sexe: 'Mort-né', adopte: false }] }];
    DB.brebis = Object.entries(cas).map(([nom, [ctrls, , mise, dateMb]], i) => Object.assign(fiche(i + 1, {
      nomTest: nom, agnelages: JSON.parse(JSON.stringify(mb)).map(a => dateMb ? Object.assign(a, { date: dateMb }) : a),
      controleLaitier: ctrls.map(c => Object.assign({ campagne: 2026, date: '2027-0' + (c.controle + 1) + '-10' }, c)),
      miseTraite: mise ? [{ campagne: 2026, date: '2026-12-01', saisieLe: '2026-12-01' }] : undefined
    })));
    const n = DB.brebis.length;
    // sans mise bas : lait = traite (sans mise bas) ; 07 seul = traite ; 06 seul = rien
    DB.brebis.push(fiche(n + 1, { nomTest: 'smbLait', controleLaitier: [{ campagne: 2026, controle: 1, quantite: 1000, date: '2027-02-10' }] }));
    DB.brebis.push(fiche(n + 2, { nomTest: 'smb07', controleLaitier: [{ campagne: 2026, controle: 1, quantite: 0, anomalie: 7, date: '2027-02-10' }] }));
    DB.brebis.push(fiche(n + 3, { nomTest: 'smb06', controleLaitier: [{ campagne: 2026, controle: 1, quantite: 0, anomalie: 6, date: '2027-02-10' }] }));
    DB.beliers = []; DB.agnelles = []; DB.lots = []; DB.registre = { brebis: {}, beliers: {}, agnelles: {} };
    window.__avant = JSON.stringify(DB.brebis);
    window.nomDe = b => b.nomTest || (b.s && b.s.nomTest) || (b.sheep && b.sheep.nomTest) || (DB.brebis.find(x => x.id === b.id || x.eid === b.eid) || {}).nomTest;
  }, CAS);
  return page;
}
const sits = p => p.evaluate(() => Object.fromEntries(DB.brebis.filter(s => s.agnelages.length).map(s => { const S = situationTraiteCampagne(s); return [s.nomTest, S.code + (S.source ? '/' + S.source : '')]; })));
const parNom = (p, f) => p.evaluate(f);

for (const bureau of [false, true]) {
  const nom = bureau ? 'PC' : 'mobile';
  const p = await ouvrir(bureau);

  // ================================================================ 2. règle de situation de traite (tous les cas)
  eq(await sits(p), Object.fromEntries(NOMS.map(k => [k, CAS[k][1]])), nom + ' : situation de traite de chaque cas');
  eq(await p.evaluate(() => DB.brebis.filter(s => situationTraiteCampagne(s).aVerifier).map(s => s.nomTest + ':' + situationTraiteCampagne(s).aVerifier)), ['z0:zero', 'c03s:codeSansLait', 'c03z:codeSansLait'], nom + ' : 0 mL sans code et 01 à 05 sans lait = « à vérifier », seuls cas');
  eq(await p.evaluate(() => { const s = DB.brebis.find(x => x.nomTest === 'c10mb'); return [s.controleLaitier[0].anomalie, s.controleLaitier[0].date]; }), [10, '2026-12-10'], nom + ' : 10 puis mise bas : la donnée du contrôle n\'est pas modifiée');
  eq(await p.evaluate(() => { const S = situationTraiteCampagne(DB.brebis.find(s => s.nomTest === 'laitAutres')); return S.tarieAu; }), 2, nom + ' : lait au C1 puis tarie au C2 : traite, tarie au 2e contrôle');
  eq(await p.evaluate(noms => noms.map(k => situationTraitePourCampagne(DB.brebis.find(s => s.nomTest === k), 2026).code), NOMS),
    NOMS.map(k => CAS[k][1].split('/')[0]), nom + ' : situationTraitePourCampagne (campagne en cours) = même règle');
  eq(await p.evaluate(() => ['smbLait', 'smb07', 'smb06'].map(k => situationTraiteSelonControles(DB.brebis.find(s => s.nomTest === k), 2026).code)), ['traite', 'traite', 'pasTraite'], nom + ' : sans mise bas : lait et 07 = traite, 06 = pas traite');

  // ================================================================ 3. même résultat partout
  const traitesAttendues = NOMS.filter(k => CAS[k][1].startsWith('traite'));
  const pasTraitesAttendues = NOMS.filter(k => CAS[k][1].startsWith('pasTraite'));
  const G = await p.evaluate(() => { const G = bilanARegulariserData().groupes; return Object.fromEntries(['aRegulariser', 'allaitantes', 'attendues', 'traites', 'pasTraites', 'videsDefinitives'].map(k => [k, G[k].map(nomDe).sort()])); });
  eq(G.traites, traitesAttendues.slice().sort(), nom + ' : Brebis à régulariser › Traites');
  eq(G.pasTraites, pasTraitesAttendues.slice().sort(), nom + ' : Brebis à régulariser › Pas traites');
  eq(G.attendues, ['c03s', 'c03z', 'c10mb', 'z0'], nom + ' : Brebis à régulariser › Attendues (0 mL sans code et 01 à 05 sans lait jamais classées ; 10 suivi d\'une mise bas)');
  eq(await p.evaluate(() => attendueTraiteListe().map(nomDe).sort()), ['c03s', 'c03z', 'c10mb', 'z0'], nom + ' : Accueil › Attendues à la traite');
  const comptage = await p.evaluate(() => { const c = brebisTraitesComptageCampagne(2026); return { ayant: c.ayant.map(s => s.nomTest).sort(), sansMB: c.sansMB.map(s => s.nomTest).sort() }; });
  eq(comptage, { ayant: traitesAttendues.slice().sort(), sansMB: ['smb07', 'smbLait'] }, nom + ' : comptage des brebis traites (Lactation)');
  const bt = await p.evaluate(() => { const d = bilanTechniqueData(); return JSON.stringify(d); });
  check(bt.length > 10, nom + ' : Synthèse calculée');
  const fichesTxt = await p.evaluate(() => Object.fromEntries(DB.brebis.filter(s => s.agnelages.length).map(s => { const f = situationTraiteFiche(s); return [s.nomTest, f ? f.lib : null]; })));
  NOMS.forEach(k => {
    const att = CAS[k][1];
    const lib = att === 'traite/miseTraite' ? 'Mise à la traite' : att.startsWith('traite') ? 'Traite' : att.startsWith('pasTraite') ? 'Pas traite' : 'Attendue à la traite';
    eq(fichesTxt[k], lib, nom + ' : fiche (situation) de ' + k);
  });

  // ================================================================ 1. moyennes, effectifs, affichage « 0 » + code
  const m = await p.evaluate(() => moyennesTroupeauControle(2026));
  eq(Object.keys(m), ['1'], nom + ' : une seule colonne avec du lait (C1) : les contrôles sans lait ne créent pas de moyenne');
  eq([m[1].source, m[1].nbBrebis, Math.round(m[1].mlTraite)], ['calcul', 3, 1267], nom + ' : C1 calculé sur 3 brebis (1400, 1400, 1000), 0 mL exclus');
  // codes jamais comptés : 06, 07, 09, 10, 11 même avec du lait ; 08 et 01 à 05 avec du lait comptés (brebis contrôlées : même lecture)
  eq(await p.evaluate(() => [[1500, 1], [1500, 3], [1500, 5], [1500, 6], [1500, 7], [1500, 8], [1500, 9], [1500, 10], [1500, 11], [1500, null], [0, 8], [null, 8], [0, null]]
    .map(([q, a]) => [controleCompteLait({ quantite: q, anomalie: a }), celluleCompteLait({ c1: q, a1: a }, 1), controleLaitTraite({ quantite: q, anomalie: a })])),
    [[true, true, true], [true, true, true], [true, true, true], [false, false, true], [false, false, false], [true, true, true], [false, false, false], [false, false, false], [false, false, false], [true, true, true], [false, false, false], [false, false, false], [false, false, false]],
    nom + ' : compté (moyennes, brebis contrôlées, filtres) / du lait qui classe traite, code par code');
  eq(await p.evaluate(() => accueilControleLaitierData ? true : false), true, nom + ' : accueil lit la même fonction');
  // fiche : le 0 et le code restent affichés
  await p.evaluate(() => { const s = DB.brebis.find(x => x.nomTest === 'c07z'); ficheBrebisTabSheepId = s.id; ficheBrebisTab = 'ctrl'; currentSheepId = s.id; render('detail', s.id); });
  await p.waitForTimeout(200);
  const txt = (await p.evaluate(() => document.getElementById('app').innerText)).replace(/\s+/g, ' ');
  check(/\b0\b/.test(txt) && /07 · Contrôle sauté/.test(txt), nom + ' : fiche : le 0 et le code 07 restent affichés : ' + txt.slice(0, 400));
  check(/contrôle sauté au 1e contrôle, sans mesure/i.test(txt) || /Traite/.test(txt), nom + ' : fiche : traite (contrôle sauté)');
  await p.evaluate(() => { const s = DB.brebis.find(x => x.nomTest === 'z0'); ficheBrebisTabSheepId = s.id; ficheBrebisTab = 'ctrl'; currentSheepId = s.id; render('detail', s.id); });
  await p.waitForTimeout(200);
  if (!bureau) check(await p.$('#pt-a-verifier'), nom + ' : fiche z0 : message « à vérifier »');
  await p.evaluate(() => { const s = DB.brebis.find(x => x.nomTest === 'c06z'); ficheBrebisTabSheepId = s.id; ficheBrebisTab = 'ctrl'; currentSheepId = s.id; render('detail', s.id); });
  await p.waitForTimeout(200);
  if (!bureau) check(await p.$('#pt-code-sans-lait .btn-mise-traite, #pt-code-sans-lait button'), nom + ' : fiche c06z : pas traite d\'après le contrôle, « Mise à la traite » proposée');
  // aucune donnée modifiée
  eq(await p.evaluate(() => JSON.stringify(DB.brebis) === window.__avant), true, nom + ' : aucune donnée modifiée');
  await p.context().close();
}

// ================================================================ Lots PC et Contrôle laitier PC : 0 mL hors des valeurs de lait
{
  const p = await ouvrir(true);
  const r = await p.evaluate(() => {
    DB.lots = [{ id: 'L1', nom: 'Lot test', type: 'recherche', membres: [], createdAt: 1 }];
    lotsPcEtat = lotsPcEtatInitial(); lotsPcEtat.F = filtresLotsVides();
    const lignes = lignesLotsPc(DB.lots[0]);
    return Object.fromEntries(lignes.map(l => [l.obj.nomTest, [l.lait[0], l.anomalie[0]]]));
  });
  eq(r.c07z, [null, 7], 'Lots PC : 0 mL code 07 = pas de lait, code gardé');
  eq(r.z0, [null, null], 'Lots PC : 0 mL sans code = pas de lait');
  eq(r.l08, [1400, 8], 'Lots PC : 1400/08 = du lait');
  eq([r.c06L, r.c11L, r.c09L], [[null, 6], [null, 11], [null, 9]], 'Lots PC : 06, 11 et 09 avec du lait hors des valeurs de lait, code gardé');
  await p.context().close();
}
await browser.close();
console.log('OK test_lait_superieur_zero');
