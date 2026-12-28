/* Import « Nouveaux animaux », motif d'entrée, parents, numéros en double et libellés (chantier du 24/12), PC et mobile.
   1. Motif d'une entrée (motifEntree, une seule règle) : vrai fichier Excel importé, origine achetée / née / vide, réponse Achat / Inventaire de départ, indicatif
      réglé ou vide, interrupteur « Notification EDE » activé ou non, brebis, béliers, agnelles ; avertissements avant l'import ; seules les entrées achetées
      d'un import « Achat » (chantier activé) sont à notifier. 2. Parents reliés sur 11 chiffres seulement (jamais 5), mère parmi les femelles, père parmi les
      béliers, présents, sortis ou archivés ; parent extérieur en 11 chiffres sans lien ; n° court du fichier confirmé dans l'aperçu. 3. Copie fictive d'un lot de
      23 agnelles achetées. 4. Agnelle achetée devenue brebis comme les autres (mise bas, bilan, traite, lots) ; deux brebis de même n° d'ordre : choix en
      11 chiffres. 5. Carte « Classer les entrées » : rien de coché, confirmation, cause jamais réécrite, aucune entrée à notifier, Annuler = données exactes.
      6. Libellés des sorties, statuts, filtre « Toutes les ventes ». Échoue avec l'ancien code. Indicatifs fictifs 000456 (élevage) et 000789 (vendeur). */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { TITRES_NOUVEAUX_ANIMAUX } from './lib/titres_modeles.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const canon = x => Array.isArray(x) ? x.map(canon) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, canon(x[k])])) : x;
const eq = (a, b, msg) => check(JSON.stringify(canon(a)) === JSON.stringify(canon(b)), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const browser = await chromium.launch(LAUNCH);

const prep = ({ ind, ede, premiere }) => {
  DB = migrateData({}); saveData = () => true; saveData.ecritStockage = false;
  DB.campagneDebut = 2026; DB.campagneDateDemarrage = premiere ? null : '2026-10-01'; DB.campagneInitialisee = !premiere;
  DB.exploitation = Object.assign(DB.exploitation || {}, { indicatifMarquage: ind, prefixeEid: '' });
  DB.registre = { brebis: {}, beliers: {}, agnelles: {} }; DB.lots = []; DB.mouvementsCollectifs = []; DB.brebis = []; DB.beliers = []; DB.agnelles = [];
  window.OvilogSync = window.OvilogSync || {};
  window.OvilogSync.reglagesAdmin = () => ({ connu: true, data: { notificationEde: ede, notifierAPartirDu: '2026-10-01' } });
  window.f = (id, nat, o) => Object.assign({ id, eid: '2500' + nat, statut: 'active', createdAt: 1, echographies: [], agnelages: [], sanitaire: [], notes: [], controleLaitier: [], modesRepro: [], mouvements: [{ id: 'e' + id, type: 'Entrée', cause: 'Renouvellement (agnelle devenue brebis)', date: '2024-10-01' }] }, o || {});
};
const classeur = lignes => page.evaluate(async ({ L, T }) => {
  const rows = n => [['Ovilog — ' + n], [''], [''], T[n]];
  return Array.from(await buildXlsxWorkbook([['Brebis', L.brebis], ['Béliers', L.beliers], ['Agnelles', L.agnelles]].map(([n, l]) => ({ name: n, rows: rows(n).concat(l || []) }))));
}, { L: lignes, T: TITRES_NOUVEAUX_ANIMAUX });
const charger = async lignes => {
  const x = await classeur(lignes);
  await page.evaluate(() => render('import-nouveaux-animaux'));
  await page.setInputFiles('#import-nouveaux-animaux-file', { name: 'na.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from(x) });
  await page.waitForFunction(() => (document.getElementById('import-nouveaux-animaux-preview') || {}).textContent, null, { timeout: 8000 });
};
const visible = sel => page.evaluate(s => { const e = document.querySelector(s); return !!e && !e.classList.contains('hidden') && e.getClientRects().length > 0; }, sel);
const texte = sel => page.evaluate(s => (document.querySelector(s) || { textContent: '' }).textContent.replace(/\s+/g, ' ').trim(), sel);
let page;

for (const pc of [true, false]) {
  const T = pc ? 'PC' : 'mobile';
  const ctx = await browser.newContext({ viewport: pc ? { width: 1400, height: 1000 } : { width: 390, height: 844 } });
  if (pc) await ctx.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
  page = await ctx.newPage();
  await page.clock.setFixedTime(new Date('2026-12-24T09:00:00'));
  const erreurs = []; page.on('pageerror', e => erreurs.push(e.message)); page.on('dialog', d => d.accept());
  await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);

  // ---------- 1. motif d'entrée
  // clé : origine écrite + élevage de naissance ; n° différents par catégorie
  const CAS = [['achetée', '000789'], ['achetée', '000456'], ['née', '000456'], ['née', '000789'], ['', '000456'], ['', '000789']];
  for (const ede of [false, true]) for (const ind of ['000456', '']) for (const [premiere, reponse] of [[true, 'inventaire'], [true, 'achat'], [false, 'achat'], [false, 'naissance'], [false, 'autre']]) {
    const N = T + (premiere ? ' · 1re campagne' : ' · campagnes suivantes') + ' · EDE ' + (ede ? 'activé' : 'désactivé') + ' · indicatif ' + (ind || 'vide') + ' · réponse ' + reponse;
    await page.evaluate(prep, { ind, ede, premiere });
    const L = (c, i0) => CAS.map(([o, i], k) => c === 'agnelles' ? [o, i + '7' + i0 + '00' + k, '15-12-2026'] : [o, i + '5' + i0 + '00' + k, '15-12-2026', 'actif']);
    await charger({ brebis: L('brebis', 1), beliers: L('beliers', 2), agnelles: L('agnelles', 3) });
    check(await visible('#import-na-nature'), N + ' : des origines vides : la question est posée, interrupteur activé ou non');
    eq(await visible('#import-na-vides'), !premiere, N + ' : campagnes suivantes : les lignes sans origine sont annoncées');
    eq(await page.evaluate(() => [...document.querySelectorAll('.na-nature')].map(b => b.textContent)), premiere ? ['Inventaire de départ', 'Achat'] : ['Achat', 'Né ici, oublié', 'Autre entrée'], N + ' : réponses proposées');
    eq(await page.evaluate(() => document.querySelectorAll('.na-nature.selected').length), 0, N + ' : aucune réponse d\'office');
    await page.click('#btn-confirm-import-nouveaux-animaux');
    eq(await page.evaluate(() => DB.brebis.length + DB.beliers.length + DB.agnelles.length), 0, N + ' : sans réponse, rien d\'importé');
    await page.click('.na-nature[data-val="' + reponse + '"]');
    eq(await visible('#import-na-contradiction'), premiere, N + ' : contradiction entre le fichier et la réponse signalée avant l\'import');
    if (premiere) check((await texte('#import-na-contradiction')).includes(reponse === 'achat' ? '« née »' : '« achetée »'), N + ' : elle nomme les lignes : ' + await texte('#import-na-contradiction'));
    eq([await page.evaluate(() => !!document.getElementById('import-avertissement-indicatif')), await page.evaluate(() => !!document.getElementById('import-avertissement-achetee-ici'))], ind ? [true, true] : [false, false], N + ' : « née » d\'un autre indicatif et « achetée » avec le nôtre signalées');
    await page.click('#btn-confirm-import-nouveaux-animaux'); await page.waitForTimeout(100);
    // née (fichier) : « Naissance » seulement si la date tombe dans la campagne de naissance : boucles 7 des agnelles, jamais les 5 des brebis et béliers
    const attendu = k => { const nee = k === 'agnelles' ? 'Naissance' : 'Autre entrée', vide = { achat: 'Achat', naissance: 'Naissance', autre: 'Autre entrée' }[reponse];
      return reponse === 'inventaire' ? CAS.map(() => 'Inventaire de départ') : ['Achat', 'Achat', nee, ind ? 'Autre entrée' : nee, vide, vide]; };
    const r = await page.evaluate(() => { const o = {}; for (const k of ['brebis', 'beliers', 'agnelles']) o[k] = DB[k].map(a => [libelleTypeMouvement(a.mouvements[0], a), registreMouvementsRows().find(x => x.eid === a.eid).type, causeEntreeEde(a.mouvements[0]) ? 'à notifier' : '-', a.mouvements[0].date]); return o; });
    const v = ede && reponse !== 'inventaire' ? 'à notifier' : '-', w = reponse === 'achat' ? v : '-', notif = [v, v, '-', '-', w, w];
    for (const k of ['brebis', 'beliers', 'agnelles']) eq(r[k], attendu(k).map((m, i) => [m, m, notif[i], '2026-12-15']), N + ' · ' + k);
    if (!ede) eq(await page.evaluate(() => JSON.stringify(DB).includes('importNature')), false, N + ' : interrupteur désactivé, aucune donnée du chantier');
  }
  // pas d'origine vide et interrupteur désactivé : aucune question (comme avant) ; texte inconnu : ligne invalide
  await page.evaluate(prep, { ind: '000456', ede: false });
  await charger({ brebis: [['achetée', '00078951001', '15-12-2026', 'actif'], ['cadeau', '00078951002', '15-12-2026', 'actif']] });
  check(!await visible('#import-na-nature'), T + ' : sans origine vide ni chantier : aucune question');
  check(/Invalides, non créées \(1\)/.test(await texte('#import-nouveaux-animaux-preview')), T + ' : origine « cadeau » : ligne invalide');
  await page.click('#btn-confirm-import-nouveaux-animaux'); await page.waitForTimeout(80);
  eq(await page.evaluate(() => DB.brebis.length), 1, T + ' : importé sans question');
  // autres entrées : à la main, tri, changement de campagne, anciens imports, une seule naissance par animal
  eq(await page.evaluate(() => {
    const m = (cause, o) => Object.assign({ type: 'Entrée', cause, date: '2026-12-01' }, o || {}), t = (nat, x, autres, o) => motifEntree(x, Object.assign({ eid: '2500' + nat, mouvements: [x].concat(autres || []) }, o || {}));
    const nais = { type: 'Naissance', date: '2025-11-10' };
    return [t('00078951001', m('Achat')), t('00078951001', m('Achat (import fichier vendeur)')), t('00045671001', m('Tri (renouvellement)'), [nais]), t('00078951001', m('Renouvellement (agnelle devenue brebis)')),
      t('00045671001', m('Import (fichier généalogie UNOTEC)')), t('00045671001', m('Import (fichier généalogie UNOTEC)'), [nais]), t('00045671001', m('Import (fichier généalogie UNOTEC)'), [nais], { origine: 'née' }), t('00078971001', m('Import (fichier généalogie UNOTEC)')),
      t('00045651001', m('Création (ajout manuel)')), t('00078951001', m('Création (ajout manuel)')), t('00078951001', m('Création (ajout manuel)'), [], { origine: 'née' }), t('51001', m('')), t('00078951001', m('Création (ajout manuel)', { motifEntree: 'achat' }))];
  }), ['Achat', 'Achat', 'Gardée (renouvellement)', "Passage d'agnelle à brebis", 'Autre entrée', 'Gardée (renouvellement)', 'Gardée (renouvellement)', 'Autre entrée', 'Autre entrée', 'Autre entrée', 'Autre entrée', 'Autre entrée', 'Achat'], T + ' : motifs des autres entrées');

  // ---------- 2 et 3. parents : 23 agnelles achetées (copie fictive), mères et pères du vendeur, avec NOS bêtes de même n° d'ordre dans l'inventaire
  await page.evaluate(prep, { ind: '000456', ede: true });
  await page.evaluate(() => {
    DB.brebis = [f('b1', '00045661005', { numeroCourtTravailSieol: '6105' }), f('b2', '00045661007')];
    DB.beliers = [f('r1', '00045641041', { statut: 'actif' })];
    DB.brebis[0].agnelages = [{ id: 'ag', date: '2026-11-08', campagne: 2026, codeRepro: 'MN', lambs: [{ id: 'l1', sexe: 'Femelle', eid: '250000045671191', mouvements: [{ type: 'Entrée', cause: 'Naissance', date: '2026-11-08' }] }] }];
  });
  const lot = Array.from({ length: 23 }, (_, i) => ['achetée', '000789' + (71191 + i), '15-12-2026', i === 22 ? '' : '00012341041', '0007896' + String(1005 + i)]);
  await charger({ agnelles: lot });
  await page.click('#btn-confirm-import-nouveaux-animaux'); await page.waitForTimeout(100);
  const q = await page.evaluate(() => DB.agnelles.map(a => { const h = document.createElement('div'); h.innerHTML = genealogieNaissanceHtml(a, null, null, null); return [registreMouvementsRows().find(r => r.eid === a.eid).type, [...h.querySelectorAll('.gen-parent')].map(x => x.textContent.replace(/\s+/g, ' ').trim()), h.querySelectorAll('button').length, 'mereLien' in a || 'pereLien' in a]; }));
  eq(q.length, 23, T + ' : 23 agnelles créées');
  q.forEach((x, i) => eq(x, ['Achat', ['Mère : FR 000789 6' + (1005 + i)].concat(i === 22 ? [] : ['Père : FR 000123 41041']), 0, false], T + ' : agnelle achetée n° ' + (i + 1) + ' : Achat, mère puis père en 11 chiffres, aucun lien'));
  // fiche ouverte pour de vrai, et PDF
  const ficheAgnelle = async id => { await page.evaluate(i => { currentAgnelleId = i; ficheAgnelleTabId = i; ficheAgnelleTab = 'genealogie'; render('agnelle-detail'); }, id); await page.waitForTimeout(80); return page.evaluate(() => ({ t: [...document.querySelectorAll('#app .gen-parent')].map(x => x.textContent.replace(/\s+/g, ' ').trim()), liens: [...document.querySelectorAll('#app .btn-voir-parent-lie')].map(b => b.dataset.categorie + ':' + b.dataset.id) })); };
  const id0 = await page.evaluate(() => DB.agnelles[0].id);
  eq(await ficheAgnelle(id0), { t: ['Mère : FR 000789 61005', 'Père : FR 000123 41041'], liens: [] }, T + ' : fiche : mère 000789 61005 jamais reliée à notre 000456 61005, père de même');
  eq(await page.evaluate(() => parentsTexte(DB.agnelles[0], null, null)), [['Mère', 'FR 000789 61005'], ['Père', 'FR 000123 41041']], T + ' : PDF : mêmes lignes');
  // mère et père chez nous (11 chiffres identiques, écrits de toutes les façons) ; sexe respecté ; sorti ; archivé ; extérieur ; vide ; ancien n° court
  await page.evaluate(() => {
    DB.beliers.push(f('r2', '00078942001', { statut: 'vendu' })); DB.registre.beliers['250000078942002'] = { mouvements: [], numeroTravailSieol: '14' }; DB.registre.brebis['250000045659001'] = { mouvements: [] };
    window.g = (mere, pere) => { DB.agnelles = [f('ax', '00045671500', { origine: 'achetée', mere, pere })]; const h = document.createElement('div'); h.innerHTML = genealogieNaissanceHtml(DB.agnelles[0], null, null, null); return [[...h.querySelectorAll('.gen-parent > span')].map(x => x.textContent.replace(/\s+/g, ' ').trim()), [...h.querySelectorAll('button')].map(b => b.dataset.categorie + ':' + b.dataset.id)]; };
  });
  for (const [mere, pere, att, quoi] of [
    ['00045661005', '00045641041', [['Mère : FR 000456 61005 · n° de travail 6105', 'Père : FR 000456 41041'], ['brebis:b1', 'belier:r1']], 'mère et père présents'],
    ['FR 000456 61005', '250000045641041', [['Mère : FR 000456 61005 · n° de travail 6105', 'Père : FR 000456 41041'], ['brebis:b1', 'belier:r1']], 'mêmes n° écrits autrement'],
    ['00045641041', '00045661005', [['Mère : FR 000456 41041', 'Père : FR 000456 61005'], []], 'mère jamais reliée à un bélier, père jamais à une brebis'],
    ['00045659001', '00078942001', [['Mère : FR 000456 59001', 'Père : FR 000789 42001'], ['belier:r2']], 'père sorti : lien ; mère archivée : 11 chiffres sans lien'],
    ['', '00078942002', [['Père : FR 000789 42002 · n° de travail 14'], []], 'père archivé au registre : reconnu, sans fiche à ouvrir ; mère vide'],
    ['00099911111', '', [['Mère : FR 000999 11111'], []], 'mère extérieure, père vide'],
    ['61005', '41041', [['Mère : 61005', 'Père : 41041'], []], 'animal déjà importé avec un n° à 5 chiffres : tel quel, sans lien'],
    ['6105', 'Bélier de Paul', [['Mère : 6105', 'Père : Bélier de Paul'], []], 'n° de travail, nom : tels quels']]) eq(await page.evaluate(([m, p]) => g(m, p), [mere, pere]), att, T + ' : parents : ' + quoi);
  // mère du vendeur achetée plus tard : le lien se fait tout seul
  eq(await page.evaluate(() => { const avant = g('00078961005', '')[1]; DB.brebis.push(f('b9', '00078961005')); return new Promise(r => setTimeout(() => r([avant, g('00078961005', '')[1]]), 0)); }), [[], ['brebis:b9']], T + ' : mère 000789 entrée chez nous ensuite : lien correct');
  await page.evaluate(() => { currentAgnelleId = 'ax'; ficheAgnelleTabId = 'ax'; ficheAgnelleTab = 'genealogie'; render('agnelle-detail'); });
  await page.click('.btn-voir-parent-lie'); await page.waitForTimeout(80);
  eq(await page.evaluate(() => [currentView, currentSheepId]), ['detail', 'b9'], T + ' : « Voir la fiche » ouvre la bonne mère');

  // n° court dans le fichier : rien d'office, choix en 11 chiffres dans l'aperçu
  await page.evaluate(prep, { ind: '000456', ede: false });
  await page.evaluate(() => { DB.brebis = [f('b1', '00045661005', { numeroCourtTravailSieol: '6105' }), f('b9', '00078961005')]; DB.beliers = [f('r1', '00045641041', { statut: 'actif', numeroTravailSieol: '14' })]; });
  await charger({ agnelles: [['achetée', '00078971301', '15-12-2026', '14', '61005'], ['achetée', '00078971302', '15-12-2026', '14', '61005'], ['achetée', '00078971303', '15-12-2026', '88', '6105']] });
  eq(await page.evaluate(() => [...document.querySelectorAll('.na-parent')].map(x => [...x.querySelectorAll('.na-parent-choisir')].map(b => b.textContent))), [['FR 000456 61005 · n° de travail 6105', 'FR 000789 61005'], ['FR 000456 41041 · n° de travail 14'], ['FR 000456 61005 · n° de travail 6105', 'FR 000789 61005'], ['FR 000456 41041 · n° de travail 14'], ['FR 000456 61005 · n° de travail 6105']], T + ' : parents à confirmer : tous les candidats en 11 chiffres');
  await page.locator('.na-parent').nth(0).locator('.na-parent-choisir').nth(1).click();
  await page.locator('.na-parent').nth(1).locator('.na-parent-choisir').click();
  await page.locator('.na-parent').nth(1).locator('.na-parent-changer').click();
  await page.click('#btn-confirm-import-nouveaux-animaux'); await page.waitForTimeout(80);
  eq(await page.evaluate(() => DB.agnelles.map(a => [a.mere, a.pere])), [['00078961005', '14'], ['61005', '14'], ['6105', '88']], T + ' : confirmé = 11 chiffres gardés ; non confirmé ou « Changer » = n° du fichier');

  // ---------- 4. agnelle achetée → brebis comme les autres ; deux 71191 chez nous
  await page.evaluate(prep, { ind: '000456', ede: true });
  const vie = await page.evaluate(async () => {
    DB.exploitation.campagneMoisDebut = 10; DB.exploitation.campagneJourDebut = 1;
    DB.agnelles = [f('g1', '00078971191', { origine: 'achetée', dateEntree: '2026-12-15', mere: '00078961005', pere: '00012341041', mouvements: [{ id: 'm1', type: 'Entrée', cause: 'Import Nouveaux animaux (achetée)', importNature: 'achat', date: '2026-12-15' }] }), f('g2', '00045671191', { origine: 'née', dateEntree: '2027-02-01', mouvements: [{ id: 'm2', type: 'Naissance', date: '2026-11-08' }, { id: 'm3', type: 'Entrée', cause: 'Tri (renouvellement)', date: '2027-02-01' }] })];
    const res = await executerChangementCampagne({ debut: '2027-10-01', fin: '2028-09-30' });
    const reg = registreMouvementsRows().filter(r => /71191$/.test(r.eid)).map(r => [r.categorie, r.eid.slice(4), r.type, r.detail]).sort();
    const b = DB.brebis.find(s => s.eid === '250000078971191');
    return { ok: res && res.ok, reg, mere: b && b.mere, pere: b && b.pere, n: DB.brebis.length };
  });
  eq(vie, { ok: true, mere: '00078961005', pere: '00012341041', n: 2, reg: [['Agnelle', '00045671191', 'Gardée (renouvellement)', 'née le 08/11/2026'], ['Agnelle', '00045671191', 'Naissance', ''], ['Agnelle', '00078971191', 'Achat', 'Import Nouveaux animaux (achetée)'], ['Brebis', '00045671191', "Passage d'agnelle à brebis", 'née le 08/11/2026'], ['Brebis', '00078971191', "Passage d'agnelle à brebis", '']] }, T + ' : changement de campagne : Achat reste au registre, passage sur la brebis, parents gardés');
  await page.clock.setFixedTime(new Date('2027-12-20T09:00:00'));
  const suite = await page.evaluate(() => {
    const [a, n] = ['250000078971191', '250000045671191'].map(e => DB.brebis.find(s => s.eid === e));
    a.agnelages.push({ id: 'x1', date: '2027-11-20', campagne: 2027, codeRepro: 'MN', lambs: [{ id: 'la', sexe: 'Femelle', eid: '250000045681001', mouvements: [] }] });
    n.agnelages.push({ id: 'x2', date: '2027-11-21', campagne: 2027, codeRepro: 'MN', lambs: [{ id: 'lb', sexe: 'Mâle', eid: '250000045681002', mouvements: [] }] });
    const T = bilanReproductionCampagne(2027).groupes.total;
    const mereDe = e => findLambContextByEid(e).mother.eid.slice(4);
    return { misesBas: T.misesBas, presentes: DB.brebis.filter(estBrebisPresente).length, traite: [a, n].map(s => situationTraiteCampagne(s).code), meres: [mereDe('250000045681001'), mereDe('250000045681002')],
      proposees: [animauxMouvementPc('brebis').length, animauxEligiblesCarnet().filter(x => DB.brebis.some(s => s.eid === x.eid)).length, poolCellules().length, poolInseminations().length],
      tape: (r => [r.statut, r.candidats.map(c => c.eid.slice(4)).sort()])(resoudreNumeroTape(DB.brebis, '71191')),
      importCourt: (r => [r.type, r.candidats.length])(retrouverAnimalImport('71191', DB.brebis)), importNational: ['00078971191', 'FR 000456 71191'].map(v => retrouverAnimalImport(v, DB.brebis).animal.eid.slice(4)) };
  });
  eq(suite, { misesBas: 2, presentes: 2, traite: ['allaitante', 'allaitante'], meres: ['00078971191', '00045671191'], proposees: [2, 2, 2, 2], tape: ['ambigu', ['00045671191', '00078971191']], importCourt: ['choix', 2], importNational: ['00078971191', '00045671191'] }, T + ' : achetée comptée comme les autres, chaque agneau à la bonne mère, 71191 = choix, 11 chiffres décident');
  // écrans de choix : les deux brebis avec leurs 11 chiffres
  await page.evaluate(() => render('list')); await page.fill('#scan-open', '71191'); await page.waitForTimeout(60);
  eq((await page.evaluate(() => [...document.querySelectorAll('.num-precis')].map(x => x.textContent.trim()))).sort(), ['FR 000456 71191', 'FR 000789 71191'], T + ' : liste Brebis : 11 chiffres pour les deux');
  await page.evaluate(() => { resetMisebasRapideSession(); render('misebas-rapide'); });
  const champ = await page.evaluate(() => (document.querySelector('#scan-misebas, #mb-scan, #app input[type="text"]') || {}).id);
  await page.fill('#' + champ, '71191'); await page.press('#' + champ, 'Enter'); await page.waitForTimeout(80);
  const chips = await page.evaluate(() => [...document.querySelectorAll('.eid-candidate-chip')].map(x => (x.textContent.match(/\d{11}/) || [''])[0]).sort());
  eq(chips, ['00045671191', '00078971191'], T + ' : mises bas : choix en 11 chiffres');
  // n° de travail de l'une = n° d'ordre d'une autre : à choisir dans les imports aussi
  eq(await page.evaluate(() => { const r = retrouverAnimalImport('71191', [f('u', '00045651001', { numeroCourtTravailSieol: '71191' }), f('v', '00045671191')]); return [r.type, (r.candidats || []).map(c => c.id)]; }), ['choix', ['u', 'v']], T + ' : import : n° de travail de l\'une et n° d\'ordre de l\'autre : à choisir');
  eq(await page.evaluate(() => { const r = verifierMereAgneau(resoudreAnimalMereAgneau('71191', []), groupeMereAgneau([], []), []); return [r.titre, r.candidats.length]; }), ['Plusieurs animaux', 2], T + ' : Vérifier mères et agneaux : liste de choix');

  // ---------- 5. carte « Classer les entrées »
  await page.clock.setFixedTime(new Date('2026-12-24T09:00:00'));
  await page.evaluate(prep, { ind: '000456', ede: true });
  await page.evaluate(() => {
    const e = (id, cause, date) => [{ id, type: 'Entrée', cause, date }];
    DB.beliers = [f('r1', '00078942001', { statut: 'actif', mouvements: e('m1', 'Création (ajout manuel)', '2026-11-01') }), f('r2', '00078942002', { statut: 'actif', mouvements: e('m2', 'Création (ajout manuel)', '2026-11-01') }), f('r3', '00045642003', { statut: 'actif', mouvements: e('m3', 'Création (ajout manuel)', '2026-11-01') })];
    DB.agnelles = [f('a1', '00078971001', { origine: 'née', mouvements: e('m4', 'Import Nouveaux animaux (née)', '2026-12-10') })];
    DB.registre.brebis['250000078959001'] = { mouvements: e('m5', 'Création (ajout manuel)', '2026-11-02') };
    window.__avant = JSON.stringify(DB); registreView = 'mouvements'; render('registre');
  });
  check(/5 « Autre entrée » à classer/.test(await texte('#carte-classer-entrees')), T + ' : carte : 5 entrées, ajout manuel compris : ' + await texte('#carte-classer-entrees'));
  await page.click('#btn-classer-entrees');
  eq(await page.evaluate(() => [...document.querySelectorAll('.ca-groupe label b')].map(x => x.textContent)), ['Import « Nouveaux animaux », « née » dans le fichier', 'Création (ajout manuel)', 'Création (ajout manuel)'], T + ' : groupées par import et par date');
  eq(await page.evaluate(() => [document.querySelectorAll('#classer-entrees input:checked').length, document.getElementById('ca-valider').disabled]), [0, true], T + ' : rien de coché d\'office');
  await page.locator('.ca-groupe-chk').nth(2).check(); await page.locator('.ca-groupe-chk').nth(1).check();
  await page.click('.ca-motif[data-val="achat"]'); await page.click('#ca-valider');
  eq(await page.evaluate(() => JSON.stringify(DB) === window.__avant), true, T + ' : rien d\'écrit avant la confirmation');
  await page.waitForTimeout(320); await page.click('#ca-oui'); await page.waitForTimeout(100);
  eq(await page.evaluate(() => ({ types: registreMouvementsRows().map(r => r.eid.slice(-5) + ' ' + r.type).sort(), causes: DB.beliers.map(b => b.mouvements[0].cause), notif: DB.beliers.concat(DB.agnelles).some(b => causeEntreeEde(b.mouvements[0])) || causeEntreeEde(DB.registre.brebis['250000078959001'].mouvements[0]) || false, classer: importsAClasserEde().length, sansMarque: JSON.stringify(DB).replace(/,"motifEntree":"achat"/g, '') === window.__avant })),
    { types: ['42001 Achat', '42002 Achat', '42003 Achat', '59001 Achat', '71001 Autre entrée'], causes: ['Création (ajout manuel)', 'Création (ajout manuel)', 'Création (ajout manuel)'], notif: false, classer: 0, sansMarque: true }, T + ' : classées : Achat affiché, cause intacte, aucune entrée à notifier, rien d\'autre écrit');
  check(/1 « Autre entrée »/.test(await texte('#carte-classer-entrees')), T + ' : reste 1 entrée');
  await page.click('#sup-snack-annuler'); await page.waitForTimeout(80);
  eq(await page.evaluate(() => JSON.stringify(DB) === window.__avant), true, T + ' : Annuler = données exactes d\'avant');

  // ---------- 6. libellés des sorties, statuts, filtre
  const lib = await page.evaluate(() => {
    const s = (id, nat, type, statut, cause) => f(id, nat, { statut, mouvements: [{ id: 'z' + id, type, cause: cause || null, date: '2026-11-1' + id }] });
    DB.registre = { brebis: {}, beliers: {}, agnelles: {} }; DB.beliers = []; DB.agnelles = [];
    DB.brebis = [s('1', '00045651001', 'Vente', 'vendue'), s('2', '00045651002', 'Vente reproduction', 'vendue reproduction'), s('3', '00045651003', 'Mort', 'morte'), s('4', '00045651004', 'Perte', 'perdue'), s('5', '00045651005', 'Mise à jour inventaire', 'sortie inventaire', 'Mise à jour inventaire'), s('6', '00045651006', 'Autoconsommation', 'autoconsommée')];
    const ind = registreIndicateursPc().mouvements, opt = optionsTypeMouvement(registreMouvementsRows().map(r => r.type));
    return { types: registreMouvementsRows().map(r => r.type + (r.detail ? ' / ' + r.detail : '')).reverse(), statuts: DB.brebis.map(libelleStatutBrebis), ind: [ind.ventes, ind.morts, ind.autres, ind.entrees], opt: opt.slice(0, 1).concat(opt.includes('Vente reproduction')),
      ventes: registreMouvementsFilteredRows('', { type: 'Toutes les ventes' }).length, repro: registreMouvementsFilteredRows('', { type: 'Vente reproduction' }).length, passes: filtrerMouvementsPassesMv(mouvementsPassesPc(), Object.assign({}, mvPassesEtat, { type: 'Toutes les ventes' })).length };
  });
  eq(lib, { types: ['Vente', 'Vente reproduction', 'Mort', 'Perte', 'Mise à jour inventaire', 'Autoconsommation'], statuts: ['Vendu', 'Vendu (reproduction)', 'Mort', 'Perdu', 'Mise à jour inventaire', 'Autoconsommé'], ind: [2, 3, 1, 0], opt: ['Toutes les ventes', true], ventes: 2, repro: 1, passes: 2 }, T + ' : libellés des sorties, compteurs, filtre « Toutes les ventes »');
  await page.evaluate(() => { registreView = 'mouvements'; registreColFiltres.mouvements.type = ''; render('registre'); });
  await page.selectOption('.registre-col-filter[data-col="type"]', 'Toutes les ventes'); await page.waitForTimeout(50);
  check(/2 mouvements/.test(await page.evaluate(() => app.textContent)), T + ' : filtre « Toutes les ventes » à l\'écran');
  await page.evaluate(() => { registreColFiltres.mouvements.type = ''; });
  // ---------- 7. Tri des agnelles › Gardées sur un PC de 1200 px : né ici et achetée, père et mère en 11 chiffres, rien ne déborde ni ne se coupe
  if (pc) {
    await page.setViewportSize({ width: 1200, height: 900 });
    const larg = await page.evaluate(() => {
      const E15 = n => '2500' + n;
      DB.brebis = [f('m', '00045681001', { agnelages: [{ id: 'x', campagne: 2026, date: '2026-11-12', codeRepro: 'IA', lambs: [{ id: 'l', eid: E15('00045671001'), sexe: 'Femelle', triStatut: 'gardée', pere: '00078971005', sanitaire: [], mouvements: [] }] }] })];
      DB.agnelles = [f('g', '00045671001', { origine: 'née', motherEid: E15('00045681001'), pere: '00078971005', dateEntree: '2026-11-20' }), f('h', '00078971191', { origine: 'achetée', pere: '00078971005', mere: '00078961005', dateEntree: '2026-11-20' })];
      triPcEtat = null; render('agnelles'); triPcEtat.onglet = 'gardees'; render('agnelles');
      const z = document.querySelector('.tri-pc-tableau'), t = z.querySelector('table');
      return [t.querySelectorAll('tr[data-eid]').length, t.scrollWidth <= z.clientWidth + 1, [...t.querySelectorAll('th, td')].every(c => c.scrollWidth <= c.clientWidth + 1), /FR.000789 71005/.test(t.textContent) && /FR.000789 61005/.test(t.textContent)];
    });
    eq(larg, [2, true, true, true], T + ' : Gardées à 1200 px : deux lignes, tableau et cases entiers, père et mère en 11 chiffres');
  }
  check(!erreurs.length, T + ' : erreurs JS : ' + erreurs.slice(0, 3).join(' | '));
  await ctx.close();
  console.log('OK ' + T);
}
await browser.close();
console.log('test_import_parents_motif : OK');
