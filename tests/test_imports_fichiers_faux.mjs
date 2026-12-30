/* Imports, fichiers FAUX ou abîmés (audit du 27/12, lot Imports). Avant : un onglet absent était remplacé par un autre (béliers créés comme brebis), des colonnes
   échangées ou le fichier d'un autre import enregistraient des chiffres faux, une ligne vide arrêtait la lecture, un cahier SIEOL sans résumé donnait des contrôles
   sans date sans le dire, une sauvegarde vide remplaçait tout sans un mot. Fichiers fabriqués ici d'après les VRAIS modèles, données fictives.
   Échoue avec le code d'avant. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { deposerImport, enFichier, enregistrerImport, texteImport } from './lib/porte_import.mjs';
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
// par la porte commune : { t (écran), enregistrer (bouton présent) }
const porte = async (fichier, o) => { await deposerImport(p, fichier, Object.assign({ enregistrer: false }, o)); return { t: await texteImport(p), enregistrer: !!(await p.$('#ic-enregistrer, #id-enregistrer, #ia-enregistrer')) }; };
const clair = async (fichier, m) => { const r = await porte(fichier).catch(e => ({ t: e.message })); const etat = await p.evaluate(() => [currentView, (document.querySelector('#pi-message') || {}).innerText || '']); const t = r.t + ' ' + etat[1]; check(!r.enregistrer && /ne reconnaît pas|ne sait pas|n'est pas|Où est|À quoi|Rien à importer|Aucun|Est-ce bien ça/i.test(t), m + ' : ' + t); return t; };
// ---- 1. Nouveaux animaux : onglets
{
  const na = o => enFichier('fichier.xlsx', o), B = ['née', '00001253101', '12-10-2026', 'actif'], M = ['née', '00001253201', '12-10-2026', 'actif'], A = ['née', '00001253301', '12-10-2026'];
  const nb = () => p.evaluate(() => [DB.brebis.length, DB.beliers.length, DB.agnelles.length]);
  await base();
  await porte(na({ 'Béliers': [...V, T['Béliers'], M], Agnelles: [...V, T.Agnelles, A] }), { reponses: ['Non, nés ici, oubliés'] }); await enregistrerImport(p);
  eq(await nb(), [4, 1, 1], 'onglet Brebis absent : un bélier et une agnelle, aucune brebis créée');
  // onglet renommé : jamais rangé en brebis en silence
  await base();
  let r = await porte(na({ Brebis: [...V, T.Brebis, B], 'Mes béliers': [...V, T['Béliers'], M], Agnelles: [...V, T.Agnelles] }), { reponses: ['Non, nés ici, oubliés'] });
  check(/1 brebis, 1 bélier/.test(r.t), 'onglet « Mes béliers » : lu comme béliers : ' + r.t);
  await base();
  await porte(na({ brebis: [...V, T.Brebis, B], BELIERS: [...V, T['Béliers'], M], Agnelles: [...V, T.Agnelles], Instructions: [['Lisez-moi']] }), { reponses: ['Non, nés ici, oubliés'] }); await enregistrerImport(p);
  eq(await nb(), [5, 1, 0], 'majuscules, accents, ancienne feuille d\'aide : bien rangés');
  // onglet sans nom utile : la catégorie est demandée, jamais devinée
  await base();
  let q = ''; try { await porte(na({ Feuil1: [...V, T.Brebis, B] }), { reponses: ['Non, nés ici, oubliés'] }); } catch (e) { q = e.message; }
  check(/Ce sont|ce sont/.test(q), 'aucun onglet attendu : « ce sont des brebis, des béliers, des agnelles ? » demandé : ' + q);
  // colonnes échangées, en trop, ligne vide au milieu, exemple du modèle
  const melange = r0 => [r0[3], r0[1], 'bleu', r0[0], r0[2]];
  await base();
  r = await porte(na({ Brebis: [...V, [], melange(T.Brebis).map((x, i) => (i === 2 ? 'Couleur' : x)), melange(B), [], melange(['née', '00000051001', '12-09-2026', 'actif'])], 'Béliers': [...V, T['Béliers']], Agnelles: [...V, T.Agnelles] }), { reponses: ['Non, nés ici, oubliés'] });
  check(/Pas repris du fichier : Couleur/.test(r.t), 'colonne en trop : nommée : ' + r.t);
  await enregistrerImport(p);
  eq(await p.evaluate(() => DB.brebis.slice(4, 5).map(x => [x.eid, x.statut, x.dateEntree])), [['250000001253101', 'active', '2026-10-12']], 'colonnes échangées : bien lues par leur titre');
}
// ---- 2. N° de travail : ligne vide au milieu, colonnes échangées, sans n° officiel
{
  const H = ['N° officiel (ou EID)', "N° d'ordre", 'N° de travail complet', 'N° de travail'], C = 'Correspondance SIEOL', F = rows => enFichier('fichier.xlsx', { [C]: rows });
  await base();
  const r = await porte(F([...V, H, ['00001253003', '', '', '303'], [], ['', '', '', '999'], ['00001253004', '', '', '304'], ['00001299999', '', '', '9999']]));
  check(/ligne 7/i.test(r.t) && !/\bEID\b/.test(r.t), 'N° de travail : ligne sans n° officiel dite, jamais « EID » : ' + r.t);
  check(/99999/.test(r.t), 'n° officiel absent d\'Ovilog : dit : ' + r.t);
  await enregistrerImport(p);
  eq(await p.evaluate(() => [DB.brebis.length, ...DB.brebis.slice(2).map(x => x.numeroCourtTravailSieol)]), [4, '303', '304'], 'ligne vide au milieu : la suite est lue, aucune fiche créée');
  await base();
  await porte(F([...V, [H[3], H[0], H[2]], ['3303', '00001253003', '230303']])); await enregistrerImport(p);
  eq(await p.evaluate(() => [DB.brebis[2].numeroCourtTravailSieol, DB.brebis[2].numeroLongTravailSieol]), ['3303', '230303'], 'colonnes échangées : n° de travail et n° complet justes');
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
  await porte(enFichier('fichier.xlsx', { 'Contrôle laitier': [...V, ['', '06-02-2027', '06-01-2027'], [H[1], H[3], H[2]], ['301', '900', '1500/01']] })); await enregistrerImport(p);
  eq(await p.evaluate(() => DB.brebis[0].controleLaitier.map(c => [c.controle, c.quantite, c.date]).sort()), [[1, 1500, '2027-01-06'], [2, 900, '2027-02-06']], 'contrôles et dates suivent leur colonne');
  await clair(enFichier('fichier.xlsx', { 'Contrôle laitier': [...V, [], ['Nom', 'Prénom'], ['a', 'b']] }), 'titres absents : rien d\'importé, dit');
}
// ---- 5. Cahier SIEOL sans résumé : la date est demandée, jamais inventée ; avec le résumé, aucune question
{
  await base();
  const cahier = enFichier('f.csv', 'numero_visuel_sieol;ctl1_ml;ctl1_ano\n301;1500;\n302;1200;\n');
  let q = ''; try { await porte(cahier, { reponses: ['à la traite'] }); } catch (e) { q = e.message; }
  check(/date/i.test(q), 'cahier seul : date demandée : ' + q);
  const r = await deposerImport(p, [cahier, enFichier('r.csv', 'num_controle;date_controle;lait_total;nb_brebis\n1;06/01/2027;500;2\n')], { enregistrer: false });
  eq(r.questions, [], 'avec le résumé : plus de question');
}
// ---- 5 bis. Bilan de lactation SIEOL (CSV) : colonnes échangées, autre fichier
{
  const H = 'numero_visuel_sieol;num_lactation;ref;ano_repro;date_mise_bas;taille_portee;mode_repro;ano_lact;';
  for (const [nom, t] of [['à leur place', H + 'lact_totale;duree_traite;indice_cumule;classe_par_quart\n301;3;;;05/11/2025;2;IA;;312,5;180;104;2\n'], ['échangées', H + 'duree_traite;lact_totale;classe_par_quart;indice_cumule\n301;3;;;05/11/2025;2;IA;;180;312,5;2;104\n']]) {
    await base(); const r = await porte(enFichier('f.csv', t)); check(r.enregistrer, 'Bilan CSV, colonnes ' + nom + ' : ' + r.t); await enregistrerImport(p);
    eq(await p.evaluate(() => { const l = DB.bilanLactation[0]; return [l.dateMiseBas, l.lactTotale, l.dureeTraite, l.classeParQuart]; }), ['2025-11-05', 312.5, 180, 2], 'Bilan CSV, colonnes ' + nom);
  }
  await base(); await clair(enFichier('f.csv', '301;3;;;05/11/2025;2;IA;;312,5;180;104;2\n'), 'Bilan CSV sans titres : jamais deviné');
  await clair(enFichier('f.csv', 'machin;truc\n1;500\n'), 'autre CSV : rien d\'importé, dit');
}
// ---- 6. PDF abîmé, en français
{
  await base(); await p.evaluate(() => { parametresTab = 'imports'; render('parametres'); });
  await p.setInputFiles('#pi-fichier', { name: 'x.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 abimé') }); await p.waitForSelector('#pi-message .msg-charte', { timeout: 15000 });
  const t = await p.textContent('#pi-message'); check(/n'est pas un PDF lisible|abîmé/.test(t) && !/Invalid/.test(t), 'PDF abîmé : ' + t);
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
