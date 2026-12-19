/* Identifiant d'une NOUVELLE fiche (nouvelIdFiche, une seule fonction pour les 10 points de création) : jamais deux fiches avec le même
   identifiant, même créées dans la même milliseconde avec le même tirage au hasard (cas réel possible : import de 400 animaux ; cas vu en
   test de charge : deux agnelles gardées au tri avec le même identifiant, la synchro recopiait l'une sur l'autre). Horloge figée ; à chaque
   création, le 1er tirage de Math.random est forcé à la même valeur, et crypto.randomUUID est soit forcé constant, soit absent (repli
   heure + 10 caractères), soit laissé tel quel (format UUID). Import « Nouveaux animaux » de 400 brebis (creerBrebisImport, chemin réel de
   l'import) puis tri de 60 agnelles gardées (garderAgnelleTri) : 0 identifiant en double, un déjà porté jamais redonné, aucun identifiant
   existant modifié. Échoue avec l'ancien code (heure + 4 caractères). Création À LA MAIN (formulaires « Ajouter une brebis », « Ajouter un
   bélier », « Ajouter une agnelle » achetée), deux fois chacune dans la même milliseconde : identifiants différents (échoue avec l'ancien code,
   qui prenait l'heure seule). Jeu synthétique, aucune donnée réelle. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const browser = await chromium.launch(LAUNCH);
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
await page.clock.setFixedTime(new Date('2026-11-26T09:00:00'));
page.on('pageerror', e => { throw new Error('PAGEERROR: ' + e.message); });
await page.goto(URL_APP, { waitUntil: 'load' });
await page.waitForTimeout(300);

for (const mode of ['uuidConstant', 'sansUuid', 'normal']) {
  const r = await page.evaluate(mode => {
    try { localStorage.clear(); } catch (e) { /* ignoré */ }
    DB = migrateData({}); DB.campagneDebut = 2026; DB.campagneInitialisee = true; DB.campagneDateDemarrage = '2025-10-01';
    DB.exploitation = Object.assign(DB.exploitation || {}, { indicatifMarquage: '000456' });
    // 60 mères avec une agnelle chacune ; une fiche déjà là porte un identifiant « ancien » (heure + 4 caractères) qu'aucune création ne doit reprendre
    DB.brebis = Array.from({ length: 60 }, (_, i) => ({ id: 'ancien' + i, eid: '25000001299' + String(1000 + i), statut: 'active', createdAt: 1, mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2024-01-01' }],
      sanitaire: [], notes: [], echographies: [], controleLaitier: [], modesRepro: [],
      agnelages: [{ id: 'a' + i, date: '2026-01-10', campagne: 2026, codeRepro: 'MN', lambs: [{ id: 'l' + i, eid: '2500000456' + String(60000 + i), sexe: 'Femelle' }] }] }));
    DB.agnelles = []; DB.beliers = []; DB.lots = []; DB.registre = { brebis: { '250000012990999': { id: 'registre1', mouvements: [] } }, beliers: {}, agnelles: {} };
    const avant = JSON.stringify(DB.brebis.map(b => b.id));
    // forçage : même heure (horloge figée), même 1er tirage de Math.random à chaque création, UUID constant ou absent
    const vraiRandom = Math.random, vraiUuid = crypto.randomUUID;
    if (mode === 'uuidConstant') crypto.randomUUID = () => '11111111-1111-4111-8111-111111111111';
    if (mode === 'sansUuid') crypto.randomUUID = undefined;
    const force = f => (...args) => { let premier = true; Math.random = () => { if (premier) { premier = false; return 0.123456; } return vraiRandom(); }; try { return f(...args); } finally { Math.random = vraiRandom; } };
    try {
      const importer = force(creerBrebisImport);
      for (let i = 0; i < 400; i++) importer({ eidVal: '2500000456' + String(70000 + i), origine: 'achetée', pereVal: '', mereVal: '' }, { dateParsee: '2026-01-01' });
      const garder = force(garderAgnelleTri);
      triAgnellesDonnees().aTrier.forEach(x => garder(x, null));
    } finally { Math.random = vraiRandom; crypto.randomUUID = vraiUuid; }
    const fiches = ['brebis', 'beliers', 'agnelles'].flatMap(c => (DB[c] || []).map(f => String(f.id))).concat(Object.values(DB.registre.brebis).map(f => String(f.id)));
    const vus = {}, doublons = [];
    fiches.forEach(id => { if (vus[id]) doublons.push(id); vus[id] = 1; });
    const nouvelles = DB.brebis.slice(60).map(b => b.id).concat(DB.agnelles.map(a => a.id));
    return { doublons: doublons.slice(0, 5), nbDoublons: doublons.length, nbBrebis: DB.brebis.length, nbAgnelles: DB.agnelles.length, eidsAgnelles: new Set(DB.agnelles.map(a => a.eid)).size,
      anciensGardes: JSON.stringify(DB.brebis.slice(0, 60).map(b => b.id)) === avant, reprendAncien: nouvelles.some(id => /^ancien\d+$/.test(id) || id === 'registre1'),
      formatUuid: nouvelles.every(id => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)), echantillon: nouvelles.slice(0, 3) };
  }, mode);
  check(r.nbBrebis === 460 && r.nbAgnelles === 60 && r.eidsAgnelles === 60, mode + ' : 400 brebis importées et 60 agnelles gardées : ' + JSON.stringify(r));
  check(r.nbDoublons === 0, mode + ' : ' + r.nbDoublons + ' identifiant(s) de fiche en double (ex. ' + r.doublons.join(', ') + ')');
  check(r.anciensGardes, mode + ' : identifiants existants inchangés');
  check(!r.reprendAncien, mode + ' : aucun identifiant déjà porté (fiche ou registre) redonné');
  if (mode === 'normal') check(r.formatUuid, 'normal : identifiants au format UUID (crypto.randomUUID) : ' + r.echantillon.join(', '));
  console.log('OK ' + mode + ' : 460 brebis, 60 agnelles, 0 doublon (ex. ' + r.echantillon.join(', ') + ')');
}
// Création à la main : deux brebis, deux béliers, deux agnelles achetées, horloge figée (même milliseconde)
for (const mode of ['uuidConstant', 'sansUuid']) {
  const r = await page.evaluate(mode => {
    try { localStorage.clear(); } catch (e) { /* ignoré */ }
    DB = migrateData({}); DB.campagneDebut = 2026; DB.campagneInitialisee = true; DB.campagneDateDemarrage = '2025-10-01';
    DB.brebis = []; DB.beliers = []; DB.agnelles = []; DB.lots = []; DB.registre = { brebis: {}, beliers: {}, agnelles: {} };
    const vraiRandom = Math.random, vraiUuid = crypto.randomUUID;
    if (mode === 'uuidConstant') crypto.randomUUID = () => '11111111-1111-4111-8111-111111111111';
    if (mode === 'sansUuid') crypto.randomUUID = undefined;
    Math.random = () => 0.123456;
    const erreurs = [];
    try {
      const saisir = (vue, eid, bouton, avant) => {
        render(vue); if (avant) avant();
        const i = document.getElementById('input-eid'); i.value = eid; i.dispatchEvent(new Event('input'));
        document.getElementById(bouton).click();
        const e = document.getElementById('err'); if (e && !e.classList.contains('hidden')) erreurs.push(vue + ' : ' + e.textContent);
      };
      ['71001', '71002'].forEach(n => saisir('add-sheep', '2500000456' + n, 'btn-save-sheep'));
      ['21001', '21002'].forEach(n => saisir('add-belier', '2500000456' + n, 'btn-save-belier'));
      ['61001', '61002'].forEach(n => { editingAgnelleId = null; saisir('add-agnelle', '2500000456' + n, 'btn-save-agnelle', () => document.querySelector('.origine-opt[data-val="achetée"]').click()); });
    } finally { Math.random = vraiRandom; crypto.randomUUID = vraiUuid; }
    const ids = [...DB.brebis, ...DB.beliers, ...DB.agnelles].map(f => String(f.id));
    return { erreurs, n: [DB.brebis.length, DB.beliers.length, DB.agnelles.length], ids, uniques: new Set(ids).size };
  }, mode);
  check(!r.erreurs.length, mode + ' : formulaires refusés : ' + r.erreurs.join(' | '));
  check(JSON.stringify(r.n) === '[2,2,2]', mode + ' : 2 brebis, 2 béliers, 2 agnelles créés : ' + JSON.stringify(r.n));
  check(r.uniques === 6, mode + ' : création à la main dans la même milliseconde, identifiants en double : ' + r.ids.join(', '));
  console.log('OK création à la main (' + mode + ') : brebis, béliers, agnelles, 6 identifiants différents');
}
await browser.close();
console.log('test_ids_fiches_uniques : OK');
