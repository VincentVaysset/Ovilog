/* Bilan technique › Synthèse (Bilan de campagne, mobile et PC, + PDF) et changements liés. Jeu synthétique (aucune donnée réelle) :
   sorties avant / après le début des mises bas, sortie sans date (cas d'échec à part), avortement noté à la mise bas, écho avortée et pseudogestation, tarie au
   contrôle sans lait, « non traite » d'une sortie, statut inconnu, traite sans mise bas, agnelles renouvelées, tank, chiffre saisi de Lactation.
   Vérifie : onglets (Brebis à régulariser · Bilan technique [Synthèse · Reproduction · Lactation] · Bilan économique) ; Définitif / Provisoire
   (bandeau et restes) ; chiffres ; contrôles de cohérence et un cas d'échec (message rouge, ni Synthèse ni PDF) ; égalité Synthèse = Bilan de
   reproduction = onglet Lactation ; Lactation : campagne en cours = comptage de l'appli (chiffre saisi = contrôle avec l'écart), campagne
   passée inchangée ; Brebis à régulariser sans récap ni « Récap PDF » ; bouton « Mettre à la traite toutes les brebis ayant mis bas » en
   non_suivi seulement (nombre, question, réversible), message en suivi non défini, rien en cls ; carte « sans contrôle laitier » masquée en
   non_suivi ; PDF une page A4 identique PC / mobile, PROVISOIRE ou Définitif. Mise en page « bilan SIEOL » : 5 tableaux dans le même ordre
   (Troupeau, Reproduction, Mises bas et agneaux, Traite, Lait) sur PC, mobile et PDF, colonnes Indicateur | Nombre | % | Base (Présentes /
   Sorties sur PC seulement), Lait avec la campagne précédente ; PDF sans texte coupé ni police sous 7 pt ; contrôles effectif début − sorties =
   effectif à date (cas d'échec : sortie sans date, n° nommé) et portées + avortements = ayant mis bas (cas d'échec : mise bas sans agneau). */
import { chromium } from 'playwright';
import { spawnSync } from 'child_process';
import { writeFileSync, mkdtempSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { lirePdfMots } from './lib/pdf_texte.mjs';

const browser = await chromium.launch(LAUNCH);
// plus petite taille de police du texte d'un PDF (PyMuPDF), filigrane compris
function taillesPolicePdf(octets) {
  const f = path.join(mkdtempSync(path.join(tmpdir(), 'ovilog-bt-')), 's.pdf'); writeFileSync(f, Buffer.from(octets));
  const r = spawnSync('python3', ['-I', '-c', "import sys, pymupdf as m\nd = m.open(sys.argv[1])\nprint(min(s['size'] for p in d for b in p.get_text('dict')['blocks'] for l in b.get('lines', []) for s in l['spans'] if s['text'].strip()))", f], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('PyMuPDF : ' + r.stderr.slice(0, 200));
  return +r.stdout.trim();
}
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));

function jeu() {
  let n = 0;
  const eid = () => '25000000052' + String(++n).padStart(4, '0');
  const fiche = (id, extra) => Object.assign({ id, eid: eid(), statut: 'active', createdAt: 1, echographies: [], notes: [], modesRepro: [], controleLaitier: [], sanitaire: [], agnelages: [],
    mouvements: [{ id: 'e' + id, type: 'Entrée', date: '2024-01-01' }] }, extra || {});
  const mb = (date, extra) => ({ agnelages: [Object.assign({ id: 'a' + date + n, date, campagne: 2026, lambs: [{ id: 'l' + date + n, sexe: 'Mâle' }, { id: 'm' + date + n, sexe: 'Femelle' }] }, extra || {})] });
  const ctrl = q => ({ controleLaitier: [{ id: 'c' + n, campagne: 2026, controle: 1, date: '2026-12-10', quantite: q, anomalie: q === null ? 9 : undefined }] });
  const sortie = (type, date) => ({ mouvements: [{ id: 'eS' + n, type: 'Entrée', date: '2024-01-01' }, { id: 's' + n, type, date }] });
  const renouvelee = { mouvements: [{ id: 'eR' + n, type: 'Entrée', cause: 'Renouvellement (bascule)', date: '2026-10-01' }] };
  DB.campagneDebut = 2026; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true;
  DB.exploitation = Object.assign(DB.exploitation || {}, { nom: 'GAEC Exemple', typeSuivi: 'cls' });
  const NT = { nonTraite: [{ campagne: 2026, date: '2026-12-15', motif: '' }] };
  DB.brebis = [
    fiche('T1', Object.assign(mb('2026-11-01'), ctrl(1200), renouvelee)),
    fiche('T2', Object.assign(mb('2026-11-05'), ctrl(900), renouvelee)),
    fiche('NT1', Object.assign(mb('2026-11-06'), NT)),
    fiche('TA1', Object.assign(mb('2026-11-07'), ctrl(null))),
    fiche('AV1', Object.assign(mb('2026-11-08', { avortement: true, avortementTraite: false, lambs: [{ id: 'av1', sexe: 'Mort-né', avorton: true }] }), { nonTraite: [{ campagne: 2026, date: '2026-11-08', motif: 'Avortement' }] })),
    fiche('VDP1', { videesDefinitives: [{ id: 'v1', campagne: 2026, date: '2026-12-01' }], echographies: [{ id: 'x1', date: '2026-10-20', type: 'constat', special: 'Avortée', campagne: 2026 }] }),
    fiche('VDP2', { videesDefinitives: [{ id: 'v2', campagne: 2026, date: '2026-12-01' }], echographies: [{ id: 'x2', date: '2026-10-20', type: 'constat', special: 'Pseudogestation', campagne: 2026 }] }),
    fiche('TSM', Object.assign({ videesDefinitives: [{ id: 'v4', campagne: 2026, date: '2026-12-01' }] }, ctrl(500))),     // vide, traite sans mise bas
    fiche('S_AV', Object.assign({ statut: 'vendue', reproInconnue: [{ campagne: 2026, date: '2026-10-15', apresSortie: true }] }, sortie('Vente', '2026-10-15'))),
    fiche('S_AP', Object.assign({ statut: 'vendue', videesDefinitives: [{ id: 'v3', campagne: 2026, date: '2026-12-01', apresSortie: true }] }, sortie('Vente', '2026-12-01'))),
    fiche('S_AP2', Object.assign({ statut: 'morte', reproInconnue: [{ campagne: 2026, date: '2026-12-05', apresSortie: true }] }, sortie('Mort', '2026-12-05'))),
    fiche('S_MBNT', Object.assign(mb('2026-11-03'), NT, { statut: 'vendue' }, sortie('Vente', '2026-12-20'))),
    fiche('S_MBT', Object.assign(mb('2026-11-04'), ctrl(800), { statut: 'vendue' }, sortie('Vente', '2026-12-20')))
  ];
  DB.laitTank = [{ id: 'k1', date: '2026-12-15', quantite: 2000 }, { id: 'k2', date: '2027-01-15', quantite: 1200 }];
  DB.bilanLactationSaisie = [{ campagne: 2026, brebisTraite: 10 }, { campagne: 2025, brebisTraite: 77 }];
  DB.beliers = []; DB.agnelles = []; DB.lots = []; DB.registre = { brebis: {}, beliers: {}, agnelles: {} }; DB.mouvementsCollectifs = [];
}
async function ouvrir(desktop) {
  const ctx = await browser.newContext({ viewport: desktop ? { width: 1400, height: 900 } : { width: 400, height: 860 } });
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date('2027-06-15T09:00:00'));
  if (desktop) await page.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test' }; });
  page.on('pageerror', e => { throw new Error('PAGEERROR: ' + e.message); });
  await page.goto(URL_APP, { waitUntil: 'load' });
  await page.waitForTimeout(300);
  await page.evaluate('(() => { ' + jeu.toString() + '; jeu(); saveData(DB); window.__avant = JSON.stringify(DB); })()');
  return { ctx, page };
}
const vue = (page, tab) => page.evaluate(t => { bilanCampagneTab = t; render('bilan-campagne'); }, tab);
const pdfs = { def: [], prov: [] };

for (const desktop of [false, true]) {
  const nom = desktop ? 'PC' : 'mobile';
  const { ctx, page } = await ouvrir(desktop);

  // ---- onglets
  await vue(page, 'incoherences');
  eq(await page.evaluate(() => [...document.querySelectorAll('.tab-bar.onglets-nav .tab-btn')].map(b => b.dataset.tab)), await page.evaluate(() => ['incoherences', 'technique', 'economique'].filter(k => k !== 'economique' || bilanEconomiqueActif())), nom + ' : onglets Brebis à régulariser · Bilan technique · (Bilan économique)');
  check(!(await page.$('#recap-campagne')) && !(await page.$('#btn-recap-pdf')) && !(await page.$('#btn-voir-detail-regul')), nom + ' : Brebis à régulariser sans récap, sans « Récap PDF », sans « Voir le détail »');
  check(!(await page.$('#carte-traite-non-suivi')) && !(await page.$('#msg-type-suivi')), nom + ' : cls = ni bouton ni message de suivi');
  await page.click('.tab-bar.onglets-nav .tab-btn[data-tab="technique"]');
  eq(await page.evaluate(() => [bilanCampagneTab, [...document.querySelectorAll('#bt-sous-onglets .tab-btn')].map(b => b.dataset.tab)]), ['synthese', ['synthese', 'reproduction', 'lactation']], nom + ' : Bilan technique ouvre la Synthèse, sous-onglets Synthèse · Reproduction · Lactation');
  check(await page.evaluate(() => document.querySelector('.tab-bar.onglets-nav .tab-btn.active').dataset.tab === 'technique'), nom + ' : onglet Bilan technique actif');

  // ---- Définitif : chiffres
  const D = await page.evaluate(() => bilanTechniqueData());
  eq(D.ecarts, [], nom + ' : aucun écart');
  eq(D.provisoire, false, nom + ' : Définitif (tout régularisé)');
  eq([D.R.pmb, D.R.ayant, D.R.pasMB, D.R.avortements, D.R.pas, D.R.avorteesEcho, D.R.traites, D.R.nonTraites, D.R.taries, D.R.attente, D.R.horsPmb],
    [12, 7, 5, 1, { vdPresentes: 3, vdSorties: 1, autresSorties: 1, sansInfo: 0 }, { avortees: 1, pseudos: 1 }, 3, 4, 1, 0, 1], nom + ' : reproduction et traite');
  eq(D.comptage, { ayant: 3, sansMB: 1, total: 4 }, nom + ' : brebis traites = 3 ayant mis bas + 1 sans mise bas');
  eq(D.renouv, { date: '2026-10-01', effectif: 13, renouvelees: 2, sorties: 5, mortes: 1 }, nom + ' : renouvellement');
  eq(D.troupeau, { date: '2026-10-01', effectif: 13, agnellesEntrees: 2, renouvelees: 2, sorties: 5, ventes: 4, mortes: 1, autres: 0, entreesApres: 0, aDate: 8, dateADate: '2027-06-15' }, nom + ' : troupeau');
  check(D.troupeau.effectif + D.troupeau.entreesApres - D.troupeau.sorties === D.troupeau.aDate, nom + ' : effectif début − sorties = effectif à date');
  eq(D.portees, { simples: 0, doubles: 6, triples: 0, sansAgneau: 0 }, nom + ' : portées');
  check(D.portees.simples + D.portees.doubles + D.portees.triples + D.R.avortements === D.R.ayant, nom + ' : simples + doubles + triples + avortements = ayant mis bas');
  // contrôles du point 4, recalculés ici
  check(D.R.ayant + D.R.pasMB === D.R.pmb, nom + ' : ayant + n\'ont pas = PMB');
  check(Object.values(D.R.pas).reduce((a, b) => a + b, 0) === D.R.pasMB, nom + ' : lignes de « n\'ont pas mis bas » = n\'ont pas mis bas');
  check(D.R.traites + D.R.nonTraites + D.R.attente === D.R.ayant, nom + ' : traites + non traites + en attente = ayant mis bas');
  check(Object.values(D.R.lignes).every(l => l.presentes + l.sorties === l.total), nom + ' : présentes + sorties = total sur chaque ligne');
  // égalité Synthèse = Reproduction = Lactation
  const E = await page.evaluate(() => { const b = bilanReproductionCampagne(DB.campagneDebut), t = b.groupes.total, l = bilanLactationIndicateurs(DB.campagneDebut, optsLactationEcran()); return { pmb: b.population.presentes, mb: t.misesBas, prolif: t.prolificite, nes: t.nes.total, l }; });
  eq([D.R.pmb, D.R.ayant, D.agneaux.prolificite, D.agneaux.nes], [E.pmb, E.mb, E.prolif, E.nes], nom + ' : Synthèse = Bilan de reproduction (PMB, mises bas, prolificité, agneaux nés)');
  eq([D.comptage.total, D.ratioTraitesMisesBas, D.lait.litragePartraite], [E.l.brebisTraite, E.l.ratioTraitesMisesBas, E.l.litragePartraite], nom + ' : Synthèse = onglet Lactation (brebis traites, traites / mises bas, lait / brebis traite)');
  eq([E.l.brebisTraite, E.l.traitesAyantMisBas, E.l.traitesSansMisBas, E.l.ratioTraitesMisesBas, E.l.litragePartraite, E.l.brebisTraiteSaisie, E.l.ecartSaisieTraite], [4, 3, 1, 42.9, 800, 10, 6], nom + ' : Lactation, campagne en cours = comptage de l\'appli, chiffre saisi = contrôle');
  eq(await page.evaluate(() => { const l = bilanLactationIndicateurs(2025, optsLactationEcran()); return [l.brebisTraite, l.brebisTraiteCorrige, l.brebisTraiteComptage]; }), [77, true, false], nom + ' : Lactation, campagne passée inchangée (saisie prioritaire)');

  await vue(page, 'synthese');
  check(await page.$('#bt-definitif') && !(await page.$('#bt-provisoire')), nom + ' : pastille Définitif, pas de bandeau');
  const txt = await page.textContent('#bt-synthese');
  for (const m of ['brebis PMB', 'mises bas / PMB', '58,3 %', 'prolificité', 'traites / mises bas', '42,9 %', 'lait / brebis traite', '800,0 L', 'renouvellement', '15,4 %',
    'Effectif début de campagne', 'dont agnelles entrées', 'Brebis sorties (toutes causes)', '38,5 %', 'dont réformes / ventes', '30,8 %', 'dont mortes', '7,7 %', 'Effectif à date', 'du 01/10/2026 au 15/06/2027',
    'Brebis présentes à la mise bas (PMB)', 'Ayant mis bas', 'dont avortements', 'N\'ont pas mis bas', 'vides définitives', 'autres sorties sans mise bas', 'sans information', '1 / 1',
    'Portées simples', 'Portées doubles', '85,7 %', 'Portées triples et +', 'Agneaux nés', 'Prolificité', 'Agneaux morts', 'dont mort-nés',
    'Traites', 'Non traites', 'dont taries au contrôle sans lait', 'En attente', 'Traites sans mise bas', 'hors base', 'Total brebis traites',
    'Lait produit', '3 200 L', 'Lait par brebis traite', '4 brebis traites', 'Lait par brebis présente', 'contrôle : brebis passées à la traite (saisie)', 'écart +6',
    'Hors PMB : 1 sortie avant le début des mises bas', 'PMB = '])
    check(txt.includes(m), nom + ' : Synthèse contient « ' + m + ' »');
  check(/campagne précédente/i.test(txt), nom + ' : colonne Campagne précédente du Lait');
  eq(await page.evaluate(() => [...document.querySelectorAll('#bt-synthese .bt-carte')].map(c => c.id + ' ' + c.querySelector('.bt-h').textContent.split(' ·').slice(0, 2).join(' ·'))),
    ['bt-troupeau 1 · Troupeau', 'bt-repro 2 · Reproduction', 'bt-agneaux 3 · Mises bas et agneaux', 'bt-traite 4 · Traite', 'bt-lait 5 · Lait'], nom + ' : les 5 tableaux dans l\'ordre');
  check(!/[Tt]raitées/.test(txt), nom + ' : jamais « traitées »');
  if (desktop) {
    const ent = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#bt-synthese .bt-carte')].map(c => [c.id, [...c.querySelectorAll('.bt-t th')].map(t => t.textContent)])));
    eq(ent, { 'bt-troupeau': ['Indicateur', 'Nombre', '%', 'Base'], 'bt-repro': ['Indicateur', 'Présentes', 'Sorties', 'Nombre', '%', 'Base'], 'bt-agneaux': ['Indicateur', 'Nombre', '%', 'Base'],
      'bt-traite': ['Indicateur', 'Présentes', 'Sorties', 'Nombre', '%', 'Base'], 'bt-lait': ['Indicateur', 'Valeur', 'Base', 'Campagne précédente'] }, 'PC : colonnes des tableaux (détail présentes / sorties en Reproduction et Traite)');
  } else check(!(await page.$('#bt-synthese table')), 'mobile : lignes en cartes, pas de tableau');
  let P = lirePdfMots(await page.evaluate(() => Array.from(buildSyntheseTechniquePdfBytes())));
  eq([P.pages, P.tailles[0].map(Math.round)], [1, [595, 842]], nom + ' : PDF définitif, une page A4');
  check(P.mots.includes('Définitif') && !P.mots.includes('PROVISOIRE'), nom + ' : PDF définitif, mention « Définitif », sans filigrane');
  // PDF : même ordre, colonnes Indicateur | Nombre | % | Base (sans présentes / sorties), aucun texte coupé, jamais sous 7 pt
  const lignesPdf = await page.evaluate(() => sectionsSynthese(bilanTechniqueData()).flatMap(sec => [sec.titre].concat(sec.lignes.map(x => x.l))));
  const textePdf = P.mots.join(' ');
  lignesPdf.forEach(l => check(textePdf.includes(l), nom + ' : PDF contient « ' + l + ' » en entier'));
  check(!/\.\.\.|…/.test(textePdf), nom + ' : PDF sans texte tronqué');
  check(!P.mots.includes('Présentes') && !P.mots.includes('Sorties') && textePdf.includes('Indicateur Nombre % Base') && textePdf.includes('Indicateur Valeur Base Campagne précédente'), nom + ' : PDF sans détail présentes / sorties, colonnes de la maquette');
  const ordrePdf = ['1 · Troupeau', '2 · Reproduction', '3 · Mises bas et agneaux', '4 · Traite', '5 · Lait'].map(t => textePdf.indexOf(t));
  check(ordrePdf.every((v, i) => v >= 0 && (i === 0 || v > ordrePdf[i - 1])), nom + ' : PDF dans l\'ordre 1 à 5 : ' + ordrePdf);
  const minPt = taillesPolicePdf(await page.evaluate(() => Array.from(buildSyntheseTechniquePdfBytes())));
  check(minPt >= 7, nom + ' : aucun texte sous 7 pt dans le PDF (' + minPt + ')');
  pdfs.def.push(P.mots.filter(w => !/^\d{2}\/\d{2}\/\d{4}$/.test(w)).join(' '));
  check(await page.evaluate(() => JSON.stringify(DB) === window.__avant), nom + ' : Synthèse en lecture seule');

  // ---- sous-onglets Reproduction et Lactation : écrans d'avant
  await page.click('#bt-sous-onglets .tab-btn[data-tab="reproduction"]');
  eq(await page.evaluate(() => [bilanCampagneTab, !!document.querySelector('#bt-sous-onglets')]), ['reproduction', true], nom + ' : sous-onglet Reproduction');
  await page.click('#bt-sous-onglets .tab-btn[data-tab="lactation"]');
  eq(await page.evaluate(() => [bilanCampagneTab, !!document.getElementById('bilan-lactation-brebis-traite')]), ['lactation', true], nom + ' : sous-onglet Lactation');
  await page.evaluate(() => { bilanLactationCampagneAffichee = DB.campagneDebut; render('bilan-campagne'); });
  const lact = await page.evaluate(() => [document.getElementById('bilan-lactation-brebis-traite').value, document.getElementById('lact-comptage-traites').textContent]);
  check(lact[0] === '10' && /Comptage Ovilog : 4 brebis traites \(dont 1 sans mise bas\)/.test(lact[1]) && /chiffre saisi : 10, écart \+6/.test(lact[1]), nom + ' : Lactation affiche le comptage et le chiffre saisi avec l\'écart : ' + JSON.stringify(lact));

  // ---- Provisoire : T1 sans contrôle = allaitante
  await page.evaluate(() => { DB.brebis.find(s => s.id === 'T1').controleLaitier = []; });
  const Dp = await page.evaluate(() => bilanTechniqueData());
  eq([Dp.provisoire, Dp.restes, Dp.ecarts, Dp.R.attente, Dp.R.traites], [true, { aRegulariser: 0, attente: 1, incoherences: 0, sorties: 0 }, [], 1, 2], nom + ' : Provisoire, une brebis en attente, aucun écart (campagne en cours)');
  await vue(page, 'synthese');
  check(/Reste : 1 en attente de traite\./.test(await page.textContent('#bt-provisoire')), nom + ' : bandeau Provisoire avec les restes');
  await page.click('#bt-voir-regulariser');
  eq(await page.evaluate(() => bilanCampagneTab), 'incoherences', nom + ' : lien vers Brebis à régulariser');
  P = lirePdfMots(await page.evaluate(() => Array.from(buildSyntheseTechniquePdfBytes())));
  check(P.pages === 1 && P.mots.includes('PROVISOIRE') && P.mots.join(' ').includes('Provisoire au') && P.mots.join(' ').includes('Reste'), nom + ' : PDF provisoire (filigrane, « Provisoire au », restes)');
  pdfs.prov.push(P.mots.filter(w => !/^\d{2}\/\d{2}\/\d{4}$/.test(w)).join(' '));

  // ---- un contrôle échoué (incohérence simulée avec le Bilan de reproduction) : message rouge, ni Synthèse ni PDF
  await page.evaluate(() => { window.__brOrig = bilanReproductionCampagne; window.bilanReproductionCampagne = N => { const b = window.__brOrig(N); b.groupes.total.misesBas += 1; return b; }; });
  await vue(page, 'synthese');
  check(await page.$('#synthese-ecarts') && !(await page.$('#bt-synthese')), nom + ' : écart = message rouge, pas de Synthèse');
  check(/≠ mises bas du Bilan de reproduction/.test(await page.textContent('#synthese-ecarts')), nom + ' : l\'écart est nommé');
  check(await page.evaluate(() => { try { buildSyntheseTechniquePdfBytes(); return false; } catch (e) { return true; } }), nom + ' : PDF refusé en cas d\'écart');
  await page.evaluate(() => { window.bilanReproductionCampagne = window.__brOrig; });
  // sortie sans date : présente au début (présence non contredite), aucun mouvement de sortie daté → effectif début − sorties ≠ effectif à date, n° nommé
  const nSD = await page.evaluate(() => { const s = { id: 'S_SD', eid: '250000000529999', statut: 'vendue', createdAt: 1, agnelages: [], echographies: [], controleLaitier: [], modesRepro: [], videesDefinitives: [], mouvements: [{ id: 'eSD', type: 'Entrée', date: '2024-01-01' }, { id: 'sSD', type: 'Vente' }] }; DB.brebis.push(s); return numeroAnimal(s); });
  await vue(page, 'synthese');
  check(await page.$('#synthese-ecarts') && !(await page.$('#bt-synthese')), nom + ' : écart du Troupeau = message rouge, pas de Synthèse');
  const msgT = await page.textContent('#synthese-ecarts');
  check(/Troupeau : effectif début 14 − sorties 5 = 9 ≠ effectif à date 8/.test(msgT) && msgT.includes(nSD), nom + ' : écart du Troupeau nommé avec le n° : ' + msgT);
  await page.evaluate(() => { DB.brebis = DB.brebis.filter(s => s.id !== 'S_SD'); });
  // mise bas sans agneau enregistré : portées ≠ ayant mis bas, n° nommé
  const nMB = await page.evaluate(() => { const s = DB.brebis.find(x => x.id === 'TA1'); window.__lambsTA1 = s.agnelages[0].lambs; s.agnelages[0].lambs = []; return numeroAnimal(s); });
  await vue(page, 'synthese');
  const msgP = await page.textContent('#synthese-ecarts');
  check(/Portées : simples 0 \+ doubles 5 \+ triples et \+ 0 \+ avortements 1 = 6 ≠ ayant mis bas 7 \(mises bas sans agneau enregistré : 1\)/.test(msgP) && msgP.includes(nMB), nom + ' : écart des portées nommé avec le n° : ' + msgP);
  await page.evaluate(() => { DB.brebis.find(x => x.id === 'TA1').agnelages[0].lambs = window.__lambsTA1; });
  eq(await page.evaluate(() => bilanTechniqueData().ecarts), [], nom + ' : données remises, plus d\'écart');

  // ---- type de suivi : non_suivi = bouton (nombre, question, réversible) ; non défini = message ; carte sans contrôle masquée en non_suivi
  await page.evaluate(() => { DB.exploitation.typeSuivi = 'non_suivi'; DB.brebis.find(s => s.id === 'T2').controleLaitier = []; });
  await vue(page, 'incoherences');
  eq(await page.textContent('#btn-mise-traite-toutes'), 'Mettre à la traite toutes les brebis ayant mis bas (2)', nom + ' : non_suivi, bouton avec le nombre (allaitantes + attendues présentes)');
  check(await page.evaluate(() => brebisMiseBasSansControleLaitier(DB.campagneDebut).actif === false), nom + ' : non_suivi, carte « sans contrôle laitier » masquée');
  await page.click('#btn-mise-traite-toutes');
  check(/Mettre à la traite 2 brebis \?/.test(await page.textContent('body')), nom + ' : question avec le nombre');
  await page.evaluate(() => [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Mettre à la traite').click());
  await page.waitForTimeout(150);
  eq(await page.evaluate(() => ['T1', 'T2'].map(id => situationTraiteCampagne(DB.brebis.find(s => s.id === id)).code)), ['traite', 'traite'], nom + ' : les deux brebis mises à la traite');
  check(!(await page.$('#btn-mise-traite-toutes')), nom + ' : plus de bouton (plus personne en attente)');
  await page.click('#mt-snack-annuler');
  eq(await page.evaluate(() => ['T1', 'T2'].map(id => situationTraiteCampagne(DB.brebis.find(s => s.id === id)).code)), ['allaitante', 'allaitante'], nom + ' : Annuler = réversible');
  await page.evaluate(() => { DB.exploitation.typeSuivi = null; });
  await vue(page, 'incoherences');
  check(await page.$('#msg-type-suivi') && !(await page.$('#btn-mise-traite-toutes')), nom + ' : suivi non défini = message vers Paramètres, pas de bouton');
  await ctx.close();
}
eq(pdfs.def[0], pdfs.def[1], 'PDF définitif identique sur mobile et sur PC');
eq(pdfs.prov[0], pdfs.prov[1], 'PDF provisoire identique sur mobile et sur PC');
await browser.close();
console.log('test_bilan_technique : OK');
