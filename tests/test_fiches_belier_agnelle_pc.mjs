/* Fiches BÉLIER et AGNELLE PC (refonte sur le gabarit de la fiche brebis PC) : fil (‹ › seulement depuis la liste Béliers, onglets Actifs et
   Sortis, et la liste Agnelles, dans l'ordre de l'écran), bandeau (pastilles, actions, menu ⋯), tuiles, colonne gauche (Identité, Généalogie,
   Notes), onglets Vue d'ensemble · Sanitaire · Mouvements, PDF. Jeu SYNTHÉTIQUE (lib/jeu_fiche_brebis.mjs + lib/jeu_fiches_belier_agnelle.mjs).
   1. tous les cas, tous les onglets (CLS, CLO), rien d'indéfini, lecture seule ;
   2. mêmes valeurs que les règles et les autres écrans (Sous délai d'attente, Tri des agnelles, Lots PC, pré-tri, généalogie, fiche mobile) ;
   3. chaque action présente et fonctionnelle (mêmes écrans qu'avant, Modifier / Suppr. + Annuler, menu ⋯) ;
   4. ‹ › en bout de liste, absents hors des listes ; 5. bandeau « Délai d'attente en cours » (viande) ; 6. cas vides ; 7. PDF.
   Fiches mobiles identiques : test_fiches_belier_agnelle_mobile_ref. */
import { chromium } from 'playwright';
import { spawnSync } from 'child_process';
import { writeFileSync, mkdtempSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { jeuFicheBrebis } from './lib/jeu_fiche_brebis.mjs';
import { jeuFichesBelierAgnelle } from './lib/jeu_fiches_belier_agnelle.mjs';
import { lirePdfMots } from './lib/pdf_texte.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
function taillePolicePdfMin(octets) {
  const f = path.join(mkdtempSync(path.join(tmpdir(), 'ovilog-fba-')), 'f.pdf'); writeFileSync(f, Buffer.from(octets));
  const r = spawnSync('python3', ['-I', '-c', "import sys, pymupdf as m\nd = m.open(sys.argv[1])\nprint(min(s['size'] for p in d for b in p.get_text('dict')['blocks'] for l in b.get('lines', []) for s in l['spans'] if s['text'].strip()))", f], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('PyMuPDF : ' + r.stderr.slice(0, 200));
  return +r.stdout.trim();
}
const browser = await chromium.launch(LAUNCH);
const erreurs = [];
const ouvrir = async (pc) => {
  const p = await (await browser.newContext({ viewport: pc ? { width: 1440, height: 1000 } : { width: 390, height: 844 } })).newPage();
  if (pc) await p.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
  await p.clock.setFixedTime(new Date('2026-12-04T09:00:00'));
  p.on('pageerror', e => erreurs.push(e.message));
  p.on('dialog', d => d.accept());
  await p.goto(URL_APP, { waitUntil: 'load' }); await p.waitForTimeout(300);
  return p;
};
const pc = await ouvrir(true), mob = await ouvrir(false);
const jeu = async (p, suivi) => { await p.evaluate(jeuFicheBrebis, suivi === undefined ? 'cls' : suivi); return p.evaluate(jeuFichesBelierAgnelle); };
const belier = (p, id, onglet) => p.evaluate(([id, o]) => { belierDetailOrigin = 'beliers'; navFicheBelier = null; currentBelierId = id; ficheBelierTabId = id; ficheBelierTab = o || 'ensemble'; render('belier-detail'); }, [id, onglet]);
const agnelle = (p, id, onglet) => p.evaluate(([id, o]) => { agnelleDetailOrigin = 'agnelles-inventaire'; navFicheAgnelle = null; currentAgnelleId = id; ficheAgnelleTabId = id; ficheAgnelleTab = o || 'ensemble'; render('agnelle-detail'); }, [id, onglet]);
const texte = (p, sel) => p.evaluate(sel => { const e = document.querySelector(sel); return e ? e.innerText.replace(/\s+/g, ' ').trim() : null; }, sel);
const lignes = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel + ' tbody tr:not(.soin-com-ligne)')].map(tr => [...tr.cells].map(c => c.innerText.replace(/\s+/g, ' ').trim())), sel);
const tuiles = p => p.evaluate(() => [...document.querySelectorAll('.fbp-tuiles .tuile-pc')].map(t => [t.querySelector('.brd-kpi-l').textContent.trim(), t.querySelector('.brd-kpi-v').textContent.trim()]));
const vue = () => pc.evaluate(() => currentView);

// ---------------------------------------------------------------- 1. tous les cas, tous les onglets, lecture seule
for (const suivi of ['cls', 'clo']) {
  const ids = await jeu(pc, suivi);
  const r = await pc.evaluate(ids => {
    const avant = JSON.stringify(DB), pb = [];
    const verifier = (cle, sel, o) => {
      const f = document.querySelector(sel), t = f ? f.innerText : '';
      if (!f) pb.push(cle + ' : pas de fiche PC');
      if (/undefined|NaN|\[object|\bnull\b/.test(t)) pb.push(cle + ' : ' + (t.match(/.{0,40}(undefined|NaN|\[object|\bnull\b).{0,40}/) || [''])[0]);
      if (document.querySelector('.fiche-tab-btn, .swipe-wrap')) pb.push(cle + ' : élément de la fiche mobile');
      if (document.querySelector('.fbp-onglet.selected').dataset.onglet !== o) pb.push(cle + ' : onglet');
    };
    ['ensemble', 'sanit', 'mouv'].forEach(o => {
      ids.beliers.forEach(id => { belierDetailOrigin = 'beliers'; currentBelierId = id; ficheBelierTabId = id; ficheBelierTab = o; render('belier-detail'); verifier('bélier ' + id + '/' + o, '#fiche-belier-pc', o); });
      ids.agnelles.forEach(id => { agnelleDetailOrigin = 'agnelles-inventaire'; currentAgnelleId = id; ficheAgnelleTabId = id; ficheAgnelleTab = o; render('agnelle-detail'); verifier('agnelle ' + id + '/' + o, '#fiche-agnelle-pc', o); });
    });
    // anciens onglets (mobile) : Vue d'ensemble
    ficheBelierTab = 'notes'; render('belier-detail'); if (document.querySelector('.fbp-contenu').dataset.onglet !== 'ensemble') pb.push('bélier : onglet Notes → Vue d\'ensemble');
    ficheAgnelleTab = 'genealogie'; render('agnelle-detail'); if (document.querySelector('.fbp-contenu').dataset.onglet !== 'ensemble') pb.push('agnelle : onglet Généalogie → Vue d\'ensemble');
    return { pb, lectureSeule: JSON.stringify(DB) === avant };
  }, ids);
  eq(r.pb, [], suivi + ' : chaque cas, chaque onglet');
  check(r.lectureSeule, suivi + ' : les fiches ne modifient rien');
}
console.log('OK 1 tous les cas, tous les onglets (CLS, CLO), lecture seule');

// ---------------------------------------------------------------- 2. mêmes valeurs que les règles et les autres écrans
await jeu(pc); await jeu(mob);
await belier(pc, 'rA');
eq(await tuiles(pc), [['âge', '6 ans'], ['entrée', 'le 15/04/2023'], ['soins sur 12 mois', '2'], ['délai d\'attente viande', 'reprise le 29/12/2026']], 'rA : tuiles');
const sd = await pc.evaluate(() => { const r = sousDelaiParAnimal('beliers').find(x => x.id === 'rA'); return r ? formatDateFr(addDaysToDateStr(r.fin || r.finDelai || r.finMax, 1)) : null; });
check(sd === '29/12/2026', 'rA : reprise viande = fin de Sous délai d\'attente (Béliers) + 1 : ' + sd);
eq(await texte(pc, '#fbp-identite .fbp-kv'), 'N° de travail B12 N° d\'ordre n°15001 N° officiel FR 000456 15001 N° électronique (puce) 250 0 000456 15001 Naissance campagne 2021 Entrée le 15/04/2023, achat Provenance Élevage D', 'rA : identité (une seule ligne N° de travail)');
check(/Mère : Brebis Y Père : Bélier X/.test(await texte(pc, '#carte-genealogie')) && /Acheté/.test(await texte(pc, '.fbp-pastilles')), 'rA : généalogie déclarative, pastille « Acheté »');
// égalité avec la fiche mobile : soins, mouvements, notes, n° de travail
for (const id of ['rA', 'rB', 'rC', 'rD']) {
  const m = {};
  for (const t of ['ident', 'sanit', 'mouv', 'notes']) {
    m[t] = await mob.evaluate(([id, t]) => { currentBelierId = id; ficheBelierTabId = id; ficheBelierTab = t; render('belier-detail'); return { n: document.querySelectorAll('.swipe-wrap').length, txt: document.getElementById('app').innerText.replace(/\s+/g, ' ') }; }, [id, t]);
  }
  await belier(pc, id, 'sanit'); const s = (await lignes(pc, '#fbp-soins')).length;
  await belier(pc, id, 'mouv'); const mv = (await lignes(pc, '#fbp-mouvements')).length;
  const nn = await pc.evaluate(() => document.querySelectorAll('#fbp-notes .fbp-note').length);
  eq([s, mv, nn], [m.sanit.n, m.mouv.n, m.notes.n], id + ' : soins, mouvements, notes = fiche mobile');
  const num = (await texte(pc, '#fbp-identite .fbp-kv')).match(/N° de travail (.*?) N° d'ordre/)[1];
  check(m.ident.txt.includes('N° de travail ' + num) && m.ident.txt.includes('n°' + (await pc.evaluate(id => numeroVisuel(DB.beliers.find(b => b.id === id).eid), id))), id + ' : n° = fiche mobile');
}
// agnelle : tuiles = Tri des agnelles (gardées), Lots PC (lactationPrecedenteBrebis), pré-tri
const tri = await pc.evaluate(() => triAgnellesDonnees().gardees.map(x => [x.ag.id, x.classeMere, x.lactMere, x.isolPere]));
for (const [id, classe, lact, isol] of tri) {
  await agnelle(pc, id);
  const t = await tuiles(pc);
  eq(t.slice(1), [['classe mère', classe === null || classe === undefined ? '—' : String(classe)], ['lactation mère N-1', lact === null || lact === undefined ? '—' : String(lact).replace('.', ',') + (String(lact).includes('.') ? '' : ',0') + ' L'], ['ISOL père', isol === null || isol === undefined ? '—' : String(isol)]], id + ' : tuiles = Tri des agnelles');
}
eq(await pc.evaluate(() => { const g = DB.agnelles.find(a => a.id === 'gN'); const l = lactationPrecedenteBrebis(g.motherEid); return [l.classe, l.lactation]; }), [2, 312.5], 'gN : mère = Lots PC (lactationPrecedenteBrebis)');
await agnelle(pc, 'gN');
check(/Proposition Proposée à garder Décision Gardée le 01\/12\/2026/.test(await texte(pc, '#fbp-tri')), 'gN : pré-tri (propositionPreTri) et décision datée');
eq(await lignes(pc, '#fbp-naissance'), [['n°73002', 'Mâle', 'Vendu']], 'gN : frère de la portée et son devenir (devenirAgneauFiche)');
const genMob = await mob.evaluate(() => { currentAgnelleId = 'gN'; ficheAgnelleTabId = 'gN'; ficheAgnelleTab = 'genealogie'; render('agnelle-detail'); return document.querySelector('#app .card').innerText.replace(/\s+/g, ' ').replace(/^Généalogie /, ''); });
const genPc = await texte(pc, '#carte-genealogie');
check(genPc.replace(/ ?210 j de traite \(2026\)/, '').includes(genMob.replace(/ $/, '')), 'gN : généalogie = fiche mobile (même fonction) : ' + genMob + ' / ' + genPc);
check(/Mère : FR 000456 \d{5}.*210 j de traite \(2026\)/.test(genPc) && !/\d ans?\b/.test(genPc) && /Lot de reproduction de la mère : IA juin/.test(genPc) && /Grand-mère maternelle 5001/i.test(genPc), 'gN : jours de traite, lot de la mère, grand-mère : ' + genPc);
check(/Gardée \(renouvellement\)/.test(await texte(pc, '.fbp-pastilles')) && /Né IA/.test(await texte(pc, '.fbp-pastilles')) && !/Née IA/.test(await texte(pc, '.fbp-pastilles')) && /Portée double/.test(await texte(pc, '.fbp-pastilles')), 'gN : pastilles (« Né IA », invariable)');
// libellé du mode repro : « Né IA » pour une pastille seule (écran et sous-titre du PDF) ; code seul dans la ligne titrée « Mode repro »
check(/Mode repro IA(?! \()/.test(await texte(pc, '#fbp-naissance')) && !/Insémination/.test(await texte(pc, '#fbp-naissance')), 'gN : ligne « Mode repro » = code seul : ' + await texte(pc, '#fbp-naissance'));
check(await pc.evaluate(() => { const t = []; const o = pdfTextBytes; pdfTextBytes = x => { t.push(String(x)); return o(x); }; try { buildFicheAgnellePdfBytes(DB.agnelles.find(a => a.id === 'gN')); } finally { pdfTextBytes = o; } return t.some(x => / · Né IA/.test(x)) && !t.some(x => /Née IA/.test(x)); }), 'gN : sous-titre du PDF « Né IA »');
console.log('OK 2 valeurs = Sous délai, Tri des agnelles, Lots PC, pré-tri, généalogie et fiches mobiles');

// ---------------------------------------------------------------- 3. actions
await belier(pc, 'rA'); await pc.click('#btn-add-sanitaire-belier');
eq([await vue(), await pc.evaluate(() => [...carnetSanitaireEtat.selection].join(','))], ['sanitaire', '250000045615001'], 'bélier › Soin');
await belier(pc, 'rA'); await pc.click('#btn-add-mouvement-belier'); eq(await vue(), 'add-mouvement-belier', 'bélier › Mouvement');
await belier(pc, 'rA'); await pc.click('#btn-add-note-belier'); eq(await vue(), 'add-note-belier', 'bélier › Note');
await belier(pc, 'rA'); await pc.click('#fbp-add-note-belier'); eq(await vue(), 'add-note-belier', 'bélier › Notes › Ajouter');
await belier(pc, 'rA'); await pc.click('#fbp-notes .fbp-mod'); eq([await vue(), await pc.evaluate(() => editBelierContext.kind)], ['add-note-belier', 'notes'], 'bélier › note › Modifier');
const avantB = await pc.evaluate(() => JSON.stringify(DB.beliers.find(b => b.id === 'rA')));
await belier(pc, 'rA', 'sanit'); await pc.click('#fbp-soins .fbp-sup');
eq(await pc.evaluate(() => DB.beliers.find(b => b.id === 'rA').sanitaire.length), 2, 'bélier › soin › Suppr. (un geste)');
await pc.click('#sup-snack-annuler');
check(await pc.evaluate(a => JSON.stringify(DB.beliers.find(b => b.id === 'rA')) === a, avantB), 'bélier › Annuler : fiche exacte');
await belier(pc, 'rA', 'sanit'); await pc.click('#fbp-soins .fbp-mod'); eq(await vue(), 'sanitaire', 'bélier › soin › Modifier');
await belier(pc, 'rA', 'mouv'); await pc.click('#fbp-mouvements .fbp-mod'); eq([await vue(), await pc.evaluate(() => editBelierContext.kind)], ['add-mouvement-belier', 'mouvements'], 'bélier › mouvement › Modifier');
await belier(pc, 'rA'); await pc.click('.fbp-mod-numero-belier');
check(await pc.evaluate(() => !!document.querySelector('.sheet-overlay, .modal-overlay')), 'bélier › Identité › Modifier : n° de travail');
await pc.evaluate(() => document.querySelectorAll('.modal-overlay, .sheet-overlay').forEach(x => x.remove()));
await belier(pc, 'rA'); await pc.click('#fbp-menu-btn');
check(await pc.isVisible('#btn-modifier-numero-travail-sieol-belier') && /Suppression impossible/.test(await texte(pc, '#fbp-menu')) && /Modification du n° officiel impossible/.test(await texte(pc, '#fbp-menu')), 'bélier rA (historique) : menu ⋯');
const sansHisto = await pc.evaluate(() => DB.beliers.filter(b => belierSansHistorique(b) && !infosBloquantSuppression(b).length).map(b => b.id));
check(sansHisto.length >= 1, 'un bélier sans historique dans le jeu : ' + sansHisto);
await belier(pc, sansHisto[0]); await pc.click('#fbp-menu-btn');
check(await pc.isVisible('#btn-corriger-eid-belier'), 'bélier sans historique : Corriger le n° officiel');
await pc.click('#btn-delete-belier'); check(!!(await pc.$('#sup-confirm')), 'bélier › Supprimer : message de la charte');
await pc.evaluate(() => document.getElementById('sup-confirm').remove());
await agnelle(pc, 'gN'); await pc.click('#btn-add-sanitaire-agnelle'); eq(await vue(), 'sanitaire', 'agnelle › Soin');
await agnelle(pc, 'gN'); await pc.click('#btn-add-mouvement-agnelle'); eq(await vue(), 'add-mouvement-agnelle', 'agnelle › Mouvement');
await agnelle(pc, 'gN'); await pc.click('#btn-add-note-agnelle'); eq(await vue(), 'add-note-agnelle', 'agnelle › Notes › Ajouter');
await agnelle(pc, 'gN'); await pc.click('#btn-vendre-agnelle-fiche');
check(await pc.evaluate(() => !!document.querySelector('.modal-overlay, .sheet-overlay')), 'agnelle › Vendre : fenêtre');
await pc.evaluate(() => document.querySelectorAll('.modal-overlay, .sheet-overlay').forEach(x => x.remove()));
await agnelle(pc, 'gN'); await pc.click('#fbp-menu-btn'); await pc.click('#btn-edit-agnelle-fiche'); eq(await vue(), 'add-agnelle', 'agnelle › ⋯ › Modifier l\'agnelle');
await agnelle(pc, 'gN'); await pc.click('#fbp-menu-btn');
check(await pc.isVisible('#btn-modifier-numeros-travail-sieol-ag') && /Suppression impossible/.test(await texte(pc, '#fbp-menu')), 'agnelle gN (soins) : menu ⋯');
await agnelle(pc, 'gA'); await pc.click('#fbp-menu-btn'); await pc.click('#btn-delete-agnelle-fiche');
check(!!(await pc.$('#sup-confirm')), 'agnelle gA › Supprimer : message de la charte');
await pc.evaluate(() => document.getElementById('sup-confirm').remove());
await agnelle(pc, 'gN'); await pc.click('#btn-voir-mere-agnelle-fiche');
eq([await vue(), await pc.evaluate(() => currentSheepId)], ['detail', 'fIA'], 'agnelle › mère : fiche de la mère');
await agnelle(pc, 'gN'); await pc.click('#btn-voir-grand-mere-ag');
eq([await vue(), await pc.evaluate(() => currentSheepId)], ['detail', 'fMERE'], 'agnelle › grand-mère : sa fiche');
await agnelle(pc, 'gN', 'mouv');
{ const mv = (await lignes(pc, '#fbp-mouvements')).map(r => r.slice(1, 3)); check(mv.some(r => r[0] === 'Gardée (renouvellement)' && r[1] === '—') && mv.some(r => r[0] === 'Naissance') && !mv.some(r => r[0] === "Passage d'agnelle à brebis"), 'agnelle gardée au tri : « Gardée (renouvellement) » (Détail vide, il répétait le libellé), jamais « Passage d\'agnelle à brebis » : ' + JSON.stringify(mv)); }
await pc.click('#fbp-mouvements .fbp-mod');
eq([await vue(), await pc.evaluate(() => editAgnelleContext.kind)], ['add-mouvement-agnelle', 'mouvements'], 'agnelle › mouvement › Modifier');
await agnelle(pc, 'gN'); await pc.click('.fbp-onglet[data-onglet="sanit"]');
eq(await pc.evaluate(() => document.querySelector('.fbp-contenu').dataset.onglet), 'sanit', 'onglet Sanitaire');
console.log('OK 3 actions : bandeau, menu ⋯, Modifier / Suppr. + Annuler, liens mère et grand-mère');

// ---------------------------------------------------------------- 4. ‹ › en bout de liste
await jeu(pc);
await pc.evaluate(() => { ongletListeAnimaux.beliers = 'actifs'; render('beliers'); });
const ordreB = await pc.evaluate(() => [...document.querySelectorAll('.sheep-item')].map(r => r.dataset.id));
await pc.click(`.sheep-item[data-id="${ordreB[0]}"]`);
const pos = () => texte(pc, '#fbp-position');
check((await pos()).endsWith('1 sur ' + ordreB.length) && await pc.isDisabled('#fbp-prec'), 'béliers : « 1 sur N », ‹ grisé au début');
const parcB = [await pc.evaluate(() => currentBelierId)];
while (!(await pc.isDisabled('#fbp-suiv'))) { await pc.click('#fbp-suiv'); parcB.push(await pc.evaluate(() => currentBelierId)); }
eq(parcB, ordreB, 'béliers Actifs : › dans l\'ordre de la liste, grisé à la fin');
await pc.evaluate(() => { ongletListeAnimaux.beliers = 'sortis'; render('beliers'); });
await pc.click('.sortie-ligne');
eq([await pc.evaluate(() => currentBelierId), (await pos()).replace(/^.* · /, ''), await pc.isDisabled('#fbp-prec'), await pc.isDisabled('#fbp-suiv')], ['rC', '1 sur 1', true, true], 'béliers Sortis : ‹ › sur les sortis montrés');
await pc.evaluate(() => { ongletListeAnimaux.beliers = 'actifs'; });
await pc.click('#fbp-retour'); eq(await vue(), 'beliers', '« ← Béliers »');
await pc.evaluate(() => { belierDetailOrigin = 'inventaire-actifs'; render('belier-detail'); });
check(!(await pc.$('.fbp-nav')) && (await texte(pc, '#fbp-retour')) === '← Retour', 'bélier ouvert d\'ailleurs : ni ‹ › ni « Béliers »');
await pc.evaluate(() => render('agnelles-inventaire'));
const ordreA = await pc.evaluate(() => sortByAge(DB.agnelles).map(a => a.id));
await pc.click('.sheep-item >> nth=0');
const parcA = [await pc.evaluate(() => currentAgnelleId)];
check(await pc.isDisabled('#fbp-prec'), 'agnelles : ‹ grisé au début');
while (!(await pc.isDisabled('#fbp-suiv'))) { await pc.click('#fbp-suiv'); parcA.push(await pc.evaluate(() => currentAgnelleId)); }
eq(parcA, ordreA, 'agnelles : › dans l\'ordre de la liste, grisé à la fin');
await pc.evaluate(() => { agnelleDetailOrigin = 'agnelles'; render('agnelle-detail'); });
check((await texte(pc, '#fbp-retour')) === '← Tri des agnelles', 'agnelle ouverte depuis le Tri des agnelles : « ← Tri des agnelles » (‹ › : test_fiche_agneau_pc)');
await pc.evaluate(() => { agnelleDetailOrigin = 'lot'; render('agnelle-detail'); });
check(!(await pc.$('.fbp-nav')) && (await texte(pc, '#fbp-retour')) === '← Retour', 'agnelle ouverte d\'ailleurs : pas de ‹ ›');
console.log('OK 4 ‹ › dans l\'ordre des listes Béliers (Actifs, Sortis) et Agnelles, grisés aux bouts, absents ailleurs');

// ---------------------------------------------------------------- 5. délai d'attente en cours (viande)
await belier(pc, 'rA', 'sanit');
eq(await texte(pc, '#fbp-delai-en-cours'), 'Délai d\'attente en cours Viande : reprise le 29/12/2026', 'rA : bandeau « Délai d\'attente en cours » (viande seule)');
eq((await lignes(pc, '#fbp-soins')).map(r => r[r.length - 2]), ['29/12/2026', '—', '18/06/2025'], 'rA : reprise viande = dernier jour + 1');
await belier(pc, 'rB', 'sanit');
check(!(await pc.$('#fbp-delai-en-cours')) && (await tuiles(pc))[3][1] === 'aucun', 'rB : ni bandeau, tuile « aucun »');
console.log('OK 5 délai d\'attente viande en cours');

// ---------------------------------------------------------------- 6. cas vides
await belier(pc, 'rB');
check(/Entrée inconnue, né ici/.test(await texte(pc, '#fbp-identite')) && !(await pc.$('#carte-genealogie')) && /Né ici/.test(await texte(pc, '.fbp-pastilles')) && /Aucune note/.test(await texte(pc, '#fbp-notes')), 'rB : entrée inconnue, né ici, sans généalogie ni note');
await belier(pc, 'rC');
check(/Vendu/.test(await texte(pc, '.fbp-pastilles')), 'rC : pastille « Vendu »');
await agnelle(pc, 'gA');
eq(await tuiles(pc), [['âge', await pc.evaluate(() => texteAgeAnimal(DB.agnelles.find(a => a.id === 'gA').eid))], ['classe mère', '—'], ['lactation mère N-1', '—'], ['ISOL père', '—']], 'gA : tuiles vides');
check(/Mère : FR 000777 05678/.test(await texte(pc, '#carte-genealogie')) && !(await pc.$('#fbp-naissance')) && /Acheté, entrée le 10\/10\/2026 \(hors tri\)/.test(await texte(pc, '#fbp-tri')) && /Acheté(?!e)/.test(await texte(pc, '.fbp-pastilles')), 'gA : généalogie déclarative, pas de portée, hors tri');
await agnelle(pc, 'gS');
check((await tuiles(pc))[1][1] === '—' && !(await pc.$('#fbp-grand-mere')), 'gS : mère sortie sans bilan, pas de grand-mère');
console.log('OK 6 cas vides');

// ---------------------------------------------------------------- 7. PDF
for (const [quoi, id] of [['belier', 'rA'], ['belier', 'rB'], ['agnelle', 'gN'], ['agnelle', 'gA']]) {
  const octets = await pc.evaluate(([q, id]) => Array.from(q === 'belier' ? buildFicheBelierPdfBytes(DB.beliers.find(b => b.id === id)) : buildFicheAgnellePdfBytes(DB.agnelles.find(a => a.id === id))), [quoi, id]);
  const P = lirePdfMots(octets), t = P.mots.join(' ');
  check(P.tailles.every(x => Math.round(x[0]) === 595 && Math.round(x[1]) === 842), id + ' : A4 portrait');
  for (const s of [quoi === 'belier' ? 'Fiche bélier' : 'Fiche agnelle', 'Identité', 'Généalogie', 'Carnet sanitaire', 'Mouvements', 'Page 1/' + P.pages]) check(t.includes(s), id + ' : PDF contient « ' + s + ' »');
  if (quoi === 'agnelle') check(t.includes('Tri des agnelles'), id + ' : PDF, tri');
  check(!/\.\.\.|…/.test(t) && taillePolicePdfMin(octets) >= 7, id + ' : PDF sans texte coupé, jamais sous 7 pt');
  check(!/ \? /.test(t), id + ' : aucun caractère remplacé par « ? » (libellés en clair, sans flèche) : ' + t.slice(0, 200));
}
await pc.evaluate(() => { window.__fichiers = []; saveOrShareBinaryFile = async (nom, o) => { window.__fichiers.push([nom, o.length]); }; });
await belier(pc, 'rA'); await pc.click('#btn-fiche-belier-pdf');
await agnelle(pc, 'gN'); await pc.waitForTimeout(320); await pc.click('#btn-fiche-agnelle-pdf');
await pc.waitForFunction(() => window.__fichiers.length === 2);
eq(await pc.evaluate(() => window.__fichiers.map(f => f[0])), ['fiche-belier_B12_2026-12-04.pdf', 'fiche-agnelle_73001_2026-12-04.pdf'], 'PDF fiche : export direct, fichiers datés');
console.log('OK 7 PDF des fiches bélier et agnelle');

eq(erreurs, [], 'erreurs JS');
await browser.close();
console.log('test_fiches_belier_agnelle_pc : OK');
