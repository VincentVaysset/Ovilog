/* Bilan technique : chiffres communs à la Synthèse et à l'onglet Reproduction (PC, mobile, PDF par âge, PDF complet) = UNE source.
   - PMB, mises bas, agneaux nés, prolificité, mortinatalité, mortalité totale, portées : même valeur dans bilanTechniqueData (Synthèse)
     et bilanReproductionCampagne (Reproduction), et même texte à l'écran et dans les deux PDF ;
   - plus de ligne « Taux de réussite global » dans Reproduction (PC, mobile, PDF) ;
   - PDF par âge : mêmes présentes et mêmes mises bas que l'écran (bilanPourAffichage, jamais un comptage à part).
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

  // ---- 3. PDF par âge et PDF complet : mêmes présentes et mises bas
  const age = lirePdfMots(await page.evaluate(() => Array.from(buildBilanAgeExactPdfBytes()))).mots.join(' ');
  check(new RegExp('Brebis présentes ' + F.r.pmb + '\\b').test(age) || new RegExp('BREBIS PRÉSENTES ' + F.r.pmb + '\\b').test(age), nom + ' : PDF par âge, brebis présentes = PMB ' + F.r.pmb + ' : ' + age.slice(0, 300));
  check(new RegExp('Mises bas ' + F.r.mb + '\\b').test(age) || new RegExp('MISES BAS ' + F.r.mb + '\\b').test(age), nom + ' : PDF par âge, mises bas = ' + F.r.mb);
  const complet = lirePdfMots(await page.evaluate(() => Array.from(buildBilanCompletPdfBytes(DB.campagneDebut)))).mots.join(' ');
  check(new RegExp('MISES BAS ' + F.r.mb + '\\b').test(complet), nom + ' : PDF complet, mises bas = ' + F.r.mb);
  check(!/de réussite/i.test(age + complet), nom + ' : aucun « taux de réussite » dans les PDF');
  pdfs[nom] = age;
  eq(erreurs, [], nom + ' : erreurs JS');
  console.log('OK ' + nom);
}
eq(pdfs.PC, pdfs.mobile, 'PDF par âge identique PC / mobile');
await browser.close();
console.log('test_reproduction_synthese_egalites : OK');
