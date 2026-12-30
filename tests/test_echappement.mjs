/* Échappement des textes saisis ou importés à l'affichage (echapperHtml : & < > " '). Jeu SYNTHÉTIQUE (jeuPcEcrans) dont chaque texte libre reçoit des
   PIÈGES : balise injectée (<i data-piege>, <img onerror>), sortie d'attribut ("> et '>), chaîne JavaScript (L'agneau "Rex", '); alert(1); ('), « < 40 & plus ».
   1) tous les écrans de consultation, mobile 390 et PC 1500 : aucun élément injecté, aucune boîte native, aucun « &amp; / &lt; / &quot; / &#39; » visible
      (double échappement), et le texte piégé s'affiche tel qu'il a été saisi là où il est montré ;
   2) aller-retour : une note, un nom de lot, un évènement du calendrier saisis avec < & ' " sont rouverts, modifiés, enregistrés : le texte stocké est EXACTEMENT
      celui tapé (rien n'est converti en entités). Aucune donnée réelle, saveData remplacé. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { deposerImport } from './lib/porte_import.mjs';
import { jeuPcEcrans } from './lib/jeu_pc_ecrans.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));

// Pose les pièges dans le jeu (dans la page) : chaque texte libre reçoit une valeur piégée et repérable par son étiquette
function pieger() {
  const P = tag => `L'agneau "Rex" <i data-piege="${tag}">X</i> < 40 & plus '"><img data-piege="${tag}-img" src="x" onerror="window.__piege=1"> '); window.__piege=2; ('`;
  window.__PIEGE_VISIBLE = `L'agneau "Rex" <i data-piege=`;
  const tous = [...DB.brebis, ...DB.beliers, ...DB.agnelles];
  tous.forEach((a, i) => {
    a.notes = (a.notes || []).concat([{ id: 'np' + i, categorie: P('ncat'), texte: P('note'), date: '2026-12-08' }]);
    a.sanitaire = (a.sanitaire || []).concat([{ type: 'Traitement', sousType: 'Autre', produit: P('prod'), date: '2026-12-03', dose: 1, quantiteCc: 1, intervenant: P('interv'), commentaire: P('comsoin'), dureeJours: 1, bio: false, delaiLaitJours: 2, delaiViandeJours: 3, numeroOrdonnance: P('numord') }]);
    (a.mouvements || []).forEach(m => { if (m.acheteur) m.acheteur = P('ach'); });
    (a.echographies || []).forEach(e => { e.commentaire = P('echo'); });
    (a.agnelages || []).forEach(ag => (ag.lambs || []).forEach(l => { l.notes = [{ id: 'nl', categorie: P('lcat'), texte: P('lnote'), date: '2026-12-08' }]; (l.mouvements || []).forEach(m => { if (m.acheteur) m.acheteur = P('lach'); }); }));
  });
  DB.agnelles.forEach(a => { if (a.pere !== undefined) a.pere = P('pere'); if (a.mere !== undefined) a.mere = P('mere'); });
  DB.produits.autres = (DB.produits.autres || []).concat([P('prod')]);
  DB.produitsInfo[P('prod')] = { posologie: P('poso'), delaiAttente: 2, delaiLait: 2, delaiViande: 3 };
  DB.acheteurs = DB.acheteurs.concat([P('ach')]); DB.causesMortalite = DB.causesMortalite.concat([P('cause')]);
  DB.intervenants = [P('interv')]; DB.categoriesNotes = (DB.categoriesNotes || []).concat([P('ncat')]);
  DB.casParticuliers = (DB.casParticuliers || []).concat([P('cas')]);
  DB.lots.forEach((l, i) => { l.nom = P('lot' + i); });
  DB.ordonnances.forEach(o => { o.veterinaire = P('veto'); o.numero = P('ord'); });
  DB.exploitation = Object.assign(DB.exploitation || {}, { nom: P('expl'), adresse: P('adr'), telephone: P('tel'), indicatifMarquage: '000456' });
  DB.journal = (DB.journal || []).concat([{ type: (DB.typesJournal && DB.typesJournal[0]) || 'Autre', date: '2026-12-04', note: P('journal') }]);
  DB.mouvementsCollectifs = (DB.mouvementsCollectifs || []);
  // Lot 6 (28/12) : les 4 endroits trouvés par l'audit (causes de mort sur l'Accueil PC, brebis et agneaux ; acheteur d'un lot dans Mouvements PC ; nom de
  // l'exploitation à l'arrivée de Paramètres sur mobile) et les autres trouvés ensuite (n° de travail d'un bélier, « cas particulier » d'une écho, catégorie d'un soin)
  DB.exploitation.numeroCheptel = P('cheptel');
  DB.beliers.forEach((b, i) => { b.numeroTravailSieol = P('trav' + i); });
  DB.causesMortalite.push(P('causeB')); DB.causesMortaliteAgneaux = (DB.causesMortaliteAgneaux || []).concat([P('causeA')]);
  const base = DB.brebis.find(s => s.statut === 'active' && s.id !== 'B1');
  const morte = JSON.parse(JSON.stringify(base)); morte.id = 'BMORTE'; morte.eid = '250000045629991'; morte.agnelages = []; morte.statut = 'morte'; delete morte.numeroCourtTravailSieol; delete morte.numeroLongTravailSieol;
  morte.mouvements = [{ id: 'mm1', type: 'Mort', cause: P('causeB'), date: '2026-12-05' }];
  const vendue = JSON.parse(JSON.stringify(morte)); vendue.id = 'BVENDUE'; vendue.eid = '250000045629992'; vendue.statut = 'vendue';
  vendue.mouvements = [{ id: 'mv1', type: 'Vente', acheteur: P('achlot'), date: '2026-12-06', collectifId: 'MCP' }];
  DB.brebis.push(morte, vendue);
  DB.mouvementsCollectifs.push({ id: 'MCP', type: 'Vente', categorie: 'brebis', date: '2026-12-06', acheteur: P('achlot'), membres: [vendue.eid], annulable: true });
  const mere = DB.brebis.find(s => (s.agnelages || []).some(g => g.date >= '2026-10-01' && (g.lambs || []).length));
  mere.agnelages.find(g => g.date >= '2026-10-01').lambs.push({ id: 'lmort', eid: '', sexe: 'Mâle', statutFinal: 'mort', mouvements: [{ id: 'ml1', type: 'Mort', cause: P('causeA'), date: '2026-12-07' }] });
  const B1 = DB.brebis.find(s => s.id === 'B1'); B1.echographies = (B1.echographies || []).concat([{ id: 'esp', date: '2026-10-20', campagne: DB.campagneDebut, special: P('special'), type: 'constat' }]);
  B1.sanitaire.push({ id: 'sst', type: 'Autre', sousType: P('soustype'), produit: P('prod'), date: '2026-12-04', quantiteCc: 1, voie: P('voie'), intervenant: P('interv'), lot: P('flacon'), prescripteur: P('presc'), motif: P('motif'), dureeJours: 1, delaiLaitJours: 2, delaiViandeJours: 3 });
}

const VUES = [
  'home', 'list', 'beliers', 'agneaux', 'agnelles', 'agnelles-inventaire', 'inventaire', 'inventaire-actifs', 'sanitaire', 'sous-delai', 'ordonnances', 'produits-delais',
  ['journal', 'calendrierOnglet="calendrier"'], ['journal', 'calendrierOnglet="notes";notesCahierF={q:"",type:"",periode:"tout"}'], 'registre', 'controle-laitier', 'qualite', 'lots', 'mouvement-groupe', 'mouvements', 'traitements-collectifs', 'historique-echo', 'echo-rapide',
  'misebas-rapide', 'declaration-annuelle', 'liste-serie', 'soins-sans-bio',
  ['bilan-campagne', 'bilanCampagneTab="reproduction"'], ['bilan-campagne', 'bilanCampagneTab="lactation"'],
  ['parametres', 'parametresRubrique="exploitation";parametresTab="exploitation"'], ['parametres', 'parametresRubrique="listes";parametresTab="listes"'], ['parametres', 'parametresRubrique="campagne";parametresTab="campagne"'],
  ['parametres', 'parametresRubrique=null;parametresTab="exploitation"'], ['parametres', 'parametresRubrique="regles";parametresTab="regles"'], 'traitements-12-mois', 'attendues-traite', 'echographies', 'reglementaire',
  ['add-mouvement-belier', 'currentBelierId="bel1"'], ['sanitaire', 'editContext=null;carnetOnglet="soins"'], ['bilan-campagne', 'bilanCampagneTab="synthese"'],
  ['detail', 'currentSheepId="B1"', 'B1'], ['belier-detail', 'currentBelierId="bel1"', 'bel1'], ['belier-detail', 'currentBelierId="bel3"', 'bel3'],
  ['agnelle-detail', 'currentAgnelleId="ag1"', 'ag1'], ['agnelle-detail', 'currentAgnelleId="ag2"', 'ag2'],
  ['agneau-detail', 'currentAgneauEid=DB.brebis[0].agnelages[0].lambs[0].eid', '__agneau'],
  ['lot-search', 'currentLotId="L2"'], ['edit-lot', 'currentLotId="L1"'], ['lot-repro-detail', 'currentLotId="L1"'],
  ['add-note', 'currentSheepId="B1"'], ['add-mouvement', 'currentSheepId="B1"'], ['add-ordonnance', ''], ['add-lot-repro', '']
];

const browser = await chromium.launch(LAUNCH);
const fuites = [];
async function passe(nom, contexte, bureau) {
  const page = await (await browser.newContext(contexte)).newPage();
  await page.clock.setFixedTime(new Date('2026-12-10T09:00:00'));
  if (bureau) await page.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test' }; });
  const erreurs = [];
  page.on('pageerror', e => erreurs.push(e.message));
  page.on('dialog', d => { fuites.push(nom + ' : boîte native « ' + d.message() + ' »'); d.dismiss(); });
  await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);
  await page.evaluate(jeuPcEcrans); await page.evaluate(pieger);
  let vuesVues = 0;
  for (const v of VUES) {
    const [vue, prep, arg] = Array.isArray(v) ? v : [v, '', undefined];
    const etiquette = nom + ' ' + vue + (prep ? ' (' + prep + ')' : '');
    const r = await page.evaluate(({ vue, prep, arg }) => {
      try {
        if (prep) (0, eval)(prep);
        const a = arg === '__agneau' ? DB.brebis[0].agnelages[0].lambs[0].eid : arg;
        render(vue, a);
      } catch (e) { return { err: e.message }; }
      const app = document.getElementById('app'); const corps = document.body;
      const injectes = new Set(), entites = new Set(); let montre = false;
      const scanner = () => {
        document.querySelectorAll('details').forEach(d => { d.open = true; });
        corps.querySelectorAll('[data-piege]').forEach(e => injectes.add(e.tagName.toLowerCase() + ':' + e.getAttribute('data-piege')));
        const visible = (app ? app.innerText : '') + ' ' + ((document.getElementById('page-title') || {}).textContent || '');
        (visible.match(/&(amp|lt|gt|quot|#39|#x27);/g) || []).forEach(x => entites.add(x));
        if (visible.includes(window.__PIEGE_VISIBLE)) montre = true;
      };
      scanner();
      // onglets et segments de l'écran : chacun est ouvert à son tour (le contenu d'un onglet n'existe qu'une fois choisi)
      const SEL = '#app .fiche-tab-btn, #app .tab-btn, #app [role="tab"], #app .pc-onglets button, #app .seg-btn, #app .pc-seg2 button, #app .tri-onglet';
      const n = Math.min(document.querySelectorAll(SEL).length, 24);
      for (let i = 0; i < n; i++) { const b = document.querySelectorAll(SEL)[i]; if (!b) break; try { b.click(); } catch (e) {} scanner(); }
      return { injectes: [...injectes], entites: [...entites].slice(0, 3), piege: window.__piege || 0, montre, vue: currentView };
    }, { vue, prep, arg });
    if (r.err) { fuites.push(etiquette + ' : erreur au rendu ' + r.err); continue; }
    vuesVues++;
    if (r.injectes.length) fuites.push(etiquette + ' : éléments injectés ' + [...new Set(r.injectes)].join(', '));
    if (r.entites.length) fuites.push(etiquette + ' : double échappement visible ' + r.entites.join(' '));
    if (r.piege) fuites.push(etiquette + ' : code injecté exécuté');
    if (/^(detail|belier-detail|agnelle-detail|ordonnances|lots|produits-delais)$/.test(vue) && !r.montre) fuites.push(etiquette + ' : le texte piégé n\'est pas affiché tel qu\'il a été saisi');
    await page.evaluate(() => { window.__piege = 0; });
  }
  // Les 4 endroits de l'audit : le texte piégé est bien à l'écran, tel qu'il a été saisi (sinon le contrôle ci-dessus ne prouverait rien)
  const lieux = await page.evaluate(bureau => {
    const vu = (vue, prep) => { if (prep) (0, eval)(prep); render(vue); const t = document.getElementById('app').innerText; return n => t.includes('data-piege="' + n + '"'); };
    if (!bureau) { const p = vu('parametres', 'parametresRubrique=null'); return { 'Paramètres mobile, résumé Exploitation': p('expl') && p('cheptel') }; }
    const a = vu('home'), causes = [a('causeB'), a('causeA')];
    let lot = vu('mouvement-groupe')('achlot'); for (const b of document.querySelectorAll('#app .pc-onglets button, #app .tab-btn')) { if (lot) break; b.click(); lot = document.getElementById('app').innerText.includes('data-piege="achlot"'); }
    return { 'Accueil PC, causes de mort des brebis': causes[0], 'Accueil PC, causes de mort des agneaux': causes[1], 'Mouvements PC, acheteur du lot': lot };
  }, bureau);
  for (const [l, ok] of Object.entries(lieux)) if (!ok) fuites.push(nom + ' : ' + l + ' : le texte saisi n\'est pas affiché tel quel');
  await page.waitForTimeout(300);
  if (await page.evaluate(() => window.__piege || 0)) fuites.push(nom + ' : code injecté exécuté (différé)');
  erreurs.forEach(e => fuites.push(nom + ' : PAGEERROR ' + e));
  return { page, vuesVues };
}

const mobile = await passe('mobile', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, false);
const pc = await passe('PC', { viewport: { width: 1500, height: 950 } }, true);
if (fuites.length) { console.log(fuites.join('\n')); }
check(!fuites.length, fuites.length + ' fuite(s) d\'affichage (liste ci-dessus)');
console.log('OK 1 pièges sur ' + mobile.vuesVues + ' écrans mobiles et ' + pc.vuesVues + ' écrans PC : rien d\'injecté, rien d\'exécuté, aucun double échappement.');

// ================================================================ 2. aller-retour : rouvrir, modifier, enregistrer ne change jamais le texte stocké
const T = `poids < 40 & "gros" l'agneau <b>Rex</b>`;
const T2 = T + ` · revu l'été & "corrigé"`;
const aller = await mobile.page.evaluate(async ({ t, t2 }) => {
  const r = {};
  window.saveData = () => {};
  // note de brebis
  const b = DB.brebis[0]; b.notes = [{ id: 'nr', categorie: null, texte: t, date: '2026-12-08' }];
  editContext = { kind: 'notes', idx: 0 }; render('add-note', b.id);
  r.note = document.getElementById('f-texte').value;
  document.getElementById('f-texte').value = t2; document.getElementById('btn-save-note').click();
  r.noteStockee = b.notes[0].texte;
  // note d'agnelle
  const ag = DB.agnelles[0]; ag.notes = [{ id: 'na2', categorie: null, texte: t, date: '2026-12-08' }];
  currentAgnelleId = ag.id; editAgnelleContext = { kind: 'notes', idx: 0 }; render('add-note-agnelle');
  r.noteAg = document.getElementById('f-texte').value;
  document.getElementById('f-texte').value = t2; document.getElementById('btn-save-note').click();
  r.noteAgStockee = ag.notes[0].texte;
  // évènement du calendrier
  DB.journal = [{ type: DB.typesJournal[0], date: '2026-12-04', note: t }];
  calendrierEdition = 0; calendrierOnglet = 'calendrier'; render('journal');
  r.cal = document.getElementById('f-journal-note').value;
  document.getElementById('f-journal-note').value = t2; document.getElementById('btn-save-journal').click();
  r.calStockee = DB.journal[0].note;
  // nom d'un lot (mobile)
  const lot = DB.lots.find(l => l.id === 'L2'); lot.nom = t; lot.dateCreation = lot.dateCreation || '2026-11-15'; currentLotId = 'L2'; render('edit-lot');
  const champ = document.getElementById('f-edit-lot-nom');
  r.lot = champ ? champ.value : '(champ absent)';
  if (champ) { champ.value = t2; document.getElementById('btn-save-edit-lot').click(); }
  r.lotStocke = lot.nom;
  return r;
}, { t: T, t2: T2 });
eq([aller.note, aller.noteAg, aller.cal, aller.lot], [T, T, T, T], 'le texte rouvert dans son champ est exactement le texte stocké (note brebis, note agnelle, calendrier, lot)');
eq([aller.noteStockee, aller.noteAgStockee, aller.calStockee, aller.lotStocke], [T2, T2, T2, T2], 'après modification et enregistrement, le texte stocké est exactement le texte tapé, sans entité');
console.log('OK 2 aller-retour : notes (brebis, agnelle), évènement du calendrier et nom de lot rouverts, modifiés et enregistrés sans aucune conversion.');
// ================================================================ 2 bis. un nom ordinaire (apostrophe, « & », accents) s'affiche normalement : écrans, messages, PDF, Excel
{
  const NOM = `L'Étable d'Éloïse & Fils`;
  const r = await mobile.page.evaluate(async nom => {
    const vu = () => document.body.innerText, o = {};
    DB.exploitation.nom = nom; DB.exploitation.numeroCheptel = ''; parametresRubrique = null; render('parametres'); o['Paramètres'] = vu().includes(nom);
    DB.lots[0].nom = nom; render('lots'); o['Lots'] = vu().includes(nom);
    const boite = (f, sel) => { f(); const e = document.querySelector(sel), ok = !!e && e.closest('.sheet-overlay, .modal-overlay, .tri-snack').textContent.includes(nom); (e.closest('.sheet-overlay, .modal-overlay, .tri-snack')).remove(); return ok; };
    o['bandeau Annuler'] = boite(() => afficherSnackAnnuler('Vendu à ' + nom, () => {}), '#sup-snack-annuler');
    o['question'] = boite(() => questionCharte('Vendre 3 agneaux à ' + nom + ' ?', nom, 'Oui', 'Non', () => {}), '#qc-oui');
    o['message'] = boite(() => messageCharte('Partenaire ' + nom, nom), '#mc-titre');
    o['saisie non enregistrée'] = boite(() => alerteSaisieNonEnregistree('Vente à ' + nom + ' NON enregistrée', nom, () => {}, () => {}), '#sne-titre');
    // PDF : octets WinAnsi du texte, sans entité ni « ? » ; un accent en deux morceaux (fichier d'un Mac) est recomposé
    const lire = t => [...pdfTextBytes(t)].map(c => c.charCodeAt(0) === 0x92 ? '’' : c).join('');
    o['PDF'] = lire(nom) === nom && lire(nom.normalize('NFD')) === nom && lire('L’Été') === 'L’Été' && pdfExploitationNom() === nom;
    const oct = await buildFicheBrebisPdfBytes(DB.brebis.find(s => s.id === 'B1')), brut = Array.from(oct instanceof Uint8Array ? oct : new Uint8Array(oct), c => String.fromCharCode(c)).join('');
    o['fiche PDF'] = !/&(amp|lt|gt|quot|#39);/.test(brut);
    // Excel : la cellule relue par un lecteur XML rend le nom exact
    const xml = new DOMParser().parseFromString('<t>' + xlsxEscape(nom) + '</t>', 'text/xml'); o['Excel'] = xml.documentElement.textContent === nom;
    return o;
  }, NOM);
  const rates = Object.keys(r).filter(k => !r[k]);
  check(!rates.length, '« ' + NOM + ' » mal affiché : ' + rates.join(', '));
  console.log('OK 2 bis « ' + NOM + ' » s\'affiche normalement : ' + Object.keys(r).join(', ') + '.');
}
// ================================================================ 2 ter. textes IMPORTÉS : un fichier dont chaque case porte un piège, aperçu puis confirmation (PC)
{
  const { page } = pc, X = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  page.on('dialog', d => d.dismiss().catch(() => {}));
  const M = (v, t) => v + ` L'É & "x" <i data-piege="${t}">X</i>'"><img data-piege="${t}-img" src="x">`;
  const xl = async feuilles => Buffer.from(await page.evaluate(async s => Array.from(await buildXlsxWorkbook(s)), feuilles));
  const nom = ext => `L'<i data-piege="fichier">X</i>.` + ext, vides = n => Array.from({ length: n }, () => []);
  const EID = await page.evaluate(() => { DB.exploitation.typeSuivi = 'cls'; DB.campagneInitialisee = true; return DB.brebis[0].eid; });
  const NA = ['Origine', 'N° officiel (ou EID)', 'Date d\'entrée', 'Statut', 'Père', 'Mère', 'N° de travail complet', 'N° de travail', 'Provenance (vendeur, facultatif)', M('Colonne', 'titre')];
  const na = (o, e, i) => [o, e, M('hier', 'date' + i), M('active', 'statut' + i), M('Pere', 'pere' + i), M('Mere', 'mere' + i), M('250999', 'long' + i), M('599', 'court' + i), M('Vendeur', 'prov' + i), M('x', 'x' + i)];
  const lignesNA = [na('achetée', '25000001262' + '3801', 1), na(M('née', 'orig'), M('250', 'eid'), 2), na('née', EID, 3)];
  const CAS = [
    ['nouveaux animaux', null, 'xlsx', () => xl([['Brebis', lignesNA], ['Béliers', lignesNA.map(l => l.map(c => String(c).replace('3801', '3802')))], ['Agnelles', []]].map(([n, l]) => ({ name: n, rows: [...vides(3), NA, ...l] })))],
    ['import-lactation-modele', '#import-lact-modele-file', 'xlsx', () => xl([{ name: 'Lactation', rows: [...vides(3), ['N° de travail', 'Lactation totale (L, campagne)', 'Jours de traite (campagne)', 'Lactation moyenne', 'Classe par quart', M('Colonne', 'titre')], [M('777', 'num'), 300, 200, 1.5, M('3', 'classe')], [EID, M('300', 'lact'), M('200', 'jours'), M('1', 'moy'), M('2', 'classe2')]] }])],
    ['contrôle laitier, modèle', null, 'xlsx', () => xl([{ name: 'Contrôle laitier', rows: [...vides(3), ['', '', M('05-12-2026', 'dateCl')], ['N° officiel (ou EID)', 'N° de travail', 'Contrôle 1 (mL[/code])'], ['', M('777', 'num'), '1400'], [EID, '', M('1400', 'lait')], [EID, '', '1400/09'], ['', '888', '1400/03']] }])],
    ['n° de travail', null, 'xlsx', () => xl([{ name: 'N° de travail', rows: [...vides(3), ['N° officiel (ou EID)', 'N° d\'ordre', 'N° de travail complet', 'N° de travail'], [EID, '', M('250777', 'long'), M('777', 'court')], [M('250', 'eid'), '', '250778', '778']] }])],
    ['inséminations', null, 'xlsx', () => xl([{ name: 'Béliers', rows: [['Code IA', 'N° officiel', 'ISOL'], [M('641', 'code'), M('FR00001200101', 'off'), M('112', 'isol')], ['642', 'FR00001200102', M('113', 'isol2')]] }, { name: 'Brebis inséminées', rows: [['N° brebis', 'Code IA'], [M('777', 'num'), '642'], [EID, '642'], [EID, M('999', 'code2')]] }])],
    ['cellules', null, 'xlsx', () => xl([{ name: 'Cellules', rows: [['N° brebis', 'N° d\'échantillon', 'Cellules'], [M('777', 'num'), M('E1', 'ech'), M('5', 'cel')], [EID, M('E2', 'ech2'), '900000']] }])],
    ['bilan brebis', null, 'csv', () => Buffer.from('numero_visuel_sieol;date_mise_bas;lact_totale\n' + M('777', 'num') + ';' + M('x', 'date') + ';' + M('300', 'lact') + '\n543;20/01/2026;300\n')],
    ['cahier de contrôle', null, 'csv', () => Buffer.from('numero_visuel_sieol;num_lactation;ctl1_ml;ctl1_anomalie\n' + M('777', 'num') + ';' + M('2', 'nl') + ';1400;' + M('3', 'ano') + '\n778;2;1400;3\n')]
  ];
  const voir = () => page.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); const t = document.body.innerText; return { inj: [...new Set([...document.querySelectorAll('[data-piege]')].map(e => e.dataset.piege))], ent: (t.match(/&(amp|lt|gt|quot|#39);/g) || []).length, lu: t.includes('data-piege="') }; });
  const rates = [];
  for (const [vue, sel, ext, faire] of CAS) {
    await page.evaluate(() => document.querySelectorAll('.sheet-overlay, .modal-overlay').forEach(x => x.id === 'nav-drawer-overlay' || x.remove()));
    const F = [{ name: nom(ext), mimeType: ext === 'csv' ? 'text/csv' : X, buffer: await faire() }], vues = [];
    if (sel) { await page.evaluate(v => render(v), vue); await page.setInputFiles(sel, F[0]); await page.waitForTimeout(450); }
    else await deposerImport(page, vue === 'cahier de contrôle' ? F.concat({ name: 'R' + nom('csv'), mimeType: 'text/csv', buffer: Buffer.from('num_controle;date_controle;lait_total;nb_brebis\n1;20/01/2027;1500;10\n') }) : F, { enregistrer: false, date: vue === 'cellules' ? '2025-11-20' : '2027-01-20', reponses: ['C1', 'Autre jour', 'Un autre jour', 'Cellules', 'Oui, achetés', 'Des animaux achetés', 'à la traite', 'Je tape', 'Des brebis'], premier: true, vu: async () => { vues.push(await voir()); } });
    const avant = await voir(); vues.forEach(v => { avant.inj.push(...v.inj); avant.ent += v.ent; }); await page.evaluate(() => { const b = document.querySelector('[id^="btn-confirm-import"], #ic-enregistrer, #id-enregistrer, #ia-enregistrer'); if (b) b.click(); }); await page.waitForTimeout(80); const apres = await voir();
    if (avant.inj.length || apres.inj.length) rates.push(vue + ' : éléments injectés ' + [...new Set([...avant.inj, ...apres.inj])].join(', '));
    if (avant.ent || apres.ent) rates.push(vue + ' : double échappement'); if (!avant.lu) rates.push(vue + ' : le fichier piégé n\'a rien montré');
  }
  console.log(rates.join('\n')); check(!rates.length, 'imports : ' + rates.length + ' fuite(s)');
  console.log('OK 2 ter ' + CAS.length + ' imports : un texte piégé dans un fichier (cases, titres, nom du fichier) est montré tel quel, jamais injecté.');
}
await browser.close();
// 3) Calendrier : ses textes (types, notes d'évènement) passent par echapperHtml, jamais par xlsxEscape (réservé à Excel)
{
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8');
  const debut = src.indexOf('function renderJournal()'), fin = src.indexOf('\nfunction ', debut + 10);
  check(debut > 0 && fin > debut, 'renderJournal introuvable');
  check(!src.slice(debut, fin).includes('xlsxEscape('), 'renderJournal échappe encore avec xlsxEscape (echapperHtml attendu)');
  console.log('OK 3 Calendrier : textes échappés par echapperHtml.');
}
console.log('OK test_echappement');
