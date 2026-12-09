/* Manuel des éleveurs (docs/manuel/) : il suit l'appli. Lecture seule des fichiers, aucun navigateur.
   1. Chaque libellé cité entre « » dans les pages et les fiches existe tel quel dans www/index.html (une partie variable s'écrit « … » :
      chaque morceau doit exister). Un libellé renommé dans l'appli fait donc échouer ce test tant que le manuel n'est pas mis à jour.
   2. Chaque ligne du menu (sauf « Réglementaire », chantier en test) a sa page dans mobile/ ET dans pc/, titrée « # <libellé exact> ».
   3. Chaque page dit où existe la fonction (ligne « Où : … »).
   4. La page Paramètres a une section par rubrique (mobile : Lecteur ; PC : Imports).
   5. Rien d'interdit : aucune date de campagne en dur (« 1er octobre », « 30 septembre »), jamais « EID », aucun tutoiement, rien de ce
      qui est réservé à l'administrateur, du chantier EDE ou du Bilan économique. */
import { readFileSync, readdirSync } from 'fs';

function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const racine = new URL('../', import.meta.url);
const app = readFileSync(new URL('www/index.html', racine), 'utf8');
// texte de l'appli tel qu'il s'affiche : apostrophes échappées, espaces insécables, blancs multiples
const appTexte = app.replace(/<\/?[a-zA-Z][^<>]*>/g, '').replace(/\\'/g, "'").replace(/&nbsp;| /g, ' ').replace(/\s+/g, ' ');

const dossiers = ['mobile', 'pc', 'fiches'];
const pages = [];
for (const d of dossiers) for (const f of readdirSync(new URL('docs/manuel/' + d + '/', racine)).filter(f => f.endsWith('.md')).sort())
  pages.push({ d, f, txt: readFileSync(new URL('docs/manuel/' + d + '/' + f, racine), 'utf8') });
check(pages.length >= 40, 'au moins 40 pages et fiches (' + pages.length + ')');

// 1. libellés cités
const absents = [];
let nbLibelles = 0;
for (const p of pages) {
  const plat = p.txt.replace(/\s+/g, ' ');
  for (const m of plat.matchAll(/«\s*([^»]+?)\s*»/g)) {
    nbLibelles++;
    const morceaux = m[1].split('…').map(x => x.trim()).filter(x => x.length >= 2);
    if (!morceaux.length) continue;
    if (!morceaux.every(x => appTexte.includes(x))) absents.push(p.d + '/' + p.f + ' : « ' + m[1] + ' »');
  }
}
check(!absents.length, 'libellés du manuel absents de l\'appli (' + absents.length + ') :\n' + absents.join('\n'));
console.log('1. ' + nbLibelles + ' libellés cités, tous présents dans l\'appli');

// 2. une page par ligne du menu
const bloc = app.slice(app.indexOf('const NAV_ITEMS = ['), app.indexOf('];', app.indexOf('const NAV_ITEMS = [')));
const menu = [...bloc.matchAll(/label: (?:'([^']*)'|"([^"]*)")/g)].map(m => m[1] ?? m[2]).filter(l => l !== 'Réglementaire');
check(menu.length >= 18, 'lignes du menu lues (' + menu.length + ')');
for (const d of ['mobile', 'pc']) {
  const titres = pages.filter(p => p.d === d).map(p => (p.txt.match(/^# (.+)$/m) || [])[1]);
  menu.forEach(l => check(titres.includes(l), d + ' : page de la ligne du menu « ' + l + ' »'));
}
console.log('2. ' + menu.length + ' lignes du menu, chacune avec sa page mobile et sa page PC');

// 3. « Où : »
pages.forEach(p => check(/^Où : (Mobile|PC)/m.test(p.txt), p.d + '/' + p.f + ' : ligne « Où : … »'));
console.log('3. chaque page dit où existe la fonction');

// 4. sections de la page Paramètres
const rubriques = { mobile: ['Exploitation', 'Campagne', "Règles d'élevage", 'Listes', 'Lecteur', 'Synchro et sauvegarde'],
  pc: ['Exploitation', 'Campagne', "Règles d'élevage", 'Listes', 'Imports', 'Synchro et sauvegarde'] };
for (const d of ['mobile', 'pc']) {
  const p = pages.find(x => x.d === d && /^# Paramètres$/m.test(x.txt));
  check(p, d + ' : page Paramètres');
  rubriques[d].forEach(r => { check(new RegExp('^## ' + r + '$', 'm').test(p.txt), d + ' : section « ' + r + ' » de Paramètres'); check(app.includes("'" + r + "'") || app.includes('"' + r + '"'), 'rubrique « ' + r + ' » dans l\'appli'); });
}
console.log('4. Paramètres : une section par rubrique');

// 5. interdits
const RE_TU = /(^|[^\p{L}'’])(tu|te|toi|ton|ta|tes)(?=$|[^\p{L}'’])|(^|[^\p{L}])t['’](?=\p{L})/iu;
const INTERDITS = [[/1er octobre|30 septembre/i, 'date de campagne en dur'], [/\bEID\b/, '« EID »'],
  [/Administration|Réglementaire|Documents? de circulation|Bilan économique|versions? de test|Messages reçus|Verrous? de version|Fiches partenaires/i, 'réservé à l\'administrateur, chantier EDE ou Bilan économique']];
for (const p of pages) {
  for (const [re, quoi] of INTERDITS) { const m = p.txt.match(re); check(!m, p.d + '/' + p.f + ' : ' + quoi + ' (« ' + (m && m[0]) + ' »)'); }
  p.txt.split('\n').forEach((l, i) => { const m = l.match(RE_TU); check(!m, p.d + '/' + p.f + ':' + (i + 1) + ' : tutoiement « ' + (m && m[0].trim()) + ' »'); });
}
console.log('5. aucune date en dur, aucun « EID », aucun tutoiement, rien de réservé');
console.log('test_manuel_libelles : OK');
