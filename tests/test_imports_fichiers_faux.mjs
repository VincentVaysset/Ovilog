/* Imports, fichiers FAUX ou abîmés (audit du 27/12, lot Imports). Avant : un onglet absent était remplacé par un autre (béliers créés comme brebis), des colonnes
   échangées ou le fichier d'un autre import enregistraient des chiffres faux, une ligne vide arrêtait la lecture, un cahier SIEOL sans résumé donnait des contrôles
   sans date sans le dire, une sauvegarde vide remplaçait tout sans un mot. Fichiers fabriqués ici d'après les VRAIS modèles, données fictives.
   Échoue avec le code d'avant. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { TITRES_NOUVEAUX_ANIMAUX as T } from './lib/titres_modeles.mjs';
const check = (c, m) => { if (!c) throw new Error('FAIL: ' + m); };
const eq = (a, b, m) => check(JSON.stringify(a) === JSON.stringify(b), m + ' : ' + JSON.stringify(a) + ' au lieu de ' + JSON.stringify(b));
const XM = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const b = await chromium.launch(LAUNCH);
const p = await (await b.newContext({ viewport: { width: 1500, height: 1000 }, acceptDownloads: true })).newPage();
const err = [], dialogues = []; let accepter = true;
p.on('pageerror', e => err.push(e.message)); p.on('dialog', d => { dialogues.push(d.message()); accepter || d.type() === 'alert' ? d.accept() : d.dismiss(); });
await p.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test' }; });
await p.goto(URL_APP, { waitUntil: 'load' }); await p.waitForTimeout(200);
const base = suivi => p.evaluate(suivi => {
  const f = (n, c, l) => ({ id: 'b' + n, eid: '2500000012' + n, statut: 'active', createdAt: 1, numeroCourtTravailSieol: c, numeroLongTravailSieol: l, echographies: [], agnelages: [], sanitaire: [], notes: [], modesRepro: [], controleLaitier: [], mouvements: [{ id: 'm' + n, type: 'Entrée', cause: 'Achat', date: '2024-01-01' }] });
  DB.campagneDebut = 2026; DB.campagneInitialisee = true; DB.campagneDateDemarrage = '2026-10-01'; DB.exploitation = Object.assign(DB.exploitation || {}, { nom: 'GAEC du Test', typeSuivi: suivi, indicatifMarquage: '000012' });
  DB.brebis = [f('53001', '301', '230301'), f('53002', '302', '230302'), f('53003', null, null), f('53004', null, null)];
  DB.beliers = []; DB.agnelles = []; DB.lactationModele = []; DB.bilanLactation = []; DB.resumeControleLaitier = []; DB.registre = { brebis: {}, beliers: {}, agnelles: {} };
  document.querySelectorAll('.sheet-overlay,.modal-overlay').forEach(x => x.remove()); saveData(DB);
}, suivi || 'cls');
const xl = async sheets => ({ name: 'fichier.xlsx', mimeType: XM, buffer: Buffer.from(await p.evaluate(async s => Array.from(await buildXlsxWorkbook(s.map(([name, rows]) => ({ name, rows })))), sheets)) });
const jouer = async (vue, champ, fichier, bouton) => {
  await p.evaluate(v => render(v), vue); await p.setInputFiles(champ, fichier); await p.waitForTimeout(350);
  return p.evaluate(([champ, bouton]) => { const v = s => { const e = document.querySelector(s); return !!e && !e.classList.contains('hidden') && e.offsetParent !== null; }, z = document.querySelector(champ).parentElement;
    return { erreur: [...document.querySelectorAll('.error-box:not(.hidden)')].map(x => x.innerText).join(' '), avis: (z.querySelector('.import-avis-lecture') || {}).innerText || '', confirmer: v(bouton), texte: document.getElementById('app').innerText.replace(/\s+/g, ' ') }; }, [champ, bouton]);
};
const V = [[], [], []];
// ---- 1. Nouveaux animaux : onglets
{
  const na = (o) => xl(Object.entries(o)), B = ['née', '00001253101', '12-10-2026', 'actif'], M = ['née', '00001253201', '12-10-2026', 'actif'], A = ['née', '00001253301', '12-10-2026'];
  const imp = async f => jouer('import-nouveaux-animaux', '#import-nouveaux-animaux-file', f, '#btn-confirm-import-nouveaux-animaux');
  await base(); await p.evaluate(() => { DB.campagneInitialisee = true; });
  let r = await imp(await na({ 'Béliers': [...V, T['Béliers'], M], Agnelles: [...V, T.Agnelles, A] }));
  check(/Onglet « Brebis » absent du fichier : aucune brebis lue/.test(r.avis) && r.confirmer, 'onglet Brebis absent : dit : ' + JSON.stringify(r));
  await p.evaluate(() => document.querySelector('.na-nature') && document.querySelectorAll('.na-nature')[0].click()); await p.click('#btn-confirm-import-nouveaux-animaux'); await p.waitForTimeout(200);
  eq(await p.evaluate(() => [DB.brebis.length, DB.beliers.length, DB.agnelles.length]), [4, 1, 1], 'onglet Brebis absent : un bélier et une agnelle, aucune brebis créée');
  await base();
  r = await imp(await na({ Brebis: [...V, T.Brebis, B], 'Mes béliers': [...V, T['Béliers'], M], Agnelles: [...V, T.Agnelles] }));
  check(/Onglet « Mes béliers » non reconnu : aucun animal n'y est lu/.test(r.avis) && /Onglet « Béliers » absent/.test(r.avis), 'onglet renommé : signalé dans l\'aperçu : ' + r.avis);
  r = await imp(await na({ brebis: [...V, T.Brebis, B], BELIERS: [...V, T['Béliers']], Agnelles: [...V, T.Agnelles], Instructions: [['Lisez-moi']] }));
  check(r.avis === '' && r.confirmer, 'majuscules, accents, ancienne feuille d\'aide : aucun avis : ' + r.avis);
  r = await imp(await na({ Feuil1: [...V, T.Brebis, B] }));
  check(/Ce n'est pas le modèle « Nouveaux animaux »/.test(r.erreur) && /« Feuil1 »/.test(r.erreur) && !r.confirmer, 'aucun onglet attendu : refusé clairement : ' + r.erreur);
  // colonnes : échangées, en trop, décalées d'une ligne, exemple du modèle
  const melange = r0 => [r0[3], r0[1], 'bleu', r0[0], r0[2]];
  r = await imp(await na({ Brebis: [...V, [], melange(T.Brebis).map((x, i) => (i === 2 ? 'Couleur' : x)), melange(B), [], melange(['née', '00000051001', '12-09-2026', 'actif'])], 'Béliers': [...V, T['Béliers']], Agnelles: [...V, T.Agnelles] }));
  check(/« Couleur » non reconnue, laissée de côté/.test(r.avis) && /« Père »/.test(r.avis), 'colonne en trop et colonnes absentes : dites (peut-être un titre mal écrit) : ' + r.avis);
  { const plus = t => T[t].concat('Couleur'), r2 = await imp(await na({ Brebis: [...V, plus('Brebis'), B.concat(['', '', '', '', '', 'bleu'])], 'Béliers': [...V, plus('Béliers')], Agnelles: [...V, plus('Agnelles')] }));
    check(r2.avis === '' && r2.confirmer, 'toutes les colonnes attendues sont là : une colonne en plus ne dit rien : ' + r2.avis);
    const r3 = await imp(await na({ Brebis: [...V, plus('Brebis').map(x => (x === 'Mère (facultatif)' ? 'Mr' : x)), B], 'Béliers': [...V, T['Béliers']], Agnelles: [...V, T.Agnelles] }));
    check(/« Mr », « Couleur » non reconnues/.test(r3.avis) && /« Mère » absente/.test(r3.avis), 'titre mal écrit : l\'alerte reste : ' + r3.avis);
    r = await imp(await na({ Brebis: [...V, [], melange(T.Brebis).map((x, i) => (i === 2 ? 'Couleur' : x)), melange(B), [], melange(['née', '00000051001', '12-09-2026', 'actif'])], 'Béliers': [...V, T['Béliers']], Agnelles: [...V, T.Agnelles] })); }
  await p.click('#btn-confirm-import-nouveaux-animaux').catch(() => {}); await p.waitForTimeout(200);
  eq(await p.evaluate(() => DB.brebis.slice(4).map(x => [x.eid, x.statut, x.dateEntree]).slice(0, 1)), [['250000001253101', 'active', '2026-10-12']], 'colonnes échangées : bien lues par leur titre');
}
// ---- 2. N° de travail : ligne vide au milieu, colonnes échangées, sans n° officiel
{
  const H = ['N° officiel (ou EID)', "N° d'ordre", 'N° de travail complet', 'N° de travail'], C = 'Correspondance SIEOL';
  const imp = async rows => jouer('import-correspondance-sieol', '#import-corresp-sieol-file', await xl([[C, rows]]), '#btn-confirm-import-corresp-sieol');
  await base();
  let r = await imp([...V, H, ['00001253003', '', '230303', '303'], [], ['', '', '230999', '999'], ['00001253004', '', '230304', '304'], ['00001299999', '', '239999', '9999']]);
  check(/Ligne 7 : n° de travail sans n° officiel, laissée de côté/.test(r.texte) && /N° non trouvés/.test(r.texte) && !/EID/.test(r.texte), 'N° de travail : ligne sans n° officiel dite, plus de « EID » : ' + r.texte);
  await p.click('#btn-confirm-import-corresp-sieol'); await p.waitForTimeout(150);
  eq(await p.evaluate(() => DB.brebis.slice(2).map(x => x.numeroCourtTravailSieol)), ['303', '304'], 'ligne vide au milieu : la suite est lue');
  await base();
  await imp([...V, [H[3], H[0], H[2]], ['303', '00001253003', '230303']]); await p.click('#btn-confirm-import-corresp-sieol'); await p.waitForTimeout(150);
  eq(await p.evaluate(() => [DB.brebis[2].numeroCourtTravailSieol, DB.brebis[2].numeroLongTravailSieol]), ['303', '230303'], 'colonnes échangées : n° de travail et n° complet justes');
  r = await imp([...V, ['Colonne A', 'Colonne B'], ['00001253004', '304']]);
  check(/Ce n'est pas le modèle « N° de travail » : colonnes « N° officiel \(ou EID\) », « N° de travail » introuvables/.test(r.erreur) && !r.confirmer, 'titres absents : refusé : ' + r.erreur);
}
// ---- 3. Lactation : autre fichier, colonnes échangées, classe à sa place
{
  const H = ['N° de travail', 'Lactation totale (L, campagne)', 'Jours de traite (campagne)', 'Lactation moyenne', 'Classe par quart'];
  const imp = async (nom, rows) => jouer('import-lactation-modele', '#import-lact-modele-file', await xl([[nom, rows]]), '#btn-confirm-import-lact-modele');
  await base();
  let r = await imp('Correspondance SIEOL', [...V, ['N° officiel (ou EID)', "N° d'ordre", 'N° de travail complet', 'N° de travail'], ['301', '1', '200777', '301']]);
  check(/Ce n'est pas le modèle « Lactation CLS » : onglet « Lactation » absent/.test(r.erreur) && /Correspondance SIEOL/.test(r.erreur) && !r.confirmer, 'autre fichier donné : refusé clairement : ' + r.erreur);
  r = await imp('Lactation', [...V, [H[0], H[2], H[1], H[4], H[3]], ['301', '178', '285.4', '4', '258']]);
  check(r.confirmer && !/Indice cumulé/.test(r.texte), 'Lactation CLS : plus d\'« Indice cumulé » : ' + r.texte);
  await p.click('#btn-confirm-import-lact-modele'); await p.waitForTimeout(150);
  eq(await p.evaluate(() => { const l = DB.lactationModele[0]; return [l.lactationTotale, l.joursTraite, l.lactationMoyenne, l.classeParQuart, l.indiceCumule === undefined]; }), [285.4, 178, 258, '4', true], 'colonnes échangées : chiffres justes, classe à sa place');
  // import d'avant : la classe rangée dans l'indice cumulé n'est ni affichée comme un indice, ni une différence
  await p.evaluate(() => { DB.lactationModele = [{ eid: DB.brebis[0].eid, campagne: 2026, lactationTotale: 285.4, joursTraite: 178, lactationMoyenne: 258, indiceCumule: 4 }]; });
  r = await imp('Lactation', [...V, H, ['301', '285.4', '178', '258', '4']]);
  check(!r.confirmer && !/Déjà dans Ovilog, différent/.test(r.texte), 'même fichier réimporté : aucune fausse différence : ' + r.texte);
  eq(await p.evaluate(() => [indiceCumuleAffiche(DB.lactationModele[0]), indiceCumuleAffiche({ indiceCumule: 112 }), DB.lactationModele[0].indiceCumule]), [null, 112, 4], 'indice cumulé : une classe n\'est plus montrée comme un indice, donnée intacte');
  const CLO = ['N° de travail', H[1], H[2], H[3], 'Index ISOL', 'Index production'];
  r = await imp('Lactation', [...V, CLO, ['301', '285.4', '178', '', '104', '98']]);
  check(/« Classe par quart » introuvable/.test(r.erreur) && !r.confirmer, 'modèle CLO sur un élevage CLS : refusé : ' + r.erreur);
  await base('clo');
  await imp('Lactation', [...V, CLO, ['301', '285.4', '178', '', '104', '98']]); await p.click('#btn-confirm-import-lact-modele'); await p.waitForTimeout(150);
  eq(await p.evaluate(() => [DB.lactationModele[0].indexIsol, DB.lactationModele[0].indexProduction]), [104, 98], 'modèle CLO : lu comme avant');
}
// ---- 4. Contrôle laitier, modèle Ovilog : colonnes échangées
{
  await base();
  const H = ['N° officiel (ou EID), facultatif', 'N° de travail', 'Contrôle 1 (mL[/code])', 'Contrôle 2 (mL[/code])'];
  const imp = async rows => jouer('import-controle-laitier-modele', '#import-cl-modele-file', await xl([['Contrôle laitier', rows]]), '#btn-confirm-import-cl-modele');
  await imp([...V, ['', '06-02-2027', '06-01-2027'], [H[1], H[3], H[2]], ['301', '900', '1500/01']]); await p.click('#btn-confirm-import-cl-modele'); await p.waitForTimeout(150);
  eq(await p.evaluate(() => DB.brebis[0].controleLaitier.map(c => [c.controle, c.quantite, c.date]).sort()), [[1, 1500, '2027-01-06'], [2, 900, '2027-02-06']], 'contrôles et dates suivent leur colonne');
  const r = await imp([...V, [], ['Nom', 'Prénom'], ['a', 'b']]);
  check(/Ce n'est pas le modèle « Contrôle laitier »/.test(r.erreur) && !r.confirmer, 'titres absents : refusé : ' + r.erreur);
}
// ---- 5. Cahier SIEOL sans résumé : averti, jamais bloqué
{
  await base();
  const csv = t => ({ name: 'f.csv', mimeType: 'text/csv', buffer: Buffer.from(t) });
  let r = await jouer('import-controle-laitier-sieol', '#import-cl-cahier-file', csv('numero_visuel_sieol;ctl1_ml;ctl1_ano\n301;1500;\n302;1200;\n'), '#btn-confirm-import-cl');
  const lu = await p.evaluate(() => (document.getElementById('import-cl-sans-date') || {}).innerText || '');
  check(/C1 : contrôle sans date/.test(lu) && /fichier résumé/.test(lu) && r.confirmer, 'cahier seul : « sans date » dit, import possible : ' + lu + ' · ' + r.texte.slice(0, 300) + r.erreur);
  await p.setInputFiles('#import-cl-resume-file', csv('num_controle;date_controle;lait_total;nb_brebis\n1;06/01/2027;500;2\n')); await p.waitForTimeout(300);
  check(await p.evaluate(() => !document.getElementById('import-cl-sans-date')), 'avec le résumé : plus d\'avertissement');
}
// ---- 5 bis. Bilan de lactation SIEOL (CSV) : colonnes échangées, autre fichier
{
  await base();
  const csv = t => ({ name: 'f.csv', mimeType: 'text/csv', buffer: Buffer.from(t) }), H = 'numero_visuel_sieol;num_lactation;ref;ano_repro;date_mise_bas;taille_portee;mode_repro;ano_lact;';
  const imp = t => jouer('import-bilan-lactation', '#import-lact-file', csv(t), '#btn-confirm-import-lact');
  for (const [nom, t] of [['à leur place', H + 'lact_totale;duree_traite;indice_cumule;classe_par_quart\n301;3;;;05/11/2025;2;IA;;312,5;180;104;2\n'], ['échangées', H + 'duree_traite;lact_totale;classe_par_quart;indice_cumule\n301;3;;;05/11/2025;2;IA;;180;312,5;2;104\n'], ['sans titres', '301;3;;;05/11/2025;2;IA;;312,5;180;104;2\n']]) {
    await base(); const r = await imp(t); check(r.confirmer, 'Bilan CSV, colonnes ' + nom + ' : ' + r.erreur + r.texte.slice(0, 300)); await p.click('#btn-confirm-import-lact'); await p.waitForTimeout(150);
    eq(await p.evaluate(() => { const l = DB.bilanLactation[0]; return [l.dateMiseBas, l.lactTotale, l.dureeTraite, l.classeParQuart]; }), ['2025-11-05', 312.5, 180, 2], 'Bilan CSV, colonnes ' + nom);
  }
  const r = await imp('num_controle;lait_total\n1;500\n');
  check(/Ce n'est pas le Bilan de lactation de SIEOL/.test(r.erreur) && !r.confirmer, 'autre CSV : refusé : ' + r.erreur);
}
// ---- 6. PDF abîmé, en français
{
  await base();
  const r = await jouer('import-bilan-brebis-pdf', '#import-bb-file', { name: 'x.pdf', mimeType: 'application/pdf', buffer: Buffer.from('pas un pdf') }, '#btn-confirm-import-bb');
  await p.waitForTimeout(1200);
  const t = await p.evaluate(() => [...document.querySelectorAll('.error-box:not(.hidden)')].map(x => x.innerText).join(' '));
  check(/n'est pas un PDF lisible/.test(t) && !/Invalid/.test(t), 'PDF abîmé : ' + t);
}
// ---- 7. Sauvegarde : contenu dit avant de remplacer ; vide ; abîmée
{
  await base(); accepter = false;
  const restaurer = async (nom, texte) => { dialogues.length = 0; await p.evaluate(() => { parametresTab = 'sauvegarde'; render('parametres'); }); await p.setInputFiles('#import-file', { name: nom, mimeType: 'application/json', buffer: Buffer.from(texte) }); await p.waitForTimeout(300); return dialogues.join(' | '); };
  const s = await p.evaluate(() => JSON.stringify(Object.assign({}, DB, { brebis: DB.brebis.slice(0, 3), beliers: [{ id: 'x', eid: '250000001253900', statut: 'actif', mouvements: [], sanitaire: [] }] })));
  let t = await restaurer('troupeau-sauvegarde-2026-12-20.json', s);
  eq(t, 'Remplacer vos 4 brebis par la sauvegarde du 20/12/2026 (3 brebis), sur tous vos appareils ?', 'question : une seule phrase');
  t = await restaurer('troupeau-sauvegarde-2026-12-20.json', s.replace('GAEC du Test', 'EARL Voisin'));
  eq(t, 'Remplacer vos 4 brebis par la sauvegarde du 20/12/2026 (EARL Voisin, 3 brebis), sur tous vos appareils ?', 'sauvegarde d\'un autre élevage : son nom est dit');
  t = await restaurer('ovilog_backup_20261220_081500.json', s);
  check(/du 20\/12\/2026 \(3 brebis\)/.test(t), 'date de la sauvegarde automatique : ' + t);
  t = await restaurer('vide.json', '{"brebis":[]}');
  check(/date inconnue/.test(t) && /ATTENTION : cette sauvegarde est VIDE/.test(t), 'sauvegarde vide : dit : ' + t);
  for (const [nom, x] of [['coupée', s.slice(0, s.length / 2)], ['autre fichier', '{"a":1}'], ['fiches illisibles', '{"brebis":["x",null]}']]) {
    t = await restaurer('f.json', x);
    check(/n'est pas une sauvegarde Ovilog, ou il est abîmé/.test(t) && !/Remplacer/.test(t), 'sauvegarde ' + nom + ' : message clair, aucune question : ' + t);
  }
  eq(await p.evaluate(() => DB.brebis.length), 4, 'rien n\'est remplacé');
}
check(!err.length, 'aucune erreur : ' + err.join(' | '));
await b.close();
console.log('test_imports_fichiers_faux : OK');
