/* « Modifier le lot » (Mouvements d'animaux, PC et mobile) : date et acheteur de tous les animaux d'un lot d'un coup, toutes catégories (agnelles archivées comprises).
   Refus avec la liste : date vide, future, avant la naissance ou l'entrée connue ; soins et saisies après la nouvelle date, délai viande : avertis, jamais bloqués.
   Suivent : mise à la traite calculée sur la sortie du dernier agneau (jamais une date posée à la main ni une mère qui a encore un agneau), marques « vide » datées de la
   sortie, document de circulation ouvert ; un document validé reste figé et le dit. Registre, listes, fiches, exports à la nouvelle date. « Annuler » = données
   exactes d'avant, même après une synchro. « Modifier » UN animal : mêmes règles, montrées avant de valider, et il reste dans son lot. Appareil qui refuse l'écriture : « NON enregistrée », « Réessayer » écrit une fois. Jeu fictif. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const browser = await chromium.launch(LAUNCH);

function jeu() {
  DB = migrateData({}); window.refuser = false; window.ecritures = 0;
  saveData = () => { if (window.refuser) return false; window.ecritures++; return true; }; saveData.ecritStockage = false;
  DB.campagneDebut = 2026; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true;
  DB.exploitation = Object.assign(DB.exploitation || {}, { indicatifMarquage: '000456' });
  DB.acheteurs = ['Acheteur C', 'Acheteur D']; DB.lots = []; DB.mouvementsCollectifs = []; DB.registre = { brebis: {}, beliers: {}, agnelles: {} };
  window.OvilogSync = window.OvilogSync || {};
  window.OvilogSync.reglagesAdmin = () => ({ connu: true, data: { notificationEde: true, notifierAPartirDu: '2026-10-01' } });
  const E = n => '250000045' + '6' + n;
  const f = (id, n, o) => Object.assign({ id, eid: E(n), statut: 'active', createdAt: 1, echographies: [], agnelages: [], sanitaire: [], notes: [], controleLaitier: [], modesRepro: [], videesDefinitives: [], mouvements: [{ id: 'e' + id, type: 'Entrée', cause: 'Achat', date: '2024-01-01' }] }, o);
  const agneau = (n, o) => Object.assign({ id: 'l' + n, eid: E(n), sexe: 'Mâle', sanitaire: [], notes: [], mouvements: [{ id: 'n' + n, type: 'Entrée', cause: 'Naissance', date: '2026-11-05' }] }, o);
  const mb = (id, lambs, o) => Object.assign({ id: 'mb' + id, date: '2026-11-05', campagne: 2026, lambs }, o);
  const traite = date => [{ id: 't' + date, campagne: 2026, date, saisieLe: '2026-12-23' }];
  DB.brebis = [
    f('A', '31001', { agnelages: [mb('A', [agneau('71001'), agneau('71002')])] }),                                        // traite calculée : suit
    f('B', '31002', { agnelages: [mb('B', [agneau('71003')])] }),                                                       // traite posée à la main : ne suit pas
    f('C', '31003', { agnelages: [mb('C', [agneau('71004'), agneau('71005')])] }),                                      // 71005 encore sous elle : ne suit pas
    f('D', '31004', { agnelages: [mb('D', [agneau('71006', { adopte: true, adoptiveEid: E('31005') })])] }),            // agneau élevé par F
    f('F', '31005', { agnelages: [mb('F', [{ id: 'mn', sexe: 'Mort-né' }])] }),                                          // mère adoptive : suit
    f('G', '31006', { agnelages: [mb('G', [agneau('71007', { sanitaire: [{ id: 's1', type: 'Vaccin', produit: 'Vaccin Test', date: '2026-12-20' }, { id: 's2', type: 'Traitement', produit: 'Intramicine', date: '2026-12-10', dureeJours: 1, delaiLaitJours: 7, delaiViandeJours: 28 }] })], { date: '2026-12-15' })] }),
    f('V1', '21001', {}), f('V2', '21002', { sanitaire: [{ id: 's3', type: 'Vaccin', produit: 'Vaccin Test', date: '2026-12-20' }] }),
    f('V3', '21003', { dateEntree: null, mouvements: [{ id: 'eV3', type: 'Entrée', cause: 'Création (ajout manuel)', date: '2026-12-21', dateInconnue: true }] })];   // date de saisie : jamais une entrée
  DB.brebis.find(x => x.id === 'G').agnelages[0].lambs[0].mouvements[0].date = '2026-12-15';
  DB.beliers = [f('X1', '41001', { statut: 'actif' }), f('X2', '41002', { statut: 'actif', mouvements: [{ id: 'eX2', type: 'Entrée', cause: 'Achat', date: '2026-12-18' }] })];
  DB.agnelles = ['61001', '61002'].map((n, i) => f('Y' + i, n, { origine: 'née', mouvements: [{ id: 'nY' + i, type: 'Naissance', date: '2025-11-20' }, { id: 'gY' + i, type: 'Entrée', cause: 'Tri (renouvellement)', date: '2026-02-01' }] }));
  const poser = (cat, type, cause, acheteur, ids) => appliquerMouvementCollectifPc({ categorie: cat, type, cause, acheteur, date: '2026-12-23', animaux: animauxMouvementPc(cat).filter(a => ids.some(n => a.eid === E(n))) }, () => {});
  window.LOT = { agneaux: poser('agneaux', 'Vente', '', 'Acheteur C', ['71001', '71002', '71003', '71004', '71006', '71007']), brebis: poser('brebis', 'Mort', 'Accident', null, ['21001', '21002', '21003']),
    beliers: poser('beliers', 'Vente', '', 'Acheteur D', ['41001', '41002']), agnelles: poser('agnelles', 'Vente reproduction', '', 'Acheteur D', ['61001', '61002']) };
  poserIdsElements(DB);
  const S = id => DB.brebis.find(x => x.id === id);
  S('A').miseTraite = traite('2026-12-23'); S('B').miseTraite = traite('2026-12-22'); S('C').miseTraite = traite('2026-12-23'); S('F').miseTraite = traite('2026-12-23'); S('G').miseTraite = traite('2026-12-23');
  marquerVideApresSortie(S('V1')); marquerReproInconnueApresSortie(S('V2'));
  window.EID = E; window.S = S; window.ecritures = 0; window.AVANT = JSON.stringify(DB);
}
const T17 = '2026-12-17', T23 = '2026-12-23';
for (const pc of [true, false]) {
  const T = pc ? 'PC' : 'mobile';
  const ctx = await browser.newContext({ viewport: pc ? { width: 1400, height: 1000 } : { width: 390, height: 844 } });
  if (pc) await ctx.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
  const page = await ctx.newPage();
  await page.clock.install({ time: new Date('2026-12-24T09:00:00') });
  const erreurs = []; page.on('pageerror', e => erreurs.push(e.message)); page.on('dialog', d => { erreurs.push('boîte native : ' + d.message()); d.dismiss(); });
  await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);
  await page.evaluate(() => { if (typeof poserIdsElements !== 'function') window.poserIdsElements = () => {}; });
  const remise = () => page.evaluate(jeu);
  const ouvrir = async cat => {
    await page.evaluate(c => { document.querySelectorAll('.sheet-overlay, .sup-snack').forEach(x => x.remove()); if (typeof mvMobEtat !== 'undefined') mvMobEtat = { cat: c, type: '', q: '', nb: 20, etendu: false, ouverts: new Set(), message: '' }; render('inventaire'); }, cat);
    await page.click((pc ? '.mv-modifier-lot' : '.mm-modifier-lot') + '[data-id="' + await page.evaluate(c => LOT[c], cat) + '"]');
  };
  const continuer = async (date, acheteur) => { await page.fill('#ml-date', date); if (acheteur) await page.selectOption('#ml-acheteur', acheteur); await page.waitForTimeout(320); await page.click('#ml-continuer'); };
  const texte = s => page.evaluate(x => { const e = document.querySelector(x); return e ? e.innerText.replace(/\s+/g, ' ').trim() : ''; }, s);
  const dates = cat => page.evaluate(c => [...new Set(mouvementsDuLotMv(LOT[c]).map(x => x.m.date + '|' + (x.m.acheteur || '')))], cat);
  const intact = () => page.evaluate(() => JSON.stringify(DB) === AVANT);

  // ---------- 1. agneaux : refus, avertissements, ce qui suit, confirmation, Annuler exact
  await remise(); await ouvrir('agneaux');
  await continuer('2026-12-25'); check((await texte('#ml-erreur')).includes('futur'), T + ' : date future refusée');
  await continuer(''); check((await texte('#ml-erreur')).includes('obligatoire'), T + ' : date vide refusée');
  await continuer(T23); check((await texte('#ml-erreur')).includes('Rien à modifier'), T + ' : rien à modifier');
  await continuer('2026-12-14');
  const refus = await texte('#ml-refus'); check(refus.includes('1 animal') && refus.includes('n°71007 : né le 15/12/2026') && !refus.includes('71001'), T + ' : refus avec la liste des seuls animaux en cause : ' + refus);
  check(!(await page.$('#ml-valider')) && await intact(), T + ' : refus, rien d\'écrit');
  await continuer(T17);
  eq(await texte('#ml-recap'), '6 agneaux : 23/12/2026 → 17/12/2026', T + ' : récapitulatif');
  check((await texte('#ml-avertit')).includes('n°71007 : Vaccin Test le 20/12/2026') && !(await texte('#ml-avertit')).includes('Intramicine'), T + ' : soin postérieur averti : ' + await texte('#ml-avertit'));
  check((await texte('#ml-rouge')).includes('n°71007 : Intramicine'), T + ' : délai viande en rouge : ' + await texte('#ml-rouge'));
  const suit = await texte('#ml-suit');
  check(suit.includes('3 mises à la traite') && ['31001', '31005', '31006'].every(n => suit.includes(n)) && !suit.includes('31002') && !suit.includes('31003'), T + ' : mises à la traite qui suivent : ' + suit);
  check(suit.includes('Document de circulation du 23/12/2026 · Acheteur C'), T + ' : document annoncé');
  check(await intact(), T + ' : l\'aperçu n\'écrit rien');
  await page.click('#ml-revenir'); eq(await page.inputValue('#ml-date'), T17, T + ' : Revenir garde la date'); await page.click('#ml-continuer');
  await page.waitForTimeout(320); await page.click('#ml-valider'); await page.waitForTimeout(50);
  check((await texte('.sup-snack')).includes('Lot modifié : 6 agneaux · 17/12/2026'), T + ' : bandeau');
  eq(await dates('agneaux'), [T17 + '|Acheteur C'], T + ' : les 6 mouvements');
  eq(await page.evaluate(() => ['A', 'B', 'C', 'F', 'G'].map(i => S(i).miseTraite[0].date.slice(8))), ['17', '22', '23', '17', '17'], T + ' : traites : calculées suivies, posée à la main et mère avec un agneau inchangées');
  const vus = await page.evaluate(() => { const id = LOT.agneaux, lot = DB.mouvementsCollectifs.find(l => l.id === id), e = EID('71001');
    return [lot.date, lot.acheteur, registreMouvementsRows().filter(r => r.eid === e && r.type === 'Vente').map(r => r.date), mouvementsPassesPc().filter(r => r.collectifId === id).every(r => r.date === '2026-12-17'), S('A').agnelages[0].lambs[0].statutFinal, dateFinAllaitement(S('A')).date, document.getElementById('app').innerText.includes('17/12/2026'), entreesSortiesLot(id)];
    function entreesSortiesLot(i) { return DB.brebis.flatMap(b => b.agnelages.flatMap(a => a.lambs)).filter(l => (l.mouvements || []).filter(m => m.collectifId === i).length > 1).length; } });
  eq(vus, [T17, 'Acheteur C', [T17], true, 'vendu', T17, true, 0], T + ' : lot, registre, listes, devenir, fin d\'allaitement, écran ; jamais deux sorties');
  await page.evaluate(() => { DB = JSON.parse(JSON.stringify(DB)); });   // une synchro a remplacé les objets
  await page.click('#sup-snack-annuler'); await page.waitForTimeout(50);
  check(await intact(), T + ' : Annuler = données exactes d\'avant');

  // ---------- 2. acheteur seul, puis date et acheteur
  await remise(); await ouvrir('agneaux'); await continuer(T23, 'Acheteur D');
  eq(await texte('#ml-recap'), '6 agneaux, acheteur : Acheteur C → Acheteur D', T + ' : acheteur seul');
  check(!(await texte('#ml-suit')).includes('mise'), T + ' : acheteur seul : aucune traite touchée');
  await page.waitForTimeout(320); await page.click('#ml-valider'); eq(await dates('agneaux'), [T23 + '|Acheteur D'], T + ' : acheteur écrit partout');
  // un animal corrigé à part est annoncé puis remplacé
  await page.evaluate(() => { mouvementsDuLotMv(LOT.agneaux)[0].m.date = '2026-12-20'; });
  await ouvrir('agneaux'); await continuer(T17, 'Acheteur C');
  check((await texte('#ml-avertit')).includes('1 agneau déjà corrigé à part') && (await texte('#ml-avertit')).includes('20/12/2026'), T + ' : animal corrigé à part annoncé');
  await page.waitForTimeout(320); await page.click('#ml-valider'); eq(await dates('agneaux'), [T17 + '|Acheteur C'], T + ' : tous à la nouvelle date et au nouvel acheteur');

  // ---------- 3. brebis (mort, sans acheteur ; date de saisie jamais une entrée ; marques datées de la sortie), béliers (entrée), agnelles archivées
  await remise(); await ouvrir('brebis');
  check(!(await page.$('#ml-acheteur')), T + ' : mort : pas d\'acheteur');
  await continuer(T17);
  check((await texte('#ml-avertit')).includes('Vaccin Test'), T + ' : brebis : soin postérieur'); check((await texte('#ml-suit')).includes('2 marques'), T + ' : brebis : marques qui suivent : ' + await texte('#ml-suit'));
  await page.waitForTimeout(320); await page.click('#ml-valider');
  eq(await page.evaluate(() => [S('V1').videesDefinitives[0].date, S('V2').reproInconnue[0].date, S('V3').mouvements[1].date, S('V3').statut, mortaliteBrebisCampagne().mortes]), [T17, T17, T17, 'morte', 3], T + ' : brebis : marques, statut et mortalité');
  await page.click('#sup-snack-annuler'); check(await intact(), T + ' : brebis : Annuler exact');
  await remise(); await ouvrir('beliers'); await continuer(T17);
  check((await texte('#ml-refus')).includes('n°41002 : entré le 18/12/2026') && !(await texte('#ml-refus')).includes('41001'), T + ' : bélier entré après : refusé');
  await continuer('2026-12-19'); await page.waitForTimeout(320); await page.click('#ml-valider'); eq(await dates('beliers'), ['2026-12-19|Acheteur D'], T + ' : béliers');
  await remise(); await ouvrir('agnelles'); await continuer(T17, 'Acheteur C'); await page.waitForTimeout(320); await page.click('#ml-valider');
  eq(await page.evaluate(() => [Object.keys(DB.registre.agnelles).length, DB.agnelles.length, registreMouvementsRows().filter(r => r.type === 'Vente reproduction').map(r => r.date + r.detail)]), [2, 0, [T17 + 'Acheteur C', T17 + 'Acheteur C']], T + ' : agnelles archivées : registre à la nouvelle date');
  await page.click('#sup-snack-annuler'); check(await intact(), T + ' : agnelles : Annuler exact');

  // ---------- 4. documents de circulation : ouvert = suit ; validé = figé et signalé, puis suit une fois rouvert
  const docs = () => page.evaluate(() => documentsCirculationCalcules().docs.filter(x => x.agneaux.length).map(x => [x.doc.id.startsWith('p:') ? 'proposé' : x.doc.id, x.doc.date, x.items.length, x.etat, x.change]));
  await remise();
  await page.evaluate(() => { const x = documentsCirculationCalcules().docs.find(d => d.agneaux.length); const nd = materialiserDocumentCirculation(x, { heure: '08:30' }); window.ID = nd.id; });
  await ouvrir('agneaux'); await continuer(T17); await page.waitForTimeout(320); await page.click('#ml-valider');
  let D = await docs(); eq([D.length, D[0][1], D[0][2], D[0][4]], [1, T17, 6, false], T + ' : document ouvert : même document, nouvelle date');
  eq(await page.evaluate(() => [documentsCirculationCalcules().docs.find(d => d.agneaux.length).doc.id === ID, documentsCirculationCalcules().docs.find(d => d.agneaux.length).doc.heure]), [true, '08:30'], T + ' : ses champs restent');
  // document partagé avec d'autres animaux (béliers, même jour, même acheteur) : seuls ceux du lot le quittent
  await remise();
  await page.evaluate(() => { mouvementsDuLotMv(LOT.beliers).forEach(x => { x.m.acheteur = 'Acheteur C'; }); materialiserDocumentCirculation(documentsCirculationCalcules().docs.find(d => d.agneaux.length), { heure: '08:30' }); });
  await ouvrir('agneaux'); await continuer(T17); check((await texte('#ml-suit')).includes('ceux du lot le quittent'), T + ' : document partagé annoncé');
  await page.waitForTimeout(320); await page.click('#ml-valider');
  eq(await page.evaluate(() => documentsCirculationCalcules().docs.filter(x => x.partenaire === 'Acheteur C').map(x => [x.doc.date, x.items.length, x.doc.heure || ''])), [[T23, 2, '08:30'], [T17, 6, '']], T + ' : document partagé : chacun à sa date, sans doublon');
  await remise();
  await page.evaluate(() => { const x = documentsCirculationCalcules().docs.find(d => d.agneaux.length); materialiserDocumentCirculation(x, { valideLe: '2026-12-23' }); });
  await ouvrir('agneaux'); await continuer(T17); check((await texte('#ml-avertit')).includes('déjà validé'), T + ' : document validé : averti');
  await page.waitForTimeout(320); await page.click('#ml-valider'); D = await docs(); eq([D.length, D[0][1], D[0][3], D[0][4]], [1, T23, 'valide', true], T + ' : validé : figé, « modifié depuis la validation »');
  await page.evaluate(() => { const x = documentsCirculationCalcules().docs.find(d => d.agneaux.length); materialiserDocumentCirculation(x, { valideLe: undefined }); });
  D = await docs(); eq([D[0][1], D[0][2], D[0][4]], [T17, 6, false], T + ' : rouvert : il prend la nouvelle date');
  // un seul mouvement corrigé à part : il quitte le document ouvert, sans doublon
  await page.evaluate(() => { mouvementsDuLotMv(LOT.agneaux)[0].m.date = '2026-12-19'; });
  D = await docs(); eq(D.map(x => [x[1], x[2]]), [['2026-12-19', 1], [T17, 5]], T + ' : un animal à une autre date a son propre document');

  // ---------- 5. écriture refusée par l'appareil, puis « Réessayer »
  await remise(); await ouvrir('agneaux'); await continuer(T17);
  await page.evaluate(() => { window.refuser = true; }); await page.waitForTimeout(320); await page.click('#ml-valider');
  check((await texte('#saisie-non-enregistree')).includes('NON enregistrée') && !(await page.$('.sup-snack')), T + ' : refus de l\'appareil dit, pas de bandeau');
  await page.evaluate(() => { window.refuser = false; }); await page.waitForTimeout(320); await page.click('#sne-reessayer');
  eq(await dates('agneaux'), [T17 + '|Acheteur C'], T + ' : Réessayer'); check((await texte('.sup-snack')).includes('Lot modifié'), T + ' : bandeau après Réessayer');
  await page.click('#sup-snack-annuler'); check(await intact(), T + ' : puis Annuler exact');
  // changé sur un autre appareil pendant l'aperçu : relire, rien d'écrit
  await remise(); await ouvrir('agneaux'); await continuer(T17); await page.evaluate(() => { DB.mouvementsCollectifs.find(l => l.id === LOT.agneaux).acheteur = 'Acheteur D'; });
  await page.waitForTimeout(320); await page.click('#ml-valider'); check((await texte('#ml-erreur')).includes('autre appareil'), T + ' : lot changé ailleurs : relire'); eq(await dates('agneaux'), [T23 + '|Acheteur C'], T + ' : rien d\'écrit');
  // rien ne déborde, boutons de 44 px sur mobile
  if (!pc) { check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), T + ' : pas de défilement sur le côté'); check(await page.evaluate(() => [...document.querySelectorAll('#modifier-lot .btn')].every(b => b.getBoundingClientRect().height >= 44)), T + ' : boutons 44 px'); }

  // ---------- 6. « Modifier » UN animal : même règle que le lot, montrée avant de valider ; il reste dans son lot
  const seul = async (cat, n, avantJeu) => {
    await remise(); if (avantJeu) await page.evaluate(avantJeu);
    await page.evaluate(() => { document.querySelectorAll('.sheet-overlay, .sup-snack').forEach(x => x.remove()); window.AVANT = JSON.stringify(DB); });
    await page.evaluate(([c, x]) => ouvrirModificationMouvementMv(mouvementsPassesPc().find(r => r.cle === c && r.eid === EID(x))), [cat, n]);
  };
  const enregistrer = async date => { await page.fill('#f-date', date); await page.waitForTimeout(320); await page.click('#btn-save-mouvement'); await page.waitForTimeout(30); };
  const mvt = (cat, n) => page.evaluate(([c, x]) => { const y = mouvementsDuLotMv(LOT[c]).find(z => z.eid === EID(x)); return y ? [y.m.date, y.m.acheteur || '', y.m.destination || ''] : null; }, [cat, n]);
  await seul('agneaux', '71006', () => { mouvementsDuLotMv(LOT.agneaux).find(x => x.eid === EID('71006')).m.destination = 'boucherie'; });
  await enregistrer(T17);
  check((await texte('#ml-recap')) === 'Agneau n°71006 : 23/12/2026 → 17/12/2026', T + ' : un seul : récapitulatif : ' + await texte('#ml-recap'));
  check((await texte('#ml-suit')).includes('1 mise à la traite') && (await texte('#ml-suit')).includes('31005') && (await texte('#ml-suit')).includes('celui-ci le quitte pour un document à part'), T + ' : un seul : mère adoptive et document montrés : ' + await texte('#ml-suit'));
  check(await intact(), T + ' : un seul : rien d\'écrit avant de valider');
  await page.click('#ml-revenir'); check(await intact() && await page.isVisible('#btn-save-mouvement'), T + ' : un seul : Revenir garde le formulaire');
  await page.click('#btn-save-mouvement'); await page.waitForTimeout(30); await page.waitForTimeout(320); await page.click('#ml-valider'); await page.waitForTimeout(50);
  eq([await mvt('agneaux', '71006'), await page.evaluate(() => S('F').miseTraite[0].date), await page.evaluate(() => currentView), await page.evaluate(() => mouvementsDuLotMv(LOT.agneaux).length)], [[T17, 'Acheteur C', 'boucherie'], T17, 'agneau-detail', 6], T + ' : un seul : date, traite de la mère, lot et destination gardés, retour sur la fiche');
  check((await texte('.sup-snack')).includes('Mouvement modifié : Agneau n°71006'), T + ' : un seul : bandeau');
  await page.evaluate(() => { DB = JSON.parse(JSON.stringify(DB)); }); await page.click('#sup-snack-annuler'); await page.waitForTimeout(50);
  check(await intact(), T + ' : un seul : Annuler = données exactes d\'avant');
  // un frère encore à l'ancienne date : la mère garde la sienne (dernier agneau parti)
  await seul('agneaux', '71001'); await enregistrer(T17); check(!(await texte('#ml-suit')).includes('mise'), T + ' : un seul : la mère suit son DERNIER agneau');
  await page.evaluate(() => document.querySelector('#modifier-mouvement')?.remove());
  // refus : même contrôle que le lot
  await seul('agneaux', '71007'); await enregistrer('2026-12-14'); check((await texte('#err')).includes('né le 15/12/2026') && await intact(), T + ' : un seul : avant la naissance, refusé : ' + await texte('#err'));
  await enregistrer('2026-12-25'); check((await texte('#err')).includes('futur') && await intact(), T + ' : un seul : date future refusée');
  await enregistrer(T17); check((await texte('#ml-rouge')).includes('Intramicine') && (await texte('#ml-avertit')).includes('Vaccin Test'), T + ' : un seul : délai viande et soin postérieur montrés');
  await page.evaluate(() => document.querySelector('#modifier-mouvement')?.remove());
  // bélier : reste dans son lot ; brebis : date de saisie jamais une entrée, statut gardé, marque datée de la sortie
  await seul('beliers', '41001'); await enregistrer('2026-12-19'); if (await page.$('#ml-valider')) { await page.waitForTimeout(320); await page.click('#ml-valider'); }
  eq(await mvt('beliers', '41001'), ['2026-12-19', 'Acheteur D', ''], T + ' : bélier seul : date changée, toujours dans son lot');
  await seul('brebis', '21003'); await enregistrer(T17); if (await page.$('#ml-valider')) { await page.waitForTimeout(320); await page.click('#ml-valider'); }
  eq([await mvt('brebis', '21003'), await page.evaluate(() => S('V3').statut)], [[T17, '', ''], 'morte'], T + ' : brebis seule : date de saisie d\'entrée jamais un refus, statut gardé');
  await seul('brebis', '21001'); await enregistrer(T17); check((await texte('#ml-suit')).includes('1 marque'), T + ' : brebis seule : marque montrée'); await page.waitForTimeout(320); await page.click('#ml-valider');
  eq(await page.evaluate(() => S('V1').videesDefinitives[0].date), T17, T + ' : brebis seule : marque « vide » suivie');
  // une date d'entrée corrigée ne perd pas ses repères
  await remise(); await page.evaluate(() => { currentBelierId = 'X1'; const e = DB.beliers[0].mouvements[0]; e.cause = 'Import Nouveaux animaux (achetée)'; e.importNature = 'achat'; e.provenance = 'Acheteur C'; editBelierContext = { kind: 'mouvements', idx: 0 }; render('add-mouvement-belier'); });
  await enregistrer('2024-02-01'); eq(await page.evaluate(() => { const e = DB.beliers[0].mouvements[0]; return [e.type, e.date, e.importNature, e.provenance]; }), ['Entrée', '2024-02-01', 'achat', 'Acheteur C'], T + ' : entrée corrigée : ses repères restent');
  eq(erreurs, [], T + ' : ni erreur ni boîte native');
  await ctx.close();
  console.log('OK ' + T);
}
await browser.close();
console.log('test_modifier_lot : OK');
