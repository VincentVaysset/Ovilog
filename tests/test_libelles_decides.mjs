/* Libellés DÉCIDÉS par le propriétaire, figés ici en un seul endroit : un seul libellé par notion, le même pour les mâles et les femelles
   (CLAUDE.md, « UN SEUL LIBELLÉ PAR NOTION »). Un retour en arrière, une variante ou un accord selon le sexe fait échouer ce test :
   on ne change une ligne d'ici qu'avec son accord.
   1. fonctions d'affichage : mouvements, motifs d'entrée, statuts, devenir d'un agneau, mode repro de naissance ;
   2. à l'écran et en PDF, mâle et femelle : fiche agneau (PC, mobile), fiche agnelle, registre, boutons de choix ;
   3. code : aucune forme abandonnée (« Née IA », « Renouvelée », « Vendue », « Morte », « Perdue », « Morts-nés », « Gardée au tri »…) dans un texte. Jeu synthétique. */
import { chromium } from 'playwright';
import { readFileSync } from 'fs';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { deposerImport, enFichier } from './lib/porte_import.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));

// ---------------------------------------------------------------- 3. code source (commentaires retirés, lignes gardées)
const blanc = c => c.replace(/[^\n]/g, ' ');
const html = process.env.OVILOG_SOURCE ? readFileSync(process.env.OVILOG_SOURCE, 'utf8') : readFileSync(new URL('../www/index.html', import.meta.url), 'utf8');
const src = html.replace(/\/\*[\s\S]*?\*\//g, blanc).replace(/<!--[\s\S]*?-->/g, blanc).split('\n').map(l => l.replace(/^\s*\/\/.*$/, '').replace(/\s\/\/ .*$/, ''));
const ABANDONNES = /Née (IA|EP|RE|MN)\b|Née (par |en )?(insém|retour|monte|épong)|\bRenouvelée?s?\b|\bMortes?\b(?<!Mort)|\bVendue?s?\b(?<!Vendu|Vendus)|\bPerdue?s?\b(?<!Perdu)|\bAutoconsommée?s?\b(?<!Autoconsommé)|\bDécédée?s?\b|\b[Mm]ort(s|es)-n[ée]|\b[Mm]ort\(s\)-n[ée]|\b[Mm]ort' \+ \([^)]*\) \+ '-n[ée]/i;   // « Morts-nés », écrit d'un bloc ou en morceaux
const TABLE = l => /^const CONVERSION_TYPES_MOUVEMENT = /.test(l.trim());
const fautes = src.map((l, i) => [i + 1, (l.match(new RegExp(ABANDONNES.source, 'g')) || [])]).filter(([n, m]) => m.length && !TABLE(src[n - 1])).map(([n, m]) => n + ' : ' + m.join(', '));
eq(fautes, [], 'forme abandonnée écrite dans le code');
// « Gardée au tri » : abandonné, « Gardée (renouvellement) » partout, fiches comprises (décidé le 08/12)
eq(src.map((l, i) => [i + 1, l]).filter(([, l]) => /[Gg]ardées? au tri|gardées'\) \+ ' au tri'/.test(l)).map(([n]) => n), [], '« Gardée au tri » écrit dans le code (doit être « Gardée (renouvellement) »)');
// « Achetée » : valeur interne de deux tableaux seulement (jamais affichée), le mot affiché est « Acheté »
eq(src.map((l, i) => [i + 1, l]).filter(([, l]) => /['"`>]Achetée(?![a-z])/.test(l) && !/a\.origine === 'née' \? 'Née' : 'Achetée'|\['Achetée', 'Acheté'\]/.test(l)).map(([n]) => n), [], '« Achetée » affiché (doit être « Acheté »)');

const browser = await chromium.launch(LAUNCH), erreurs = [];
for (const pc of [true, false]) {
  const T = pc ? 'PC' : 'mobile', ctx = await browser.newContext({ viewport: pc ? { width: 1400, height: 950 } : { width: 390, height: 844 } });
  if (pc) await ctx.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
  const page = await ctx.newPage(); await page.clock.setFixedTime(new Date('2026-12-24T09:00:00'));
  page.on('pageerror', e => erreurs.push(e.message)); page.on('dialog', d => d.accept());
  await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);
  await page.evaluate(() => {
    DB = migrateData({}); saveData = () => true; DB.campagneDebut = 2026; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true;
    DB.exploitation = Object.assign(DB.exploitation || {}, { indicatifMarquage: '000456' }); DB.lots = []; DB.registre = { brebis: {}, beliers: {}, agnelles: {} };
    const f = (id, n, o) => Object.assign({ id, eid: '2500000456' + n, statut: 'active', createdAt: 1, echographies: [], agnelages: [], sanitaire: [], notes: [], controleLaitier: [], modesRepro: [], mouvements: [] }, o || {});
    let k = 71000; window.agneaux = {};
    const ag = (cle, sexe, o) => { const eid = '2500000456' + (++k); window.agneaux[cle + '/' + sexe] = eid; return Object.assign({ id: 'l' + k, sexe, eid, adopte: false, sanitaire: [], mouvements: [{ type: 'Entrée', cause: 'Naissance', date: '2026-11-05' }] }, o || {}); };
    const sortie = (statutFinal, type) => ({ statutFinal, mouvements: [{ type: 'Entrée', cause: 'Naissance', date: '2026-11-05' }, { type, date: '2026-12-01' }] });
    DB.brebis = ['IA', 'EP', 'RE', 'MN'].map((c, i) => f('b' + c, 51001 + i, { agnelages: [{ id: 'a' + c, date: '2026-11-05', campagne: 2026, codeRepro: c, lambs: ['Mâle', 'Femelle'].map(s => ag(c, s)) }] }));
    DB.brebis.push(f('bs', 51010, { agnelages: [{ id: 'as', date: '2026-11-05', campagne: 2026, codeRepro: 'MN', lambs: ['Mâle', 'Femelle'].flatMap(s => [ag('vendu', s, sortie('vendu', TYPE_MVT.VENTE)), ag('mort', s, sortie('mort', TYPE_MVT.MORT)), ag('inventaire', s, sortie('inventaire', TYPE_MVT.INVENTAIRE))]).concat(ag('gardee', 'Femelle', { triStatut: 'gardée' })) }] }));
  });

  // 1. fonctions d'affichage
  const F = await page.evaluate(() => {
    const e = (cause, a) => libelleTypeMouvement({ type: 'Entrée', cause }, Object.assign({ eid: '250000078971190', mouvements: [] }, a || {}));
    const lamb = eid => findLambByEid(eid), dev = c => ['Mâle', 'Femelle'].map(s => devenirAgneauFiche(lamb(agneaux[c + '/' + s]), DB.brebis[4]));
    return {
      sorties: [TYPE_MVT.VENTE, TYPE_MVT.VENTE_REPRO, TYPE_MVT.MORT, TYPE_MVT.PERTE, TYPE_MVT.AUTOCONSO, TYPE_MVT.INVENTAIRE].map(t => libelleTypeMouvement({ type: t })),
      choix: [TYPE_MVT.VENTE, TYPE_MVT.VENTE_REPRO, TYPE_MVT.MORT, TYPE_MVT.PERTE, TYPE_MVT.AUTOCONSO].map(libelleChoixTypeMouvement),
      anciens: ['Morte', 'Vendue', 'Vendu', 'Vendue reproduction'].map(t => libelleTypeMouvement({ type: t })),
      entrees: [e('Achat'), e('Import Nouveaux animaux (achetée)'), e('Naissance'), libelleTypeMouvement({ type: 'Naissance' }), e('Tri (renouvellement)'), e('Renouvellement (agnelle devenue brebis)'), e('Création (ajout manuel)')],
      statuts: [['vendue', 'vendu'], ['morte', 'mort'], ['vendue reproduction', 'vendu reproduction'], ['perdue', 'perdu'], ['autoconsommée', 'autoconsommé'], ['sortie inventaire', 'sorti inventaire']].map(l => l.map(s => libelleStatutBrebis({ statut: s }))),
      devenir: ['IA', 'vendu', 'mort', 'inventaire'].map(dev), gardee: devenirAgneauFiche(lamb(agneaux['gardee/Femelle']), DB.brebis[4]),
      mortNes: [devenirAgneauFiche({ sexe: 'Mort-né' }), devenirAgneauFiche({ sexe: 'Mort-né', avorton: true })], repro: ['IA', 'EP', 'RE', 'MN'].map(libelleNeRepro),
      portees: [[1, 'Mâle'], [2, 'Mâle'], [1, 'Femelle'], [2, 'Femelle'], [1], [2]].map(([n, s]) => resumeAgnelage({ lambs: Array.from({ length: n }, () => ({ sexe: 'Mort-né', sexeMortNe: s })) })) };
  });
  eq(F.sorties, ['Vente', 'Vente reproduction', 'Mort', 'Perte', 'Autoconsommation', 'Mise à jour inventaire'], T + ' : mouvements de sortie');
  eq(F.choix, ['Vente', 'Vente reproduction', 'Mort', 'Perte', 'Autoconsommation'], T + ' : boutons de sortie');
  eq(F.anciens, ['Mort', 'Vente', 'Vente', 'Vente reproduction'], T + ' : anciens types des données, lus avec le libellé décidé');
  eq(F.entrees, ['Achat', 'Achat', 'Naissance', 'Naissance', 'Gardée (renouvellement)', "Passage d'agnelle à brebis", 'Autre entrée'], T + ' : mouvements d\'entrée');
  eq(F.statuts, [['Vendu', 'Vendu'], ['Mort', 'Mort'], ['Vendu (reproduction)', 'Vendu (reproduction)'], ['Perdu', 'Perdu'], ['Autoconsommé', 'Autoconsommé'], ['Mise à jour inventaire', 'Mise à jour inventaire']], T + ' : statuts, femelle et mâle identiques');
  eq(F.devenir, [['Sous la mère', 'Sous la mère'], ['Vendu', 'Vendu'], ['Mort', 'Mort'], ['Mise à jour inventaire', 'Mise à jour inventaire']], T + ' : devenir d\'un agneau, mâle et femelle identiques');
  eq([F.gardee, F.mortNes], ['Gardée (renouvellement)', ['Mort-né', 'Avorton']], T + ' : devenir : gardée, mort-né, avorton');
  eq(F.portees, ['1 mâle mort-né', '2 mâles mort-nés', '1 femelle mort-née', '2 femelles mort-nées', '1 mort-né', '2 mort-nés'], T + ' : résumé d\'une mise bas : « mort » invariable');
  for (const v of pc ? ['misebas-rapide', 'registre'] : ['registre']) check(await page.evaluate(x => { registreView = 'agnelage'; render(x); const t = document.getElementById('app').innerText; return /Mort-nés/i.test(t) && !/Morts-nés/i.test(t); }, v), T + ' : écran ' + v + ' : « Mort-nés »');
  eq(F.repro, ['Né IA', 'Né EP', 'Né RE', 'Né MN'], T + ' : mode repro de naissance');

  // 2. à l'écran : fiche agneau, mâle et femelle
  const fiche = cle => page.evaluate(c => { currentAgneauEid = agneaux[c]; ficheAgneauTabEid = currentAgneauEid; ficheAgneauTab = 'ident'; render('agneau-detail'); return document.getElementById('app').innerText.replace(/\s+/g, ' '); }, cle);
  for (const s of ['Mâle', 'Femelle']) {
    if (pc) for (const c of ['IA', 'EP', 'RE', 'MN']) { const t = await fiche(c + '/' + s); check(t.includes('Né ' + c) && !/Née (IA|EP|RE|MN)/.test(t), T + ' : fiche agneau ' + s + ' : « Né ' + c + ' » : ' + t.slice(0, 160)); }
    for (const [c, l] of [['vendu', 'Vendu'], ['mort', 'Mort']]) { const t = await fiche(c + '/' + s); check(new RegExp('(^|[^A-Za-zé])' + l + '(?![a-zé])').test(t) && !/Vendue|Morte/.test(t), T + ' : fiche agneau ' + s + ' : « ' + l + ' » : ' + t.slice(0, 200)); }
  }
  // agnelle gardée née IA (femelle par nature) : même pastille « Né IA » ; PDF des fiches
  if (pc) {
    const t = await page.evaluate(() => { const eid = agneaux['IA/Femelle']; DB.agnelles = [{ id: 'g', eid, origine: 'née', motherEid: DB.brebis[0].eid, dateEntree: '2026-12-01', sanitaire: [], notes: [], modesRepro: [], mouvements: [{ type: 'Naissance', date: '2026-11-05' }, { type: 'Entrée', cause: 'Tri (renouvellement)', date: '2026-12-01' }] }]; currentAgnelleId = 'g'; ficheAgnelleTabId = 'g'; ficheAgnelleTab = 'mouv'; render('agnelle-detail'); return document.getElementById('app').innerText.replace(/\s+/g, ' '); });
    check(/Né IA/.test(t) && !/Née IA/.test(t) && /Naissance/.test(t) && /Gardée \(renouvellement\)/.test(t), 'PC : fiche agnelle : « Né IA », « Naissance », « Gardée (renouvellement) » : ' + t.slice(0, 400));
  }
  // pastille d'origine : « Acheté », bélier et agnelle ; la donnée reste « achetée » ; l'import lit « achetée » et « acheté »
  const ach = await page.evaluate(pc => {
    const e = [{ type: 'Entrée', cause: 'Achat', date: '2026-12-15' }], x = { origine: 'achetée', dateEntree: '2026-12-15', createdAt: 1, sanitaire: [], notes: [], modesRepro: [], mouvements: e };
    DB.agnelles = (DB.agnelles || []).concat(Object.assign({ id: 'ga', eid: '250000078971190' }, x)); DB.beliers = [Object.assign({ id: 'ra', eid: '250000078961191', statut: 'actif' }, x)];
    const t = () => document.getElementById('app').innerText.replace(/\s+/g, ' '), o = [];
    currentAgnelleId = 'ga'; ficheAgnelleTabId = 'ga'; ficheAgnelleTab = 'ident'; render('agnelle-detail'); o.push(t());
    if (pc) { currentBelierId = 'ra'; render('belier-detail'); o.push(t()); }
    render('agnelles'); [...document.querySelectorAll('.tri-onglet, .tab-btn')].find(b => b.textContent.trim() === 'Gardées').click(); o.push(t());
    return { ecrans: o, donnee: DB.agnelles.find(a => a.id === 'ga').origine };
  }, pc);
  ach.ecrans.forEach((x, i) => check(/(^|[^a-zé])Acheté(?![a-zé])/.test(x) && !/Achetée(?!s)/.test(x), T + ' : pastille d\'origine « Acheté » (écran ' + i + ') : ' + x.slice(0, 300)));
  eq(ach.donnee, 'achetée', T + ' : donnée inchangée');
  if (pc) {
    await deposerImport(page, enFichier('achats.xlsx', { Agnelles: [['Origine', 'N° officiel (ou EID)', 'Date (tri ou entrée)'], ...['achetée', 'acheté', 'Acheté', 'née'].map((o, i) => [o, (i === 3 ? '00045671' : '00078971') + (401 + i), '15/12/2026'])] }), { reponses: ['Des animaux achetés', 'Oui, achetés'] });
    eq(await page.evaluate(() => DB.agnelles.filter(a => /7140[1-4]$/.test(a.eid)).map(a => a.origine)), ['achetée', 'achetée', 'achetée', 'née'], T + ' : import : « achetée » et « acheté » lus pareil');
  }
  // registre : mêmes mots que les fiches, mâles et femelles
  const types = await page.evaluate(() => [...new Set(registreMouvementsRows().map(r => r.type))].sort());
  check(['Naissance', 'Mort', 'Vente', 'Mise à jour inventaire'].every(x => types.includes(x)) && types.every(x => ['Naissance', 'Achat', 'Gardée (renouvellement)', "Passage d'agnelle à brebis", 'Autre entrée', 'Vente', 'Vente reproduction', 'Mort', 'Perte', 'Mise à jour inventaire', 'Autoconsommation'].includes(x)), T + ' : registre : seulement des libellés décidés : ' + JSON.stringify(types));
  await ctx.close();
}
eq(erreurs, [], 'aucune erreur JavaScript');
await browser.close();
console.log('test_libelles_decides : OK (mouvements, entrées, statuts, devenir, mode repro ; mâles et femelles ; PC et mobile ; aucune forme abandonnée dans le code)');
