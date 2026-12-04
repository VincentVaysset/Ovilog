/* Lactation d'une brebis (valeur du Bilan de lactation SIEOL) : UNE fonction d'affichage, texteLactation, en litres avec 1 décimale
   (« 312,5 L », « 312,0 L »), « — » si absente, partout : généalogie (fiches, PDF), Tri et pré-tri des agnelles (écran, exports), Lots PC,
   fiches PC (tuiles, Carrière), aperçus d'import. Contrôle du source : plus aucune lactation arrondie à l'unité ni écrite à la main
   (fmtDecimal sur une lactation), sauf la « Lactation moyenne » de l'import Lactation (autre notion). Généalogie d'une agnelle : « 312,5 L »
   (échoue avec l'ancien code : « 313 L »). Jeu synthétique. */
import { chromium } from 'playwright';
import { readFileSync } from 'fs';
import { LAUNCH, URL_APP } from './lib/config.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const src = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8');
const brut = [...src.matchAll(/fmtDecimal\(([^)]*(?:lact|Lact)[^)]*)\)/g)].map(m => m[1]).filter(a => !/lactationMoyenne/.test(a));
check(!brut.length, 'source : lactation formatée hors de texteLactation : ' + brut.join(' | '));
check(!/texteLitres/.test(src), 'source : ancienne fonction texteLitres encore présente');
const browser = await chromium.launch(LAUNCH);
for (const pc of [false, true]) {
  const nom = pc ? 'PC' : 'mobile';
  const page = await (await browser.newContext({ viewport: pc ? { width: 1400, height: 950 } : { width: 390, height: 844 } })).newPage();
  await page.clock.setFixedTime(new Date('2026-12-10T09:00:00'));
  if (pc) await page.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
  const erreurs = []; page.on('pageerror', e => erreurs.push(e.message));
  await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);
  const r = await page.evaluate(pc => {
    DB = migrateData({}); DB.campagneDebut = 2026; DB.campagneInitialisee = true; DB.campagneDateDemarrage = '2026-10-01';
    DB.exploitation = Object.assign(DB.exploitation || {}, { indicatifMarquage: '000456', typeSuivi: 'cls' });
    const mere = { id: 'm1', eid: '250000045680133', statut: 'active', createdAt: 1, echographies: [], sanitaire: [], notes: [], controleLaitier: [], modesRepro: [],
      mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2020-01-01' }],
      agnelages: [{ id: 'a1', date: '2026-01-14', campagne: 2025, codeRepro: 'MN', lambs: [{ id: 'l1', eid: '250000045660001', sexe: 'Femelle', triStatut: 'gardée' }] }] };
    DB.brebis = [mere]; DB.beliers = []; DB.lots = []; DB.registre = { brebis: {}, beliers: {}, agnelles: {} };
    DB.agnelles = [{ id: 'g1', eid: '250000045660001', origine: 'née', motherEid: mere.eid, dateEntree: '2026-09-01', sanitaire: [], notes: [], modesRepro: [], mouvements: [] }];
    DB.bilanLactation = [{ eid: mere.eid, campagne: 2024, dateMiseBas: '2024-11-20', lactTotale: 312.5, dureeTraite: 200, classeParQuart: 2 }];
    const unites = [texteLactation(312.5), texteLactation(312), texteLactation(null), texteLactation(undefined), texteLactation('')];
    currentAgnelleId = 'g1'; ficheAgnelleTabId = 'g1'; ficheAgnelleTab = pc ? 'ensemble' : 'genealogie'; render('agnelle-detail');
    const gen = document.getElementById('app').innerText;
    return { unites, gen: (gen.match(/Lactation[^\n]*L/) || [''])[0] };
  }, pc);
  check(JSON.stringify(r.unites) === JSON.stringify(['312,5 L', '312,0 L', '—', '—', '—']), nom + ' : texteLactation : ' + JSON.stringify(r.unites));
  check(/312,5 L/.test(r.gen) && !/313 L/.test(r.gen), nom + ' : généalogie de l\'agnelle : lactation de la mère « 312,5 L » : ' + r.gen);
  check(!erreurs.length, nom + ' : erreurs JS : ' + erreurs.slice(0, 3).join(' | '));
  console.log('OK ' + nom + ' : ' + r.gen);
}
await browser.close();
console.log('test_lactation_affichage : OK');
