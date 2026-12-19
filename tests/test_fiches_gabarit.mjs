/* Fiches pratiques au gabarit Ovilog (docs/manuel/fiches/*.md avec « Numéro : », rendues par tools/fiches/generer_fiches.mjs).
   Le test vérifie le CADRE commun (bandeau vert OVILOG, trois pastilles durée / fréquence / appareil, pied « Page 1/1 »),
   UNE seule page A4 sans débordement (mesuré sur le rendu réel), les en-têtes, de 3 à 5 blocs libres (exception : fiche 01, 7 blocs),
   6 étapes au plus par bloc, des numéros de fiche uniques et l'échappement d'un texte piégé. Aucune section imposée.
   Les libellés entre « » sont contrôlés par test_manuel_libelles. Rien n'est écrit dans le dépôt : sortie dans un dossier temporaire. */
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { rendreFiches, lireFiche, ficheHtml, estFicheGabarit, BLOCS_MIN, BLOCS_MAX, BLOCS_MAX_PAR_FICHE } from '../tools/fiches/generer_fiches.mjs';

function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const dossier = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'manuel', 'fiches');
const gabarits = readdirSync(dossier).filter(f => f.endsWith('.md') && estFicheGabarit(readFileSync(path.join(dossier, f), 'utf8')));
check(gabarits.length >= 1, 'au moins une fiche au gabarit');
const fiches = gabarits.map(f => lireFiche(readFileSync(path.join(dossier, f), 'utf8'), f));
const numeros = fiches.map(f => f.entetes['Numéro']);
check(new Set(numeros).size === numeros.length, 'numéros de fiche uniques : ' + numeros.join(', '));
fiches.forEach((f, i) => {
  check(!f.erreurs.length, gabarits[i] + ' : ' + f.erreurs.join(' ; '));
  const max = BLOCS_MAX_PAR_FICHE[f.entetes['Numéro']] || BLOCS_MAX;
  check(f.blocs.length >= BLOCS_MIN && f.blocs.length <= max, gabarits[i] + ' : ' + f.blocs.length + ' blocs');
  check(f.blocs.every(b => b.lignes.length), gabarits[i] + ' : aucun bloc vide');
});

const sortie = mkdtempSync(path.join(tmpdir(), 'fiches-'));
try {
  const r = await rendreFiches(sortie, null, { mois: 'décembre 2026' });
  check(r.length === gabarits.length, 'une sortie par fiche');
  r.forEach(x => {
    check(!x.erreurs.length, x.nom + ' : ' + x.erreurs.join(' ; '));
    check(x.cadre, x.nom + ' : cadre commun présent (bandeau, trois pastilles, pied de page)');
    check(x.pages === 1, x.nom + ' : une seule page A4 (' + x.pages + ')');
    check(!x.depasse, x.nom + ' : le contenu tient sur la page');
    console.log('✓ ' + x.nom + ' : cadre, ' + x.blocs + ' blocs, une page A4');
  });
} finally { rmSync(sortie, { recursive: true, force: true }); }

// texte piégé : échappé, seul **gras** est mis en forme (en-tête et contenu d'un bloc)
const source = readFileSync(path.join(dossier, gabarits[0]), 'utf8')
  .replace(/^Résumé : .*$/m, 'Résumé : <img src=x onerror=alert(1)> **gras**')
  .replace(/^- (.*)$/m, '- <script>alert(2)</script> $1');
const html = ficheHtml(lireFiche(source, 'piege.md'), { mois: 'décembre 2026' });
check(!html.includes('<img src=x') && html.includes('&lt;img src=x') && html.includes('<b>gras</b>'), 'en-tête échappé, gras mis en forme');
check(!html.includes('<script>alert(2)') && html.includes('&lt;script&gt;alert(2)'), 'contenu de bloc échappé');
// erreurs nommées, jamais devinées : en-tête manquant, trop peu de blocs, trop d'étapes, ton inconnu
const mauvaise = lireFiche('# T\nOù : Mobile\nNuméro : 99\n## A\nCouleur : violet\n1. a\n2. b\n3. c\n4. d\n5. e\n6. f\n7. g\n## B\n- x\n', 'x.md');
check(mauvaise.erreurs.some(e => /Résumé/.test(e)), 'en-tête manquant nommé : ' + mauvaise.erreurs.join(' ; '));
check(mauvaise.erreurs.some(e => /2 blocs/.test(e)), 'nombre de blocs nommé');
check(mauvaise.erreurs.some(e => /7 étapes/.test(e)), 'étapes en trop nommées');
check(mauvaise.erreurs.some(e => /violet/.test(e)), 'couleur inconnue nommée');
console.log('test_fiches_gabarit : OK');
