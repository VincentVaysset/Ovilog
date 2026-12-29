/* « Annuler le dernier import » (PC, lot B du chantier Imports, 29/12/2026).
   1. chaque import (contrôle laitier SIEOL et modèle, Lactation, n° de travail, Nouveaux animaux, Inséminations, Cellules, Bilan CSV ; Bilan brebis PDF : test_import_bilan_brebis_pdf) puis Annuler :
      base EXACTEMENT comme avant, date « Dernier import » comprise ; bandeau 6 s et bouton de Paramètres › Imports.
   2. saisies faites après l'import : gardées et dites ; animal créé puis soigné, mis dans un lot, cité comme mère ou dans un document validé : gardé ; sinon retiré.
   3. une ligne « à vérifier » réglée après l'import part avec lui ; un seul import annulable, le dernier.
   4. erreur en cours d'import = rien d'importé ; écriture refusée puis « Réessayer » = import fait une fois, annulable ; appareil plein = la saisie passe d'abord.
   5. plus rien à annuler après un changement de campagne ou une restauration. Échoue avec le code d'avant. Jeu SYNTHÉTIQUE. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { xlsx } from './lib/classeur.mjs';
import { TITRES_NOUVEAUX_ANIMAUX as T } from './lib/titres_modeles.mjs';
const check = (c, m) => { if (!c) throw new Error('FAIL: ' + m); };
const trie = v => Array.isArray(v) ? v.map(trie) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, trie(v[k])])) : v;
const eq = (a, b, m) => { const x = JSON.stringify(trie(a)), y = JSON.stringify(trie(b)); if (x !== y) { let i = 0; while (x[i] === y[i]) i++; throw new Error('FAIL: ' + m + ' : …' + x.slice(Math.max(0, i - 80), i + 200) + ' au lieu de …' + y.slice(Math.max(0, i - 80), i + 200)); } };
const browser = await chromium.launch(LAUNCH);
const ctx = await browser.newContext({ viewport: { width: 1400, height: 1200 } });
await ctx.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
const p = await ctx.newPage();
await p.clock.install({ time: new Date('2027-03-25T09:00:00') });
p.on('pageerror', e => { throw new Error('PAGEERROR: ' + e.message); }); p.on('dialog', d => d.accept());
await p.goto(URL_APP, { waitUntil: 'load' }); await p.waitForTimeout(300);
const base = () => p.evaluate(() => {
  document.querySelectorAll('.sheet-overlay,.modal-overlay,.tri-snack').forEach(x => x.remove());
  localStorage.clear(); DB = migrateData({});
  DB.campagneDebut = 2026; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true;
  DB.exploitation = Object.assign(DB.exploitation || {}, { indicatifMarquage: '000456', nom: 'Exploitation exemple', typeSuivi: 'cls', nbControlesSuivi: 4 });
  const mk = (id, eid, court) => ({ id, eid, numeroCourtTravailSieol: court || null, statut: 'active', createdAt: 1, echographies: [], sanitaire: [], notes: [], mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2024-01-01' }],
    modesRepro: [{ date: '2026-06-20', mode: 'IA', lotId: 'LIA', campagne: 2026 }], agnelages: [{ date: '2026-11-15', campagne: 2026, codeRepro: 'IA', lambs: [{ eid: '2500000456710' + id.slice(1) + '1', sexe: 'Femelle', statutFinal: null }] }], controleLaitier: [] });
  DB.brebis = [mk('b1', '250000045620043', '543'), mk('b2', '250000045620101', '601'), mk('b3', '250000045620777', '777'), mk('b4', '250000045620488')];
  DB.brebis[0].controleLaitier = [{ controle: 1, quantite: 1000, anomalie: 1, date: '2027-02-11', campagne: 2026 }, { controle: 2, quantite: 900, anomalie: null, date: '2027-03-12', campagne: 2026 }];
  DB.brebis[1].cellules = [{ date: '2027-03-12', campagne: 2026, cellules: 640000, controle: 2, source: 'import' }];
  DB.resumeControleLaitier = [{ campagne: 2026, controle: 1, date: '2027-02-11', nb_brebis: 4 }];
  DB.lactationModele = [{ eid: '250000045620043', campagne: 2026, lactationTotale: 200, joursTraite: 100 }];
  DB.lots = [{ id: 'LIA', type: 'reproduction', nom: 'IA juin', mode: 'IA', cible: 'Brebis', dateCreation: '2026-06-20', dateEvenement: '2026-06-20', campagneMisesBas: 2026, membres: DB.brebis.map(x => x.eid) }];
  DB.synthesesCampagne = {}; saveData(DB); render('home');
});
const etat = () => p.evaluate(() => JSON.parse(localStorage.getItem('troupeau_data_v1')));
const derniers = () => p.evaluate(() => JSON.parse(localStorage.getItem('ovilog_derniers_imports') || '{}'));
const journal = () => p.evaluate(() => JSON.parse(localStorage.getItem('ovilog_journal_import') || 'null'));
const V = [[null], [null], [null]], MX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const csv = t => ({ name: 'f.csv', mimeType: 'text/csv', buffer: Buffer.from(t, 'latin1') }), xl = o => ({ name: 'f.xlsx', mimeType: MX, buffer: Buffer.from(xlsx(Object.entries(o).map(([nom, lignes]) => ({ nom, lignes })))) });
const donner = async (vue, champ, f) => { await p.evaluate(v => render(v), vue); await p.setInputFiles(champ, f); await p.waitForTimeout(250); };
const confirmer = async sel => { await p.click(sel); await p.waitForTimeout(150); };
// « Remplacer » sur chaque différence de l'aperçu (redessiné à chaque choix)
const remplacerTout = () => p.evaluate(() => { let n = 0; for (let i = 0; i < 40; i++) { const b = document.querySelectorAll('#app [data-choix="remplacer"]')[i]; if (!b) break; b.click(); n++; } return n; });
const IMPORTS = {
  'Contrôle laitier SIEOL': async () => { await donner('import-controle-laitier-sieol', '#import-cl-resume-file', csv('num_controle;date_controle;lait_total;nb_brebis\n1;12/02/2027;500;4\n2;12/03/2027;480;4'));
    await p.setInputFiles('#import-cl-cahier-file', csv('numero_visuel_sieol;ctl1_ml;ctl1_anomalie;ctl2_ml;num_lactation\n543;1200;;1100;2\n601;1300;8;1250;1\n3059;900;;800;4')); await p.waitForTimeout(250);
    check(await remplacerTout() > 0, 'SIEOL : différences à remplacer'); await confirmer('#btn-confirm-import-cl'); },
  'Contrôle laitier Excel': async () => { await donner('import-controle-laitier-modele', '#import-cl-modele-file', xl({ 'Contrôle laitier': [...V, ['Date', null, '12/02/2027', '12/03/2027', '12/04/2027'], ['N° officiel (ou EID)', 'N° de travail', 'Contrôle 1', 'Contrôle 2', 'Contrôle 3'], [null, '543', '1050/01', null, '700/02'], [null, '601', '1300', '1,2', '650'], [null, '99999', '800', null, null]] }));
    check(await remplacerTout() > 2, 'modèle : date, valeur et mesure à retirer'); await confirmer('#btn-confirm-import-cl-modele'); },
  'Lactation': async () => { await donner('import-lactation-modele', '#import-lact-modele-file', xl({ Lactation: [...V, ['N° de travail', 'Lactation totale (L, campagne)', 'Jours de traite (campagne)', 'Lactation moyenne', 'Classe par quart'], ['601', '285.4', '178', '258', '4'], ['777', '300', '180', '260', '1']] })); await confirmer('#btn-confirm-import-lact-modele'); },
  'N° de travail': async () => { await donner('import-correspondance-sieol', '#import-corresp-sieol-file', xl({ 'Correspondance SIEOL': [...V, ['N° officiel (ou EID)', "N° d'ordre", 'N° de travail complet', 'N° de travail'], ['00045620488', null, '250488', '588']] })); await confirmer('#btn-confirm-import-corresp-sieol'); },
  'Nouveaux animaux': async () => { await donner('import-nouveaux-animaux', '#import-nouveaux-animaux-file', xl({ Brebis: [...V, T.Brebis, ['achetée', '00001253101', '12/10/2026', 'actif'], ['achetée', '00001253102', '12/10/2026', 'actif'], ['achetée', '00001253103', '12/10/2026', 'actif']], 'Béliers': [...V, T['Béliers'], ['achetée', '00001253201', '12/10/2026', 'actif']], Agnelles: [...V, T.Agnelles, ['achetée', '00001263301', '12/10/2026']] }));
    await p.evaluate(() => { const n = document.querySelectorAll('.na-nature'); if (n.length) n[1].click(); }); await confirmer('#btn-confirm-import-nouveaux-animaux'); },
  'Inséminations': async () => { await p.evaluate(() => render('import-inseminations')); await p.selectOption('#import-ia-lot', 'LIA'); await p.setInputFiles('#import-ia-file', xl({ 'Béliers': [['Code IA', 'N° officiel', 'ISOL'], ['40518', '00001240518', '112']], 'Brebis inséminées': [['N° brebis', 'Code IA'], ['543', '40518'], ['601', '40518']] }));
    await p.waitForSelector('#import-ia-table'); await confirmer('#btn-confirm-import-ia'); },
  'Cellules': async () => { await donner('import-cellules', '#import-cel-file', xl({ Cellules: [['N° brebis', "N° d'échantillon", 'Cellules'], ['543', '101', '1850'], ['601', '102', '610']] })); await p.click('#import-cel-unite .opt-btn[data-val="milliers"]'); await p.check('.import-cel-remplacer'); await confirmer('#btn-confirm-import-cel'); },
  'Bilan CSV': async () => { await donner('import-bilan-lactation', '#import-lact-file', csv('numero_visuel_sieol;num_lactation;ref;ano_repro;date_mise_bas;taille_portee;mode_repro;ano_lact;lact_totale;duree_traite;indice_cumule;classe_par_quart\n543;3;;;05/11/2025;2;IA;;312,5;180;104;2')); await confirmer('#btn-confirm-import-lact'); },
};
// ---------- 1. Chaque import puis Annuler = exactement comme avant ----------
for (const [nom, jouer] of Object.entries(IMPORTS)) for (const chemin of ['bandeau', 'bouton']) {
  await base();
  await p.evaluate(() => localStorage.setItem('ovilog_derniers_imports', JSON.stringify({ 'sieol-cl': { date: '2027-01-02', campagne: 2026, lignes: 7 } })));
  const avant = await etat(), da = await derniers();
  await jouer();
  const apres = await etat();
  check(JSON.stringify(avant) !== JSON.stringify(apres), nom + ' : l\'import a écrit');
  if (chemin === 'bandeau') await p.click('#sup-snack-annuler', { timeout: 3000 });
  else {
    await p.evaluate(() => { document.querySelectorAll('.tri-snack').forEach(x => x.remove()); parametresTab = 'imports'; render('parametres'); });
    check(/Dernier import/.test(await p.textContent('#imp-dernier')) && /25\/03\/2027/.test(await p.textContent('#imp-dernier')), nom + ' : carte du dernier import');
    await p.click('#btn-annuler-dernier-import'); await p.waitForSelector('#question-charte');
    await p.click('#qc-non'); eq(await etat(), apres, nom + ' : « Garder l\'import » ne change rien');
    await p.click('#btn-annuler-dernier-import'); await p.waitForSelector('#question-charte'); await p.click('#qc-oui');
  }
  await p.waitForTimeout(80);
  check(/Tout est revenu comme avant\./.test(await p.textContent('body')), nom + ' : « Tout est revenu comme avant »');
  eq(await etat(), avant, nom + ' (' + chemin + ') : base exactement comme avant'); eq(await derniers(), da, nom + ' : date du dernier import remise'); eq(await journal(), null, nom + ' : plus rien à annuler');
  // l'écran et la base en mémoire suivent, sans bouton
  eq(await p.evaluate(() => JSON.parse(JSON.stringify(DB))), avant, nom + ' : mémoire = appareil');
  await p.evaluate(() => { document.querySelectorAll('.sheet-overlay,.modal-overlay').forEach(x => x.remove()); parametresTab = 'imports'; render('parametres'); });
  eq(await p.$$eval('#btn-annuler-dernier-import', l => l.length), 0, nom + ' : bouton parti');
}
console.log('OK 1 : ' + Object.keys(IMPORTS).length + ' imports annulés par le bandeau et par le bouton, base identique.');

// ---------- 2. Saisies faites depuis : gardées et dites ----------
const annuler = async () => { await p.evaluate(() => { document.querySelectorAll('.tri-snack').forEach(x => x.remove()); parametresTab = 'imports'; render('parametres'); }); await p.click('#btn-annuler-dernier-import'); await p.waitForSelector('#question-charte'); await p.click('#qc-oui'); await p.waitForTimeout(80); return p.evaluate(() => document.querySelector('.sheet-overlay,.modal-overlay').innerText.replace(/\s+/g, ' ')); };
await base(); await IMPORTS['Contrôle laitier Excel']();
await p.evaluate(() => { DB.brebis[1].controleLaitier.find(c => c.controle === 1).quantite = 1111; DB.brebis[0].notes.push({ date: '2027-03-25', texte: 'à revoir' }); saveData(DB); });
let texte = await annuler();
check(/Changé depuis l'import, donc gardé : n° 601\./.test(texte), 'valeur corrigée depuis : gardée et dite : ' + texte);
eq(await p.evaluate(() => [DB.brebis[1].controleLaitier.map(c => [c.controle, c.quantite]), DB.brebis[0].controleLaitier.map(c => [c.controle, c.quantite]), DB.brebis[0].notes.length, DB.aVerifier.length]), [[[1, 1111]], [[1, 1000], [2, 900]], 1, 0], 'le reste est revenu, la note faite après reste');

await base(); await p.evaluate(() => { DB.brebis[3].mereEid = '250000001253199'; saveData(DB); }); await IMPORTS['Nouveaux animaux']();
await p.evaluate(() => {
  const f = n => DB.brebis.find(b => b.eid === '2500000012531' + n);
  f('01').sanitaire.push({ date: '2027-03-25', produit: 'Exemple', type: 'Vaccin' });          // soignée depuis
  DB.lots.push({ id: 'L2', type: 'recherche', nom: 'Lot', membres: [f('02').eid] });             // mise dans un lot
  const ref = 'brebis:' + f('03').eid + ':' + f('03').mouvements[0].id, refB = 'beliers:' + DB.beliers[0].eid + ':x';
  DB.documentsCirculation = { d1: { id: 'd1', refs: [ref] }, d2: { id: 'd2', refs: [refB], valideLe: '2027-03-25' } };
  saveData(DB);
});
texte = await annuler();
check(/3 animaux gardés \(saisie, lot ou document validé depuis l'import\)/.test(texte), 'animaux qui ont servi : gardés et dits : ' + texte);
eq(await p.evaluate(() => [DB.brebis.slice(4).map(b => b.eid.slice(-3)), DB.beliers.length, DB.agnelles.length, Object.keys(DB.documentsCirculation)]), [['101', '102'], 1, 0, ['d2']], 'soignée, dans un lot, document validé : gardés ; document ouvert : référence retirée avec l\'animal');
console.log('OK 2 : saisies faites après l\'import gardées et dites, animaux créés retirés seulement s\'ils n\'ont servi à rien.');

// ---------- 3. Ligne à vérifier réglée ensuite ; un seul import annulable ----------
await base(); let avant = await etat(); await IMPORTS['Contrôle laitier SIEOL']();
await p.evaluate(() => { document.querySelectorAll('.tri-snack').forEach(x => x.remove()); render('a-verifier'); }); await p.fill('.av-champ', '777'); await p.press('.av-champ', 'Enter');
eq(await p.evaluate(() => [DB.brebis[2].controleLaitier.length, DB.aVerifier.length]), [2, 0], 'ligne réglée après l\'import');
eq((await journal()).etapes.length, 2, 'le règlement rejoint le journal'); await annuler();
eq(await etat(), avant, 'annuler l\'import annule aussi la ligne réglée');
await base(); await IMPORTS['N° de travail'](); avant = await etat(); await IMPORTS['Lactation'](); await annuler();
eq(await etat(), avant, 'deux imports : seul le dernier est annulé'); eq(await journal(), null, 'le précédent n\'est plus annulable');
console.log('OK 3 : ligne à vérifier réglée ensuite annulée avec son import, un seul import annulable.');

// ---------- 4. Erreur en cours de route, écriture refusée, appareil plein ----------
await base(); avant = await etat();
await p.evaluate(() => { window.__n = retenirNumeroImport; window.__c = completerSyntheseFigee; completerSyntheseFigee = () => { throw new Error('panne'); }; });
await IMPORTS['Lactation']();
check(/rien n'a été enregistré/.test(await p.textContent('body')), 'erreur : dite'); eq(await etat(), avant, 'erreur en cours de route : rien d\'importé'); eq(await p.evaluate(() => JSON.parse(JSON.stringify(DB))), avant, 'mémoire : comme avant'); eq(await journal(), null, 'rien à annuler');
await p.evaluate(() => { completerSyntheseFigee = window.__c; });
await base(); avant = await etat();
await p.evaluate(() => { window.__set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'troupeau_data_v1') throw new Error('plein'); return window.__set.call(this, k, v); }; });
await IMPORTS['Lactation'](); check(/NON enregistrée/.test(await p.textContent('body')), 'refus : dit'); eq(await journal(), null, 'pas encore de journal');
await p.evaluate(() => { Storage.prototype.setItem = window.__set; }); await p.click('text=Réessayer'); await p.waitForTimeout(150);
eq(await p.evaluate(() => DB.lactationModele.length), 3, 'Réessayer : importé une fois'); await annuler(); eq(await etat(), avant, 'puis annulable');
await base(); await IMPORTS['Lactation']();
await p.evaluate(() => { Storage.prototype.setItem = function (k, v) { if (k === 'troupeau_data_v1' && localStorage.getItem('ovilog_journal_import')) throw new Error('plein'); return window.__set.call(this, k, v); }; DB.brebis[0].notes.push({ date: '2027-03-25', texte: 'saisie' }); saveData(DB); Storage.prototype.setItem = window.__set; });
eq([(await etat()).brebis[0].notes.length, await journal()], [1, null], 'appareil plein : la saisie est enregistrée, le journal laisse la place');
console.log('OK 4 : erreur = rien d\'importé, refus puis Réessayer = une fois, appareil plein = la saisie d\'abord.');

// ---------- 5. Changement de campagne, restauration ----------
for (const [nom, geste] of [['changement de campagne', () => { DB.campagneDebut = 2027; }], ['restauration', () => { DB.restauration = { id: 'r', debut: new Date(Date.now() + 60000).toISOString(), fin: null }; }]]) {
  await base(); await IMPORTS['Lactation']();
  await p.evaluate('(' + geste + ')()'); await p.evaluate(() => { parametresTab = 'imports'; blocDernierImportHtml(); });
  eq(await p.evaluate(() => [lireJournalImport(), blocDernierImportHtml()]), [null, ''], nom + ' : plus rien à annuler');
}
await browser.close();
console.log('test_annuler_import OK');
