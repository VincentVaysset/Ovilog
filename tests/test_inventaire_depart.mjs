/* « Inventaire de départ » et carte « Classer les entrées » (27/12), PC et mobile. 1. Motif sans réponse de l'éleveur : « Naissance » seulement si la date du
   mouvement tombe dans la campagne de naissance ; sinon « Autre entrée » ; tri, achats, 2e entrée d'un animal né ici inchangés. 2. Carte : rien de coché ni de
   choisi, effets annoncés avant de valider, cause et date jamais réécrites, Annuler exact, déjà classées modifiables, refus du stockage puis « Réessayer ».
   3. Élevage dont la campagne commence le 1er août, troupeau importé le 23 octobre : classé, il compte présent depuis le 1er août SEULEMENT si la date est celle
   de l'import ; mortalité, renouvellement, reproduction, Synthèse, Déclaration (écran, PDF ; agnelles de plus de 6 mois). 4. Question de la première campagne :
   import (tous les comptes), création d'une brebis, d'un bélier, d'une agnelle. Jamais à notifier. Jeu fictif, indicatif 000456. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const browser = await chromium.launch(LAUNCH);
const jeu = ({ ede = false, initialisee = false, jour = '2026-10-23' } = {}) => {
  DB = migrateData({}); window.refuser = false; saveData = () => !window.refuser; saveData.ecritStockage = false;
  DB.exploitation = Object.assign(DB.exploitation || {}, { indicatifMarquage: '000456', campagneMoisDebut: 8, campagneJourDebut: 1 });
  DB.campagneDebut = 2026; DB.campagneInitialisee = initialisee; DB.campagneDateDemarrage = initialisee ? '2026-08-01' : null; DB.lots = []; DB.mouvementsCollectifs = []; DB.acheteurs = ['Vendeur A'];
  DB.registre = { brebis: {}, beliers: {}, agnelles: {} };
  window.OvilogSync = window.OvilogSync || {}; window.OvilogSync.reglagesAdmin = () => ({ connu: true, data: { notificationEde: ede, notifierAPartirDu: '2026-08-01' } });
  const cree = new Date(jour + 'T10:00:00').getTime();
  window.f = (id, n, o) => Object.assign({ id, eid: '2500000456' + n, statut: 'active', createdAt: cree, dateEntree: jour, echographies: [], agnelages: [], sanitaire: [], notes: [], controleLaitier: [], modesRepro: [], videesDefinitives: [],
    mouvements: [{ id: 'e' + id, type: 'Entrée', cause: 'Import Nouveaux animaux (née)', date: jour }] }, o || {});
};
for (const pc of [true, false]) {
  const T = pc ? 'PC' : 'mobile';
  const ctx = await browser.newContext({ viewport: pc ? { width: 1400, height: 1000 } : { width: 390, height: 844 } });
  if (pc) await ctx.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
  const page = await ctx.newPage(); await page.clock.install({ time: new Date('2026-12-18T09:00:00') });
  const erreurs = []; page.on('pageerror', e => erreurs.push(e.message)); page.on('dialog', d => d.accept());
  await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);
  const texte = s => page.evaluate(x => { const e = document.querySelector(x); return e && e.getClientRects().length ? e.innerText.replace(/\s+/g, ' ').trim() : ''; }, s);

  // ---------- 1. motif sans réponse
  await page.evaluate(jeu, {});
  await page.evaluate(() => { DB.agnelles = [f('z', '71001')]; });   // arrivée cette campagne : boucle 7 = campagne 2027
  eq(await page.evaluate(() => {
    const m = (cause, date, o) => Object.assign({ type: 'Entrée', cause, date }, o || {}), t = (n, x, autres, o) => motifEntree(x, Object.assign({ eid: '2500' + n, mouvements: [x].concat(autres || []) }, o || {}));
    const I = 'Import Nouveaux animaux (née)', nais = { type: 'Naissance', date: '2025-11-10' };
    return [t('00045621001', m(I, '2026-10-23')), t('00045671001', m(I, '2026-10-23')), t('00045661001', m(I, '2026-07-20')), t('00045621001', m('Création (ajout manuel)', '2026-10-23')), t('00045671001', m('Création (ajout manuel)', '2026-10-23')),
      t('00045621001', m('Création (ajout manuel)', '2026-10-23'), [], { origine: 'née' }), t('00045661001', m('Import (fichier généalogie UNOTEC)', '2026-09-04'), [nais]), t('00045661001', m('Tri (renouvellement)', '2026-09-04')), t('00045621001', m('Achat', '2026-10-23')),
      t('00045621001', m(I, '2026-10-23', { motifEntree: 'naissance' })), t('00045621001', m('Import Nouveaux animaux (achetée)', '2026-10-23', { motifEntree: 'inventaire' })), t('00045671001', m(I, '2026-10-23', { motifEntree: 'autre' })), t('00045621001', m('Import Nouveaux animaux (achetée)', '2026-10-23', { importNature: 'inventaire' }))];
  }), ['Autre entrée', 'Naissance', 'Naissance', 'Autre entrée', 'Naissance', 'Naissance', 'Gardée (renouvellement)', 'Gardée (renouvellement)', 'Achat', 'Naissance', 'Inventaire de départ', 'Autre entrée', 'Inventaire de départ'], T + ' : motifs');

  // ---------- 2 et 3. élevage au 1er août importé le 23/10 : 6 brebis (dont 1 morte, 1 au registre), 1 vraie date, 1 achat, 1 bélier, 3 agnelles
  const troupeau = () => page.evaluate(() => {
    const mb = (id, d) => [{ id: 'mb' + id, date: d, campagne: 2026, lambs: [{ id: 'l' + id, sexe: 'Mâle', sanitaire: [], notes: [], mouvements: [] }] }], imp = (id, o, d) => [{ id: 'e' + id, type: 'Entrée', cause: 'Import Nouveaux animaux (' + (o || '?') + ')', date: d || '2026-10-23' }];
    DB.brebis = [f('b1', '21001', { agnelages: mb('b1', '2026-10-10') }), f('b2', '21002', { agnelages: mb('b2', '2026-10-28') }), f('b3', '31003'), f('b4', '41004', { mouvements: imp('b4', 'née').concat([{ id: 's4', type: 'Mort', cause: 'Accident', date: '2026-11-20' }]), statut: 'morte' }),
      f('b5', '21005', { dateEntree: '2024-03-01', mouvements: imp('b5', 'née', '2024-03-01') }), f('b6', '21006', { mouvements: imp('b6', 'achetée') }), f('b7', '21007', { dateEntree: '2026-09-15', mouvements: imp('b7', '', '2026-09-15') })];
    DB.registre.brebis['250000045621009'] = { dateEntree: '2026-10-23', createdAt: new Date('2026-10-23T10:00:00').getTime(), mouvements: imp('r9', 'née').concat([{ id: 's9', type: 'Vente', acheteur: 'Vendeur A', date: '2026-12-01' }]) };
    DB.beliers = [f('m1', '41001', { statut: 'actif' })];
    DB.agnelles = [f('a1', '66001', { statut: undefined, origine: 'née' }), f('a2', '77002', { statut: undefined, origine: 'née' })];
    poserIdsElements(DB); window.AVANT = JSON.stringify(DB); registreView = 'mouvements'; render('registre');
  });
  const chiffres = () => page.evaluate(() => { const B = baseSortiesBrebisCampagne(), M = mortaliteBrebisCampagne(), br = bilanReproductionCampagne(2026), D = y => { const c = declarationAnnuelleChiffres(y).recensement; return [c.brebis, c.beliers, c.agnelles]; }, S = bilanTechniqueData();
    return { debut: B.effectif, entrees: B.nbEntrees, base: B.base, mortes: M.mortes, pmb: br.groupes.total.presentes, mb: br.groupes.total.misesBas, mvt: [br.mouvements.brebis.total.entrees.total, br.mouvements.agnelles.entrees.total], tard: br.horsBilan.entreesTardives, renouv: sectionsSynthese(S)[0].lignes ? '' : '', d27: D(2027), d26: D(2026), ecarts: S.ecarts.length }; });
  await page.evaluate(jeu, {}); await troupeau();
  const c0 = await chiffres();
  eq([c0.debut, c0.entrees, c0.base, c0.mortes, c0.mvt, c0.d27, c0.d26], [1, 7, 8, 1, [7, 2], [6, 1, 0], [null, null, null]], T + ' : avant : ' + JSON.stringify(c0));
  check(/9 « Autre entrée » à classer/.test(await texte('#carte-classer-entrees')), T + ' : carte : ' + await texte('#carte-classer-entrees'));
  await page.click('#btn-classer-entrees');
  eq(await page.evaluate(() => [document.querySelectorAll('#classer-entrees input:checked').length, document.querySelectorAll('.ca-motif.selected').length, document.getElementById('ca-valider').disabled]), [0, 0, true], T + ' : rien de coché ni de choisi');
  eq(await page.evaluate(() => [...document.querySelectorAll('.ca-motif')].map(b => b.textContent)), ['Inventaire de départ', 'Achat', 'Né ici, oublié', 'Autre entrée'], T + ' : quatre motifs');
  // les agnelles « née » de la boucle 7 (campagne en cours) sont une naissance : déjà classées, repliées
  check(!/Naissance/.test(await page.evaluate(() => [...document.querySelectorAll('.ca-groupe')].map(x => x.innerText).join())), T + ' : déjà classées repliées');
  for (const k of await page.$$('.ca-groupe-chk')) await k.evaluate(x => x.dataset.i);
  await page.evaluate(() => { let n = document.querySelectorAll('.ca-groupe-chk').length; for (let i = 0; i < n; i++) { const c = document.querySelectorAll('.ca-groupe-chk')[i]; c.checked = true; c.onchange(); } });
  check(await page.evaluate(() => document.getElementById('ca-valider').disabled), T + ' : sans motif, rien à valider');
  await page.click('.ca-motif[data-val="inventaire"]'); await page.click('#ca-valider');
  const ef = await texte('#classer-entrees');
  check(/7 animaux comptés présents depuis le début de la campagne \(01\/08\/2026\)/.test(ef) && /2 animaux gardent leur date d'entrée/.test(ef), T + ' : effet annoncé : ' + ef);
  check(/Brebis au début de la campagne \(01\/08\/2026\) 1 → 6/.test(ef) && /Brebis entrées en cours de campagne 7 → 2/.test(ef) && /Ne changent pas : .*mortalité des brebis/.test(ef), T + ' : avant → après : ' + ef);
  eq(await page.evaluate(() => JSON.stringify(DB) === AVANT), true, T + ' : rien d\'écrit avant la confirmation');
  await page.waitForTimeout(320); await page.click('#ca-oui'); await page.waitForTimeout(100);
  const c1 = await chiffres();
  eq([c1.debut, c1.entrees, c1.base, c1.mortes, c1.mvt, c1.d27, c1.d26, c1.ecarts], [6, 2, 8, 1, [1, 1], [6, 1, 1], [null, null, null], c0.ecarts], T + ' : après : ' + JSON.stringify(c1));
  check(c1.pmb >= c0.pmb && c1.mb === c0.mb, T + ' : reproduction : présentes comptées, mises bas inchangées');
  eq(await page.evaluate(() => { const D = JSON.parse(JSON.stringify(DB)), v = x => { if (Array.isArray(x)) x.forEach(v); else if (x && typeof x === 'object') { delete x.motifEntree; Object.values(x).forEach(v); } }; v(D); return JSON.stringify(D) === AVANT; }), true, T + ' : un seul champ ajouté : cause, dates, origine intactes');
  eq(await page.evaluate(() => [DB.brebis[0].dateEntree, registreMouvementsRows().filter(r => r.type === 'Inventaire de départ').length, registreMouvementsRows().find(r => r.eid === DB.brebis[0].eid && r.typeBrut === 'Entrée').date, DB.brebis.concat(DB.beliers).some(b => causeEntreeEde(b.mouvements[0]) && b.id !== 'b6')]), ['2026-10-23', 9, '2026-10-23', false], T + ' : date enregistrée affichée telle quelle, jamais à notifier');
  eq(await page.evaluate(() => origineEntreeAnimal(DB.beliers[0])), 'ici', T + ' : l\'origine reste sur la fiche');
  check(/Inventaire de départ/.test(await page.evaluate(() => document.getElementById('app').innerText)), T + ' : registre');
  await page.click('#sup-snack-annuler'); await page.waitForTimeout(80);
  eq(await page.evaluate(() => JSON.stringify(DB) === AVANT), true, T + ' : Annuler = données exactes');
  eq(await chiffres(), c0, T + ' : chiffres d\'avant');
  // déjà classées : l'achat du fichier passe en inventaire (il quitte les entrées à notifier), puis en « Né ici, oublié »
  await page.click('#btn-classer-entrees'); await page.click('#ca-classees');
  const poser = async (n, motif) => { await page.evaluate(() => { if (!document.getElementById('classer-entrees')) document.getElementById('btn-classer-entrees').click(); if (!/Masquer/.test(document.getElementById('ca-classees').textContent)) document.getElementById('ca-classees').click(); });
    await page.evaluate(eid => { document.querySelectorAll('.ca-voir').forEach((b, i) => { const x = document.querySelectorAll('.ca-voir')[i]; if (x.textContent === 'Voir les n°') x.click(); }); const c = [...document.querySelectorAll('.ca-chk')].find(x => x.dataset.cle.includes(eid)); c.checked = true; c.onchange(); }, n);
    await page.click('.ca-motif[data-val="' + motif + '"]'); await page.click('#ca-valider'); await page.waitForTimeout(320); await page.click('#ca-oui'); await page.waitForTimeout(80); };
  const b6 = () => page.evaluate(() => { const b = DB.brebis.find(x => x.id === 'b6'), r = registreMouvementsRows().find(x => x.eid === b.eid); return [r.type, r.detail, b.mouvements[0].cause]; });
  eq(await b6(), ['Achat', 'Import Nouveaux animaux (achetée)', 'Import Nouveaux animaux (achetée)'], T + ' : achat du fichier');
  await poser('21006', 'inventaire'); eq((await b6())[0], 'Inventaire de départ', T + ' : achat reclassé en inventaire');
  await poser('21006', 'naissance'); eq(await b6(), ['Naissance', 'Import Nouveaux animaux (achetée) · oubli', 'Import Nouveaux animaux (achetée)'], T + ' : « Né ici, oublié » = Naissance, détail « oubli »');
  await poser('21006', 'autre'); eq((await b6())[0], 'Autre entrée', T + ' : « Autre entrée » dite par l\'éleveur');
  check(/9 « Autre entrée » à classer/.test(await texte('#carte-classer-entrees')), T + ' : elle ne revient pas dans les entrées à classer');
  // l'appareil refuse l'écriture : rien d'annoncé, « Réessayer » l'écrit une fois
  await page.evaluate(() => { window.refuser = true; }); await poser('21006', 'achat').catch(() => {});
  check(/NON enregistré/.test(await page.evaluate(() => document.body.innerText)), T + ' : refus dit');
  await page.evaluate(() => { window.refuser = false; [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Réessayer').click(); }); await page.waitForTimeout(80);
  eq((await b6())[0], 'Achat', T + ' : Réessayer');

  // ---------- 3 bis. import en mars : Déclaration du 1er janvier précédent, écran et PDF ; agnelle de plus de 6 mois ; renouvellement « — »
  await page.evaluate(jeu, { jour: '2026-12-10' });
  const mars = await page.evaluate(() => {
    DB.campagneDebut = 2026; DB.brebis = [f('b1', '21001'), f('b2', '21002', { dateEntree: null, mouvements: [{ id: 'e2', type: 'Entrée', cause: 'Import Nouveaux animaux (?)', date: '2026-12-10', dateInconnue: true }] })];
    DB.agnelles = [f('a1', '66001', { origine: 'née' }), f('a2', '77002', { origine: 'née' })];
    const D = () => { const c = declarationAnnuelleChiffres(2026); return [c.recensement.brebis, c.recensement.agnelles]; }, lire = a => { DB.exploitation.campagneMoisDebut = a; return declarationAnnuelleChiffres(2027); };
    const S = sectionsSynthese(bilanTechniqueData()).map(x => x.lignes || x).flat().find(l => l && l.l === 'Renouvellement');
    DB.brebis.concat(DB.agnelles).forEach(b => { b.mouvements[0].motifEntree = 'inventaire'; });
    return { d26: D(), renouv: S && [S.n, S.p], tuile: tuilesSynthese(bilanTechniqueData()).find(t => t[1] === 'renouvellement')[2] };
  });
  eq(mars, { d26: [null, null], renouv: ['—', '—'], tuile: '—' }, T + ' : jamais avant le début de la campagne de l\'import ; renouvellement inconnu la 1re campagne');
  await page.clock.setFixedTime(new Date('2027-03-15T09:00:00'));
  await page.evaluate(jeu, { jour: '2027-03-10' });
  // Ovilog commencé le 10/03/2027 : le 1er janvier 2027 n'est pas connu, MÊME pour un troupeau classé « Inventaire de départ » (principe du 27/12)
  await page.evaluate(() => { DB.brebis = [f('b1', '21001')]; DB.agnelles = []; DB.brebis[0].mouvements[0].motifEntree = 'inventaire'; declarationAnneeSelectionnee = 2027; render('declaration-annuelle'); });
  check(/Données insuffisantes \(Ovilog commencé le 10\/03\/2027\)/.test(await texte('#decl-recensement')) && !(await page.$('#decl-inventaire')) && !(await page.$('.decl-tuile')), T + ' : démarrage après le 1er janvier : données insuffisantes, aucune tuile');
  // Ovilog commencé avant ce 1er janvier (première fiche le 10/12/2026), inventaire complété en mars : compté présent, la ligne le dit
  await page.evaluate(() => { DB.beliers = [f('m1', '41001', { statut: 'actif', createdAt: new Date('2026-12-10T10:00:00').getTime(), dateEntree: '2026-12-10', mouvements: [{ id: 'em', type: 'Entrée', cause: 'Achat', date: '2026-12-10' }] })]; DB.brebis = [f('b1', '21001'), f('b2', '21002', { dateEntree: '2027-02-01', mouvements: [{ id: 'e2', type: 'Entrée', cause: 'Import Nouveaux animaux (née)', date: '2027-02-01' }] })]; DB.agnelles = [f('a1', '66001', { origine: 'née' }), f('a2', '77002', { origine: 'née' })];
    DB.brebis.concat(DB.agnelles).forEach(b => { b.mouvements[0].motifEntree = 'inventaire'; }); declarationAnneeSelectionnee = 2027; render('declaration-annuelle'); });
  eq(await page.evaluate(() => { const c = declarationAnnuelleChiffres(2027); return [c.recensement.brebis, c.recensement.agnelles, c.inventaireDebut]; }), [1, 1, { nb: 3, date: '2026-08-01' }].map((x, i) => i === 2 ? { nb: 3, date: '2026-08-01' } : x), T + ' : Déclaration 2027 après un import de mars : inventaire présent, vraie date respectée, agnelle de l\'année exclue');
  check(/3 animaux de l'inventaire de départ, sans vraie date d'entrée : comptés présents depuis le début de la campagne \(01\/08\/2026\)/.test(await texte('#decl-inventaire')), T + ' : ligne de la Déclaration : ' + await texte('#decl-inventaire'));
  check(await page.evaluate(() => { const o = new TextDecoder('latin1').decode(buildDeclarationAnnuellePdfBytes(2027, declarationAnnuelleChiffres(2027))); return /inventaire de d/.test(o); }), T + ' : même ligne dans le PDF');
  await page.clock.setFixedTime(new Date('2026-12-18T09:00:00'));

  // ---------- 4. création à la main
  const creer = async (ecran, n, motif) => { await page.evaluate(v => render(v), ecran); await page.fill('#input-eid', 'FR 000456 ' + n); if (motif) await page.click('.cr-origine[data-val="' + motif + '"]'); await page.click(ecran === 'add-sheep' ? '#btn-save-sheep' : '#btn-save-belier'); await page.waitForTimeout(50);
    return page.evaluate(k => { const a = DB[k][DB[k].length - 1]; return a ? [motifEntree(a.mouvements[0], a), a.mouvements[0].dateInconnue === true, a.origine || '', a.mouvements[0].cause] : null; }, ecran === 'add-sheep' ? 'brebis' : 'beliers'); };
  await page.evaluate(jeu, {});
  eq(await page.evaluate(() => { render('add-sheep'); return [...document.querySelectorAll('.cr-origine')].map(b => b.textContent).concat(document.querySelectorAll('.cr-origine.selected').length); }), ['Inventaire de départ', 'Achat', 'Né ici, oublié', 0], T + ' : 1re campagne : trois choix, rien d\'office');
  eq(await creer('add-sheep', '21001', 'inventaire'), ['Inventaire de départ', true, '', 'Création (ajout manuel)'], T + ' : brebis, inventaire de départ');
  eq(await creer('add-sheep', '21002', 'naissance'), ['Naissance', true, 'née', 'Création (ajout manuel)'], T + ' : brebis née ici, oubliée');
  eq(await creer('add-sheep', '21003', 'achat'), ['Achat', true, 'achetée', 'Achat'], T + ' : brebis achetée');
  eq(await creer('add-sheep', '21004', null), ['Autre entrée', true, '', 'Création (ajout manuel)'], T + ' : sans réponse : créée, à classer plus tard');
  eq(await creer('add-belier', '41001', 'inventaire'), ['Inventaire de départ', true, '', 'Création (ajout manuel)'], T + ' : bélier');
  await page.evaluate(() => { addAgnelleOrigin = 'agnelles-inventaire'; render('add-agnelle'); }); await page.click('.origine-opt[data-val="inventaire"]'); await page.fill('#input-eid', 'FR 000456 66001'); await page.click('#btn-save-agnelle'); await page.waitForTimeout(50);
  eq(await page.evaluate(() => { const a = DB.agnelles[0]; return [motifEntree(a.mouvements[0], a), origineAgnelle(a), a.mouvements[0].dateInconnue === true]; }), ['Inventaire de départ', 'née', true], T + ' : agnelle, l\'origine reste');
  await page.evaluate(jeu, { initialisee: true });
  eq(await page.evaluate(() => { render('add-sheep'); const a = document.querySelectorAll('.cr-origine').length; render('add-agnelle'); return [a, document.querySelectorAll('.origine-opt').length]; }), [0, 2], T + ' : campagnes suivantes : plus d\'inventaire de départ, création comme avant');
  await page.evaluate(jeu, { initialisee: true, ede: true });
  eq(await page.evaluate(() => { render('add-sheep'); return [...document.querySelectorAll('.cr-origine')].map(b => b.textContent); }), ['Née ici', 'Acheté'], T + ' : chantier EDE, campagnes suivantes : née ici | acheté');
  check(erreurs.length === 0, T + ' : erreurs JS : ' + erreurs.join(' | '));
  console.log('OK ' + T + ' : inventaire de départ, carte « Classer les entrées », effectifs, Déclaration, création.');
  await ctx.close();
}
await browser.close();
