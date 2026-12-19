/* N° de travail d'un millésime en 0 (2020, 2030…) : le 0 du millésime reste. Règle : n° de travail = dernier chiffre du millésime + n° sans ses
   zéros de tête (au moins 2 chiffres) ; n° de travail complet = décennie + dernier chiffre + n° sur 4 chiffres. 200001 ↔ « 001 », 200117 ↔ « 0117 »,
   200010 ↔ « 010 », 300542 ↔ « 0542 », et les autres millésimes inchangés (210001 ↔ « 101 », 250043 ↔ « 543 »). Alerte d'incohérence seulement
   quand les deux ne se correspondent pas (« 01 » pour 200001). Saisie sur la fiche (« N° de travail » : un seul des deux tapé, l'autre déduit). */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const browser = await chromium.launch(LAUNCH);
const page = await browser.newPage();
page.on('pageerror', e => { throw new Error('PAGEERROR: ' + e.message); });
page.on('dialog', d => d.accept());
await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);
const r = await page.evaluate(() => ({
  court: ['200001', '200117', '200010', '300542', '210001', '250043', '201234'].map(sieolLongVersCourt),
  long: [['001', 2020], ['0117', 2020], ['010', 2020], ['0542', 2030], ['101', 2021], ['543', 2025], ['01234', 2020]].map(([c, a]) => sieolCourtVersLong(c, a)),
  incoherent: [['200001', '001'], ['200001', '01'], ['200117', '0117'], ['200117', '117']].map(([l, c]) => incoherenceSieolTravail(l, c))
}));
eq(r.court, ['001', '0117', '010', '0542', '101', '543', '01234'], 'complet → n° de travail (le 0 du millésime reste)');
eq(r.long, ['200001', '200117', '200010', '300542', '210001', '250043', '201234'], 'n° de travail → complet (décennie d\'après l\'année de naissance)');
eq(r.incoherent, [false, true, false, true], 'alerte seulement quand les deux ne se correspondent pas');
// saisie sur la fiche : un seul des deux tapé, l'autre déduit (brebis de 2020, n° officiel en 0)
for (const [long, court, attendu] of [['200117', '', ['200117', '0117']], ['', '001', ['200001', '001']]]) {
  await page.evaluate(() => {
    DB = migrateData({}); saveData = () => true; DB.campagneDebut = 2026; DB.campagneInitialisee = true;
    DB.brebis = [{ id: 'b1', eid: '250000045600117', statut: 'active', createdAt: 1, dateEntree: '2020-11-02', echographies: [], agnelages: [], sanitaire: [], notes: [],
      mouvements: [{ type: 'Entrée', date: '2020-11-02', cause: 'Naissance' }], controleLaitier: [], modesRepro: [] }];
    openCorrigerNumerosTravailSieolSheet(DB.brebis[0], () => {});
  });
  await page.fill('#cnts-long', long); await page.fill('#cnts-court', court); await page.click('#cnts-save');
  eq(await page.evaluate(() => [DB.brebis[0].numeroLongTravailSieol, DB.brebis[0].numeroCourtTravailSieol]), attendu, 'fiche : ' + (long ? 'complet tapé' : 'n° de travail tapé') + ', l\'autre déduit');
}
await browser.close();
console.log('test_numero_travail_millesime0 : OK');
