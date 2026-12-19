/* Fiches pratiques Ovilog : docs/manuel/fiches/*.md → une page A4 (HTML et PDF) au cadre commun du modèle validé (Modele_fiche_Ovilog.html) :
   bandeau vert, titre, résumé, pastilles durée / fréquence / appareil, filet, couleurs de la charte, pied de page. Le CONTENU est libre :
   chaque fiche choisit ses blocs (3 à 5, la fiche 01 garde les siens), chacun avec son ton et sa largeur. Seules les fiches au format
   « fiche » (ligne « Numéro : » en tête) sont produites ; les autres pages restent des pages du manuel.
   Usage : node tools/fiches/generer_fiches.mjs <dossier de sortie> [fiche.md …]   (OVILOG_VERSION=1.0.N facultatif : n° au pied)
   Police : la Roboto déjà embarquée dans www/index.html (aucun réseau). Textes échappés ; seul **gras** est mis en forme.

   Format d'un bloc :  ## Titre du bloc
                       Couleur : blanc | vert | bleu | ambre | rouge      (facultatif, blanc par défaut)
                       Largeur : demi | pleine                        (facultatif, demi par défaut ; un bloc d'étapes est pleine)
                       puis, dans l'ordre voulu : « - » puce, « [ ] » case à cocher, « 1. » étape numérotée (6 au plus),
                       « % VALEUR : légende » morceau d'un numéro décomposé, toute autre ligne = paragraphe. */
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'fs';
import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.resolve(ICI, '..', '..');
const DOSSIER_FICHES = path.join(RACINE, 'docs', 'manuel', 'fiches');
export const ENTETES_FICHE = ['Où', 'Numéro', 'Rubrique', 'Résumé', 'Durée', 'Fréquence', 'Appareil'];
export const TONS_BLOC = ['blanc', 'vert', 'bleu', 'ambre', 'rouge'];
export const BLOCS_MIN = 3, BLOCS_MAX = 5, MAX_ETAPES = 6;
// Fiche 01 validée avec ses sept blocs (décision du propriétaire, 09/12) : seule exception au maximum de 5
export const BLOCS_MAX_PAR_FICHE = { '01': 7 };

const echapper = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const enLigne = t => echapper(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');

// Lecture : { titre, entetes, blocs: [{ titre, ton, largeur, lignes: [{ sorte, texte, valeur }] }], erreurs } ; rien n'est deviné
export function lireFiche(texte, nom) {
  const f = { nom, titre: '', entetes: {}, blocs: [], erreurs: [] };
  let bloc = null;
  for (const brute of texte.replace(/\r/g, '').split('\n')) {
    const l = brute.trimEnd();
    if (/^# /.test(l)) { f.titre = l.slice(2).trim(); continue; }
    if (/^## /.test(l)) { bloc = { titre: l.slice(3).trim(), ton: 'blanc', largeur: '', lignes: [] }; f.blocs.push(bloc); continue; }
    if (!l.trim()) continue;
    if (!bloc) { const m = l.match(/^([^:]+?) : (.+)$/); if (m) f.entetes[m[1].trim()] = m[2].trim(); continue; }
    let m;
    if (!bloc.lignes.length && (m = l.match(/^Couleur : (.+)$/))) { bloc.ton = m[1].trim(); continue; }
    if (!bloc.lignes.length && (m = l.match(/^Largeur : (.+)$/))) { bloc.largeur = m[1].trim(); continue; }
    if ((m = l.match(/^\s*-\s+(.*)$/))) bloc.lignes.push({ sorte: 'puce', texte: m[1] });
    else if ((m = l.match(/^\s*\[ \]\s+(.*)$/))) bloc.lignes.push({ sorte: 'case', texte: m[1] });
    else if ((m = l.match(/^\s*\d+\.\s+(.*)$/))) bloc.lignes.push({ sorte: 'etape', texte: m[1] });
    else if ((m = l.match(/^\s*%\s+(.+?)\s+:\s+(.+)$/))) bloc.lignes.push({ sorte: 'morceau', valeur: m[1], texte: m[2] });
    else if (/^\s{2,}\S/.test(brute) && bloc.lignes.length) bloc.lignes[bloc.lignes.length - 1].texte += ' ' + l.trim();   // suite d'une ligne
    else bloc.lignes.push({ sorte: 'para', texte: l.trim() });
  }
  if (!f.titre) f.erreurs.push('titre (# …) manquant');
  ENTETES_FICHE.forEach(k => { if (!f.entetes[k]) f.erreurs.push('en-tête « ' + k + ' : » manquant'); });
  const num = String(f.entetes['Numéro'] || ''), max = BLOCS_MAX_PAR_FICHE[num] || BLOCS_MAX;
  if (f.blocs.length < BLOCS_MIN || f.blocs.length > max) f.erreurs.push(f.blocs.length + ' blocs (' + BLOCS_MIN + ' à ' + max + ')');
  f.blocs.forEach(b => {
    if (!b.lignes.length) f.erreurs.push('bloc « ' + b.titre + ' » vide');
    if (!TONS_BLOC.includes(b.ton)) f.erreurs.push('bloc « ' + b.titre + ' » : ton inconnu « ' + b.ton + ' »');
    if (b.largeur && !['demi', 'pleine'].includes(b.largeur)) f.erreurs.push('bloc « ' + b.titre + ' » : largeur inconnue « ' + b.largeur + ' »');
    const n = b.lignes.filter(x => x.sorte === 'etape').length;
    if (n > MAX_ETAPES) f.erreurs.push('bloc « ' + b.titre + ' » : ' + n + ' étapes (6 au plus)');
  });
  return f;
}
export const estFicheGabarit = texte => /^Numéro : /m.test(texte);

function policesRoboto() {
  const app = readFileSync(path.join(RACINE, 'www', 'index.html'), 'utf8');
  return [...app.matchAll(/@font-face\s*\{[^}]*font-family:\s*'Roboto'[^}]*\}/g)].map(m => m[0]).join('\n');
}

const C = { fond: '#fbf8f1', texte: '#2b261c', gris: '#5e5b47', bord: '#e6ddc9', vert: '#357f4b', vertFonce: '#2f6e44', vertPastel: '#e3f3e6', vertTexte: '#24613a',
  bleu: '#1f5a8a', bleuPastel: '#e6f0fa', ambre: '#b5701c', ambrePastel: '#fbeed7', ambreTexte: '#8a5413', rouge: '#a33a31', rougePastel: '#fbe3e0' };
// Tons des blocs, repris du modèle : carte blanche bordée (titre vert foncé) ou carte pastel à liseré gauche
const TONS = { blanc: { fond: '#ffffff', bordure: `border:1px solid ${C.bord}`, titre: C.vertFonce },
  vert: { fond: C.vertPastel, bordure: `border-left:6px solid ${C.vert}`, titre: C.vertTexte },
  bleu: { fond: C.bleuPastel, bordure: `border-left:6px solid ${C.bleu}`, titre: C.bleu },
  ambre: { fond: C.ambrePastel, bordure: `border-left:6px solid ${C.ambre}`, titre: C.ambreTexte },
  rouge: { fond: C.rougePastel, bordure: `border-left:6px solid ${C.rouge}`, titre: C.rouge } };
const pastille = (t, fond, couleur) => `<span style="background:${fond};color:${couleur};border-radius:999px;padding:5px 12px;font-size:12px;font-weight:700">${echapper(t)}</span>`;

// Étapes en deux colonnes lues de haut en bas (1 2 3 | 4 5 6), comme le modèle ; un bloc demi-largeur les met en une colonne
function etapesHtml(etapes, deuxColonnes) {
  const rangs = deuxColonnes ? Math.ceil(etapes.length / 2) : etapes.length, ordre = [];
  for (let r = 0; r < rangs; r++) { ordre.push(r); if (deuxColonnes && r + rangs < etapes.length) ordre.push(r + rangs); }
  return `<div style="display:grid;grid-template-columns:repeat(${deuxColonnes ? 2 : 1},minmax(0,1fr));column-gap:20px;row-gap:10px;font-size:13px;line-height:1.4">${ordre.map(i => `<div style="display:flex;gap:10px"><span style="flex-shrink:0;width:26px;height:26px;border-radius:999px;background:${C.vert};color:#ffffff;font-weight:900;font-size:14px;display:flex;align-items:center;justify-content:center">${i + 1}</span><span>${enLigne(etapes[i].texte)}</span></div>`).join('')}</div>`;
}
// Numéro décomposé : un morceau coloré par partie, sa légende dessous
const COULEURS_MORCEAUX = [[C.bleuPastel, C.bleu], [C.vertPastel, C.vertTexte], [C.ambrePastel, C.ambreTexte], [C.rougePastel, C.rouge]];
const morceauxHtml = ms => `<div style="display:flex;gap:6px;align-items:flex-start;flex-wrap:wrap">${ms.map((m, i) => { const [f, c] = COULEURS_MORCEAUX[i % COULEURS_MORCEAUX.length];
  return `<div style="display:flex;flex-direction:column;align-items:center;gap:4px;min-width:64px"><span style="background:${f};color:${c};border-radius:10px;padding:6px 12px;font-size:22px;font-weight:700;letter-spacing:1px">${echapper(m.valeur)}</span><span style="font-size:11.5px;line-height:1.3;color:${C.gris};text-align:center;max-width:150px">${enLigne(m.texte)}</span></div>`; }).join('')}</div>`;

function blocHtml(b) {
  const t = TONS[b.ton], pleine = b.largeur === 'pleine' || (!b.largeur && b.lignes.some(x => x.sorte === 'etape'));
  const groupes = [];
  b.lignes.forEach(x => { const g = groupes[groupes.length - 1]; if (g && g.sorte === x.sorte) g.items.push(x); else groupes.push({ sorte: x.sorte, items: [x] }); });
  const corps = groupes.map(g => {
    if (g.sorte === 'puce') return `<ul style="margin:0;padding-left:18px;font-size:13px;line-height:1.45;display:flex;flex-direction:column;gap:3px;color:${C.texte}">${g.items.map(i => `<li>${enLigne(i.texte)}</li>`).join('')}</ul>`;
    if (g.sorte === 'case') return `<div style="display:flex;flex-direction:column;gap:4px;font-size:13px;line-height:1.4">${g.items.map(i => `<div style="display:flex;gap:8px"><span style="flex-shrink:0;width:13px;height:13px;border:1.5px solid ${C.vert};border-radius:3px;margin-top:2px"></span><span>${enLigne(i.texte)}</span></div>`).join('')}</div>`;
    if (g.sorte === 'etape') return etapesHtml(g.items, pleine);
    if (g.sorte === 'morceau') return morceauxHtml(g.items);
    return g.items.map(i => `<p style="margin:0;font-size:13px;line-height:1.45;color:${C.texte}">${enLigne(i.texte)}</p>`).join('');
  }).join('');
  return `<div style="${pleine ? 'grid-column:1 / -1;' : ''}background:${t.fond};${t.bordure};border-radius:14px;padding:12px 16px;display:flex;flex-direction:column;gap:8px"><h2 style="margin:0;font-size:15px;font-weight:900;color:${t.titre};text-transform:uppercase;letter-spacing:0.5px">${echapper(b.titre)}</h2>${corps}</div>`;
}

export function ficheHtml(f, opts = {}) {
  const E = f.entetes, num = String(E['Numéro']).padStart(2, '0');
  const mois = opts.mois || new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  const version = 'Version ' + (opts.version ? opts.version + ' · ' : '') + mois;
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><title>Fiche Ovilog ${num} — ${echapper(f.titre)}</title>
<style>${policesRoboto()}
@page{size:A4;margin:0}body{margin:0;background:${C.fond}}</style></head>
<body><div id="fiche" style="width:794px;height:1123px;box-sizing:border-box;background:${C.fond};font-family:Roboto,sans-serif;color:${C.texte};display:flex;flex-direction:column;font-variant-numeric:tabular-nums;overflow:hidden">
<div style="background:${C.vert};color:#ffffff;padding:18px 40px;display:flex;align-items:center;justify-content:space-between">
<span style="font-size:12px;font-weight:500;letter-spacing:1px;text-transform:uppercase">Fiche pratique n°${num}</span>
<span style="font-size:20px;font-weight:900;letter-spacing:3px">OVILOG</span>
<span style="font-size:12px;font-weight:500;letter-spacing:1px;text-transform:uppercase">${echapper(E['Rubrique'])}</span></div>
<div id="corps" style="flex:1;padding:22px 40px 0 40px;display:flex;flex-direction:column;gap:12px;min-height:0">
<div style="display:flex;align-items:flex-end;justify-content:space-between;gap:24px">
<div style="display:flex;flex-direction:column;gap:6px"><h1 style="margin:0;font-size:34px;line-height:1.05;font-weight:900;color:${C.vertFonce}">${echapper(f.titre)}</h1>
<p style="margin:0;font-size:14px;line-height:1.45;color:${C.gris};max-width:520px">${enLigne(E['Résumé'])}</p></div>
<div style="display:flex;flex-direction:column;gap:6px;flex-shrink:0">${pastille(E['Durée'], C.vertPastel, C.vertTexte)}${pastille(E['Fréquence'], C.bleuPastel, C.bleu)}${pastille(E['Appareil'], C.ambrePastel, C.ambreTexte)}</div></div>
<div style="height:3px;background:${C.vert};border-radius:2px"></div>
<div id="blocs" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:stretch">${f.blocs.map(blocHtml).join('')}</div>
</div>
<div id="pied" style="display:flex;justify-content:space-between;font-size:12px;color:${C.gris};border-top:1px solid ${C.bord};margin:0 40px;padding:10px 0 20px 0">
<span>Ovilog · Fiche ${num} · ${echapper(f.titre)}</span><span>${echapper(version)} · Page 1/1</span></div>
</div></body></html>`;
}

// Rendu : HTML puis PDF A4 ; rend par fiche { pages, depasse (contenu plus haut que la page), cadre (bandeau, pastilles, pied présents) }
export async function rendreFiches(sortie, fichiers, opts = {}) {
  const require = createRequire(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'tests', 'package.json'));   // Playwright est installé avec les tests (tests/node_modules sur GitHub)
  const { chromium } = require('playwright');
  mkdirSync(sortie, { recursive: true });
  const fiches = (fichiers && fichiers.length ? fichiers : readdirSync(DOSSIER_FICHES).filter(x => x.endsWith('.md')).map(x => path.join(DOSSIER_FICHES, x)))
    .map(p => ({ p, texte: readFileSync(p, 'utf8') })).filter(x => estFicheGabarit(x.texte));
  const navigateur = await chromium.launch();
  const page = await navigateur.newPage({ viewport: { width: 794, height: 1123 } });
  const resultats = [];
  try {
    for (const { p, texte } of fiches) {
      const f = lireFiche(texte, path.basename(p));
      if (f.erreurs.length) { resultats.push({ nom: f.nom, erreurs: f.erreurs }); continue; }
      const html = ficheHtml(f, opts), base = path.join(sortie, path.basename(p, '.md'));
      writeFileSync(base + '.html', html);
      await page.setContent(html, { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);
      const m = await page.evaluate(() => {
        const c = document.getElementById('corps'), pied = document.getElementById('pied'), fiche = document.getElementById('fiche');
        return { depasse: c.scrollHeight > c.clientHeight + 1 || pied.getBoundingClientRect().bottom > fiche.getBoundingClientRect().bottom + 1,
          bandeau: /OVILOG/.test(fiche.firstElementChild.textContent), pastilles: fiche.querySelectorAll('#corps > div:first-child span').length, pied: /Page 1\/1/.test(pied.textContent),
          blocs: document.getElementById('blocs').children.length };
      });
      const pdf = await page.pdf({ width: '210mm', height: '297mm', printBackground: true });
      writeFileSync(base + '.pdf', pdf);
      const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
      resultats.push({ nom: f.nom, numero: f.entetes['Numéro'], html: base + '.html', pdf: base + '.pdf', pages, depasse: m.depasse,
        cadre: m.bandeau && m.pastilles === 3 && m.pied, blocs: m.blocs, erreurs: [] });
    }
  } finally { await navigateur.close(); }
  return resultats;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [sortie, ...fichiers] = process.argv.slice(2);
  if (!sortie) { console.error('Usage : node tools/fiches/generer_fiches.mjs <dossier de sortie> [fiche.md …]'); process.exit(2); }
  const r = await rendreFiches(sortie, fichiers.map(f => path.resolve(f)), { version: process.env.OVILOG_VERSION || '' });
  let ko = false;
  r.forEach(x => {
    if (x.erreurs.length) { ko = true; console.log('✗ ' + x.nom + ' : ' + x.erreurs.join(' ; ')); return; }
    const bon = !x.depasse && x.pages === 1 && x.cadre;
    if (!bon) ko = true;
    console.log((bon ? '✓ ' : '✗ ') + x.nom + ' : ' + x.blocs + ' blocs, ' + x.pages + ' page(s)' + (x.depasse ? ', DÉPASSE la page' : '') + (x.cadre ? '' : ', cadre incomplet') + ' → ' + x.pdf);
  });
  process.exit(ko ? 1 : 0);
}
