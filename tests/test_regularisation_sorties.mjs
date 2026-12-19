/* Sorties à régulariser (Bilan de campagne › Brebis à régulariser, mobile et PC) : brebis SORTIES pendant la campagne en cours.
   Vente groupée qui mélange : déjà vides (écho vide, vide définitive), sans info, mises bas non traites, mise bas traite, écho pleine sans mise
   bas (absente des deux groupes) ; plus une morte sans info hors du lot et une morte AVANT le début de la campagne (absente).
   Groupes : « sans info » = S1, S2, D1, A1, A2 ; « non traite » = M1, M2. A1, A2 (mortes accidentellement, pleines ou vides on ne sait pas) :
   « Statut inconnu » par la puce de leur lot, jamais comptées vides au bilan. Gestes : un par un, par la puce du lot, cochées ; « Annuler » = fiche exacte ;
   stockage refusé puis « Réessayer » (une seule marque) ; six groupes des présentes, Accueil et Mises bas inchangés ; une vide définitive
   de plus au bilan de campagne ; marque « vide » datée de la SORTIE avec apresSortie ; au passage au registre, nonTraite et miseTraite
   gardés (échoue avec le code d'avant) ; ligne d'information au changement de campagne, jamais bloquante. Aucune donnée réelle. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';

const browser = await chromium.launch(LAUNCH);
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));

async function ouvrir(desktop) {
  const ctx = await browser.newContext({ viewport: desktop ? { width: 1400, height: 900 } : { width: 400, height: 860 } });
  const page = await ctx.newPage();
  if (desktop) await page.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test' }; });
  page.on('pageerror', e => { throw new Error('PAGEERROR: ' + e.message); });
  page.on('dialog', d => d.accept());
  await page.goto(URL_APP, { waitUntil: 'load' });
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    let n = 0;
    const fiche = (id, extra) => Object.assign({ id, eid: '25000000047' + String(++n).padStart(4, '0'), statut: 'active', createdAt: 1, echographies: [], notes: [], modesRepro: [], controleLaitier: [], sanitaire: [],
      mouvements: [{ id: 'e' + id, type: 'Entrée', date: '2024-01-01' }], agnelages: [] }, extra || {});
    const mb = id => ({ agnelages: [{ id: 'a' + id, date: '2026-11-02', campagne: 2027, lambs: [{ id: 'l' + id, sexe: 'Mâle', eid: '25000000048' + String(n + 1).padStart(4, '0') }, { id: 'f' + id, sexe: 'Femelle' }] }] });
    DB.campagneDebut = 2027; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true;
    DB.motifsNonTraite = ['Vendue allaitante'];
    DB.brebis = [
      fiche('P1', mb('P1')), fiche('P2'),                                                                                  // présentes
      fiche('V1', { echographies: [{ id: 'eV1', date: '2026-11-20', type: 'constat', stade: 'Vide', campagne: 2027 }] }),    // déjà vide (écho)
      fiche('V2', { videesDefinitives: [{ id: 'vV2', campagne: 2027, date: '2026-11-21' }] }),                              // déjà vide définitive
      fiche('S1'), fiche('S2'),                                                                                            // sans info
      fiche('M1', mb('M1')), fiche('M2', mb('M2')),                                                                        // mise bas, traite non renseignée
      fiche('T1', Object.assign(mb('T1'), { controleLaitier: [{ id: 'cT1', campagne: 2027, controle: 1, date: '2026-11-25', quantite: 1200 }] })),   // traite
      fiche('E1', { echographies: [{ id: 'eE1', date: '2026-11-20', type: 'constat', stade: 'Début', campagne: 2027 }] }),   // écho pleine, sans mise bas
      fiche('D1'), fiche('X1'), fiche('A1'), fiche('A2')];   // A1, A2 : mortes accidentellement, pleines ou vides on ne sait pas
    DB.beliers = []; DB.agnelles = []; DB.registre = { brebis: {}, beliers: {}, agnelles: {} };
    const cfg = CATEGORIE_ANIMAL_CONFIG.brebis, f = id => DB.brebis.find(s => s.id === id);
    cfg.applySortie(f('D1'), TYPE_MVT.MORT, 'Maladie', null, '2026-11-06', null);
    cfg.applySortie(f('X1'), TYPE_MVT.MORT, 'Maladie', null, '2026-09-15', null);   // campagne précédente : jamais listée
    ['A1', 'A2'].forEach(id => cfg.applySortie(f(id), TYPE_MVT.MORT, 'Accident', null, '2026-11-06', 'MC-accident'));
    saveData(DB);
  });
  return { ctx, page };
}
const listes = page => page.evaluate(() => { const D = sortiesARegulariserData(); return { vide: D.vide.map(x => x.id), nonTraite: D.nonTraite.map(x => x.id) }; });
const chiffres = page => page.evaluate(() => {
  const s = dashboardStatsData(), st = miseBasRapideStats(misebasCampagneRows()), d = bilanARegulariserData(), b = bilanReproductionCampagne(DB.campagneDebut);
  return { accueil: [s.misesBasActives, s.troupeauAMettreBas, s.misesBasRestantes], misesBas: [st.misesBas, st.cb.troupeauAMettreBas],
    groupes: Object.fromEntries(Object.entries(d.groupes).map(([k, v]) => [k, v.map(x => x.id)])), vdBilan: tauxReussiteGlobal(campagneCohortPresente()).videsDefinitives, presentesBilan: b ? 1 : 0 };
});
const fiche = (page, id) => page.evaluate(id => JSON.stringify(DB.brebis.find(s => s.id === id)), id);
const stockage = (page, id) => page.evaluate(id => JSON.stringify(JSON.parse(localStorage.getItem(DB_KEY)).brebis.find(s => s.id === id)), id);
const afficher = page => page.evaluate(() => { bilanCampagneTab = 'incoherences'; render('bilan-campagne'); });

for (const desktop of [false, true]) {
  const nom = desktop ? 'PC' : 'mobile';
  const { ctx, page } = await ouvrir(desktop);
  // vente groupée qui mélange tout (chemin de l'écran Mouvements)
  await page.evaluate(() => new Promise(res => {
    const an = id => { const o = DB.brebis.find(s => s.id === id); return { id: o.id, eid: o.eid, obj: o }; };
    appliquerMouvementCollectifPc({ categorie: 'brebis', type: TYPE_MVT.VENTE, acheteur: 'Acheteur C', date: '2026-12-01', animaux: ['V1', 'V2', 'S1', 'S2', 'M1', 'M2', 'T1', 'E1'].map(an) }, res);
  }));
  eq(await listes(page), { vide: ['S1', 'S2', 'D1', 'A1', 'A2'], nonTraite: ['M1', 'M2'] }, nom + ' : groupes (déjà vides, traite, écho pleine sans mise bas et sortie d\'avant la campagne absentes)');
  const avant = await chiffres(page);
  eq(avant.groupes.aRegulariser, ['P2'], nom + ' : six groupes des présentes : P2 à régulariser');

  await afficher(page);
  check(await page.$('#carte-sorties-reg'), nom + ' : carte « Sorties à régulariser »');
  eq(await page.evaluate(() => [...document.querySelectorAll('#sr-groupe-vide .sr-ligne')].map(l => l.dataset.id)), ['S1', 'S2', 'D1', 'A1', 'A2'], nom + ' : lignes du groupe sans info');
  check(/Vente le 01\/12\/2026 · Acheteur C/.test(await page.textContent('#sr-groupe-vide')), nom + ' : détail de la sortie (type, date, acheteur)');
  check(/Mort le 06\/11\/2026 · Maladie/.test(await page.textContent('#sr-groupe-vide')), nom + ' : détail d\'une mort (cause)');

  // 1) un par un : D1, puis Annuler = fiche exacte, puis à nouveau
  const d1Avant = await fiche(page, 'D1');
  await page.click('#sr-groupe-vide .sr-un[data-action="vide"][data-id="D1"]');
  check(/· marquée vide/.test(await page.textContent('.sup-snack')), nom + ' : bandeau « … · marquée vide · Annuler »');
  eq(await page.evaluate(() => DB.brebis.find(s => s.id === 'D1').videesDefinitives.map(v => [v.campagne, v.date, v.apresSortie])), [[2027, '2026-11-06', true]], nom + ' : marque vide datée de la sortie, apresSortie');
  check(JSON.parse(await stockage(page, 'D1')).videesDefinitives.length === 1, nom + ' : marque relue dans le stockage');
  eq((await listes(page)).vide, ['S1', 'S2', 'A1', 'A2'], nom + ' : D1 sort de la liste');
  await page.click('#sup-snack-annuler');
  eq(await fiche(page, 'D1'), d1Avant, nom + ' : Annuler = fiche exacte d\'avant');
  eq(await stockage(page, 'D1'), d1Avant, nom + ' : Annuler relu dans le stockage');
  eq((await listes(page)).vide, ['S1', 'S2', 'D1', 'A1', 'A2'], nom + ' : D1 revient dans la liste');
  await afficher(page);
  await page.click('#sr-groupe-vide .sr-un[data-action="vide"][data-id="D1"]');

  // 2) par la puce du lot : S1 et S2 cochées d'un geste, puis « Marquer vide les 2 cochées »
  await page.evaluate(() => [...document.querySelectorAll('#sr-groupe-vide .sr-lot')].find(b => /^Vente/.test(b.textContent)).click());
  eq(await page.evaluate(() => [...document.querySelectorAll('#sr-groupe-vide .sr-case')].filter(c => c.checked).map(c => c.dataset.id)), ['S1', 'S2'], nom + ' : puce du lot coche S1 et S2');
  eq(await page.textContent('#sr-groupe-vide .sr-cochees'), 'Marquer vide les 2 cochées', nom + ' : libellé du bouton du groupe');
  await page.click('#sr-groupe-vide .sr-cochees[data-action="vide"]');
  check(/2 brebis · marquées vide/.test(await page.textContent('.sup-snack')), nom + ' : bandeau « 2 brebis · marquées vide »');
  eq((await listes(page)).vide, ['A1', 'A2'], nom + ' : restent A1, A2');

  // 2 bis) « Statut inconnu » : A1 un par un puis Annuler (fiche exacte), puis A1 et A2 par la puce de leur lot ; jamais une vide
  const vdAvantInconnu = await page.evaluate(() => tauxReussiteGlobal(campagneCohortPresente()).videsDefinitives);
  const a1Avant = await fiche(page, 'A1');
  await page.click('#sr-groupe-vide .sr-un[data-action="inconnu"][data-id="A1"]');
  check(/· statut inconnu/.test(await page.textContent('.sup-snack')), nom + ' : bandeau « … · statut inconnu · Annuler »');
  await page.click('#sup-snack-annuler');
  eq(await fiche(page, 'A1'), a1Avant, nom + ' : Annuler « Statut inconnu » = fiche exacte d\'avant');
  eq(await stockage(page, 'A1'), a1Avant, nom + ' : Annuler relu dans le stockage');
  await afficher(page);
  await page.evaluate(() => [...document.querySelectorAll('#sr-groupe-vide .sr-lot')].find(b => /^Mort du 06\/11\/2026/.test(b.textContent)).click());
  eq(await page.evaluate(() => [...document.querySelectorAll('#sr-groupe-vide .sr-case')].filter(c => c.checked).map(c => c.dataset.id)), ['A1', 'A2'], nom + ' : puce du lot « Mort du 06/11/2026 » coche A1 et A2');
  eq(await page.textContent('#sr-groupe-vide .sr-cochees[data-action="inconnu"]'), 'Statut inconnu les 2 cochées', nom + ' : bouton « Statut inconnu les 2 cochées »');
  await page.click('#sr-groupe-vide .sr-cochees[data-action="inconnu"]');
  check(/2 brebis · statut inconnu/.test(await page.textContent('.sup-snack')), nom + ' : bandeau « 2 brebis · statut inconnu »');
  eq(await page.evaluate(() => ['A1', 'A2'].map(id => { const f = DB.brebis.find(s => s.id === id); return [(f.reproInconnue || []).map(x => [x.campagne, x.date, x.apresSortie]), (f.videesDefinitives || []).length]; })),
    [[[[2027, '2026-11-06', true]], 0], [[[2027, '2026-11-06', true]], 0]], nom + ' : statut inconnu daté de la sortie, aucune vide définitive');
  eq(JSON.parse(await stockage(page, 'A2')).reproInconnue.length, 1, nom + ' : statut inconnu relu dans le stockage');
  eq(await page.evaluate(() => tauxReussiteGlobal(campagneCohortPresente()).videsDefinitives), vdAvantInconnu, nom + ' : « Statut inconnu » jamais compté vide au bilan');
  eq((await listes(page)).vide, [], nom + ' : groupe sans info régularisé');

  // 3) non traite, motif choisi, stockage refusé puis « Réessayer » : une seule marque par brebis
  await page.selectOption('#sr-motif', 'Vendue allaitante');
  await page.click('#sr-groupe-nonTraite .sr-tout');
  await page.evaluate(() => document.querySelectorAll('.sup-snack').forEach(e => e.remove()));   // bandeau du geste précédent
  await page.evaluate(() => { const vrai = Storage.prototype.setItem; window.__lever = () => { Storage.prototype.setItem = vrai; }; Storage.prototype.setItem = function (k, v) { if (k === DB_KEY) throw new Error('QuotaExceededError'); return vrai.call(this, k, v); }; });
  await page.click('#sr-groupe-nonTraite .sr-cochees');
  await page.evaluate(() => window.__lever());
  check(await page.$('#saisie-non-enregistree'), nom + ' : refus du stockage = message « NON enregistrée »');
  check(!(await page.$('.sup-snack')), nom + ' : pas de bandeau avant la vérification');
  await page.click('#sne-reessayer');
  check(/2 brebis · non traites/.test(await page.textContent('.sup-snack')), nom + ' : après « Réessayer », même suite (bandeau)');
  eq(await page.evaluate(() => ['M1', 'M2'].map(id => DB.brebis.find(s => s.id === id).nonTraite.map(x => [x.campagne, x.motif]))), [[[2027, 'Vendue allaitante']], [[2027, 'Vendue allaitante']]], nom + ' : une seule marque « non traite » par brebis, motif gardé');
  eq(JSON.parse(await stockage(page, 'M1')).nonTraite.length, 1, nom + ' : marque relue dans le stockage');
  eq(await listes(page), { vide: [], nonTraite: [] }, nom + ' : plus rien à régulariser');
  check(!(await page.$('#carte-sorties-reg')), nom + ' : carte absente une fois tout régularisé');

  // chiffres : présentes, Accueil, Mises bas inchangés ; une vide définitive de plus par brebis marquée vide et présente au début des mises bas
  const apres = await chiffres(page);
  eq([apres.accueil, apres.misesBas, apres.groupes], [avant.accueil, avant.misesBas, avant.groupes], nom + ' : Accueil, Mises bas et six groupes des présentes inchangés');
  check(apres.vdBilan > avant.vdBilan, nom + ' : bilan de campagne, vides définitives ' + avant.vdBilan + ' → ' + apres.vdBilan);
  // M1, M2 toujours dans les mises bas, jamais traites
  eq(await page.evaluate(() => ['M1', 'M2'].map(id => situationTraiteCampagne(DB.brebis.find(s => s.id === id)).code)), ['pasTraite', 'pasTraite'], nom + ' : non traites');

  // changement de campagne : ligne d'information (une sortie non régularisée remise pour le test), jamais bloquante
  await page.evaluate(() => { const d = DB.brebis.find(s => s.id === 'D1'); d.videesDefinitives = []; render('confirmation-nouvelle-campagne'); });
  check(/1 sortie non régularisée/.test(await page.textContent('#carte-sorties-non-regularisees')), nom + ' : ligne « 1 sortie non régularisée » au changement de campagne');
  // passage au registre : nonTraite et miseTraite gardés
  eq(await page.evaluate(() => {
    const m = DB.brebis.find(s => s.id === 'M1'); m.miseTraite = [{ campagne: 2026, date: '2025-12-01' }];
    const data = JSON.parse(JSON.stringify(m)); delete data.id; archiverDansRegistre('brebis', m.eid, data);
    const r = DB.registre.brebis[m.eid];
    const a = DB.brebis.find(s => s.id === 'A1'), da = JSON.parse(JSON.stringify(a)); delete da.id; archiverDansRegistre('brebis', a.eid, da);
    return [r.nonTraite && r.nonTraite.length, r.miseTraite && r.miseTraite.length, r.agnelages.length, (DB.registre.brebis[a.eid].reproInconnue || []).length];
  }), [1, 1, 1, 1], nom + ' : registre : nonTraite, miseTraite, mise bas et statut inconnu gardés');
  // campagne suivante : liste vide
  eq(await page.evaluate(() => { DB.campagneDebut = 2028; DB.campagneDateDemarrage = '2027-10-01'; const D = sortiesARegulariserData(); return D.vide.length + D.nonTraite.length; }), 0, nom + ' : campagne suivante, liste vide');
  await ctx.close();
}
await browser.close();
console.log('test_regularisation_sorties : OK');
