/* Fiches pratiques Ovilog : docs/manuel/fiches/*.md → une page A4 (HTML et PDF) au gabarit du modèle validé (Modele_fiche_Ovilog.html).
   Seules les fiches au format « fiche » (ligne « Numéro : » en tête) sont produites ; les autres pas à pas restent des pages du manuel.
   Usage : node tools/fiches/generer_fiches.mjs <dossier de sortie> [fiche.md …]   (variable OVILOG_VERSION facultative : « 1.0.N »)
   Police : la Roboto déjà embarquée dans www/index.html (aucun réseau). Textes échappés ; seul **gras** est mis en forme. */
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'fs';
import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.resolve(ICI, '..', '..');
const DOSSIER_FICHES = path.join(RACINE, 'docs', 'manuel', 'fiches');
export const SECTIONS_FICHE = ['Il vous faut', 'Avant de lancer, on coche', 'La recette, pas à pas', 'Ce qui change', 'Ce qui reste', 'Les pièges', "C'est réussi quand…"];
export const ENTETES_FICHE = ['Où', 'Numéro', 'Rubrique', 'Résumé', 'Durée', 'Fréquence', 'Appareil'];
export const MAX_ETAPES = 6;

const echapper = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const enLigne = t => echapper(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');

// Lecture d'une fiche : { titre, entetes: {Numéro, …}, sections: { 'Il vous faut': [lignes] } } ; erreurs listées (jamais devinées)
export function lireFiche(texte, nom) {
  const lignes = texte.replace(/\r/g, '').split('\n');
  const f = { nom, titre: '', entetes: {}, sections: {}, erreurs: [] };
  let section = null;
  for (const brute of lignes) {
    const l = brute.trimEnd();
    if (/^# /.test(l)) { f.titre = l.slice(2).trim(); continue; }
    if (/^## /.test(l)) { section = l.slice(3).trim(); f.sections[section] = []; continue; }
    if (!l.trim()) continue;
    if (section === null) { const m = l.match(/^([^:]+?) : (.+)$/); if (m) f.entetes[m[1].trim()] = m[2].trim(); continue; }
    const item = l.match(/^\s*(?:-|\d+\.)\s+(.*)$/);
    if (item) f.sections[section].push(item[1]);
    else if (f.sections[section].length) f.sections[section][f.sections[section].length - 1] += ' ' + l.trim();
  }
  if (!f.titre) f.erreurs.push('titre (# …) manquant');
  ENTETES_FICHE.forEach(k => { if (!f.entetes[k]) f.erreurs.push('en-tête « ' + k + ' : » manquant'); });
  SECTIONS_FICHE.forEach(s => { if (!(f.sections[s] || []).length) f.erreurs.push('section « ' + s + ' » manquante ou vide'); });
  Object.keys(f.sections).forEach(s => { if (!SECTIONS_FICHE.includes(s)) f.erreurs.push('section inconnue « ' + s + ' »'); });
  const n = (f.sections['La recette, pas à pas'] || []).length;
  if (n > MAX_ETAPES) f.erreurs.push(n + ' étapes (6 au plus)');
  return f;
}
export const estFicheGabarit = texte => /^Numéro : /m.test(texte);

// Police Roboto de l'appli (400, 500, 700), reprise telle quelle
function policesRoboto() {
  const app = readFileSync(path.join(RACINE, 'www', 'index.html'), 'utf8');
  return [...app.matchAll(/@font-face\s*\{[^}]*font-family:\s*'Roboto'[^}]*\}/g)].map(m => m[0]).join('\n');
}

const C = { fond: '#fbf8f1', texte: '#2b261c', gris: '#5e5b47', bord: '#e6ddc9', vert: '#357f4b', vertFonce: '#2f6e44', vertPastel: '#e3f3e6', vertTexte: '#24613a',
  bleu: '#1f5a8a', bleuPastel: '#e6f0fa', ambre: '#b5701c', ambrePastel: '#fbeed7', ambreTexte: '#8a5413', rouge: '#a33a31', rougePastel: '#fbe3e0' };
const titreH2 = (t, couleur) => `<h2 style="margin:0;font-size:15px;font-weight:900;color:${couleur};text-transform:uppercase;letter-spacing:0.5px">${echapper(t)}</h2>`;
const liste = items => `<ul style="margin:0;padding-left:18px;font-size:13px;line-height:1.45;display:flex;flex-direction:column;gap:3px;color:${C.texte}">${items.map(i => `<li>${enLigne(i)}</li>`).join('')}</ul>`;
const carteBlanche = (t, corps) => `<div style="background:#ffffff;border:1px solid ${C.bord};border-radius:14px;padding:12px 16px;display:flex;flex-direction:column;gap:8px">${titreH2(t, C.vertFonce)}${corps}</div>`;
const carteTon = (t, fond, liseré, couleurTitre, items) => `<div style="background:${fond};border-left:6px solid ${liseré};border-radius:14px;padding:12px 16px;display:flex;flex-direction:column;gap:8px">${titreH2(t, couleurTitre)}${liste(items)}</div>`;
const pastille = (t, fond, couleur) => `<span style="background:${fond};color:${couleur};border-radius:999px;padding:5px 12px;font-size:12px;font-weight:700">${echapper(t)}</span>`;

// Étapes en deux colonnes, lues de haut en bas puis colonne de droite (1 2 3 | 4 5 6), comme le modèle
function etapesHtml(etapes) {
  const rangs = Math.ceil(etapes.length / 2), ordre = [];
  for (let r = 0; r < rangs; r++) { ordre.push(r); if (r + rangs < etapes.length) ordre.push(r + rangs); }
  return ordre.map(i => `<div style="display:flex;gap:10px"><span style="flex-shrink:0;width:26px;height:26px;border-radius:999px;background:${C.vert};color:#ffffff;font-weight:900;font-size:14px;display:flex;align-items:center;justify-content:center">${i + 1}</span><span>${enLigne(etapes[i])}</span></div>`).join('');
}

export function ficheHtml(f, opts = {}) {
  const E = f.entetes, S = f.sections, num = String(E['Numéro']).padStart(2, '0');
  const mois = opts.mois || new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  const version = 'Version ' + (opts.version ? opts.version + ' · ' : '') + mois;
  const coches = S['Avant de lancer, on coche'].map(t => `<div style="display:flex;gap:8px"><span style="flex-shrink:0;width:13px;height:13px;border:1.5px solid ${C.vert};border-radius:3px;margin-top:2px"></span><span>${enLigne(t)}</span></div>`).join('');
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
<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px">
${carteBlanche('Il vous faut', liste(S['Il vous faut']).replace(`;color:${C.texte}"`, '"'))}
${carteBlanche('Avant de lancer, on coche', `<div style="display:flex;flex-direction:column;gap:4px;font-size:13px;line-height:1.4">${coches}</div>`)}</div>
<div style="background:#ffffff;border:1px solid ${C.bord};border-radius:14px;padding:12px 16px;display:flex;flex-direction:column;gap:10px">${titreH2('La recette, pas à pas', C.vertFonce)}
<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:20px;row-gap:10px;font-size:13px;line-height:1.4">${etapesHtml(S['La recette, pas à pas'])}</div></div>
<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px">
${carteTon('Ce qui change', C.vertPastel, C.vert, C.vertTexte, S['Ce qui change'])}${carteTon('Ce qui reste', C.bleuPastel, C.bleu, C.bleu, S['Ce qui reste'])}</div>
<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px">
${carteTon('Les pièges', C.rougePastel, C.rouge, C.rouge, S['Les pièges'])}${carteTon("C'est réussi quand…", C.ambrePastel, C.ambre, C.ambreTexte, S["C'est réussi quand…"])}</div>
</div>
<div style="display:flex;justify-content:space-between;font-size:12px;color:${C.gris};border-top:1px solid ${C.bord};margin:0 40px;padding:10px 0 20px 0">
<span>Ovilog · Fiche ${num} · ${echapper(f.titre)}</span><span>${echapper(version)} · Page 1/1</span></div>
</div></body></html>`;
}

// Rendu : HTML puis PDF A4 d'une page ; rend { fichiers, depasse } (depasse = le contenu ne tient pas sur la page)
export async function rendreFiches(sortie, fichiers, opts = {}) {
  const require = createRequire(import.meta.url);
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
      const mesure = await page.evaluate(() => { const c = document.getElementById('corps'); return { depasse: c.scrollHeight > c.clientHeight + 1, marge: c.clientHeight - c.scrollHeight }; });
      const pdf = await page.pdf({ width: '210mm', height: '297mm', printBackground: true, pageRanges: '' });
      writeFileSync(base + '.pdf', pdf);
      const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
      resultats.push({ nom: f.nom, html: base + '.html', pdf: base + '.pdf', pages, depasse: mesure.depasse, margePx: mesure.marge, erreurs: [] });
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
    if (x.depasse || x.pages !== 1) ko = true;
    console.log((x.depasse || x.pages !== 1 ? '✗ ' : '✓ ') + x.nom + ' : ' + x.pages + ' page(s), marge ' + x.margePx + ' px → ' + x.pdf);
  });
  process.exit(ko ? 1 : 0);
}
