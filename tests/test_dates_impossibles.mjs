/* Dates impossibles ou douteuses à la saisie (lot 4, 27/12). REFUS : vente ou mort dans le futur, mort sans date, sortie d'un agneau avant sa naissance.
   QUESTION « … quand même ? » (jamais un blocage) : autre sortie dans le futur, sortie d'une brebis avant sa mise bas, mise bas dans le futur, hors campagne ou
   sur une brebis sortie, soin dans le futur ou vieux de plus d'un an, relevé du tank dans le futur. La date du jour est déjà remplie partout ; jamais deux
   questions de suite (la confirmation habituelle de l'écran est dans la même question). Vrais écrans, PC et mobile. Échoue avec le code d'avant. */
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
    const f = (n, plus) => Object.assign({ id: 'b' + n, eid: '2500000012' + n, statut: 'active', createdAt: 1, dateEntree: '2024-01-01', echographies: [], agnelages: [], sanitaire: [], notes: [], modesRepro: [], controleLaitier: [], mouvements: [{ id: 'm' + n, type: 'Entrée', cause: 'Achat', date: '2024-01-01' }] }, plus);
    DB.campagneDebut = 2026; DB.campagneInitialisee = true; DB.campagneDateDebut = '2026-10-01'; DB.campagneDateFin = '2027-09-30'; DB.campagneDateDemarrage = '2026-10-01';
    DB.exploitation = Object.assign(DB.exploitation || {}, { nom: 'GAEC du Test', typeSuivi: 'cls', indicatifMarquage: '000012' });
    DB.acheteurs = ['Acheteur C']; DB.causesMortalite = ['Accident']; DB.laitTank = []; DB.lots = []; DB.registre = { brebis: {}, beliers: {}, agnelles: {} }; DB.traitementsCollectifs = []; DB.mouvementsCollectifs = [];
    const agneau = { id: 'ag1', sexe: 'Mâle', eid: '250000001270001', sanitaire: [], mouvements: [{ id: 'na1', type: 'Entrée', cause: 'Naissance', date: '2026-12-10' }] };
    DB.brebis = [f('53001', { agnelages: [{ id: 'mb1', date: '2026-12-10', campagne: 2026, codeRepro: 'MN', lambs: [agneau] }] }), f('53002'), f('53003', { statut: 'morte', mouvements: [{ id: 'e3', type: 'Entrée', cause: 'Achat', date: '2024-01-01' }, { id: 's3', type: 'Mort', cause: 'Accident', date: '2026-11-20' }] }), f('53004')];
    DB.beliers = []; DB.agnelles = [f('66001', { id: 'g1', origine: 'achetée' })];
    document.querySelectorAll('.sheet-overlay,.modal-overlay').forEach(x => x.remove()); saveData(DB);
  });
  const etat = () => p.evaluate(() => { const v = s => { const e = document.querySelector(s); return e && !e.classList.contains('hidden') ? e.innerText.replace(/\s+/g, ' ') : ''; };
    return { erreur: ['#err', '#lambsortie-err', '#vendre-err', '#mv-erreurs', '#mn-erreurs', '#lait-err', '#pc-rel-err'].map(v).join(''), question: v('#question-charte') }; });
  const clic = async s => { await p.waitForTimeout(30); await p.evaluate(s => { document.querySelectorAll('.un-appui').forEach(x => x.classList.remove('un-appui')); document.querySelector(s).click(); }, s); await p.waitForTimeout(60); return etat(); };
  const dater = (s, d) => p.evaluate(([s, d]) => { const e = document.querySelector(s); e.value = d; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, [s, d]);
  const brebis = i => p.evaluate(i => [DB.brebis[i].statut, DB.brebis[i].mouvements.length], i);
  // question posée : rien d'écrit avant la réponse ; « Corriger » n'écrit rien ; « Enregistrer avec cette date » écrit
  const question = async (r, motif, lire, avant, apres, bouton, m) => {
    check(motif.test(r.question) && /(Enregistrer|le \d\d\/\d\d\/\d{4}.*) quand même \?/.test(r.question), nom + ' · ' + m + ' : question : ' + JSON.stringify(r)); eq(await lire(), avant, nom + ' · ' + m + ' : rien avant la réponse');
    const b0 = boites; await clic('#qc-non'); eq(await lire(), avant, nom + ' · ' + m + ' : « Corriger la date » n\'écrit rien');
    r = await clic(bouton); check(!!r.question, nom + ' · ' + m + ' : question reposée'); await clic('#qc-oui'); await p.waitForTimeout(120); eq([boites - b0, (await etat()).question], [0, ''], nom + ' · ' + m + ' : une seule question'); eq(await lire(), apres, nom + ' · ' + m + ' : « Enregistrer avec cette date » enregistre');
  };
  const dateJour = async (s, m) => eq(await p.evaluate(s => document.querySelector(s).value, s), '2026-12-27', nom + ' · ' + m + ' : date du jour déjà remplie');
  // ---- 1. Mouvement individuel d'une brebis
  const ouvrirMvt = async (id, type) => { await base(); await p.evaluate(id => { currentSheepId = id; editContext = null; render('add-mouvement', id); }, id); await p.evaluate(t => document.querySelector('.type-opt[data-val="' + t + '"]').click(), type); if (/^Vente/.test(type)) await p.evaluate(() => document.querySelector('#acheteur-list .chip').click()); };
  for (const type of ['Vente', 'Vente reproduction', 'Mort']) {
    await ouvrirMvt('b53002', type); await dateJour('#f-date', type);
    for (const [d, motif] of [['2026-12-28', /ne peut pas être dans le futur/], ['', /Choisissez une date/]]) { await dater('#f-date', d); const r = await clic('#btn-save-mouvement'); check(motif.test(r.erreur) && !r.question, nom + ' · ' + type + ' « ' + d + ' » refusée : ' + JSON.stringify(r)); eq(await brebis(1), ['active', 1], nom + ' · ' + type + ' refusée : rien d\'écrit'); }
  }
  await dater('#f-date', '2026-12-27'); await clic('#btn-save-mouvement'); await p.waitForTimeout(100); eq(await brebis(1), ['morte', 2], nom + ' · mort du jour : enregistrée, sans question');
  await ouvrirMvt('b53002', 'Autoconsommation'); await dater('#f-date', '2026-12-30');
  await question(await clic('#btn-save-mouvement'), /postérieure à aujourd'hui/, () => brebis(1), ['active', 1], ['autoconsommée', 2], '#btn-save-mouvement', 'autoconsommation future');
  await ouvrirMvt('b53001', 'Mort'); await dater('#f-date', '2026-12-05');
  await question(await clic('#btn-save-mouvement'), /Mise bas enregistrée après cette sortie .*10\/12\/2026/, () => brebis(0), ['active', 1], ['morte', 2], '#btn-save-mouvement', 'mort avant la mise bas');
  // ---- 2. Agneau : vendu / mort, puis mouvement de sa fiche
  const agneau = () => p.evaluate(() => { const l = DB.brebis[0].agnelages[0].lambs[0]; return [l.statutFinal || '', l.mouvements.length]; });
  for (const type of ['vendu', 'mort']) {
    await base(); await p.evaluate(t => { render('home'); showLambSortieModal(DB.brebis[0].agnelages[0].lambs[0], t, () => {}); }, type); if (type === 'vendu') await p.evaluate(() => document.querySelector('#lambsortie-acheteur-list .chip').click()); await dateJour('#lambsortie-date', 'agneau ' + type);
    for (const [d, motif] of [['2026-12-28', /futur/], ['2026-12-09', /antérieure à la naissance \(10\/12\/2026\)/], ['', /Choisissez une date/]]) { await dater('#lambsortie-date', d); const r = await clic('#lambsortie-confirm'); check(motif.test(r.erreur), nom + ' · agneau ' + type + ' « ' + d + ' » refusé : ' + JSON.stringify(r)); }
    eq(await agneau(), ['', 1], nom + ' · agneau ' + type + ' refusé : rien d\'écrit');
    await dater('#lambsortie-date', '2026-12-10'); await clic('#lambsortie-confirm'); await p.waitForTimeout(100); eq(await agneau(), [type, 2], nom + ' · agneau ' + type + ' le jour de sa naissance : enregistré');
  }
  // ---- 3. Agnelle : Vendre
  await base(); await p.evaluate(() => { showVendreAgnelleModal(DB.agnelles[0], () => {}); document.querySelector('#vendre-acheteur-list .chip').click(); }); await dateJour('#vendre-date', 'vendre une agnelle'); await dater('#vendre-date', '2027-01-02');
  { const r = await clic('#vendre-confirm'); check(/futur/.test(r.erreur), nom + ' · agnelle vendue dans le futur : refusée : ' + JSON.stringify(r)); eq(await p.evaluate(() => DB.agnelles.length), 1, nom + ' · agnelle toujours là'); }
  const nbAgnelles = () => p.evaluate(() => DB.agnelles.length);
  await base(); await p.evaluate(() => { currentAgnelleId = 'g1'; editAgnelleContext = null; render('add-mouvement-agnelle'); }); await p.evaluate(() => document.querySelector('.type-opt[data-val="Perte"]').click()); await dateJour('#f-date', 'agnelle'); await dater('#f-date', '2027-01-02');
  await question(await clic('#btn-save-mouvement'), /postérieure à aujourd'hui/, nbAgnelles, 1, 0, '#btn-save-mouvement', 'agnelle, perte future');
  // ---- 4. Mouvement collectif
  const pre = pc ? 'mv' : 'mn';
  const collectif = async (type, date, ids) => { await base(); await p.evaluate(([pc, type, date, ids]) => {
    if (!pc) render('mouvement-groupe'); else mvPcEtat = mvPcEtatInitial();
    const E = pc ? mvPcEtat : mvMobNouveau; E.type = type; E.date = date; E.cause = 'Accident'; ids.forEach(i => E.selections.brebis.add(i)); if (pc) render('inventaire'); else renderNouveauMouvementMobile(); }, [pc, type, date, ids]); };
  await base(); await p.evaluate(pc => { if (pc) mvPcEtat = null; render(pc ? 'inventaire' : 'mouvement-groupe'); }, pc); await dateJour('#' + pre + '-date', 'collectif');
  await collectif('Mort', '2027-01-05', ['b53002', 'b53004']);
  { const r = await clic('#' + pre + '-valider'); check(/futur/.test(r.erreur) && !r.question, nom + ' · collectif, mort future refusée : ' + JSON.stringify(r)); eq([await brebis(1), await brebis(3)], [['active', 1], ['active', 1]], nom + ' · collectif refusé : rien d\'écrit'); }
  await collectif('Mort', '2026-12-05', ['b53001', 'b53002']);
  await question(await clic('#' + pre + '-valider'), /Mise bas enregistrée après.*2 brebis/, async () => [await brebis(0), await brebis(1)], [['active', 1], ['active', 1]], [['morte', 2], ['morte', 2]], '#' + pre + '-valider', 'collectif, mort avant la mise bas');
  // ---- 5. Mise bas depuis la fiche
  const nbMb = i => p.evaluate(i => DB.brebis[i].agnelages.map(a => a.date), i);
  const fiche = async id => { await base(); await p.evaluate(id => { currentSheepId = id; editContext = null; render('add-agnelage', id); }, id); await p.evaluate(() => { const s = document.querySelector('#lamb-list [data-val="Mâle"]'); if (s) s.click(); }); };
  const poser = async d => { await dater('#f-date', d); await p.evaluate(() => { const q = document.querySelector('.repro-question-btn'); if (q) q.click(); document.querySelectorAll('.eid-input').forEach(e => { e.value = ''; e.dispatchEvent(new Event('input')); }); }); };
  for (const [d, motif] of [['2027-01-03', /postérieure à aujourd'hui/], ['2019-11-05', /hors de la campagne 2027/]]) {
    await fiche('b53002'); await poser(d);
    await question(await clic('#btn-save-agnelage'), motif, () => nbMb(1), [], [d], '#btn-save-agnelage', 'mise bas du ' + d);
  }
  await fiche('b53002'); await dateJour('#f-date', 'mise bas');
  // agneau avec un soin retiré ET date douteuse : un seul message, puis enregistré
  await base(); await p.evaluate(() => { const s = DB.brebis[0]; s.agnelages[0].lambs[0].sanitaire = [{ id: 'so', date: '2026-12-11', type: 'Vaccin', produit: 'X' }]; saveData(DB); currentSheepId = s.id; editItem('agnelages', 0); });
  if (await p.evaluate(() => !!document.querySelector('#f-date'))) { await dater('#f-date', '2027-01-03'); await p.evaluate(() => document.querySelector('.sexe-opt[data-id="1"][data-val="Mort-né"]').click()); const b0 = boites; let r = await clic('#btn-save-agnelage');
    const t = await p.evaluate(() => document.getElementById('agnelage-pertes').innerText); check(/effacés/.test(t) && /postérieure à aujourd'hui/.test(t) && !r.question, nom + ' · saisies effacées et date future : un seul message : ' + t + JSON.stringify(r));
    r = await clic('#btn-pertes-confirmer'); eq([r.question, boites - b0, await nbMb(0)], ['', 0, ['2027-01-03']], nom + ' · saisies effacées et date future : enregistré sans 2e question'); } else throw new Error('FAIL: formulaire de la mise bas introuvable');
  await fiche('b53003'); await poser('2026-12-01');
  await question(await clic('#btn-save-agnelage'), /sortie du troupeau le 20\/11\/2026 \(Mort\)/, () => nbMb(2), [], ['2026-12-01'], '#btn-save-agnelage', 'mise bas sur une brebis morte');
  await fiche('b53002'); await poser('2026-12-01'); { const r = await clic('#btn-save-agnelage'); check(!r.question && !r.erreur, nom + ' · mise bas normale : aucune question : ' + JSON.stringify(r)); eq(await nbMb(1), ['2026-12-01'], nom + ' · mise bas normale enregistrée'); }
  eq(await p.evaluate(() => [doutesDateMiseBas(DB.brebis[3], '2026-10-01', 2026), doutesDateMiseBas(DB.brebis[3], '2025-11-01', 2025), doutesDateMiseBas(DB.brebis[3], '2026-09-30', 2026).map(x => x.code)]), [[], [], ['hors-campagne']], nom + ' · bornes de la campagne');
  // ---- 6. Soin (Carnet) : création et modification
  const soin = async d => { await base(); await p.evaluate(d => { DB.vaccins = ['Vaccin X']; DB.produitsInfo = Object.assign(DB.produitsInfo || {}, { 'Vaccin X': { delaiLait: 0, delaiViande: 0 } }); carnetSanitaireEtat = Object.assign(carnetEtatInitial(), { type: 'Vaccin', produit: 'Vaccin X', dose: '2', voie: VOIES_ADMINISTRATION_TEST(), dureeJours: '1', delaiLait: '0', delaiViande: '0', faitPar: 'Éleveur', dateDebut: d }); render('sanitaire'); }, d); };
  await p.evaluate(() => { window.VOIES_ADMINISTRATION_TEST = () => 'Sous-cutanée'; });
  const ecran = () => p.evaluate(() => carnetSanitaireEtat.ecran);
  const nbSoins = () => p.evaluate(() => DB.brebis[1].sanitaire.length);
  for (const [d, motif] of [['2031-01-01', /postérieure à aujourd'hui.*délai d'attente/], ['2015-03-02', /il y a plus d'un an/]]) {   // une seule question en tout : à l'enregistrement
    const pret = async () => { await soin(d); const r = await clic('#cs-suivant'); check(!r.question, nom + ' · soin du ' + d + ' : pas de question à la 1re étape'); eq(await ecran(), 2, nom + ' · soin : étape suivante'); await p.evaluate(() => { carnetSanitaireEtat.selection.add(DB.brebis[1].eid); ecranCarnetAnimaux(); }); return clic('#cs-enregistrer'); };
    let r = await pret(); const b0 = boites; check(motif.test(r.question) && /Enregistrer quand même \?/.test(r.question), nom + ' · soin du ' + d + ' : question : ' + r.question); eq(await nbSoins(), 0, nom + ' · soin : rien avant la réponse');
    await clic('#qc-non'); eq([await nbSoins(), await ecran()], [0, 1], nom + ' · « Corriger la date » : rien d\'écrit, retour à la date');
    r = await pret(); await clic('#qc-oui'); await p.waitForTimeout(120); eq([await nbSoins(), (await etat()).question, boites - b0], [1, '', 0], nom + ' · soin du ' + d + ' : enregistré, une seule question');
  }
  await base(); await p.evaluate(() => { carnetSanitaireEtat = null; render('sanitaire'); }); eq(await p.evaluate(() => carnetSanitaireEtat.dateDebut), '2026-12-27', nom + ' · soin : date du jour déjà remplie');
  await soin('2026-01-15'); { const r = await clic('#cs-suivant'); check(!r.question, nom + ' · soin de janvier : aucune question'); eq(await ecran(), 2, nom + ' · soin de janvier : étape suivante'); }
  // ---- 7. Relevé du tank
  const tank = () => p.evaluate(() => DB.laitTank.map(l => [l.date, l.quantite]));
  await base(); await p.evaluate(() => { plOnglet = 'tank'; if (typeof plPcDate !== 'undefined') plPcDate = 'nouveau'; render('qualite'); });
  const champs = pc ? ['#pc-rel-date', '#pc-rel-qte', '#pc-rel-save'] : ['#f-lait-date', '#f-lait-qte', '#btn-save-lait'];
  const remplir = async d => { await dater(champs[0], d); await dater(champs[1], '412'); };
  await dateJour(champs[0], 'relevé du tank');
  await remplir('2026-12-29');
  await question(await clic(champs[2]), /postérieure à aujourd'hui/, tank, [], [['2026-12-29', 412]], champs[2], 'relevé du tank futur');
  await base(); await p.evaluate(() => { DB.laitTank = [{ date: '2026-12-29', quantite: 300 }]; saveData(DB); plPcDate = 'nouveau'; render('qualite'); }); await remplir('2026-12-29');
  await question(await clic(champs[2]), /postérieure à aujourd'hui.*existe déjà.*300 L.*sera remplacé/, tank, [['2026-12-29', 300]], [['2026-12-29', 412]], champs[2], 'relevé futur déjà saisi');
  await base(); await p.evaluate(() => { if (typeof plPcDate !== 'undefined') plPcDate = 'nouveau'; render('qualite'); }); await remplir('2026-12-26'); { const r = await clic(champs[2]); check(!r.question, nom + ' · relevé d\'hier : aucune question'); eq(await tank(), [['2026-12-26', 412]], nom + ' · relevé d\'hier enregistré'); }
  check(!err.length, nom + ' : aucune erreur : ' + err.join(' | '));
  await p.context().close();
}
await b.close();
console.log('test_dates_impossibles : OK');
