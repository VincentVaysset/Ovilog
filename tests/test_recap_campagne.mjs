/* Récap de campagne (Bilan de campagne › Brebis à régulariser, mobile et PC, + PDF). Cohorte synthétique : sorties avant / après le début des
   mises bas, sortie sans date, avortement noté à la mise bas, écho avortée et pseudogestation, tarie au contrôle sans lait, marque « non traite »
   d'une sortie, statut inconnu. 1) Un compteur > 0 (une allaitante) : onglet EXACTEMENT comme avant (HTML identique à la fonction d'avant).
   2) Tout à 0 : récap (chiffres attendus, PMB et mises bas = Bilan de reproduction, 4 + 1 contrôles), « Export Excel » / « Récap PDF »,
   détail replié sous « Voir le détail » ; PDF une page A4 identique PC / mobile. 3) Écart (sortie sans date avec mise bas, traite non renseignée) :
   message rouge avec l'écart et le n°, détail visible, ni récap ni PDF. Lecture seule. Aucune donnée réelle. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { lirePdfMots } from './lib/pdf_texte.mjs';

const browser = await chromium.launch(LAUNCH);
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));

function jeu() {
  let n = 0;
  const eid = () => '25000000051' + String(++n).padStart(4, '0');
  const fiche = (id, extra) => Object.assign({ id, eid: eid(), statut: 'active', createdAt: 1, echographies: [], notes: [], modesRepro: [], controleLaitier: [], sanitaire: [], agnelages: [],
    mouvements: [{ id: 'e' + id, type: 'Entrée', date: '2024-01-01' }] }, extra || {});
  const mb = (date, extra) => ({ agnelages: [Object.assign({ id: 'a' + date + n, date, campagne: 2026, lambs: [{ id: 'l' + date + n, sexe: 'Mâle' }] }, extra || {})] });
  const ctrl = q => ({ controleLaitier: [{ id: 'c' + n, campagne: 2026, controle: 1, date: '2026-12-10', quantite: q, anomalie: q === null ? 9 : undefined }] });
  const sortie = (type, date) => ({ mouvements: [{ id: 'eS' + n, type: 'Entrée', date: '2024-01-01' }, { id: 's' + n, type, date }] });
  DB.campagneDebut = 2026; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true;
  const NT = { nonTraite: [{ campagne: 2026, date: '2026-12-15', motif: '' }] };
  DB.brebis = [
    fiche('T1', Object.assign(mb('2026-11-01'), ctrl(1200))),                                 // traite (1re mise bas : début des mises bas)
    fiche('T2', Object.assign(mb('2026-11-05'), ctrl(900))),                                  // traite
    fiche('NT1', Object.assign(mb('2026-11-06'), NT)),                                       // pas traite (marque de l'éleveur)
    fiche('TA1', Object.assign(mb('2026-11-07'), ctrl(null))),                               // tarie au contrôle sans lait (code 9 seul)
    fiche('AV1', Object.assign(mb('2026-11-08', { avortement: true, avortementTraite: false, lambs: [{ id: 'av1', sexe: 'Mort-né', avorton: true }] }), { nonTraite: [{ campagne: 2026, date: '2026-11-08', motif: 'Avortement' }] })),
    fiche('VDP1', { videesDefinitives: [{ id: 'v1', campagne: 2026, date: '2026-12-01' }], echographies: [{ id: 'x1', date: '2026-10-20', type: 'constat', special: 'Avortée', campagne: 2026 }] }),
    fiche('VDP2', { videesDefinitives: [{ id: 'v2', campagne: 2026, date: '2026-12-01' }], echographies: [{ id: 'x2', date: '2026-10-20', type: 'constat', special: 'Pseudogestation', campagne: 2026 }] }),
    fiche('S_AV', Object.assign({ statut: 'vendue', reproInconnue: [{ campagne: 2026, date: '2026-10-15', apresSortie: true }] }, sortie('Vente', '2026-10-15'))),   // sortie AVANT le début des mises bas (régularisée) : hors PMB
    fiche('S_AP', Object.assign({ statut: 'vendue', videesDefinitives: [{ id: 'v3', campagne: 2026, date: '2026-12-01', apresSortie: true }] }, sortie('Vente', '2026-12-01'))),   // vide définitive sortie
    fiche('S_AP2', Object.assign({ statut: 'morte', reproInconnue: [{ campagne: 2026, date: '2026-12-05', apresSortie: true }] }, sortie('Mort', '2026-12-05'))),             // autre sortie sans mise bas
    fiche('S_SD', Object.assign({ statut: 'vendue' }, { mouvements: [{ id: 'eSD', type: 'Entrée', date: '2024-01-01' }, { id: 'sSD', type: 'Vente' }] })),                   // sortie sans date : hors PMB
    fiche('S_MBNT', Object.assign(mb('2026-11-03'), NT, { statut: 'vendue' }, sortie('Vente', '2026-12-20'))),                                                                // mise bas, non traite, sortie
    fiche('S_MBT', Object.assign(mb('2026-11-04'), ctrl(800), { statut: 'vendue' }, sortie('Vente', '2026-12-20')))                                                           // mise bas, traite, sortie
  ];
  DB.beliers = []; DB.agnelles = []; DB.lots = []; DB.registre = { brebis: {}, beliers: {}, agnelles: {} }; DB.mouvementsCollectifs = [];
}
async function ouvrir(desktop) {
  const ctx = await browser.newContext({ viewport: desktop ? { width: 1400, height: 900 } : { width: 400, height: 860 } });
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date('2027-06-15T09:00:00'));
  if (desktop) await page.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test' }; });
  page.on('pageerror', e => { throw new Error('PAGEERROR: ' + e.message); });
  await page.goto(URL_APP, { waitUntil: 'load' });
  await page.waitForTimeout(300);
  await page.evaluate('(() => { ' + jeu.toString() + '; jeu(); window.__saves = 0; const sv = saveData; window.saveData = function () { window.__saves++; return sv.apply(this, arguments); }; window.__avant = JSON.stringify(DB); })()');
  return { ctx, page };
}
const afficher = page => page.evaluate(() => { bilanCampagneTab = 'incoherences'; render('bilan-campagne'); });
const pdfs = [];

for (const desktop of [false, true]) {
  const nom = desktop ? 'PC' : 'mobile';
  const { ctx, page } = await ouvrir(desktop);

  // 1) un compteur > 0 (T1 sans contrôle : allaitante) : onglet EXACTEMENT comme avant
  eq(await page.evaluate(() => {
    const t1 = DB.brebis.find(s => s.id === 'T1'), garde = t1.controleLaitier; t1.controleLaitier = [];
    const r = [etatRecapCampagne(), bilanARegulariserMobileHtml() === bilanARegulariserMobileBaseHtml(), bilanARegulariserDesktopHtml() === bilanARegulariserDesktopBaseHtml()];
    t1.controleLaitier = garde; return r;
  }), [null, true, true], nom + ' : un compteur > 0 = pas de récap, HTML identique à l\'onglet d\'avant');

  // 2) tout à 0 : récap
  const R = await page.evaluate(() => recapCampagneData(DB.campagneDebut));
  eq(R.ecarts, [], nom + ' : aucun écart (contrôles de cohérence)');
  eq([R.pmb, R.ayant, R.pasMB, R.avortements, R.pas, R.avorteesEcho, R.traites, R.nonTraites, R.taries, R.horsPmb],
    [11, 7, 4, 1, { vdPresentes: 2, vdSorties: 1, autresSorties: 1, sansInfo: 0 }, { avortees: 1, pseudos: 1 }, 3, 4, 1, 2], nom + ' : chiffres du récap');
  eq(R.lignes, { ayant: { presentes: 5, sorties: 2, total: 7 }, traites: { presentes: 2, sorties: 1, total: 3 }, nonTraites: { presentes: 3, sorties: 1, total: 4 }, pasMB: { presentes: 2, sorties: 2, total: 4 }, pmb: { presentes: 7, sorties: 4, total: 11 } }, nom + ' : tableau présentes / sorties / total');
  // les 4 contrôles du point 4, recalculés ici
  check(R.ayant + R.pasMB === R.pmb, nom + ' : ayant mis bas + n\'ont pas mis bas = PMB');
  check(R.traites + R.nonTraites === R.ayant, nom + ' : traites + non traites = ayant mis bas');
  check(Object.values(R.lignes).every(l => l.presentes + l.sorties === l.total), nom + ' : présentes + sorties = total sur chaque ligne');
  eq([R.pmb, R.ayant], [R.bilanReproduction.pmb, R.bilanReproduction.misesBas], nom + ' : PMB et ayant mis bas = Bilan de reproduction');
  eq(await page.evaluate(() => { const b = bilanReproductionCampagne(DB.campagneDebut); return [b.population.presentes, b.groupes.total.misesBas]; }), [11, 7], nom + ' : Bilan de reproduction (même chiffres)');
  check(Object.values(R.pas).reduce((a, b) => a + b, 0) === R.pasMB, nom + ' : somme des 4 lignes = n\'ont pas mis bas');

  await afficher(page);
  check(await page.$('#recap-campagne'), nom + ' : récap affiché');
  const txt = await page.textContent('#recap-campagne');
  for (const m of ['Récap de campagne ' + await page.evaluate(() => campagneLabel(DB.campagneDebut)), 'Définitif', 'sur 11 PMB', '63,6 %', 'dont 1 avortement', 'Vides définitives présentes', 'Vides définitives sorties', 'Autres sorties sans mise bas', 'Présentes sans information',
    'dont 1 avortée, 1 pseudogestation', 'sur 7 ayant mis bas', 'Traites', 'Non traites', '42,9 %', '57,1 %', 'dont 1 tarie au contrôle sans lait', 'Hors PMB : 2 sorties avant le début des mises bas'])
    check(txt.includes(m), nom + ' : récap contient « ' + m + ' » : ' + txt.replace(/\s+/g, ' ').slice(0, 600));
  check(!/[Tt]raitées/.test(txt), nom + ' : « Traites », jamais « Traitées »');
  if (desktop) check(await page.$('#recap-campagne .rc-table'), 'PC : tableau Présentes / Sorties / Total');
  else check(/Dont sorties : 2 ayant mis bas/.test(txt) && !(await page.$('#recap-campagne .rc-table')), 'mobile : une ligne « Dont sorties », pas de tableau');
  eq(await page.evaluate(() => [...document.querySelectorAll('#recap-zone .rc-actions .btn')].map(b => b.textContent)), ['Export Excel', 'Récap PDF'], nom + ' : « Export Excel » puis « Récap PDF »');
  check(await page.evaluate(() => document.getElementById('detail-regulariser').hidden && !!document.querySelector('#detail-regulariser #pc-regulariser')), nom + ' : détail d\'avant replié');
  await page.click('#btn-voir-detail-regul');
  check(await page.evaluate(() => !document.getElementById('detail-regulariser').hidden), nom + ' : « Voir le détail » déplie l\'onglet d\'avant');
  // PDF
  const octets = await page.evaluate(() => Array.from(buildRecapCampagnePdfBytes()));
  const P = lirePdfMots(octets);
  eq([P.pages, P.tailles[0].map(Math.round)], [1, [595, 842]], nom + ' : PDF A4 portrait, une page');
  const mots = P.mots.join(' ');
  for (const m of ['Récap', 'campagne', await page.evaluate(() => campagneLabel(DB.campagneDebut)), 'Définitif', 'PMB', 'Traites', '63,6', '42,9', 'Hors', 'Ovilog', 'Page'])
    check(mots.includes(m), nom + ' : PDF contient « ' + m + ' »');
  check(!/[Tt]raitées/.test(mots), nom + ' : PDF sans « Traitées »');
  pdfs.push(P.mots.filter(w => !/^\d{2}\/\d{2}\/\d{4}$/.test(w)).join(' '));
  check(await page.evaluate(() => JSON.stringify(DB) === window.__avant && window.__saves === 0), nom + ' : lecture seule (aucune écriture)');

  // 3) écart : sortie SANS DATE ayant mis bas, traite non renseignée (pas dans les sorties à régulariser) : message rouge, n°, détail visible, pas de PDF
  const numero = await page.evaluate(() => {
    const s = DB.brebis.find(x => x.id === 'S_SD');
    s.agnelages = [{ id: 'aSD', date: '2026-11-09', campagne: 2026, lambs: [{ id: 'lSD', sexe: 'Femelle' }] }];
    return numeroAnimal(s);
  });
  await afficher(page);
  check(!(await page.$('#recap-campagne')) && !(await page.$('#btn-recap-pdf')), nom + ' : écart = ni récap ni « Récap PDF »');
  const msg = await page.textContent('#recap-ecarts');
  check(/Traites \(3\) \+ non traites \(4\) ≠ ayant mis bas \(8\)/.test(msg) && msg.includes(numero), nom + ' : message rouge avec l\'écart et le n° : ' + msg);
  check(await page.$('#pc-regulariser') && await page.evaluate(() => !document.getElementById('detail-regulariser')), nom + ' : détail visible');
  check(await page.evaluate(() => { try { buildRecapCampagnePdfBytes(); return false; } catch (e) { return true; } }), nom + ' : PDF refusé en cas d\'écart');
  await ctx.close();
}
eq(pdfs[0], pdfs[1], 'PDF identique sur mobile et sur PC (mots, hors date d\'édition)');
await browser.close();
console.log('test_recap_campagne : OK');
