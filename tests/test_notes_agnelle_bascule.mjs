/* Notes d'une agnelle au changement de campagne (agnelle → brebis, executerChangementCampagne) : recopiées TELLES QUELLES (texte, catégorie,
   date, identifiant) sur la nouvelle fiche brebis, et une COPIE gardée sur l'entrée du registre des agnelles (champ `notes`), jamais affichée
   dans les documents du registre (écran, Excel, PDF). Modifier la note sur la fiche brebis ne touche pas l'archive. Agnelle sans note : aucun
   champ ajouté. Échoue avec l'ancien code (notes perdues à la bascule). Jeu synthétique. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const browser = await chromium.launch(LAUNCH);
for (const pc of [false, true]) {
  const nom = pc ? 'PC' : 'mobile';
  const page = await (await browser.newContext({ viewport: pc ? { width: 1400, height: 950 } : { width: 390, height: 844 } })).newPage();
  await page.clock.setFixedTime(new Date('2027-10-15T09:00:00'));
  if (pc) await page.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
  const erreurs = []; page.on('pageerror', e => erreurs.push(e.message)); page.on('dialog', d => d.accept());
  page.on('download', d => d.cancel().catch(() => {}));
  await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);
  const r = await page.evaluate(async () => {
    DB = migrateData({}); DB.campagneDebut = 2026; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true;
    DB.exploitation.campagneMoisDebut = 10; DB.exploitation.campagneJourDebut = 1;
    const notes = [{ id: 'n1', categorie: 'Santé', texte: 'Boite de la patte avant', date: '2027-03-02' }, { id: 'n2', categorie: null, texte: 'Très docile', date: '2027-05-10' }];
    DB.brebis = []; DB.beliers = []; DB.lots = []; DB.mouvementsCollectifs = []; DB.registre = { brebis: {}, beliers: {}, agnelles: {} };
    DB.agnelles = [
      { id: 'g1', eid: '250000045661001', origine: 'achetée', dateEntree: '2027-01-10', sanitaire: [], modesRepro: [], notes, mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2027-01-10' }] },
      { id: 'g2', eid: '250000045661002', origine: 'achetée', dateEntree: '2027-01-10', sanitaire: [], modesRepro: [], notes: [], mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2027-01-10' }] }];
    const attendu = JSON.stringify(notes);
    saveData(DB);
    const res = await executerChangementCampagne({ debut: '2027-10-01', fin: '2028-09-30' });
    const b1 = DB.brebis.find(b => b.eid === '250000045661001'), b2 = DB.brebis.find(b => b.eid === '250000045661002');
    const reg = DB.registre.agnelles['250000045661001'] || {};
    const o = { ok: res && res.ok, notesBrebis: JSON.stringify(b1 && b1.notes), attendu, archive: JSON.stringify(reg.notes), sansNote: b2 ? ('notes' in b2 ? JSON.stringify(b2.notes) : 'absent') : 'pas de brebis',
      archiveSansNote: 'notes' in (DB.registre.agnelles['250000045661002'] || {}) };
    // la fiche brebis et l'archive sont deux copies indépendantes
    if (b1 && b1.notes && reg.notes) { b1.notes[0].texte = 'modifiée'; o.archiveIntacte = reg.notes[0].texte === 'Boite de la patte avant'; }
    // jamais dans les documents du registre
    render('registre');
    o.registreEcran = /Boite de la patte avant|Très docile/.test(document.getElementById('app').innerText);
    return o;
  });
  check(r.ok, nom + ' : bascule réussie');
  check(r.notesBrebis === r.attendu, nom + ' : notes de l\'agnelle sur la fiche brebis, telles quelles : ' + r.notesBrebis);
  check(r.archive === r.attendu, nom + ' : copie des notes sur l\'entrée du registre des agnelles : ' + r.archive);
  check(r.sansNote === 'absent' && !r.archiveSansNote, nom + ' : agnelle sans note : aucun champ ajouté (' + r.sansNote + ')');
  check(r.archiveIntacte, nom + ' : modifier la note de la brebis ne touche pas l\'archive');
  check(!r.registreEcran, nom + ' : notes jamais affichées dans le registre');
  check(!erreurs.length, nom + ' : erreurs JS : ' + erreurs.slice(0, 3).join(' | '));
  console.log('OK ' + nom);
}
await browser.close();
console.log('test_notes_agnelle_bascule : OK');
