/* N° d'ordonnance d'un soin (Carnet sanitaire, mobile et PC) : ordonnances qui contiennent le produit du soin en tête (« Contiennent ce
   produit »), les autres dessous ; choix = n° · date · produits abrégés (produit du soin en premier, 2 noms, « +N », nom long raccourci) ;
   une seule ordonnance contient le produit = présélectionnée et modifiable (vétérinaire rempli seulement si vide) ; plusieurs = rien d'office ;
   changer de produit réordonne sans remplacer un choix fait à la main (« — » compris) ; présélection refaite ou retirée sinon (avec le
   vétérinaire qu'elle avait rempli) ; soin en modification jamais touché ; ligne grise « Contient : … » (tous les produits, quantités) ;
   rien ne déborde à 390 px ; textes échappés. saveData REMPLACÉ ; jeu synthétique, aucune donnée réelle. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const browser = await chromium.launch(LAUNCH);

const prep = () => {
  DB = migrateData({}); saveData = () => true;
  DB.campagneDebut = 2026; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true;
  DB.exploitation = Object.assign(DB.exploitation || {}, { indicatifMarquage: '000456' });
  DB.produits = { vaccins: [], antibiotiques: ['Péni DHS', 'Produit B', 'Produit Sans Ordo'], antiparasitaires: ['Produit C'], antiinflammatoires: ['Produit D'], autres: [] };
  DB.produitsInfo = { 'Péni DHS': { delaiLait: 7, delaiViande: 28, surOrdonnance: true }, 'Produit B': { delaiLait: 3, delaiViande: 10 }, 'Produit Sans Ordo': { delaiLait: 1, delaiViande: 1 }, 'Produit C': { delaiLait: 0, delaiViande: 0 }, 'Produit D': { delaiLait: 0, delaiViande: 0 } };
  DB.ordonnances = [
    { id: 'o1', numero: 'ORD-2026-014', date: '2026-11-05', veterinaire: 'Vétérinaire A', produits: [{ nom: 'Produit D', quantite: '1' }, { nom: 'péni dhs', quantite: '10 flacons' }] },
    { id: 'o2', numero: 'ORD-2026-021', date: '2026-12-01', veterinaire: 'Vétérinaire B', produits: [{ nom: 'Produit B', quantite: '2' }, { nom: 'Produit C', quantite: '5' }, { nom: 'Un produit au nom vraiment très long', quantite: '1' }] },
    { id: 'o3', numero: 'ORD-2026-009', date: '2026-10-12', veterinaire: 'Vétérinaire C', produits: [{ nom: 'Produit B', quantite: '3' }] },
    { id: 'o4', numero: '<b>ORD</b>&"4"', date: '2026-06-18', produits: [] }];
  DB.brebis = [{ id: 'b1', eid: '250000045601023', statut: 'active', createdAt: 1, echographies: [], notes: [], mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2024-01-01' }], controleLaitier: [], modesRepro: [], videesDefinitives: [], agnelages: [],
    sanitaire: [{ type: 'Traitement', sousType: 'Antibiotique', produit: 'Péni DHS', date: '2026-12-10', quantiteCc: 2, voie: 'Intramusculaire', intervenant: 'Éleveur' }] }];
  DB.beliers = []; DB.agnelles = []; DB.lots = []; DB.registre = { brebis: {}, beliers: {}, agnelles: {} };
  window.__avant = JSON.stringify(DB.ordonnances);
};

for (const mobile of [true, false]) {
  const ctx = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1500, height: 1000 } });
  if (!mobile) await ctx.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
  const p = await ctx.newPage();
  const T = mobile ? 'mobile' : 'PC';
  await p.clock.setFixedTime(new Date('2026-12-17T09:00:00'));
  p.on('pageerror', e => { throw new Error('PAGEERROR: ' + e.message); });
  await p.goto(URL_APP, { waitUntil: 'load' }); await p.waitForTimeout(300);
  await p.evaluate(prep);
  check(await p.evaluate(() => isDesktopMode()) === !mobile, T + ' : mode attendu');
  const ouvrir = () => p.evaluate(() => { carnetSanitaireEtat = null; carnetOnglet = 'nouveau'; render('sanitaire'); });
  const liste = () => p.evaluate(() => [...document.querySelectorAll('#cs-ordonnance option')].map(o => (o.parentElement.tagName === 'OPTGROUP' ? o.parentElement.label + ' | ' : '') + o.textContent));
  const etat = () => p.evaluate(() => ({ ord: document.getElementById('cs-ordonnance').value, veto: document.getElementById('cs-prescripteur').value, info: document.getElementById('cs-ord-info').innerText.trim() }));

  // 1. sans produit : liste à plat, la plus récente d'abord, produits abrégés ; rien de choisi
  await ouvrir();
  eq(await liste(), ['—', 'ORD-2026-021 · 01/12/2026 · Produit B, Produit C +1', 'ORD-2026-014 · 05/11/2026 · Produit D, péni dhs', 'ORD-2026-009 · 12/10/2026 · Produit B', '<b>ORD</b>&"4" · 18/06/2026 · produits non renseignés'], T + ' sans produit : liste');
  eq(await etat(), { ord: '', veto: '', info: '' }, T + ' sans produit : rien de choisi');
  check(await p.evaluate(() => !document.querySelector('#cs-ordonnance option[value] b')), T + ' : texte échappé');

  // 2. produit contenu dans UNE ordonnance (nom comparé sans casse) : en tête, présélectionnée, vétérinaire rempli, ligne « Contient »
  await p.selectOption('#cs-produit', 'Péni DHS'); await p.waitForTimeout(150);
  eq(await liste(), ['—', 'Contiennent ce produit | ORD-2026-014 · 05/11/2026 · péni dhs, Produit D', 'Autres ordonnances | ORD-2026-021 · 01/12/2026 · Produit B, Produit C +1', 'Autres ordonnances | ORD-2026-009 · 12/10/2026 · Produit B', 'Autres ordonnances | <b>ORD</b>&"4" · 18/06/2026 · produits non renseignés'], T + ' Péni DHS : liste');
  eq(await etat(), { ord: 'ORD-2026-014', veto: 'Vétérinaire A', info: 'Contient : péni dhs (10 flacons) · Produit D (1)\nProposée : seule ordonnance qui contient Péni DHS. Modifiable.' }, T + ' Péni DHS : présélection');

  // 3. produit dans DEUX ordonnances : en tête, rien d'office ; la présélection d'avant et son vétérinaire partent
  await p.selectOption('#cs-produit', 'Produit B'); await p.waitForTimeout(150);
  eq((await liste()).slice(0, 3), ['—', 'Contiennent ce produit | ORD-2026-021 · 01/12/2026 · Produit B, Produit C +1', 'Contiennent ce produit | ORD-2026-009 · 12/10/2026 · Produit B'], T + ' Produit B : deux en tête');
  eq(await etat(), { ord: '', veto: '', info: '' }, T + ' Produit B : rien d\'office, vétérinaire de la présélection retiré');

  // 4. produit sans ordonnance : liste à plat ; puis retour sur Péni DHS : présélection refaite
  await p.selectOption('#cs-produit', 'Produit Sans Ordo'); await p.waitForTimeout(150);
  check(!(await liste()).some(x => x.includes(' | ')), T + ' produit sans ordonnance : pas de groupes');
  await p.selectOption('#cs-produit', 'Péni DHS'); await p.waitForTimeout(150);
  eq((await etat()).ord, 'ORD-2026-014', T + ' : présélection refaite');

  // 5. choix à la main : jamais remplacé au changement de produit ; vétérinaire tapé gardé
  await p.selectOption('#cs-ordonnance', 'ORD-2026-009'); await p.waitForTimeout(100);
  eq((await etat()).info, 'Contient : Produit B (3)', T + ' : ligne « Contient » du choix à la main');
  await p.selectOption('#cs-produit', 'Produit B'); await p.waitForTimeout(150);
  eq((await etat()).ord, 'ORD-2026-009', T + ' : choix à la main gardé (Produit B)');
  await p.selectOption('#cs-produit', 'Péni DHS'); await p.waitForTimeout(150);
  eq((await etat()).ord, 'ORD-2026-009', T + ' : choix à la main gardé (Péni DHS, présélection possible)');
  await p.selectOption('#cs-ordonnance', ''); await p.waitForTimeout(100);
  await p.selectOption('#cs-produit', 'Produit B'); await p.selectOption('#cs-produit', 'Péni DHS'); await p.waitForTimeout(150);
  eq((await etat()).ord, '', T + ' : « — » choisi à la main gardé');

  // 6. vétérinaire tapé avant : la présélection ne l'écrase pas et ne l'emporte pas
  await ouvrir(); await p.fill('#cs-prescripteur', 'Vétérinaire tapé');
  await p.selectOption('#cs-produit', 'Péni DHS'); await p.waitForTimeout(150);
  eq(await etat(), { ord: 'ORD-2026-014', veto: 'Vétérinaire tapé', info: 'Contient : péni dhs (10 flacons) · Produit D (1)\nProposée : seule ordonnance qui contient Péni DHS. Modifiable.' }, T + ' : vétérinaire tapé gardé');
  await p.selectOption('#cs-produit', 'Produit B'); await p.waitForTimeout(150);
  eq((await etat()).veto, 'Vétérinaire tapé', T + ' : vétérinaire tapé jamais retiré');

  // 7. rien ne déborde (case fermée, ligne « Contient »), page sans défilement de côté
  await ouvrir(); await p.selectOption('#cs-produit', 'Produit B'); await p.selectOption('#cs-ordonnance', 'ORD-2026-021'); await p.waitForTimeout(150);
  check(await p.evaluate(() => {
    const s = document.getElementById('cs-ordonnance'), i = document.getElementById('cs-ord-info'), c = s.closest('.card') || document.body;
    const rs = s.getBoundingClientRect(), ri = i.getBoundingClientRect(), rc = c.getBoundingClientRect();
    return rs.right <= rc.right + 1 && ri.right <= rc.right + 1 && i.scrollWidth <= i.clientWidth + 1 && document.documentElement.scrollWidth <= window.innerWidth + 1;
  }), T + ' : rien ne déborde');
  eq((await etat()).info, 'Contient : Produit B (2) · Produit C (5) · Un produit au nom vraiment très long (1)', T + ' : ligne « Contient » en entier');

  // 8. soin en modification : son absence d'ordonnance n'est jamais remplacée par une présélection
  await p.evaluate(() => { carnetSanitaireEtat = carnetEtatPourEdition('250000045601023', 0, () => {}); carnetOnglet = 'nouveau'; render('sanitaire'); });
  await p.waitForTimeout(150);
  eq((await etat()).ord, '', T + ' modification : aucune présélection');

  check(await p.evaluate(() => JSON.stringify(DB.ordonnances) === window.__avant), T + ' : ordonnances inchangées');
  await ctx.close();
}
await browser.close();
console.log('test_ordonnance_soin : OK');
