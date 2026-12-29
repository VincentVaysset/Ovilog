/* Les 36 fichiers d'import « en bazar » de l'éleveur (chantier « simplifier les imports »), fabriqués ici, données FICTIVES. Servent à test_lecture_imports (lot A) et aux
   lots suivants. FICHIERS = [{ n, cas, doc, f: [contenu, …] (déposés ensemble), ctx }]. Le résultat attendu est calculé d'après les tables ci-dessous, jamais d'après l'appli. */
import { xlsx, serie } from './classeur.mjs';
export const csv = (lignes, sep = ';', enc = 'utf-8') => { const t = lignes.map(r => r.map(c => (c === null || c === undefined ? '' : /["\n]/.test(c) || String(c).includes(sep) ? '"' + String(c).replace(/"/g, '""') + '"' : c)).join(sep)).join('\r\n') + '\r\n'; return enc === 'latin1' ? Buffer.from(t, 'latin1') : enc === 'bom' ? Buffer.from('\uFEFF' + t) : enc === 'utf16' ? Buffer.concat([Buffer.from([0xFF, 0xFE]), Buffer.from(t, 'utf16le')]) : Buffer.from(t); };
// Troupeau : n° de travail, 11 chiffres, n° complet, mise bas (deux brebis portent le 2140 ; 0117 et 117 sont deux brebis)
export const TROUPEAU = [['847', '00045680047', '180047', '2026-11-09'], ['963', '00045690063', '190063', '2026-11-20'], ['0117', '00045601117', '200117', '2026-11-27'], ['117', '00045611017', '210017', '2026-12-03'], ['2140', '00045621140', '220140', '2026-11-12'], ['2140', '00078921140', '220140', '2026-11-16'],
  ['3125', '00045631125', '230125', '2026-11-14'], ['418', '00045641018', '240018', '2026-11-21'], ['420', '00045641020', '240020', null], ['556', '00045651056', '250056', '2026-11-08'], ['601', '00045662001', '260001', '2026-11-23'], ['605', '00045662005', '260005', '2026-11-26']];
const L = t => t.trim().split('\n').map(l => l.split('|').map(c => c.trim()));
export const CAHIER = L(`numero_visuel_sieol|ano_repro|date_mise_bas|taille_portee|mode_repro|ctl1_ml|ctl1_anomalie|ctl2_ml|ctl2_anomalie|ctl3_ml|ctl3_anomalie|ano_lact|num_lactation|ref|lact_moyen|classe_par_quart
847||09/11|2|7|1180||860||540|||9||231|3
963||20/11|2|7|1560||1240||980|||8||268|2
0117||27/11|1|7|1680||1480||1220|||7||318|1
117||03/12|1|7|1500||1380||960|||6||259|2
2140||12/11|2|1|1880||1460||1140|||5||331|1
2140||16/11|2|7|1340||1080|01|780|01||5||240|3
3125||14/11|1|7|980|08|760|08|580|08||4||178|4
418||21/11|1|1|1640||1260||920|||3||273|2
420|10|||||||||10||3|||
556||08/11|1|1|1720||0|07|1000|||2||309|1
601||23/11|1|2|1260|03|1120||0|09||1||201|4
605||26/11|1|7|1420||1360||1060|||1||236|3`);
const ANOS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 11];
const TR = 'num_controle|date_controle|lait_total|lait_controle|nb_brebis|nb_ech|coef_ac|nb_antenaises|nb_adultes|somme_prod_antenaises_l|somme_prod_adultes_l|somme_prod_troupeau_l|moy_traite_antenaises_ml|moy_traite_adultes_ml|moy_traite_troupeau_ml|moy_jour_antenaises_ml|moy_jour_adultes_ml|moy_jour_troupeau_ml'.split('|').concat(ANOS.flatMap(x => ['ant', 'adu', 'troupeau'].map(g => `ano${x}_${g}`)));
const ano = o => ANOS.flatMap(x => o[x] || ['0', '0', '0']);
export const RESUME = [TR,
  '1|12/02/2027|25|16,16|11|0|1,55|2|9|2,68|13,48|16,16|1340|1498|1469|2077|2322|2277'.split('|').concat(ano({ 3: ['1', '0', '1'], 8: ['0', '1', '1'] })),
  '2|26/03/2027|19|12,00|10|0|1,62|2|8|2,48|9,52|12,00|1240|1190|1200|2009|1928|1944'.split('|').concat(ano({ 1: ['0', '1', '1'], 7: ['0', '1', '1'], 8: ['0', '1', '1'] })),
  '3|14/05/2027|15|9,18|10|0|1,58|1|9|1,06|8,12|9,18|1060|902|918|1675|1426|1450'.split('|').concat(ano({ 1: ['0', '1', '1'], 8: ['0', '1', '1'], 9: ['1', '0', '1'] }))];
export const BILAN = L(`Numéro animal|Num.|Réf.|Ano. repro.|Date mise-bas|Taille portée|Mode repro.|Ano. lact.|Lact. totale|Durée traite|Indice cumulé|Class. par quart|Index asc|CD asc
847|9|||09/11|2|7||231,6|169|94|3||
963|8|||20/11|2|7||268,3|163|104|2||
0117|7|||27/11|1|7||318,4|158|117|1||
117|6|||03/12|1|7||259,7|151|102|2||
2140|5|||12/11|2|1||331,9|173|121|1||
2140|5|||16/11|2|7||240,2|167|97|3||
3125|4|||14/11|1|7||178,5|170|79|4||
418|3|||21/11|1|1||273,8|161|106|2||
420|3||10|||||0|0||||
556|2|||08/11|1|1||309,1|178|114|1||
601|1|||23/11|1|2||201,4|133|90|4||
605|1|||26/11|1|7||236,0|141|98|3||`);
export const BILAN_CSV_TITRES = 'numero_officiel|num_lactation|ref|ano_repro|date_mise_bas|taille_portee|mode_repro|ano_lact|lact_totale|duree_traite|indice_cumule|classe_par_quart|index_asc|cd_asc'.split('|');
export const GENEALOGIE = L(`N° officiel|N° travail|Race|Date de naissance|N° Officiel Père|Code IA Père|N° Officiel Mère|N° Travail Mère|Indicatif de marquage|N° Cheptel
FR00078971011|711|010|08/11/2026|FR00099940518|40518|FR00078920015|215|000789|00000789
FR00078971012|712|010|08/11/2026|FR00099940518|40518|FR00078930121|3121|000789|00000789
FR00078971013|713|10|10/11/2026|FR00099940518|40518|FR00078940033|433|000789|00000789
FR00078971013|713|010|10/11/2026|FR00099940518|40518|FR00078940033|433|000789|00000789`);
export const CELLULES = L(`N° brebis|N° d'échantillon|Cellules
847|101|120
963|102|340
0117|103|1250
117|104|95
2140|105|410
2140|106|2800
3125|107|6400
418|108|180
556|109|75
601|110|220
605|111|150`);
const H = CAHIER[0], D = CAHIER.slice(1), NB = '\u202f', c = (r, k) => r[H.indexOf(k)];
const nombre = x => (/^\d+$/.test(x) ? { n: Number(x) } : /^\d+,\d+$/.test(x) ? { n: Number(x.replace(',', '.')) } : x);
const feuille = (nom, lignes, plus) => Object.assign({ nom, lignes }, plus), change = (k, f) => [H].concat(D.map(r => r.map((x, i) => (H[i] === k || (k instanceof RegExp && k.test(H[i])) ? f(x, r) : x))));
const titres = m => [H.map(h => m[h] || h)].concat(D), sans = (T, re) => { const g = T[0].map((h, i) => !re.test(h) && i); return T.map(r => r.filter((x, i) => g[i] !== false)); };
const ordre = [9, 0, 6, 15, 5, 2, 7, 1, 8, 10, 12, 3, 4, 14, 13, 11], onze = r => TROUPEAU[D.indexOf(r)][1];
const colle = (sep, fin = '') => [['N° de travail', 'Contrôle 1', 'Contrôle 2', 'Contrôle 3', 'Num. lactation']].concat(D.map(r => [r[0], ...[1, 2, 3].map(n => { const a = c(r, `ctl${n}_ml`), b = c(r, `ctl${n}_anomalie`); return b ? a + sep + b + fin : a; }), c(r, 'num_lactation')]));
const long = (titreLait, plus = []) => [['Animal', 'Mise bas', 'Contrôle', titreLait, 'Ano', 'Date ctrl']].concat(...[1, 2, 3].map(n => D.map(r => [r[0], c(r, 'date_mise_bas'), String(n), c(r, `ctl${n}_ml`), c(r, `ctl${n}_anomalie`), RESUME[n][1]])));
const litres = t => [H.map(h => (t && /^ctl\d_ml$/.test(h) ? h.replace('_ml', '_l') : t === false ? h.replace(/^ctl(\d)_ml$/, 'C$1') : h))].concat(D.map(r => r.map((x, i) => (/^ctl\d_ml$/.test(H[i]) && x ? String(Number(x) / 1000).replace('.', ',') : x))));
const COEF = { 1: 1.55, 2: 1.62, 3: 1.58 };
const papier = blocs => blocs.flatMap(r => { const v = k => { const x = r[TR.indexOf(k)]; return nombre(x); }, g = k => ['antenaises', 'adultes', 'troupeau'].map(z => v(k.replace('*', z)));
  return [[`Contrôle N° ${r[0]}`, `Date : ${r[1]}`, 'Campagne 2027'], ['Lait total', v('lait_total'), 'Lait contrôlé', v('lait_controle')], ['Nb brebis', v('nb_brebis'), 'Coef AC', v('coef_ac')], [], ['', 'Antenaises', 'Adultes', 'Troupeau'], ['Nombre de brebis', v('nb_antenaises'), v('nb_adultes'), v('nb_brebis')], ['Somme des productions (l)', ...g('somme_prod_*_l')], ['Moyenne à la traite (ml)', ...g('moy_traite_*_ml')], ['Moyenne des productions journalières (ml)', ...g('moy_jour_*_ml')],
    ...ANOS.map(x => ['Anomalie ' + x + ({ 3: ' Elect', 4: ' Conv', 5: ' REF', 6: ' Malade', 7: ' Contrôle sauté', 8: ' Mammites', 9: ' Tarie', 11: ' Allaitante et traite' }[x] || ''), ...['ant', 'adu', 'troupeau'].map(z => v(`ano${x}_${z}`))]), []]; });
const enNombres = T => T.map((r, i) => (i ? r.map((x, j) => (/^\d+$/.test(x) && T[0][j] !== 'race' ? { n: Number(x) } : x)) : r));
const venus = () => [['Venus', 'Lidia', '0000', '00000456', '2027'], ['PA', '2027', '20261001']].concat(TROUPEAU.map((b, i) => [b, '', i === 5 ? '2' : '4']).concat([[['3130', '00045631130', '230130'], '20260915', '4'], [['844', '00045680044', '180044'], '20260915', '4']]).map(([b, sortie, type]) => { const r = Array(28).fill(''); r[0] = 'BR'; r[1] = '20' + b[2]; r[2] = '2'; r[3] = r[4] = '0'; const an = 1999 + Number(b[2].slice(0, 2)) + '1110'; r[7] = an; r[8] = sortie; r[9] = type; r[10] = sortie ? '2' : '0'; r[18] = '2500' + b[1]; r[19] = an; r[20] = b[2]; r[21] = b[1].slice(-5); r[22] = 'FR' + b[1]; r[25] = an; r[27] = '010'; return r; }), [['MB', '2027', '20250056', '20261108', '1', '0', '0', '0', '', 'IA'], ['SO', '1', 'MO', 'Mort'], ['SO', '2', 'VE', 'Vente']]);
export const grandCahier = nb => { const T = Array.from({ length: nb }, (x, i) => { const a = 18 + Math.floor(i / 50), k = i % 50 + 1; return { court: String(a % 10) + String(k).padStart(2, '0'), eid: '25000004' + '56' + (a % 10) + String(k).padStart(4, '0'), mb: '2026-11-' + String(1 + i % 28).padStart(2, '0') }; });
  return { troupeau: T, fichier: csv([H].concat(T.map((b, i) => [b.court, '', b.mb.slice(8) + '/11', '1', '7', String(800 + (i % 40) * 20), '', String(700 + (i % 30) * 20), i % 9 ? '' : '08', String(500 + (i % 20) * 20), '', '', '1', '', '200', '2']))) }; };
const cahierCsv = csv(CAHIER), resumeCsv = csv(RESUME), sansMb = T => sans(T, /^date_mise_bas$/);
const parAnnee = T => T, parNumero = T => [T[0]].concat(T.slice(1).sort((a, b) => Number(a[0]) - Number(b[0])));
export const FICHIERS = [
  { n: '1', cas: 'Référence, tel quel', f: [cahierCsv] },
  { n: '2', cas: 'Colonnes dans un autre ordre', f: [csv(CAHIER.map(r => ordre.map(i => r[i])))] },
  { n: '3', cas: 'Titres « supposés » (Animal, C1, Ano)', f: [csv(titres({ numero_visuel_sieol: 'Animal', ctl1_ml: 'C1', ctl1_anomalie: 'Ano', ctl2_ml: 'C2', ctl2_anomalie: 'Ano', ctl3_ml: 'C3', ctl3_anomalie: 'Ano' }))] },
  { n: '4', cas: 'Titre, logo et date au-dessus, titres en ligne 7', f: [xlsx([feuille('Export', [['Contrôle laitier'], ['Technicien C'], [], ['Édité le', { d: '2027-05-20' }], ['Campagne', { n: 2027 }], [], ...CAHIER])])] },
  { n: '5', cas: 'Lignes « Total » et « Moyenne » en bas', f: [csv(CAHIER.concat([['Total', '', '', '', '', '16160', '', '12000', '', '9180'], ['Moyenne', '', '', '', '', '1469', '', '1200', '', '918'], ['', '', '', '', '', '16160']]))] },
  { n: '6', cas: 'Lignes vides au milieu, titres en cases fusionnées', f: [xlsx([feuille('Cahier', [['Animal', 'Repro', '', 'Contrôle 1', '', 'Contrôle 2', '', 'Contrôle 3', '', 'N° lactation'], ['', 'Ano repro', 'Mise bas', 'mL', 'Ano', 'mL', 'Ano', 'mL', 'Ano', '']]
    .concat(D.flatMap((r, i) => [['numero_visuel_sieol', 'ano_repro', 'date_mise_bas', 'ctl1_ml', 'ctl1_anomalie', 'ctl2_ml', 'ctl2_anomalie', 'ctl3_ml', 'ctl3_anomalie', 'num_lactation'].map(k => (/_ml$/.test(k) ? nombre(c(r, k)) : c(r, k)))].concat(i % 4 === 3 ? [[]] : []))), { fusions: ['A1:A2', 'B1:C1', 'D1:E1', 'F1:G1', 'H1:I1', 'J1:J2'] })])] },
  { n: '7', cas: '3 colonnes en trop (race, âge, commentaire)', f: [csv(CAHIER.map((r, i) => [r[0], i ? '010' : 'Race', i ? '4' : 'Âge', ...r.slice(1), i ? (i === 3 ? 'à revoir ; boite' : '') : 'Commentaire']))] },
  { n: '8a', cas: 'Une ligne par brebis ET par contrôle, avec le résumé', f: [csv(long('Lait')), resumeCsv] },
  { n: '8b', cas: 'Le même sans le résumé (lait à la traite ou par jour ?)', f: [csv(long('Lait'))] },
  { n: '9', cas: 'Lait et code dans la même case (1620/01)', f: [csv(colle('/')), csv(colle('*')), csv(colle(' (', ')'))] , separes: true },
  { n: '10a', cas: 'Lait en litres, titre « L »', f: [csv(litres(true))] },
  { n: '10b', cas: 'Lait en litres, titre sans unité', f: [csv(litres(false))] },
  { n: '11', cas: 'Espaces insécables et « mL »', f: [csv(change(/^ctl\d_ml$/, x => (x ? (x.length > 3 ? x[0] + NB + x.slice(1) : x) + '\u00a0mL' : x)))] },
  { n: '12', cas: 'Codes 1, 8, 7 au lieu de 01, 08, 07', f: [csv(change(/anomalie$/, x => (x ? String(Number(x)) : x)))] },
  { n: '13a', cas: 'Zéros perdus : 117 et 0117 existent toutes les deux', f: [xlsx([feuille('Cahier', enNombres(CAHIER))])] },
  { n: '13b', cas: 'Zéros perdus : seule 0117 existe', f: [xlsx([feuille('Cahier', enNombres(CAHIER.filter((r, i) => i !== 4)))])], ctx: { sans: ['00045611017'] } },
  { n: '13c', cas: '117 au format « 0000 » : affiché 0117', f: [xlsx([feuille('Cahier', enNombres(CAHIER).map((r, i) => (i === 3 ? [{ n: 117, f: '0000' }, ...r.slice(1)] : r)))])] },
  { n: '13d', cas: 'Format « 0000 » sur TOUTE la colonne (0847 pour 847)', f: [xlsx([feuille('Cahier', enNombres(CAHIER).map((r, i) => (i ? [{ n: r[0].n, f: '0000' }, ...r.slice(1)] : r)))])] },
  { n: '13e', cas: 'CSV rouvert dans Excel : zéros perdus, tout en texte', f: [csv(change('numero_visuel_sieol', x => String(Number(x))))] },
  { n: '13f', cas: 'Zéros perdus, sans date de mise bas, fichier rangé par année', f: [xlsx([feuille('Cahier', enNombres(sansMb(parAnnee(CAHIER))))])] },
  { n: '13g', cas: 'Zéros perdus, sans date, rangé par n°', f: [xlsx([feuille('Cahier', enNombres(sansMb(parNumero(CAHIER))))])] },
  { n: '13h', cas: 'Zéros perdus, une seule ligne 117, sans date', f: [xlsx([feuille('Cahier', enNombres(sansMb(CAHIER.filter((r, i) => i !== 4))))])] },
  { n: '13i', cas: 'Vrai fichier où 0117 est absente, zéros gardés ailleurs', f: [csv(CAHIER.filter((r, i) => i !== 3).concat([['034', '', '05/11', '1', '7', '1200', '', '1000', '', '800', '', '', '7', '', '200', '2']]))], ctx: { plus: [['034', '00045601034', '200034', '2026-11-05']] } },
  { n: '14a', cas: 'N° officiels à la place des n° de travail', f: [csv(change('numero_visuel_sieol', (x, r) => 'FR ' + onze(r).slice(0, 6) + ' ' + onze(r).slice(6)))] },
  { n: '14b', cas: 'N° officiels en nombres (zéros du début perdus)', f: [xlsx([feuille('Cahier', [['N° officiel', ...H.slice(1)]].concat(D.map(r => [{ n: Number(onze(r)) }, ...r.slice(1)])))])] },
  { n: '15', cas: 'EID avec une espace après 250', f: [csv([['EID', ...H.slice(1)]].concat(D.map(r => ['250 0' + onze(r), ...r.slice(1)])))] },
  { n: '16', cas: 'Séparateur virgule, puis tabulation, puis barre', f: [csv(CAHIER, ','), csv(CAHIER, '\t'), csv(CAHIER, '|')], separes: true },
  { n: '17', cas: 'Latin-1, UTF-8 avec BOM, texte Unicode', f: ['latin1', 'bom', 'utf16'].map(e => csv(titres({ numero_visuel_sieol: 'Numéro animal', ctl1_ml: 'Contrôle 1', ctl2_ml: 'Contrôle 2', ctl3_ml: 'Contrôle 3' }), ';', e)), separes: true },
  { n: '18', cas: 'Onglet « Feuil1 », 2 onglets vides devant', f: [xlsx([feuille('A', []), feuille('B', [[]]), feuille('Feuil1', CAHIER)])] },
  { n: '19', cas: 'Vieux .xls', f: [Buffer.concat([Buffer.from([0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1]), Buffer.alloc(1016)])] },
  { n: '20', cas: 'Aucun titre de colonne', f: [csv(D)] },
  { n: '21', cas: 'Deux colonnes de lait : traite et jour', f: [csv([['N° brebis', 'Date mise-bas', ...[1, 2, 3].flatMap(n => [`Contrôle ${n} traite (mL)`, `Contrôle ${n} jour (mL)`, `Contrôle ${n} code`])]].concat(D.map(r => [r[0], c(r, 'date_mise_bas'), ...[1, 2, 3].flatMap(n => { const x = c(r, `ctl${n}_ml`); return [x, x ? String(Math.round(Number(x) * COEF[n])) : '', c(r, `ctl${n}_anomalie`)]; })])))] },
  { n: '21b', cas: 'Seulement le lait par jour', f: [csv([['N° brebis', 'Contrôle 1 lait par jour (mL)']].concat(D.map(r => [r[0], c(r, 'ctl1_ml') ? String(Math.round(Number(c(r, 'ctl1_ml')) * 1.55)) : ''])))] },
  { n: '21c', cas: '« Lait » seul, en réalité par jour, avec le résumé', f: [csv([['N° brebis', 'Ctrl 1', 'Ano']].concat(D.map(r => [r[0], c(r, 'ctl1_ml') ? String(Math.round(Number(c(r, 'ctl1_ml')) * 1.55)) : '', c(r, 'ctl1_anomalie')]))), resumeCsv] },
  { n: '22', cas: 'Résumé et cahier dans le même classeur', f: [xlsx([feuille('Resume', RESUME.map((r, i) => (i ? r.map(nombre) : r))), feuille('Cahier', CAHIER)])] },
  { n: '23a', cas: 'Résumé organisé comme le papier, 3 contrôles à la suite', f: [xlsx([feuille('Papier', papier(RESUME.slice(1)))])] },
  { n: '23b', cas: 'Résumé tourné : une mesure par ligne', f: [csv(RESUME[0].map((x, i) => RESUME.map(r => r[i])))] },
  { n: '24', cas: 'Antenaises + adultes ne font pas le troupeau', f: [csv(RESUME.map((r, i) => (i === 1 ? r.map((x, j) => (TR[j] === 'nb_adultes' ? '8' : x)) : r)))] },
  { n: '25a', cas: 'Bilan brebis en CSV, titres du PDF', f: [csv(BILAN.concat([['Nombre de brebis éditées', '12']]))] },
  { n: '25b', cas: 'Bilan CSV, « numero_officiel » qui porte le n° de travail', f: [csv([BILAN_CSV_TITRES, ...BILAN.slice(1)])] },
  { n: '25c', cas: 'Bilan incomplet : 11 brebis pour 12 annoncées', f: [csv(BILAN.slice(0, 12).concat([['Nombre de brebis éditées', '12']]))] },
  { n: '26', cas: 'Bilan brebis déposé dans la fenêtre Contrôle laitier', f: [csv(BILAN)], ctx: { attendu: 'controle' } },
  { n: '27', cas: 'Généalogie : 2 lignes avant les titres, Latin-1, une ligne en double', f: [csv([['Liste des agneaux vendus'], ['Élevage B'], ...GENEALOGIE], ';', 'latin1')] },
  { n: '28a', cas: 'Dates américaines', f: [csv(GENEALOGIE.map((r, i) => (i ? r.map((x, j) => (j === 3 ? x.replace(/^(\d+)\/(\d+)/, '$2/$1') : x)) : r)))] },
  { n: '28b', cas: 'N° de jour Excel', f: [csv(GENEALOGIE.map((r, i) => (i ? r.map((x, j) => (j === 3 ? String(serie(x.split('/').reverse().join('-'))) : x)) : r)))] },
  { n: '29', cas: 'Bâton : COMMENT vide', f: [csv([['EID', 'COMMENT']].concat(TROUPEAU.map((b, i) => [(i % 3 ? '2500' : '250 0') + b[1], ''])))] },
  { n: '30', cas: 'Export Vénus : présentes et sorties mélangées', f: [csv(venus(), '|')] },
  { n: '31', cas: 'Cellules sans unité', f: [csv(CELLULES)] },
  { n: '32', cas: 'EID abîmés par Excel (E+14)', f: [csv([['Plaque', 'EID']].concat(TROUPEAU.map((b, i) => [b[0], i < 3 ? '2,50000045651E+14' : '2500' + b[1]])))] },
  { n: '33', cas: 'Fichier sans rapport (facture, planning)', f: [csv([['Facture', 'F-2027-12'], ['Désignation', 'Qté', 'Prix', 'Total'], ['Aliment 25 kg', '12', '11,50', '138,00'], ['Foin', '3', '80', '240,00']]), xlsx([feuille('Planning', [['Lundi', 'Mardi', 'Mercredi'], ['Traite', 'Foin', 'Vétérinaire'], ['Traite', 'Parage', '']])])], separes: true, ctx: { attendu: 'controle' } },
  { n: '34', cas: 'Même fichier lu deux fois', f: [cahierCsv, cahierCsv], separes: true },
  { n: '35', cas: 'Même format une 2e fois, après une réponse', f: [csv(long('Lait'))], ctx: { reponse: { 'lait:sorte': 'traite' } } },
  { n: '36', cas: '400 lignes', f: [grandCahier(400).fichier], ctx: { grand: true } }
];
