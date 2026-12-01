/* Listes Brebis et Béliers (mobile et PC) : onglets « Actives | Sorties » et « Actifs | Sortis ». Actives / Actifs = les seuls présents (liste
   d'avant) ; Sorties = sortis pendant la campagne en cours (vente avec acheteur, mort avec cause, perte, autoconsommation, inventaire), sortie de
   la campagne précédente absente ; lignes (n°, motif, date, acheteur ou cause, mise bas, « À régulariser ») ; tri par défaut sortie la plus récente,
   tri par colonne ; puces de motif ; n° tapé et EID bippé dans les deux onglets, ligne « voir l'onglet Sorties » ; fiche ouverte puis retour sur
   Sorties ; « Statut inconnu » depuis le bandeau de la fiche puis Annuler ; onglet oublié en quittant l'écran ; aucune écriture en consultation,
   Accueil et Mises bas inchangés ; campagne suivante : onglet vide, animaux au registre. Aucune donnée réelle. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';

const browser = await chromium.launch(LAUNCH);
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const EID = { P1: '250000000491001', P2: '250000000492002', V1: '250000000493003', M1: '250000000494004', L1: '250000000495005', A1: '250000000496006', I1: '250000000497007', X1: '250000000498008' };

async function ouvrir(desktop) {
  const ctx = await browser.newContext({ viewport: desktop ? { width: 1400, height: 900 } : { width: 400, height: 860 } });
  const page = await ctx.newPage();
  if (desktop) await page.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test' }; });
  page.on('pageerror', e => { throw new Error('PAGEERROR: ' + e.message); });
  page.on('dialog', d => d.accept());
  await page.goto(URL_APP, { waitUntil: 'load' });
  await page.waitForTimeout(300);
  await page.evaluate((EID) => {
    const fiche = (id, extra) => Object.assign({ id, eid: EID[id], statut: 'active', createdAt: 1, echographies: [], notes: [], modesRepro: [], controleLaitier: [], sanitaire: [], agnelages: [],
      mouvements: [{ id: 'e' + id, type: 'Entrée', date: '2024-01-01' }] }, extra || {});
    DB.campagneDebut = 2027; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true;
    DB.brebis = ['P1', 'P2', 'V1', 'M1', 'L1', 'A1', 'I1', 'X1'].map(id => fiche(id, id === 'V1' || id === 'P1' ? { agnelages: [{ id: 'a' + id, date: '2026-11-02', campagne: 2027, lambs: [{ id: 'l' + id, sexe: 'Mâle' }] }], controleLaitier: [{ id: 'c' + id, campagne: 2027, controle: 1, date: '2026-11-25', quantite: 900 }] } : {}));
    const bel = (id, eid) => ({ id, eid, statut: 'actif', createdAt: 1, mouvements: [{ id: 'e' + id, type: 'Entrée', date: '2024-01-01' }], sanitaire: [] });
    DB.beliers = [bel('B1', '250000000499101'), bel('B2', '250000000499102'), bel('B3', '250000000499103')];
    DB.agnelles = []; DB.registre = { brebis: {}, beliers: {}, agnelles: {} };
    const cb = CATEGORIE_ANIMAL_CONFIG.brebis, f = id => DB.brebis.find(s => s.id === id), cbel = CATEGORIE_ANIMAL_CONFIG.beliers;
    cb.applySortie(f('V1'), TYPE_MVT.VENTE, null, 'Acheteur C', '2026-12-01', null);
    cb.applySortie(f('L1'), TYPE_MVT.PERTE, null, null, '2026-11-20', null);
    cb.applySortie(f('A1'), TYPE_MVT.AUTOCONSO, null, null, '2026-11-15', null);
    cb.applySortie(f('I1'), SORTIE_INVENTAIRE, null, null, '2026-11-10', 'MC-inv');
    cb.applySortie(f('M1'), TYPE_MVT.MORT, 'Maladie', null, '2026-11-06', null);
    cb.applySortie(f('X1'), TYPE_MVT.MORT, 'Maladie', null, '2026-09-15', null);   // campagne précédente : jamais dans l'onglet
    cbel.applySortie(DB.beliers[1], TYPE_MVT.VENTE, null, 'Acheteur C', '2026-11-20', null);
    cbel.applySortie(DB.beliers[2], TYPE_MVT.MORT, 'Maladie', null, '2026-09-10', null);
    saveData(DB);
    window.__ecritures = 0; const sv = saveData; window.saveData = function () { window.__ecritures++; return sv.apply(this, arguments); };
  }, EID);
  return { ctx, page };
}
const ids = (page, sel) => page.evaluate(sel => [...document.querySelectorAll(sel)].map(l => l.querySelector('.num, .al-num').textContent.trim()), sel);
const num = (page, id) => page.evaluate(id => numeroAnimal(DB.brebis.find(s => s.id === id)), id);
const chiffres = page => page.evaluate(() => { const s = dashboardStatsData(), st = miseBasRapideStats(misebasCampagneRows()); return [s.misesBasActives, s.troupeauAMettreBas, s.misesBasRestantes, st.misesBas, st.cb.troupeauAMettreBas]; });

for (const desktop of [false, true]) {
  const nom = desktop ? 'PC' : 'mobile';
  const { ctx, page } = await ouvrir(desktop);
  const N = {}; for (const k of Object.keys(EID)) N[k] = await num(page, k);
  const chiffresAvant = await chiffres(page);
  const lignesActives = desktop ? '#brebis-liste .list-table-row' : '#brebis-liste .al-ligne';
  const lignesSorties = '#sorties-liste .sortie-ligne';

  // Actives : les seules présentes, titre et onglets
  await page.evaluate(() => render('list'));
  eq(await page.textContent('#onglets-liste-brebis'), 'Actives (2)Sorties (5)', nom + ' : onglets Brebis');
  eq((await ids(page, lignesActives)).sort(), [N.P1, N.P2].sort(), nom + ' : Actives = présentes seulement');
  eq(await page.evaluate(() => pageTitle.textContent), 'Brebis (2)', nom + ' : titre inchangé (présentes)');

  // n° tapé dans Actives qui ne correspond qu'à une sortie : ligne ambre + lien vers l'onglet Sorties
  await page.fill('#scan-open', '93003');
  check(/1 sortie correspond/.test(await page.textContent('#lien-vers-sorties')), nom + ' : « 1 sortie correspond » dans Actives');
  await page.click('#btn-vers-sorties');
  check(await page.$('#onglet-sorties'), nom + ' : le lien ouvre l\'onglet Sorties');

  // Sorties : lignes, ordre par défaut (sortie la plus récente en haut), motifs, détail, « À régulariser »
  eq(await ids(page, lignesSorties), [N.V1, N.L1, N.A1, N.I1, N.M1], nom + ' : Sorties de la campagne (X1, sortie d\'avant, absente), la plus récente en haut');
  const txt = await page.textContent('#sorties-liste');
  for (const m of ['Vendu', 'Perdu', 'Autoconsommé', 'Mise à jour inventaire', 'Mort', 'Acheteur C', 'Maladie', '01/12/2026', '06/11/2026']) check(txt.includes(m), nom + ' : ligne de sortie contient « ' + m + ' »');
  check(await page.evaluate(id => [...document.querySelectorAll('#sorties-liste .sortie-ligne')].find(l => l.textContent.includes(id)).textContent.includes('À régulariser'), N.M1), nom + ' : M1 (morte sans info) porte « À régulariser »');
  // puces de motif
  const puce = async m => { await page.click(`#sorties-motifs [data-motif="${m}"]`); return ids(page, lignesSorties); };
  eq(await puce('morts'), [N.M1], nom + ' : puce Morts');
  eq(await puce('vendus'), [N.V1], nom + ' : puce Vendus');
  eq(await puce('autres'), [N.L1, N.A1, N.I1], nom + ' : puce Autres');
  eq(await puce(''), [N.V1, N.L1, N.A1, N.I1, N.M1], nom + ' : puce Tous');
  // tri par colonne (n°) : même composant que les autres listes
  if (desktop) await page.click('#sorties-liste .tt-tete[data-col="num"]');
  else await page.selectOption('#sorties-liste .tt-col', 'num');
  const triNum = await ids(page, lignesSorties);
  eq(triNum, [...triNum].sort((a, b) => a.localeCompare(b, 'fr', { numeric: true })), nom + ' : tri par n°');
  await page.evaluate(() => etatsTriTableaux.delete('sorties-brebis'));
  // n° tapé dans Sorties : filtre en direct
  await page.fill('#scan-sorties', '95005');
  eq(await ids(page, lignesSorties), [N.L1], nom + ' : n° tapé filtre les sorties');
  // EID bippé dans Sorties : fiche ouverte, retour = onglet Sorties gardé
  await page.evaluate(eid => { const i = document.getElementById('scan-sorties'); i.value = eid; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 13, bubbles: true })); }, EID.M1);
  await page.waitForTimeout(300);
  eq(await page.evaluate(() => [currentView, currentSheepId]), ['detail', 'M1'], nom + ' : EID complet dans Sorties = fiche');

  // fiche d'une sortie à régulariser : bandeau, « Statut inconnu », Annuler = fiche exacte
  check(/Sortie le 06\/11\/2026 · à régulariser/.test(await page.textContent('#bandeau-regul-fiche')), nom + ' : bandeau « Sortie le … · à régulariser » sur la fiche');
  const ecrituresAvantGeste = await page.evaluate(() => window.__ecritures);
  check(ecrituresAvantGeste === 0, nom + ' : aucune écriture en simple consultation (' + ecrituresAvantGeste + ')');
  const ficheAvant = await page.evaluate(() => JSON.stringify(DB.brebis.find(s => s.id === 'M1')));
  await page.click('#bandeau-regul-fiche [data-regul="inconnu"]');
  check(!(await page.$('#bandeau-regul-fiche')), nom + ' : bandeau retiré une fois régularisée');
  eq(await page.evaluate(() => DB.brebis.find(s => s.id === 'M1').reproInconnue.map(x => [x.campagne, x.date, x.apresSortie])), [[2027, '2026-11-06', true]], nom + ' : statut inconnu daté de la sortie');
  await page.click('#sup-snack-annuler');
  eq(await page.evaluate(() => JSON.stringify(DB.brebis.find(s => s.id === 'M1'))), ficheAvant, nom + ' : Annuler = fiche exacte');
  check(await page.$('#bandeau-regul-fiche'), nom + ' : bandeau revenu après Annuler');
  // retour : onglet Sorties gardé ; EID bippé d'une sortie depuis Actives = fiche (comme avant)
  await page.evaluate(() => render('list'));
  check(await page.$('#onglet-sorties'), nom + ' : retour depuis la fiche = onglet Sorties');
  await page.click('#onglets-liste-brebis [data-onglet="actives"]');
  await page.evaluate(eid => { const i = document.getElementById('scan-open'); i.value = eid; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 13, bubbles: true })); }, EID.V1);
  await page.waitForTimeout(300);
  eq(await page.evaluate(() => [currentView, currentSheepId]), ['detail', 'V1'], nom + ' : EID d\'une sortie bippé dans Actives = fiche');
  // onglet oublié en quittant l'écran
  await page.evaluate(() => { ongletListeAnimaux.brebis = 'sorties'; render('home'); render('list'); });
  check(!(await page.$('#onglet-sorties')) && (await page.$(lignesActives)), nom + ' : en revenant d\'un autre écran, onglet Actives');

  // Béliers : Actifs = actifs seulement (les sortis n'y sont plus), Sortis = sortis de la campagne
  await page.evaluate(() => render('beliers'));
  eq(await page.textContent('#onglets-liste-beliers'), 'Actifs (1)Sortis (1)', nom + ' : onglets Béliers');
  eq(await page.evaluate(() => [...document.querySelectorAll('.sheep-item, .al-ligne')].map(l => l.dataset.id)), ['B1'], nom + ' : Actifs = béliers actifs seulement');
  await page.click('#onglets-liste-beliers [data-onglet="sortis"]');
  eq(await page.evaluate(() => [...document.querySelectorAll('#sorties-liste .sortie-ligne')].length), 1, nom + ' : Sortis = B2 (B3, sorti avant la campagne, absent)');
  check(/Vendu/.test(await page.textContent('#sorties-liste')) && /Acheteur C/.test(await page.textContent('#sorties-liste')), nom + ' : ligne du bélier vendu');
  await page.click('#sorties-liste .sortie-ligne');
  eq(await page.evaluate(() => [currentView, currentBelierId]), ['belier-detail', 'B2'], nom + ' : fiche du bélier sorti');

  // chiffres inchangés ; campagne suivante : onglet vide, animaux au registre
  eq(await chiffres(page), chiffresAvant, nom + ' : Accueil et Mises bas inchangés');
  eq(await page.evaluate(() => {
    const v = DB.brebis.find(s => s.id === 'V1'), d = JSON.parse(JSON.stringify(v)); delete d.id; archiverDansRegistre('brebis', v.eid, d);
    DB.brebis = DB.brebis.filter(s => s.id !== 'V1');
    DB.campagneDebut = 2028; DB.campagneDateDemarrage = '2027-10-01';
    return [animauxSortisCampagne('brebis').length, animauxSortisCampagne('beliers').length, registreEntriesFor('brebis').some(e => e.eid === v.eid)];
  }), [0, 0, true], nom + ' : campagne suivante : onglets vides, brebis vendue au registre');
  await ctx.close();
}
await browser.close();
console.log('test_listes_sorties : OK');
