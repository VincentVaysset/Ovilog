/* Compte de démonstration :
     node tools/demo/generer_compte_demo.mjs --xlsx <Nouveaux_Animaux.xlsx> <sortie.json>   (fichier « Nouveaux animaux » lu par l'import de l'appli ;
        exploitation : variable OVILOG_DEMO_EXPLOITATION = JSON { nom, indicatifMarquage, adresse, numeroCheptel }, jamais écrite dans le dépôt)
     node tools/demo/generer_compte_demo.mjs --synthetique <INDICATIF> <sortie.json>         (base fictive de même forme)
     node tools/demo/generer_compte_demo.mjs <base.json> <sortie.json>                      (sauvegarde d'un compte où l'on n'a fait que cet import)
   Les deux campagnes (2026 complète, changement de campagne, 2027 en cours) sont jouées par l'appli (tests/lib/demo_campagne.mjs) servie sur http://localhost:8998 (python3 -m http.server 8998 dans www/).
   La sortie se recharge par Paramètres › Synchro et sauvegarde › « Importer une sauvegarde ». Ni l'entrée ni la sortie ne vont dans le dépôt. */
import { readFileSync, writeFileSync } from 'fs';
import { createRequire } from 'module';
import { URL_APP, LAUNCH } from '../../tests/lib/config.mjs';
import { fabriquerCompteDemo, construireBaseDemo } from '../../tests/lib/demo_campagne.mjs';

const [mode, a2, a3] = process.argv.slice(2);
const sortie = mode === '--xlsx' || mode === '--synthetique' ? a3 : a2;
if (!sortie) { console.error('usage : voir l\'en-tête du fichier'); process.exit(2); }
// Exploitation de la démo (fictive) : donnée par l'appelant
const EXPLOITATION = Object.assign({ nom: 'Exploitation de démonstration', indicatifMarquage: '000789', telephone: '', campagneMoisDebut: 10, campagneJourDebut: 1 }, JSON.parse(process.env.OVILOG_DEMO_EXPLOITATION || '{}'));
const { chromium } = createRequire(new URL('../../tests/package.json', import.meta.url))('playwright');   // Playwright est installé avec les tests
const browser = await chromium.launch(LAUNCH);
try {
  const erreurs = [];
  const ouvrir = async desktop => {
    const ctx = await browser.newContext({ locale: 'fr-FR' }); const page = await ctx.newPage();
    if (desktop) await page.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.demo' }; });
    page.on('pageerror', e => erreurs.push(e.message)); page.on('dialog', d => d.accept());
    await page.clock.setFixedTime(new Date('2026-05-01T09:00:00'));
    await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);
    return page;
  };
  let base;
  if (mode === '--xlsx') {
    // import « Nouveaux animaux » de l'appli (PC), comme l'éleveur
    const p = await ouvrir(true);
    await p.evaluate(ex => { DB = migrateData({}); DB.campagneDebut = 2026; DB.campagneInitialisee = true; DB.exploitation = Object.assign({}, DB.exploitation, ex); saveData(DB); render('import-nouveaux-animaux'); }, EXPLOITATION);
    await p.setInputFiles('#import-nouveaux-animaux-file', a2);
    await p.waitForSelector('#btn-confirm-import-nouveaux-animaux:not(.hidden)', { timeout: 15000 });
    const apercu = await p.evaluate(() => document.getElementById('import-nouveaux-animaux-preview').innerText.replace(/\s+/g, ' ').slice(0, 600));
    console.log('Aperçu de l\'import : ' + apercu);
    await p.click('#btn-confirm-import-nouveaux-animaux');
    await p.waitForFunction(() => DB.brebis.length > 0, null, { timeout: 15000 });
    await p.waitForTimeout(500);
    base = await p.evaluate(() => JSON.parse(JSON.stringify({ brebis: DB.brebis, beliers: DB.beliers, agnelles: DB.agnelles, exploitation: DB.exploitation })));
    console.log('Import : ' + base.brebis.length + ' brebis, ' + base.beliers.length + ' béliers, ' + base.agnelles.length + ' agnelles');
    await p.context().close();
  } else base = mode === '--synthetique' ? construireBaseDemo(a2) : JSON.parse(readFileSync(mode, 'utf8'));
  const page = await ouvrir(false);
  const { json, plan } = await fabriquerCompteDemo(page, base);
  writeFileSync(sortie, json);
  console.log('✓ ' + plan.evenements.length + ' saisies jouées, ' + plan.groupes.misesBas + ' mises bas → ' + sortie);
  if (erreurs.length) { console.error('Erreurs de la page :\n' + erreurs.join('\n')); process.exitCode = 1; }
} finally { await browser.close(); }
