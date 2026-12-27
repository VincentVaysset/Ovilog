/* Vouvoiement : Ovilog vouvoie l'éleveur, jamais de « tu ».
   A. Paramètres › Synchro et sauvegarde (PC et mobile) : texte affiché de tout l'écran (« En savoir plus » compris), question de la
      déconnexion et question de l'import d'une sauvegarde : aucun tutoiement ; nouveau texte « En savoir plus » (rien à exporter ni à
      réimporter, l'import remplace tout le troupeau sur tous les appareils) et question d'import « sur tous les appareils du compte ».
   B. Toute l'appli : aucun texte de www/index.html (chaînes, hors commentaires) ne tutoie : pronoms tu / te / toi / ton / ta / tes / t',
      impératifs qui ne peuvent être que du « tu » (choisis, reviens, fais, mets…), et verbe en tête de phrase (« Sélectionne au moins… »,
      « Touche une brebis… ») ou juste après « : » (« … : coche la bonne »). Les noms de variables, de styles et le code ne comptent pas.
   saveData REMPLACÉ, aucune donnée réelle. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { readFileSync } from 'fs';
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
  check(questions.some(q => q.endsWith('Remplacer toutes les données actuelles par cette sauvegarde, sur tous les appareils du compte ? Cette action est irréversible.')), nom + ' : question d\'import « sur tous les appareils du compte », obtenu ' + JSON.stringify(questions));
  questions.forEach(q => { const t = tutoiement(q); check(!t, nom + ' : aucun tutoiement dans les questions, trouvé ' + t); });
  check(!erreurs.length, nom + ' : aucune erreur JS : ' + erreurs.join(' | '));
  console.log('A. ' + nom + ' : Synchro et sauvegarde au vouvoiement, nouveau texte et nouvelle question');
  await ctx.close();
}
await browser.close();

// ---------- B. toute l'appli : textes du fichier de l'appli
{
  const src = readFileSync(process.env.OVILOG_SOURCE_APP || new URL('../www/index.html', import.meta.url), 'utf8').split('\n');
  const L = 'a-zà-öø-ÿ';
  const PRON = new RegExp(`(^|[^${L}0-9_'’.#\\-{\\[(])(tu|te|toi|ton|ta|tes|toi-même)(?=$|[\\s,.!?;:»)…<"'’])|(^|[^${L}0-9_])t['’](?=[${L}])`, 'iu');
  const IMP_TU = /(^|[^a-zà-öø-ÿ'’])(choisis|reviens|attends|fais|mets|prends|reprends|dis-nous|relis|écris|réessaie|bipe-la)(?=[\s,.!?;:»)…<"']|$)/iu;
  // impératif au « tu » suivi d'un pronom (« modifie-la », « connecte-toi », « supprime-le ») : la forme au « vous » finit par « -ez-le »
  const IMP_PRONOM = /(^|[^a-zà-öø-ÿ'’-])[a-zà-öø-ÿ]{3,}[es]-(le|la|les|toi|moi|lui)(?=[\s,.!?;:»)…<"']|$)/iu;
  const VERBES = 'Sélectionne|Renseigne|Indique|Précise|Ajoute|Coche|Décoche|Tape|Touche|Clique|Appuie|Scanne|Bipe|Pense|Installe|Vérifie|Utilise|Relance|Termine|Complète|Corrige|Ferme|Garde|Enregistre|Ouvre|Crée|Saisis|Libère|Contacte|Valide|Recommence';
  const DEBUT_PHRASE = new RegExp(`(^|[.!?—]\\s+|«\\s*)(${VERBES})(-le|-la|-les)?\\s`, 'u');
  const APRES_DEUX_POINTS = new RegExp(`\\s[:;]\\s+(${VERBES.toLowerCase()})(-le|-la|-les)?\\s`, 'u');
  // 27/12 : « modifie l'existante », « Donne un nom au lot », « (supprime ce lot et recrées-en un… », « : active le réglage » étaient passés. Tout verbe
  // courant au « tu » en tête de proposition (début, après . ! ? : ; , — ( « ou « et / puis / ou / sinon ») et suivi d'un complément est un tutoiement.
  const RADICAUX = 'modifi supprim chang pass laiss remplac cherch retir regard lanc relanc demand donn redonn not cré recré cliqu continu activ désactiv import export télécharg branch rapproch patient connect reconnect effac vid coup allum compt oubli essai réessay retent ajust déplac coll copi consult sélectionn renseign indiqu précis ajout coch décoch tap touch appui scann bip pens install vérifi utilis termin complèt corrig ferm gard enregistr recommenc contact valid restaur ouvr rouvr imprim partag appell signal limit évit compar confirm annul recharg redémarr associ trouv repass mont rang'.split(' ').map(v => v + 'e');
  const IRREGULIERS = ['choisis', 'reviens', 'fais', 'mets', 'remets', 'prends', 'reprends', 'dis', 'relis', 'écris', 'réécris', 'saisis', 'ressaisis', 'attends', 'rends', 'réponds', 'vois', 'viens', 'sors', 'lis', 'suis', 'remplis', 'définis', 'décris', 'inscris', 'réunis', 'tiens'];
  const COMPLEMENT = "(?=\\s+(?:l['’]|d['’]|(?:la|le|les|un|une|des|du|de|plutôt|à|sur|ce|cet|cette|ces|son|sa|ses|au|aux|en|par|vos|votre|d'abord|ici)(?=[\\s'’])))";
  const EN_TETE = new RegExp(`(?:^|[.!?:;,—(«]\\s*|\\s(?:et|puis|ou|sinon)\\s+)(${RADICAUX.concat(IRREGULIERS).join('|')})${COMPLEMENT}`, 'iu');
  const RECREES_EN = /[a-zà-öø-ÿ]{2,}[es]s?-en(?=[\s,.!?;:»)…<]|$)/iu;   // « recrées-en », « ajoute-en » (au « vous » : « -ez-en »)
  // phrases justes à la 3e personne ou nom commun (le sujet est l'appli ou un bouton), relues une par une
  const JUSTES = [/^Associe à chaque brebis et agnelle son n° de travail/, /^Le fichier crée les fiches manquantes et complète/, /^Archive dans le registre d'élevage, puis retire des onglets/, /^Remplacer \(supprime la mesure\)/];
  const trouves = [];
  let bloc = false;
  src.forEach((ligne, i) => {
    let l = ligne;
    if (bloc) { if (!l.includes('*/')) return; l = l.split('*/').slice(1).join('*/'); bloc = false; }
    while (l.includes('/*')) { const [a, ...b] = l.split('/*'); const r = b.join('/*'); if (r.includes('*/')) l = a + r.split('*/').slice(1).join('*/'); else { l = a; bloc = true; break; } }
    if (/^\s*\/\//.test(l)) return;
    l = l.replace(/\s\/\/\s.*$/, '').replace(/<!--.*?-->/g, '');
    // lu sur la ligne entière : un gabarit HTML qui contient d'autres guillemets échappe au découpage en chaînes ci-dessous
    const mp = l.replace(/<[^>]*>/g, ' ').match(IMP_PRONOM);
    if (mp) trouves.push((i + 1) + ' : « ' + mp[0].trim() + ' »');
    // de même, le texte affiché entre deux balises d'un gabarit coupé par des guillemets (« verrouillé — passe par le lot… »)
    [...l.replace(/\$\{[^{}]*\}/g, ' ').matchAll(/>([^<>`]{12,})</g)].forEach(([, t]) => { if (!/[=&|]{2}|=>|\?\s*['"]/.test(t) && !JUSTES.some(j => j.test(t.trim())) && EN_TETE.test(t)) trouves.push((i + 1) + ' : « ' + t.trim().slice(0, 120) + ' »'); });
    const chaines = [...l.matchAll(/'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)].map(m => m[1] ?? m[2] ?? m[3] ?? '');
    chaines.forEach(c => {
      const t = c.replace(/\\'/g, "'").replace(/\$\{[^}]*\}/g, ' ').replace(/<[^>]*>/g, ' ');
      if (!/[a-zà-ÿ]{3,} [a-zà-ÿ]{2,}/i.test(t)) return;   // du texte, pas un nom de style ou de variable
      const m = t.match(PRON) || t.match(IMP_TU) || t.match(DEBUT_PHRASE) || t.match(APRES_DEUX_POINTS) || t.match(RECREES_EN) || (JUSTES.some(j => j.test(t)) ? null : t.match(EN_TETE));
      if (m) trouves.push((i + 1) + ' : « ' + t.trim().slice(0, 120) + ' »');
    });
  });
  check(!trouves.length, 'B : tutoiement dans les textes de l\'appli (' + trouves.length + ') :\n' + trouves.slice(0, 30).join('\n'));
  console.log('B. toute l\'appli : aucun texte au tutoiement');
}
console.log('test_vouvoiement : OK');
