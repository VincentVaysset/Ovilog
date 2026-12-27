/* Sevrage des agnelles et brebis attendues à la traite (chantier du 20/12). Jeu synthétique (indicatif 000456), saveData gardé (stockage réel).
   1. Règles : D1 (agneau unique donné en adoption : la mère biologique devient attendue), D2 (UNE date de fin d'allaitement, la plus tardive :
      vendu, mort-né, agnelle sevrée, ancienne gardée, gardée puis sortie, adoption), D3/D9/D10 (gardée puis sortie : rien d'écrit sur l'agneau,
      devenir « Gardée (renouvellement) · … » lu au registre, comptée « gardée » partout, mêmes chiffres quel que soit le chemin de sortie : vente depuis le tri,
      vente ou mort par la fiche, mouvement collectif ; Déclaration annuelle et Registre PAC identiques avant / après le changement de comptage),
      D4 (pas de mise à la traite sans mise bas), D5 (« Annuler » remet « Pas traite » et son motif), D7 (mise à la traite en masse : chaque brebis à
      sa date), aSevrer posé au « Garder » seul bloque la mère ; adoption d'une gardée : la mère adoptive attend, la biologique est libre ; gardée pas
      sevrée puis morte ou vendue (fiche, collectif, tri) : la mère devient attendue.
   2. Bip sevrage (mobile) / Sevrage (PC) : chaque ligne du tableau, compteur, « Toutes sevrées », « Annuler le dernier » (état exact d'avant).
   3. Brebis attendues à la traite : chaque ligne du tableau, « quand même », « à voir », « Annuler » (Pas traite remise), double bip, lot masqué.
   4. Écritures vérifiées (D6, D8, D13) : stockage refusé = « … NON enregistrée » + Réessayer, une seule écriture.
   5. Changement de campagne avec des agnelles non sevrées : rien ne déborde ; sauvegarde puis restauration : les deux champs gardés.
   6. Charge : 430 brebis, 92 bips de sevrage puis 92 bips en salle de traite, synchros au hasard : 0 perte, 0 doublon.
   Échoue avec le code d'avant (D1, D2, D4, D5, D7 et les écrans). */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const browser = await chromium.launch(LAUNCH);

async function ouvrir(bureau) {
  const page = await (await browser.newContext({ viewport: bureau ? { width: 1400, height: 1000 } : { width: 390, height: 844 }, acceptDownloads: true })).newPage();
  await page.clock.setFixedTime(new Date('2027-03-20T09:00:00'));
  if (bureau) await page.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test' }; });
  page.on('pageerror', e => { throw new Error('PAGEERROR: ' + e.message); });
  page.on('dialog', d => d.accept());   // seule boîte native du jeu : la vente depuis le tri (confirm d'origine, inchangé)
  await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);
  await page.evaluate(() => {
    window.jeu = () => {
      try { localStorage.removeItem('ovilog_serie_sevrage'); localStorage.removeItem('ovilog_serie_traite'); } catch (e) { /* ignoré */ }
      DB = migrateData({}); DB.campagneDebut = 2026; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true;
      DB.exploitation = Object.assign(DB.exploitation || {}, { indicatifMarquage: '000456', typeSuivi: 'cls' });
      const eidB = n => '250000004569' + String(n).padStart(3, '0'), eidA = n => '250000004561' + String(n).padStart(3, '0');
      const fiche = (n, x) => Object.assign({ id: 'b' + n, eid: eidB(n), statut: 'active', createdAt: 1, echographies: [], agnelages: [], sanitaire: [], notes: [], mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2024-01-01' }], controleLaitier: [], modesRepro: [], videesDefinitives: [] }, x || {});
      const mb = (lambs, d) => [{ id: 'mb' + Math.random().toString(36).slice(2, 8), date: d || '2026-10-12', campagne: 2026, codeRepro: 'MN', lambs }];
      const ag = (n, sexe, x) => Object.assign({ id: 'l' + n, sexe, adopte: false, eid: eidA(n), sanitaire: [], mouvements: [{ type: 'Entrée', cause: 'Naissance', date: '2026-10-12' }] }, x || {});
      const vendu = (n, d) => ag(n, 'Mâle', { statutFinal: 'vendu', mouvements: [{ type: 'Entrée', cause: 'Naissance', date: '2026-10-12' }, { type: 'Vente', date: d || '2026-12-15' }] });
      DB.brebis = [
        fiche(1, { agnelages: mb([ag(11, 'Femelle'), vendu(12)]) }),                                        // double : agnelle (à trier) + vendu
        fiche(2, { agnelages: mb([ag(21, 'Mâle')]) }),                                                      // allaitante (agneau sous elle)
        fiche(3, { agnelages: mb([ag(31, 'Mâle', { adopte: true, adoptiveEid: eidB(2) })]) }),              // D1 : agneau unique donné en adoption
        fiche(4, { agnelages: mb([ag(41, 'Femelle', { triStatut: 'écartée' })]) }),                         // agnelle écartée
        fiche(5, { agnelages: mb([{ sexe: 'Mort-né', adopte: false }], '2026-10-20') }),                     // mort-né seul
        fiche(6, { agnelages: mb([ag(61, 'Femelle')]) }),                                                   // agnelle à trier
        fiche(7),                                                                                           // sans mise bas
        fiche(8, { agnelages: mb([ag(81, 'Mâle')]), nonTraite: [{ campagne: 2026, date: '2027-01-02', motif: 'Mammite' }] }),   // pas traite (éleveur)
        fiche(9, { agnelages: mb([ag(91, 'Mâle')]), controleLaitier: [{ controle: 1, quantite: null, anomalie: 9, campagne: 2026, date: '2027-02-01' }] }),   // Tarie (contrôleur)
        fiche(10, { statut: 'vendue', agnelages: mb([vendu(101)]), mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2024-01-01' }, { type: 'Vente', date: '2027-02-10', acheteur: 'Acheteur C' }] }),
        fiche(11, { agnelages: mb([ag(111, 'Femelle'), ag(112, 'Femelle'), ag(113, 'Femelle'), ag(114, 'Femelle')]) }),   // quatre agnelles : chemins de sortie
        fiche(12, { agnelages: mb([ag(121, 'Femelle', { adopte: true, adoptiveEid: eidB(13) })]) }),        // agnelle adoptée par la 13
        fiche(13, { agnelages: mb([vendu(131, '2026-11-02')]) })
      ];
      DB.beliers = []; DB.agnelles = []; DB.lots = [{ id: 'auto-attendues-traite', nom: 'Attendues à la traite', membres: [eidB(5)], dateCreation: '2027-01-01', auto: true }];
      DB.registre = { brebis: {}, beliers: {}, agnelles: {} }; DB.mouvementsCollectifs = []; DB.acheteurs = ['Acheteur C'];
      saveData(DB);
    };
    window.cand = eid => getCandidatesATrier().concat(getEcartees()).find(c => c.lamb.eid.endsWith(eid));
    window.sit = () => Object.fromEntries(DB.brebis.map(s => [s.id, situationTraiteCampagne(s).code]));
    window.refusStockage = () => { const vrai = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === DB_KEY) throw new Error('QuotaExceededError'); return vrai.call(this, k, v); }; return () => { Storage.prototype.setItem = vrai; }; };
  });
  return page;
}
const tape = async (p, sel, v) => { await p.fill(sel, v); await p.press(sel, 'Enter'); await p.waitForTimeout(60); };

// ======================================================================== 1. règles
{
  const p = await ouvrir(false);
  const r = await p.evaluate(() => {
    jeu();
    const out = {};
    out.depart = sit();
    out.d1 = [isAttendueTraite(DB.brebis[2], DB.brebis), dateFinAllaitement(DB.brebis[2]).date];
    // D2 : double (vendu le 15/12 + agnelle) : gardée, pas sevrée = mère retenue ; puis sevrée le 20/03 = date la plus tardive
    garderAgnelleTri(cand('011'));
    const f11 = ficheAgnelleParEid('250000004561011');
    out.garde = [f11.aSevrer, f11.dateSevrage === undefined, situationTraiteCampagne(DB.brebis[0]).code];
    f11.aSevrer = false; f11.dateSevrage = '2027-03-18';
    out.sevree = [situationTraiteCampagne(DB.brebis[0]).code, dateFinAllaitement(DB.brebis[0]).date, dateFinAllaitement(DB.brebis[0]).motif];
    delete f11.dateSevrage; delete f11.aSevrer;   // ancienne gardée sans date : date du « Garder »
    out.ancienne = [situationTraiteCampagne(DB.brebis[0]).code, dateFinAllaitement(DB.brebis[0]).date];
    out.mortNe = dateFinAllaitement(DB.brebis[4]).date;
    // adoption d'une gardée : la mère adoptive (13) attend, la biologique (12) est libre
    garderAgnelleTri(cand('121'));
    out.adoption = [situationTraiteCampagne(DB.brebis[11]).code, situationTraiteCampagne(DB.brebis[12]).code];
    // D4 : jamais de mise à la traite sans mise bas
    out.d4 = [marquerMiseTraite(DB.brebis[6]), (DB.brebis[6].miseTraite || []).length];
    // D5 : mise à la traite d'une « Pas traite », puis retrait : la marque et son motif reviennent
    const b8 = DB.brebis[7];
    marquerMiseTraite(b8); const pendant = [situationTraiteCampagne(b8).code, (b8.nonTraite || []).length];
    retirerMiseTraite(b8);
    out.d5 = [pendant, situationTraiteCampagne(b8).code, marqueNonTraite(b8).motif];
    return out;
  });
  eq(r.depart, { b1: 'allaitante', b2: 'allaitante', b3: 'attendue', b4: 'allaitante', b5: 'attendue', b6: 'allaitante', b7: 'aRegulariser', b8: 'pasTraite', b9: 'pasTraite', b10: 'attendue', b11: 'allaitante', b12: 'attendue', b13: 'allaitante' }, 'situations de départ (b12 : son agnelle unique est adoptée par b13 = D1)');
  eq(r.d1, [true, '2026-10-12'], 'D1 : agneau unique donné en adoption : la mère biologique est attendue, date de la mise bas');
  eq(r.garde, [true, true, 'allaitante'], 'gardée au tri : aSevrer posé, pas de date ; sa mère reste allaitante tant qu\'elle n\'est pas sevrée');
  eq(r.sevree, ['attendue', '2027-03-18', 'Agnelle sevrée'], 'D2 : vendu le 15/12 + sevrée le 18/03 : la date la plus tardive');
  eq(r.ancienne, ['attendue', '2027-03-20'], 'ancienne gardée sans date de sevrage : ne retient pas la mère, date du « Garder »');
  eq(r.mortNe, '2026-10-20', 'mort-né : date de la mise bas');
  eq(r.adoption, ['attendue', 'allaitante'], 'adoption d\'une gardée pas sevrée : la biologique est libre, l\'adoptive attend');
  eq(r.d4, [false, 0], 'D4 : rien d\'écrit sans mise bas');
  eq(r.d5, [['traite', 0], 'pasTraite', 'Mammite'], 'D5 : « Pas traite » et son motif remis au retrait de la mise à la traite');

  // D3 / D9 / D10 : quatre agnelles gardées pas sevrées, sorties par quatre chemins ; mêmes chiffres, déclaration et registre inchangés
  const r2 = await p.evaluate(async () => {
    jeu();
    // b14 : quatre autres agnelles pour les autres sorties (vente en mouvement collectif, vente reproduction, perte, autoconsommation)
    DB.brebis.push(Object.assign(JSON.parse(JSON.stringify(DB.brebis[10])), { id: 'b14', eid: '250000004569014', agnelages: [{ id: 'mb14', date: '2026-10-12', campagne: 2026, codeRepro: 'MN',
      lambs: ['141', '142', '143', '144'].map(n => ({ id: 'l' + n, sexe: 'Femelle', adopte: false, eid: '250000004561' + n, sanitaire: [], mouvements: [{ type: 'Entrée', cause: 'Naissance', date: '2026-10-12' }] })) }] }));
    ['111', '112', '113', '114', '141', '142', '143', '144'].forEach(n => { const f = garderAgnelleTri(cand(n)); f.dateEntree = '2027-02-01'; f.mouvements.find(m => m.type === 'Entrée').date = '2027-02-01'; });   // gardées le 01/02
    const b11 = DB.brebis[10], b14 = DB.brebis.find(b => b.id === 'b14');
    const photo = () => ({ acc: agneauxCampagneRestants(), bil: (({ gardes, vendus, morts }) => ({ gardes, vendus, morts }))(bilanReproductionCampagne(2026).parCategorie ? {} : {}), g: JSON.parse(JSON.stringify(bilanReproductionCampagne(2026).groupes.total)),
      mort: (m => [m.agneauxMortNes, m.agneauxMortsApresNaissance])(mortaliteSanitaireData()),
      decl: JSON.stringify([agneauxVendusAnneeCivile(2026), agneauxVendusAnneeCivile(2027), declarationAnnuelleChiffres(2028)]),
      reg: JSON.stringify([registreAgnelageRows(), lambMouvementsRows()]) });
    const avant = photo();
    const sitAvant = [situationTraiteCampagne(b11).code, situationTraiteCampagne(b14).code];
    // chemin 1 : vente depuis le tri (fenêtre « Vendre l'agnelle », inchangée)
    showVendreAgnelleModal(ficheAgnelleParEid('250000004561111'), () => {});
    document.querySelector('#vendre-acheteur-list .chip').click();
    document.getElementById('vendre-date').value = '2027-03-01';
    document.getElementById('vendre-confirm').click();
    // chemin 2 : vente par la fiche (mouvement individuel = applySortie) ; chemin 3 : mort par la fiche ; chemin 4 : mort en mouvement collectif
    CATEGORIE_ANIMAL_CONFIG.agnelles.applySortie(ficheAgnelleParEid('250000004561112'), 'Vente', null, 'Acheteur C', '2027-03-01', null);
    CATEGORIE_ANIMAL_CONFIG.agnelles.applySortie(ficheAgnelleParEid('250000004561113'), 'Mort', 'Accident', null, '2027-03-02', null);
    const a114 = animauxMouvementPc('agnelles').find(a => a.eid === '250000004561114');
    appliquerMouvementCollectifPc({ categorie: 'agnelles', type: 'Mort', cause: 'Accident', date: '2027-03-02', animaux: [a114] }, null);
    // chemins 5 à 8 : vente en mouvement collectif, vente reproduction (fiche), perte, autoconsommation
    const a141 = animauxMouvementPc('agnelles').find(a => a.eid === '250000004561141');
    appliquerMouvementCollectifPc({ categorie: 'agnelles', type: TYPE_MVT.VENTE, acheteur: 'Acheteur C', date: '2027-03-03', animaux: [a141] }, null);
    CATEGORIE_ANIMAL_CONFIG.agnelles.applySortie(ficheAgnelleParEid('250000004561142'), TYPE_MVT.VENTE_REPRO, null, 'Acheteur C', '2027-03-04', null);
    CATEGORIE_ANIMAL_CONFIG.agnelles.applySortie(ficheAgnelleParEid('250000004561143'), TYPE_MVT.PERTE, null, null, '2027-03-05', null);
    CATEGORIE_ANIMAL_CONFIG.agnelles.applySortie(ficheAgnelleParEid('250000004561144'), TYPE_MVT.AUTOCONSO, null, null, '2027-03-06', null);
    saveData(DB);
    const apres = photo();
    const lambs = b11.agnelages[0].lambs;
    // ancien comptage (statutFinal lu tel quel) : la Déclaration et le Registre PAC ne bougent pas
    // « Vendre » écrivait « vendu » sur l'agneau avant le 27/12 : données d'avant simulées, puis remises
    const ecrit = lambs[0].statutFinal || null; lambs[0].statutFinal = 'vendu'; const donneesAvant = photo();
    const vrai = statutSortieCompte; statutSortieCompte = l => (l ? l.statutFinal || null : null);
    const ancien = photo(); statutSortieCompte = vrai; delete lambs[0].statutFinal;
    const lambs14 = b14.agnelages[0].lambs;
    return { ecrit, donneesAvant, avant, apres, ancien, sitAvant, sitApres: [situationTraiteCampagne(b11).code, situationTraiteCampagne(b14).code], fa: [dateFinAllaitement(b11).date, dateFinAllaitement(b14).date],
      devenir: lambs.concat(lambs14).map(l => devenirAgneauFiche(l, b11)), statutFinal: lambs.concat(lambs14).map(l => l.statutFinal || null), mvtAgneau: lambs.concat(lambs14).map(l => l.mouvements.length), fiches: DB.agnelles.length,
      registre: ['111', '112', '113', '114', '141', '142', '143', '144'].map(n => (DB.registre.agnelles['250000004561' + n] || { mouvements: [] }).mouvements.filter(m => m.type !== 'Naissance' && m.type !== 'Entrée').length), libPerte: libelleTypeMouvement({ type: TYPE_MVT.PERTE }), libAuto: libelleTypeMouvement({ type: TYPE_MVT.AUTOCONSO }) };
  });
  eq([r2.sitAvant, r2.sitApres, r2.fa], [['allaitante', 'allaitante'], ['attendue', 'attendue'], ['2027-03-02', '2027-03-06']], 'gardées pas sevrées puis sorties (huit chemins) : les deux mères sont libérées, date de la dernière sortie');
  eq(r2.devenir, ['Gardée (renouvellement) · Vendu le 01/03/2027', 'Gardée (renouvellement) · Vendu le 01/03/2027', 'Gardée (renouvellement) · Mort le 02/03/2027', 'Gardée (renouvellement) · Mort le 02/03/2027',
    'Gardée (renouvellement) · Vendu le 03/03/2027', 'Gardée (renouvellement) · Vendu (reproduction) le 04/03/2027', 'Gardée (renouvellement) · Perdu le 05/03/2027', 'Gardée (renouvellement) · Autoconsommé le 06/03/2027'], 'devenir : même libellé quel que soit le chemin, lu au registre (D3, D9)');
 eq(r2.mvtAgneau, [1, 1, 1, 1, 1, 1, 1, 1], 'rien d\'écrit sur l\'agneau (aucun mouvement ajouté)');
 eq(r2.registre, [1, 1, 1, 1, 1, 1, 1, 1], 'une sortie par agnelle au registre des agnelles (aucune comptée deux fois)');
  eq([r2.avant.acc.gardees, r2.apres.acc.gardees, r2.apres.acc.vendus - r2.avant.acc.vendus, r2.apres.acc.morts - r2.avant.acc.morts], [8, 8, 0, 0], 'Accueil : les huit comptées « gardées » avant et après, jamais vendues ni mortes (D10)');
  eq([r2.avant.g.mortsApres, r2.apres.g.mortsApres, r2.avant.mort, r2.apres.mort], [0, 0, [1, 0], [1, 0]], 'Bilan et mortalité des agneaux : aucune agnelle comptée en perte d\'agneau');
  eq([r2.ecrit, r2.donneesAvant.acc.vendus - r2.avant.acc.vendus, r2.donneesAvant.acc.gardees], [null, 0, 8], '« Vendre » n\'écrit plus rien sur l\'agneau ; données d\'avant : toujours comptée « gardée »');
  eq([r2.ancien.acc.vendus - r2.avant.acc.vendus, r2.ancien.g.mortsApres], [1, 0], 'ancien comptage : seule la vente depuis le tri (statutFinal) passait en « vendus » (chemins incohérents, corrigé)');
  eq([r2.apres.decl, r2.apres.reg], [r2.ancien.decl, r2.ancien.reg], 'Déclaration annuelle et Registre PAC : identiques avant / après le changement de comptage');
  eq(JSON.parse(r2.apres.decl).slice(0, 2), JSON.parse(r2.avant.decl).slice(0, 2), 'Déclaration annuelle : agneaux vendus inchangés par les sorties d\'agnelles (mouvements des agneaux seulement)');
  console.log('OK 1. règles (D1, D2, D3, D4, D5, D9, D10, adoption, chemins de sortie, déclaration et registre).');

  // D7 : mise à la traite en masse (élevage non suivi) : chaque attendue à SA date, les allaitantes au jour
  const r3 = await p.evaluate(() => {
    jeu(); DB.exploitation.typeSuivi = 'non_suivi'; saveData(DB);
    bilanCampagneTab = 'incoherences'; render('bilan-campagne');
    document.getElementById('btn-mise-traite-toutes').click();
    document.querySelector('#question-charte .btn-primary').click();
    return Object.fromEntries(DB.brebis.filter(b => (b.miseTraite || []).length).map(b => [b.id, b.miseTraite[0].date]));
  });
  eq(r3, { b1: '2027-03-20', b2: '2027-03-20', b3: '2026-10-12', b4: '2027-03-20', b5: '2026-10-20', b6: '2027-03-20', b11: '2027-03-20', b12: '2026-10-12', b13: '2027-03-20' }, 'D7 : attendues à la date de sortie de leur dernier agneau, allaitantes au jour');
  console.log('OK 1bis. D7 (mise à la traite en masse).');
  await p.context().close();
}

// ======================================================================== 2 et 3. écrans, mobile et PC
for (const bureau of [false, true]) {
  const nom = bureau ? 'PC' : 'mobile';
  const p = await ouvrir(bureau);
  await p.evaluate(() => { jeu(); render('agnelles'); });
  if (!bureau) { await p.evaluate(() => { triMobileOnglet = 'gardees'; render('agnelles'); }); await p.click('#btn-sevrage'); }
  else { await p.evaluate(() => { const b = [...document.querySelectorAll('.tri-onglet')].find(x => x.dataset.onglet === 'gardees'); b.click(); }); await p.click('#ta-sevrage'); }
  eq(await p.evaluate(() => [currentView, pageTitle.textContent]), ['sevrage-agnelles', bureau ? 'Sevrage' : 'Bip sevrage'], nom + ' : écran ouvert depuis Tri des agnelles › Gardées');
  if (bureau) check(await p.evaluate(() => !/bip|scanner/i.test(document.getElementById('app').innerText)), 'PC : ni « bip » ni « scanner »');
  // préparation : une gardée à sevrer (061), une ancienne gardée sans date (011), une agnelle vendue (gardée puis vendue : 111), une achetée
  await p.evaluate(() => {
    garderAgnelleTri(cand('061'));
    garderAgnelleTri(cand('011')); const f = ficheAgnelleParEid('250000004561011'); delete f.aSevrer;
    garderAgnelleTri(cand('111')); CATEGORIE_ANIMAL_CONFIG.agnelles.applySortie(ficheAgnelleParEid('250000004561111'), 'Vente', null, 'Acheteur C', '2027-03-05', null);
    DB.agnelles.push({ id: 'ach1', eid: '250000099991001', origine: 'achetée', dateEntree: '2027-01-10', mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2027-01-10' }], sanitaire: [], notes: [] });
    // née après la date : agnelle d'une mise bas récente
    DB.brebis[12].agnelages[0].lambs.push({ id: 'l132', sexe: 'Femelle', eid: '250000004561132', adopte: false, sanitaire: [], mouvements: [] });
    saveData(DB); render('sevrage-agnelles');
  });
  eq(await p.evaluate(() => document.getElementById('sv-compteur').innerText.replace(/\s+/g, ' ')), '0 sevrées sur 2 2 restantes', nom + ' : compteur = gardées nées ici et présentes (ni achetée, ni vendue)');
  check(await p.evaluate(() => /3 gardées \(renouvellement\), dont 1 sortie depuis \(1 vendu\) : plus comptées/.test(document.getElementById('sv-sorties').innerText)), nom + ' : ligne des sorties');
  // date : jamais dans le futur ; on choisit le 19/03
  await p.evaluate(() => { const d = document.getElementById('sv-date'); d.value = '2027-03-25'; d.dispatchEvent(new Event('change')); });
  check(await p.evaluate(() => /futur/.test(document.getElementById('sv-err').textContent) && document.getElementById('sv-date').value === '2027-03-20'), nom + ' : date future refusée');
  await p.evaluate(() => { const d = document.getElementById('sv-date'); d.value = '2027-03-19'; d.dispatchEvent(new Event('change')); });
  DB0: {
    const lignes = [
      ['61061', / 61061 Sevrée$/, 'ok'], ['61061', /Déjà sevrée le 19\/03\/2027/, 'neutre'], ['61011', /date de sevrage ajoutée/, 'ok'],
      ['61041', /Était écartée : gardée et sevrée/, 'alerte'], ['61111', /Vendu le 05\/03\/2027 : pas sevrée/, 'bloc'], ['91001', /Acheté : pas de mère ici/, 'neutre'],
      ['61021', /C'est un mâle/, 'neutre'], ['12345', /Aucune agnelle de ce n°/, 'neutre']];
    for (const [v, re, ton] of lignes) {
      await tape(p, '#scan-sevrage', v);
      const d = await p.evaluate(() => { const e = document.getElementById('sv-dernier'); return [e.className, e.innerText.replace(/\s+/g, ' ')]; });
      check(re.test(d[1]) && d[0].includes(ton), nom + ' : bip ' + v + ' : ' + d.join(' | '));
    }
    // née après la date choisie : avertissement, rien d'écrit
    await p.evaluate(() => { DB.brebis[12].agnelages[0].date = '2027-03-19'; DB.brebis[12].agnelages[0].lambs.find(l => l.id === 'l132').mouvements = []; const d = document.getElementById('sv-date'); d.value = '2027-03-18'; d.dispatchEvent(new Event('change')); });
    await p.evaluate(() => { const l = DB.brebis[12].agnelages[0].lambs.find(x => x.id === 'l132'); l.triStatut = undefined; });
    await tape(p, '#scan-sevrage', '61132');
    check(await p.evaluate(() => /après la date de sevrage choisie/.test(document.getElementById('sv-dernier').innerText) && !ficheAgnelleParEid('250000004561132')), nom + ' : née après la date : avertissement, rien d\'écrit');
    // à trier : gardée ET sevrée ; puis « Annuler le dernier » = remise à trier exacte
    await tape(p, '#scan-sevrage', '61113');
    eq(await p.evaluate(() => { const f = ficheAgnelleParEid('250000004561113'); return [!!f, f && f.aSevrer, f && f.dateSevrage]; }), [true, false, '2027-03-18'], nom + ' : à trier : gardée et sevrée à la date choisie');
    await p.click('#sv-annuler');
    eq(await p.evaluate(() => [!!ficheAgnelleParEid('250000004561113'), findLambByEid('250000004561113').triStatut === undefined]), [false, true], nom + ' : Annuler le dernier : de nouveau à trier, aucune fiche');
  }
  eq(await p.evaluate(() => DB.agnelles.filter(a => a.origine === 'née').map(a => [a.eid.slice(-3), a.aSevrer, a.dateSevrage || null])),
    [['061', false, '2027-03-19'], ['011', false, '2027-03-19'], ['041', false, '2027-03-19']], nom + ' : fiches d\'agnelles (une par gardée, jamais deux)');
  // « Annuler le dernier » d'une écartée gardée par le bip : de nouveau écartée
  await tape(p, '#scan-sevrage', '61114');
  await p.click('#sv-annuler');
  eq(await p.evaluate(() => [!!ficheAgnelleParEid('250000004561114'), findLambByEid('250000004561114').triStatut === undefined]), [false, true], nom + ' : Annuler après un bip sur une « à trier »');
  // « Toutes sevrées » : seulement les gardées présentes nées ici sans date ; jamais une date existante remplacée
  await p.evaluate(() => { garderAgnelleTri(cand('112')); garderAgnelleTri(cand('114')); const d = document.getElementById('sv-date'); d.value = '2027-03-20'; d.dispatchEvent(new Event('change')); });
  await p.click('#sv-toutes');
  check(await p.evaluate(() => /Marquer 2 agnelles sevrées le 20\/03\/2027/.test(document.getElementById('question-charte').innerText)), nom + ' : confirmation avec le nombre et la date');
  await p.click('#question-charte .btn-primary');
  eq(await p.evaluate(() => DB.agnelles.filter(a => a.origine === 'née').map(a => [a.eid.slice(-3), a.dateSevrage])), [['061', '2027-03-19'], ['011', '2027-03-19'], ['041', '2027-03-19'], ['112', '2027-03-20'], ['114', '2027-03-20']], nom + ' : Toutes sevrées : les deux sans date, les autres intactes');
  await p.click('#sv-annuler');
  eq(await p.evaluate(() => DB.agnelles.filter(a => ['112', '114'].includes(a.eid.slice(-3))).map(a => [a.aSevrer, a.dateSevrage === undefined])), [[true, true], [true, true]], nom + ' : Annuler : état exact d\'avant');
  // reprise après fermeture : la série est gardée sur l'appareil
  const nBip = await p.evaluate(() => JSON.parse(localStorage.getItem('ovilog_serie_sevrage')).bipees.length);
  await p.evaluate(() => render('home')); await p.evaluate(() => render('sevrage-agnelles'));
  eq(await p.evaluate(() => document.querySelectorAll('#sv-liste .carte-liste').length), Math.min(40, nBip), nom + ' : série retrouvée (bipées)');
  console.log('OK 2. ' + nom + ' : écran de sevrage (tableau des bips, compteur, Toutes sevrées, Annuler).');

  // ---------------- 3. brebis attendues à la traite
  await p.evaluate(() => {
    jeu();
    garderAgnelleTri(cand('011'));                                     // b1 : agnelle gardée pas sevrée
    const f = garderAgnelleTri(cand('061')); f.aSevrer = false; f.dateSevrage = '2027-03-10';   // b6 : agnelle sevrée → attendue
    saveData(DB); render('home');
  });
  await p.evaluate(() => render('lots'));
  check(await p.evaluate(() => !document.querySelector('[data-id="auto-attendues-traite"]') && !/Attendues à la traite<\/b>/.test(document.getElementById('app').innerHTML)), nom + ' : lot automatique d\'avant masqué (gardé dans les données)');
  eq(await p.evaluate(() => DB.lots.length), 1, nom + ' : lot automatique gardé tel quel');
  await p.click(bureau ? '#lt-attendues-traite' : '#btn-attendues-traite');
  eq(await p.evaluate(() => [currentView, pageTitle.textContent, document.querySelectorAll('#att-cartes .carte-liste').length]), ['attendues-traite', 'Brebis attendues à la traite', 4], nom + ' : écran ouvert depuis le Chantier de tri, liste en direct (b3, b5, b6, b12)');
  check(await p.evaluate(() => /1 agnelle sans date de sevrage/.test(document.getElementById('at-sans-date').innerText)), nom + ' : ligne « agnelles sans date de sevrage »');
  if (bureau) check(await p.evaluate(() => !/bip|scanner/i.test(document.getElementById('app').innerText)), 'PC : ni « bip » ni « scanner »');
  const traite = [
    ['69006', /À la traite depuis le 10\/03\/2027/, 'ok', 'traite'], ['69006', /Déjà à la traite/, 'neutre', 'traite'],
    ['69002', /agneaux encore sous elle/, 'alerte', 'allaitante'], ['69001', /Agnelle n°61011 gardée, pas encore sevrée/, 'alerte', 'allaitante'],
    ['69008', /Marquée « Pas traite cette campagne » \(Mammite\)/, 'alerte', 'pasTraite'], ['69009', /Tarie/, 'neutre', 'pasTraite'],
    ['69007', /Aucune mise bas enregistrée/, 'alerte', 'aRegulariser'], ['69010', /Vendu le 10\/02\/2027/, 'bloc', 'attendue'], ['55555', /Aucune brebis de ce n°/, 'neutre', null]];
  for (const [v, re, ton, code] of traite) {
    await tape(p, '#scan-traite', v);
    const d = await p.evaluate(v => { const e = document.getElementById('at-dernier'); const b = DB.brebis.find(x => x.eid.endsWith(v.slice(-3))); return [e.className, e.innerText.replace(/\s+/g, ' '), b && v !== '55555' ? situationTraiteCampagne(b).code : null]; }, v);
    check(re.test(d[1]) && d[0].includes(ton) && d[2] === code, nom + ' : bip ' + v + ' : ' + d.join(' | '));
    if (v === '69007') check(await p.evaluate(() => !!document.getElementById('at-voir-fiche')), nom + ' : sans mise bas : lien vers la fiche');
  }
  eq(await p.evaluate(() => [...document.querySelectorAll('#at-a-voir .carte-liste .carte-liste-nm')].map(x => x.textContent)), ['n°69002', 'n°69001', 'n°69008'], nom + ' : brebis sans réponse restées « à voir »');
  eq(await p.evaluate(() => (DB.brebis[7].nonTraite || []).length), 1, nom + ' : biper la suivante ne fait rien pour la précédente');
  // « quand même » sur une marquée Pas traite (rebipée), puis Annuler : Pas traite et motif remis
  await tape(p, '#scan-traite', '69008');
  await p.click('#at-quand-meme');
  eq(await p.evaluate(() => [situationTraiteCampagne(DB.brebis[7]).code, DB.brebis[7].miseTraite[0].date, (DB.brebis[7].nonTraite || []).length]), ['traite', '2027-03-20', 0], nom + ' : quand même : à la traite au jour');
  await p.click('#at-annuler');
  eq(await p.evaluate(() => [situationTraiteCampagne(DB.brebis[7]).code, marqueNonTraite(DB.brebis[7]).motif]), ['pasTraite', 'Mammite'], nom + ' : Annuler : « Pas traite » et son motif remis (D5)');
  // agnelle pas sevrée : quand même = date du jour, l'agnelle n'est PAS sevrée ; la fiche dit qu'un agneau est encore sous elle
  await tape(p, '#scan-traite', '69001');
  await p.click('#at-quand-meme');
  eq(await p.evaluate(() => [DB.brebis[0].miseTraite[0].date, ficheAgnelleParEid('250000004561011').aSevrer]), ['2027-03-20', true], nom + ' : quand même : date du jour, agnelle jamais sevrée toute seule');
  await p.evaluate(() => { ficheBrebisTabSheepId = 'b1'; ficheBrebisTab = 'ctrl'; currentSheepId = 'b1'; render('detail', 'b1'); });
  check(await p.evaluate(() => /Un agneau encore sous elle/.test((document.getElementById('mt-agneau-sous-elle') || {}).innerText || '')), nom + ' : fiche : message ambre, rien corrigé');
  console.log('OK 3. ' + nom + ' : brebis attendues à la traite (tableau des bips, à voir, quand même, Annuler, lot masqué).');

  // ---------------- 4. écritures vérifiées : stockage refusé puis Réessayer (bip traite, bip sevrage, Mise à la traite, Reconsidérer)
  await p.evaluate(() => { jeu(); render('attendues-traite'); });
  const essai = async (geste, verif, label) => {
    await p.evaluate(() => { window.__remettre = refusStockage(); });
    await geste();
    await p.evaluate(() => window.__remettre());
    check(await p.evaluate(() => !!document.getElementById('saisie-non-enregistree')), nom + ' : ' + label + ' : stockage refusé = message « NON enregistrée »');
    await p.click('#sne-reessayer');
    check(await p.evaluate(verif), nom + ' : ' + label + ' : Réessayer enregistre, une seule fois');
  };
  await essai(() => tape(p, '#scan-traite', '69005'), () => { const s = JSON.parse(localStorage.getItem(DB_KEY)); return s.brebis.find(b => b.id === 'b5').miseTraite.length === 1; }, 'bip en salle de traite');
  await p.evaluate(() => render('sevrage-agnelles'));
  await essai(() => tape(p, '#scan-sevrage', '61061'), () => { const s = JSON.parse(localStorage.getItem(DB_KEY)); return s.agnelles.filter(a => a.eid.endsWith('061')).length === 1 && s.agnelles.find(a => a.eid.endsWith('061')).dateSevrage === '2027-03-20'; }, 'bip de sevrage');
  await p.evaluate(() => { bilanCampagneTab = 'incoherences'; render('bilan-campagne'); });
  await essai(() => p.click('.btn-mise-traite[data-id="b3"]'), () => { const s = JSON.parse(localStorage.getItem(DB_KEY)); return s.brebis.find(b => b.id === 'b3').miseTraite.length === 1; }, 'Mise à la traite (D8)');
  if (bureau) {
    await p.evaluate(() => { triPcEtat = null; render('agnelles'); const b = [...document.querySelectorAll('.tri-onglet')].find(x => x.dataset.onglet === 'gardees'); b.click(); });
    await essai(() => p.click('.ta-reconsiderer'), () => { const s = JSON.parse(localStorage.getItem(DB_KEY)); return !s.agnelles.some(a => a.eid.endsWith('061')); }, 'Reconsidérer (D13)');
  }
  console.log('OK 4. ' + nom + ' : écritures vérifiées, Réessayer.');
  await p.context().close();
}

// ======================================================================== 5. changement de campagne ; sauvegarde puis restauration
{
  const p = await ouvrir(false);
  const r = await p.evaluate(async () => {
    jeu();
    garderAgnelleTri(cand('011')); garderAgnelleTri(cand('061'));
    const f = ficheAgnelleParEid('250000004561061'); f.aSevrer = false; f.dateSevrage = '2027-03-10';
    saveData(DB);
    const sauvegarde = JSON.parse(JSON.stringify(DB));
    const res = await executerChangementCampagne({ debut: '2027-10-01', fin: '2028-09-30' });
    const b = DB.brebis.filter(x => ['250000004561011', '250000004561061'].includes(x.eid));
    return { ok: res && res.ok !== false, champs: b.map(x => ['aSevrer', 'dateSevrage'].filter(k => k in x)), b1: situationTraiteCampagne(DB.brebis.find(x => x.id === 'b1')).code,
      registre: ['250000004561011', '250000004561061'].map(e => (DB.registre.agnelles[e] || {}).dateSevrage || null), sauvegarde };
  });
  check(r.ok, 'bascule réussie');
  eq(r.champs, [[], []], 'changement de campagne : aucun champ de sevrage ne passe sur les brebis');
  eq(r.b1, 'aRegulariser', 'la mère de l\'agnelle non sevrée repart à zéro (aucune marque ne déborde)');
  eq(r.registre, [null, '2027-03-10'], 'date de sevrage gardée au registre des agnelles');
  console.log('OK 5. changement de campagne.');
  // sauvegarde (fichier exporté) puis restauration : les deux champs gardés
  await p.evaluate(() => { jeu(); garderAgnelleTri(cand('011')); const f = garderAgnelleTri(cand('061')); f.aSevrer = false; f.dateSevrage = '2027-03-10'; saveData(DB); });
  await p.evaluate(() => { parametresTab = 'sauvegarde'; parametresRubrique = 'sauvegarde'; render('parametres'); });
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#btn-export')]);
  const json = await (await import('fs')).promises.readFile(await dl.path(), 'utf8');
  await p.evaluate(() => { DB.agnelles.forEach(a => { delete a.aSevrer; delete a.dateSevrage; }); saveData(DB); render('parametres'); });
  await p.setInputFiles('#import-file', { name: 'sauvegarde.json', mimeType: 'application/json', buffer: Buffer.from(json) });
  await p.waitForFunction(() => (DB.agnelles || []).some(a => a.dateSevrage === '2027-03-10'), null, { timeout: 15000 });
  eq(await p.evaluate(() => DB.agnelles.map(a => [a.eid.slice(-3), a.aSevrer, a.dateSevrage || null])), [['011', true, null], ['061', false, '2027-03-10']], 'sauvegarde puis restauration : les deux champs gardés');
  console.log('OK 5bis. sauvegarde puis restauration.');
  await p.context().close();
}

// ======================================================================== 6. charge : 430 brebis, 92 bips de sevrage puis 92 en salle de traite, synchros au hasard
{
  const p = await ouvrir(false);
  const r = await p.evaluate(() => {
    let x = 20261220; const h = () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; };
    try { localStorage.removeItem('ovilog_serie_sevrage'); localStorage.removeItem('ovilog_serie_traite'); } catch (e) { /* ignoré */ }
    DB = migrateData({}); DB.campagneDebut = 2026; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true;
    DB.exploitation = Object.assign(DB.exploitation || {}, { indicatifMarquage: '000456', typeSuivi: 'cls' });
    DB.brebis = Array.from({ length: 430 }, (_, i) => ({ id: 'm' + i, eid: '25000001299' + String(1000 + i), statut: 'active', createdAt: 1, mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2024-01-01' }], sanitaire: [], notes: [], echographies: [], controleLaitier: [], modesRepro: [], videesDefinitives: [],
      agnelages: i < 300 ? [{ id: 'a' + i, date: '2026-11-' + String(1 + (i % 28)).padStart(2, '0'), campagne: 2026, codeRepro: 'MN', lambs: [i < 92 ? { id: 'l' + i, eid: '2500000456' + String(60000 + i), sexe: 'Femelle', adopte: false, sanitaire: [], mouvements: [] } : { id: 'l' + i, eid: '2500000456' + String(62000 + i), sexe: 'Mâle', statutFinal: 'vendu', adopte: false, sanitaire: [], mouvements: [{ type: 'Vente', date: '2027-01-15' }] }] }] : [] }));
    DB.agnelles = []; DB.beliers = []; DB.lots = []; DB.registre = { brebis: {}, beliers: {}, agnelles: {} };
    saveData(DB);
    getCandidatesATrier().slice(0, 92).forEach(c => garderAgnelleTri(c));
    let synchros = 0;
    const synchro = () => window.__appliquerSynchro(() => { synchros++; const brut = h() < 0.5; ['brebis', 'agnelles'].forEach(c => { const copies = (DB[c] || []).map(b => JSON.parse(JSON.stringify(b))); if (brut) DB[c] = copies; else window.__recevoirFiches(c, copies); }); });
    const ecarts = [];
    render('sevrage-agnelles');
    const eidsAgnelles = DB.agnelles.map(a => a.eid);
    const ordre = eidsAgnelles.slice().sort(() => h() - 0.5);
    ordre.forEach((e, k) => {
      if (h() < 0.5) synchro();
      onEidScanned(e);
      if (h() < 0.3) synchro();
      if (k % 13 === 0) onEidScanned(e);   // double bip immédiat : « déjà »
    });
    const stockage = JSON.parse(localStorage.getItem(DB_KEY));
    const sevreesBase = DB.agnelles.filter(a => a.dateSevrage === '2027-03-20' && a.aSevrer === false).length;
    const sevreesStock = stockage.agnelles.filter(a => a.dateSevrage === '2027-03-20' && a.aSevrer === false).length;
    const doublonsAgnelles = stockage.agnelles.length - new Set(stockage.agnelles.map(a => a.eid)).size;
    // salle de traite : 92 bips parmi les 300 mères (attendues désormais)
    render('attendues-traite');
    const meres = DB.brebis.filter(b => b.agnelages.length).map(b => b.eid).sort(() => h() - 0.5).slice(0, 92);
    meres.forEach((e, k) => { if (h() < 0.5) synchro(); onEidScanned(e); if (h() < 0.3) synchro(); if (k % 11 === 0) onEidScanned(e); });
    const st2 = JSON.parse(localStorage.getItem(DB_KEY));
    const traitesBase = DB.brebis.filter(b => (b.miseTraite || []).length === 1).length, traitesStock = st2.brebis.filter(b => (b.miseTraite || []).length === 1).length;
    const doubles = st2.brebis.filter(b => (b.miseTraite || []).length > 1).length;
    return { synchros, sevreesBase, sevreesStock, doublonsAgnelles, fiches: stockage.agnelles.length, traitesBase, traitesStock, doubles, ecarts, msg: !!document.getElementById('saisie-non-enregistree') };
  });
  eq([r.sevreesBase, r.sevreesStock, r.fiches, r.doublonsAgnelles], [92, 92, 92, 0], 'charge : 92 sevrées dans la base et le stockage relu, 0 doublon (' + r.synchros + ' synchros)');
  eq([r.traitesBase, r.traitesStock, r.doubles, r.msg], [92, 92, 0, false], 'charge : 92 mises à la traite, 0 perte, 0 doublon');
  console.log('OK 6. charge (430 brebis, 92 + 92 bips, ' + r.synchros + ' synchros au hasard).');
  await p.context().close();
}
await browser.close();
console.log('\nTOUS LES TESTS « SEVRAGE ET TRAITE » SONT PASSÉS (jeu synthétique, aucune donnée réelle)');
