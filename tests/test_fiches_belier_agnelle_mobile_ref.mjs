/* Fiches bélier et agnelle MOBILES identiques : le HTML de chaque onglet de chaque cas du jeu synthétique (lib/jeu_fiches_belier_agnelle.mjs ;
   bélier : Ident., Sanitaire, Mouv., Notes ; agnelle : Ident., Généalogie, Sanitaire, Mouv., Notes), en suivi CLS et CLO, est comparé octet pour
   octet à tests/ref/fiches_belier_agnelle_mobile.json.gz (JSON compressé), pris AVANT la refonte PC de ces fiches (seule la fiche PC change).
   Horloge figée. Référence régénérée volontairement le 17/12/2026 : seul le commentaire d'un soin (onglet Sanitaire) passe en encadré jaune.
   Le 24/12/2026 : naissance en date ou « campagne 2021 » au lieu de l'année seule, plus de « MN » par défaut sur une agnelle hors lot, âge = campagne en cours moins campagne
   de naissance, origine « Acheté » invariable.
   Régénérer volontairement : OVILOG_MAJ_REF=1 node test_fiches_belier_agnelle_mobile_ref.mjs */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { gzipSync, gunzipSync } from 'zlib';
import path from 'path';
import { fileURLToPath } from 'url';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { jeuFicheBrebis } from './lib/jeu_fiche_brebis.mjs';
import { jeuFichesBelierAgnelle } from './lib/jeu_fiches_belier_agnelle.mjs';
const REF = path.join(path.dirname(fileURLToPath(import.meta.url)), 'ref', 'fiches_belier_agnelle_mobile.json.gz');
const browser = await chromium.launch(LAUNCH);
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
await page.clock.setFixedTime(new Date('2026-12-04T09:00:00'));
page.on('pageerror', e => { throw new Error('PAGEERROR: ' + e.message); });
page.on('dialog', d => d.accept());
await page.goto(URL_APP, { waitUntil: 'load' });
await page.waitForTimeout(300);
const sortie = {};
for (const suivi of ['cls', 'clo']) {
  await page.evaluate(jeuFicheBrebis, suivi);
  const ids = await page.evaluate(jeuFichesBelierAgnelle);
  const r = await page.evaluate(ids => {
    const o = {}, app = () => document.getElementById('app').innerHTML;
    ids.beliers.forEach(id => ['ident', 'sanit', 'mouv', 'notes'].forEach(t => {
      currentBelierId = id; ficheBelierTabId = id; ficheBelierTab = t; render('belier-detail');
      o['belier/' + id + '/' + t] = app(); o['belier/' + id + '/titre'] = pageTitle.textContent;
    }));
    ids.agnelles.forEach(id => ['ident', 'genealogie', 'sanit', 'mouv', 'notes'].forEach(t => {
      currentAgnelleId = id; ficheAgnelleTabId = id; ficheAgnelleTab = t; render('agnelle-detail', id);
      o['agnelle/' + id + '/' + t] = app(); o['agnelle/' + id + '/titre'] = pageTitle.textContent;
    }));
    return o;
  }, ids);
  Object.keys(r).forEach(k => { sortie[suivi + '/' + k] = r[k]; });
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
    throw new Error('FAIL: fiches bélier / agnelle mobiles changées (' + diff.length + ' rendus, ex. ' + diff.slice(0, 4).join(', ') + ') : réf « ' + a.slice(Math.max(0, i - 80), i + 120) + ' » / maintenant « ' + b.slice(Math.max(0, i - 80), i + 120) + ' »');
  }
  console.log('OK ' + Object.keys(ref).length + ' rendus des fiches bélier et agnelle mobiles identiques à la référence');
}
console.log('test_fiches_belier_agnelle_mobile_ref : OK');
