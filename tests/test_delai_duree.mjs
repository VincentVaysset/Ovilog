/* Délai d'attente d'un soin de plusieurs jours (27/12) : le délai, LAIT comme VIANDE, court à partir de la DERNIÈRE administration (date + durée − 1),
   en bio comme hors bio ; délai copié sur le soin d'abord (la fiche produit modifiée ou retirée ensuite ne change rien), sinon fiche produit.
   Mêmes dates dans la fonction, « Sous délai d'attente », Contrôle de lot, Accueil, fiches PC et mobile, et l'aperçu de la saisie.
   Échoue avec le code d'avant (lait hors bio : durée et délai copié ignorés ; bio sans copie : durée ignorée). Jeu synthétique (indicatif 000456). */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
const eq = (a, b, msg) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error('FAIL: ' + msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b)); };
const browser = await chromium.launch(LAUNCH);
async function ouvrir(bureau, bio, jour) {
  const page = await (await browser.newContext({ viewport: bureau ? { width: 1500, height: 1000 } : { width: 390, height: 844 } })).newPage();
  await page.clock.setFixedTime(new Date(jour + 'T09:00:00'));
  if (bureau) await page.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test' }; });
  page.on('pageerror', e => { throw new Error('PAGEERROR: ' + e.message); });
  page.on('dialog', d => d.accept());
  await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);
  await page.evaluate(bio => {
    DB = migrateData({}); saveData = () => true;
    DB.campagneDebut = 2026; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true; DB.exploitation.elevageBio = bio;
    DB.produits = { vaccins: [], antibiotiques: ['Antibio A', 'Antibio Zero'], antiparasitaires: [], antiinflammatoires: [], autres: [] };
    DB.produitsInfo = { 'Antibio A': { delaiAttente: 5, delaiLait: 5, delaiViande: 10 }, 'Antibio Zero': { delaiAttente: 0, delaiLait: 0, delaiViande: 0 } };
    const k = bio ? 2 : 1;
    const soin = (dureeJours, copie, produit) => Object.assign({ type: 'Traitement', sousType: 'Antibiotique', produit: produit || 'Antibio A', date: '2026-12-01', intervenant: 'Éleveur' },
      dureeJours ? { dureeJours } : {}, copie ? { bio, delaiLaitLegalJours: 5, delaiViandeLegalJours: 10, delaiLaitJours: 5 * k, delaiViandeJours: 10 * k } : {});
    const fiche = (n, sanitaire) => ({ id: 'b' + n, eid: '25000004566900' + n, statut: 'active', createdAt: 1, echographies: [], agnelages: [], sanitaire, notes: [], mouvements: [], modesRepro: [], controleLaitier: [], videDefinitive: [] });
    DB.brebis = [fiche(1, [soin(1, true)]), fiche(2, [soin(4, true)]), fiche(3, [soin(4, false)]), fiche(4, [soin(null, false)]), fiche(5, [soin(4, true, 'Produit retiré')]), fiche(6, [soin(3, false, 'Antibio Zero')])];
    DB.agnelles = []; DB.beliers = []; DB.lots = []; DB.registre = { brebis: {}, beliers: {}, agnelles: {} };
  }, bio);
  return page;
}
const dates = p => p.evaluate(() => DB.brebis.map(b => [delaiLaitDernierJourSoin(b.sanitaire[0]), delaiViandeDernierJourSoin(b.sanitaire[0])]));
const ATTENDU = {
  // [lait, viande] : 1 jour copié · 4 jours copiés · 4 jours sans copie (fiche produit) · sans durée ni copie · produit absent des fiches, copié · délai 0 (bio : 48 h)
  false: [['2026-12-06', '2026-12-11'], ['2026-12-09', '2026-12-14'], ['2026-12-09', '2026-12-14'], ['2026-12-06', '2026-12-11'], ['2026-12-09', '2026-12-14'], [null, null]],
  true: [['2026-12-11', '2026-12-21'], ['2026-12-14', '2026-12-24'], ['2026-12-14', '2026-12-24'], ['2026-12-11', '2026-12-21'], ['2026-12-14', '2026-12-24'], ['2026-12-05', '2026-12-05']]
};
for (const bureau of [false, true]) for (const bio of [false, true]) {
  const nom = (bureau ? 'PC' : 'mobile') + (bio ? ', bio' : ', hors bio');
  // 2e dernier jour d'attente du soin d'un seul jour déjà passé, soins de 4 jours encore en délai
  const jour = bio ? '2026-12-13' : '2026-12-08', fin = ATTENDU[bio][1][0], reprise = bio ? '15/12/2026' : '10/12/2026';
  const p = await ouvrir(bureau, bio, jour);
  eq(await dates(p), ATTENDU[bio], nom + ' : dernier jour de délai [lait, viande]');
  // aperçu de la saisie = même date
  eq(await p.evaluate(() => { const s = DB.brebis[1].sanitaire[0], d = calculerDatesSoin(s); return [d.repriseLait, d.venteDes]; }), await p.evaluate(() => { const s = DB.brebis[1].sanitaire[0]; return [addDaysToDateStr(delaiLaitDernierJourSoin(s), 1), addDaysToDateStr(delaiViandeDernierJourSoin(s), 1)]; }), nom + ' : aperçu de la saisie = date des écrans');
  // Contrôle de lot (traite) et « Sous délai d'attente »
  eq(await p.evaluate(() => sousDelaiBrebisRows().map(r => [r.sheepId, r.finDelai])), [['b2', fin], ['b3', fin], ['b5', fin]], nom + ' : Contrôle de lot, les traitements de 4 jours sont encore en délai');
  eq(await p.evaluate(() => sousDelaiParAnimal('brebis').map(g => [g.id, g.soins.filter(s => s.type === 'lait').map(s => s.finDelai)[0] || null]).sort()), [['b1', null], ['b2', fin], ['b3', fin], ['b4', null], ['b5', fin]], nom + ' : « Sous délai d\'attente », lait');
  // la fiche produit change ou disparaît : un soin qui porte sa copie ne bouge pas
  eq(await p.evaluate(() => { DB.produitsInfo['Antibio A'] = { delaiAttente: 0, delaiLait: 0, delaiViande: 0 }; const a = [delaiLaitDernierJourSoin(DB.brebis[1].sanitaire[0]), delaiViandeDernierJourSoin(DB.brebis[1].sanitaire[0])]; delete DB.produitsInfo['Antibio A']; const b = [delaiLaitDernierJourSoin(DB.brebis[1].sanitaire[0]), delaiViandeDernierJourSoin(DB.brebis[1].sanitaire[0])]; return [a, b]; }), [ATTENDU[bio][1], ATTENDU[bio][1]], nom + ' : fiche produit modifiée puis retirée, le soin garde ses dates');
  // fiche de la brebis
  const texte = await p.evaluate(bureau => { DB.produitsInfo['Antibio A'] = { delaiAttente: 5, delaiLait: 5, delaiViande: 10 }; ficheBrebisTab = 'sanit'; ficheBrebisTabSheepId = 'b2'; render('detail', 'b2'); return document.getElementById('app').textContent.replace(/\s+/g, ' '); }, bureau);
  const veut = bureau ? reprise : 'jusqu\'au ' + fin.split('-').reverse().join('/');
  if (!texte.includes(veut)) throw new Error('FAIL: ' + nom + ' : fiche brebis, « ' + veut + ' » absent : ' + texte.slice(0, 900));
  await p.context().close();
  console.log('OK ' + nom + ' : lait et viande comptés depuis la dernière administration, mêmes dates partout.');
}
await browser.close();
console.log('TEST OK : délai d\'attente avec la durée du traitement.');
