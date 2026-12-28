/* Déclaration annuelle et démarrage d'Ovilog (principe du propriétaire, 27/12 : Ovilog commence quand l'éleveur a l'application ; tout ce qui est avant =
   « Données insuffisantes », jamais un 0). PC et mobile, écran, PDF et carte Réglementaire. Jeu fictif (indicatif 000456), Ovilog commencé le 27/08/2026 :
   1. démarrage = jour de création de la première fiche (présente ou archivée), jamais une date d'entrée tapée (bélier entré en 2019) ;
   2. Déclaration 2026 : ni recensement ni ratio, aucune tuile ; 3. Déclaration 2027 : recensement juste, agneaux nés et vendus de 2026 gardés avec
   « depuis le 27/08/2026, année incomplète », ratio insuffisant ; 4. Déclaration 2028 : ratio calculé, comme avant ; 5. inventaire de départ : pareil ;
   les bilans de campagne ne changent pas ; aucune donnée écrite. Échoue avec le code d'avant (0 brebis au 1er janvier 2026). */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { lirePdfMots } from './lib/pdf_texte.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const browser = await chromium.launch(LAUNCH);
const INSUF = 'Données insuffisantes (Ovilog commencé le 27/08/2026).', INC = 'depuis le 27/08/2026, année incomplète';
for (const pc of [true, false]) {
  const T = pc ? 'PC' : 'mobile', ctx = await browser.newContext({ viewport: pc ? { width: 1400, height: 1000 } : { width: 390, height: 844 } });
  if (pc) await ctx.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
  const page = await ctx.newPage(), erreurs = []; await page.clock.setFixedTime(new Date('2026-12-28T09:00:00'));
  page.on('pageerror', e => erreurs.push(e.message)); page.on('dialog', d => d.accept());
  await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);
  await page.evaluate(() => {
    DB = migrateData({}); window.ecrits = 0; saveData = () => { window.ecrits++; return true; };
    DB.campagneDebut = 2026; DB.campagneInitialisee = true; DB.campagneDateDemarrage = '2026-10-01'; DB.lots = [];
    window.OvilogSync = window.OvilogSync || {}; window.OvilogSync.reglagesAdmin = () => ({ connu: true, data: { notificationEde: true, notifierAPartirDu: '2026-10-01' } });
    const cree = j => new Date(j + 'T08:00:00').getTime(), ent = (j, o) => [Object.assign({ id: 'e' + Math.random(), type: 'Entrée', cause: 'Achat', date: j }, o || {})];
    const f = (id, n, jour, o) => Object.assign({ id, eid: '2500000456' + n, statut: 'active', createdAt: cree(jour), dateEntree: null, echographies: [], agnelages: [], sanitaire: [], notes: [], controleLaitier: [], modesRepro: [], videesDefinitives: [], mouvements: [] }, o || {});
    const ag = (n, vendu) => ({ id: 'l' + n, eid: '2500000456' + n, sexe: 'Mâle', sanitaire: [], notes: [], mouvements: vendu ? [{ type: 'Vente', date: vendu, acheteur: 'Acheteur C' }] : [], statutFinal: vendu ? 'vendu' : undefined });
    DB.brebis = [f('b1', '31001', '2026-08-27', { agnelages: [{ id: 'a1', date: '2026-11-05', campagne: 2026, lambs: [ag('71001', '2026-12-10'), ag('71002')] }] }), f('b2', '31002', '2026-09-10'),
      f('b3', '31003', '2026-08-28', { mouvements: ent('2026-08-28', { cause: 'Import Nouveaux animaux (née)', motifEntree: 'inventaire' }), dateEntree: '2026-08-28' })];
    DB.beliers = [f('m1', '91001', '2026-09-07', { statut: 'actif', dateEntree: '2019-10-15', mouvements: ent('2019-10-15') })]; DB.agnelles = [];
    DB.registre = { brebis: {}, beliers: {}, agnelles: {} };
    window.AVANT = JSON.stringify(DB);
  });
  const ouvrir = an => page.evaluate(a => { declarationAnneeSelectionnee = a; render('declaration-annuelle');
    const carte = s => { const c = document.querySelector(s); return { notes: [...c.querySelectorAll('.prm-note')].slice(1).map(n => n.textContent.trim()), tuiles: [...c.querySelectorAll('.decl-tuile')].map(t => [t.querySelector('.decl-tuile-l').textContent, t.querySelector('.decl-tuile-v').textContent, (t.querySelector('.decl-tuile-s') || {}).textContent || '']) }; };
    return { rec: carte('#decl-recensement'), ratio: carte('#decl-ratio') }; }, an);
  const pdf = async an => lirePdfMots(Buffer.from(await page.evaluate(a => Array.from(buildDeclarationAnnuellePdfBytes(a, declarationAnnuelleChiffres(a))), an))).mots.join(' ');

  // 1. démarrage
  eq(await page.evaluate(() => demarrageOvilog()), '2026-08-27', T + ' : première fiche créée, pas le bélier entré en 2019');
  eq(await page.evaluate(() => { const b = DB.brebis; DB.brebis = b.slice(1); DB.registre.brebis['250000045631001'] = { createdAt: b[0].createdAt, mouvements: [] }; const d = demarrageOvilog(); DB.registre.brebis = {}; DB.brebis = b; return d; }), '2026-08-27', T + ' : première fiche archivée au registre');
  eq(await page.evaluate(() => { const g = DB; DB = migrateData({}); const c = declarationAnnuelleChiffres(2026), r = [demarrageOvilog(), texteDonneesInsuffisantes(c), c.recensement.brebis]; DB = g; return r; }), [null, 'Données insuffisantes (aucun animal enregistré).', null], T + ' : compte sans animal');

  // 2. Déclaration 2026 : rien n'est connu
  const d26 = await ouvrir(2026);
  eq(d26, { rec: { notes: [INSUF], tuiles: [] }, ratio: { notes: [INSUF], tuiles: [] } }, T + ' : Déclaration 2026, aucun 0');
  eq(await page.evaluate(() => [...document.querySelectorAll('#declaration-annee option')].map(o => o.value)), ['2026'], T + ' : années proposées depuis le démarrage');
  const p26 = await pdf(2026);
  check(p26.split(INSUF).length === 3 && !/Brebis présentes|Agneaux/.test(p26), T + ' : PDF 2026 : ' + p26);

  // 3. Déclaration 2027
  const d27 = await ouvrir(2027);
  eq(d27.rec, { notes: [], tuiles: [['Brebis présentes', '3', ''], ['Béliers présents', '1', ''], ['Agnelles >6 mois présentes', '0', ''], ['Agneaux nés en 2026', '2', INC]] }, T + ' : recensement 2027');
  eq(d27.ratio, { notes: [INSUF], tuiles: [['Agneaux vendus', '1', INC]] }, T + ' : ratio 2026 insuffisant, vendus gardés');
  const p27 = await pdf(2027);
  check(p27.includes(INSUF) && p27.split('année incomplète').length === 3 && !/\.\.\.|…|Ratio agneaux|Non disponible/.test(p27), T + ' : PDF 2027 : ' + p27);
  if (pc) { await page.evaluate(() => render('reglementaire')); check((await page.evaluate(() => document.getElementById('rg-declaration-annuelle').innerText)).replace(/\s+/g, ' ').includes('2 agneaux nés en 2026 (' + INC + ')'), 'PC : carte Réglementaire'); }

  // 4. Déclaration 2028 : 1er janvier 2027 et toute l'année 2027 connus
  await page.clock.setFixedTime(new Date('2028-01-05T09:00:00'));
  await page.evaluate(() => { DB.brebis[1].agnelages = [{ id: 'a2', date: '2027-01-20', campagne: 2026, lambs: [0, 1].map(i => ({ id: 'x' + i, eid: '250000045671' + (100 + i), sexe: 'Mâle', sanitaire: [], notes: [], statutFinal: 'vendu', mouvements: [{ type: 'Vente', date: '2027-02-20', acheteur: 'Acheteur C' }] })) }]; });
  const d28 = await ouvrir(2028);
  eq([d28.ratio.notes, d28.ratio.tuiles.map(t => t.slice(0, 2))], [[], [['Brebis présentes au 1er janvier', '3'], ['Agneaux vendus', '2'], ['Ratio', '0,67']]], T + ' : ratio 2027 calculé');
  eq(d28.rec.tuiles.map(t => t[2]), ['', '', '', ''], T + ' : plus aucune année incomplète');

  // 5. bilans de campagne inchangés pour l'inventaire de départ, aucune écriture
  eq(await page.evaluate(() => { DB.brebis[1].agnelages = []; const e = baseSortiesBrebisCampagne(); return [e.effectif, ecritsOuDiff()]; function ecritsOuDiff() { return window.ecrits === 0 && JSON.stringify(DB) === window.AVANT; } }), [3, true], T + ' : effectif de départ du bilan, données intactes');
  eq(erreurs, [], T + ' : aucune erreur');
  console.log('OK ' + T + ' : démarrage, 2026 insuffisant, 2027 année incomplète, 2028 calculé, PDF, bilans inchangés');
  await ctx.close();
}
await browser.close();
console.log('\nTOUS LES TESTS « DÉCLARATION ET DÉMARRAGE D\'OVILOG » SONT PASSÉS');
