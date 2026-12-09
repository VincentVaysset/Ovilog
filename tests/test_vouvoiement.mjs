/* Vouvoiement : Ovilog vouvoie l'éleveur, jamais de « tu ».
   A. Paramètres › Synchro et sauvegarde (PC et mobile) : texte affiché de tout l'écran (« En savoir plus » compris), question de la
      déconnexion et question de l'import d'une sauvegarde : aucun tutoiement ; nouveau texte « En savoir plus » (rien à exporter ni à
      réimporter, l'import remplace tout le troupeau sur tous les appareils) et question d'import « sur tous les appareils du compte ».
   saveData REMPLACÉ, aucune donnée réelle. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
// Tutoiement : pronoms et déterminants de la 2e personne du singulier, mot entier (lettres accentuées comprises), et « t' » devant un mot
const RE_TU = /(^|[^\p{L}'’])(tu|te|toi|ton|ta|tes)(?=$|[^\p{L}'’])|(^|[^\p{L}])t['’](?=\p{L})/iu;
const tutoiement = t => { const m = String(t || '').match(RE_TU); return m ? m[0].trim() + ' … « ' + String(t).slice(Math.max(0, m.index - 40), m.index + 40) + ' »' : null; };

const browser = await chromium.launch(LAUNCH);
for (const pc of [true, false]) {
  const ctx = await browser.newContext(pc ? { viewport: { width: 1500, height: 1000 } } : { viewport: { width: 400, height: 800 } });
  const page = await ctx.newPage();
  if (pc) await page.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test' }; });
  const erreurs = [];
  page.on('pageerror', e => erreurs.push(e.message));
  await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);
  await page.evaluate(() => {
    DB = migrateData({}); saveData = function () { return true; };
    DB.campagneDebut = 2026; DB.campagneInitialisee = true; DB.exploitation = { ...DB.exploitation, nom: 'Exploitation B' };
    parametresTab = 'sauvegarde'; parametresRubrique = 'sauvegarde';
    render('parametres');
  });
  await page.waitForTimeout(400);
  const nom = pc ? 'PC' : 'mobile';
  const texte = await page.evaluate(() => document.getElementById('app').textContent.replace(/\s+/g, ' '));
  check(/Synchronisation/.test(texte) && /Mes données/.test(texte), nom + ' : écran Synchro et sauvegarde affiché');
  const t1 = tutoiement(texte);
  check(!t1, nom + ' : aucun tutoiement sur l\'écran, trouvé ' + t1);
  check(texte.includes("il n'y a rien à exporter ni à réimporter") && texte.includes('remplace tout le troupeau du compte, sur tous vos appareils'), nom + ' : nouveau texte « En savoir plus »');
  check(!/nouvelle version du fichier|repart à zéro/.test(texte), nom + ' : ancien texte « En savoir plus » retiré');
  // questions posées par l'écran (réponse « non » : rien n'est fait)
  await page.evaluate(() => { window.__questions = []; window.confirm = m => { window.__questions.push(m); return false; }; window.alert = m => { window.__questions.push(m); }; });
  await page.click('#btn-sync-action');
  await page.setInputFiles('#import-file', { name: 'sauvegarde.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ brebis: [] })) });
  await page.waitForFunction(() => window.__questions.length >= 2, null, { timeout: 5000 });
  const questions = await page.evaluate(() => window.__questions);
  check(questions.some(q => /^Se déconnecter \? Vous devrez vous reconnecter/.test(q)), nom + ' : question de déconnexion au vouvoiement, obtenu ' + JSON.stringify(questions));
  check(questions.some(q => q === 'Remplacer toutes les données actuelles par cette sauvegarde, sur tous les appareils du compte ? Cette action est irréversible.'), nom + ' : question d\'import « sur tous les appareils du compte », obtenu ' + JSON.stringify(questions));
  questions.forEach(q => { const t = tutoiement(q); check(!t, nom + ' : aucun tutoiement dans les questions, trouvé ' + t); });
  check(!erreurs.length, nom + ' : aucune erreur JS : ' + erreurs.join(' | '));
  console.log('A. ' + nom + ' : Synchro et sauvegarde au vouvoiement, nouveau texte et nouvelle question');
  await ctx.close();
}
await browser.close();
console.log('test_vouvoiement : OK');
