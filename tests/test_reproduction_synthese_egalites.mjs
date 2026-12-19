/* Bilan technique : chiffres communs à la Synthèse et à l'onglet Reproduction (PC, mobile, PDF par âge, PDF complet) = UNE source.
   - PMB, mises bas, agneaux nés, prolificité, mortinatalité, mortalité totale, portées : même valeur dans bilanTechniqueData (Synthèse)
     et bilanReproductionCampagne (Reproduction), et même texte à l'écran et dans les deux PDF ;
   - plus de ligne « Taux de réussite global » dans Reproduction (PC, mobile, PDF) ;
   - PDF par âge : mêmes présentes et mêmes mises bas que l'écran (bilanPourAffichage, jamais un comptage à part) ;
   - alignements : mortinatalité, mortalité totale et mortalité après naissance à 1 décimale partout (même texte Synthèse / Reproduction / PDF), libellé
     « Brebis présentes à la mise bas (PMB) », lait produit au litre (Synthèse, Lactation PC et mobile, PDF, ligne N-1), « Traites / mises bas »
     = UN calcul (bilanLactationIndicateurs), Lactation calculée avec la même règle sur PC, mobile, Synthèse et PDF, mises bas de Lactation = bilan.
   Jeu synthétique (tests/lib/jeu_bilan_technique.mjs) + une portée de 4 avec mort-né et un triplé. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { lirePdfMots } from './lib/pdf_texte.mjs';
import { jeu } from './lib/jeu_bilan_technique.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
function ajouts() {
  const f = (id, n, lambs) => ({ id, eid: '2500000005209' + n, statut: 'active', createdAt: 1, echographies: [], notes: [], modesRepro: [], controleLaitier: [], sanitaire: [],
    mouvements: [{ id: 'e' + id, type: 'Entrée', date: '2024-01-01' }], agnelages: [{ id: 'a' + id, date: '2026-11-10', campagne: 2026, lambs }] });
  DB.brebis.push(f('Q4', '91', [{ id: 'q1', sexe: 'Mâle' }, { id: 'q2', sexe: 'Femelle' }, { id: 'q3', sexe: 'Mort-né' }, { id: 'q4', sexe: 'Femelle', statutFinal: 'mort' }]),
    f('TR3', '92', [{ id: 't1', sexe: 'Mâle' }, { id: 't2', sexe: 'Mâle' }, { id: 't3', sexe: 'Mort-né' }]));
}
const norm = t => String(t || '').replace(/\s+/g, ' ').trim();
const browser = await chromium.launch(LAUNCH);
const pdfs = {};
for (const pc of [false, true]) {
  const nom = pc ? 'PC' : 'mobile';
  const page = await (await browser.newContext({ viewport: pc ? { width: 1400, height: 900 } : { width: 400, height: 860 } })).newPage();
  await page.clock.setFixedTime(new Date('2027-06-15T09:00:00'));
  if (pc) await page.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test' }; });
  const erreurs = []; page.on('pageerror', e => erreurs.push(e.message));
  await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);
  await page.evaluate('(() => { ' + jeu.toString() + '; ' + ajouts.toString() + '; jeu(); ajouts(); saveData(DB); })()');

  // ---- 1. fonctions : Synthèse = Bilan de reproduction
  const F = await page.evaluate(() => {
    const D = bilanTechniqueData(), b = bilanPourAffichage(DB.campagneDebut), T = b.groupes.total;
    return { ecarts: D.ecarts.map(e => e.texte),
      s: { pmb: D.R.pmb, mb: D.R.ayant, nes: D.agneaux.nes, mortNes: D.agneaux.mortNes, prolif: D.agneaux.prolificite, mortinat: D.agneaux.mortinatalite, mortTot: D.agneaux.mortaliteTotale, triplesEtPlus: D.portees.triples, simples: D.portees.simples, doubles: D.portees.doubles },
      r: { pmb: b.population.presentes, mb: T.misesBas, nes: T.nes.total, mortNes: T.nes.mortNes, prolif: T.prolificite, mortinat: T.mortinatalite, mortTot: T.mortaliteTotale, triplesEtPlus: T.portees.triples + T.portees.quatreEtPlus, simples: T.portees.simples, doubles: T.portees.doubles },
      quatre: T.portees.quatreEtPlus, sommeMill: b.parMillesime.reduce((s, m) => s + m.misesBas, 0), horsCohorte: b.horsBilan.misesBasHorsCohorte };
  });
  eq(F.ecarts, [], nom + ' : Synthèse sans écart');
  eq(F.s, F.r, nom + ' : chiffres communs Synthèse = Reproduction');
  check(F.quatre === 1 && F.r.mortNes >= 2, nom + ' : le jeu a une portée de 4 et des mort-nés');
  eq(F.sommeMill + F.horsCohorte, F.r.mb, nom + ' : mises bas du détail par millésime (+ hors population) = mises bas du bilan');

  // ---- 2. écrans : mêmes textes
  await page.evaluate(() => { bilanCampagneTab = 'synthese'; render('bilan-campagne'); });
  const synth = await page.evaluate(() => {
    const tuiles = Object.fromEntries([...document.querySelectorAll('.bt-tuiles .reg-tuile')].map(t => [t.querySelector('.reg-tuile-l').textContent.trim(), t.querySelector('.reg-tuile-v').textContent.trim()]));
    // nombre de la ligne (colonne Nombre sur PC, valeur en gras sur mobile)
    const ligne = l => { const tr = [...document.querySelectorAll('#bt-repro tr, #bt-repro .bt-r, #bt-agneaux tr, #bt-agneaux .bt-r')].find(x => x.firstElementChild && x.firstElementChild.textContent.trim().startsWith(l));
      if (!tr) return ''; const c = [...tr.children]; return (c.length > 3 ? c[c.length - 3] : c[1].querySelector('b') || c[1]).textContent.trim(); };
    return { tuiles, pmb: ligne('Brebis présentes à la mise bas'), ayant: ligne('Ayant mis bas'), nes: ligne('Agneaux nés') };
  });
  await page.evaluate(() => { bilanCampagneTab = 'reproduction'; bilanReproductionCampagneAffichee = null; render('bilan-campagne'); });
  const repro = await page.evaluate(pc => {
    const app = document.getElementById('app').textContent;
    const tuiles = Object.fromEntries((pc ? [...document.querySelectorAll('.brd-kpis .brd-kpi')].map(k => [k.querySelector('.brd-kpi-l').textContent.trim(), k.querySelector('.brd-kpi-v').textContent.trim()])
      : [...document.querySelectorAll('.bc-tuiles .reg-tuile')].map(t => [t.querySelector('.reg-tuile-l').textContent.trim(), t.querySelector('.reg-tuile-v').textContent.trim()])));
    return { tuiles, taux: /de réussite/i.test(app) };
  }, pc);
  check(!repro.taux, nom + ' : Reproduction sans « Taux de réussite global »');
  eq(repro.tuiles['Prolificité'], synth.tuiles['prolificité'], nom + ' : prolificité Reproduction = Synthèse');
  check(repro.tuiles['Mises bas'] === synth.ayant && repro.tuiles['Mises bas'] === String(F.r.mb), nom + ' : mises bas Reproduction = « Ayant mis bas » de la Synthèse (' + synth.ayant + ')');
  check(synth.pmb === String(F.r.pmb) && synth.tuiles['brebis PMB'] === String(F.r.pmb), nom + ' : PMB de la Synthèse = ' + F.r.pmb);

  // ---- alignements (07/12)
  const A = await page.evaluate(pc => {
    const txt = sel => [...document.querySelectorAll(sel)].map(x => x.textContent.replace(/\s+/g, ' ').trim());
    const lignesGroupes = pc ? txt('.brd-t tr') : txt('#bc-groupes .bc-lg');
    const D = bilanTechniqueData(), N = DB.campagneDebut;
    const indE = bilanLactationIndicateurs(N, optsLactationEcran()), indPdf = bilanLactationIndicateurs(N, { avecResume: true });
    return { lignesGroupes, ratioSynth: D.ratioTraitesMisesBas, ratioLact: indE.ratioTraitesMisesBas, misesBasLact: indE.misesBas, ecran: indE, pdf: indPdf };
  }, pc);
  check(A.lignesGroupes.some(l => l.startsWith('Brebis présentes à la mise bas (PMB)')), nom + ' : libellé « Brebis présentes à la mise bas (PMB) » dans Reproduction');
  const pctTxt = await page.evaluate(() => { const T = bilanPourAffichage(DB.campagneDebut).groupes.total; return [brdPct(T.mortinatalite), brdPct(T.mortaliteTotale), brdPct(T.mortaliteApresNaissance)]; });
  check(pctTxt.every(t => /^\d+,\d %$/.test(t)), nom + ' : taux à 1 décimale : ' + pctTxt);
  check(A.lignesGroupes.some(l => l.startsWith('Mortinatalité') && l.endsWith(pctTxt[0])) && A.lignesGroupes.some(l => l.startsWith('Mortalité totale') && l.endsWith(pctTxt[1])) && A.lignesGroupes.some(l => l.startsWith('Mortalité après naissance') && l.endsWith(pctTxt[2])), nom + ' : Reproduction, tableau par âge : ' + pctTxt);
  eq(A.ratioSynth, A.ratioLact, nom + ' : « Traites / mises bas » Synthèse = Lactation (un calcul)');
  eq(A.misesBasLact, F.r.mb, nom + ' : mises bas de Lactation = bilan de reproduction');
  eq(A.ecran, A.pdf, nom + ' : Lactation, même règle à l\'écran et dans le PDF');
  await page.evaluate(() => { bilanCampagneTab = 'synthese'; render('bilan-campagne'); });
  const synthTxt = await page.evaluate(() => document.getElementById('bt-synthese').textContent.replace(/\s+/g, ' '));
  check(synthTxt.includes(pctTxt[0]) && synthTxt.includes(pctTxt[1]), nom + ' : Synthèse, mêmes textes de taux : ' + pctTxt);
  const laitTxt = await page.evaluate(() => litresEntiers(bilanLactationIndicateurs(DB.campagneDebut, optsLactationEcran()).litrageTotal));
  check(/^[\d ]+ L$/.test(laitTxt) && synthTxt.includes(laitTxt), nom + ' : lait produit au litre dans la Synthèse : ' + laitTxt);

  // ---- 3. PDF par âge et PDF complet : mêmes présentes et mises bas
  const age = lirePdfMots(await page.evaluate(() => Array.from(buildBilanAgeExactPdfBytes()))).mots.join(' ');
  check(new RegExp('\\(PMB\\) ' + F.r.pmb + '\\b', 'i').test(age), nom + ' : PDF par âge, brebis présentes = PMB ' + F.r.pmb + ' : ' + age.slice(0, 300));
  check(new RegExp('Mises bas ' + F.r.mb + '\\b').test(age) || new RegExp('MISES BAS ' + F.r.mb + '\\b').test(age), nom + ' : PDF par âge, mises bas = ' + F.r.mb);
  const complet = lirePdfMots(await page.evaluate(() => Array.from(buildBilanCompletPdfBytes(DB.campagneDebut)))).mots.join(' ');
  check(new RegExp('MISES BAS ' + F.r.mb + '\\b').test(complet), nom + ' : PDF complet, mises bas = ' + F.r.mb);
  check(!/de réussite/i.test(age + complet), nom + ' : aucun « taux de réussite » dans les PDF');
  check(pctTxt.every(t => complet.includes(t)) && /\(PMB\)/.test(complet) && !/\.\.\./.test(complet), nom + ' : PDF complet, taux à 1 décimale, libellé PMB, rien de coupé');
  // Lactation : lait au litre à l'écran (ligne N-1 mobile, tuile PC) et dans le PDF ; même PDF qu'avant sur PC et mobile
  await page.evaluate(() => { bilanCampagneTab = 'lactation'; bilanLactationCampagneAffichee = DB.campagneDebut; render('bilan-campagne'); });
  const lactTxt = await page.evaluate(() => document.getElementById('app').textContent.replace(/\s+/g, ' '));
  const laitPrec = await page.evaluate(() => litresEntiers(bilanLactationIndicateurs(DB.campagneDebut - 1, optsLactationEcran()).litrageTotal));
  check(pc ? lactTxt.includes(laitTxt) : lactTxt.includes('(N-1) : ' + laitPrec), nom + ' : Lactation, lait au litre (' + (pc ? laitTxt : laitPrec) + ')');
  const pdfLact = lirePdfMots(await page.evaluate(() => Array.from(buildBilanLactationPdfBytes(DB.campagneDebut)))).mots.join(' ');
  check(pdfLact.includes('Litrage total produit ' + laitTxt) && !/\d,\d L/.test(pdfLact.split('Litrage / brebis')[0]), nom + ' : PDF Lactation, lait au litre : ' + pdfLact.slice(0, 200));
  pdfs[nom + 'lact'] = pdfLact;
  pdfs[nom] = age;
  eq(erreurs, [], nom + ' : erreurs JS');
  console.log('OK ' + nom);
}
eq(pdfs.PC, pdfs.mobile, 'PDF par âge identique PC / mobile');
eq(pdfs.PClact.replace(/Édité le \S+/, ''), pdfs.mobilelact.replace(/Édité le \S+/, ''), 'PDF Lactation identique PC / mobile');
await browser.close();
console.log('test_reproduction_synthese_egalites : OK');
