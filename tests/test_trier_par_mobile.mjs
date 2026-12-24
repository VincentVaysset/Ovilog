/* « Trier par » des listes mobiles en cartes (selecteurTriCartesHtml), TOUTES : Brebis, Brebis sorties, Agneaux, Contrôle laitier, Lot de recherche,
   Carnet › Soins réalisés, Sous délai, Mouvements, Registre (3 onglets). Pour chaque liste et chaque choix : trier, inverser le sens, puis revenir à
   « Comme à l'écran » = l'ordre exact du départ, le choix affiché suit, le bouton de sens se grise, aucune erreur JavaScript. Échoue avec le code
   d'avant (24/12 : Contrôle laitier, « Comme à l'écran » ne faisait rien). Jeu synthétique. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const browser = await chromium.launch(LAUNCH), erreurs = [];
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
await page.clock.setFixedTime(new Date('2027-02-10T09:00:00'));
page.on('pageerror', e => erreurs.push(e.message)); page.on('dialog', d => d.accept());
await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);
await page.evaluate(() => {
  DB = migrateData({}); saveData = () => true; DB.campagneDebut = 2026; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true; DB.registre = { brebis: {}, beliers: {}, agnelles: {} };
  const P = ['Produit C', 'Produit A', 'Produit B'], j = (m, n) => '2027-' + m + '-' + String(n).padStart(2, '0');
  const soin = (i, d) => ({ id: 's' + i + d, date: d, produit: P[i % 3], type: 'Traitement', sousType: 'Antibiotique', delaiLaitJours: 10 + (i * 7) % 11, delaiViandeJours: 20 + (i * 5) % 13, dureeJours: 1, intervenant: 'Éleveur' });
  DB.brebis = Array.from({ length: 12 }, (_, i) => ({ id: 'b' + i, eid: '2500000456' + [3, 6, 1, 5, 2, 4][i % 6] + String(1000 + (i * 37) % 97), numeroCourtTravailSieol: i % 4 ? String(100 + (i * 53) % 89) : '', statut: 'active', createdAt: 1, echographies: [], notes: [], modesRepro: [],
    controleLaitier: [1, 2].filter(n => (i + n) % 5).map(n => ({ id: 'c' + n + i, campagne: 2026, controle: n, quantite: 900 + (i * 211 * n) % 700, date: j('0' + n, 5) })), sanitaire: i % 2 ? [soin(i, j('02', 1 + i % 8))] : [],
    agnelages: i < 9 ? [{ id: 'a' + i, date: '2026-11-' + String(3 + (i * 5) % 20).padStart(2, '0'), campagne: 2026, codeRepro: 'MN', lambs: [{ id: 'l' + i, sexe: i % 2 ? 'Mâle' : 'Femelle', eid: '2500000456' + (71000 + (i * 29) % 50), mouvements: [] }] }] : [],
    mouvements: [{ id: 'e' + i, type: 'Entrée', cause: 'Achat', date: '2025-0' + (1 + i % 9) + '-01' }] }));
  [9, 10, 11].forEach((n, k) => { const b = DB.brebis[n]; b.statut = ['vendue', 'morte', 'vendue'][k]; b.mouvements.push({ id: 'x' + n, type: ['Vente', 'Mort', 'Vente'][k], acheteur: k === 1 ? '' : 'Acheteur ' + 'BAC'[k], cause: k === 1 ? 'Mammite' : '', date: j('01', 20 - k * 6) }); });
  DB.beliers = []; DB.agnelles = []; DB.lots = [{ id: 'lr', nom: 'Lot', type: 'recherche', cible: 'Brebis', dateCreation: '2027-01-02', membres: DB.brebis.slice(0, 9).map(b => b.eid), trouves: [] }];
});
const LISTES = {
  'Brebis': () => { ongletListeAnimaux.brebis = 'actives'; render('list'); }, 'Brebis sorties': () => { ongletListeAnimaux.brebis = 'sorties'; render('list'); }, 'Agneaux': () => render('agneaux'),
  'Contrôle laitier': () => render('controle-laitier'), 'Lot de recherche': () => renderLotSearch('lr'), 'Soins réalisés': () => { carnetOnglet = 'soins'; render('sanitaire'); }, 'Sous délai': () => render('sous-delai'),
  'Mouvements': () => render('inventaire'), 'Registre agnelage': () => { registreView = 'agnelage'; render('registre'); }, 'Registre mouvements': () => { registreView = 'mouvements'; render('registre'); }, 'Registre sanitaire': () => { registreView = 'sanitaire'; render('registre'); }
};
const etat = () => page.evaluate(() => { const z = document.querySelector('#app .tt-trier-par'); if (!z) return null; const c = document.getElementById('app').cloneNode(true); c.querySelectorAll('.tt-trier-par, .reg-liste-tri, #cl-filtre-actif').forEach(x => x.remove());
  return { choix: z.querySelector('.tt-col').value, grise: z.querySelector('.tt-sens').disabled, sens: z.querySelector('.tt-sens').textContent, ordre: (c.textContent.match(/n°\s?\d{4,5}|FR \d{6} \d{5}|\b\d{3}\b(?=Mise bas|\s*Mise bas)|\d{2}\/\d{2}\/\d{4}/g) || []).join() + '#' + c.textContent.replace(/\s+/g, ' ') }; });
const pannes = [], faits = [];
for (const [nom, ouvrir] of Object.entries(LISTES)) {
  await page.evaluate(ouvrir); await page.waitForTimeout(60);
  const depart = await etat(); check(depart, nom + ' : la liste a « Trier par »');
  const choix = await page.$$eval('#app .tt-trier-par .tt-col option', o => o.map(x => x.value)); check(choix[0] === '' && choix.length >= 3, nom + ' : choix ' + choix);
  let bouge = 0;
  for (const c of choix.slice(1)) {
    const n = erreurs.length;
    await page.selectOption('#app .tt-trier-par .tt-col', c); await page.waitForTimeout(25);
    const a = await etat(); await page.evaluate(() => document.querySelector('#app .tt-sens').click()); await page.waitForTimeout(25); const b = await etat();
    await page.selectOption('#app .tt-trier-par .tt-col', ''); await page.waitForTimeout(25); const r = await etat();
    if (a.ordre !== b.ordre) bouge++;
    if (a.choix !== c || b.choix !== c || a.sens === b.sens) pannes.push(nom + ' › ' + c + ' : tri ou sens non pris');
    if (erreurs.length > n) pannes.push(nom + ' › ' + c + ' : erreur ' + erreurs[n]);
    else if (r.ordre !== depart.ordre || r.choix !== '' || !r.grise) pannes.push(nom + ' › ' + c + ' : retour « Comme à l\'écran » : ordre de départ ' + (r.ordre === depart.ordre) + ', choix « ' + r.choix + ' », sens grisé ' + r.grise);
  }
  if (!bouge) pannes.push(nom + ' : aucun tri ne change l\'ordre (jeu de test trop pauvre)');
  faits.push(nom + ' ' + (choix.length - 1));
}
await browser.close();
eq(pannes, [], '« Trier par » mobile'); eq(erreurs, [], 'aucune erreur JavaScript');
console.log('test_trier_par_mobile : OK (' + faits.join(', ') + ' choix : trier, inverser, revenir à « Comme à l\'écran »)');
