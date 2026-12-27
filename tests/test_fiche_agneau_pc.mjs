/* Fiche AGNEAU PC (refonte sur le gabarit des fiches brebis, bélier, agnelle PC). Jeu SYNTHÉTIQUE (lib/jeu_fiche_agneau.mjs), horloge au 10/12/2026.
   1. tous les agneaux, tous les onglets (Vue d'ensemble · Sanitaire · Mouvements) : rien d'indéfini, aucun élément de la fiche mobile, lecture seule ;
   2. mêmes valeurs que la fiche mobile et les règles : n°, sexe, naissance, généalogie (même fonction), âge texteAgeAgneau, devenir
      devenirAgneauFiche, mode repro et portée = mise bas de la mère, frères et sœurs, soins sur 12 mois, bandeau « Délai d'attente en cours » ;
   3. « Bloque la mise à la traite » = règle d'« Attendue à la traite » : affichée seulement si l'agneau est sous la mère qui l'élève (adoption
      comprise), pas réglé et la mère allaitante ; une fois l'agneau vendu, la mère passe « attendue à la traite » et la mention disparaît ;
   4. chaque action : Soin, Mouvement, Note (bandeau et cartes), Vente / Mort / Annuler cette sortie (gestionnaires actuels), mère et mère
      adoptive cliquables, Modifier / Suppr. sur chaque soin, mouvement et note, onglets et « Tout voir » ;
   5. ‹ › seulement depuis la liste Agneaux PC, dans l'ordre exact de l'écran, grisés aux bouts ; absents depuis l'Inventaire ;
   6. PDF fiche A4 (charte, jamais sous 7 pt, rien de coupé, export direct) ;
   7. fiche agnelle PC : ‹ › aussi depuis Tri des agnelles › Gardées, ordre exact des lignes affichées (tri par colonne compris).
   Fiche mobile identique : test_fiche_agneau_mobile_ref. */
import { chromium } from 'playwright';
import { spawnSync } from 'child_process';
import { writeFileSync, mkdtempSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { jeuFicheAgneau } from './lib/jeu_fiche_agneau.mjs';
import { jeuFicheBrebis } from './lib/jeu_fiche_brebis.mjs';
import { jeuFichesBelierAgnelle } from './lib/jeu_fiches_belier_agnelle.mjs';
import { lirePdfMots } from './lib/pdf_texte.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
function taillePolicePdfMin(octets) {
  const f = path.join(mkdtempSync(path.join(tmpdir(), 'ovilog-fag-')), 'f.pdf'); writeFileSync(f, Buffer.from(octets));
  const r = spawnSync('python3', ['-I', '-c', "import sys, pymupdf as m\nd = m.open(sys.argv[1])\nprint(min(s['size'] for p in d for b in p.get_text('dict')['blocks'] for l in b.get('lines', []) for s in l['spans'] if s['text'].strip()))", f], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('PyMuPDF : ' + r.stderr.slice(0, 200));
  return +r.stdout.trim();
}
const E = n => '2500000456' + n;
const browser = await chromium.launch(LAUNCH);
const erreurs = [];
const ouvrir = async (pc) => {
  const p = await (await browser.newContext({ viewport: pc ? { width: 1440, height: 1000 } : { width: 390, height: 844 } })).newPage();
  if (pc) await p.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
  await p.clock.setFixedTime(new Date('2026-12-10T09:00:00'));
  p.on('pageerror', e => erreurs.push(e.message));
  p.on('dialog', d => d.accept());
  await p.goto(URL_APP, { waitUntil: 'load' }); await p.waitForTimeout(300);
  return p;
};
const pc = await ouvrir(true), mob = await ouvrir(false);
const agneau = (p, n, onglet, origine) => p.evaluate(([e, o, orig]) => { agneauDetailOrigin = orig || 'inventaire-actifs'; currentAgneauEid = e; ficheAgneauTabEid = e; ficheAgneauTab = o || 'ensemble'; render('agneau-detail'); }, [E(n), onglet, origine]);
const texte = (p, sel) => p.evaluate(sel => { const e = document.querySelector(sel); return e ? e.innerText.replace(/\s+/g, ' ').trim() : null; }, sel);
const lignes = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel + ' tbody tr')].map(tr => [...tr.cells].map(c => c.innerText.replace(/\s+/g, ' ').trim())), sel);
const tuiles = p => p.evaluate(() => [...document.querySelectorAll('.fbp-tuiles .tuile-pc')].map(t => [t.querySelector('.brd-kpi-l').textContent.trim(), t.querySelector('.brd-kpi-v').textContent.trim()]));
const vue = () => pc.evaluate(() => currentView);
const eids = await pc.evaluate(jeuFicheAgneau);
await mob.evaluate(jeuFicheAgneau);

// ---------------------------------------------------------------- 1. tous les agneaux, tous les onglets, lecture seule
{
  const r = await pc.evaluate(eids => {
    const avant = JSON.stringify(DB), pb = [];
    ['ensemble', 'sanit', 'mouv'].forEach(o => eids.forEach(e => {
      agneauDetailOrigin = 'inventaire-actifs'; currentAgneauEid = e; ficheAgneauTabEid = e; ficheAgneauTab = o; render('agneau-detail');
      const f = document.querySelector('#fiche-agneau-pc'), t = f ? f.innerText : '';
      if (!f) pb.push(e + '/' + o + ' : pas de fiche PC');
      if (/undefined|NaN|\[object|\bnull\b/.test(t)) pb.push(e + '/' + o + ' : ' + (t.match(/.{0,40}(undefined|NaN|\[object|\bnull\b).{0,40}/) || [''])[0]);
      if (document.querySelector('.fiche-tab-btn, .swipe-wrap')) pb.push(e + '/' + o + ' : élément de la fiche mobile');
      if (document.querySelector('.fbp-onglet.selected').dataset.onglet !== o) pb.push(e + '/' + o + ' : onglet');
      if (document.querySelector('#fbp-menu-btn')) pb.push(e + ' : menu ⋯ (aucune action rare pour un agneau)');
    }));
    return { pb, lecture: JSON.stringify(DB) === avant };
  }, eids);
  eq(r.pb, [], 'fiches PC de tous les agneaux, tous les onglets');
  check(r.lecture, 'affichage seul : rien n\'est écrit');
  console.log('OK 1 ' + eids.length + ' agneaux × 3 onglets, lecture seule');
}

// ---------------------------------------------------------------- 2. mêmes valeurs que la fiche mobile et les règles
const mobile = async (n, onglet) => mob.evaluate(([e, o]) => { agneauDetailOrigin = 'agneaux'; currentAgneauEid = e; ficheAgneauTabEid = e; ficheAgneauTab = o; render('agneau-detail'); return document.getElementById('app').innerText.replace(/\s+/g, ' ').trim(); }, [E(n), onglet]);
await agneau(pc, '71001');
eq(await tuiles(pc), [['âge', '20 j'], ['mère', '590'], ['devenir', 'Sous la mère'], ['soins sur 12 mois', '2']], 'a1 : tuiles (texteAgeAgneau, numeroAnimal de la mère, devenirAgneauFiche, soins sur 12 mois)');
eq(await pc.evaluate(() => [texteAgeAgneau('2026-11-20'), devenirAgneauFiche(DB.brebis[0].agnelages[0].lambs[0], DB.brebis[0])]), ['20 j', 'Sous la mère'], 'a1 : mêmes fonctions que la liste et la fiche mobile');
const identPc = await texte(pc, '#fbp-identite');
const identMob = await mobile('71001', 'ident');
for (const v of ['FR 000456 71001', '250 0 000456 71001', 'Mâle', '20/11/2026']) check(identPc.includes(v) && identMob.includes(v), 'a1 : identité PC = mobile (« ' + v + ' ») : ' + identPc);
check(/N° d'ordre n°71001/.test(identPc) && /Naissance le 20\/11\/2026, sur l'exploitation/.test(identPc) && /Campagne 2027/.test(identPc) && !/N° de travail/.test(identPc), 'a1 : identité (n° d\'ordre, naissance, campagne ; pas de n° de travail) : ' + identPc);
const genPc = await texte(pc, '#carte-genealogie'), genMob = await mob.evaluate(e => { agneauDetailOrigin = 'agneaux'; currentAgneauEid = e; ficheAgneauTabEid = e; ficheAgneauTab = 'genealogie'; render('agneau-detail'); return document.querySelector('#app .card').innerText.replace(/\s+/g, ' ').trim().replace(/^Généalogie /, ''); }, E('71001'));
check(genPc.replace(/^Généalogie /, '').includes(genMob.trim()), 'a1 : généalogie = fiche mobile (même fonction) : ' + genPc + ' / ' + genMob);
check(/Mère : FR 000456 69001 · n° de travail 590 Classe 2 · Lactation 2026 : 312,5 L/.test(genPc) && /Père \(IA\) : FR 000012 40518 · ISOL 112,5/.test(genPc), 'a1 : mère (classe, lactation), père IA et ISOL : ' + genPc);
check(/Sous la mère/.test(await texte(pc, '.fbp-pastilles')) && /Né IA/.test(await texte(pc, '.fbp-pastilles')) && /Mâle/.test(await texte(pc, '.fbp-pastilles')), 'a1 : pastilles (sexe, devenir, « Né IA »)');
check(/Mise bas 20\/11\/2026 Mode repro IA Portée Triple/.test(await texte(pc, '#fbp-naissance')), 'a1 : naissance et portée = mise bas de la mère : ' + await texte(pc, '#fbp-naissance'));
eq(await lignes(pc, '#fbp-naissance'), [['n°71002', 'Femelle', 'Vendu'], ['sans n°', 'Mort-né', 'Mort-né']], 'a1 : frères et sœurs et leur devenir (devenirAgneauFiche)');
await agneau(pc, '71001', 'sanit');
check(/Délai d'attente en cours Viande : reprise le 03\/01\/2027/.test(await texte(pc, '#fbp-delai-en-cours')), 'a1 : bandeau du délai viande (dernier jour + 1)');
eq((await lignes(pc, '#fbp-soins')).map(l => l[0]), ['05/12/2026', '25/11/2026'], 'a1 : soins du plus récent au plus ancien');
await agneau(pc, '71004');
check(/Adopté par n°69003/.test(await texte(pc, '.fbp-pastilles')) && /Mère adoptive/.test(await texte(pc, '#carte-genealogie')), 'a4 : adopté (pastille, mère adoptive)');
console.log('OK 2 valeurs = fiche mobile, liste, mise bas de la mère, Sous délai');

// ---------------------------------------------------------------- 3. « Bloque la mise à la traite » = règle d'« Attendue à la traite »
{
  const mention = async n => { await agneau(pc, n); return texte(pc, '#fbp-bloque-traite'); };
  eq(await mention('71001'), 'Bloque la mise à la traite de 590', 'a1 : sous m1 allaitante');
  eq(await mention('71004'), 'Bloque la mise à la traite de n°69003', 'a4 : adopté, la mère qui l\'élève (m3)');
  eq(await mention('71005'), 'Bloque la mise à la traite de n°69003', 'a5 : sous m3 allaitante');
  eq(await mention('71006'), null, 'a6 : mère déjà mise à la traite : pas de mention');
  eq(await mention('71002'), null, 'a2 : vendu : pas de mention');
  // l'agneau vendu : sa mère passe « attendue à la traite » et la mention disparaît
  const r = await pc.evaluate(() => {
    const m1 = DB.brebis[0], a1 = m1.agnelages[0].lambs[0], avant = [situationTraiteCampagne(m1).code, estAttendueTraiteAffichee(m1)];
    const sauve = JSON.stringify(a1); a1.statutFinal = 'vendu';
    const apres = [situationTraiteCampagne(m1).code, estAttendueTraiteAffichee(m1)];
    agneauDetailOrigin = 'inventaire-actifs'; currentAgneauEid = a1.eid; render('agneau-detail');
    const plus = !document.getElementById('fbp-bloque-traite');
    Object.keys(a1).forEach(k => delete a1[k]); Object.assign(a1, JSON.parse(sauve));
    return { avant, apres, plus };
  });
  eq([r.avant, r.apres, r.plus], [['allaitante', false], ['attendue', true], true], 'a1 vendu : m1 attendue à la traite, plus de mention');
  console.log('OK 3 mention de traite = règle d\'« Attendue à la traite »');
}

// ---------------------------------------------------------------- 4. actions
await agneau(pc, '71001');
await pc.click('#btn-add-sanitaire-agneau'); eq(await vue(), 'sanitaire', 'Soin : Carnet sanitaire');
await agneau(pc, '71001'); await pc.click('#btn-add-mouvement-agneau'); eq(await vue(), 'add-mouvement-agneau', 'Mouvement');
await agneau(pc, '71001'); await pc.click('#btn-add-note-agneau'); eq(await vue(), 'add-note-agneau', 'Note (bandeau)');
await agneau(pc, '71001'); await pc.click('#fbp-add-note-agneau'); eq(await vue(), 'add-note-agneau', 'Note (carte « Ajouter »)');
await agneau(pc, '71001', 'sanit'); await pc.click('.fbp-add-soin'); eq(await vue(), 'sanitaire', 'Ajouter un soin (onglet Sanitaire)');
await agneau(pc, '71001', 'mouv'); await pc.click('.fbp-add-mouvement'); eq(await vue(), 'add-mouvement-agneau', 'Nouveau mouvement (onglet Mouvements)');
await agneau(pc, '71001'); await pc.click('#btn-voir-mere-agneau-fiche'); check(await pc.evaluate(() => currentView === 'detail' && currentSheepId === 'm1'), 'mère cliquable');
await agneau(pc, '71004'); await pc.click('.btn-voir-mere-adoptive-agneau-fiche'); check(await pc.evaluate(() => currentView === 'detail' && currentSheepId === 'm3'), 'mère adoptive cliquable');
await agneau(pc, '71001'); await pc.click('#btn-agneau-fiche-vendu'); check(await pc.evaluate(() => !!document.querySelector('.modal-overlay, .sheet-overlay')), 'Vente : fenêtre de vente (showLambSortieModal)');
await pc.evaluate(() => document.querySelectorAll('.modal-overlay, .sheet-overlay').forEach(o => o.remove()));
await agneau(pc, '71001'); await pc.click('#btn-agneau-fiche-mort'); check(await pc.evaluate(() => !!document.querySelector('.modal-overlay, .sheet-overlay')), 'Mort : fenêtre de mort');
await pc.evaluate(() => document.querySelectorAll('.modal-overlay, .sheet-overlay').forEach(o => o.remove()));
await agneau(pc, '71002'); check(!!(await pc.$('#btn-agneau-fiche-annuler')) && !(await pc.$('#btn-agneau-fiche-vendu')), 'a2 vendu : « Annuler cette sortie » seul');
await pc.click('#btn-agneau-fiche-annuler');   // confirmation actuelle (acceptée)
check(await pc.evaluate(() => !DB.brebis[0].agnelages[0].lambs[1].statutFinal), 'Annuler cette sortie : l\'agneau repasse en attente');
// Modifier / Suppr. sur chaque ligne (mêmes fonctions que le glisser du mobile)
await agneau(pc, '71001', 'sanit');
await pc.click('#fbp-soins .fbp-mod'); eq(await vue(), 'sanitaire', 'soin : Modifier ouvre le Carnet en modification');
await agneau(pc, '71001', 'sanit');
const nSoins = await pc.evaluate(() => DB.brebis[0].agnelages[0].lambs[0].sanitaire.length);
await pc.click('#fbp-soins .fbp-sup'); eq(await pc.evaluate(() => DB.brebis[0].agnelages[0].lambs[0].sanitaire.length), nSoins - 1, 'soin : Suppr. en un geste');
await agneau(pc, '71001', 'mouv'); await pc.click('#fbp-mouvements .fbp-mod'); eq(await vue(), 'add-mouvement-agneau', 'mouvement : Modifier');
await agneau(pc, '71001'); await pc.click('.fbp-note .fbp-mod'); eq(await vue(), 'add-note-agneau', 'note : Modifier');
await agneau(pc, '71001');
const nNotes = await pc.evaluate(() => DB.brebis[0].agnelages[0].lambs[0].notes.length);
await pc.click('.fbp-note .fbp-sup'); eq(await pc.evaluate(() => DB.brebis[0].agnelages[0].lambs[0].notes.length), nNotes - 1, 'note : Suppr.');
await pc.evaluate(jeuFicheAgneau);
await agneau(pc, '71001'); await pc.click('.fbp-onglet[data-onglet="mouv"]'); eq(await pc.evaluate(() => document.querySelector('.fbp-onglet.selected').dataset.onglet), 'mouv', 'onglets');
console.log('OK 4 actions');

// ---------------------------------------------------------------- 5. ‹ › depuis la liste Agneaux PC (ordre exact de l'écran)
{
  await pc.evaluate(() => render('agneaux'));
  const ordre = await pc.evaluate(() => [...document.querySelectorAll('#app [id^="agneau-item-"]')].map(c => (c.textContent.match(/n°(\d{5})/) || [])[1]));
  await pc.click('#agneau-item-1 .btn-voir-fiche-agneau');
  check(/← Agneaux/.test(await texte(pc, '.fbp-fil')) && new RegExp('2 sur ' + ordre.length).test(await texte(pc, '.fbp-fil')), 'fil « ← Agneaux » et « 2 sur N » : ' + await texte(pc, '.fbp-fil'));
  await pc.click('#fbp-suiv'); eq(await pc.evaluate(() => currentAgneauEid.slice(-5)), ordre[2], '› : agneau suivant de la liste');
  await pc.click('#fbp-prec'); await pc.click('#fbp-prec'); eq(await pc.evaluate(() => currentAgneauEid.slice(-5)), ordre[0], '‹ ‹ : premier de la liste');
  check(await pc.evaluate(() => document.getElementById('fbp-prec').disabled), '‹ grisé au début');
  await pc.evaluate(n => { currentAgneauEid = '2500000456' + n; render('agneau-detail'); }, ordre[ordre.length - 1]);
  check(await pc.evaluate(() => document.getElementById('fbp-suiv').disabled), '› grisé à la fin');
  await agneau(pc, '71001', 'ensemble', 'inventaire-actifs');
  check(!(await pc.$('#fbp-prec')) && /← Retour/.test(await texte(pc, '.fbp-fil')), 'depuis l\'Inventaire : pas de ‹ ›, « ← Retour »');
  console.log('OK 5 ‹ › dans l\'ordre de la liste Agneaux PC');
}

// ---------------------------------------------------------------- 6. PDF
for (const n of ['71001', '71004', '71002']) {
  const octets = await pc.evaluate(e => Array.from(buildFicheAgneauPdfBytes(findLambContextByEid(e))), E(n));
  const P = lirePdfMots(octets), t = P.mots.join(' ');
  check(P.tailles.every(x => Math.round(x[0]) === 595 && Math.round(x[1]) === 842), n + ' : A4 portrait');
  for (const s of ['Fiche agneau', 'FR 000456 ' + n, 'Identité', 'Généalogie', 'Naissance et portée', 'Devenir', 'Carnet sanitaire', 'Mouvements', 'Page 1/' + P.pages]) check(t.includes(s), n + ' : PDF contient « ' + s + ' »');
  check(!/\.\.\.|…/.test(t) && taillePolicePdfMin(octets) >= 7, n + ' : PDF sans texte coupé, jamais sous 7 pt');
  check(!/ \? /.test(t), n + ' : aucun caractère remplacé par « ? »');
}
check(lirePdfMots(await pc.evaluate(e => Array.from(buildFicheAgneauPdfBytes(findLambContextByEid(e))), E('71001'))).mots.join(' ').includes('Bloque la mise à la traite de 590'), '71001 : PDF, mention de traite');
await pc.evaluate(() => { window.__fichiers = []; saveOrShareBinaryFile = async (nom, o) => { window.__fichiers.push(nom); }; });
await agneau(pc, '71001'); await pc.click('#btn-fiche-agneau-pdf');
await pc.waitForFunction(() => window.__fichiers.length === 1);
eq(await pc.evaluate(() => window.__fichiers), ['fiche-agneau_71001_2026-12-10.pdf'], 'PDF fiche : export direct, fichier daté');
console.log('OK 6 PDF de la fiche agneau');

// ---------------------------------------------------------------- 7. fiche agnelle : ‹ › depuis Tri des agnelles › Gardées (ordre des lignes affichées)
{
  await pc.evaluate(jeuFicheBrebis, 'cls'); await pc.evaluate(jeuFichesBelierAgnelle);
  await pc.evaluate(() => { triPcEtat = null; render('agnelles'); triPcEtat.onglet = 'gardees'; render('agnelles'); });
  const th = await pc.$('#app table[data-triable] th[data-cle="num"], #app table[data-triable] th');   // tri par colonne : l'ordre suivi est celui affiché
  if (th) { await th.click(); await th.click(); }
  const ordre = await pc.evaluate(() => [...document.querySelectorAll('.ta-fiche')].map(b => b.dataset.id));
  check(ordre.length >= 2, 'Gardées : au moins deux fiches (' + ordre.length + ')');
  await pc.click(`.ta-fiche[data-id="${ordre[0]}"]`);
  check(/← Tri des agnelles/.test(await texte(pc, '.fbp-fil')) && new RegExp('1 sur ' + ordre.length).test(await texte(pc, '.fbp-fil')), 'fiche agnelle depuis le Tri : « ← Tri des agnelles », « 1 sur N » : ' + await texte(pc, '.fbp-fil'));
  await pc.click('#fbp-suiv'); eq(await pc.evaluate(() => currentAgnelleId), ordre[1], '› : agnelle suivante dans l\'ordre des lignes affichées');
  check(await pc.evaluate(() => document.getElementById('fbp-prec') && !document.getElementById('fbp-prec').disabled), '‹ actif');
  console.log('OK 7 fiche agnelle : ‹ › depuis Tri des agnelles › Gardées');
}

eq(erreurs, [], 'erreurs JS');
await browser.close();
console.log('test_fiche_agneau_pc : OK');
