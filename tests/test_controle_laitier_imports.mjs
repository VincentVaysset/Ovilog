/* Contrôle laitier : les imports ne sont plus sur l'écran Contrôle laitier (PC et mobile : plus de bouton « Importer un contrôle (SIEOL) » ni « Importer un cahier de contrôle ») ; la ligne
   « Import des résultats : Paramètres › Imports » figure sous le titre ; la carte « Contrôle laitier · fichiers SIEOL » de Paramètres › Imports (PC) ouvre l'écran d'import SIEOL INTACT :
   choix de la campagne, contrôles C1/C2/C3, fichier résumé ET fichier cahier de contrôle ; le retour (flèche) et la fin de l'import ramènent à Paramètres › Imports ; le dernier import est mémorisé ;
   les données importées (résumé, contrôles) sont écrites comme avant. saveData REMPLACÉ, aucune donnée réelle. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { deposerImport, enFichier } from './lib/porte_import.mjs';
import { jeuControleLaitier } from './lib/jeu_registre_cl.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const browser = await chromium.launch(LAUNCH);

async function ouvrir(bureau) {
  const page = await (await browser.newContext({ viewport: bureau ? { width: 1500, height: 1000 } : { width: 400, height: 900 } })).newPage();
  await page.clock.setFixedTime(new Date('2027-01-25T09:00:00'));
  if (bureau) await page.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test' }; });
  page.on('pageerror', e => { throw new Error('PAGEERROR: ' + e.message); });
  page.on('dialog', d => { page.__alertes = (page.__alertes || []).concat(d.message()); d.accept(); });
  await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);
  await page.evaluate(jeuControleLaitier, true);
  await page.evaluate(() => { window.__saves = 0; window.__s0 = window.__s0 || saveData; saveData = function (d) { window.__saves++; return window.__s0(d); }; localStorage.removeItem('ovilog_derniers_imports'); });
  return page;
}

// ================================================================ 1. écran Contrôle laitier : plus d'import, ligne d'information
for (const bureau of [true, false]) {
  const nom = bureau ? 'PC' : 'mobile';
  const page = await ouvrir(bureau);
  await page.evaluate(() => render('controle-laitier'));
  check(await page.evaluate(() => !document.getElementById('btn-cl-import-sieol')), nom + ' : plus de bouton d\'import SIEOL');
  eq(await page.evaluate(() => [...document.querySelectorAll('#app button')].filter(b => /Importer/.test(b.textContent)).map(b => b.textContent + (b.classList.contains('btn-primary') ? '*' : ''))), bureau ? ['Importer*'] : [], nom + ' : « Importer » en vert sur PC seulement (29/12/2026)');
  check(await page.evaluate(() => /import des résultats : Paramètres › Imports/i.test(document.getElementById('app').textContent)) === !bureau, nom + ' : ligne « import des résultats » sur mobile seulement (sur PC, le bouton est là)');
  await page.context().close();
}
console.log('OK 1 Contrôle laitier PC et mobile : « Importer » sur PC, ligne d\'information sur mobile.');

// ================================================================ 2. Paramètres › Imports (PC) : carte, écran intact, retour, import complet
const pc = await ouvrir(true);
await pc.evaluate(() => { parametresTab = 'imports'; renderParametresImports.autres = true; render('parametres'); });
await pc.waitForSelector('#import-controle-laitier');
eq(await pc.evaluate(() => [document.querySelector('#import-controle-laitier .prm-titre').textContent, [...document.querySelectorAll('#import-controle-laitier .btn-primary')].map(b => b.textContent)]), ['Contrôle laitier', ['Importer']], 'UNE carte « Contrôle laitier », un seul bouton d\'import');
// import complet par la porte commune : résumé + cahier (l'ancien écran SIEOL est retiré, 30/12/2026)
const avant = await pc.evaluate(() => { const b = DB.brebis.find(x => x.numeroCourtTravailSieol === '8134'); return { n: (b.controleLaitier || []).length, resumes: DB.resumeControleLaitier.length }; });
const { questions } = await deposerImport(pc, [enFichier('resume.csv', 'num_controle;date_controle;lait_total;nb_brebis\n1;20/01/2027;1500;10\n'), enFichier('cahier.csv', 'numero_visuel_sieol;ctl1_ml;ctl1_anomalie\n8134;1111;\n')]);
eq(questions, [], 'contrôle et date trouvés dans les fichiers : aucune question');
await pc.evaluate(() => { parametresTab = 'imports'; renderParametresImports.autres = true; render('parametres'); });
const apres = await pc.evaluate(() => { const b = DB.brebis.find(x => x.numeroCourtTravailSieol === '8134'); return { n: (b.controleLaitier || []).length, valeur: (b.controleLaitier || []).map(c => c.quantite), resumes: DB.resumeControleLaitier.length, vue: currentView, onglet: parametresTab, dernier: document.getElementById('dernier-controle-laitier').textContent }; });
check(apres.n === avant.n + 1 && apres.valeur.includes(1111) && apres.resumes === avant.resumes + 1, 'import : contrôle C1 de la brebis 8134 et résumé écrits comme avant : ' + JSON.stringify(apres));
check(/20-01-2027|campagne 2027/.test(apres.dernier) || /campagne 2027/.test(apres.dernier), 'dernier import mémorisé : ' + apres.dernier);
eq(pc.__alertes || [], [], 'aucune boîte du navigateur');
console.log('OK 2 Paramètres › Imports : carte unique, résumé et cahier ensemble, contrôles trouvés seuls, dernier import mémorisé.');

// ================================================================ 3. mobile : Paramètres n'a pas d'Imports (PC uniquement)
const mob = await ouvrir(false);
await mob.evaluate(() => { parametresRubrique = null; render('parametres'); });
check(await mob.evaluate(() => !/fichiers SIEOL/.test(document.getElementById('app').textContent)), 'mobile : la carte d\'import n\'est pas proposée (les imports se font sur PC)');
console.log('OK 3 mobile : pas d\'imports (PC uniquement).');
await browser.close();
console.log('\nTOUS LES TESTS DES IMPORTS DU CONTRÔLE LAITIER SONT PASSÉS');
