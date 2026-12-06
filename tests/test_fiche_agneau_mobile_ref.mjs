/* Fiche agneau MOBILE identique : le HTML de chaque onglet (Ident., Généalogie, Sanitaire, Mouv., Notes) et le titre de chaque agneau du jeu
   synthétique (lib/jeu_fiche_agneau.mjs : sous la mère, vendu, adopté, élevant mère traite, mort, inventaire) sont comparés octet pour octet à
   tests/ref/fiche_agneau_mobile.json.gz, pris AVANT la refonte PC de la fiche agneau (seule la fiche PC change). Horloge figée.
   Régénérer volontairement : OVILOG_MAJ_REF=1 node test_fiche_agneau_mobile_ref.mjs */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { gzipSync, gunzipSync } from 'zlib';
import path from 'path';
import { fileURLToPath } from 'url';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { jeuFicheAgneau } from './lib/jeu_fiche_agneau.mjs';
const REF = path.join(path.dirname(fileURLToPath(import.meta.url)), 'ref', 'fiche_agneau_mobile.json.gz');
const browser = await chromium.launch(LAUNCH);
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
await page.clock.setFixedTime(new Date('2026-12-10T09:00:00'));
page.on('pageerror', e => { throw new Error('PAGEERROR: ' + e.message); });
page.on('dialog', d => d.dismiss());
await page.goto(URL_APP, { waitUntil: 'load' });
await page.waitForTimeout(300);
const eids = await page.evaluate(jeuFicheAgneau);
const sortie = await page.evaluate(eids => {
  const o = {};
  eids.forEach(e => ['ident', 'genealogie', 'sanit', 'mouv', 'notes'].forEach(t => {
    currentAgneauEid = e; ficheAgneauTabEid = e; ficheAgneauTab = t; agneauDetailOrigin = 'agneaux'; render('agneau-detail');
    o[e.slice(-5) + '/' + t] = document.getElementById('app').innerHTML; o[e.slice(-5) + '/titre'] = pageTitle.textContent;
  }));
  return o;
}, eids);
await browser.close();
if (process.env.OVILOG_MAJ_REF === '1' || !existsSync(REF)) { writeFileSync(REF, gzipSync(JSON.stringify(sortie))); console.log('Référence écrite : ' + REF + ' (' + Object.keys(sortie).length + ' rendus)'); process.exit(0); }
const ref = JSON.parse(gunzipSync(readFileSync(REF)).toString('utf8'));
const diff = Object.keys(ref).filter(k => ref[k] !== sortie[k]).concat(Object.keys(sortie).filter(k => !(k in ref)));
if (diff.length) {
  const k = diff[0], a = ref[k] || '', b = sortie[k] || ''; let i = 0; while (i < a.length && a[i] === b[i]) i++;
  throw new Error('FAIL: fiche agneau mobile changée (' + diff.length + ' rendus, ex. ' + diff.slice(0, 4).join(', ') + ') : réf « ' + a.slice(Math.max(0, i - 80), i + 120) + ' » / maintenant « ' + b.slice(Math.max(0, i - 80), i + 120) + ' »');
}
console.log('test_fiche_agneau_mobile_ref : OK (' + Object.keys(ref).length + ' rendus identiques)');
