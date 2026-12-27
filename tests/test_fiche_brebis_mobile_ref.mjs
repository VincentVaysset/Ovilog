/* Fiche brebis MOBILE identique : le HTML de chaque onglet (Ident., Repro & Écho, Sanitaire, Contrôles, Mouv., Carrière fermée puis ouverte,
   Index, Notes) de chaque cas du jeu synthétique (lib/jeu_fiche_brebis.mjs : née IA, MN avec adoption donnée, éponge, avortée, pseudogestation,
   vide définitive, adoption reçue, achetée sans rien, sortie, mère), en suivi CLS, CLO et sans suivi, est comparé octet pour octet à
   tests/ref/fiche_brebis_mobile.json.gz (JSON compressé), pris AVANT la refonte PC de la fiche (seule la fiche PC change). Horloge figée.
   Référence régénérée volontairement lors du chantier « Vendu / Mort » : seule la ligne « Statut actuel » de la brebis sortie change (« vendue » → « Vendu »).
   Référence régénérée volontairement le 17/12/2026 : seul le commentaire d'un soin (onglet Sanitaire) passe en encadré jaune.
   Le 24/12/2026 : naissance en date ou « campagne 2021 », n° d'un parent relié en lien, âge = campagne en cours moins campagne de naissance.
   Régénérer volontairement : OVILOG_MAJ_REF=1 node test_fiche_brebis_mobile_ref.mjs */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { gzipSync, gunzipSync } from 'zlib';
import path from 'path';
import { fileURLToPath } from 'url';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { jeuFicheBrebis } from './lib/jeu_fiche_brebis.mjs';
const REF = path.join(path.dirname(fileURLToPath(import.meta.url)), 'ref', 'fiche_brebis_mobile.json.gz');
const browser = await chromium.launch(LAUNCH);
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
await page.clock.setFixedTime(new Date('2026-12-04T09:00:00'));
page.on('pageerror', e => { throw new Error('PAGEERROR: ' + e.message); });
page.on('dialog', d => d.accept());
await page.goto(URL_APP, { waitUntil: 'load' });
await page.waitForTimeout(300);
const sortie = {};
for (const suivi of ['cls', 'clo', null]) {
  const { ids } = await page.evaluate(jeuFicheBrebis, suivi);
  const r = await page.evaluate(ids => {
    const o = {};
    ids.forEach(id => {
      ['ident', 'repro', 'sanit', 'ctrl', 'mouv', 'carriere', 'index', 'notes'].forEach(t => {
        ficheBrebisTabSheepId = null; render('detail', id); ficheBrebisTab = t; render('detail', id);
        o[id + '/' + t] = document.getElementById('app').innerHTML;
      });
      ficheBrebisTab = 'carriere'; render('detail', id);
      document.querySelectorAll('[data-accordion-key]').forEach(k => { ficheCarriereOuverts[k.dataset.accordionKey] = true; });
      render('detail', id); o[id + '/carriere-ouverte'] = document.getElementById('app').innerHTML;
      o[id + '/titre'] = pageTitle.textContent;
    });
    return o;
  }, ids);
  Object.keys(r).forEach(k => { sortie[(suivi || 'sans') + '/' + k] = r[k]; });
}
await browser.close();
if (process.env.OVILOG_MAJ_REF === '1' || !existsSync(REF)) {
  writeFileSync(REF, gzipSync(JSON.stringify(sortie)));
  console.log('Référence écrite : ' + Object.keys(sortie).length + ' rendus');
} else {
  const ref = JSON.parse(gunzipSync(readFileSync(REF)).toString('utf8'));
  const diff = Object.keys(ref).filter(k => ref[k] !== sortie[k]).concat(Object.keys(sortie).filter(k => !(k in ref)));
  if (diff.length) {
    const k = diff[0], a = ref[k] || '', b = sortie[k] || '';
    let i = 0; while (i < a.length && a[i] === b[i]) i++;
    throw new Error('FAIL: fiche brebis mobile changée (' + diff.length + ' rendus, ex. ' + diff.slice(0, 4).join(', ') + ') : réf « ' + a.slice(Math.max(0, i - 80), i + 120) + ' » / maintenant « ' + b.slice(Math.max(0, i - 80), i + 120) + ' »');
  }
  console.log('OK ' + Object.keys(ref).length + ' rendus de la fiche brebis mobile identiques à la référence');
}
console.log('test_fiche_brebis_mobile_ref : OK');
