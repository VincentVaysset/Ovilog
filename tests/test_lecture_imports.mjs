/* LECTURE COMMUNE DES IMPORTS (lot A, 29/12/2026) : lireFichierImport + analyserImport sur les 36 fichiers « en bazar » de l'éleveur (lib/fichiers_import.mjs) et sur des
   cas plus durs. Règle : même résultat que la référence, ou une question, ou un message ; jamais une erreur en silence. Le résultat attendu est calculé ici d'après
   les tables d'origine. Vérifie aussi que la lecture ne touche à rien (DB, stockage de l'appareil, écran) et que l'ancien lecteur donne le même résultat sur les fichiers
   de référence. OVILOG_RAPPORT=1 : écrit le résultat de chaque fichier. Échoue avec le code d'avant (fonctions absentes). */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { xlsx } from './lib/classeur.mjs';
import { FICHIERS, TROUPEAU, CAHIER, RESUME, BILAN, GENEALOGIE, CELLULES, csv, grandCahier } from './lib/fichiers_import.mjs';
const check = (c, m) => { if (!c) throw new Error('FAIL: ' + m); };
const eq = (a, b, m) => check(JSON.stringify(a) === JSON.stringify(b), m + ' : ' + JSON.stringify(a) + ' au lieu de ' + JSON.stringify(b));
const b = await chromium.launch(LAUNCH), p = await (await b.newContext({ viewport: { width: 1500, height: 1000 } })).newPage(), err = [];
p.on('pageerror', e => err.push(e.message));
await p.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test' }; });
await p.goto(URL_APP, { waitUntil: 'load' }); await p.waitForTimeout(200);
const fiches = (o = {}) => TROUPEAU.filter(t => !(o.sans || []).includes(t[1])).concat(o.plus || []).map((t, i) => ({ id: 'b' + i, eid: '2500' + t[1], numeroCourtTravailSieol: t[0], numeroLongTravailSieol: t[2], statut: 'active', createdAt: 1, agnelages: t[3] ? [{ id: 'a' + i, date: t[3], lambs: [], campagne: 2026 }] : [], echographies: [], sanitaire: [], notes: [], modesRepro: [], controleLaitier: [], mouvements: [] }));
await p.evaluate(F => { DB.campagneDebut = 2026; DB.campagneInitialisee = true; DB.exploitation = Object.assign(DB.exploitation || {}, { nom: 'GAEC du Test', typeSuivi: 'cls', indicatifMarquage: '000456' }); DB.brebis = F; DB.lactationModele = []; DB.bilanLactation = []; DB.resumeControleLaitier = []; saveData(DB); render('parametres'); }, fiches());
const etat = () => p.evaluate(() => JSON.stringify([DB, Object.assign({}, localStorage), document.getElementById('app').innerHTML]));
const avant = await etat();
const lire = (contenus, o = {}) => p.evaluate(async ([C, F, o]) => {
  const L = []; for (const x of C) L.push(await lireFichierImport(new Uint8Array(x).buffer));
  const f = { type: L[0].type, message: L[0].message, feuilles: L.flatMap(z => z.feuilles) }, ctx = { brebis: F, indicatif: '000456', campagne: 2026, attendu: o.attendu, resumes: o.resumes };
  const t = performance.now(); let R = analyserImport(f, ctx);
  if (o.reponse) { const sig = R.documents[0].signature; R = analyserImport(f, Object.assign(ctx, { reponses: { [sig]: o.reponse } })); }
  return Object.assign(R, { type: f.type, ms: performance.now() - t });
}, [contenus.map(x => [...x]), o.grand ? grandCahier(400).troupeau.map((t, i) => ({ id: 'g' + i, eid: t.eid, numeroCourtTravailSieol: t.court, statut: 'active' })) : o.fiches || fiches(o), Object.assign({}, o, { fiches: null })]);

// ---- résultats attendus, d'après les tables
const H = CAHIER[0], nombre = x => (x === '' || x === undefined ? null : Number(x.replace(',', '.')));
const iso = (jm, an) => (jm ? (an || (Number(jm.slice(3, 5)) >= 10 ? 2026 : 2027)) + '-' + jm.slice(3, 5) + '-' + jm.slice(0, 2) : null);
const cahier = (o = {}) => CAHIER.slice(1).map((r, i) => { const v = k => r[H.indexOf(k)], c = {}; [1, 2, 3].forEach(n => { const ml = nombre(v(`ctl${n}_ml`)) || null, code = nombre(v(`ctl${n}_anomalie`)); if (ml !== null || code !== null) c[n] = [ml, code]; }); return Object.assign({ n: (o.cle || (x => x[0]))(TROUPEAU[i]), c }, o.mb ? { mb: iso(v('date_mise_bas')) } : {}, o.lact ? { lact: nombre(v('num_lactation')) } : {}); });
const lu = (d, o = {}) => d.lignes.map(l => Object.assign({ n: o.court ? TROUPEAU.find(t => t[1] === l.numero)[0] : l.numero, c: Object.fromEntries(Object.keys(l.controles).map(k => [k, [l.controles[k].ml, l.controles[k].code]])) }, o.mb ? { mb: l.dateMiseBas } : {}, o.lact ? { lact: l.numLactation } : {}));
const R0 = RESUME[0], resume = () => RESUME.slice(1).map(r => { const v = k => nombre(r[R0.indexOf(k)]); return [v('num_controle'), r[1].split('/').reverse().join('-'), v('lait_total'), v('lait_controle'), v('nb_brebis'), v('coef_ac'), v('nb_antenaises'), v('nb_adultes'), v('somme_prod_antenaises_l'), v('somme_prod_adultes_l'), v('somme_prod_troupeau_l'), v('moy_traite_antenaises_ml'), v('moy_traite_troupeau_ml'), v('moy_jour_antenaises_ml'), v('moy_jour_adultes_ml'), v('moy_jour_troupeau_ml'), [1, 2, 3, 4, 5, 6, 7, 8, 9, 11].map(x => ['ant', 'adu', 'troupeau'].map(g => v(`ano${x}_${g}`)))]; });
const luResume = d => d.lignes.map(e => [e.controle, e.date, e.laitTotal, e.laitControle, e.nbBrebis, e.coefAc, e.nbAntenaises, e.nbAdultes, e.litresAntenaises, e.litresAdultes, e.litresTroupeau, e.moyTraiteAntenaises, e.moyTraiteTroupeau, e.laitAntenaises, e.laitAdultes, e.laitTroupeau, [1, 2, 3, 4, 5, 6, 7, 8, 9, 11].map(x => [e.anomalies[x].ant, e.anomalies[x].adu, e.anomalies[x].troupeau])]);
const bilan = () => BILAN.slice(1).map(r => [r[0], nombre(r[1]), nombre(r[3]), iso(r[4]), nombre(r[8]), nombre(r[9]), nombre(r[11])]), luBilan = d => d.lignes.map(l => [l.numero, l.numLactation, l.anoRepro, l.dateMiseBas, l.lactTotale, l.dureeTraite, l.classe]);
const genealogie = () => GENEALOGIE.slice(1, 4).map(r => [r[0].slice(2), r[1], iso(r[3].slice(0, 5), 2026), r[4].slice(2), r[5], r[6].slice(2)]), luGen = d => d.lignes.map(l => [l.numero, l.travail, l.naissance, l.pere, l.codeIa, l.mere]);
const Q = d => d.questions.map(q => q.cle), doc = (r, g) => r.documents.find(d => d.genre === g);
const cle = (r, c) => r.documents.flatMap(d => d.questions).find(q => q.cle === c);
const identique = (r, m, o = {}) => { const d = doc(r, 'cahier'); check(d, m + ' : cahier reconnu : ' + JSON.stringify(r.questions)); eq(lu(d, o), cahier(o), m); check(d.pret === !o.question && !d.aVerifier.length, m + ' : prêt : ' + JSON.stringify([d.questions, d.aVerifier, d.refus])); return d; };
const sansZero = l => l.map(x => Object.assign({}, x, { n: String(Number(x.n)) }));
const zerosPerdus = (r, m, o = {}) => { const d = doc(r, 'cahier'); check(d.zeros.perdus && !d.pret, m + ' : zéros perdus repérés, jamais prêt : ' + JSON.stringify(d.zeros)); return d; };

const V = {
  1: r => identique(r[0], 'référence', { mb: true, lact: true }), 2: r => identique(r[0], 'colonnes mélangées', { mb: true, lact: true }), 3: r => identique(r[0], 'titres supposés', { mb: true, lact: true }), 4: r => identique(r[0], 'titres en ligne 7', { mb: true, lact: true }),
  5: r => { const d = identique(r[0], 'totaux', { mb: true }); eq(d.laissees.map(x => [x.ligne, x.motif]), [[14, 'total'], [15, 'total'], [16, 'sans n°']], 'totaux laissés de côté et dits'); },
  6: r => identique(r[0], 'cases fusionnées', { mb: true, lact: true }), 7: r => eq(identique(r[0], 'colonnes en trop', { mb: true, lact: true }).ignorees, ['Âge', 'Commentaire'], 'colonnes en trop notées'),
  '8a': r => { const d = identique(r[0], 'une ligne par contrôle', { mb: true }); eq([d.dates, d.verification.verdict], [{ 1: '2027-02-12', 2: '2027-03-26', 3: '2027-05-14' }, 'traite'], 'dates et total vérifié par le résumé'); },
  '8b': r => { identique(r[0], 'sans résumé', { question: true }); eq([Q(r[0].documents[0]), cle(r[0], 'lait:sorte').propose], [['lait:sorte'], null], 'lait à la traite ou par jour : demandé, rien de proposé'); },
  9: r => r.forEach(x => identique(x, 'lait et code collés', { lact: true })),
  '10a': r => check(/litres/.test(identique(r[0], 'litres').avis.join()), 'litres : dit'), '10b': r => { identique(r[0], 'litres sans unité', { question: true }); eq(cle(r[0], 'lait:unite').propose, 'litres', 'litres : une question'); },
  11: r => identique(r[0], 'insécables et mL'), 12: r => identique(r[0], 'codes à un chiffre'),
  '13a': r => { const d = zerosPerdus(r[0], '117 et 0117'); eq(lu(d), sansZero(cahier()), 'n° laissés tels quels, rien de changé'); eq([d.zeros.seules, d.zeros.doubles.map(z => [z.ligne, z.possibles])], [[], [[4, ['0117', '117']], [5, ['0117', '117']]]], 'les deux lignes et les deux brebis'); eq(d.lignes.slice(2, 4).map(l => l.dateMiseBas), ['2026-11-27', '2026-12-03'], 'l\'indice « mise bas » est lu'); },
  '13b': r => eq(zerosPerdus(r[0], 'seule 0117').zeros.seules, [{ ligne: 4, lu: '117', possibles: ['0117'] }], 'une seule brebis possible'),
  '13c': r => identique(r[0], 'format 0000 : 0117 lu comme affiché'), '13d': r => { const d = zerosPerdus(r[0], 'format 0000 sur toute la colonne'); check(d.zerosDuFormatIgnores, 'format qui ajoute des zéros partout : ne prouve rien'); eq(lu(d), sansZero(cahier()), '0847 n\'est pas inventé'); },
  '13e': r => eq(zerosPerdus(r[0], 'CSV rouvert').zeros.doubles.length, 2, 'CSV rouvert'), '13f': r => eq(zerosPerdus(r[0], 'sans date').lignes.map(l => l.dateMiseBas), Array(12).fill(null), 'pas de date : rien d\'inventé'), '13g': r => zerosPerdus(r[0], 'rangé par n°'), '13h': r => eq(zerosPerdus(r[0], 'une seule ligne').zeros.doubles.length, 1, 'une seule ligne 117'),
  '13i': r => check(!doc(r[0], 'cahier').zeros.perdus && doc(r[0], 'cahier').pret, 'un n° à zéro dans le fichier : rien n\'est perdu'),
  '14a': r => identique(r[0], 'n° officiels', { cle: t => t[1], mb: true }), '14b': r => identique(r[0], 'n° officiels en nombres', { cle: t => t[1] }), 15: r => identique(r[0], 'EID', { cle: t => t[1], mb: true }),
  16: r => r.forEach(x => identique(x, 'séparateur', { mb: true, lact: true })), 17: r => r.forEach(x => identique(x, 'accents', { mb: true })), 18: r => identique(r[0], 'Feuil1', { mb: true, lact: true }),
  19: r => check(r[0].message === 'Ce fichier est un ancien format Excel (.xls). Enregistrez-le en .xlsx dans Excel, puis déposez-le de nouveau.' && !r[0].documents.length, 'xls : message : ' + r[0].message),
  20: r => { identique(r[0], 'sans titres', { question: true }); check(Q(r[0].documents[0]).join() === 'colonnes' && /N° : 847, 963, 0117 · C1 : 1180, 1560, 1680/.test(cle(r[0], 'colonnes').choix[0].exemples), 'sans titres : à confirmer, avec des exemples'); },
  21: r => { identique(r[0], 'deux laits', { mb: true, question: true }); const q = cle(r[0], 'lait:laquelle'); eq(q.choix.map(x => x.libelle), ['Contrôle 1 traite (mL)', 'Contrôle 1 jour (mL)'], 'deux laits : lequel ?'); },
  '21b': r => check(/^Ce fichier donne le lait par jour\. Demandez le lait à la traite au technicien, ou tapez le résumé\.$/.test(r[0].documents[0].refus) && !r[0].documents[0].pret, 'lait par jour seul : refusé'),
  '21c': r => check(cle(r[0], 'lait:sorte').propose === 'jour' && !doc(r[0], 'cahier').pret, 'lait par jour caché : vu grâce au résumé'),
  22: r => { const d = identique(r[0], 'même classeur', { mb: true }); eq(d.dates, { 1: '2027-02-12', 2: '2027-03-26', 3: '2027-05-14' }, 'dates reprises du résumé'); eq(luResume(doc(r[0], 'resume')), resume(), 'résumé du classeur'); },
  '23a': r => eq(luResume(doc(r[0], 'resume')), resume(), 'résumé papier'), '23b': r => eq(luResume(doc(r[0], 'resume')), resume(), 'résumé tourné'), 24: r => { eq(doc(r[0], 'resume').ecarts, ['C1 : brebis, 2 + 8 ne font pas 11.'], 'écart signalé'); eq(doc(r[0], 'resume').lignes[0].nbBrebis, 11, 'rien de corrigé'); },
  '25a': r => { eq(luBilan(doc(r[0], 'bilan')), bilan(), 'bilan CSV'); eq(doc(r[0], 'bilan').annonce, 12, 'nombre annoncé'); eq(doc(r[0], 'bilan').lignes[8].dateMiseBas, null, 'le 10 n\'est jamais une date'); check(r[0].documents[0].pret, 'bilan prêt'); },
  '25b': r => { eq(luBilan(doc(r[0], 'bilan')), bilan(), 'numero_officiel = n° de travail'); check(r[0].documents[0].pret, 'prêt'); }, '25c': r => eq(doc(r[0], 'bilan').refus, 'Document incomplet : 11 brebis lues sur 12 annoncées.', 'bilan incomplet'),
  26: r => eq(r[0].documents[0].questions.map(q => q.texte), ['C\'est un Bilan brebis. L\'importer ?'], 'bilan dans la fenêtre du contrôle'),
  27: r => { const d = doc(r[0], 'genealogie'); eq(luGen(d), genealogie(), 'généalogie'); eq(d.laissees.map(x => [x.ligne, x.motif]), [[7, 'en double']], 'doublon dit'); check(d.pret, 'prêt'); },
  '28a': r => { const d = doc(r[0], 'genealogie'); eq(luGen(d), genealogie(), 'dates américaines, lecture proposée'); eq(cle(r[0], 'dates:naissance').choix.map(x => x.libelle), ['11/08/2026', '08/11/2026'], 'dates américaines : une question'); check(!d.pret, 'pas prêt'); },
  '28b': r => { eq(luGen(doc(r[0], 'genealogie')), genealogie(), 'n° de jour'); check(r[0].documents[0].pret, 'prêt'); },
  29: r => { eq(doc(r[0], 'baton').lignes.map(l => l.numero), TROUPEAU.map(t => t[1]), 'bâton'); eq(r[0].documents[0].avis, ['12 bêtes bipées.'], 'bâton'); }, 30: r => { eq(doc(r[0], 'venus').lignes.map(l => [l.numero, l.complet, l.travail === '2017' ? '' : l.neeIci]), TROUPEAU.map((t, i) => [t[1], t[2], i !== 5]), 'Vénus'); eq(doc(r[0], 'venus').sorties, 2, 'sorties comptées'); },
  31: r => { eq(doc(r[0], 'cellules').lignes.map(l => [l.numero, l.echantillon, l.cellules]), CELLULES.slice(1).map(x => [x[0], x[1], Number(x[2])]), 'cellules'); eq([Q(r[0].documents[0]), cle(r[0], 'cellules:unite').propose], [['cellules:unite'], null], 'unité demandée, jamais choisie'); },
  32: r => { const d = doc(r[0], 'numeros'); eq([d.lignes.length, d.laissees.map(x => x.ligne)], [9, [2, 3, 4]], 'EID abîmés : lignes refusées'); check(/derniers chiffres de l'EID ont été perdus/.test(d.laissees[0].motif), 'motif'); },
  33: r => r.forEach(x => eq([x.documents.length, x.questions.map(q => q.texte)], [0, ['Qu\'est-ce que c\'est ?']], 'sans rapport')), 34: r => eq(Object.assign({}, r[0], { ms: 0 }), Object.assign({}, r[1], { ms: 0 }), 'deux lectures identiques'),
  35: r => identique(r[0], 'réponse retenue : plus de question'), 36: r => { eq([doc(r[0], 'cahier').lignes.length, doc(r[0], 'cahier').pret], [400, true], '400 lignes'); check(r[0].ms < 2000, '400 lignes en ' + Math.round(r[0].ms) + ' ms'); }
};
for (const x of FICHIERS) {
  const r = []; for (const lot of x.separes ? x.f.map(f => [f]) : [x.f]) r.push(await lire(lot, x.ctx));
  try { V[x.n](r); } catch (e) { throw new Error(e.message.replace('FAIL: ', 'FAIL: fichier ' + x.n + ' (' + x.cas + '), ')); }
  if (process.env.OVILOG_RAPPORT) console.log([x.n, x.cas, [...new Set(r.map(z => z.message ? 'MESSAGE « ' + z.message + ' »' : z.questions.concat(z.documents.flatMap(d => d.questions)).length ? 'QUESTION « ' + z.questions.concat(z.documents.flatMap(d => d.questions)).map(q => q.texte).join(' / ') + ' »' : z.documents.some(d => d.refus) ? 'MESSAGE « ' + z.documents.map(d => d.refus).filter(Boolean).join() + ' »' : z.documents.some(d => d.zeros && d.zeros.perdus) ? 'ZEROS PERDUS' : 'RECONNU'))].join(' ; ')].join(' | '));
}
eq([...new Set(FICHIERS.map(x => parseInt(x.n, 10)))], Array.from({ length: 36 }, (x, i) => i + 1), 'les 36 fichiers y sont');

// ---- cas plus durs, qui ne doivent jamais donner une valeur fausse en silence
const T = (L, o) => lire([csv(L)], o), X = (L, o, opts) => lire([xlsx([Object.assign({ nom: 'F', lignes: L }, o || {})], opts)]);
let r = await T([['Animal', 'Truc', 'Machin'], ['847', '1180', '08'], ['963', '1560', ''], ['3125', '980', ''], ['418', '1640', ''], ['556', '1720', '']], { attendu: 'controle' });
eq([cle(r, 'lait:colonne').texte, cle(r, 'lait:colonne').propose, r.documents[0].pret], ['Où est le lait dans ce fichier ?', 'truc', false], 'titre de lait inconnu : demandé');
r = await T([['Rang', 'Machin', 'C2'], ['1', '847', '1180'], ['2', '963', '1560'], ['3', '3125', '980'], ['4', '418', '1640']]);
eq([Q(r.documents[0]).includes('numero:colonne'), r.documents[0].lignes.map(l => l.numero), r.documents[0].controles], [true, ['847', '963', '3125', '418'], [2]], 'titre du n° inconnu : demandé, et le contrôle reste C2');
r = await T([['Animal', 'N°', 'C1'], ['1', '847', '1180'], ['2', '963', '1560'], ['3', '3125', '980'], ['4', '418', '1640']]);
eq([Q(r.documents[0]).includes('numero:colonne'), r.documents[0].pret], [true, false], 'colonne « Animal » qui porte le rang : le contenu contredit le titre, demandé');
r = await T([['N°', 'C1'], ['847', '1180'], ['963', '1560'], ['3125', '980'], ['418', '1640']]);
eq([r.documents[0].pret, r.documents[0].lignes.length], [true, 4], 'titre vague « N° », contenu du troupeau : pris sans question');
r = await T([['Animal', '12/02/2027', '26/03/2027'], ['847', '1180', '860'], ['963', '1560', '1240']], { resumes: [{ controle: 2, date: '2027-02-12' }, { controle: 3, date: '2027-03-26' }] });
eq([r.documents[0].controles, r.documents[0].dates], [[2, 3], { 2: '2027-02-12', 3: '2027-03-26' }], 'une date pour titre : le n° du contrôle vient du résumé connu');
r = await T([['Animal', '12/02/2027'], ['847', '1180'], ['963', '1560']]);
check(/Le lait du 12\/02\/2027, c'est quel contrôle/.test(cle(r, 'controle:premier').texte), 'date pour titre sans résumé : demandé');
r = await T([['Animal', 'C1'], ['847', '1180'], ['963', '8'], ['418', 'boiteuse'], ['556', '1720/15'], ['601', '0'], ['605', '/10'], ['3125', '09']]);
eq([r.documents[0].aVerifier.map(x => x.ligne), r.documents[0].lignes.map(l => (l.controles[1] ? [l.controles[1].ml, l.controles[1].code] : null)), r.documents[0].avis], [[3, 4, 5], [[1180, null], null, null, null, null, [null, 10], [null, 9]], ['1 brebis sans lait (« 0 ») : case vide.']], 'valeurs douteuses : montrées, jamais devinées ; 0 = case vide, et dit');
r = await T([['Animal', 'ctl1_ml', 'ctl1_ano'], ['847', '1.480', ''], ['963', '1,560', ''], ['418', '1480,0', '1.0']]);
eq(r.documents[0].lignes.map(l => [l.controles[1].ml, l.controles[1].code]), [[1480, null], [1560, null], [1480, 1]], 'séparateur de milliers et décimale');
r = await T([['Animal', 'C1 (L)'], ['847', '1480'], ['963', '1560']]); check(cle(r, 'lait:unite').propose === 'ml', 'titre « L » et valeurs en mL : demandé');
r = await lire([Buffer.from('Animal;C1;Note\r\n847;1180;"deux\r\nlignes ; et 5"" "\r\n963;1560;\r\n418;1640;5" de boue\r\n')]);
eq(r.documents[0].lignes.map(l => [l.ligne, l.numero]), [[2, '847'], [4, '963'], [5, '418']], 'guillemets et retour à la ligne dans une case : n° de ligne justes');
r = await lire([Buffer.from('sep=,\nAnimal,C1\n847,"1,18"\n963,"1,56"\n')]); eq(r.documents[0].lignes.length, 2, '« sep= » en première ligne');
r = await X([['N° de brebis', 'Mise bas', 'C1'], ['847', { d: '2027-11-09', f: 'd-mmm' }, { n: 1180 }], [{ n: 963 }, { d: '2026-11-20' }, { n: 1560.0 }], ['418', '21-nov', { e: '#N/A' }]]);
eq([r.documents[0].lignes.map(l => l.dateMiseBas), r.documents[0].aVerifier.map(x => x.ligne)], [['2026-11-09', '2026-11-20', '2026-11-21'], [4]], '« 09/11 » changé en date de l\'année par Excel : remis dans la campagne ; case en erreur : montrée');
eq((await X([['Animal', 'Date', 'C1'], ['847', { d: '2027-02-12' }, { n: 1180 }], ['963', { d: '2027-02-12' }, { n: 1560 }]], {}, { date1904: true })).documents[0].dates, { 1: '2027-02-12' }, 'classeur 1904 et date du contrôle en colonne');
eq((await X(CAHIER, {}, { prefixe: true })).documents[0].lignes.length, 12, 'xlsx écrit avec des préfixes');
eq((await X(CAHIER, { cache: true })).questions.map(q => q.cle), ['document'], 'onglet caché : pas lu à la place');
r = await X(CAHIER, { cachees: [3, 4] }); check(r.documents[0].lignes.length === 12 && /2 lignes cachées/.test(r.documents[0].avis[0]), 'lignes filtrées dans Excel : lues et dites');
r = await T([['N° officiel', 'N° de travail'], ['45651056', '556'], ['78971011', '711']]);
eq([r.documents[0].lignes.map(l => l.onze), r.documents[0].aVerifier.map(x => x.propose)], [['00045651056', null], ['00078971011']], 'n° officiel sans ses zéros : complété pour l\'élevage, sinon proposé seulement');
r = await T([['Animal', 'ctl1_ml', 'EID'], ['847', '1180', '250000045690063'], ['963', '1560', '2,50000045651E+14']]); check(r.documents[0].aVerifier.some(x => x.ligne === 3), 'EID abîmé à côté d\'un n° : signalé');
r = await X([['↓ Date de chaque contrôle', '', { d: '2027-02-12' }, '26/03/2027'], ['N° officiel (ou EID), facultatif', 'N° de travail', 'Contrôle 1 (mL[/code])', 'Contrôle 2 (mL[/code])'], ['', '847', '1180', '860'], ['00078921140', '2140', '1340', '1080/01']]);
eq([r.documents[0].dates, r.documents[0].lignes.map(l => l.numero), r.documents[0].pret], [{ 1: '2027-02-12', 2: '2027-03-26' }, ['847', '00078921140'], true], 'modèle Ovilog : dates au-dessus des titres, n° officiel d\'abord');
r = await T([['Code IA', 'N° officiel', 'ISOL'], ['40518', '000999 40518', '112,5'], [], ['N° brebis', 'Code IA'], ['2140', '40518'], ['418', '40518']]);
eq(r.documents.map(d => [d.genre, d.lignes.length]), [['beliersIa', 1], ['brebisIa', 2]], 'deux tableaux dans une feuille');
r = await T([['num_controle', 'date_controle', 'lait_controle', 'nb_brebis'], ['1', '15/02/2026', '16,16', '11']]); check(/campagne 2026/.test(cle(r, 'campagne').texte), 'autre campagne : demandé');
r = await T([['num_controle', 'date_controle', 'lait_controle', 'nb_brebis'], ['1', '02/12/2027', '16,16', '11']]);
eq([Q(r.documents[0]), cle(r, 'dates:controle').choix.map(x => x.libelle), cle(r, 'dates:controle').propose], [['dates:controle'], ['02/12/2027', '12/02/2027'], null], 'date hors campagne qui y rentre dans l\'autre sens : une seule question, rien de proposé');
r = await T([['num_controle', 'date_controle', 'lait_controle', 'nb_brebis'], ['1', '12/02/2027', '16,16', '11']]); check(r.documents[0].pret, 'jour et mois sous 12, dans la campagne : aucune question');
eq([(await lire([Buffer.alloc(0)])).message, (await lire([Buffer.from('PK abîmé')])).documents.length, (await lire([Buffer.from('%PDF-1.4')])).pdf], ['Ce fichier est vide.', 0, true], 'vide, abîmé, PDF');

// ---- modèles Ovilog : exemples jamais lus, une ligne ajoutée est lue ; onglet sans aucune bête : dit, jamais « prêt »
r = await p.evaluate(async () => { const R = {}; for (const m of Object.keys(MODELES_IMPORT)) { const u = base64VersOctets(MODELES_IMPORT[m].b64), a = analyserImport(await lireFichierImport(u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength)), { brebis: [], indicatif: '000456', campagne: 2026 }); R[m] = [a.documents.map(d => d.genre).join(), a.documents.map(d => d.lignes.length + ' ' + d.pret + ' ' + d.refus).join()]; } return R; });
const VIDE = '0 false Aucune ligne à importer dans ce fichier.';
eq(r, { 'correspondance-sieol': ['numeros', VIDE], 'controle-laitier': ['cahier', VIDE], 'lactation-cls': ['lactation', VIDE], 'lactation-clo': ['lactation', VIDE], 'nouveaux-animaux': ['animaux', VIDE] }, 'modèles vides : reconnus, exemples jamais lus');
r = await lire([xlsx([{ nom: 'Notice', lignes: [['Animal', 'C1'], ['Un n° de brebis', 'Le lait en mL']] }, { nom: 'Correspondance SIEOL', lignes: [['EID', "N° d'ordre", 'N° long travail SIEOL', 'N° travail SIEOL'], ['00000051001', '51001', '259001', '59001'], ['↑ Exemple, à supprimer'], ['00045680047', '80047', '180047', '847']] }])]);
eq(r.documents.map(d => [d.genre, d.lignes.map(l => [l.ligne, l.numero, l.travail, l.complet]), d.pret]), [['numeros', [[4, '00045680047', '847', '180047']], true]], 'exemple et note sautés, n° de ligne justes, notice pas prise pour un contrôle');
r = await X([['Origine', 'N° officiel (ou EID)', "Date d'entrée", 'Statut', 'Père', 'Mère', 'N° de travail (facultatif, format libre)'], ['achetée', '00078971234', { d: '2026-10-05' }, 'actif', '', '', 'AB-2026-04']], { nom: 'Béliers' });
eq(r.documents.map(d => [d.genre, d.feuille, d.lignes[0].travail, d.ignorees]), [['animaux', 'Béliers', 'AB-2026-04', []]], "n° de travail d'un bélier, écriture libre");
// ---- une case remplie mais illisible n'est jamais un vide en silence
r = await X([['Origine', 'N° officiel (ou EID)', "Date d'entrée", 'N° de travail'], ['achetée', '00078971234', '32/13/2026', '8A'], ['achetée', '00078971235', { d: '2026-10-05' }, '848']], { nom: 'Brebis' });
eq(r.documents[0].aVerifier.map(x => [x.ligne, x.quoi, x.texte]), [[2, 'date', '32/13/2026'], [2, 'n°', '8A']], 'date et n° illisibles');
r = await T([BILAN[0], BILAN[1].map((x, i) => (i === 8 ? 'abc' : x)), BILAN[2]]); eq(r.documents[0].aVerifier.map(x => [x.ligne, x.quoi, x.texte]), [[2, 'lactation', 'abc']], 'lactation illisible');
r = await T([RESUME[0], RESUME[1].map((x, i) => (R0[i] === 'nb_brebis' ? 'onze' : x)), RESUME[2].map((x, i) => (i ? x : ''))]); eq([r.documents[0].aVerifier.map(x => [x.ligne, x.quoi]), r.documents[0].laissees.map(x => [x.ligne, x.motif])], [[[2, 'nbBrebis']], [[3, 'sans n° de contrôle']]], 'résumé : nombre illisible, ligne sans n° de contrôle');
r = await T([['Animal', 'Mise bas', 'C1'], ['847', '45/11', '1180'], ['963', '20/11/2026', '1560']]); eq(r.documents[0].aVerifier.map(x => [x.ligne, x.texte]), [[2, '45/11']], 'mise bas illisible');
r = await T([['Animal', 'C1', 'Obs 1', 'C2', 'Obs 2'], ['847', '1180', '', '860', '01'], ['963', '1560', '08', '', '07']]); eq([r.documents[0].lignes.map(l => [l.controles[1].code, l.controles[2].code]), r.documents[0].pret], [[[null, 1], [8, 7]], true], '« Obs 1 » : code du contrôle 1');
r = await T([['Animal', 'C1', 'Truc', 'C2', 'Âge'], ['847', '1180', '', '860', '3'], ['963', '1560', '08', '1240', '4'], ['418', '1640', '', '1260', '2']]);
eq([cle(r, 'codes:colonnes').texte, r.documents[0].lignes[1].controles[1], r.documents[0].pret], ["« Truc » : ce sont les codes d'anomalie du lait à gauche ?", { ml: 1560, code: 8 }, false], 'colonne de codes au titre inconnu : demandée, jamais perdue');
r = await T([['Animal', 'Lait 1', 'Lait 2'], ['847', '1180', '860'], ['963', '1560', '1240']]); eq([cle(r, 'controle:numeros').texte, r.documents[0].controles, Q(r.documents[0])[0]], ['« Lait 1 », « Lait 2 » : ce sont les contrôles C1, C2 ?', [1, 2], 'controle:numeros'], '« Lait 1, Lait 2 » : une seule question claire');
r = await T([['Animal', 'C1'], ['847', '1180'], ['963', '1260 03'], ['418', '1260-08'], ['556', '1 260 08'], ['605', '1260 5'], ['3125', '1 480,0 mL']]);
eq([r.documents[0].lignes.map(l => l.controles[1] && [l.controles[1].ml, l.controles[1].code]), r.documents[0].aVerifier.map(x => x.texte)], [[[1180, null], [1260, 3], [1260, 8], [1260, 8], null, [1480, null]], ['1260 5']], '« 1260 03 » : 1260 mL et code 03, jamais 126003 ; « 1260 5 » : montré');
// ---- réponse retenue pour ce genre de fichier : plus demandée ; contredite par le fichier : redemandée
const L35 = FICHIERS.find(x => x.n === '35'), L21c = FICHIERS.find(x => x.n === '21c');
check(cle(await lire(L35.f, Object.assign({}, L35.ctx, { reponse: null })), 'lait:sorte'), 'première fois : demandé');
check(cle(await lire(L21c.f, { reponse: { 'lait:sorte': 'traite' } }), 'lait:sorte'), 'réponse retenue contredite par le résumé : redemandée');

// ---- la lecture ne touche à rien
check(await etat() === avant, 'ni les données, ni le stockage de l\'appareil, ni l\'écran ne changent');
// ---- ancien et nouveau lecteur : même résultat sur les fichiers de référence
const ancien = await p.evaluate(async ([c, m]) => { const buf = x => new Uint8Array(x).buffer, t = decodeCsvBuffer(buf(c)), k = n => t[0].indexOf(n);
  return [t.slice(1).map(r => [r[0], ...[1, 2, 3].map(n => [parseDecimalVirgule(r[k(`ctl${n}_ml`)]) || null, parseInt(r[k(`ctl${n}_anomalie`)], 10) || null])]), parserFichierControleLaitierModele(rangerFeuilleModele(await readXlsxRows(buf(m), 'Contrôle laitier'), 'Contrôle laitier', 'Contrôle laitier').rows).lignes.map(l => [l.sieolVal, ...[1, 2, 3].map(n => [l.controles[n].quantite || null, l.controles[n].anomalie || null])])]; },
  [[...csv(CAHIER)], [...xlsx([{ nom: 'Contrôle laitier', lignes: [[], [], [], ['', '', '12/02/2027', '26/03/2027', '14/05/2027'], ['N° officiel (ou EID), facultatif', 'N° de travail', 'Contrôle 1 (mL[/code])', 'Contrôle 2 (mL[/code])', 'Contrôle 3 (mL[/code])']].concat(CAHIER.slice(1).map(x => ['', x[0], ...[5, 7, 9].map(i => x[i + 1] ? (x[i] || '0') + '/' + x[i + 1] : x[i])])) }])]]);
const attendu = cahier().map(x => [x.n, ...[1, 2, 3].map(n => x.c[n] || [null, null])]); eq(ancien[0], attendu, 'ancien lecteur du cahier'); eq(ancien[1], attendu, 'ancien lecteur du modèle');
check(!err.length, 'aucune erreur : ' + err.join(' | '));
console.log('OK : ' + FICHIERS.length + ' fichiers lus');
await b.close();
