/* Doublons nés de deux appareils hors réseau (lot 7, 27/12) : 1. deux appareils (faux serveur) : même brebis créée des deux côtés, vendue d'un côté et morte
   de l'autre, même n° sur deux agneaux ; signalés, « Réunir », le choix de la sortie et « Annuler » arrivent sur l'autre appareil. 2. dans la page, PC et
   mobile : rien n'est perdu à la réunion (soins, notes, mises bas, lots de repro ; valeur contraire en note), « Annuler » exact (statut, registre, agneau
   chez sa mère, mise à la traite), « Laisser », boutons des n°, rien quand il n'y a rien. Échoue avec le code d'avant. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { demarrerHarnais } from './lib/harnais_sync.mjs';
function verif(c, m) { if (!c) throw new Error('FAIL: ' + m); }
const eq = (a, b, m) => verif(JSON.stringify(a) === JSON.stringify(b), m + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));

// ================================================================ 1. dans la page
const browser = await chromium.launch(LAUNCH);
const page = async bureau => {
  const nom = bureau ? 'PC' : 'mobile';
  const p = await (await browser.newContext({ viewport: bureau ? { width: 1400, height: 1000 } : { width: 360, height: 800 } })).newPage();
  await p.clock.setFixedTime(new Date('2026-12-20T09:00:00'));
  if (bureau) await p.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test' }; });
  const erreurs = []; p.on('pageerror', e => erreurs.push(e.message)); p.on('dialog', d => { erreurs.push('boîte native : ' + d.message()); d.dismiss(); });
  await p.goto(URL_APP, { waitUntil: 'load' }); await p.waitForTimeout(300);
  await p.evaluate(() => {
    const E = n => '2500000456' + n, J = '2026-11-05';
    localStorage.clear(); DB = migrateData({}); DB.campagneDebut = 2026; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true;
    const b = (id, n, x) => Object.assign({ id, eid: E(n), statut: 'active', createdAt: 1, echographies: [], agnelages: [], sanitaire: [], notes: [], modesRepro: [], controleLaitier: [], mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2024-01-01' }] }, x);
    const soin = (p, d) => ({ date: d || J, type: 'Traitement', produit: p, delaiLaitJours: 0, delaiViandeJours: 0 });
    DB.brebis = [
      b('u1', 40001, { numeroCourtTravailSieol: '601', createdAt: 5, pere: E(30001), sanitaire: [soin('Produit A'), soin('Commun')], notes: [{ date: J, texte: 'Note du téléphone' }], echographies: [{ date: '2026-10-10', campagne: 2026, resultat: 'pleine' }], mouvements: [{ type: 'Entrée', cause: 'Création manuelle', date: J, dateInconnue: true }] }),
      b('u2', 40001, { numeroCourtTravailSieol: '602', createdAt: 3, mere: E(30002), dateEntree: '2026-10-02', sanitaire: [soin('Produit B'), soin('Commun')], notes: [{ date: J, texte: 'Note du PC' }], agnelages: [{ date: J, campagne: 2026, codeRepro: 'MN', saisieA: 9, lambs: [{ sexe: 'Mâle', eid: E(71009), sanitaire: [], mouvements: [{ type: 'Entrée', cause: 'Naissance', date: J }] }] }], mouvements: [{ type: 'Entrée', cause: 'Création manuelle', date: '2026-10-02' }] }),
      b('v', 40002, { statut: 'morte', mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2024-01-01' }, { type: 'Vente', acheteur: 'Acheteur C', date: '2026-12-10' }, { type: 'Mort', cause: 'Mort', date: '2026-12-12' }], videesDefinitives: [{ campagne: 2026, date: '2026-12-12', apresSortie: true }] }),
      b('m1', 40003, { agnelages: [{ date: J, campagne: 2026, codeRepro: 'MN', lambs: [{ sexe: 'Mâle', eid: E(71001), statutFinal: 'mort', sanitaire: [], mouvements: [{ type: 'Entrée', cause: 'Naissance', date: J }, { type: 'Vente', acheteur: 'Acheteur C', date: '2026-12-10' }, { type: 'Mort', cause: 'Mort', date: '2026-12-12' }] }] }], miseTraite: [{ campagne: 2026, date: '2026-12-12', saisieLe: '2026-12-13' }] }),
      b('m2', 40004, { agnelages: [{ date: J, campagne: 2026, codeRepro: 'MN', lambs: [{ sexe: 'Femelle', eid: E(71002), sanitaire: [], mouvements: [] }] }] }),
      b('m3', 40005, { agnelages: [{ date: J, campagne: 2026, codeRepro: 'MN', lambs: [{ sexe: 'Mâle', eid: E(71002), sanitaire: [], mouvements: [] }] }] }),
      // vendue puis rachetée puis morte : pas un doublon
      b('ok', 40006, { statut: 'morte', mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2024-01-01' }, { type: 'Vente', date: '2025-01-01' }, { type: 'Entrée', cause: 'Achat', date: '2025-02-01' }, { type: 'Mort', date: '2026-11-01' }] })];
    DB.beliers = []; DB.agnelles = []; DB.lots = [];
    DB.registre = { brebis: {}, beliers: {}, agnelles: { [E(71020)]: { eid: E(71020), sanitaire: [], mouvements: [{ type: 'Naissance', date: '2025-11-01' }, { type: 'Vente', date: '2026-11-10' }, { type: 'Mort', date: '2026-11-11' }] } } };
    saveData(DB); DB = migrateData(JSON.parse(localStorage.getItem(DB_KEY))); saveData(DB); render('home');
  });
  const photo = () => p.evaluate(() => JSON.stringify([DB.brebis, DB.agnelles, DB.registre])), pastille = () => p.evaluate(() => (document.getElementById('pastille-doublons') || {}).textContent || '');
  const carte = t => p.locator('.cf-carte', { hasText: t }), annuler = async () => { await p.click('.tri-snack button'); await p.waitForTimeout(50); };
  eq(await pastille(), 'Doublons à vérifier : 5', nom + ' : pastille');
  const avant = await photo();
  await p.click('#pastille-doublons');
  verif(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && !/\bEID\b/.test(document.getElementById('app').innerText)), nom + ' : rien ne déborde');
  // brebis créée deux fois
  await carte('Créée deux fois').locator('.db-laisser').click(); eq([await carte('Créée deux fois').count(), await photo() === avant], [0, true], nom + ' : « Laisser » : carte partie, rien de changé');
  await annuler(); eq(await carte('Créée deux fois').count(), 1, nom + ' : « Laisser » annulé : carte revenue');
  await carte('Créée deux fois').getByText('Réunir', { exact: true }).click(); await p.waitForTimeout(60);
  const r = await p.evaluate(() => { const l = DB.brebis.filter(b => onzeChiffres(b.eid) === '00045640001'), f = l[0]; return { n: l.length, soins: f.sanitaire.map(s => s.produit).sort().join(), notes: f.notes.map(x => x.texte).join(' | '), mb: f.agnelages.length, lamb: f.agnelages[0].lambs[0].eid.slice(-5), echo: f.echographies.length, entrees: f.mouvements.map(m => m.date).join(), pere: !!f.pere, mere: !!f.mere, statut: f.statut, ids: new Set(f.sanitaire.map(s => s.id)).size, presentes: animauxPresents('brebis').length }; });
  verif(r.n === 1 && r.soins === 'Commun,Produit A,Produit B' && /Note du PC/.test(r.notes) && /Note du téléphone/.test(r.notes) && /Deux fiches réunies\. Sur l'autre fiche : .*N° de travail : 60[12]/.test(r.notes) && r.mb === 1 && r.lamb === '71009' && r.echo === 1 && r.entrees === '2026-10-02' && r.pere && r.mere && r.statut === 'active' && r.ids === 3, nom + ' : réunie sans rien perdre : ' + JSON.stringify(r));
  await annuler(); eq(await photo(), avant, nom + ' : « Annuler » : les deux fiches exactes');
  // vendue / morte (brebis)
  const c = carte('Brebis n°40002'); verif(/Vendu le 10\/12\/2026 \(Acheteur C\), et Mort le 12\/12\/2026\. Lequel est juste \?/.test(await c.innerText()), nom + ' : phrase : ' + await c.innerText());
  eq(await c.locator('.db-sortie').allTextContents(), ['Vendu', 'Mort'], nom + ' : deux boutons');
  await c.getByText('Vendu', { exact: true }).click(); await p.waitForTimeout(60);
  eq(await p.evaluate(() => { const f = DB.brebis.find(b => b.id === 'v'); return [f.statut, f.mouvements.map(m => m.type).join(), f.videesDefinitives[0].date]; }), ['vendue', 'Entrée,Vente', '2026-12-10'], nom + ' : vendue gardée');
  await annuler(); eq(await photo(), avant, nom + ' : sortie : « Annuler » exact');
  // agneau : la mise à la traite calculée de la mère suit
  await carte('Agneau').getByText('Vendu', { exact: true }).click(); await p.waitForTimeout(60);
  eq(await p.evaluate(() => { const f = DB.brebis.find(b => b.id === 'm1'); return [f.agnelages[0].lambs[0].statutFinal, f.agnelages[0].lambs[0].mouvements.length, f.miseTraite[0].date]; }), ['vendu', 2, '2026-12-10'], nom + ' : agneau vendu, mise à la traite suivie');
  await annuler(); eq(await photo(), avant, nom + ' : agneau : « Annuler » exact');
  await carte('Agnelle').getByText('Mort', { exact: true }).click(); await p.waitForTimeout(60); eq(await p.evaluate(() => Object.values(DB.registre.agnelles)[0].mouvements.map(m => m.type)), ['Naissance', 'Mort'], nom + ' : agnelle au registre');
  await annuler(); eq(await photo(), avant, nom + ' : registre : « Annuler » exact');
  // même n° : un bouton vers chaque mise bas, rien n'est changé
  const n = carte('Le même n°'); eq(await n.locator('.db-numero').allTextContents(), ['Femelle de n°40004', 'Mâle de n°40005'], nom + ' : boutons des agneaux');
  await n.locator('.db-numero').nth(1).click(); await p.waitForTimeout(60); eq([await p.evaluate(() => [currentView, currentSheepId]), await photo() === avant], [['add-agnelage', 'm3'], true], nom + ' : ouvre « Modifier l\'agnelage » de la bonne mère, rien d\'écrit');
  await p.evaluate(() => { DB.brebis = DB.brebis.filter(b => b.id === 'ok'); DB.registre.agnelles = {}; editContext = null; saveData(DB); render('home'); }); eq(await pastille(), '', nom + ' : aucun doublon, aucune pastille');
  eq(erreurs, [], nom + ' : erreurs');
};
await Promise.all([page(false), page(true)]);
await browser.close();

// ================================================================ 2. deux appareils
const h = await demarrerHarnais(), MDP = 'AuditTest12345!', mail = 'hors-reseau-' + Date.now() + '-' + Math.floor(Math.random() * 1e6) + '@ovilog-audit-jetable.test';
const pc = await h.ouvrir({ desktop: true }); await h.inscrire(pc, mail, MDP);
await h.attendre(pc, () => window.OvilogSync.getState().loggedIn, { label: 'PC connecté' });
const uid = pc.uid; await h.attendreServeur(uid, 'meta', r => r.exists && r.data && r.data.schemaDonnees === 3, 'compte neuf créé');
const creer = (d, id, eid, x) => d.page.evaluate(([id, eid, x]) => { DB.brebis.push(Object.assign({ id, eid, statut: 'active', createdAt: Date.now(), echographies: [], agnelages: [], sanitaire: [], notes: [], modesRepro: [], controleLaitier: [], mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2024-01-01' }] }, x)); saveData(DB); }, [id, eid, x]);
await pc.page.evaluate(() => { DB.campagneDebut = 2027; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true; saveData(DB); });
await creer(pc, 'v', '250000045640002', {});
const tel = await h.ouvrir(); await h.connecter(tel, mail, MDP); await h.attendre(tel, () => (DB.brebis || []).length === 1, { timeout: 30000, label: 'le téléphone a la brebis' }); await h.attendreCalme(uid);
await h.reseau(tel, { coupe: true }); await h.reseau(pc, { coupe: true });
const sortir = (d, m) => d.page.evaluate(m => { const f = DB.brebis.find(b => b.id === 'v'); f.mouvements.push(m); recalculerStatutBrebis(f); saveData(DB); }, m);
await creer(pc, 'p1', '250000045640001', { sanitaire: [{ date: '2026-11-05', type: 'Traitement', produit: 'Produit A' }] }); await sortir(pc, { type: 'Vente', acheteur: 'Acheteur C', date: '2026-11-10' });
await creer(tel, 't1', '250000045640001', { notes: [{ date: '2026-11-05', texte: 'Note du téléphone' }] }); await sortir(tel, { type: 'Mort', cause: 'Mort', date: '2026-11-12' });
await h.reseau(pc, { coupe: false }); await h.reseau(tel, { coupe: false });
for (const [nom, d] of [['PC', pc], ['téléphone', tel]]) await h.attendre(d, () => doublonsSynchro().map(x => x.type).sort().join() === 'fiche,sortie', { timeout: 30000, label: nom + ' : les deux doublons sont signalés' });
await h.attendreCalme(uid);
const lire = d => d.page.evaluate(() => { const l = DB.brebis.filter(b => b.eid === '250000045640001'), v = DB.brebis.find(b => b.id === 'v'); return [l.length, l.flatMap(f => f.sanitaire || []).length, l.flatMap(f => f.notes || []).length, v.statut, v.mouvements.length, doublonsSynchro().length].join(); });
const clic = (sel, t) => pc.page.evaluate(([sel, t]) => { render('doublons-synchro'); [...document.querySelectorAll(sel)].find(b => b.textContent === t).click(); }, [sel, t]);
await clic('.db-fiches', 'Réunir'); await h.attendre(tel, () => DB.brebis.filter(b => b.eid === '250000045640001').length === 1, { timeout: 20000, label: 'réunion reçue par le téléphone' });
eq([await lire(pc), await lire(tel)].map(x => x.replace(/vendue|morte/, 'sortie')), ['1,1,1,sortie,3,1', '1,1,1,sortie,3,1'], 'réunie : soin du PC et note du téléphone sur les deux appareils');
await pc.page.evaluate(() => document.querySelector('.tri-snack button').click());
await h.attendre(tel, () => DB.brebis.filter(b => b.eid === '250000045640001').length === 2, { timeout: 20000, label: '« Annuler » reçu par le téléphone' });
await clic('.db-fiches', 'Réunir'); await clic('.db-sortie', 'Vendu');
await h.attendre(tel, () => DB.brebis.length === 2 && doublonsSynchro().length === 0, { timeout: 20000, label: 'tout est réglé sur le téléphone' }); await h.attendreCalme(uid);
eq([await lire(pc), await lire(tel)], ['1,1,1,vendue,2,0', '1,1,1,vendue,2,0'], 'fin : mêmes données sur les deux appareils');
await h.fin();
console.log('OK : test_doublons_hors_reseau');
