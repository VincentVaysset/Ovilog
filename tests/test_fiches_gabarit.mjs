/* Fiches pratiques au gabarit Ovilog (docs/manuel/fiches/*.md avec « Numéro : », rendues par tools/fiches/generer_fiches.mjs) :
   chaque fiche a ses en-têtes (Où, Numéro, Rubrique, Résumé, Durée, Fréquence, Appareil) et ses sept sections, 6 étapes au plus,
   et tient sur UNE page A4 (PDF d'une page, contenu sans débordement mesuré sur le rendu réel). Numéros de fiche uniques.
   Un texte piégé est échappé (aucune balise injectée). Rien n'est écrit dans le dépôt : sortie dans un dossier temporaire. */
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { rendreFiches, lireFiche, ficheHtml, estFicheGabarit } from '../tools/fiches/generer_fiches.mjs';

function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const dossier = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'manuel', 'fiches');
const gabarits = readdirSync(dossier).filter(f => f.endsWith('.md') && estFicheGabarit(readFileSync(path.join(dossier, f), 'utf8')));
check(gabarits.length >= 1, 'au moins une fiche au gabarit');
const numeros = gabarits.map(f => lireFiche(readFileSync(path.join(dossier, f), 'utf8'), f).entetes['Numéro']);
check(new Set(numeros).size === numeros.length, 'numéros de fiche uniques : ' + numeros.join(', '));

const sortie = mkdtempSync(path.join(tmpdir(), 'fiches-'));
try {
  const r = await rendreFiches(sortie, null, { mois: 'décembre 2026' });
  check(r.length === gabarits.length, 'une sortie par fiche');
  r.forEach(x => {
    check(!x.erreurs.length, x.nom + ' : ' + x.erreurs.join(' ; '));
    check(x.pages === 1, x.nom + ' : une seule page A4 (' + x.pages + ')');
    check(!x.depasse, x.nom + ' : le contenu tient sur la page');
    console.log('✓ ' + x.nom + ' : une page A4');
  });
} finally { rmSync(sortie, { recursive: true, force: true }); }

// texte piégé : échappé, seul **gras** est mis en forme
const piege = lireFiche(readFileSync(path.join(dossier, gabarits[0]), 'utf8').replace(/^Résumé : .*$/m, 'Résumé : <img src=x onerror=alert(1)> **gras**'), 'piege.md');
const html = ficheHtml(piege, { mois: 'décembre 2026' });
check(!html.includes('<img src=x') && html.includes('&lt;img src=x') && html.includes('<b>gras</b>'), 'texte échappé, gras mis en forme');
// section manquante, trop d'étapes : erreurs nommées, jamais devinées
const incomplete = lireFiche('# T\nOù : Mobile\nNuméro : 99\n## La recette, pas à pas\n1. a\n2. b\n3. c\n4. d\n5. e\n6. f\n7. g\n', 'x.md');
check(incomplete.erreurs.some(e => /Il vous faut/.test(e)) && incomplete.erreurs.some(e => /7 étapes/.test(e)) && incomplete.erreurs.some(e => /Résumé/.test(e)), 'erreurs nommées : ' + incomplete.erreurs.join(' ; '));
console.log('test_fiches_gabarit : OK');
