/* Calendrier › Notes (cahier de notes), PC et mobile. Jeu SYNTHÉTIQUE (indicatif 000456), aucune donnée réelle.
   1) données : chaque note d'un animal ACTIF (brebis, bélier, agnelle, agneau bouclé) présente UNE seule fois ; animaux sortis, mort-nés, agneau gardé
      au tri (sa note est sur la fiche d'agnelle), notes archivées (brebis supprimée, registre des agnelles) : absents ; plus récentes en haut ;
   2) écran : onglets Calendrier · Notes (le Calendrier reste), tableau PC (n°, type en dessous, catégorie à côté du texte, Modifier / Suppr.),
      cartes à glisser sur mobile ; filtres recherche (n°, mot, catégorie, sans accents), type d'animal, période ; nombre de notes ; bip = filtre ;
   3) actions : Modifier, Suppr. (et « Annuler »), Ajouter donnent EXACTEMENT ce que donne la fiche ; retour sur Calendrier › Notes ; glisser sur mobile ;
      clic sur le n° = fiche, retour = Notes ;
   4) exports : liste filtrée, colonnes Date · N° · N° officiel · Animal · Catégorie · Note, Excel et PDF identiques PC / mobile, note longue entière. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { lirePdfMots } from './lib/pdf_texte.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const LONGUE = 'Jetage nasal clair des deux narines depuis trois jours, appétit conservé, température prise matin et soir, isolée deux jours dans la case du fond avec eau et foin à volonté, revoir avec le vétérinaire si la toux persiste après le traitement, surveiller aussi les voisines de case pendant une semaine complète.';

const jeu = (longue) => {
  DB = migrateData({}); saveData = () => true; DB.campagneDebut = 2026; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true;
  DB.exploitation = Object.assign(DB.exploitation || {}, { indicatifMarquage: '000456', nom: 'EARL Exemple' });
  const fiche = (n, id, o) => Object.assign({ id, eid: '2500000456' + n, statut: 'active', createdAt: 1, echographies: [], agnelages: [], sanitaire: [], notes: [], mouvements: [], controleLaitier: [], modesRepro: [], videesDefinitives: [] }, o || {});
  const agneau = (n, o) => Object.assign({ sexe: 'Mâle', adopte: false, eid: '2500000456' + n, sanitaire: [], mouvements: [] }, o || {});
  DB.brebis = [
    fiche('51090', 'b1', { numeroCourtTravailSieol: '590', notes: [{ id: 'n1', date: '2026-12-05', texte: 'Mamelle gauche dure', categorie: 'Mammite' }, { id: 'n2', date: '2026-09-15', texte: 'Agnelage difficile' }],
      agnelages: [{ id: 'a1', date: '2026-10-20', campagne: 2026, lambs: [
        agneau('71001', { notes: [{ id: 'n4', date: '2026-12-03', texte: 'Tête mal, à biberonner' }] }),
        agneau('71002', { statutFinal: 'mort', notes: [{ id: 'n5', date: '2026-11-01', texte: 'Mort de faiblesse' }] }),
        agneau('71003', { sexe: 'Femelle', triStatut: 'gardée', notes: [{ id: 'n6', date: '2026-11-18', texte: 'Boite légèrement' }] }),
        { sexe: 'Mort-né', notes: [{ id: 'n7', date: '2026-10-20', texte: 'Mort-né' }] }] }] }),
    fiche('52230', 'b2', { numeroCourtTravailSieol: '2230', statut: 'vendue', mouvements: [{ type: 'Vente', date: '2026-11-10', acheteur: 'Acheteur C' }], notes: [{ id: 'n3', date: '2026-11-05', texte: 'Lait grumeleux' }] }),
    fiche('53176', 'b3', { numeroCourtTravailSieol: '3176', notes: [{ id: 'n12', date: '2026-12-09', texte: longue, categorie: 'Sinus' }] })];
  DB.beliers = [
    fiche('60112', 'bel1', { statut: 'actif', numeroTravailSieol: '112', notes: [{ id: 'n8', date: '2026-11-28', texte: 'Antérieur droit, parage fait', categorie: 'Boiterie' }] }),
    fiche('60113', 'bel2', { statut: 'vendu', notes: [{ id: 'n9', date: '2026-11-29', texte: 'Bélier vendu' }] })];
  DB.agnelles = [{ id: 'g1', eid: '250000045671003', origine: 'née', motherEid: '250000045651090', dateEntree: '2026-11-20', sanitaire: [], mouvements: [], notes: [{ id: 'n6', date: '2026-11-18', texte: 'Boite légèrement' }] }];
  DB.notesArchiveesBrebis = { '250000045659999': [{ id: 'n10', date: '2026-11-02', texte: 'Archivée' }] };
  DB.registre = DB.registre || { brebis: {}, beliers: {}, agnelles: {} };
  DB.registre.agnelles = { '250000045670999': { eid: '250000045670999', mouvements: [], notes: [{ id: 'n11', date: '2026-11-03', texte: 'Copie au registre' }] } };
  DB.categoriesNotes = ['Boiterie', 'Sinus', 'Mammite'];
  calendrierOnglet = 'notes'; notesCahierF = { q: '', type: '', periode: 'campagne' };
};

const browser = await chromium.launch(LAUNCH);
const exports = {};
for (const bureau of [true, false]) {
  const nom = bureau ? 'PC' : 'mobile';
  const ctx = await browser.newContext(bureau ? { viewport: { width: 1400, height: 1000 } } : { viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  await p.clock.setFixedTime(new Date('2026-12-10T09:00:00'));
  if (bureau) await p.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test' }; });
  const erreurs = [];
  p.on('pageerror', e => erreurs.push(e.message));
  p.on('dialog', d => { erreurs.push('boîte native : ' + d.message()); d.dismiss(); });
  await p.goto(URL_APP, { waitUntil: 'load' }); await p.waitForTimeout(300);
  await p.evaluate(jeu, LONGUE);
  await p.evaluate(() => { window.__xl = []; window.__f = []; buildXlsxWorkbook = async (f) => { window.__xl.push(JSON.parse(JSON.stringify(f))); return new Uint8Array([1]); }; saveOrShareBinaryFile = async (n, b) => { window.__f.push({ n, b: Array.from(b) }); }; });

  // 1) données
  const donnees = await p.evaluate(() => notesAnimauxActifs().map(e => e.type + ':' + e.note.id));
  eq(donnees, ['brebis:n12', 'brebis:n1', 'agneau:n4', 'belier:n8', 'agnelle:n6', 'brebis:n2'], nom + ' : notes des animaux actifs, une fois chacune, plus récentes en haut (agneau gardé au tri = sa fiche d\'agnelle)');

  // 2) écran
  await p.evaluate(() => render('journal'));
  const ecran = await p.evaluate(() => ({
    vue: currentView, titre: pageTitle.textContent, onglets: [...document.querySelectorAll('.cn-onglets .tab-btn')].map(b => b.textContent + (b.classList.contains('active') ? '*' : '')),
    compte: document.getElementById('cn-compte').textContent,
    lignes: (isDesktopMode() ? [...document.querySelectorAll('.cn-tableau tbody tr')] : [...document.querySelectorAll('.cn-carte')]).map(r => r.querySelector('.cn-num').textContent + '|' + r.querySelector('.cn-type').textContent + '|' + r.querySelector('.cn-texte').textContent.slice(0, 40)),
    actions: isDesktopMode() ? [...document.querySelectorAll('.cn-tableau tbody tr')][0].querySelector('.fbp-ligne-actions').innerHTML : '',
    exports: [...document.querySelectorAll('.cn-exports .btn')].map(b => b.textContent + (b.classList.contains('btn-primary') ? ' (vert)' : ' (blanc)')),
    catCouleur: getComputedStyle(document.querySelector('.cn-cat')).color, typeTaille: getComputedStyle(document.querySelector('.cn-type')).fontSize
  }));
  eq([ecran.vue, ecran.titre, ecran.onglets], ['journal', 'Calendrier', ['Calendrier', 'Notes*']], nom + ' : Calendrier, onglets Calendrier · Notes');
  eq(ecran.compte, '5 notes', nom + ' : campagne en cours par défaut (la note de septembre est avant le début de la campagne)');
  eq(ecran.lignes, ['3176|Brebis|' + LONGUE.slice(0, 40), '590|Brebis|Mamelle gauche dure · Mammite', 'n°71001|Agneau|Tête mal, à biberonner', '112|Bélier|Antérieur droit, parage fait · Boiterie', 'n°71003|Agnelle|Boite légèrement'],
    nom + ' : n° de l\'animal, type dessous (ou à côté), catégorie à côté du texte, plus récentes en haut');
  eq([ecran.catCouleur, ecran.typeTaille], ['rgb(94, 91, 71)', '13px'], nom + ' : catégorie et type en gris secondaire, 13 px');
  if (bureau) check(/cn-mod[^>]*>Modifier/.test(ecran.actions) && /btn-supprimer[^>]*>Suppr\./.test(ecran.actions), 'PC : Modifier puis Suppr. (contour rouge)');
  eq(ecran.exports, bureau ? ['Export Excel (blanc)', 'Export PDF (blanc)'] : ['Export Excel (blanc)', 'Export PDF (vert)'], nom + ' : exports en bas, libellés de la règle (PC : deux blancs, le vert est à « + Ajouter une note »)');
  if (!bureau) check(await p.evaluate(() => document.querySelectorAll('.cn-carte .swipe-fg').length === 5 && !!document.querySelector('.cn-cartes .swipe-hint')), 'mobile : cartes à glisser, ligne d\'aide');

  // onglet Calendrier : l'écran d'avant, puis retour aux notes
  await p.click('#cal-onglet-calendrier');
  check(await p.evaluate(() => !!document.getElementById('cal-mois') && !!document.getElementById('cal-nouvel') && !document.getElementById('cn-liste')), nom + ' : onglet Calendrier = le calendrier');
  await p.click('#cal-onglet-notes');
  check(await p.evaluate(() => !!document.getElementById('cn-liste')), nom + ' : retour à l\'onglet Notes');

  // filtres
  const filtre = async (q, type, periode) => p.evaluate(([q, type, periode]) => {
    const r = document.getElementById('cn-recherche'); r.value = q; r.dispatchEvent(new Event('input'));
    const t = document.getElementById('cn-type'); t.value = type; t.dispatchEvent(new Event('change'));
    const pe = document.getElementById('cn-periode'); pe.value = periode; pe.dispatchEvent(new Event('change'));
    return [document.getElementById('cn-compte').textContent, [...document.querySelectorAll('.cn-num')].map(b => b.textContent)];
  }, [q, type, periode]);
  eq(await filtre('', '', 'tout'), ['6 notes', ['3176', '590', 'n°71001', '112', 'n°71003', '590']], nom + ' : période « Tout »');
  eq(await filtre('', '', '30j'), ['5 notes', ['3176', '590', 'n°71001', '112', 'n°71003']], nom + ' : 30 derniers jours');
  eq(await filtre('', 'agneau', 'tout'), ['1 note', ['n°71001']], nom + ' : type Agneaux');
  eq(await filtre('', 'belier', 'tout'), ['1 note', ['112']], nom + ' : type Béliers');
  eq(await filtre('MAMELLE', '', 'tout'), ['1 note', ['590']], nom + ' : recherche d\'un mot du texte, sans casse');
  eq(await filtre('boiterie', '', 'tout'), ['1 note', ['112']], nom + ' : recherche dans la catégorie');
  eq(await filtre('tete', '', 'tout'), ['1 note', ['n°71001']], nom + ' : recherche sans accents');
  eq(await filtre('590', '', 'tout'), ['2 notes', ['590', '590']], nom + ' : recherche par n° de travail');
  eq(await filtre('FR00045671001', '', 'tout'), ['1 note', ['n°71001']], nom + ' : recherche par n° officiel');
  eq(await filtre('zzz', '', 'tout'), ['0 note', []], nom + ' : aucune note');
  check(await p.evaluate(() => document.getElementById('btn-export-notes-pdf').disabled && document.getElementById('btn-export-notes-xlsx').disabled), nom + ' : exports inactifs sans note');
  if (!bureau) {
    await filtre('', '', 'tout');
    const bip = await p.evaluate(() => { onEidScanned('250000045660112'); return [currentView, document.getElementById('cn-compte').textContent, document.getElementById('cn-recherche').value]; });
    eq(bip, ['journal', '1 note', '250000045660112'], 'mobile : un bip filtre sur la bête, sans ouvrir sa fiche');
  }
  await filtre('', '', 'tout');

  // 4) exports (liste filtrée, ordre de l'écran)
  await p.evaluate(() => { window.__xl = []; window.__f = []; });
  await p.click('#btn-export-notes-xlsx'); await p.click('#btn-export-notes-pdf'); await p.waitForTimeout(200);
  const exTout = await p.evaluate(() => ({ rows: window.__xl[0][0].rows, feuille: window.__xl[0][0].name, noms: window.__f.map(f => f.n), pdf: window.__f.find(f => /\.pdf$/.test(f.n)).b }));
  await filtre('', 'agneau', 'tout');
  await p.evaluate(() => { window.__xl = []; window.__f = []; });
  await p.click('#btn-export-notes-xlsx'); await p.click('#btn-export-notes-pdf'); await p.waitForTimeout(200);
  const exAgneau = await p.evaluate(() => ({ rows: window.__xl[0][0].rows, pdf: window.__f.find(f => /\.pdf$/.test(f.n)).b }));
  exports[nom] = { exTout, exAgneau };
  await filtre('', '', 'tout');

  // 3) actions : Modifier depuis les notes = Modifier depuis la fiche ; retour sur Calendrier › Notes
  const avant = await p.evaluate(() => JSON.stringify(DB));
  const modif = async (depuisCahier) => p.evaluate(async (depuisCahier) => {
    if (depuisCahier) { render('journal'); [...document.querySelectorAll('.cn-mod, .cn-carte')].find(b => b.dataset.cle.includes('|n1|')); }
    if (depuisCahier) modifierNoteCahier([...document.querySelectorAll('[data-cle]')].find(b => b.dataset.cle.includes('|n1|')).dataset.cle);
    else { currentSheepId = 'b1'; editItem('notes', 0); }
    const vue = currentView, texteForm = document.getElementById('f-texte').value;
    document.getElementById('f-texte').value = 'Mamelle gauche dure, revue';
    [...document.querySelectorAll('#categorie-note-list .chip')].find(c => c.textContent === 'Boiterie').click();
    document.getElementById('btn-save-note').click();
    await new Promise(r => setTimeout(r, 150));
    return { vue, texteForm, apres: currentView, onglet: calendrierOnglet, notes: DB.brebis[0].notes };
  }, depuisCahier);
  const mCahier = await modif(true);
  await p.evaluate((a) => { DB = JSON.parse(a); saveData = () => true; calendrierOnglet = 'calendrier'; }, avant);
  const mFiche = await modif(false);
  eq([mCahier.vue, mCahier.texteForm, mCahier.apres, mCahier.onglet], ['add-note', 'Mamelle gauche dure', 'journal', 'notes'], nom + ' : Modifier ouvre le formulaire de la fiche, puis revient sur Calendrier › Notes');
  eq(mFiche.apres, 'detail', nom + ' : depuis la fiche, retour sur la fiche (inchangé)');
  eq(mCahier.notes, mFiche.notes, nom + ' : Modifier depuis les notes = Modifier depuis la fiche (même note, même id, même place)');
  check(mCahier.notes[0].id === 'n1' && mCahier.notes[0].texte === 'Mamelle gauche dure, revue' && mCahier.notes[0].categorie === 'Boiterie', nom + ' : note modifiée sur la fiche');

  // Suppr. : même suppression que la fiche, bandeau Annuler = fiche exacte d'avant
  await p.evaluate((a) => { DB = JSON.parse(a); saveData = () => true; calendrierOnglet = 'notes'; render('journal'); }, avant);
  const sup = async (depuisCahier, type) => p.evaluate(async ([depuisCahier, type]) => {
    const id = { brebis: 'n1', agneau: 'n4', belier: 'n8', agnelle: 'n6' }[type];
    if (depuisCahier) { calendrierOnglet = 'notes'; render('journal'); supprimerNoteCahier([...document.querySelectorAll('[data-cle]')].find(b => b.dataset.cle.startsWith(type + '|') && b.dataset.cle.includes('|' + id + '|')).dataset.cle); }
    else if (type === 'brebis') { currentSheepId = 'b1'; deleteItem('notes', 0); }
    else if (type === 'agneau') { currentAgneauEid = '250000045671001'; deleteItem('agneau-notes', 0); }
    else if (type === 'belier') { currentBelierId = 'bel1'; deleteItem('belier-notes', 0); }
    else { currentAgnelleId = 'g1'; deleteItem('agnelle-notes', 0); }
    const snack = (document.querySelector('.sup-snack span') || {}).textContent || '';
    return { vue: currentView, onglet: calendrierOnglet, snack, db: JSON.stringify([DB.brebis, DB.beliers, DB.agnelles]) };
  }, [depuisCahier, type]);
  for (const type of ['brebis', 'agneau', 'belier', 'agnelle']) {
    await p.evaluate((a) => { DB = JSON.parse(a); saveData = () => true; }, avant);
    const sC = await sup(true, type);
    eq([sC.vue, sC.onglet], ['journal', 'notes'], nom + ' : Suppr. (' + type + ') reste sur Calendrier › Notes');
    check(/^Note du .* supprimée$/.test(sC.snack), nom + ' : bandeau « Note du … supprimée » (' + type + ') : ' + sC.snack);
    const annule = await p.evaluate(() => { document.getElementById('sup-snack-annuler').click(); return [currentView, calendrierOnglet, JSON.stringify([DB.brebis, DB.beliers, DB.agnelles])]; });
    eq([annule[0], annule[1]], ['journal', 'notes'], nom + ' : « Annuler » redessine les notes (' + type + ')');
    check(annule[2] === JSON.stringify(JSON.parse(avant).brebis ? [JSON.parse(avant).brebis, JSON.parse(avant).beliers, JSON.parse(avant).agnelles] : []), nom + ' : « Annuler » remet les fiches EXACTES d\'avant (' + type + ')');
    await p.evaluate((a) => { DB = JSON.parse(a); saveData = () => true; }, avant);
    const sF = await sup(false, type);
    eq(sC.db, sF.db, nom + ' : Suppr. depuis les notes = Suppr. depuis la fiche (' + type + ')');
  }

  // « + Ajouter une note » : choix de l'animal, formulaire de la fiche, retour sur les notes
  await p.evaluate((a) => { DB = JSON.parse(a); saveData = () => true; calendrierOnglet = 'notes'; render('journal'); }, avant);
  await p.click('#btn-ajouter-note-cahier');
  const choix = await p.evaluate(() => {
    const c = document.getElementById('cn-choix-num'), ok = () => document.getElementById('cn-choix-ok').click();
    c.value = '99999'; ok(); const absent = document.getElementById('cn-choix-msg').textContent;
    c.value = '7100'; ok(); const plusieurs = [...document.querySelectorAll('.cn-choix-btn')].map(b => b.textContent);
    c.value = '3176'; ok();
    return { absent, plusieurs, vue: currentView, entete: document.querySelector('#app .card div').textContent };
  });
  eq(choix.absent, 'Aucun animal actif ne porte ce n°.', nom + ' : n° inconnu, message');
  eq(choix.plusieurs, ['n°71003 · Agnelle · FR 000456 71003', 'n°71001 · Agneau · FR 000456 71001'], nom + ' : morceau de n° = à choisir (agneau bouclé et agnelle actifs ; sortis et gardé au tri absents)');
  eq([choix.vue, choix.entete], ['add-note', 'Brebis 3176'], nom + ' : n° exact = formulaire de note de la fiche de l\'animal');
  const ajout = await p.evaluate(async () => {
    document.getElementById('f-texte').value = 'Nouvelle observation';
    document.getElementById('btn-save-note').click();
    await new Promise(r => setTimeout(r, 150));
    return { vue: currentView, onglet: calendrierOnglet, notes: DB.brebis[2].notes.map(n => n.texte), compte: document.getElementById('cn-compte').textContent };
  });
  eq(ajout, { vue: 'journal', onglet: 'notes', notes: [LONGUE, 'Nouvelle observation'], compte: '7 notes' }, nom + ' : note ajoutée sur la fiche, retour sur Calendrier › Notes');
  // Retour sans enregistrer depuis une note ouverte ici : Calendrier › Notes ; puis une note ouverte depuis la fiche revient sur la fiche
  const retour = await p.evaluate(() => {
    modifierNoteCahier([...document.querySelectorAll('[data-cle]')].find(b => b.dataset.cle.startsWith('belier|')).dataset.cle);
    const v1 = currentView; btnBack.onclick();
    const v2 = [currentView, calendrierOnglet];
    currentBelierId = 'bel1'; editItem('belier-notes', 0); btnBack.onclick();
    return [v1, v2, currentView];
  });
  eq(retour, ['add-note-belier', ['journal', 'notes'], 'belier-detail'], nom + ' : Retour depuis la note ouverte ici = Calendrier › Notes ; depuis la fiche = la fiche');
  // Clic sur le n° = fiche, retour = Calendrier › Notes
  for (const [type, vueFiche] of [['brebis', 'detail'], ['belier', 'belier-detail'], ['agnelle', 'agnelle-detail'], ['agneau', 'agneau-detail']]) {
    const r = await p.evaluate(([type]) => {
      calendrierOnglet = 'notes'; render('journal');
      document.querySelector('.cn-num[data-cle^="' + type + '|"]').click();
      const v = currentView; btnBack.onclick();
      return [v, currentView, calendrierOnglet];
    }, [type]);
    eq(r, [vueFiche, 'journal', 'notes'], nom + ' : clic sur le n° (' + type + ') = sa fiche, retour = Calendrier › Notes');
  }
  if (!bureau) {
    // glisser à gauche = Modifier, à droite = Supprimer (comme sur la fiche)
    await p.evaluate((a) => { DB = JSON.parse(a); saveData = () => true; calendrierOnglet = 'notes'; notesCahierF = { q: '', type: '', periode: 'tout' }; render('journal'); document.querySelectorAll('.sup-snack').forEach(e => e.remove()); }, avant);
    const glisser = async (sel, dx) => { await p.locator(sel).scrollIntoViewIfNeeded(); const b = await p.locator(sel).boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await p.mouse.move(b.x + b.width / 2 + dx, b.y + b.height / 2, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(100); };
    await p.evaluate(() => { notesCahierF.type = 'belier'; render('journal'); window.scrollTo(0, 0); });
    await glisser('.cn-carte[data-cle^="belier|"] .swipe-fg', -120);
    eq(await p.evaluate(() => [currentView, editBelierContext && editBelierContext.idx, document.getElementById('f-texte').value]), ['add-note-belier', 0, 'Antérieur droit, parage fait'], 'mobile : glisser à gauche = Modifier');
    await p.evaluate(() => btnBack.onclick());
    await p.evaluate(() => { notesCahierF.type = 'agnelle'; render('journal'); window.scrollTo(0, 0); });
    await glisser('.cn-carte[data-cle^="agnelle|"] .swipe-fg', 120);
    eq(await p.evaluate(() => [currentView, DB.agnelles[0].notes.length, (document.querySelector('.sup-snack span') || {}).textContent]), ['journal', 0, 'Note du 18/11/2026 supprimée'], 'mobile : glisser à droite = Supprimer, bandeau Annuler');
  }
  check(!erreurs.length, nom + ' : aucune erreur ni boîte native : ' + erreurs.join(' | '));
  await ctx.close();
}

// exports : contenu, identiques PC / mobile
const { exTout, exAgneau } = exports.PC;
eq([exTout.feuille, exTout.noms], ['Notes', ['cahier-de-notes_2026-12-10.xlsx', 'cahier-de-notes_2026-12-10.pdf']], 'exports : feuille « Notes », fichiers datés');
eq(exTout.rows, [['Date', 'N°', 'N° officiel', 'Animal', 'Catégorie', 'Note'],
  ['09/12/2026', '3176', 'FR 000456 53176', 'Brebis', 'Sinus', LONGUE],
  ['05/12/2026', '590', 'FR 000456 51090', 'Brebis', 'Mammite', 'Mamelle gauche dure'],
  ['03/12/2026', 'n°71001', 'FR 000456 71001', 'Agneau', '', 'Tête mal, à biberonner'],
  ['28/11/2026', '112', 'FR 000456 60112', 'Bélier', 'Boiterie', 'Antérieur droit, parage fait'],
  ['18/11/2026', 'n°71003', 'FR 000456 71003', 'Agnelle', '', 'Boite légèrement'],
  ['15/09/2026', '590', 'FR 000456 51090', 'Brebis', '', 'Agnelage difficile']], 'Excel : colonnes de la règle, liste de l\'écran dans son ordre');
eq(exAgneau.rows.length, 2, 'Excel : la liste FILTRÉE (type Agneaux)');
eq(exports.mobile.exTout.rows, exTout.rows, 'Excel identique PC / mobile');
eq(exports.mobile.exTout.pdf, exTout.pdf, 'PDF identique PC / mobile');
eq(exports.mobile.exAgneau.pdf, exAgneau.pdf, 'PDF filtré identique PC / mobile');
const pdf = lirePdfMots(exTout.pdf);
const mots = pdf.mots.join(' ');
check(/Cahier de notes/.test(mots) && /Tout · Tous les animaux · 6 notes/.test(mots), 'PDF : titre et sous-titre = filtres actifs (' + mots.slice(0, 160) + ')');
LONGUE.split(/\s+/).forEach(m => check(pdf.mots.includes(m), 'PDF : note longue ENTIÈRE, mot « ' + m + ' » présent (retour à la ligne, rien de coupé)'));
['Date', 'N°', 'officiel', 'Animal', 'Catégorie', 'Note', 'FR', '000456', '60112', 'Bélier', 'Boiterie', 'Agnelle'].forEach(m => check(pdf.mots.includes(m), 'PDF : « ' + m + ' » présent'));
check(!pdf.mots.some(m => m.includes('?')), 'PDF : aucun caractère hors police (« ? »)');
check(pdf.vert > 0, 'PDF : charte (bandeau vert)');
const pdfA = lirePdfMots(exAgneau.pdf).mots.join(' ');
check(/Agneaux · 1 note/.test(pdfA) && !/Bélier/.test(pdfA), 'PDF filtré : sous-titre « Agneaux », seulement la note de l\'agneau');
await browser.close();
console.log('OK test_cahier_notes');
