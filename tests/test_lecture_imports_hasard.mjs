/* LECTURE COMMUNE DES IMPORTS, au hasard (graine fixe) : le même contrôle laitier écrit de 400 façons (titres, ordre des colonnes, lait et code séparés ou collés, n° de travail,
   n° officiel ou EID, CSV ou Excel, lignes au-dessus, totaux, colonnes en trop). Un fichier « prêt » doit porter EXACTEMENT les valeurs d'origine : 0 erreur en silence.
   Puis des fichiers abîmés (octets changés, fin coupée) : jamais un plantage. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { TROUPEAU, CAHIER, FICHIERS, csv } from './lib/fichiers_import.mjs';
import { xlsx } from './lib/classeur.mjs';
let g = 12345; const al = () => (g = (g * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, un = l => l[Math.floor(al() * l.length)], mel = l => l.map(x => [al(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
const b = await chromium.launch(LAUNCH), p = await b.newPage(); await p.goto(URL_APP); await p.waitForTimeout(200);
await p.evaluate(F => { window.F = F; }, TROUPEAU.map((t, i) => ({ id: 'b' + i, eid: '2500' + t[1], numeroCourtTravailSieol: t[0], numeroLongTravailSieol: t[2], statut: 'active' })));
const nb = v => (v === '' ? null : Number(v)), L = CAHIER.slice(1), bilan = { pret: 0, question: 0, aVerifier: 0, message: 0, FAUX: 0, plantage: 0 }, faux = [];
const N = 400;
for (let k = 0; k < N; k++) {
  const ids = un([['numero_visuel_sieol', t => t[0]], ['Animal', t => t[0]], ['N° de travail', t => t[0]], ['N°', t => t[0]], ['Brebis', t => t[0]], ['N° officiel', t => un(['FR ', '']) + t[1]], ['EID', t => '250 0' + t[1]], ['N° long', t => t[2]]]);
  const sorte = un(['séparés', 'collés', 'sans code']), nom = un([n => `ctl${n}_ml`, n => `C${n}`, n => `Contrôle ${n}`, n => `Lait ${n}`, n => `Contrôle ${n} (mL)`, n => `${n}e contrôle`, n => `Qté C${n}`]), code = un([(n) => `ctl${n}_anomalie`, n => `Ano C${n}`, () => 'Ano', () => 'Code', n => `Obs ${n}`]);
  const ecr = un([v => v, v => v && v + ' mL', v => v && v.replace(/(\d)(\d{3})$/, '$1 $2'), v => v && v + ',0']), sep = un(['/', ' / ', ' ', '-']);
  let cols = [[ids[0], (r, t) => ids[1](t)]], paires = [];
  [1, 2, 3].forEach(n => { const i = 3 + 2 * n; paires.push(sorte === 'collés' ? [[nom(n), r => (r[i + 1] ? (r[i] ? r[i] + sep : '') + r[i + 1] : ecr(r[i]))]] : [[nom(n), r => ecr(r[i])], ...(sorte === 'séparés' ? [[code(n), r => un([r[i + 1], r[i + 1] && String(Number(r[i + 1]))])]] : [])]); });
  const autres = mel([['Âge', () => un(['3', '4', '5'])], ['Race', () => 'LAC'], ['num_lactation', r => r[CAHIER[0].indexOf('num_lactation')]], ['date_mise_bas', r => r[CAHIER[0].indexOf('date_mise_bas')]], ['Remarque', () => un(['', 'boite', 'à revoir'])], ['Total', r => String([5, 7, 9].reduce((a, i) => a + (nb(r[i]) || 0), 0))], ['Nb jours', () => '120']]).slice(0, Math.floor(al() * 5));
  cols = mel([cols, ...(al() < 0.5 ? [paires.flat()] : mel(paires)), ...autres.map(a => [a])]).flat();
  const lignes = mel(L.map((r, i) => cols.map(c => c[1](r, TROUPEAU[i])))), haut = Array.from({ length: Math.floor(al() * 4) }, () => [un(['GAEC', 'Édité le 03/03/2027', 'Page 1', 'Campagne 2027', ''])]);
  const T = [...haut, cols.map(c => c[0]), ...lignes, ...(al() < 0.3 ? [[], ['Total', '15000']] : [])];
  const contenu = al() < 0.5 ? csv(T) : xlsx([{ nom: un(['Feuil1', 'Export']), lignes: T.map(r => r.map(v => (al() < 0.8 && /^[1-9]\d*$/.test(v) ? { n: Number(v) } : v))) }]);
  const r = await p.evaluate(async x => { try { return analyserImport(await lireFichierImport(new Uint8Array(x).buffer), { brebis: F, indicatif: '000456', campagne: 2026 }); } catch (e) { return { plantage: e.stack }; } }, [...contenu]);
  if (r.plantage) { bilan.plantage++; faux.push(r.plantage.slice(0, 300)); continue; }
  const d = r.documents[0]; if (!d) { bilan.message++; continue; }
  const ok = d.genre === 'cahier' && d.lignes.length === 12 && d.lignes.every(l => TROUPEAU.some((t, i) => (t[0] === l.numero || t[1] === l.numero || t[2] === l.numero) && [1, 2, 3].every(n => { const c = l.controles[n] || { ml: null, code: null }, ml = nb(L[i][3 + 2 * n]) || null, cd = sorte === 'sans code' ? null : nb(L[i][4 + 2 * n]); return c.ml === ml && c.code === cd; })));
  if (d.pret && !d.aVerifier.length) { if (ok) bilan.pret++; else { bilan.FAUX++; faux.push(JSON.stringify([k, T.slice(0, haut.length + 4), Object.values(d.colonnes), d.lignes[0]])); } }
  else if (d.questions.length || r.questions.length) { bilan.question++; bilan['Q ' + d.questions.map(q => q.cle).join()] = (bilan['Q ' + d.questions.map(q => q.cle).join()] || 0) + 1; } else if (d.refus) bilan.message++; else { bilan.aVerifier++; }
}
console.log(bilan); faux.slice(0, 6).forEach(f => console.log(f.slice(0, 900)));
// fichiers abîmés : jamais de plantage
let casse = 0; for (const x of FICHIERS) for (let k = 0; k < 6; k++) { const c = Buffer.from(x.f[0]); if (k < 3) for (let z = 0; z < 5; z++) c[Math.floor(al() * c.length)] = Math.floor(al() * 256); const y = k < 3 ? c : c.subarray(0, Math.floor(al() * c.length)); const e = await p.evaluate(async x => { try { analyserImport(await lireFichierImport(new Uint8Array(x).buffer), { brebis: F, campagne: 2026 }); return ''; } catch (e) { return e.stack; } }, [...y]); if (e) { casse++; if (casse < 4) console.log(x.n, e.slice(0, 300)); } } console.log('abîmés qui plantent', casse, 'sur', FICHIERS.length * 6);
if (bilan.FAUX || bilan.plantage || casse || bilan.pret < 300) throw new Error('FAIL: erreur en silence ou plantage');
console.log('OK');
await b.close();
