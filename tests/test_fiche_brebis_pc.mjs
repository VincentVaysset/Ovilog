/* Fiche brebis PC (refonte d'après la maquette « PC — Fiche brebis ») : fil (‹ › dans l'ordre exact de la liste Brebis), bandeau (EID, naissance, âge,
   pastilles, Soin / Mouvement / Note / PDF fiche, menu ⋯), 5 tuiles, colonne gauche (Identité, Généalogie, Notes), onglets Vue d'ensemble ·
   Repro & écho · Contrôles · Sanitaire · Mouvements · Carrière, PDF de la fiche. Jeu SYNTHÉTIQUE (lib/jeu_fiche_brebis.mjs), horloge figée.
   1. tous les cas, tous les onglets, suivi CLS, CLO et sans suivi : rendu sans « undefined » / « NaN », lecture seule ;
   2. mêmes chiffres que les règles et les autres écrans : statut repro (liste Brebis), prolificité (calculProlificite), lactation N-1 et classe
      (Lots PC, Tri des agnelles), réussite IA / éponge (règle des Lots PC, resultatIAPourCampagne ; éponge : classementMiseBasLot) ;
   3. mêmes données que la fiche MOBILE (soins et délais, échos, mouvements, notes, contrôles, carrière, n° de travail) ;
   4. chaque geste marche (onglets, ajouts, Modifier / Suppr. + Annuler, vide définitive, devenir d'un agneau, menu ⋯, mise à la traite) ;
   5. ‹ › : ordre exact de la liste (tri et recherche compris, onglet Sorties aussi), boutons grisés aux bouts, absents hors de la liste ;
   6. Contrôles : campagne en cours d'office, sinon message + « Voir la campagne … », courbe, cellules, index CLS / CLO ;
   7. Sanitaire : bandeau « délai en cours » seulement si une reprise est à venir, reprise = dernier jour + 1, règle bio si bio ;
   8. Carrière : une ligne par campagne, date de mise bas SIEOL notée « (SIEOL) », clic = détail ;
   9. cas : avortée, pseudogestation, vide définitive, adoption donnée / reçue, achetée sans rien, sortie, agnelle devenue brebis ;
   10. PDF de la fiche : A4, identité, généalogie, campagne, carrière, aucun texte sous 7 pt, export direct (sans page de tri).
   La fiche mobile reste identique : test_fiche_brebis_mobile_ref. */
import { chromium } from 'playwright';
import { spawnSync } from 'child_process';
import { writeFileSync, mkdtempSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { jeuFicheBrebis } from './lib/jeu_fiche_brebis.mjs';
import { lirePdfMots } from './lib/pdf_texte.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
function taillePolicePdfMin(octets) {
  const f = path.join(mkdtempSync(path.join(tmpdir(), 'ovilog-fbp-')), 'f.pdf'); writeFileSync(f, Buffer.from(octets));
  const r = spawnSync('python3', ['-I', '-c', "import sys, pymupdf as m\nd = m.open(sys.argv[1])\nprint(min(s['size'] for p in d for b in p.get_text('dict')['blocks'] for l in b.get('lines', []) for s in l['spans'] if s['text'].strip()))", f], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('PyMuPDF : ' + r.stderr.slice(0, 200));
  return +r.stdout.trim();
}
const browser = await chromium.launch(LAUNCH);
const erreurs = [];
const ouvrir = async (pc) => {
  const ctx = await browser.newContext({ viewport: pc ? { width: 1440, height: 1000 } : { width: 390, height: 844 } });
  const p = await ctx.newPage();
  if (pc) await p.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
  await p.clock.setFixedTime(new Date('2026-12-04T09:00:00'));
  p.on('pageerror', e => erreurs.push(e.message));
  p.on('dialog', d => d.accept());
  await p.goto(URL_APP, { waitUntil: 'load' }); await p.waitForTimeout(300);
  return p;
};
const pc = await ouvrir(true), mob = await ouvrir(false);
const fiche = (p, id, onglet) => p.evaluate(([id, onglet]) => { detailOrigin = 'list'; previousDetailId = null; navFicheBrebis = null; ficheBrebisTabSheepId = id; ficheBrebisPcSheepId = null; ficheBrebisTab = onglet || 'ensemble'; render('detail', id); }, [id, onglet]);
const texte = (p, sel) => p.evaluate(sel => { const e = document.querySelector(sel); return e ? e.innerText.replace(/\s+/g, ' ').trim() : null; }, sel);
const lignes = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel + ' tbody tr:not(.soin-com-ligne)')].map(tr => [...tr.cells].map(c => c.innerText.replace(/\s+/g, ' ').trim())), sel);
const tuiles = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel + ' .tuile-pc')].map(t => [t.querySelector('.brd-kpi-l').textContent.trim(), t.querySelector('.brd-kpi-v').textContent.trim()]), sel || '.fbp-tuiles');
const ONGLETS = ['ensemble', 'repro', 'ctrl', 'sanit', 'mouv', 'carriere'];

// ---------------------------------------------------------------- 1. tous les cas, tous les onglets, CLS / CLO / sans suivi
for (const suivi of ['cls', 'clo', null]) {
  const { ids } = await pc.evaluate(jeuFicheBrebis, suivi);
  const r = await pc.evaluate(([ids, ONGLETS]) => {
    const avant = JSON.stringify(DB), pb = [];
    ids.forEach(id => ONGLETS.forEach(t => {
      detailOrigin = 'list'; ficheBrebisTabSheepId = id; ficheBrebisTab = t; render('detail', id);
      const f = document.getElementById('fiche-brebis-pc'), txt = f ? f.innerText : '';
      if (!f) pb.push(id + '/' + t + ' : pas de fiche PC');
      if (/undefined|NaN|\[object|\bnull\b/.test(txt)) pb.push(id + '/' + t + ' : ' + (txt.match(/.{0,40}(undefined|NaN|\[object|\bnull\b).{0,40}/) || [''])[0]);
      if (document.querySelector('.fiche-tab-btn, .swipe-wrap')) pb.push(id + '/' + t + ' : élément de la fiche mobile sur PC');
      if (document.querySelector('.fbp-onglet.selected').dataset.onglet !== t) pb.push(id + '/' + t + ' : onglet');
    }));
    return { pb, lectureSeule: JSON.stringify(DB) === avant };
  }, [ids, ONGLETS]);
  eq(r.pb, [], (suivi || 'sans suivi') + ' : chaque cas, chaque onglet');
  check(r.lectureSeule, (suivi || 'sans suivi') + ' : la fiche ne modifie rien');
}
console.log('OK 1 tous les cas, tous les onglets (CLS, CLO, sans suivi), lecture seule');

// ---------------------------------------------------------------- 2. mêmes chiffres que les règles et les autres écrans
await pc.evaluate(jeuFicheBrebis, 'cls');
await fiche(pc, 'fIA');
eq(await tuiles(pc), [['mises bas', '3'], ['prolificité moyenne', '1,33'], ['lactation N-1', '312,5 L'], ['moyenne des lactations (SIEOL)', '296,3 L'], ['réussite IA / éponge', '2 / 2']], 'fIA : tuiles');
const regles = await pc.evaluate(() => {
  const s = findSheep('fIA'), ag = s.agnelages.filter(a => a.date);
  const lotsPc = campagnesIAColonnes().filter(c => c <= DB.campagneDebut).map(c => resultatIAPourCampagne(s, c));
  const tri = triAgnellesDonnees().aTrier.find(x => cleanEid(x.eid) === cleanEid(s.agnelages[0].lambs[0].eid));
  return { prolif: fmtDecimal(calculProlificite(ag.reduce((n, a) => n + a.lambs.length, 0), ag.length), 2), lotsPrise: lotsPc.filter(r => r === 'prise').length, lotsTranchees: lotsPc.filter(r => r === 'prise' || r === 'non_prise').length,
    lotsLact: lactationPrecedenteBrebis(s.eid), triMere: tri ? [tri.lactMere, tri.classeMere] : null,
    statuts: DB.brebis.map(b => [b.id, statutReproductionCampagne(b)]) };
});
eq([regles.prolif, regles.lotsPrise + ' / ' + regles.lotsTranchees], ['1,33', '2 / 2'], 'prolificité = calculProlificite ; réussite IA = Lots PC (resultatIAPourCampagne)');
eq([regles.lotsLact.lactation, regles.lotsLact.classe], [312.5, 2], 'lactation N-1 et classe = Lots PC (lactationPrecedenteBrebis)');
eq(regles.triMere, [312.5, 2], 'Tri des agnelles : lactation N-1 et classe de la mère = tuile et pastille de la fiche');
check(/Classe 2/.test(await texte(pc, '.fbp-pastilles')), 'pastille « Classe 2 » (campagne précédente)');
for (const [id, st] of regles.statuts) {
  await fiche(pc, id);
  check((await texte(pc, '.fbp-pastilles')).includes(st), id + ' : pastille statut repro = statutReproductionCampagne (« ' + st + ' », celui de la liste Brebis)');
}
await fiche(pc, 'fEP');
eq((await tuiles(pc))[4], ['réussite IA / éponge', '1 / 1'], 'fEP : éponge réussie (classementMiseBasLot « directe »)');
await fiche(pc, 'fMN');
eq((await tuiles(pc))[4], ['réussite IA / éponge', '—'], 'fMN : jamais en lot : « — »');
console.log('OK 2 tuiles et pastilles = règles, Lots PC, Tri des agnelles, liste Brebis');

// ---------------------------------------------------------------- 3. mêmes données que la fiche mobile
await mob.evaluate(jeuFicheBrebis, 'cls');
for (const id of ['fIA', 'fMN', 'fEP', 'fAV', 'fVD', 'fAD', 'fACH', 'fSO']) {
  const m = {};
  for (const t of ['sanit', 'repro', 'mouv', 'notes', 'ctrl', 'ident']) {
    await fiche(mob, id, t);
    m[t] = await mob.evaluate(() => ({ swipes: [...document.querySelectorAll('.swipe-wrap')].map(w => w.dataset.kind), txt: document.getElementById('app').innerText.replace(/\s+/g, ' ') }));
  }
  const n = kind => Object.values(m).reduce((s, x) => s + x.swipes.filter(k => k === kind).length, 0);
  await fiche(pc, id, 'sanit'); const soins = await lignes(pc, '#fbp-soins');
  await fiche(pc, id, 'repro'); const echos = await lignes(pc, '#fbp-echos');
  await fiche(pc, id, 'mouv'); const mvts = await lignes(pc, '#fbp-mouvements');
  await fiche(pc, id, 'ctrl'); const ctrls = await lignes(pc, '#fbp-controles');
  const nbNotes = await pc.evaluate(() => document.querySelectorAll('#fbp-notes .fbp-note').length);
  eq([soins.length, echos.length, mvts.length, nbNotes], [n('sanitaire'), n('echographies'), n('mouvements'), n('notes')], id + ' : soins, échos, mouvements, notes = fiche mobile');
  // délai d'attente : « jusqu'au X » sur le mobile, reprise X + 1 jour sur PC
  const delais = await pc.evaluate(id => findSheep(id).sanitaire.map(s => [delaiLaitDernierJourSoin(s), delaiViandeDernierJourSoin(s)]), id);
  delais.forEach(([l]) => { if (l) check(m.sanit.txt.includes(l.slice(8, 10) + '/' + l.slice(5, 7) + '/' + l.slice(0, 4)), id + ' : délai lait du mobile ' + l); });
  const reprisesPc = soins.map(r => r[r.length - 3]).filter(x => x !== '—').sort();
  const reprisesAttendues = await pc.evaluate(id => findSheep(id).sanitaire.map(s => delaiLaitDernierJourSoin(s)).filter(Boolean).map(f => formatDateFr(addDaysToDateStr(f, 1))).sort(), id);
  eq(reprisesPc, reprisesAttendues, id + ' : reprise lait = dernier jour du délai + 1');
  // contrôles de la campagne en cours : mêmes quantités
  const qMob = (m.ctrl.txt.match(/(\d+) mL/g) || []).map(x => x.replace(' mL', '')).sort();
  eq(ctrls.filter(r => /^C/.test(r[0])).map(r => r[2]).filter(q => q !== 'sans lait').sort(), qMob, id + ' : contrôles de la campagne = fiche mobile');
  // n° de travail
  await fiche(pc, id);
  const numPc = (await lignes(pc, '#fbp-identite')).length, ident = await texte(pc, '#fbp-identite .fbp-kv');
  check(numPc === 0 && m.ident.txt.includes(ident.match(/N° de travail (.*?) N° d'ordre/)[1]), id + ' : n° de travail = fiche mobile');
}
// carrière : lactation et classe d'une campagne passée = carte de la campagne sur le mobile
await fiche(mob, 'fIA', 'carriere');
const carMob = await mob.evaluate(() => document.getElementById('app').innerText.replace(/\s+/g, ' '));
await fiche(pc, 'fIA', 'carriere');
const carPc = await lignes(pc, '#fbp-carriere');
const r2026 = carPc.find(r => r[0] === '2026');
check(r2026 && carMob.includes('Campagne 2026 Bilan de lactation ' + r2026[4]) && carMob.includes(r2026[5] + ' j de traite Classe ' + r2026[6]), 'carrière 2026 : lactation, jours, classe = carte mobile : ' + JSON.stringify(r2026));
console.log('OK 3 mêmes données que la fiche mobile (soins et délais, échos, mouvements, notes, contrôles, carrière, n° de travail)');

// ---------------------------------------------------------------- 4. gestes
await pc.evaluate(jeuFicheBrebis, 'cls');
await fiche(pc, 'fIA');
for (const t of ONGLETS) {
  await pc.click(`.fbp-onglet[data-onglet="${t}"]`);
  eq(await pc.evaluate(() => [document.querySelector('.fbp-contenu').dataset.onglet, document.querySelector('.fbp-onglet[aria-selected="true"]').dataset.onglet]), [t, t], 'onglet ' + t);
}
const vue = () => pc.evaluate(() => currentView);
await fiche(pc, 'fIA'); await pc.click('#btn-add-sanitaire');
eq([await vue(), await pc.evaluate(() => carnetSanitaireEtat && [...carnetSanitaireEtat.selection].join(','))], ['sanitaire', '250000045632001'], 'Soin : Carnet sanitaire, brebis présélectionnée');
await fiche(pc, 'fIA'); await pc.click('#btn-add-mouvement'); eq(await vue(), 'add-mouvement', 'Mouvement');
await fiche(pc, 'fIA'); await pc.click('#btn-add-note'); eq(await vue(), 'add-note', 'Note');
await fiche(pc, 'fIA'); await pc.click('.fbp-add-note'); eq(await vue(), 'add-note', 'Notes › Ajouter');
await fiche(pc, 'fIA'); await pc.click('#fbp-notes .fbp-mod');
eq([await vue(), await pc.evaluate(() => editContext && editContext.kind)], ['add-note', 'notes'], 'note › Modifier');
const avantSup = await pc.evaluate(() => JSON.stringify(findSheep('fIA')));
await fiche(pc, 'fIA'); await pc.click('#fbp-notes .fbp-sup');
eq(await pc.evaluate(() => findSheep('fIA').notes.length), 1, 'note › Suppr. : un geste, sans confirm()');
await pc.click('#sup-snack-annuler');
check(await pc.evaluate(a => JSON.stringify(findSheep('fIA')) === a, avantSup), 'note › Annuler : fiche exacte d\'avant');
await fiche(pc, 'fIA', 'repro'); await pc.click('#fbp-echos .fbp-sup');
eq(await pc.evaluate(() => findSheep('fIA').echographies.length), 1, 'écho › Suppr.');
await fiche(pc, 'fIA', 'repro'); await pc.click('#fbp-mise-bas .fbp-mod');
eq([await vue(), await pc.evaluate(() => editContext && editContext.kind)], ['add-agnelage', 'agnelages'], 'mise bas › Modifier');
await fiche(pc, 'fIA', 'sanit'); await pc.click('#fbp-soins .fbp-mod'); eq(await vue(), 'sanitaire', 'soin › Modifier (Carnet sanitaire)');
await fiche(pc, 'fIA', 'mouv'); await pc.click('#fbp-mouvements .fbp-mod'); eq([await vue(), await pc.evaluate(() => editContext.kind)], ['add-mouvement', 'mouvements'], 'mouvement › Modifier');
await fiche(pc, 'fIA', 'repro'); await pc.click('#fbp-devenir .btn-lamb-vendu');
check(!!(await pc.$('#lambsortie-confirm')), 'devenir d\'un agneau : fenêtre de vente');
await pc.evaluate(() => document.querySelectorAll('.modal-overlay, .sheet-overlay').forEach(x => x.remove()));
await fiche(pc, 'fAD', 'repro'); await pc.click('#btn-marquer-vide-def');
check(await pc.evaluate(() => estVideDefinitiveCampagne(findSheep('fAD'))) && /Vide définitive/.test(await texte(pc, '.fbp-pastilles')), 'Marquer vide définitive (fAD) : pastille');
await fiche(pc, 'fAV');
await pc.click('#pt-badge-attendue button:first-child');
check(await pc.evaluate(() => situationTraiteCampagne(findSheep('fAV')).source === 'miseTraite'), 'Mise à la traite depuis le bandeau « Attendue à la traite »');
check(/Mise à la traite/.test(await texte(pc, '.fbp-pastilles')), 'pastille « Mise à la traite »');
// menu ⋯
await fiche(pc, 'fACH');
check(await pc.evaluate(() => document.getElementById('fbp-menu').hidden), 'menu ⋯ fermé d\'office');
await pc.click('#fbp-menu-btn');
check(await pc.isVisible('#btn-corriger-eid') && await pc.isVisible('#btn-modifier-numeros-travail-sieol') && await pc.isVisible('#btn-delete-sheep'), 'menu ⋯ (fACH, sans historique) : Corriger l\'EID, n° de travail, Supprimer');
await pc.click('.fbp-tuiles');
check(await pc.evaluate(() => document.getElementById('fbp-menu').hidden), 'menu ⋯ : refermé par un clic ailleurs');
await pc.click('#fbp-menu-btn'); await pc.click('#btn-delete-sheep');
check(!!(await pc.$('#sup-confirm')), 'Supprimer : message de la charte');
await pc.evaluate(() => document.getElementById('sup-confirm').remove());
await fiche(pc, 'fIA'); await pc.click('#fbp-menu-btn');
check(!(await pc.$('#btn-delete-sheep')) && /Suppression impossible/.test(await texte(pc, '#fbp-menu')) && !(await pc.$('#btn-corriger-eid')), 'menu ⋯ (fIA, historique) : suppression et correction de l\'EID impossibles, dit en clair');
await pc.click('#btn-modifier-numeros-travail-sieol');
check(await pc.evaluate(() => !!document.querySelector('.sheet-overlay, .modal-overlay')), 'Modifier le n° de travail : fenêtre');
await pc.evaluate(() => document.querySelectorAll('.modal-overlay, .sheet-overlay').forEach(x => x.remove()));
await fiche(pc, 'fSO');
check(!!(await pc.$('#bandeau-regul-fiche')) && /Vendu/.test(await texte(pc, '.fbp-pastilles')), 'fSO : bandeau « à régulariser » et pastille « Vendu »');
console.log('OK 4 gestes : onglets, ajouts, Modifier / Suppr. + Annuler, vide définitive, devenir, mise à la traite, menu ⋯');

// ---------------------------------------------------------------- 5. ‹ › dans l'ordre exact de la liste Brebis
await pc.evaluate(jeuFicheBrebis, 'cls');
await pc.evaluate(() => { ongletListeAnimaux.brebis = 'actives'; render('list'); });
await pc.click('.tt-tete[data-tt="brebis-liste"][data-col="num"]'); await pc.click('.tt-tete[data-tt="brebis-liste"][data-col="num"]');   // n° décroissant
const ordre = await pc.evaluate(() => [...document.querySelectorAll('#brebis-liste .list-table-row')].map(r => r.querySelector('.list-row-ident').innerText.replace(/\s+/g, ' ').trim()));
const nums = ordre;
check(ordre.length >= 5, 'liste : au moins 5 brebis');
await pc.click('#brebis-liste .list-table-row[data-i="1"]');
const pos = () => texte(pc, '#fbp-position');
const numFiche = () => pc.evaluate(() => numeroAnimal(findSheep(currentSheepId)));
const attenduOrdre = await pc.evaluate(() => navFicheBrebis.map(id => numeroAnimal(findSheep(id))));
eq((await pos()).replace(/^.* · /, ''), '2 sur ' + nums.length, 'position « 2 sur N »');
await pc.click('#fbp-prec');
eq([await numFiche(), (await pos()).replace(/^.* · /, ''), await pc.isDisabled('#fbp-prec')], [attenduOrdre[0], '1 sur ' + nums.length, true], '‹ : la précédente de la liste, grisé au début');
const parcours = [await numFiche()];
while (!(await pc.isDisabled('#fbp-suiv'))) { await pc.click('#fbp-suiv'); parcours.push(await numFiche()); }
eq(parcours, attenduOrdre, '› : toute la liste, grisé à la fin');
check(parcours.length === ordre.length && parcours.every((n, i) => ordre[i].startsWith(n)), '‹ › dans l\'ordre exact des lignes de l\'écran (tri par n° décroissant) : ' + JSON.stringify([parcours, ordre]));
await pc.evaluate(() => { ficheBrebisTab = 'sanit'; render('detail', currentSheepId); }); await pc.click('#fbp-prec');
eq(await pc.evaluate(() => document.querySelector('.fbp-contenu').dataset.onglet), 'sanit', '‹ › : même onglet sur la brebis suivante');
await pc.click('#fbp-retour'); eq(await vue(), 'list', '« ← Brebis » : retour à la liste');
// recherche : seulement les brebis montrées
await pc.fill('#scan-open', '100'); await pc.waitForTimeout(200);
const nFiltre = await pc.evaluate(() => document.querySelectorAll('#brebis-liste .list-table-row').length);
check(nFiltre === 2, 'recherche « 100 » : 2 brebis montrées (' + nFiltre + ')');
await pc.click('#brebis-liste .list-table-row[data-i="0"]');
eq((await pos()).replace(/^.* · /, ''), '1 sur 2', 'recherche : ‹ › sur les seules brebis montrées');
// onglet Sorties
await pc.evaluate(() => { ongletListeAnimaux.brebis = 'sorties'; render('list'); });
await pc.click('.sortie-ligne');
eq([await numFiche(), (await pos()).replace(/^.* · /, ''), await pc.isDisabled('#fbp-prec'), await pc.isDisabled('#fbp-suiv')], ['1009', '1 sur 1', true, true], 'onglet Sorties : ‹ › sur les sorties montrées');
await pc.evaluate(() => { ongletListeAnimaux.brebis = 'actives'; });
// hors de la liste : pas de ‹ ›
await pc.evaluate(() => { detailOrigin = 'bilan-campagne'; render('detail', 'fIA'); });
check(!(await pc.$('.fbp-nav')) && (await texte(pc, '#fbp-retour')) === '← Retour', 'ouverte d\'ailleurs : ni ‹ › ni « Brebis »');
await pc.evaluate(() => { detailOrigin = 'list'; navFicheBrebis = DB.brebis.map(b => b.id); render('detail', 'fIA'); });
await pc.click('#btn-voir-mere-sheep');
eq([await numFiche(), !!(await pc.$('.fbp-nav'))], ['5001', false], '« Voir la mère » : fiche de la mère, sans ‹ ›');
console.log('OK 5 ‹ › dans l\'ordre exact de la liste (tri, recherche, Sorties), grisés aux bouts, absents hors de la liste');

// ---------------------------------------------------------------- 6. Contrôles
await fiche(pc, 'fEP', 'ctrl');
check(/Aucun contrôle laitier enregistré pour la campagne 2027/.test(await texte(pc, '#fbp-controles')) && (await texte(pc, '#fbp-ctrl-voir')) === 'Voir la campagne 2026', 'fEP : campagne en cours sans contrôle, « Voir la campagne 2026 »');
await pc.click('#fbp-ctrl-voir');
eq((await lignes(pc, '#fbp-controles')).map(r => r.slice(0, 3)), [['C1', '10/12/2025', '1200']], 'fEP : contrôles de 2026');
eq(await pc.evaluate(() => [...document.querySelectorAll('#fbp-ctrl-campagne option')].map(o => o.textContent)), ['2027 (en cours)', '2026'], 'choix de la campagne');
eq(await tuiles(pc, '#fbp-controles'), [['contrôles avec lait', '1'], ['lactation totale (SIEOL)', '250,0 L'], ['jours de traite (SIEOL)', '200'], ['classe', '1']], 'fEP 2026 : tuiles du Bilan SIEOL');
await fiche(pc, 'fIA', 'ctrl');
check(!!(await pc.$('#fbp-courbe .pc-bar')) && !!(await pc.$('#fbp-controles .cl-cellules-hautes')) && !!(await pc.$('#pt-bloc-fiche')), 'fIA : courbe en mL, cellules hautes (950 000 > 800 000), carte Traite');
check(!!(await pc.$('#index-num-lactation')) && !(await tuiles(pc, '#fbp-controles')).some(t => t[0] === 'n° de lactation'), 'CLS : carte Index (n° de lactation), pas répété en tuile');
await pc.selectOption('#fbp-ctrl-campagne', '2025');
eq((await lignes(pc, '#fbp-controles')).map(r => [r[0], r[2], r[3]]), [['C1', '1500', '—'], ['C2', '1300', '08 · Mammite'], ['C3', 'sans lait', '09 · Tarie']], 'fIA 2026 : contrôles par n°, « sans lait », codes');
await pc.evaluate(jeuFicheBrebis, 'clo');
await fiche(pc, 'fIA', 'ctrl');
check(/Index ISOL 108/.test(await texte(pc, '.fbp-contenu')) && !/Classe/.test(await texte(pc, '.fbp-pastilles')), 'CLO : index ISOL, aucune classe');
await pc.evaluate(jeuFicheBrebis, null);
await fiche(pc, 'fIA', 'ctrl');
check(!(await pc.$('#index-num-lactation')) && (await tuiles(pc, '#fbp-controles')).some(t => t[0] === 'n° de lactation' && t[1] === '4e lactation'), 'sans suivi : pas de carte Index, n° de lactation en tuile');
console.log('OK 6 Contrôles : campagne en cours, « Voir la campagne », courbe, cellules, index CLS / CLO');

// ---------------------------------------------------------------- 7. Sanitaire
await pc.evaluate(jeuFicheBrebis, 'cls');
await fiche(pc, 'fIA', 'sanit');
eq(await texte(pc, '#fbp-delai-en-cours'), 'Délai d\'attente en cours Lait : reprise le 08/12/2026 · Viande : reprise le 29/12/2026', 'fIA : délai en cours (reprise = dernier jour + 1)');
eq(await tuiles(pc, '.fbp-contenu'), [['soins sur 12 mois', '3'], ['dernier soin', '30/11/2026']], 'fIA : tuiles (sans bio)');
check(!/Règle bio/.test(await texte(pc, '#fbp-soins')), 'sans bio : pas de ligne « Règle bio »');
await pc.evaluate(() => { DB.exploitation.elevageBio = true; });
await fiche(pc, 'fIA', 'sanit');
check((await tuiles(pc, '.fbp-contenu')).some(t => /^règle bio/.test(t[0])) && /Règle bio : selon le réglage de chaque produit/.test(await texte(pc, '#fbp-soins')), 'bio : tuile règle bio et ligne « selon le réglage de chaque produit »');
await pc.evaluate(() => { DB.exploitation.elevageBio = false; });
await fiche(pc, 'fMN', 'sanit');
check(!(await pc.$('#fbp-delai-en-cours')) && /Aucun soin enregistré/.test(await texte(pc, '#fbp-soins')), 'fMN : ni bandeau, ni soin');
console.log('OK 7 Sanitaire : délai en cours, reprises, tuiles, règle bio');

// ---------------------------------------------------------------- 8. Carrière
await fiche(pc, 'fEP', 'carriere');
check((await lignes(pc, '#fbp-carriere')).some(r => r[0] === '2026' && r[2] === '30/11/2025 (SIEOL)'), 'fEP : mise bas 2026 du Bilan SIEOL, notée « (SIEOL) »');
await fiche(pc, 'fIA', 'carriere');
eq((await lignes(pc, '#fbp-carriere')).map(r => r[0]), ['2027 en cours', '2026', '2025'], 'une ligne par campagne, la plus récente en haut');
await pc.click('#fbp-carriere tbody tr[data-camp="2025"]');
const det = await texte(pc, '#fbp-detail-carriere');
check(/n°63003 Mâle Vendu/.test(det) && /Mise bas du 15\/11\/2025 · code IA/.test(det) && /2 contrôles avec lait · tarie au 3e contrôle/.test(det) && /Écho du 10\/08\/2025 : pleine/.test(det), 'clic : détail (agneaux et devenir, repro, traite) : ' + det);
await pc.click('#fbp-carriere tbody tr[data-camp="2025"]');
check(!(await pc.$('#fbp-detail-carriere')), 'second clic : détail refermé');
await fiche(pc, 'fIA', 'ensemble'); await pc.click('.fbp-carriere tbody tr[data-camp="2024"]');
check(await pc.evaluate(() => document.querySelector('.fbp-contenu').dataset.onglet === 'carriere') && !!(await pc.$('#fbp-detail-carriere')), 'Vue d\'ensemble : clic sur une campagne = onglet Carrière, détail ouvert');
console.log('OK 8 Carrière : une ligne par campagne, date SIEOL, détail au clic');

// ---------------------------------------------------------------- 9. cas
await fiche(pc, 'fAV');
check(/Avortement 20\/10\/2026 /.test(await texte(pc, '.fbp-etapes')), 'fAV : étape « Avortement » datée : ' + await texte(pc, '.fbp-etapes'));
eq((await tuiles(pc))[1], ['prolificité moyenne', '2,00'], 'fAV : avortons comptés dans les nés (calculProlificite)');
await fiche(pc, 'fPS'); check(/Pseudogestation/.test(await texte(pc, '.fbp-pastilles')), 'fPS : Pseudogestation');
await fiche(pc, 'fVD'); check(/Vide définitive/.test(await texte(pc, '.fbp-etapes')), 'fVD : étape mise bas « Vide définitive »');
await fiche(pc, 'fAD'); check((await lignes(pc, '#fbp-campagne')).some(r => /n°73005 \(adopté, né de 1002\)/.test(r[0]) && r[3] === 'Sous la mère'), 'fAD : agneau adopté reçu');
await fiche(pc, 'fMN'); check((await lignes(pc, '#fbp-campagne')).some(r => r[0] === 'n°73005' && r[3] === 'Adopté par 0007'), 'fMN : agneau donné à l\'adoption');
await fiche(pc, 'fACH');
eq(await tuiles(pc), [['mises bas', '0'], ['prolificité moyenne', '—'], ['lactation N-1', '—'], ['moyenne des lactations (SIEOL)', '—'], ['réussite IA / éponge', '—']], 'fACH : tuiles vides');
check(/Naissance campagne 2024 Entrée inconnue/.test(await texte(pc, '#fbp-identite')) && /Mère et père non renseignés/.test(await texte(pc, '#carte-genealogie')) && /Aucune note/.test(await texte(pc, '#fbp-notes')), 'fACH : achetée, entrée inconnue, généalogie et notes vides');
await fiche(pc, 'fIA');
check(/Naissance 20\/11\/2022, sur l'exploitation/.test(await texte(pc, '#fbp-identite')) && /Mère : FR 000456 51001 · n° de travail 5001/.test(await texte(pc, '#carte-genealogie')), 'fIA : née sur l\'exploitation (mise bas de sa mère), mère');
await fiche(pc, 'fIA', 'mouv');
eq((await lignes(pc, '#fbp-mouvements')).map(r => r.slice(0, 3)), [['01/09/2023', "Passage d'agnelle à brebis", '—'], ['20/11/2022', 'Naissance', '—']], 'fIA : agnelle devenue brebis, mouvements de sa fiche');
console.log('OK 9 cas : avortée, pseudogestation, vide définitive, adoptions, achetée, agnelle devenue brebis');

// ---------------------------------------------------------------- 10. PDF de la fiche
for (const [suivi, id] of [['cls', 'fIA'], ['clo', 'fIA'], [null, 'fACH'], ['cls', 'fSO']]) {
  await pc.evaluate(jeuFicheBrebis, suivi);
  const octets = await pc.evaluate(id => Array.from(buildFicheBrebisPdfBytes(findSheep(id))), id);
  const P = lirePdfMots(octets), t = P.mots.join(' ');
  check(P.tailles.every(x => Math.round(x[0]) === 595 && Math.round(x[1]) === 842), id + ' : PDF A4 portrait');
  for (const s of ['Fiche brebis', 'Identité', 'Généalogie', 'Campagne 2027 en cours', 'Carrière', 'Page 1/' + P.pages]) check(t.includes(s), id + ' (' + suivi + ') : PDF contient « ' + s + ' »');
  check(!/\.\.\.|…/.test(t), id + ' : PDF sans texte coupé');
  check(taillePolicePdfMin(octets) >= 7, id + ' : aucun texte sous 7 pt');
  if (id === 'fIA' && suivi === 'cls') check(t.includes('312,5 L') && t.includes('2 / 2') && t.includes('3125'), 'fIA : tuiles et n° dans le PDF');
}
await pc.evaluate(jeuFicheBrebis, 'cls');
await pc.evaluate(() => { window.__fichiers = []; saveOrShareBinaryFile = async (nom, octets) => { window.__fichiers.push([nom, octets.length]); }; });
await fiche(pc, 'fIA'); await pc.click('#btn-fiche-brebis-pdf'); await pc.waitForFunction(() => window.__fichiers.length === 1);
const f = await pc.evaluate(() => window.__fichiers[0]);
check(f[0] === 'fiche-brebis_3125_2026-12-04.pdf' && f[1] > 1000 && !(await pc.$('#tri-export-page, .tri-export-page')), 'PDF fiche : fichier daté, export direct (pas de page de tri) : ' + f[0]);
console.log('OK 10 PDF de la fiche : A4, contenu, lisibilité, export direct');

eq(erreurs, [], 'erreurs JS');
await browser.close();
console.log('test_fiche_brebis_pc : OK');
