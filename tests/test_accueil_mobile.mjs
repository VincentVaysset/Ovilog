/* Accueil MOBILE « Mon troupeau » (maquette « Accueil mobile ») : 3 tuiles de la charte (Brebis vert, Agnelles ambre, Béliers bleu) avec leurs liens vers les listes, carte « Mises bas »
   (titre + pastille %, « N sur M brebis », barre, Restantes / Prolificité / Agneaux nés, mort-nés · mâles / femelles), section « À surveiller » (Attendues à la traite, Sous délai d'attente,
   Bilan de campagne) avec pastilles grises à 0 et colorées au-dessus (bleue / rouge), « Dernière échographie » (Résultat / Comptage) et « Contrôle laitier · moyenne par contrôle ». Mêmes données,
   mêmes calculs, aucune écriture à l'affichage. Jeu SYNTHÉTIQUE, saveData REMPLACÉ, aucune donnée réelle. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const browser = await chromium.launch(LAUNCH);

function jeu(mode) {
  DB = migrateData({}); window.__saves = 0; saveData = function () { window.__saves++; };
  const eid = (an, n) => '250000012' + '9' + an + String(n).padStart(5, '0');
  window.EID = eid;
  const fiche = (e, o) => Object.assign({ id: 'f' + e, eid: e, statut: 'active', createdAt: 1, echographies: [], agnelages: [], sanitaire: [], mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2024-01-01' }], controleLaitier: [], modesRepro: [] }, o || {});
  DB.campagneDebut = 2026; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true;
  DB.produits = { vaccins: [], antibiotiques: ['Intramicine'], antiparasitaires: [], antiinflammatoires: [], autres: [] };
  DB.produitsInfo = { Intramicine: { posologie: null, delaiAttente: 7, delaiLait: 7, delaiViande: 28 } };
  DB.lots = []; DB.registre = { brebis: {}, beliers: {}, agnelles: {} }; DB.mouvementsCollectifs = []; DB.beliers = []; DB.agnelles = []; DB.brebis = [];
  if (mode !== 'zero') {
    const nais = { type: 'Entrée', cause: 'Naissance', date: '2026-09-25' };
    const A = fiche(eid(8, 133), { id: 'A', numeroCourtTravailSieol: '8133' });      // mise bas : 2 agneaux + 1 mort-né, 2 en attente
    A.agnelages = [{ date: '2026-09-25', campagne: 2026, lambs: [{ eid: eid(6, 801), sexe: 'Mâle', sanitaire: [], mouvements: [nais] }, { eid: eid(6, 802), sexe: 'Femelle', sanitaire: [], mouvements: [nais] }, { sexe: 'Mort-né', sanitaire: [], mouvements: [] }] }];
    const E = fiche(eid(9, 152), { id: 'E' });                                         // attendue à la traite : tous ses agneaux sont partis
    E.agnelages = [{ date: '2026-09-20', campagne: 2026, lambs: [{ eid: eid(6, 810), sexe: 'Mâle', sanitaire: [], statutFinal: 'vendu', mouvements: [{ type: 'Entrée', cause: 'Naissance', date: '2026-09-20' }, { type: 'Vendu', acheteur: 'X', date: '2026-10-01' }] }] }];
    const S = fiche(eid(7, 5), { id: 'S', sanitaire: [{ type: 'Traitement', sousType: 'Antibiotique', produit: 'Intramicine', date: '2026-09-30', quantiteCc: 8, intervenant: 'Éleveur', dureeJours: 1, bio: false }] });   // sous délai
    DB.brebis = [A, E, S, fiche(eid(9, 59), { id: 'B' }), fiche(eid(0, 33), { id: 'C' }),
      fiche(eid(9, 99), { id: 'M', statut: 'vendue', mouvements: [{ type: 'Entrée', date: '2024-01-01' }, { type: 'Vente', acheteur: 'Acheteur C', date: '2026-09-01' }] })];
    DB.beliers = [fiche(eid(9, 90), { id: 'bel1', statut: 'actif' }), fiche(eid(8, 91), { id: 'bel2', statut: 'actif' }), fiche(eid(9, 92), { id: 'bel3', statut: 'vendu', mouvements: [{ type: 'Entrée', date: '2024-01-01' }, { type: 'Vente reproduction', acheteur: 'Acheteur D', date: '2026-10-02' }] })];
    DB.agnelles = [fiche(eid(5, 41), { id: 'ag1' }), fiche(eid(5, 42), { id: 'ag2' }), fiche(eid(5, 43), { id: 'ag3' })];
  }
  window.__avant = JSON.stringify(DB); window.__saves = 0;
}
async function ouvrir(bureau, mode) {
  const page = await (await browser.newContext({ viewport: bureau ? { width: 1440, height: 1000 } : { width: 390, height: 900 } })).newPage();
  await page.clock.setFixedTime(new Date('2026-10-03T09:00:00'));
  if (bureau) await page.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test' }; });
  page.on('pageerror', e => { throw new Error('PAGEERROR: ' + e.message); });
  page.on('dialog', d => d.accept());
  await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);
  await page.evaluate(`window.__jeu = ${jeu.toString()}`);
  await page.evaluate(jeu, mode || '');
  return page;
}
const m = await ouvrir(false);
await m.evaluate(() => render('home'));

// ================================================================ 1. les trois tuiles
const t = await m.evaluate(() => ({
  tuiles: [...document.querySelectorAll('.ac-tuile')].map(e => [e.id, e.querySelector('.reg-tuile-l').textContent, e.querySelector('.reg-tuile-v').textContent, e.className.replace(/ ?(reg-tuile|ac-tuile) ?/g, ' ').trim(), getComputedStyle(e).backgroundColor, getComputedStyle(e).borderLeftColor, getComputedStyle(e.querySelector('.reg-tuile-v')).color]),
  ronds: document.querySelectorAll('#app .icon-circle, #app .home-hero, #app .stat-pill, #app .stat-card').length,
  attendu: [DB.brebis.filter(s => (s.statut || 'active') === 'active').length, DB.agnelles.length, DB.beliers.filter(b => (b.statut || 'actif') === 'actif').length]
}));
eq(t.tuiles.map(x => x.slice(0, 3)), [['ac-tuile-brebis', 'Brebis', String(t.attendu[0])], ['ac-tuile-agnelles', 'Agnelles', String(t.attendu[1])], ['ac-tuile-beliers', 'Béliers', String(t.attendu[2])]], 'tuiles : libellés et chiffres (brebis actives, agnelles, béliers actifs)');
eq(t.attendu, [5, 3, 2], 'chiffres du jeu');
eq(t.tuiles.map(x => x.slice(3)), [['vert', 'rgb(227, 243, 230)', 'rgb(47, 110, 68)', 'rgb(47, 110, 68)'], ['ambre', 'rgb(251, 238, 215)', 'rgb(181, 112, 28)', 'rgb(181, 112, 28)'], ['bleu', 'rgb(230, 240, 250)', 'rgb(31, 90, 138)', 'rgb(31, 90, 138)']], 'couleurs de la charte : pastel, filet, chiffre (vert, ambre, bleu)');
eq(t.ronds, 0, 'plus de gros ronds avec icônes ni de blocs d\'ancien style');
for (const [id, vue] of [['ac-tuile-brebis', 'list'], ['ac-tuile-agnelles', 'agnelles-inventaire'], ['ac-tuile-beliers', 'beliers']]) {
  await m.evaluate(() => render('home')); await m.click('#' + id);
  eq(await m.evaluate(() => currentView), vue, 'lien de la tuile ' + id);
}
console.log('OK 1 tuiles : chiffres, couleurs de la charte, liens vers les listes.');

// ================================================================ 2. carte « Mises bas »
await m.evaluate(() => render('home'));
const mb = await m.evaluate(() => { const d = dashboardStatsData(); const c = document.getElementById('ac-mises-bas'); return {
  titre: c.querySelector('.ac-titre').textContent, pastille: c.querySelector('.reg-pastille').textContent, gros: c.querySelector('.ac-big').textContent, sur: c.querySelector('.ac-sur').textContent, barre: c.querySelector('.ac-barre i').style.width,
  stats: [...c.querySelectorAll('.ac-stats div')].map(x => [x.querySelector('b').textContent, x.querySelector('span').textContent]), info: c.querySelector('#ac-agneaux-nes').textContent,
  attendu: { mb: d.misesBasActives, sur: d.troupeauAMettreBas, pct: d.pctMisesBasRealisees, rest: d.misesBasRestantes, prol: d.prolificite, nes: d.totalAgneaux, mn: d.totalMortNes, m: d.totalMales, f: d.totalFemelles, tmb: d.totalMisesBas } }; });
const a = mb.attendu;
eq([mb.titre, mb.pastille, mb.gros, mb.sur, mb.barre], ['Mises bas', a.pct + ' %', String(a.mb), 'sur ' + a.sur + ' brebis', a.pct + '%'], 'titre, pastille %, « N sur M brebis », barre : mêmes valeurs que dashboardStatsData');
eq(mb.stats, [[String(a.rest), 'Restantes'], [a.prol.toFixed(2).replace('.', ','), 'Prolificité'], [String(a.nes), 'Agneaux nés']], 'Restantes / Prolificité (virgule) / Agneaux nés');
eq(mb.info, 'Nés : 1 mort-né · 2 mâles / 1 femelle', 'ligne Nés : mort-nés · mâles / femelles nés');
eq(await m.evaluate(() => [document.getElementById('ac-agneaux-sortis').textContent, document.getElementById('ac-agneaux-restants').textContent]), ['Sortis : 1 vendu', 'Restants : 1 mâle / 1 femelle'], 'lignes Sortis puis Restants (nés − sortis = restants, campagne en cours)');
check(a.m === 2 && a.f === 1 && a.mn === 1, 'jeu : 2 mâles, 1 femelle, 1 mort-né nés');
check(a.mb === 2 && a.nes === 4 && a.mn === 1 && a.tmb === 2, 'jeu : 2 mises bas, 4 nés dont 1 mort-né : ' + JSON.stringify(a));
console.log('OK 2 carte Mises bas : mêmes chiffres, prolificité avec virgule.');

// ================================================================ 3. « À surveiller » : ordre, pastilles grises à 0 / colorées au-dessus, liens
const sv = await m.evaluate(() => ({ sec: document.querySelector('.ac-sec').textContent, lignes: [...document.querySelectorAll('.ac-rw')].map(r => [r.id, r.querySelector('.ac-a').textContent, (r.querySelector('.ac-b') || {}).textContent || null, r.querySelector('.ac-cnt') ? r.querySelector('.ac-cnt').textContent + ':' + r.querySelector('.ac-cnt').className.replace('ac-cnt ', '') : null, !!r.querySelector('.bc-chev')]) }));
eq(sv.sec, 'À surveiller', 'section');
eq(sv.lignes, [['kpi-attendues-traite', 'Attendues à la traite', 'Tous leurs agneaux sont partis', '1:bleu', true], ['kpi-sous-delai', 'Sous délai d\'attente', 'Traitement lait en cours', '1:rouge', true], ['kpi-bilan-campagne', 'Bilan campagne 2027', null, null, true]], 'lignes : titre, sous-titre, pastille (bleue / rouge si > 0), chevron ; Bilan sans pastille');
const css = await m.evaluate(() => [...document.querySelectorAll('.ac-cnt')].map(e => [getComputedStyle(e).backgroundColor, getComputedStyle(e).color]));
eq(css, [['rgb(230, 240, 250)', 'rgb(31, 90, 138)'], ['rgb(251, 227, 224)', 'rgb(163, 58, 49)']], 'pastille bleue pour Attendues, rouge pour Sous délai');
check(await m.evaluate(() => document.querySelectorAll('.ac-rw').length === 3 && document.querySelectorAll('.stat-card-wide').length === 0), 'plus aucun bloc rouge ou pastel en grand');
console.log('OK 3 À surveiller : lignes, pastilles bleue / rouge au-dessus de 0.');
check(await m.evaluate(() => JSON.stringify(DB) === window.__avant && window.__saves === 0), 'l\'affichage de l\'accueil n\'écrit rien');
await m.click('#kpi-sous-delai'); eq(await m.evaluate(() => currentView), 'sous-delai', 'lien Sous délai d\'attente');
await m.click('#btn-back'); eq(await m.evaluate(() => currentView), 'home', 'Sous délai ouvert depuis l\'Accueil : retour à l\'Accueil');
await m.evaluate(() => { carnetSanitaireEtat = null; carnetOnglet = 'nouveau'; render('sanitaire'); }); await m.click('#cs-sous-delai');
check(await m.evaluate(() => currentView === 'sous-delai' && document.getElementById('btn-back').classList.contains('hidden') && !!document.querySelector('.cs-onglets #cs-sous-delai.active')), 'Sous délai ouvert depuis le Carnet : onglet du Carnet (pas de retour)');
await m.click('#cs-onglet-nouveau');
eq(await m.evaluate(() => currentView), 'sanitaire', 'onglet Nouveau soin : retour au Carnet');
await m.evaluate(() => { carnetSanitaireEtat = null; render('home'); });
await m.evaluate(() => render('home')); await m.click('#kpi-bilan-campagne'); eq(await m.evaluate(() => currentView), 'bilan-campagne', 'lien Bilan de campagne');
await m.evaluate(() => render('home')); await m.click('#kpi-attendues-traite');
eq(await m.evaluate(() => [currentView, (DB.lots || []).length, window.__saves, document.querySelectorAll('#att-cartes .carte-liste').length]), ['attendues-traite', 0, 0, 1], 'lien Attendues à la traite : liste à consulter, aucun lot créé, rien écrit');
check(await m.evaluate(() => !!document.querySelector('#att-cartes .btn-mise-traite') && !!document.querySelector('#att-cartes .btn-pas-traite')), 'carte : « Mise à la traite » et « Pas traite cette campagne »');
await m.click('#btn-back'); eq(await m.evaluate(() => currentView), 'home', 'liste des attendues : retour à l\'Accueil');
await m.click('#kpi-attendues-traite');
eq(await m.evaluate(() => [currentView, !document.getElementById('btn-att-creer-lot'), (DB.lots || []).length]), ['attendues-traite', true, 0], 'écran « Brebis attendues à la traite » : plus de lot automatique (chantier du 20/12, test_sevrage_traite)');
await m.click('#btn-back'); eq(await m.evaluate(() => currentView), 'home', 'puis l\'Accueil');
// mise à la traite depuis la liste : un geste, la brebis quitte la liste, « Annuler » la remet
await m.click('#kpi-attendues-traite');
await m.click('#att-cartes .btn-mise-traite');
eq(await m.evaluate(() => [document.querySelectorAll('#att-cartes .carte-liste').length, DB.brebis.filter(b => (b.miseTraite || []).length).length, !!document.querySelector('.mt-snack')]), [0, 1, true], 'Mise à la traite : un geste, la brebis quitte la liste, bandeau Annuler');
await m.click('#mt-snack-annuler');
eq(await m.evaluate(() => [document.querySelectorAll('#att-cartes .carte-liste').length, DB.brebis.filter(b => (b.miseTraite || []).length).length]), [1, 0], 'Annuler : la brebis revient dans la liste');
await m.click('#att-cartes .btn-pas-traite');
eq(await m.evaluate(() => [document.querySelectorAll('#att-cartes .carte-liste').length, DB.brebis.filter(b => (b.nonTraite || []).length).length, !!document.querySelector('.pt-snack')]), [0, 1, true], 'Pas traite : un geste, bandeau avec motif et Annuler');
await m.click('#pt-snack-annuler');
await m.evaluate(() => render('home'));
console.log('OK 3bis liens des trois lignes.');

// ================================================================ 4. tout à 0 : pastilles grises ; prolificité « — »
await m.evaluate(jeu, 'zero'); await m.evaluate(() => render('home'));
const z = await m.evaluate(() => ({ cnt: [...document.querySelectorAll('.ac-cnt')].map(e => e.textContent + ':' + e.className.replace('ac-cnt ', '') + ':' + getComputedStyle(e).backgroundColor), prol: document.querySelectorAll('.ac-stats b')[1].textContent, tuiles: [...document.querySelectorAll('.ac-tuile .reg-tuile-v')].map(e => e.textContent), pct: document.querySelector('#ac-mises-bas .reg-pastille').textContent }));
eq(z.cnt, ['0:gris:rgb(239, 233, 218)', '0:gris:rgb(239, 233, 218)'], 'pastilles grises à 0');
eq([z.prol, z.tuiles, z.pct], ['—', ['0', '0', '0'], '0 %'], 'prolificité « — » sans mise bas, tuiles à 0');
console.log('OK 4 tout à 0 : pastilles grises, prolificité « — ».');

// ================================================================ 5. « Dernière échographie » : règle (écho postérieure à la dernière mise bas), Résultat / Comptage
function jeuEcho() {
  window.__jeu('zero');
  const eid = (an, n) => '250000012' + '9' + an + String(n).padStart(5, '0');
  const fiche = (id, o) => Object.assign({ id, eid: eid(8, Number(id.replace(/\D/g, '')) || 1), statut: 'active', createdAt: 1, echographies: [], agnelages: [], sanitaire: [], mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2024-01-01' }], controleLaitier: [], modesRepro: [] }, o || {});
  const e = (date, o) => Object.assign({ date, campagne: 2026 }, o);
  const mb = (date) => [{ date, campagne: 2026, lambs: [{ eid: eid(6, 999), sexe: 'Mâle', sanitaire: [], mouvements: [] }] }];
  DB.brebis = [
    fiche('P1', { echographies: [e('2026-08-01', { type: 'stade', stade: 'Début', agneaux: 'Simple' })] }),
    fiche('P2', { echographies: [e('2026-08-01', { type: 'stade', stade: 'Milieu', agneaux: 'Double' })] }),
    fiche('P3', { echographies: [e('2026-08-01', { type: 'stade', stade: 'Fin', nombreAgneaux: 3 })] }),
    fiche('P4', { echographies: [e('2026-08-01', { type: 'stade', stade: 'IA', nombreAgneaux: 4 })] }),
    fiche('P5', { echographies: [e('2026-08-01', { type: 'constat', stade: 'Pleine' })] }),
    fiche('V1', { echographies: [e('2026-08-01', { type: 'constat', stade: 'Vide' })] }),
    fiche('VD', { echographies: [e('2026-08-01', { type: 'constat', stade: 'Vide' })], videesDefinitives: [{ campagne: 2026, date: '2026-10-01' }] }),
    fiche('AV', { echographies: [e('2026-08-01', { type: 'stade', special: 'Avortée' })] }),
    fiche('PS', { echographies: [e('2026-08-01', { type: 'stade', special: 'Pseudogestation' })] }),
    fiche('MB', { echographies: [e('2026-08-01', { type: 'constat', stade: 'Pleine' })], agnelages: mb('2026-09-25') }),                    // a mis bas depuis son écho : reste pleine (figé)
    fiche('MB2', { echographies: [e('2026-08-01', { type: 'stade', stade: 'Milieu', nombreAgneaux: 2 })], agnelages: mb('2026-06-01') }),   // écho postérieure à la mise bas : retenue
    fiche('TIE', { echographies: [e('2026-08-01', { type: 'constat', stade: 'Vide' }), e('2026-08-01', { type: 'stade', stade: 'Fin', agneaux: 'Simple' })] }),   // même date : la dernière saisie l'emporte
    fiche('T1', { echographies: [e('2026-07-01', { type: 'stade', stade: 'Milieu', agneaux: 'Double' }), e('2026-08-01', { type: 'constat', stade: 'Pleine' })] }),   // deux types : le constat, plus récent, l'emporte
    fiche('T2', { echographies: [e('2026-07-01', { type: 'constat', stade: 'Pleine' }), e('2026-08-01', { type: 'stade', stade: 'Fin', agneaux: 'Simple' })] }),
    fiche('N'),
    fiche('X', { statut: 'vendue', echographies: [e('2026-08-01', { type: 'constat', stade: 'Pleine' })] })];                                   // vendue après son écho : reste comptée (figé)
  window.__avant = JSON.stringify(DB); window.__saves = 0;
}
await m.evaluate(jeuEcho); await m.evaluate(() => { accueilEchoTab = 'resultat'; render('home'); });
const lignesEcho = () => m.evaluate(() => [...document.querySelectorAll('#ac-echo .ac-echo-corps .rp, #ac-echo .ac-echo-corps .lbl, #ac-echo .ac-echo-corps .ac-detail-btn')].map(r => r.classList.contains('lbl') ? '# ' + r.textContent : r.classList.contains('ac-detail-btn') ? '> ' + r.textContent + ' [' + r.getAttribute('aria-expanded') + ']' : r.querySelector('.h span').textContent + ' = ' + r.querySelector('.h b').textContent.replace(/\s/g, ' ') + ' [' + r.querySelector('.tb2 i').className + ']'));
eq(await m.evaluate(() => [...document.querySelectorAll('#ac-echo-seg button')].map(b => b.textContent + (b.classList.contains('on') ? '*' : ''))), ['Résultat*', 'Comptage'], 'segmenté Résultat / Comptage, Résultat actif');
eq(await lignesEcho(), ['Pleine = 11 (73 %) [vert]', '> Détail par stade ▾ [false]', 'Vide = 4 (27 %) [rouge-clair]'],
  'Dernier passage (01/08), figé, détail replié par défaut : Pleine (mise bas et vendue après l\'écho comprises), « Détail par stade », Vide = vides + avortée + pseudogestation (la vide définitive y est : son écho dit « Vide »)');
eq(await m.evaluate(() => [document.getElementById('ac-echo-resume').textContent, document.getElementById('ac-echo-dont').textContent]), ['Écho du 01/08/2026 · 15 passées · 73,3 % pleines', 'dont 1 avortée, 1 pseudogestation'],
  'résumé du passage : passées, % pleines = pleines ÷ passées ; « dont » des avortées / pseudogestations');
eq(await m.evaluate(() => document.querySelector('#ac-echo .ac-tete .reg-pastille').textContent), '2 passages · dernier le 01\/08\/2026', 'pastille « N passages · dernier le … »');
eq(await m.evaluate(() => document.querySelectorAll('#ac-echo .ac-detail').length), 0, 'détail replié : aucune ligne de stade dans la page');
await m.click('#ac-echo-detail-btn');
eq(await lignesEcho(), ['Pleine = 11 (73 %) [vert]', '> Détail par stade ▴ [true]', '# Monte naturelle', 'Début = 1 (7 %) [vert]', 'Milieu = 2 (13 %) [vert]', 'Fin = 3 (20 %) [vert]', '# Lots IA / Éponge', 'IA = 1 (7 %) [vert]', 'Stade non précisé = 4 (27 %) [vert]',
  'Vide = 4 (27 %) [rouge-clair]'],
  'détail déplié : groupes Monte naturelle et Lots IA / Éponge, lignes à 0 masquées (Retour 1, Retour 2, Tardive), « Stade non précisé » en dernier hors groupe');
check(await m.evaluate(() => { const nonPrecis = [...document.querySelectorAll('#ac-echo .ac-detail .rp')].pop(); return nonPrecis.querySelector('.h span').textContent === 'Stade non précisé' && nonPrecis.parentElement.classList.contains('ac-detail') && nonPrecis.previousElementSibling.querySelector('.h span').textContent === 'IA'; }), '« Stade non précisé » est la dernière ligne du détail, après le groupe des lots');
await m.click('#ac-echo-detail-btn');
eq((await lignesEcho())[1], '> Détail par stade ▾ [false]', 'le détail se replie');
eq(await m.evaluate(() => [...document.querySelectorAll('#ac-echo > .reg-info')].pop().innerHTML), '% pleines = pleines ÷ passées, au passage du 01/08/2026 : les mises bas et les sorties ne le changent pas.<br>1 brebis présente pas encore passée à l\'écho cette campagne.', 'phrase d\'info : règle du dernier passage + présentes pas encore passées');
console.log('OK 5 Dernier passage figé (mise bas et sortie ensuite sans effet, date égale = dernière saisie) : passées, pleines, vides dont avortées / pseudogestations, % pleines = pleines ÷ passées, pastille des passages.');
await m.click('#ac-echo-seg [data-tab="comptage"]');
eq(await m.evaluate(() => [...document.querySelectorAll('#ac-echo-seg button')].map(b => b.textContent + (b.classList.contains('on') ? '*' : ''))), ['Résultat', 'Comptage*'], 'Comptage actif');
eq(await lignesEcho(), ['1 agneau (simple) = 3 (27 %) [vert]', '2 agneaux (double) = 2 (18 %) [vert]', '3 agneaux et + = 2 (18 %) [vert]', 'Sans comptage = 4 (36 %) [gris]'], 'Comptage : brebis pleines, « 2 » = 2 + Double, « 3 et + » = 3 + 4 et plus');
eq(await m.evaluate(() => [...document.querySelectorAll('#ac-echo > .reg-info')].pop().textContent), 'Brebis pleines au passage du 01/08/2026, selon leur comptage. « 2 » regroupe 2 et « 2 et plus » (Simple / Double) ; « 3 et + » regroupe 3 et « 4 et plus ».', 'phrase d\'info du Comptage');
check(await m.evaluate(() => JSON.stringify(DB) === window.__avant && window.__saves === 0), 'le segmenté est un état d\'affichage : aucune écriture');
eq(await m.evaluate(() => { const c = dernierPassageEchoAccueil(); return c.pleines + c.vides === c.passees && c.pasPassees === 1; }), true, 'chaque brebis du passage est pleine ou vide (somme = passées), la présente sans écho à part');
await m.evaluate(() => { accueilEchoTab = 'resultat'; });
console.log('OK 5bis Comptage : 1 / 2 / 3 et + / Sans comptage, aucune écriture.');
// plusieurs lots IA / Éponge : leurs stades s'additionnent dans « Lots IA / Éponge » ; lignes à 0 masquées ; groupe vide masqué ; Vide définitive et Avortée / pseudogestation absentes à 0
await m.evaluate(() => {
  window.__jeu('zero');
  const eid = (an, n) => '250000012' + '9' + an + String(n).padStart(5, '0');
  const e = (stade) => ({ date: '2026-08-01', campagne: 2026, type: 'stade', stade });
  const b = (id, stade, lotId, mode) => ({ id, eid: eid(8, Number(id.replace(/\D/g, ''))), statut: 'active', createdAt: 1, echographies: [e(stade)], agnelages: [], sanitaire: [], mouvements: [{ type: 'Entrée', date: '2024-01-01' }], controleLaitier: [], modesRepro: lotId ? [{ mode, lotId, date: '2026-07-01', campagne: 2026 }] : [] });
  DB.brebis = [b('A1', 'IA', 'IA1', 'IA'), b('A2', 'IA', 'IA2', 'IA'), b('A3', 'Retour 1', 'EP1', 'EP'), b('A4', 'Retour 1', 'IA1', 'IA'), b('A5', 'Tardive', 'EP1', 'EP'), b('M1', 'Début', null)];
  DB.lots = [{ id: 'IA1', nom: 'IA mars', type: 'reproduction', mode: 'IA', cible: 'Brebis', membres: [DB.brebis[0].eid, DB.brebis[3].eid] }, { id: 'IA2', nom: 'IA avril', type: 'reproduction', mode: 'IA', cible: 'Brebis', membres: [DB.brebis[1].eid] }, { id: 'EP1', nom: 'Éponge mai', type: 'reproduction', mode: 'EP', cible: 'Brebis', membres: [DB.brebis[2].eid, DB.brebis[4].eid] }];
  window.__avant = JSON.stringify(DB); window.__saves = 0; accueilEchoTab = 'resultat'; accueilEchoDetailOuvert = true; render('home');
});
eq(await lignesEcho(), ['Pleine = 6 (100 %) [vert]', '> Détail par stade ▴ [true]', '# Monte naturelle', 'Début = 1 (17 %) [vert]', '# Lots IA / Éponge', 'IA = 2 (33 %) [vert]', 'Retour 1 = 2 (33 %) [vert]', 'Tardive = 1 (17 %) [vert]', 'Vide = 0 (0 %) [rouge-clair]'],
  'plusieurs lots IA et un lot Éponge : les stades s\'additionnent (IA 2, Retour 1 2, Tardive 1) ; Retour 2, Stade non précisé masqués à 0 ; Pleine et Vide toujours visibles');
await m.evaluate(() => { DB.brebis = DB.brebis.filter(s => s.id !== 'M1'); render('home'); });
check((await lignesEcho()).every(l => l !== '# Monte naturelle') && (await lignesEcho()).includes('# Lots IA / Éponge'), 'groupe Monte naturelle masqué quand tous ses stades sont à 0');
await m.evaluate(() => { DB.brebis.forEach(s => { s.echographies = []; }); render('home'); });
eq(await lignesEcho(), [], 'sans aucune écho : aucune ligne');
eq(await m.evaluate(() => [!!document.querySelector('#ac-echo .ac-tete .reg-pastille'), !!document.getElementById('ac-echo-seg'), document.getElementById('ac-echo-aucune').textContent, /5 brebis présentes pas encore passées/.test(document.getElementById('ac-echo').textContent)]), [false, false, 'Aucune échographie cette campagne.', true], 'sans écho : ni pastille des passages ni segmenté, « Aucune échographie cette campagne », « 5 brebis présentes pas encore passées »');
check(await m.evaluate(() => window.__saves === 0), 'aucune écriture');
await m.evaluate(() => { accueilEchoDetailOuvert = false; });
console.log('OK 5ter Détail par stade : replié par défaut, lots IA / Éponge additionnés, lignes et groupes à 0 masqués ; sans écho : « Aucune échographie cette campagne ».');
// jeu vide : aucun calcul n'échoue
await m.evaluate(jeu, 'zero'); await m.evaluate(() => { accueilEchoTab = 'resultat'; render('home'); });
eq(await m.evaluate(() => (document.getElementById('ac-echo-aucune') || {}).textContent), 'Aucune échographie cette campagne.', 'aucune brebis : « Aucune échographie cette campagne »');

// ================================================================ 6. Contrôle laitier : moyenne et nombre de brebis par contrôle, plus de « relevés au total »
await m.evaluate(jeu, ''); await m.evaluate(() => {
  // contrôles importés par le modèle Excel Ovilog (aucun résumé SIEOL) : l'Accueil lit les mêmes données que l'écran Contrôle laitier
  DB.resumeControleLaitier = [];
  DB.brebis[0].controleLaitier = [{ campagne: 2026, controle: 1, date: '2026-12-10', quantite: 2000 }, { campagne: 2026, controle: 2, date: '2027-01-10', quantite: 1700 }];
  DB.brebis[1].controleLaitier = [{ campagne: 2026, controle: 1, date: '2026-12-10', quantite: 2200 }, { campagne: 2026, controle: 2, date: '2027-01-10', quantite: 1900 }];
  render('home');
});
const cl = await m.evaluate(() => ({ titre: document.querySelector('#ac-controle-laitier .ac-titre').textContent, lignes: [...document.querySelectorAll('#ac-controle-laitier .ac-cl2-l')].map(d => [d.querySelector('.ac-cl2-t').textContent, d.querySelector('.ac-cl-n').textContent.replace(/\u00a0/g, ' '), d.querySelector('.ac-cl-n1').textContent]), texte: document.getElementById('app').textContent }));
eq(cl.titre, 'Contrôle laitier · lait par brebis', 'titre');
eq(cl.lignes, [['1er contrôle', '2 100 mL à la traite · calculé sur 2 brebis', '—'], ['2e contrôle', '1 800 mL à la traite · calculé sur 2 brebis', '—']], 'sans résumé SIEOL : moyenne à la traite calculée sur les brebis contrôlées, jamais en L/jour ; campagne précédente sans contrôle : —');
await m.evaluate(() => { DB.resumeControleLaitier = [{ campagne: 2026, controle: 1, nbBrebis: 241, laitControle: 332.04, laitTroupeau: 2205 }, { campagne: 2025, controle: 2, nbBrebis: 323, laitControle: 411.68 }]; render('home'); });
eq(await m.evaluate(() => [...document.querySelectorAll('#ac-controle-laitier .ac-cl2-l')].map(d => [d.querySelector('.ac-cl-n').textContent.replace(/\u00a0/g, ' '), d.querySelector('.ac-cl-n1').textContent.replace(/\u00a0/g, ' ')])),
  [['241 brebis · 2,21 L/jour', '—'], ['1 800 mL à la traite · calculé sur 2 brebis', '323 brebis · 1 275 mL à la traite (SIEOL)']],
  'résumé SIEOL : nb_brebis et L/jour du résumé (2 205 mL = 2,21) ; résumé sans valeur journalière : moyenne à la traite du résumé, sans conversion');
check(!/relevé\(s\) enregistré\(s\)/.test(cl.texte), 'plus de « relevés enregistrés au total »');
check(await m.evaluate(() => !/Répartition par stade/.test(document.getElementById('app').textContent)), 'plus d\'ancienne carte « Répartition par stade »');
console.log('OK 6 Contrôle laitier : moyenne et brebis par contrôle.');

// ================================================================ 7. PC : l'accueil PC ne change pas
const pc = await ouvrir(true);
await pc.evaluate(() => render('home'));
check(await pc.evaluate(() => document.querySelectorAll('.ac-tuile, .ac-carte, .ac-rw').length === 0 && !!document.getElementById('compteur-brebis-actives')), 'PC : l\'accueil PC garde son rendu');
console.log('OK 7 PC inchangé.');
await browser.close();
console.log('\nTOUS LES TESTS DE L\'ACCUEIL MOBILE SONT PASSÉS.');
