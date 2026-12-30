/* IMPORTER DES ANIMAUX (lot D, 30/12/2026 ; PC, et le fichier de la première configuration au téléphone) : une liste d'animaux, quel que soit le fichier.
   Paramètres › Imports : trois situations (document du technicien, démarrer, acheter), la 2e cachée après la première campagne. Le document déposé ouvre le bon écran.
   Troupeau de départ = « Inventaire de départ », jamais une entrée ; achat = « achetée », date d'achat. Boucle de la campagne : UNE question. Jamais une ligne perdue : n° incomplet =
   à corriger ; déjà dans Ovilog = case vide complétée, valeur différente gardée et dite ; au registre, agneau : dit. Zéros perdus : une question. Annuler = données exactes d'avant.
   Jeu SYNTHÉTIQUE. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { xlsx } from './lib/classeur.mjs';
import { GENEALOGIE, CAHIER, CELLULES } from './lib/fichiers_import.mjs';
const check = (c, m) => { if (!c) throw new Error('FAIL: ' + m); };
const eq = (a, b, m) => check(JSON.stringify(a) === JSON.stringify(b), m + ' : ' + JSON.stringify(a) + ' au lieu de ' + JSON.stringify(b));
const nav = await chromium.launch(LAUNCH), ctx = await nav.newContext({ viewport: { width: 1400, height: 1000 } }), err = [];
await ctx.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
const p = await ctx.newPage(); await p.clock.setFixedTime(new Date('2026-12-30T09:00:00'));
p.on('pageerror', e => err.push(e.message)); p.on('dialog', d => { err.push('boîte : ' + d.message()); d.accept(); });
await p.goto(URL_APP, { waitUntil: 'load' }); await p.waitForTimeout(200);
// Élevage 000456, campagne 2027 (début 01/08/2026). premiere = pas encore de changement de campagne
const depart = (premiere, brebis = [], plus = {}) => p.evaluate(([premiere, brebis, plus]) => {
  document.querySelectorAll('.modal-overlay, .sup-snack, .sheet-overlay').forEach(x => x.remove()); localStorage.removeItem('ovilog_journal_import'); localStorage.removeItem('ovilog_derniers_imports');
  DB = migrateData({}); DB.campagneDebut = 2026; DB.campagneDateDebut = '2026-08-01'; DB.campagneDateFin = '2027-07-31'; if (!premiere) { DB.campagneInitialisee = true; DB.campagneDateDemarrage = '2026-08-01'; }
  DB.exploitation = Object.assign(DB.exploitation || {}, { nom: 'Élevage du Test', typeSuivi: 'cls', indicatifMarquage: '000456', campagneMoisDebut: 8, campagneJourDebut: 1 });
  DB.brebis = brebis.map(([onze, t, o], i) => Object.assign({ id: 'b' + i, eid: '2500' + onze, numeroCourtTravailSieol: t || null, numeroLongTravailSieol: null, statut: 'active', createdAt: 1, dateEntree: null, pere: '', mere: '', echographies: [], sanitaire: [], notes: [], mouvements: [], modesRepro: [], agnelages: [], controleLaitier: [] }, o));
  Object.assign(DB, plus); importAnimaux = null; numerosTravailEtat = null; saveData(DB); parametresTab = 'imports'; render('parametres');
}, [premiere, brebis, plus]);
let dernier = 0;
const clic = async s => { await p.waitForTimeout(Math.max(0, 850 - (Date.now() - dernier))); await p.click(s); dernier = Date.now(); await p.waitForTimeout(80); };
const fichier = (nom, x) => ({ name: nom, mimeType: 'application/octet-stream', buffer: Buffer.from(typeof x === 'string' ? x : xlsx([{ nom: 'Feuil1', lignes: x }])) });
const deposer = async (mode, cat, f) => { await p.evaluate(([m, c]) => { document.getElementById('depot-animaux')?.remove(); ouvrirDepotAnimaux(m, c); }, [mode, cat]); await p.setInputFiles('#da-fichier', f); await p.waitForFunction(() => currentView === 'import-animaux' || document.querySelector('#da-message .msg-charte')); await p.waitForTimeout(80); };
const technicien = async f => { await p.setInputFiles('#pi-fichier', f); await p.waitForFunction(() => currentView !== 'parametres' || document.querySelector('#pi-message .msg-charte')); await p.waitForTimeout(150); };
const texte = s => p.$eval(s || '#app', e => e.innerText.replace(/\s+/g, ' ').trim()), est = async s => !!(await p.$(s)), vue = () => p.evaluate(() => currentView);
const questions = () => p.$$eval('#ia-questions .imp-q', l => l.map(e => e.textContent)), cochees = () => p.$$eval('.ia-choix.selected b', l => l.map(e => e.textContent));
const base = () => p.evaluate(() => { const c = JSON.parse(JSON.stringify(DB)); delete c.produitsInfo; return JSON.stringify([c.brebis, c.beliers, c.agnelles, c.acheteurs]); });
const N = l => l.map(x => [x]);

// ---------- 1. Paramètres › Imports : trois situations ----------
await depart(true);
eq(await p.$$eval('#imp-technicien .imp-titre, .imp-situations .imp-titre2', l => l.map(e => e.textContent)), ['J\'ai reçu un document du technicien', 'Je démarre avec mon troupeau', 'J\'ai acheté des animaux'], 'trois situations');
eq(await p.$eval('#imp-autres', e => e.open), false, 'modèles Excel repliés dans « Autres façons »');
await clic('#pi-depart-biper'); check(/Ouvrez Ovilog sur votre téléphone, avec le même compte.*Brebis.*« Biper mon troupeau »/.test(await texte('#message-charte')), 'biper : le PC renvoie au téléphone');
await depart(false); check(!(await est('#imp-depart')) && await est('#imp-achat'), '« Je démarre » caché après la première campagne');

// ---------- 2. Démarrer : liste de n° officiels sans titres connus, une boucle de la campagne ----------
await depart(true); const avant = await base();
await deposer('depart', null, fichier('troupeau.xlsx', [['Boucle officielle'], ...N(['FR 000456 51056', '00045662001', '250000045680008', '00078921140', '00045670003'])]));
eq(await questions(), ['Ce sont :'], 'démarrer : une question'); eq(await cochees(), ['Des brebis'], 'brebis proposées');
await clic('#ia-continuer');
eq(await questions(), ['Une a une boucle de cette campagne (FR 000456 70003). C\'est :'], 'boucle de la campagne : une question'); eq(await cochees(), ['Une agnelle'], 'agnelle proposée');
await clic('#ia-continuer');
eq(await p.textContent('#app .imp-titre'), '4 brebis, 1 agnelle · troupeau de départ', 'aperçu');
check((await texte('#ia-avis')).includes('présents depuis le début de la campagne (01/08/2026)'), 'présents depuis le début de la campagne : dit');
eq(await base(), avant, 'rien d\'écrit avant « Enregistrer »');
await clic('#ia-enregistrer');
eq(await p.evaluate(() => [DB.brebis.map(b => b.eid), DB.agnelles.map(a => a.eid), DB.brebis.every(b => b.dateEntree === null && b.mouvements.length === 1 && b.mouvements[0].motifEntree === 'inventaire' && b.mouvements[0].dateInconnue), motifEntree(DB.brebis[0].mouvements[0], DB.brebis[0]), DB.agnelles[0].origine]),
  [['250000045651056', '250000045662001', '250000045680008', '250000078921140'], ['250000045670003'], true, 'Inventaire de départ', 'née'], 'fiches créées, inventaire de départ');
eq(await vue(), 'numeros-travail', 'puis les n° de travail');
await p.click('.sup-snack button'); await p.waitForTimeout(200); eq(await base(), avant, 'Annuler : données exactes d\'avant');

// ---------- 3. Acheter : généalogie du vendeur déposée comme « document du technicien » ----------
await depart(false, [['00078930121', '3121']]);
await technicien(fichier('genealogie.xlsx', GENEALOGIE));
eq([await vue(), await questions(), await cochees()], ['import-animaux', ['Ce sont :'], ['Des agnelles']], 'généalogie reconnue, agnelles proposées');
await clic('#ia-continuer');
eq(await p.textContent('#app .imp-titre'), '3 agnelles · achat', '3 agnelles');
eq(await p.inputValue('#ia-date'), '2026-12-30', 'date d\'achat du jour'); check(!(await est('#ia-vendeur')), 'vendeur : seulement avec la notification');
check(/le père \(avec son code IA\) et la mère\. Pas gardée : la race\..*3 dates de naissance gardées/.test(await texte('#ia-avis')), 'ce qui est gardé et ce qui ne l\'est pas : dit');
await p.fill('#ia-date', '2026-12-12'); await clic('#ia-enregistrer');
eq(await p.evaluate(() => DB.agnelles.map(a => [a.eid, a.origine, a.dateEntree, onzeChiffres(a.pere), onzeChiffres(a.mere), motifEntree(a.mouvements[0], a), a.mouvements[0].date])),
  [['250000078971011', 'achetée', '2026-12-12', '00099940518', '00078920015', 'Achat', '2026-12-12'], ['250000078971012', 'achetée', '2026-12-12', '00099940518', '00078930121', 'Achat', '2026-12-12'], ['250000078971013', 'achetée', '2026-12-12', '00099940518', '00078940033', 'Achat', '2026-12-12']], 'agnelles achetées, parents repris');
eq(await vue(), 'agnelles-inventaire', 'retour sur la liste des agnelles');
eq(await p.evaluate(() => [DB.agnelles[0].pereIa.pereCourt, DB.agnelles[0].pereIa.pereNumero, /Père \(IA\)/.test(genealogieNaissanceHtml(DB.agnelles[0], null, null, null))]), ['40518', '00099940518', true], 'code IA du père gardé et montré');
// simple liste d'animaux tous déjà là (hors généalogie) : aucune question
await p.evaluate(() => { parametresTab = 'imports'; render('parametres'); }); await technicien(fichier('liste.xlsx', [['N° officiel', "Date d'entrée"], ['FR 000789 71011', '10/12/2026'], ['FR 000789 30121', '12/11/2023']]));
eq([await vue(), await questions(), await p.textContent('#app .imp-titre')], ['import-animaux', [], 'Animaux déjà dans Ovilog'], 'tous déjà là : aucune question (jamais « 0 animal n\'est pas dans Ovilog »)');
// généalogie d'animaux déjà là : fiches complétées, rien de créé ; mélangée ou avec notre indicatif : la question
const GEN = l => [GENEALOGIE[0]].concat(l.map(n => ['FR' + n, '', '010', '08/11/2023', 'FR00099940518', '40518', 'FR00045680020', '820', '000456', '']));
await depart(false, [['00045641018', '418'], ['00045641020', '420', { pere: '00099911111' }]]); let av = await base(); await technicien(fichier('g.xlsx', GEN(['00045641018', '00045641020'])));
eq([await p.textContent('#app .imp-titre'), await p.textContent('#ia-enregistrer')], ['Généalogie', 'Compléter les 2 fiches'], 'toutes connues : complétées, sans question'); check(/déjà un autre père/.test(await texte('#ia-avis')), 'autre père : gardé, dit'); await clic('#ia-enregistrer');
eq(await p.evaluate(() => DB.brebis.map(b => [onzeChiffres(b.pere), b.mere && onzeChiffres(b.mere), b.pereIa ? b.pereIa.pereCourt : null])), [['00099940518', '00045680020', '40518'], ['00099911111', '00045680020', null]], 'père, mère, code IA complétés');
await p.click('.sup-snack button'); await p.waitForTimeout(200); eq(await base(), av, 'Annuler : exact');
await p.evaluate(() => { document.querySelectorAll('.modal-overlay, .sup-snack, .sheet-overlay').forEach(x => x.remove()); parametresTab = 'imports'; render('parametres'); });
await technicien(fichier('g.xlsx', GEN(['00045641018', '00045641077']))); eq([await questions(), await cochees()], [['1 animal n\'est pas dans Ovilog. Vous l\'avez acheté ?', 'Et ce sont :'], ['Des agnelles']], 'inconnu avec notre indicatif : demandé, rien de coché');
await p.click('.ia-choix[data-v="completer"]'); await clic('#ia-continuer'); check(/1 n° du fichier n'est pas dans Ovilog, laissé de côté/.test(await texte('#ia-avis')), 'non : laissé de côté, dit'); eq(await p.evaluate(() => DB.agnelles.length + DB.brebis.length), 2, 'rien de créé');
// date d'achat future : une question ; vidée : demandée
await depart(false); await deposer('achat', 'belier', fichier('b.csv', 'N° officiel;N° de travail\r\n00099910001;B1\r\n00099910002;\r\n'));
if (await est('#ia-questions')) await clic('#ia-continuer');
eq(await p.textContent('#app .imp-titre'), '2 béliers · achat', 'béliers depuis la liste Béliers : aucune question de catégorie');
await p.fill('#ia-date', ''); await clic('#ia-enregistrer'); check((await texte('#ia-message')).includes('Mettez la date d\'achat'), 'date vide : demandée');
await p.fill('#ia-date', '2027-02-01'); await clic('#ia-enregistrer'); check((await texte('#question-charte')).includes('dans le futur'), 'date future : question');
await p.waitForTimeout(850); await p.click('#qc-non'); eq(await p.evaluate(() => DB.beliers.length), 0, 'corriger la date : rien d\'écrit');

// colonnes que l'écran ne reprend pas : dites, jamais perdues en silence
for (const [l, dit] of [[[['N° officiel', 'Provenance', 'Date'], ['00078971001', 'Ferme Z', '12/12/2026']], 'Provenance, Date'], [[['Boucle de l\'animal', 'Poids'], ['00078971001', '31']], 'Poids'], [[['00078971001', '31'], ['00078971002', '32']], 'colonne 2']]) {
  await depart(false); await deposer('achat', 'agnelle', fichier('v.xlsx', l)); if (await est('#ia-questions')) await clic('#ia-continuer');
  check((await texte('#ia-avis')).includes('Pas repris du fichier : ' + dit + '.'), 'colonne non reprise : dite (' + dit + ') : ' + await texte());
}

// ---------- 4. Coller : n° incomplets, doubles, déjà connus ----------
await depart(false, [['00045651056', '556'], ['00045641018', '418', { statut: 'vendue', mouvements: [{ id: 'm', type: 'Vente', date: '2026-10-01' }] }]]);
await clic('#pi-achat-coller'); await clic('#ia-suite'); check((await texte('#ia-message')).includes('au moins un n°'), 'rien collé : dit');
await p.fill('#ia-texte', 'FR 000789 41001\n000789 41002 ; 00078941001\n21140\n<b>bonjour</b>\n00045651056\n00045641018\n78961234'); await clic('#ia-suite');
eq(await questions(), ['Ce sont :', 'Des chiffres manquent au début des n°. « 78961234 », c\'est FR 000789 61234 ?'], 'coller : questions'); eq(await cochees(), ['Oui'], 'achat : la catégorie n\'est pas devinée');
await clic('#ia-continuer'); check((await texte('#ia-message')).includes('Il manque une réponse'), 'sans réponse : dit');
await p.click('.ia-choix[data-v="brebis"]'); await clic('#ia-continuer');
eq(await p.textContent('#app .imp-titre'), '3 brebis · achat', '3 nouvelles'); eq(await p.$$eval('#ia-corriger .ia-n b', l => l.map(e => e.textContent)), ['21140', '<b>bonjour</b>'], 'à corriger : montrées, texte échappé');
eq(await p.$$eval('.ia-tuiles .brd-kpi-v', l => l.map(e => e.textContent)), ['3', '2', '2'], 'tuiles');
check((await texte('#ia-avis')).includes('FR 000789 41001 est écrit deux fois : une seule fiche.'), 'double : dit');
await p.fill('.ia-champ >> nth=0', '21140'); await clic('.ia-valider >> nth=0'); check((await texte('#ia-corriger')).includes('en entier : FR et 11 chiffres'), 'n° court refusé');
await p.fill('.ia-champ >> nth=0', 'FR 000789 21140'); await clic('.ia-valider >> nth=0'); eq(await p.textContent('#app .imp-titre'), '4 brebis · achat', 'n° corrigé');
await clic('#ia-pasca'); eq(await p.inputValue('#ia-texte'), 'FR 000789 41001\n000789 41002 ; 00078941001\n21140\n<b>bonjour</b>\n00045651056\n00045641018\n78961234', '« Ce n\'est pas ça » : le texte collé reste');
await clic('#ia-annuler'); eq([await vue(), await p.evaluate(() => DB.brebis.length)], ['parametres', 2], 'Annuler : rien');

// ---------- 5. Déjà dans Ovilog : cases vides complétées, valeur différente gardée ----------
await depart(false, [['00045651056', null], ['00045641018', '418'], ['00045680008', '808', { mere: '00045611111' }]]);
await technicien(fichier('n.xlsx', [['N° officiel', 'N° de travail'], ['FR00045651056', '556'], ['FR00045641018', '999'], ['FR00045680008', '808'], ['FR00045699999', '999']]));
eq(await p.textContent('#app .imp-titre'), 'N° de travail', 'liste des n° de travail reconnue, sans question');
const T5 = await texte('#ia-avis'); check(/1 animal a déjà un autre père.*rien n'est changé \(418\)/.test(T5) && /1 n° du fichier n'est pas dans Ovilog.*FR 000456 99999/.test(T5), 'différent et inconnu : dits (' + T5 + ')');
await clic('#ia-enregistrer'); eq(await p.evaluate(() => DB.brebis.map(b => [b.numeroCourtTravailSieol, b.numeroLongTravailSieol])), [['556', '250056'], ['418', null], ['808', '180008']], 'seule la case vide est remplie');

// ---------- 6. Zéro perdu du n° de travail, modèle Ovilog à trois feuilles, sauts de lignes ----------
await depart(true); await deposer('depart', 'brebis', fichier('z.xlsx', [['N° officiel', 'N° de travail'], ['00045601034', 34], ['00045651056', 556]]));
eq(await questions(), ['Ce fichier a perdu le 0 du début des n° de travail. La brebis FR 000456 01034, c\'est 034 ?'], 'zéro perdu : une question'); await clic('#ia-continuer'); await clic('#ia-enregistrer');
eq(await p.evaluate(() => DB.brebis.map(b => b.numeroCourtTravailSieol)), ['034', '556'], 'zéro rendu');
await depart(true); const f6 = Buffer.from(xlsx([['Brebis', ['00045651057', '00045651058']], ['Béliers', ['00045631001']], ['Agnelles', ['00045671001']]].map(([nom, l]) => ({ nom, lignes: [['Origine', 'N° officiel (ou EID)', 'Date d\'entrée'], ...l.map(x => ['achetée', x, '05/09/2025'])] }))));
await technicien({ name: 'modele.xlsx', mimeType: 'application/octet-stream', buffer: f6 });
eq([await questions(), await cochees()], [['Ces animaux sont :'], []], 'première campagne : départ ou achat, aucune réponse d\'office');
await p.click('.ia-choix[data-v="depart"]'); await clic('#ia-continuer'); eq(await p.textContent('#app .imp-titre'), '2 brebis, 1 bélier, 1 agnelle · troupeau de départ', 'trois feuilles : catégories du fichier'); await clic('#ia-enregistrer');
eq(await p.evaluate(() => [DB.brebis.length, DB.beliers.length, DB.agnelles.length, DB.brebis[0].dateEntree, DB.brebis[0].mouvements[0].motifEntree]), [2, 1, 1, '2025-09-05', 'inventaire'], 'date du fichier gardée');

// ---------- 7. Le document du technicien ouvre le bon écran, le fichier déjà pris ----------
await depart(false, [['00045680047', '847']]);
for (const [nom, lignes, v] of [['cahier', CAHIER, 'import-controle-laitier'], ['cellules', CELLULES, 'import-document']]) { await p.evaluate(() => { parametresTab = 'imports'; render('parametres'); }); await technicien(fichier(nom + '.xlsx', lignes)); eq(await vue(), v, nom + ' : bon écran'); }
await p.evaluate(() => { parametresTab = 'imports'; render('parametres'); });
await technicien({ name: 'x.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.from('pas un classeur') }); check(await est('#pi-message .msg-charte') || await vue() !== 'parametres', 'fichier illisible : dit');
await deposer('achat', null, fichier('cahier.xlsx', CAHIER)); check((await texte()).includes('C\'est un contrôle laitier') && await est('#ia-ouvrir'), 'contrôle laitier déposé comme achat : dit'); await clic('#ia-ouvrir'); await p.waitForTimeout(200); eq(await vue(), 'import-controle-laitier', 'et ouvert');

// ---------- 8. Boutons des listes ----------
for (const [v, t] of [['list', 'J\'ai acheté des brebis'], ['beliers', 'J\'ai acheté des béliers'], ['agnelles-inventaire', 'J\'ai acheté des agnelles']]) { await p.evaluate(v => render(v), v); await clic('[data-ajout="importer"]'); eq(await p.textContent('#depot-animaux-titre'), t, 'bouton Importer · ' + v); await clic('#da-fermer'); }
eq(err, [], 'erreurs JavaScript');
await nav.close(); console.log('test_import_animaux : TOUT VERT');
