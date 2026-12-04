/* « Modifier l'agnelle » ne change JAMAIS l'EID (mobile et PC) : l'EID y est affiché en lecture seule, seuls la date, le père et la mère
   s'enregistrent ; seule « Corriger l'EID » le change, avec tous ses liens (lots, registre…) et le bandeau Annuler. « Corriger l'EID » : agnelle
   ACHETÉE sans historique seulement (agnelleSansHistorique) ; achetée avec un soin = ligne grise « Modification de l'EID impossible » ; née ici
   = rien (EID lié à sa mise bas, non modifiable). Échoue avec l'ancien code (le formulaire écrivait l'EID tapé sur la fiche, sans ses liens).
   Jeu synthétique. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const browser = await chromium.launch(LAUNCH);
const E1 = '250000045661001', E2 = '250000045661002', E3 = '250000045661003', NEUF = '250000045661099';
for (const pc of [false, true]) {
  const nom = pc ? 'PC' : 'mobile';
  const page = await (await browser.newContext({ viewport: pc ? { width: 1400, height: 950 } : { width: 390, height: 844 } })).newPage();
  await page.clock.setFixedTime(new Date('2026-12-10T09:00:00'));
  if (pc) await page.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
  const erreurs = []; page.on('pageerror', e => erreurs.push(e.message)); page.on('dialog', d => d.dismiss());
  await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);
  const r = await page.evaluate(({ E1, E2, E3, NEUF }) => {
    try { localStorage.clear(); } catch (e) { /* ignoré */ }
    DB = migrateData({}); DB.campagneDebut = 2026; DB.campagneInitialisee = true; DB.campagneDateDemarrage = '2026-10-01';
    DB.exploitation = Object.assign(DB.exploitation || {}, { indicatifMarquage: '000456' });
    const ag = (id, eid, origine, x) => Object.assign({ id, eid, origine, dateEntree: '2026-06-01', pere: '', mere: '', sanitaire: [], notes: [], modesRepro: [],
      mouvements: origine === 'achetée' ? [{ type: 'Entrée', cause: 'Achat', date: '2026-06-01' }] : [] }, x || {});
    DB.brebis = []; DB.beliers = [];
    DB.agnelles = [ag('gA', E1, 'achetée'), ag('gS', E2, 'achetée', { sanitaire: [{ id: 's1', type: 'Vaccin', produit: 'Vaccin A', date: '2026-07-01' }] }), ag('gN', E3, 'née')];
    DB.lots = [{ id: 'L1', nom: 'Lot essai', membres: [E1, E2] }];
    DB.registre = { brebis: {}, beliers: {}, agnelles: {} };
    saveData(DB);
    const o = {};
    // 1) Modifier l'agnelle achetée : on tente de changer l'EID (si un champ le permet), le père et la date
    editingAgnelleId = 'gA'; addAgnelleOrigin = 'agnelles-inventaire'; render('add-agnelle');
    const champ = document.getElementById('input-eid');
    o.champEidModifiable = !!champ;
    if (champ) { champ.value = NEUF; champ.dispatchEvent(new Event('input')); }
    o.eidAffiche = (document.getElementById('agnelle-eid-fixe') || {}).textContent || '';
    document.getElementById('f-date').value = '2026-06-15';
    document.getElementById('f-pere').value = 'Bélier X';
    document.getElementById('btn-save-agnelle').click();
    const a = DB.agnelles.find(x => x.id === 'gA');
    o.apresModifier = { eid: a.eid, date: a.dateEntree, pere: a.pere, lot: DB.lots[0].membres.slice() };
    // 2) Boutons « Corriger l'EID » selon l'agnelle
    const corriger = id => { currentAgnelleId = id; ficheAgnelleTab = 'ident'; ficheAgnelleTabId = id; agnelleDetailOrigin = 'agnelles-inventaire'; render('agnelle-detail');
      return { bouton: !!document.getElementById('btn-corriger-eid-agnelle'), impossible: /Modification du n° officiel impossible/.test(document.getElementById('app').innerHTML) }; };
    o.gA = corriger('gA'); o.gS = corriger('gS'); o.gN = corriger('gN');
    // 3) Corriger l'EID de gA : fiche ET lot mis à jour, Annuler remet tout
    corriger('gA');
    if (!document.getElementById('btn-corriger-eid-agnelle')) return o;
    document.getElementById('btn-corriger-eid-agnelle').click();
    const i = document.getElementById('ce-eid'); i.value = NEUF; i.dispatchEvent(new Event('input'));
    document.getElementById('ce-save').click();
    o.apresCorriger = { eid: DB.agnelles.find(x => x.id === 'gA').eid, lot: DB.lots[0].membres.slice() };
    const annuler = [...document.querySelectorAll('button')].find(b => /Annuler/.test(b.textContent) && b.closest('.tri-snack, .snack, [class*="snack"]'));
    if (annuler) annuler.click();
    o.apresAnnuler = { eid: DB.agnelles.find(x => x.id === 'gA').eid, lot: DB.lots[0].membres.slice() };
    return o;
  }, { E1, E2, E3, NEUF });
  check(!r.champEidModifiable, nom + ' : « Modifier l\'agnelle » ne propose plus de champ EID');
  check(r.eidAffiche.includes('FR 000456 61001'), nom + ' : n° officiel affiché en lecture seule : ' + r.eidAffiche);
  check(r.apresModifier.eid === E1, nom + ' : « Modifier l\'agnelle » n\'a pas changé l\'EID : ' + r.apresModifier.eid);
  check(r.apresModifier.date === '2026-06-15' && r.apresModifier.pere === 'Bélier X', nom + ' : date et père enregistrés : ' + JSON.stringify(r.apresModifier));
  check(JSON.stringify(r.apresModifier.lot) === JSON.stringify([E1, E2]), nom + ' : lot inchangé');
  check(r.gA.bouton && !r.gA.impossible, nom + ' : agnelle achetée sans historique : « Corriger l\'EID » proposé');
  check(!r.gS.bouton && r.gS.impossible, nom + ' : agnelle achetée avec un soin : ligne « Modification du n° officiel impossible »');
  check(!r.gN.bouton && !r.gN.impossible, nom + ' : agnelle née ici : rien (EID lié à sa mise bas)');
  check(r.apresCorriger && r.apresCorriger.eid === NEUF && JSON.stringify(r.apresCorriger.lot) === JSON.stringify([NEUF, E2]), nom + ' : « Corriger l\'EID » change la fiche et le lot : ' + JSON.stringify(r.apresCorriger));
  check(r.apresAnnuler.eid === E1 && JSON.stringify(r.apresAnnuler.lot) === JSON.stringify([E1, E2]), nom + ' : Annuler remet l\'EID et le lot : ' + JSON.stringify(r.apresAnnuler));
  check(!erreurs.length, nom + ' : erreurs JS : ' + erreurs.slice(0, 3).join(' | '));
  console.log('OK ' + nom);
}
await browser.close();
console.log('test_agnelle_modifier_eid : OK');
