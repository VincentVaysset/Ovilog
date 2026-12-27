/* « Confirmer ? » (27/12/2026), PC et mobile. UN animal (vente, mort, mouvement, vente d'une agnelle, soin) : aucune question, bandeau « Annuler ».
   PLUSIEURS : une seule question qui résume (« Vendre 3 agneaux à … le … ? »), puis « Annuler ». Un vrai avertissement (délai d'attente viande, date à
   vérifier) reste une question, même pour un seul animal, toujours une seule en tout. « Annuler » remet la base exactement comme avant : statut, registre,
   agneau chez sa mère, mère à la traite. Jamais de boîte native. Échoue avec le code d'avant. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
const check = (c, m) => { if (!c) throw new Error('FAIL: ' + m); };
const eq = (a, b, m) => check(JSON.stringify(a) === JSON.stringify(b), m + ' : ' + JSON.stringify(a) + ' au lieu de ' + JSON.stringify(b));
const b = await chromium.launch(LAUNCH);
for (const pc of [true, false]) {
  const nom = pc ? 'PC' : 'mobile', err = [];
  const p = await (await b.newContext({ viewport: pc ? { width: 1500, height: 1000 } : { width: 390, height: 844 } })).newPage();
  p.on('pageerror', e => err.push(e.message)); let boites = 0; p.on('dialog', d => { boites++; d.accept(); });
  await p.clock.setFixedTime(new Date('2026-12-27T10:00:00'));
  if (pc) await p.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test' }; });
  await p.goto(URL_APP, { waitUntil: 'load' }); await p.waitForTimeout(200);
  const base = () => p.evaluate(() => {
    const e = (id, d) => ({ id, type: 'Entrée', cause: 'Achat', date: d });
    const f = (n, plus) => Object.assign({ id: 'f' + n, eid: '2500000012' + n, statut: 'active', createdAt: 1, dateEntree: '2024-01-01', echographies: [], agnelages: [], sanitaire: [], notes: [], modesRepro: [], controleLaitier: [], mouvements: [e('e' + n, '2024-01-01')] }, plus);
    const ag = (n, sexe, plus) => Object.assign({ id: 'l' + n, sexe, eid: '2500000012' + n, sanitaire: [], mouvements: [{ id: 'n' + n, type: 'Entrée', cause: 'Naissance', date: '2026-11-10' }] }, plus);
    const mb = (n, lambs) => ({ agnelages: [{ id: 'mb' + n, date: '2026-11-10', campagne: 2026, codeRepro: 'MN', lambs }] });
    DB.campagneDebut = 2026; DB.campagneInitialisee = true; DB.campagneDateDebut = '2026-10-01'; DB.campagneDateFin = '2027-09-30'; DB.campagneDateDemarrage = '2026-10-01';
    DB.exploitation = Object.assign(DB.exploitation || {}, { nom: 'GAEC du Test', typeSuivi: 'cls', indicatifMarquage: '000012' });
    DB.acheteurs = ['Acheteur C']; DB.causesMortalite = ['Accident']; DB.causesMortaliteAgneaux = ['Diarrhée']; DB.laitTank = []; DB.lots = []; DB.intervenants = [];
    DB.vaccins = ['Vaccin X']; DB.produitsInfo = { 'Vaccin X': { delaiLait: 0, delaiViande: 0 } };
    delete DB.traitementsCollectifs; DB.mouvementsCollectifs = [];
    const delai = { id: 'so1', date: '2026-12-26', type: 'Traitement', produit: 'Produit A', dureeJours: 1, delaiLaitJours: 5, delaiViandeJours: 10 };
    DB.brebis = [f('53001', mb(1, [ag('71001', 'Mâle')])), f('53002', mb(2, [ag('71002', 'Mâle'), ag('71003', 'Femelle')])), f('53003'), f('53004', { sanitaire: [delai] }),
      f('53005', mb(5, [{ id: 'l5', sexe: 'Mâle', eid: '' }])), f('53006', mb(6, [ag('66001', 'Femelle', { triStatut: 'gardée' })]))];
    DB.beliers = [f('43001', { statut: 'actif' }), f('43002', { statut: 'actif' })];
    DB.agnelles = [f('66001', { origine: 'née', dateSevrage: '2026-12-20' }), f('66002', { origine: 'achetée' }), f('66003', { origine: 'achetée' })];
    DB.registre = { brebis: {}, beliers: {}, agnelles: {} };
    document.querySelectorAll('.sheet-overlay,.modal-overlay,.tri-snack').forEach(x => x.remove());
    carnetSanitaireEtat = null; carnetDernierLot = null; mvPcEtat = null; mvMobNouveau = null; saveData(DB);
    window.__avant = JSON.stringify(DB);
  });
  const clic = async s => { await p.waitForTimeout(30); await p.evaluate(s => { document.querySelectorAll('.un-appui').forEach(x => x.classList.remove('un-appui')); document.querySelector(s).click(); }, s); await p.waitForTimeout(90); };
  const dater = (s, d) => p.evaluate(([s, d]) => { const e = document.querySelector(s); e.value = d; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, [s, d]);
  const vu = () => p.evaluate(() => { const t = s => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ') : ''; }; return { q: t('#question-charte'), rouge: t('#qc-alerte'), s: t('.sup-snack') }; });
  const intact = async m => eq(await p.evaluate(() => { if (JSON.stringify(DB) === window.__avant) return 'exact'; const a = JSON.parse(window.__avant); return Object.keys({ ...a, ...DB }).filter(k => JSON.stringify(a[k]) !== JSON.stringify(DB[k])).map(k => k + ' : ' + JSON.stringify(DB[k]).slice(0, 700)); }), 'exact', nom + ' · ' + m);
  const stocke = m => p.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem(DB_KEY)).brebis) === JSON.stringify(DB.brebis)).then(x => check(x, nom + ' · ' + m + ' : enregistré sur l\'appareil'));
  const traite = () => p.evaluate(() => situationTraiteCampagne(DB.brebis[0], DB.campagneDebut).groupe || JSON.stringify(situationTraiteCampagne(DB.brebis[0], DB.campagneDebut)));
  // le geste, puis ce qui est écrit, puis « Annuler » = exactement la base d'avant
  const geste = async (m, ouvrir, bouton, attendu, lire, apres) => {
    await base(); await ouvrir(); await p.evaluate(() => { window.__avant = JSON.stringify(DB); }); const b0 = boites, av = await lire(); await clic(bouton); let v = await vu();
    if (attendu.question) {
      check(attendu.question.test(v.q), nom + ' · ' + m + ' : question : ' + v.q); check(!attendu.rouge === !v.rouge && (!attendu.rouge || attendu.rouge.test(v.rouge)), nom + ' · ' + m + ' : alerte rouge : ' + v.rouge); await intact(m + ' : rien avant la réponse');
      await clic('#qc-oui'); v = await vu();
    }
    eq([v.q, boites - b0], ['', 0], nom + ' · ' + m + ' : ' + (attendu.question ? 'une seule question' : 'aucune question'));
    eq(await lire(), apres, nom + ' · ' + m + ' : enregistré'); await stocke(m);
    check(attendu.bandeau.test(v.s) && /Annuler/.test(v.s), nom + ' · ' + m + ' : bandeau : ' + v.s);
    await clic('#sup-snack-annuler'); await intact(m + ' : Annuler remet tout'); eq(await lire(), av, nom + ' · ' + m + ' : comme avant'); await stocke(m + ', annulé'); eq(boites - b0, 0, nom + ' · ' + m + ' : jamais de boîte native');
  };
  const agneau = () => p.evaluate(() => { const l = DB.brebis[0].agnelages[0].lambs[0]; return [l.statutFinal || '', l.mouvements.length]; });
  const chip = s => p.evaluate(s => document.querySelector(s).click(), s);
  // ---- 1. Un agneau : Vendu / Mort, puis mouvement ; la mère redevient allaitante
  const t0 = (await base(), await traite());
  for (const type of ['vendu', 'mort']) await geste('agneau ' + type, async () => { await p.evaluate(t => { currentSheepId = 'f53001'; render('detail', 'f53001'); showLambSortieModal(DB.brebis[0].agnelages[0].lambs[0], t, () => render('detail', 'f53001')); }, type); if (type === 'vendu') await chip('#lambsortie-acheteur-list .chip'); },
    '#lambsortie-confirm', { bandeau: /Agneau n°71001 · (Vente|Mort)/ }, agneau, [type, 2]);
  await base(); await p.evaluate(() => { showLambSortieModal(DB.brebis[0].agnelages[0].lambs[0], 'vendu', () => {}); }); await chip('#lambsortie-acheteur-list .chip'); await clic('#lambsortie-confirm'); check(await traite() !== t0, nom + ' · agneau vendu : la mère n\'est plus allaitante'); await clic('#sup-snack-annuler'); eq(await traite(), t0, nom + ' · agneau remis : la mère est de nouveau allaitante');
  await geste('agneau, mouvement', async () => { await p.evaluate(() => { currentAgneauEid = '250000001271001'; editAgneauContext = null; render('add-mouvement-agneau'); }); await chip('.type-opt[data-val="Mort"]'); }, '#btn-save-mouvement', { bandeau: /Agneau n°71001 · Mort/ }, agneau, ['mort', 2]);
  // ---- 2. Brebis et bélier
  const fiche = (col, i) => () => p.evaluate(([c, i]) => [DB[c][i].statut, DB[c][i].mouvements.length], [col, i]);
  const mvt = (id, type) => async () => { await p.evaluate(id => { currentSheepId = id; editContext = null; render('add-mouvement', id); }, id); await chip('.type-opt[data-val="' + type + '"]'); if (/^Vente/.test(type)) await chip('#acheteur-list .chip'); };
  await geste('brebis morte', mvt('f53003', 'Mort'), '#btn-save-mouvement', { bandeau: /Brebis n°53003 · Mort/ }, fiche('brebis', 2), ['morte', 2]);
  await geste('bélier vendu', async () => { await p.evaluate(() => { currentBelierId = 'f43001'; editBelierContext = null; render('add-mouvement-belier'); }); await chip('.type-opt[data-val="Vente"]'); await chip('#acheteur-list .chip'); }, '#btn-save-mouvement', { bandeau: /Bélier n°43001 · Vente/ }, fiche('beliers', 0), ['vendu', 2]);
  // délai d'attente viande, date douteuse : une question, même pour une seule brebis
  await geste('brebis sous délai', mvt('f53004', 'Vente'), '#btn-save-mouvement', { question: /Délai d'attente viande.*Enregistrer quand même \?/, rouge: /53004 \(possible dès le 06\/01\/2027\)/, bandeau: /Brebis n°53004 · Vente/ }, fiche('brebis', 3), ['vendue', 2]);
  await geste('brebis, délai et date douteuse', async () => { await mvt('f53004', 'Autoconsommation')(); await dater('#f-date', '2026-12-29'); }, '#btn-save-mouvement', { question: /Date à vérifier.*postérieure à aujourd'hui/, rouge: /53004/, bandeau: /Autoconsommation/ }, fiche('brebis', 3), ['autoconsommée', 2]);
  // ---- 3. Agnelle : « Vendre » et mouvement ; rien n'est écrit sur l'agneau chez sa mère
  const agnelle = () => p.evaluate(() => [DB.agnelles.map(a => a.id), Object.keys(DB.registre.agnelles).length, DB.brebis[5].agnelages[0].lambs[0].statutFinal || '']);
  await geste('agnelle, Vendre', async () => { await p.evaluate(() => { agnelleDetailOrigin = 'agnelles'; currentAgnelleId = 'f66001'; render('agnelle-detail'); showVendreAgnelleModal(DB.agnelles[0], () => render('agnelles')); }); await chip('#vendre-acheteur-list .chip'); }, '#vendre-confirm', { bandeau: /Agnelle n°66001 · Vente/ }, agnelle, [['f66002', 'f66003'], 1, '']);
  await geste('agnelle morte', async () => { await p.evaluate(() => { agnelleDetailOrigin = 'agnelles'; currentAgnelleId = 'f66001'; editAgnelleContext = null; render('add-mouvement-agnelle'); }); await chip('.type-opt[data-val="Mort"]'); }, '#btn-save-mouvement', { bandeau: /Agnelle n°66001 · Mort/ }, agnelle, [['f66002', 'f66003'], 1, '']);
  // ---- 4. Mouvements d'animaux : un seul, puis un lot
  const pre = pc ? 'mv' : 'mn';
  const lot = (cat, type, ids, plus) => () => p.evaluate(([pc, cat, type, ids, plus]) => {
    if (pc) mvPcEtat = mvPcEtatInitial(); else render('mouvement-groupe');
    const E = pc ? mvPcEtat : mvMobNouveau; E.categorie = cat; E.type = type; if (/^Vente/.test(type)) E.acheteur = 'Acheteur C'; Object.assign(E, plus); ids.forEach(i => E.selections[cat].add(i)); if (pc) render('inventaire'); else renderNouveauMouvementMobile(); }, [pc, cat, type, ids, plus || {}]);
  const agneaux = () => p.evaluate(() => [...DB.brebis[0].agnelages[0].lambs, ...DB.brebis[1].agnelages[0].lambs].map(l => l.statutFinal || '').concat(DB.mouvementsCollectifs.length));
  const eids = ['250000001271001', '250000001271002', '250000001271003'];
  await geste('un agneau par Mouvements', lot('agneaux', 'Vente', eids.slice(0, 1)), '#' + pre + '-valider', { bandeau: /Agneau n°71001 · Vente/ }, agneaux, ['vendu', '', '', 1]);
  await geste('3 agneaux vendus', lot('agneaux', 'Vente', eids, { date: '2026-12-17' }), '#' + pre + '-valider', { question: /Vendre 3 agneaux à Acheteur C le 17\/12\/2026 \?/, bandeau: /3 agneaux · Vente/ }, agneaux, ['vendu', 'vendu', 'vendu', 1]);
  await geste('2 brebis mortes', lot('brebis', 'Mort', ['f53002', 'f53003'], { cause: 'Accident' }), '#' + pre + '-valider', { question: /Enregistrer la mort de 2 brebis le 27\/12\/2026 \(Accident\) \?/, bandeau: /2 brebis · Mort/ }, fiche('brebis', 2), ['morte', 2]);
  await geste('2 brebis, une sous délai', lot('brebis', 'Vente', ['f53003', 'f53004']), '#' + pre + '-valider', { question: /Vendre 2 brebis à Acheteur C le 27\/12\/2026 quand même \?/, rouge: /53004/, bandeau: /2 brebis · Vente/ }, fiche('brebis', 3), ['vendue', 2]);
  await geste('2 agnelles vendues', lot('agnelles', 'Vente', ['f66001', 'f66003']), '#' + pre + '-valider', { question: /Vendre 2 agnelles à Acheteur C/, bandeau: /2 agnelles · Vente/ }, agnelle, [['f66002'], 2, '']);
  await base(); await lot('agneaux', 'Vente', eids)(); await clic('#' + pre + '-valider'); await clic('#qc-non'); await intact('lot, « Revenir » n\'écrit rien');
  // une saisie arrivée d'un autre appareil pendant les 6 s reste
  await base(); await mvt('f53003', 'Mort')(); await clic('#btn-save-mouvement'); await p.evaluate(() => { DB.brebis[2].mouvements.push({ id: 'arrive', type: 'Entrée', cause: 'Retour', date: '2026-12-01' }); }); await clic('#sup-snack-annuler');
  eq(await p.evaluate(() => [DB.brebis[2].statut, DB.brebis[2].mouvements.map(m => m.id)]), ['active', ['e53003', 'arrive']], nom + ' · saisie arrivée entre-temps gardée');
  // ---- 5. Soin du Carnet
  const soin = (date, cles) => () => p.evaluate(([d, cles]) => { carnetOnglet = 'nouveau'; carnetSanitaireEtat = Object.assign(carnetEtatInitial(), { type: 'Vaccin', produit: 'Vaccin X', dose: '2', voie: 'Sous-cutanée', dureeJours: '1', delaiLait: '0', delaiViande: '0', faitPar: 'Intervenant A', dateDebut: d, ecran: 2 }); render('sanitaire');
    const tous = animauxEligiblesCarnet(); cles.forEach(c => carnetSanitaireEtat.selection.add(c === 'sansn' ? tous.find(a => a.sansNumero).eid : c)); }, [date, cles]);
  const soins = () => p.evaluate(() => [DB.brebis[2].sanitaire.length, (DB.brebis[4].agnelages[0].lambs[0].sanitaire || []).length, (DB.traitementsCollectifs || []).length, DB.intervenants.length]);
  await geste('soin, une brebis', soin('2026-12-27', ['250000001253003']), '#cs-enregistrer', { bandeau: /Vaccin X · n°53003/ }, soins, [1, 0, 0, 1]);
  await geste('soin, un agneau sans n°', soin('2026-12-27', ['sansn']), '#cs-enregistrer', { bandeau: /Vaccin X · Mâle de n°53005/ }, soins, [0, 1, 0, 1]);
  await geste('soin collectif', soin('2026-12-27', ['250000001253003', 'sansn']), '#cs-enregistrer', { question: /Enregistrer « Vaccin X » pour 2 animaux le 27\/12\/2026 \?/, bandeau: /Vaccin X · 2 animaux/ }, soins, [1, 1, 1, 1]);
  await geste('soin collectif à une date future', soin('2026-12-30', ['250000001253003', 'sansn']), '#cs-enregistrer', { question: /Date à vérifier.*postérieure à aujourd'hui.*pour 2 animaux le 30\/12\/2026 quand même \?/, bandeau: /2 animaux/ }, soins, [1, 1, 1, 1]);
  await base(); await soin('2026-12-30', ['250000001253003'])(); await clic('#cs-enregistrer'); check(/Date à vérifier/.test((await vu()).q), nom + ' · soin futur, une brebis : question'); await clic('#qc-non'); eq([await soins(), await p.evaluate(() => !!document.querySelector('#cs-suivant'))], [[0, 0, 0, 0], true], nom + ' · « Corriger la date » : rien d\'écrit, retour à la date');
  check(!err.length, nom + ' : aucune erreur : ' + err.join(' | '));
  await p.context().close();
  console.log('OK ' + nom);
}
await b.close();
console.log('test_confirmer_annuler : OK');
