/* BILAN BREBIS, CELLULES, INSÉMINATIONS PAR LA MÊME PORTE (lot E, 30/12/2026 ; PC) : déposés dans « J'ai reçu un document du technicien » (ou dans la fenêtre du contrôle
   laitier), un seul écran : questions sur une page (une réponse devinée est « proposée », jamais cochée), aperçu, « Enregistrer », Annuler = données exactes d'avant.
   117 et 0117 = deux brebis ; zéros perdus = une question ; différent d'Ovilog = une question Remplacer | Garder Ovilog ; même brebis deux fois avec des valeurs différentes = rien pour
   elle ; brebis sortie = dite ; unité des cellules demandée à chaque import. Le PDF : test_import_bilan_brebis_pdf. Jeu SYNTHÉTIQUE. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { xlsx } from './lib/classeur.mjs';
import { BILAN, BILAN_CSV_TITRES, CELLULES, TROUPEAU, csv } from './lib/fichiers_import.mjs';
const check = (c, m) => { if (!c) throw new Error('FAIL: ' + m); };
const eq = (a, b, m) => check(JSON.stringify(a) === JSON.stringify(b), m + ' : ' + JSON.stringify(a) + ' au lieu de ' + JSON.stringify(b));
const nav = await chromium.launch(LAUNCH), ctx = await nav.newContext({ viewport: { width: 1400, height: 1000 } }), err = [];
await ctx.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
const p = await ctx.newPage(); await p.clock.setFixedTime(new Date('2027-03-30T09:00:00'));
p.on('pageerror', e => err.push(e.message)); p.on('dialog', d => { err.push('boîte : ' + d.message()); d.accept(); });
await p.goto(URL_APP, { waitUntil: 'load' }); await p.waitForTimeout(200);
const E = n => '2500' + n;
// Élevage 000456, campagne 2027 ; C1 le 12/02/2027, C2 le 26/03/2027 ; une brebis vendue (n° de travail 777), une au registre (888)
const depart = (plus = {}) => p.evaluate(([T, plus]) => {
  document.querySelectorAll('.modal-overlay, .sup-snack').forEach(x => x.remove()); localStorage.removeItem('ovilog_journal_import'); localStorage.removeItem('ovilog_derniers_imports');
  DB = migrateData({}); DB.campagneDebut = 2026; DB.campagneDateDebut = '2026-08-01'; DB.campagneDateFin = '2027-07-31'; DB.campagneInitialisee = true; DB.campagneDateDemarrage = '2026-08-01';
  DB.exploitation = Object.assign(DB.exploitation || {}, { nom: 'Élevage du Test', typeSuivi: 'cls', indicatifMarquage: '000456', campagneMoisDebut: 8, campagneJourDebut: 1 });
  const b = (id, onze, t, statut) => ({ id, eid: '2500' + onze, numeroCourtTravailSieol: t, numeroLongTravailSieol: null, statut: statut || 'active', createdAt: 1, dateEntree: null, pere: '', mere: '', echographies: [], agnelages: [], notes: [], mouvements: [], soins: [], controleLaitier: [], modesRepro: [] });
  DB.brebis = T.map(([t, onze], i) => b('b' + i, onze, t)).concat([b('v', '00045631777', '777', 'vendue')]);
  DB.brebis.slice(0, 5).forEach(s => { s.controleLaitier = [{ controle: 1, quantite: 1200, anomalie: null, date: '2027-02-12', campagne: 2026 }, { controle: 2, quantite: 1100, anomalie: null, date: '2027-03-26', campagne: 2026 }]; });
  DB.registre.brebis['25000045621888'] = { eid: '250000045621888', numeroCourtTravailSieol: '888', statut: 'vendue', mouvements: [], agnelages: [] };
  DB.registre.brebis['250000045621888'] = DB.registre.brebis['25000045621888']; delete DB.registre.brebis['25000045621888'];
  Object.assign(DB, plus); importDocument = null; importControle = null; saveData(DB); parametresTab = 'imports'; render('parametres');
}, [TROUPEAU.map(t => [t[0], t[1]]), plus]);
let dernier = 0;
const clic = async s => { await p.waitForTimeout(Math.max(0, 850 - (Date.now() - dernier))); await p.click(s); dernier = Date.now(); await p.waitForTimeout(80); };
const fichier = (nom, x) => ({ name: nom, mimeType: 'application/octet-stream', buffer: Buffer.from(typeof x === 'string' || x instanceof Uint8Array ? x : xlsx(Array.isArray(x[0]) ? [{ nom: 'Feuil1', lignes: x }] : x)) });
const deposer = async f => { await p.evaluate(() => { document.querySelectorAll('.sup-snack').forEach(x => x.remove()); parametresTab = 'imports'; render('parametres'); }); await p.setInputFiles('#pi-fichier', f); await p.waitForFunction(() => currentView !== 'parametres' || document.querySelector('#pi-message .msg-charte')); await p.waitForTimeout(150); };
const texte = s => p.$eval(s || '#app', e => e.innerText.replace(/\s+/g, ' ').trim()), est = async s => !!(await p.$(s)), vue = () => p.evaluate(() => currentView);
const questions = () => p.$$eval('#id-questions .imp-q', l => l.map(e => e.textContent)), cochees = () => p.$$eval('.id-choix.selected b', l => l.map(e => e.textContent)), proposees = () => p.$$eval('.id-choix', l => l.filter(e => /proposé/.test(e.textContent)).map(e => e.querySelector('b').textContent));
const choisir = async t => { await p.locator('.id-choix', { hasText: t }).first().click(); await p.waitForTimeout(40); };
const titre = () => p.textContent('#app .imp-titre'), base = () => p.evaluate(() => { const c = JSON.parse(JSON.stringify(DB)); return JSON.stringify([c.brebis, c.agnelles, c.bilanLactation, c.sieolSansMiseBas, c.lots, c.registre]); });
const tuiles = () => p.$$eval('.ia-tuiles > *', l => l.map(e => e.innerText.replace(/\s+/g, ' ').trim()));
const bilan = () => p.evaluate(() => Object.fromEntries(DB.bilanLactation.map(x => [cleanEid(x.eid).slice(-5) + '/' + (x.campagne + 1), [x.dateMiseBas === undefined ? null : x.dateMiseBas, x.lactTotale, x.dureeTraite, x.classeParQuart === undefined ? null : x.classeParQuart]])));
const annuler = async () => { await p.click('.sup-snack button'); await p.waitForTimeout(250); const m = await p.evaluate(() => { const x = document.getElementById('message-charte'); const t = x ? x.innerText : ''; if (x) x.remove(); return t; }); check(/Tout est revenu comme avant/.test(m), 'Annuler : rien de gardé (' + m + ')'); };

// ---------- 1. Bilan brebis en Excel : la campagne est proposée, jamais cochée ; 117 et 0117 ; les deux 2140 ; annulation exacte ----------
await depart(); let avant = await base();
await deposer(fichier('bilan.xlsx', BILAN));
eq(await vue(), 'import-document', 'Bilan : écran commun'); eq(await titre(), 'On dirait un Bilan brebis', 'reconnu');
eq([await questions(), await cochees(), await proposees()], [['C\'est le Bilan de quelle campagne ?'], [], ['2026']], 'campagne pas écrite : proposée, rien de coché');
await clic('#id-continuer'); check((await texte('#id-message')) === 'Touchez la campagne.' && await est('#id-questions'), 'continuer sans choisir : rien n\'est décidé seul');
await choisir('2026'); await clic('#id-continuer');
eq(await titre(), 'Bilan brebis · campagne 2026', 'aperçu'); eq(await tuiles(), ['Brebis retrouvées 10', 'À retrouver 2'], 'tuiles');
eq(await p.$$eval('.rt-fichier .rt-n', l => l.map(e => e.textContent)), ['2140', '2140'], 'les deux 2140 : à retrouver, jamais prises d\'office');
check(/1 brebis sans mise bas dans le fichier/.test(await texte('#id-avis')), 'code 10 : sans mise bas, dit'); eq(await base(), avant, 'rien d\'écrit avant « Enregistrer »');
await p.locator('.rt-choisir', { hasText: '000789 21140' }).nth(1).click(); await p.waitForTimeout(80);   // la 2e ligne est l'achetée
eq(await tuiles(), ['Brebis retrouvées 11', 'À retrouver 1'], 'une 2140 choisie'); await p.locator('.rt-choisir', { hasText: '000456 21140' }).first().click(); await p.waitForTimeout(80);
eq(await p.textContent('#id-enregistrer'), 'Enregistrer les 12 brebis', 'bouton'); await clic('#id-enregistrer');
let B = await bilan();
eq([B['01117/2026'], B['11017/2026'], B['41020/2026']], [['2025-11-27', 318.4, 158, 1], ['2025-12-03', 259.7, 151, 2], undefined], '0117 et 117 : chacune son chiffre, dates dans la campagne 2026');
eq(await p.evaluate(() => [DB.bilanLactation.filter(x => /21140$/.test(x.eid)).map(x => [x.eid.slice(4, 10), x.lactTotale]), DB.sieolSansMiseBas.map(x => x.eid.slice(-5)), lactationBrebisCampagne(DB.brebis.find(b => b.numeroCourtTravailSieol === '0117').eid, 2025).lactTotale ?? lactationBrebisCampagne(DB.brebis.find(b => b.numeroCourtTravailSieol === '0117').eid, 2025)]).then(x => x.slice(0, 2)), [[['000456', 331.9], ['000789', 240.2]], ['41020']], '2140 : à la bonne brebis ; 420 sans mise bas');
eq(await vue(), 'parametres', 'retour aux imports'); check(/Bilan brebis/.test(await texte('#dernier-import-carte, #app')), 'dernier import');
await annuler(); eq(await base(), avant, 'Annuler : données exactes d\'avant');

// ---------- 2. Fichier corrigé : une question ; case vidée ; champ nouveau ajouté sans question ----------
await depart({ bilanLactation: [{ eid: E('00045680047'), campagne: 2025, dateMiseBas: '2025-11-09', lactTotale: 200, dureeTraite: 169, classeParQuart: 3 }, { eid: E('00045690063'), campagne: 2025, dateMiseBas: '2025-11-20', lactTotale: 268.3 }, { eid: E('00045651056'), campagne: 2025, dateMiseBas: '2025-11-08', lactTotale: 309.1, dureeTraite: 178, classeParQuart: 1 }], sieolSansMiseBas: [{ eid: E('00045662001'), campagne: 2025 }] });
avant = await base(); const T = ['Numéro animal', 'Date mise-bas', 'Lact. totale', 'Durée traite', 'Class. par quart'], corrige = [['Campagne précédente : 2026'], T, ['847', '09/11/2025', '231,6', '169', '3'], ['963', '20/11/2025', '268,3', '163', '2'], ['556', '08/11/2025', '309,1', '178', ''], ['601', '23/11/2025', '201,4', '133', '4']];
await deposer(fichier('corrige.xlsx', corrige));
eq(await titre(), 'Bilan brebis · campagne 2026', 'campagne écrite dans le fichier : pas de question');
eq(await p.$$eval('#id-deja tbody tr', l => l.map(r => [...r.cells].map(c => c.textContent))), [['847', '200,0 L', '231,6 L'], ['556', 'classe 1', 'rien'], ['601', 'sans mise bas', 'mise bas le 23/11/2025 · 201,4 L · 133 jours · classe 4']], 'ce qui est différent, une seule question');
await clic('#id-enregistrer'); check(/Touchez d'abord/.test(await texte('#id-message')), 'pas de réponse : rien d\'écrit'); eq(await base(), avant, 'rien d\'écrit');
await clic('.id-deja[data-v=ovilog]'); eq(await p.textContent('#id-enregistrer'), 'Enregistrer la brebis', 'Garder Ovilog : reste le champ vide de 963'); await clic('#id-enregistrer');
B = await bilan(); eq([B['80047/2026'], B['90063/2026'], B['51056/2026'], B['62001/2026']], [['2025-11-09', 200, 169, 3], ['2025-11-20', 268.3, 163, 2], ['2025-11-08', 309.1, 178, 1], undefined], 'Garder Ovilog : rien de changé, case vide complétée');
await annuler(); await deposer(fichier('corrige.xlsx', corrige)); await clic('.id-deja[data-v=fichier]'); await clic('#id-enregistrer');
B = await bilan(); eq([B['80047/2026'], B['51056/2026'], B['62001/2026']], [['2025-11-09', 231.6, 169, 3], ['2025-11-08', 309.1, 178, null], ['2025-11-23', 201.4, 133, 4]], 'Remplacer : le fichier'); eq(await p.evaluate(() => DB.sieolSansMiseBas.length), 0, '601 n\'est plus « sans mise bas »');
await deposer(fichier('corrige.xlsx', corrige)); check(/4 brebis déjà enregistrées à l'identique/.test(await texte('#id-avis')) && !(await est('#id-enregistrer')), 'même fichier deux fois : rien à enregistrer');

// ---------- 3. Fichier incomplet, brebis écrite deux fois, brebis sorties, n° inconnu ----------
await depart(); await deposer(fichier('coupe.csv', csv([['Campagne précédente : 2026'], ['Nombre de brebis éditées : 3'], T, ['847', '09/11/2025', '231,6', '169', '3'], ['963', '20/11/2025', '268,3', '163', '2']])));
eq(await texte('#id-refus'), 'Document incomplet : 2 brebis lues sur 3 annoncées.', 'brebis manquantes : rien d\'importé');
await deposer(fichier('double.xlsx', [['Campagne précédente : 2026'], T, ['847', '09/11/2025', '231,6', '169', '3'], ['847', '09/11/2025', '199,0', '169', '3'], ['963', '20/11/2025', '268,3', '163', '2'], ['963', '20/11/2025', '268,3', '163', '2'], ['777', '20/11/2025', '250', '150', '2'], ['888', '20/11/2025', '250', '150', '2'], ['9999', '20/11/2025', '250', '150', '9']]));
let A = await texte('#id-avis'); check(/847 \(lignes 3 et 4\) : écrite deux fois avec des valeurs différentes, rien n'est enregistré/.test(A) && /1 brebis du fichier est sortie du troupeau, laissée de côté : 888/.test(A), 'double et sortie : dites (' + A + ')');
eq(await tuiles(), ['Brebis retrouvées 3', 'À retrouver 1'], '9999 à retrouver'); await clic('#id-enregistrer'); B = await bilan(); eq(Object.keys(B).sort(), ['31777/2026', '90063/2026'], 'rien pour 847 ; la vendue de l\'année garde sa lactation');

// ---------- 4. Zéros perdus : une question ; 117 ou 0117 : à choisir, avec la proposée ----------
await depart(); const Z = [T].concat(BILAN.slice(1).filter(r => !['2140', '420'].includes(r[0])).map(r => [{ n: Number(r[0]) }, r[4] + '/2025', r[8], r[9], r[11]]));
await p.evaluate(() => { DB.brebis.push(Object.assign({}, DB.brebis[0], { id: 'z', eid: '250000045601034', numeroCourtTravailSieol: '034', controleLaitier: [], notes: [], mouvements: [] })); saveData(DB); });
await deposer(fichier('zeros.xlsx', Z.concat([[{ n: 34 }, '20/11/2025', '222', '150', '2']])));
eq([await questions(), await cochees()], [['Ce fichier a perdu le 0 du début des n°. « 34 », c\'est la brebis 034 ?'], ['Oui']], 'zéros perdus : une question'); await clic('#id-continuer');
check(/1 zéro remis : 34 → 034/.test(await texte('#id-avis')), 'zéro remis : dit'); eq(await p.$$eval('.rt-fichier .rt-n', l => l.map(e => e.textContent)), ['117', '117'], '117 ou 0117 : jamais pris d\'office');

// ---------- 5. Déposé dans la fenêtre du contrôle laitier : « C'est un Bilan brebis. L'importer ? » ; campagne lue dans les dates ----------
await depart(); await p.evaluate(() => { render('controle-laitier'); ouvrirDepotControle(false); }); await p.setInputFiles('#depot-fichier', fichier('b.csv', csv([BILAN_CSV_TITRES].concat(BILAN.slice(1).map(r => { const x = r.slice(); if (x[4]) x[4] += '/2025'; return x; }))))); await p.waitForSelector('#ic-ouvrir');
check(/C'est un Bilan brebis/.test(await titre()) && /L'importer \?/.test(await texte()), 'fenêtre du contrôle : reconnu'); await clic('#ic-ouvrir'); eq([await vue(), await titre()], ['import-document', 'Bilan brebis · campagne 2026'], 'le fichier n\'est pas redemandé ; campagne d\'après les dates');
await clic('#id-annuler'); eq(await vue(), 'controle-laitier', 'Annuler : retour d\'où l\'on vient');

// ---------- 6. Cellules : unité demandée à chaque import, jour proposé jamais coché, une question si différent ----------
await depart(); avant = await base(); await deposer(fichier('cellules.xlsx', CELLULES));
eq([await questions(), await cochees(), await proposees()], [['Ces cellules sont de quel jour ?', 'Ces cellules sont en… ?'], [], ['C2 · 26/03/2027']], 'cellules : deux questions, rien de coché');
await clic('#id-continuer'); eq(await texte('#id-message'), 'Touchez le jour des cellules.', 'il manque le jour'); await choisir('C1 · 12/02/2027'); await clic('#id-continuer'); check(/Il manque une réponse/.test(await texte('#id-message')), 'il manque l\'unité');
await choisir('Milliers'); await clic('#id-continuer'); eq(await titre(), 'Cellules par brebis du 12/02/2027 (C1) · campagne 2027', 'aperçu'); eq(await tuiles(), ['Brebis retrouvées 9', 'À retrouver 2', 'Au-dessus de 800 000 2'].map(x => x.replace('800 000', '800 000')), 'tuiles');
await clic('#id-enregistrer'); const cel = () => p.evaluate(() => DB.brebis.flatMap(b => (b.cellules || []).map(c => [b.numeroCourtTravailSieol, c.date, c.campagne, c.cellules, c.controle || null])));
let C = await cel(); eq([C.length, C.find(c => c[0] === '0117'), C.find(c => c[0] === '117')], [9, ['0117', '2027-02-12', 2026, 1250000, 1], ['117', '2027-02-12', 2026, 95000, 1]], 'cellules écrites, 0117 et 117 séparées');
await annuler(); eq(await base(), avant, 'Annuler : exact');
await deposer(fichier('labo du 15-03-2027.xlsx', [['N° brebis', 'Cellules'], ['847', '120000'], ['963', '340000'], ['556', 'illisible']])); eq([await cochees(), await p.inputValue('#id-date'), await questions()], [['Un autre jour'], '2027-03-15', ['Ces cellules sont de quel jour ?', 'Ces cellules sont en… ?']], 'date écrite dans le nom du fichier : remplie ; unité redemandée');
await choisir('Cellules'); await clic('#id-continuer'); check(/ligne 4 \(sans chiffre de cellules\)/.test(await texte('#id-avis')), 'ligne illisible : dite'); await clic('#id-enregistrer');
await deposer(fichier('labo du 15-03-2027.xlsx', [['N° brebis', 'Cellules'], ['847', '500'], ['963', '340000']])); await choisir('Cellules'); await clic('#id-continuer');
eq(await p.$$eval('#id-deja tbody tr', l => l.map(r => r.innerText.replace(/\s+/g, ' ').trim())), ['847 120 000 500'], 'déjà un échantillon ce jour, différent'); await clic('.id-deja[data-v=ovilog]'); check(!(await est('#id-enregistrer')), 'Garder : rien à enregistrer'); await clic('.id-deja[data-v=fichier]'); await clic('#id-enregistrer');
eq((await cel()).filter(c => c[0] === '847'), [['847', '2027-03-15', 2026, 500, null]], 'Remplacer : un seul échantillon ce jour');
await deposer(fichier('bas.xlsx', [['N° brebis', 'Cellules'], ['847', '120'], ['963', '340']])); await choisir('C1'); await choisir('Cellules'); await clic('#id-continuer'); check(/très bas/.test(await texte('#id-avis')), 'mauvaise unité probable : dit');
await deposer(fichier('futur.xlsx', [['N° brebis', 'Cellules'], ['847', '120']])); await choisir('Un autre jour'); await p.fill('#id-date', '2027-05-01'); await choisir('Milliers'); await clic('#id-continuer'); eq(await texte('#id-message'), 'Cette date est dans le futur.', 'date future refusée');

// ---------- 7. Inséminations : lot proposé, liste des béliers réclamée, père posé sur la brebis et sur l'agneau ----------
const lot = { id: 'LIA', type: 'reproduction', nom: 'IA octobre', mode: 'IA', cible: 'Brebis', dateCreation: '2026-10-20', dateEvenement: '2026-10-20', campagneMisesBas: 2026, membres: ['00045680047', '00045690063', '00045601117', '00045611017', '00045651056'].map(E) };
const lots = [lot, Object.assign({}, lot, { id: 'LEP', nom: 'Éponge novembre', mode: 'EP', membres: [E('00045662001')] })];
await depart({ lots }); await p.evaluate(() => { DB.brebis.forEach(b => { if (DB.lots[0].membres.includes(b.eid)) b.modesRepro = [{ id: 'm' + b.id, mode: 'IA', date: '2026-10-20', lotId: 'LIA', campagne: 2026 }]; }); DB.brebis[0].agnelages = [{ id: 'ag1', date: '2027-03-15', campagne: 2026, codeRepro: 'IA', lambs: [{ id: 'x1', sexe: 'Femelle', sanitaire: [], eid: '250000045671001' }] }]; saveData(DB); }); avant = await base();
const BR = [['N° brebis', 'Code IA'], ['847', '40518'], ['963', '40518'], ['0117', '40777'], ['117', ''], ['556', '40519'], ['601', '40518']], BE = [['Code IA', 'N° officiel', 'ISOL'], ['40518', '00001240518', '112,5'], ['40519', '000012 40519', '98']];
await deposer(fichier('brebis.xlsx', BR)); eq(await titre(), 'Il manque la liste des béliers (code IA et n° officiel)', 'sans béliers : la liste est demandée, le premier fichier gardé'); await p.setInputFiles('#idd-fichier', fichier('beliers.xlsx', BE)); await p.waitForSelector('#id-questions');
eq([await questions(), await cochees(), await proposees()], [['Pour quel lot ?'], [], ['IA octobre']], 'lot proposé, pas coché'); await choisir('IA octobre'); await clic('#id-continuer');
eq([await titre(), await tuiles()], ['Inséminations · IA octobre', ['Brebis retrouvées 6', 'À retrouver 0', 'Béliers 2']], 'aperçu'); A = await texte('#id-avis');
check(/pas dans ce lot, laissée de côté : 601/.test(A) && /code IA absent de la liste des béliers : 0117 \(code 40777\)/.test(A) && /père inconnu \(code vide\) : 117/.test(A), 'lignes laissées de côté : dites (' + A + ')'); eq(await base(), avant, 'rien d\'écrit');
await clic('#id-enregistrer'); const peres = () => p.evaluate(() => DB.brebis.filter(b => b.modesRepro.some(m => m.ia)).map(b => [b.numeroCourtTravailSieol, b.modesRepro[0].ia.pereCourt, b.modesRepro[0].ia.pereNumero, b.modesRepro[0].ia.indexIsol]));
eq(await peres(), [['847', '40518', '00001240518', 112.5], ['963', '40518', '00001240518', 112.5], ['556', '40519', '00001240519', 98]], 'pères écrits'); eq(await p.evaluate(() => DB.brebis[0].agnelages[0].lambs[0].pereIa.pereNumero), '00001240518', 'l\'agneau déjà né reçoit son père');
await annuler(); eq(await base(), avant, 'Annuler : exact');
await depart(); await deposer(fichier('ia.xlsx', [{ nom: 'Béliers', lignes: BE }, { nom: 'Brebis inséminées', lignes: BR }])); eq(await titre(), 'Il faut d\'abord le lot IA', 'aucun lot : dit');

// ---------- 8. Un autre appareil enregistre pendant l'aperçu ; textes échappés ; ni « EID » ni ancien écran ----------
await depart(); await deposer(fichier('<b>piège</b>.xlsx', corrige)); check(!(await est('#app b b')) && (await texte('.imp-fichier')).includes('<b>piège</b>'), 'nom du fichier échappé');
await p.evaluate(() => { DB.bilanLactation.push({ eid: DB.brebis[0].eid, campagne: 2025, dateMiseBas: '2025-11-09', lactTotale: 100 }); saveData(DB); }); await clic('#id-enregistrer');
check(/Vos données viennent de changer/.test(await texte('#message-charte')) && await est('#id-deja'), 'données changées pendant l\'aperçu : tout est remontré');
check(!/\bEID\b/.test(await texte()), 'pas de « EID »'); eq(err, [], 'aucune erreur');
console.log('TEST BILAN BREBIS, CELLULES, INSÉMINATIONS PAR LA MÊME PORTE : TOUT VERT'); await nav.close();
