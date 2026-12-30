/* IMPORT D'UN CONTRÔLE LAITIER (lot C du chantier Imports, 29/12/2026 ; PC) : bouton « Importer », dépôt d'un ou plusieurs fichiers, au plus UNE page de questions déjà
   cochées, aperçu, « À vérifier », enregistrement, Annuler exact.
   Les trois cas de l'éleveur : 15 600 mL à la traite → « À vérifier » (plafond 5 000), même brebis sur deux lignes avec deux laits → les deux à vérifier (même lait : une seule
   fois, dit), date écrite au-dessus du tableau → proposée. Zéros perdus (34 → 0034 demandé puis retenu ; 117 / 0117 proposé, redemandé à chaque fois), fichier corrigé (UNE
   question), lait par jour refusé, résumé tapé d'après le papier, réponses retenues par genre de fichier. Échoue avec le code d'avant (écran absent). Jeu SYNTHÉTIQUE. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { xlsx } from './lib/classeur.mjs';
import { FICHIERS, TROUPEAU, csv } from './lib/fichiers_import.mjs';
const check = (c, m) => { if (!c) throw new Error('FAIL: ' + m); };
const eq = (a, b, m) => check(JSON.stringify(a) === JSON.stringify(b), m + ' : ' + JSON.stringify(a) + ' au lieu de ' + JSON.stringify(b));
const b = await chromium.launch(LAUNCH), ctx = await b.newContext({ viewport: { width: 1400, height: 1000 } }), err = [], boites = [];
await ctx.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
const p = await ctx.newPage(); await p.clock.setFixedTime(new Date('2027-05-25T09:00:00'));
p.on('pageerror', e => err.push(e.message)); p.on('console', m => { if (m.type() === 'error' && /affichage de l'écran/.test(m.text())) err.push(m.text()); }); p.on('dialog', d => { boites.push(d.message()); d.accept(); });
await p.goto(URL_APP, { waitUntil: 'load' }); await p.waitForTimeout(200);
// n° de travail, 11 chiffres, mise bas
const T0 = [['117', '00045611017', '2026-12-03'], ['0117', '00045601117', '2026-11-27'], ['0034', '00045600034'], ['2140', '00045621140'], ['2140', '00078921140'], ['418', '00045641018'], ['556', '00045651056'], ['601', '00045662001'], ['605', '00045662005'], ['3125', '00045631125']];
const troupeau = (T = T0, opts = {}) => p.evaluate(([T, o]) => {
  document.querySelectorAll('.modal-overlay, .sheet-overlay, .sup-snack').forEach(x => x.remove());
  localStorage.removeItem('ovilog_journal_import'); DB = migrateData({}); DB.campagneDebut = 2026; DB.campagneDateDemarrage = '2026-08-01'; DB.campagneInitialisee = true;
  DB.exploitation = Object.assign(DB.exploitation || {}, { nom: 'Élevage du Test', typeSuivi: 'cls', nbControlesSuivi: 3, indicatifMarquage: '000456' });
  DB.brebis = T.map((t, i) => ({ id: 'b' + i, eid: '2500' + t[1], numeroCourtTravailSieol: t[0], statut: 'active', createdAt: 1, echographies: [], sanitaire: [], notes: [], mouvements: [], modesRepro: [], controleLaitier: (o.c1 || {})[t[0]] ? [{ id: 'c' + i, controle: 1, quantite: o.c1[t[0]], anomalie: null, date: '2027-02-12', campagne: 2026 }] : [], agnelages: t[2] ? [{ id: 'm' + i, date: t[2], campagne: 2026, codeRepro: 'IA', lambs: [] }] : [] }));
  saveData(DB); importControle = null; render('controle-laitier');
}, [T, opts]);
let dernierClic = 0;
const clic = async s => { await p.waitForTimeout(Math.max(0, 850 - (Date.now() - dernierClic))); await p.click(s); dernierClic = Date.now(); await p.waitForTimeout(60); };   // au rythme d'une main (double appui bloqué)
const deposer = async (...F) => { await p.evaluate(() => { document.getElementById('depot-controle')?.remove(); ouvrirDepotControle(false); }); await p.setInputFiles('#depot-fichier', F.map(([name, buffer]) => ({ name, mimeType: 'text/csv', buffer: Buffer.from(buffer) }))); await p.waitForTimeout(120); };
const titre = () => p.textContent('#app .imp-titre'), texte = s => p.$eval(s || '#app', e => e.innerText.replace(/\s+/g, ' ').trim()), est = async s => !!(await p.$(s));
const questions = () => p.$$eval('#ic-questions .imp-q', l => l.map(e => e.textContent)), coches = () => p.$$eval('#ic-questions .imp-choix .selected b', l => l.map(e => e.textContent));
const choisir = async (id, lib) => { await p.evaluate(([i, l]) => { [...document.querySelectorAll(i + ' .ic-choix')].find(x => x.querySelector('b').textContent === l).click(); }, [id, lib]); };
const lait = () => p.evaluate(() => Object.fromEntries(DB.brebis.map(x => [numeroAnimal(x) + '-' + x.eid.slice(4, 10), x.controleLaitier.map(c => [c.controle, c.quantite, c.anomalie, c.date])]).filter(x => x[1].length)));
const aVerif = () => p.evaluate(() => DB.aVerifier.map(x => [x.ligne, x.numero, x.motif || null, x.eid ? 1 : 0, x.controles.map(c => (c.brut === undefined ? c.quantite : 'écrit ' + c.brut))]));
const pourquoi = () => p.$$eval('#av-table tbody tr', l => l.map(t => [t.cells[0].innerText.split('\n')[0], t.cells[3].innerText]));
const base = () => p.evaluate(() => JSON.stringify([DB, localStorage.getItem('ovilog_derniers_imports')])), stocke = () => p.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('troupeau_data_v1')).brebis) === JSON.stringify(DB.brebis));

// ---------- 1. Les trois cas de l'éleveur, dans un même fichier Excel qui a perdu ses zéros ----------
const lignes = [[{ n: 117 }, '03/12', '1400', ''], [{ n: 117 }, '27/11', '1660', ''], [{ n: 34 }, '', '1310', ''], [{ n: 2140 }, '', '1200', '01'], [{ n: 999 }, '', '900', ''], [{ n: 418 }, '', '15600', ''], [{ n: 556 }, '', '1200', ''], [{ n: 556 }, '', '1450', ''], [{ n: 601 }, '', '1100', ''], [{ n: 601 }, '', '1100', ''], ['', '', '1000', ''], [{ n: 605 }, '', '4900', '08'], [{ n: 3125 }, '', '1000', '']];
const mars = (L = lignes, dessus = 'Contrôle du 26/03/2027') => xlsx([{ nom: 'Feuil1', lignes: [['Élevage du Test'], [dessus], [], ['N° brebis', 'Mise bas', 'Lait à la traite (mL)', 'Code'], ...L] }]);
await troupeau(); const avant = await base();
check(await est('#btn-cl-importer.btn-primary') && await est('#btn-cl-export-pdf.btn-secondary'), 'Contrôle laitier : « Importer » en vert, exports en blanc');
await clic('#btn-cl-importer'); check(/Déposez le fichier sans l'ouvrir dans Excel\./.test(await texte('#depot-controle')) && await est('#depot-papier'), 'fenêtre de dépôt'); await clic('#depot-fermer'); check(!(await est('#depot-controle')), 'Fermer');
await deposer(['mars.xlsx', mars()]);
eq(await questions(), ['Quel contrôle, et quelle date ?', 'Ce fichier a perdu le 0 du début des n°. « 34 », c\'est la brebis 0034 ?'], 'une page, deux questions');
eq([await p.inputValue('.ic-date'), await coches()], ['2027-03-26', ['Oui', '117', '0117']], 'la date au-dessus du tableau est déjà remplie, le n° du contrôle jamais coché d\'avance ; 117 et 0117 proposés d\'après la mise bas');
eq(await base(), avant, 'rien d\'écrit pendant les questions');
await choisir('#ic-q-controle', 'C2'); await clic('#ic-continuer');
eq(await titre(), 'Contrôle laitier n° 2 du 26/03/2027 · campagne 2027', 'aperçu');
eq(await pourquoi(), [['2140', '2 brebis possibles'], ['999', 'Inconnue dans Ovilog'], ['418', 'Plus de 5 000 mL à la traite'], ['556', 'Deux laits pour cette brebis'], ['556', 'Deux laits pour cette brebis'], ['—', 'Ligne sans n°']], 'à vérifier, avec la raison');
check(/6 lignes à vérifier/.test(await texte('#ic-averifier')) && /601 : écrite deux fois avec le même lait, gardée une seule fois/.test(await texte('#ic-avis')) && /34 → 0034/.test(await texte('#ic-avis')), 'même lait deux fois : dit ; zéro remis : dit : ' + await texte('#ic-avis'));
eq(await base(), avant, 'rien d\'écrit avant « Enregistrer »');
await clic('#ic-enregistrer');
eq(await lait(), { '117-000456': [[2, 1400, null, '2027-03-26']], '0117-000456': [[2, 1660, null, '2027-03-26']], '0034-000456': [[2, 1310, null, '2027-03-26']], '601-000456': [[2, 1100, null, '2027-03-26']], '605-000456': [[2, 4900, 8, '2027-03-26']], '3125-000456': [[2, 1000, null, '2027-03-26']] }, 'seulement ce qui est sûr');
eq(await aVerif(), [[8, '2140', null, 0, [1200]], [9, '999', null, 0, [900]], [10, '418', null, 1, ['écrit 15600']], [11, '556', 'double', 0, [1200]], [12, '556', 'double', 0, [1450]], [15, '', null, 0, [1000]]], '15 600 mL, les deux laits de 556 et la ligne sans n° : à vérifier');
check(await stocke() && await p.evaluate(() => currentView) === 'controle-laitier' && (await p.textContent('#pastille-a-verifier')) === '6 à vérifier', 'enregistré, retour sur Contrôle laitier, pastille');
// 15 600 retapé : encore trop = refusé, la ligne reste ; bon lait = enregistré
await clic('#pastille-a-verifier'); const l418 = await p.evaluate(() => DB.aVerifier.find(x => x.numero === '418').id);
await p.fill('#av-lait-' + l418 + '-2', '15600'); await clic(`.av-choisir[data-id="${l418}"]`); check(/Plus de 5 000 mL/.test(await texte('#av-msg-' + l418)) && !(await lait())['418-000456'], 'encore plus de 5 000 : rien d\'écrit');
await p.fill('#av-lait-' + l418 + '-2', '1560'); await clic(`.av-choisir[data-id="${l418}"]`); eq((await lait())['418-000456'], [[2, 1560, null, '2027-03-26']], 'lait retapé');
await p.evaluate(() => annulerJournalImport(lireJournalImport())); await p.waitForTimeout(100); await p.evaluate(() => document.getElementById('message-charte')?.remove());
{ const [x, y] = [JSON.parse(avant), JSON.parse(await base())]; eq(y[0], x[0], 'Annuler le dernier import = exactement comme avant, réponses retenues comprises'); }

// ---------- 2. Même genre de fichier le mois suivant : le zéro n'est plus demandé, 117 / 0117 si ----------
await deposer(['mars.xlsx', mars()]); await choisir('#ic-q-controle', 'C1'); await clic('#ic-continuer'); await clic('#ic-enregistrer');
check(await p.evaluate(() => Object.values(DB.reponsesImports).some(r => r.zeros === 'oui')), 'réponse retenue');
await deposer(['mai.xlsx', mars(lignes.slice(2, 4).concat([[{ n: 3125 }, '', '900', '']]), 'Contrôle du 14/05/2027')]);
eq([await questions(), await coches(), await p.inputValue('.ic-date')], [['Quel contrôle, et quelle date ?'], [], '2027-05-14'], 'seule 0034 : plus de question ; date proposée');
eq(await p.$$eval('#ic-q-controle .opt-btn', l => l.filter(e => /proposé/.test(e.textContent)).map(e => e.querySelector('b').textContent)), ['C2'], 'contrôle suivant : marqué « proposé », pas coché');
await clic('#ic-continuer'); check(/Touchez le n° du contrôle\./.test(await texte('#ic-message')) && await est('#ic-questions'), 'continuer sans choisir : rien n\'est décidé, la question reste'); await choisir('#ic-q-controle', 'C2');
await clic('#ic-continuer'); check(/Comme la dernière fois : zéros remis/.test(await texte('#ic-retenues')) && /34 → 0034/.test(await texte('#ic-avis')), 'dit ce qui a été repris'); await clic('#ic-changer'); eq((await questions()).length, 1, '« Changer » repose la question');
await deposer(['mai.xlsx', mars(lignes.slice(0, 3), 'Contrôle du 14/05/2027')]); eq((await questions()).length, 2, '117 / 0117 : redemandé à chaque fois');
await choisir('#ic-q-controle', 'C2'); await choisir('#ic-q-zeros', 'Je ne sais pas'); await clic('#ic-continuer'); eq((await pourquoi()).filter(x => x[0] === '117').map(x => x[1]), ['Un 0 a pu se perdre au début du n°'], '« Je ne sais pas » : la ligne reste à vérifier');
await clic('#av-table .av-choisir >> nth=0'); check(!(await est('#av-table')) || !(await pourquoi()).length || /déjà un autre lait/.test(await texte('#ic-averifier')), 'réglée dans l\'aperçu, jamais deux laits sur la même brebis');
// indices contradictoires (mise bas de l'une, ordre des années de l'autre) : rien n'est proposé
await troupeau([['117', '00045611017', '2026-12-03'], ['0117', '00045601117', '2026-11-27'], ['801', '00045680001'], ['901', '00045690001'], ['3125', '00045631125'], ['418', '00045641018'], ['556', '00045651056']]);
await deposer(['x.xlsx', mars([[{ n: 801 }, '', '1000', ''], [{ n: 901 }, '', '1000', ''], [{ n: 117 }, '03/12', '1100', ''], [{ n: 117 }, '27/11', '1200', ''], [{ n: 3125 }, '', '1000', ''], [{ n: 418 }, '', '1000', ''], [{ n: 556 }, '', '1000', '']])]);
eq((await questions()).length, 1, 'mise bas et ordre des lignes se contredisent : pas de proposition'); await choisir('#ic-q-controle', 'C2'); await clic('#ic-continuer'); eq((await pourquoi()).length, 2, '… les deux lignes vont à vérifier');

// ---------- 3. Fichier corrigé : une seule question, rien sans réponse ----------
await troupeau(T0, { c1: { 418: 1000, 556: 1100, 601: 1200, 605: 1300 } });
const corrige = csv([['N° brebis', 'C1 du 12/02/2027 traite (mL)', 'Code'], ['418', '1000', ''], ['556', '1150', ''], ['601', '', ''], ['605', '1300', '08'], ['3125', '900', '']]);
await deposer(['corrige.csv', corrige]);
const diff = async () => (await p.$$eval('.imp-diff tbody tr', l => l.map(t => [...t.cells].map(c => c.innerText.replace(/\s/g, ' '))))).sort((x, y) => x[0].localeCompare(y[0]));
eq(await titre(), 'Contrôle laitier n° 1 du 12/02/2027 · campagne 2027', 'date lue dans le titre de la colonne : aucune question');
eq(await diff(), [['556', 'C1', '1 100 mL', '1 150 mL'], ['601', 'C1', '1 200 mL', 'rien'], ['605', 'C1', '1 300 mL', '1 300 mL · 08 · Mammite']], 'les différences, case vidée comprise');
const avantCorrige = await base(); await clic('#ic-enregistrer');
check(/« Remplacer » ou « Garder Ovilog »/.test(await texte('#ic-message')) && await base() === avantCorrige, 'sans réponse : rien d\'enregistré');
await clic('.ic-deja[data-v="ovilog"]'); await clic('#ic-enregistrer');
eq(await p.evaluate(() => DB.brebis.flatMap(x => x.controleLaitier.map(c => [x.numeroCourtTravailSieol, c.quantite, c.anomalie]))), [['418', 1000, null], ['556', 1100, null], ['601', 1200, null], ['605', 1300, null], ['3125', 900, null]], 'Garder Ovilog : seule la brebis nouvelle est ajoutée');
await deposer(['corrige.csv', corrige]); await clic('.ic-deja[data-v="fichier"]'); await clic('#ic-enregistrer');
eq(await p.evaluate(() => DB.brebis.flatMap(x => x.controleLaitier.map(c => [x.numeroCourtTravailSieol, c.quantite, c.anomalie]))), [['418', 1000, null], ['556', 1150, null], ['605', 1300, 8], ['3125', 900, null]], 'Remplacer : le fichier corrigé, case vidée comprise');
await deposer(['corrige.csv', corrige]); check(!(await est('#ic-deja')), 'même fichier une 2e fois : aucune question'); await clic('#ic-annuler');
// un autre appareil enregistre pendant l'aperçu : relu, montré de nouveau, rien d'écrasé
await deposer(['corrige.csv', corrige]); await p.evaluate(() => { DB.brebis.find(x => x.numeroCourtTravailSieol === '418').controleLaitier[0].quantite = 1111; saveData(DB); }); await clic('#ic-enregistrer');
check(/viennent de changer/.test(await texte('#message-charte')) && (await diff()).length === 1 && await p.evaluate(() => DB.brebis.find(x => x.numeroCourtTravailSieol === '418').controleLaitier[0].quantite) === 1111, 'donnée reçue pendant l\'aperçu : jamais écrasée sans question');

// ---------- 4. Cahier et résumé ensemble, plusieurs contrôles, contrôle décoché ----------
const F = n => FICHIERS.find(x => x.n === n), T36 = TROUPEAU.map(t => [t[0], t[1], t[3]]);
await troupeau(T36); await deposer(['cahier.csv', F('1').f[0]]); eq(await questions(), ['Quelles sont les dates des contrôles ?'], 'cahier seul : les dates'); await clic('#ic-continuer'); check(/Tapez la date/.test(await texte('#ic-message')), 'date vide : dit, jamais inventée');
await clic('#ic-ajouter'); await p.setInputFiles('#depot-fichier', { name: 'resume.csv', mimeType: 'text/csv', buffer: Buffer.from(F('23b').f[0]) }); await p.waitForTimeout(120);
check(/n° 1 du 12\/02\/2027 · n° 2 du 26\/03\/2027 · n° 3 du 14\/05\/2027/.test(await titre()) && /1,45 L/.test(await texte('.pc-kpis')), 'résumé ajouté : dates reprises, lait par jour du résumé, plus de question : ' + await titre());
await clic('.ic-controle[data-n="2"]'); await clic('#ic-enregistrer');
eq(await p.evaluate(() => [[...new Set(DB.brebis.flatMap(x => x.controleLaitier.map(c => c.controle)))].sort(), DB.resumeControleLaitier.map(r => [r.controle, r.date, r.laitTroupeau]), DB.aVerifier.map(x => x.controles.map(c => c.n))]), [[1, 3], [[1, '2027-02-12', 2277], [3, '2027-05-14', 1450]], [[1, 3], [1, 3]]], 'contrôle décoché : ni lait, ni résumé, ni ligne à vérifier');

// ---------- 5. Lait par jour refusé, fichiers qui n'ont rien à faire là ----------
await troupeau(T36); const vierge = await base();
await deposer(['jour.csv', F('21b').f[0]]); eq(await p.textContent('#ic-refus span'), 'Ce fichier donne le lait par jour. Demandez le lait à la traite au technicien, ou tapez le résumé.', 'lait par jour : message exact'); check(!(await est('#ic-enregistrer')) && await est('#ic-papier'), 'rien à enregistrer, bouton pour taper le résumé');
await deposer(['jour.csv', F('21c').f[0]], ['resume.csv', F('21c').f[1]]); eq(await questions(), ['Le total ressemble au lait par jour, pas au lait de la traite. Ce lait, c\'est :'], 'le total du résumé parle : une question'); await clic('#ic-continuer'); check(await est('#ic-resume-seul'), 'avec un résumé : le résumé seul'); await clic('#ic-resume-seul'); eq(await titre(), 'Résumés n° 1 du 12/02/2027 · n° 2 du 26/03/2027 · n° 3 du 14/05/2027 · campagne 2027', 'résumé seul');
await deposer(['21.csv', F('21').f[0]]); eq(await questions(), ['Quelles sont les dates des contrôles ?'], 'titres « traite » et « jour » : pas de question sur le lait');
await deposer(['bilan.csv', F('26').f[0]]); check(/^C'est un Bilan brebis/.test(await titre()) && await est('#ic-ouvrir'), 'Bilan brebis : dit, et son écran');
await deposer(['facture.csv', F('33').f[0]]); eq(await titre(), 'Ovilog ne reconnaît pas ce fichier', 'facture');
await p.evaluate(() => { document.querySelectorAll('.modal-overlay').forEach(x => x.remove()); ouvrirDepotControle(false); }); await p.setInputFiles('#depot-fichier', { name: 'x.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 abc') }); await p.waitForTimeout(100); check(/PDF/.test(await texte('#depot-message')), 'PDF : dit dans la fenêtre');
await deposer(['autre.csv', csv([['N° brebis', 'C1 du 12/02/2027 traite (mL)'], ['9001', '1000'], ['9002', '1100'], ['9003', '1200']])]); check(/Aucune brebis de ce fichier n'est dans Ovilog/.test(await texte('#ic-aucune')) && !(await est('#ic-enregistrer')), 'fichier d\'un autre élevage : rien à enregistrer, rien gardé');
eq(await base(), vierge, 'aucun de ces fichiers n\'a rien écrit');

// ---------- 6. Le papier ----------
await troupeau(T36); const avantPapier = await base(); await clic('#btn-cl-importer'); await clic('#depot-papier'); eq(await p.inputValue('#pp-n'), '1', 'contrôle suivant proposé');
const papier = async o => { for (const [k, v] of Object.entries(o)) await p.fill('#pp-' + k, v); };
await clic('#pp-enregistrer'); check(/Tapez la date/.test(await texte('#ic-message')), 'date obligatoire');
await papier({ date: '2027-05-14', nbAnt: '2', litAnt: '2,68', nbAdu: '9' }); await clic('#pp-enregistrer'); check(/Il manque le lait des adultes/.test(await texte('#ic-message')), 'un nombre sans son lait : dit');
await papier({ n: '3', litAdu: '1348' }); await clic('#pp-enregistrer'); check(/par brebis à la traite : vérifiez les litres/.test(await texte('#message-charte, #question-charte')), 'virgule oubliée : dit'); await clic('#qc-non'); await papier({ litAdu: '13,48' }); check(/11 brebis 16,16 L 1 469 mL à la traite/.test(await texte('#pp-total')), 'total calculé : ' + await texte('#pp-total')); await clic('#pp-enregistrer');
eq(await p.evaluate(() => DB.resumeControleLaitier), [{ campagne: 2026, controle: 3, date: '2027-05-14', nbBrebis: 11, nbAntenaises: 2, nbAdultes: 9, laitControle: 16.16, litresAntenaises: 2.68, litresAdultes: 13.48, source: 'papier' }], 'résumé du papier : litres de la traite à part, jamais pris pour du lait par jour');
check(await p.evaluate(() => !serieControlesTerminee() && moyennesTroupeauControle(2026)[3].mlJour === null) && /papier · 11 brebis/.test(await texte()), 'pas de lait par brebis : la série n\'est pas finie ; pas de lait par jour inventé ; source dite');
await p.evaluate(() => annulerJournalImport(lireJournalImport())); await p.waitForTimeout(80); eq(JSON.parse(await base())[0], JSON.parse(avantPapier)[0], 'Annuler le papier = comme avant');

// ---------- 7. Rien ne plante, sur les 36 fichiers en bazar ----------
for (const f of FICHIERS.filter(x => !['19', '36'].includes(x.n))) { await troupeau(TROUPEAU.filter(t => !((f.ctx || {}).sans || []).includes(t[1])).map(t => [t[0], t[1], t[3]])); await deposer(...(f.separes ? f.f.slice(0, 1) : f.f).map((x, i) => [i + (x[0] === 0x50 ? '.xlsx' : '.csv'), x])); check(await est('#app .imp-titre'), f.cas + ' : un écran clair'); check(!/\b(batterie|signature|undefined|null|NaN|EID)\b/.test(await texte()) && !/\blots?\b/i.test(await texte()), f.cas + ' : mots simples : ' + await texte()); }
eq([err, boites], [[], []], 'aucune erreur, aucune boîte du système');
await b.close(); console.log('test_import_controle_laitier : OK');
