/* Petites corrections de l'audit (lot 8, 27/12/2026), PC et mobile : dates toujours en entier (listes, lots, À surveiller, délais du Carnet) ; modèles Excel avec
   des dates à barres (les exemples des anciens modèles, à tirets, restent ignorés) ; litrage par mois annoncé en litres ; Synthèse d'un compte vide jamais
   « Définitif » ; vide définitive d'une brebis sortie datée de sa sortie ; première configuration sans nom ni indicatif : une question ; dates de la nouvelle
   campagne sans débordement à 320 px ; plus de mot « roster ». Échoue avec le code d'avant. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
const check = (c, m) => { if (!c) throw new Error('FAIL: ' + m); };
const eq = (a, b, m) => check(JSON.stringify(a) === JSON.stringify(b), m + ' : ' + JSON.stringify(a) + ' au lieu de ' + JSON.stringify(b));
const b = await chromium.launch(LAUNCH);
for (const pc of [true, false]) {
  const nom = pc ? 'PC' : 'mobile', err = [];
  const p = await (await b.newContext({ viewport: pc ? { width: 1500, height: 1000 } : { width: 390, height: 844 } })).newPage();
  p.on('pageerror', e => err.push(e.message)); p.on('dialog', d => d.accept());
  await p.clock.setFixedTime(new Date('2026-12-27T10:00:00'));
  if (pc) await p.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test' }; });
  await p.goto(URL_APP, { waitUntil: 'load' }); await p.waitForTimeout(200);
  const texte = s => p.evaluate(s => { const e = document.querySelector(s || '#app'); return e ? e.innerText.replace(/\s+/g, ' ') : ''; }, s);
  // ---- 1. Compte vide : la Synthèse ne dit jamais « Définitif »
  await p.evaluate(() => { DB.campagneDebut = 2026; DB.campagneInitialisee = true; DB.campagneDateDebut = '2026-10-01'; DB.campagneDateFin = '2027-09-30'; DB.campagneDateDemarrage = '2026-10-01'; DB.brebis = []; DB.beliers = []; DB.agnelles = []; DB.registre = { brebis: {}, beliers: {}, agnelles: {} };
    DB.exploitation = Object.assign(DB.exploitation || {}, { nom: 'GAEC du Test', typeSuivi: 'cls', indicatifMarquage: '000012' }); bilanCampagneTab = 'synthese'; render('bilan-campagne'); });
  check(/Aucune donnée pour l'instant/.test(await texte()) && !/Définitif/.test(await texte()), nom + ' · Synthèse d\'un compte vide : ' + (await texte()).slice(0, 200));
  // ---- 2. Troupeau : dates en entier
  await p.evaluate(() => {
    const f = (n, plus) => Object.assign({ id: 'f' + n, eid: '2500000012' + n, statut: 'active', createdAt: 1, dateEntree: '2024-01-01', echographies: [], agnelages: [], sanitaire: [], notes: [], modesRepro: [], controleLaitier: [], mouvements: [{ id: 'e' + n, type: 'Entrée', cause: 'Achat', date: '2024-01-01' }] }, plus);
    const ag = (n, st) => Object.assign({ id: 'l' + n, sexe: 'Mâle', eid: '2500000012' + n, sanitaire: [], mouvements: [{ id: 'n' + n, type: 'Entrée', cause: 'Naissance', date: '2026-11-10' }] }, st ? { statutFinal: 'vendu' } : {});
    const vendu = ag('71002', true); vendu.mouvements.push({ id: 'v', type: 'Vente', acheteur: 'Acheteur C', date: '2026-12-10', collectifId: 'MC-1' });
    DB.acheteurs = ['Acheteur C']; DB.mouvementsCollectifs = [{ id: 'MC-1', categorie: 'agneaux', annulable: true, type: 'Vente', cause: null, acheteur: 'Acheteur C', date: '2026-12-10', membres: [vendu.eid], createdAt: 1 }];
    DB.brebis = [f('53001', { agnelages: [{ id: 'm1', date: '2026-11-10', campagne: 2026, codeRepro: 'MN', lambs: [ag('71001')] }] }), f('53002', { agnelages: [{ id: 'm2', date: '2026-11-10', campagne: 2026, codeRepro: 'MN', lambs: [vendu] }] }),
      f('53003', { statut: 'vendue', mouvements: [{ id: 'e3', type: 'Entrée', cause: 'Achat', date: '2024-01-01' }, { id: 's3', type: 'Vente', acheteur: 'Acheteur C', date: '2026-11-20' }] }),
      f('53004', { sanitaire: [{ id: 'so', date: '2026-12-26', type: 'Traitement', produit: 'Produit A', dureeJours: 1, delaiLaitJours: 5, delaiViandeJours: 10 }] })];
    DB.agnelles = [f('66001', { origine: 'achetée' })]; saveData(DB);
  });
  const courtes = t => (t.match(/(^|[^\d/])\d\d\/\d\d(?![\d/])/g) || []).map(x => x.trim());
  for (const v of ['home', 'agneaux', 'list', 'attendues-traite', 'inventaire', 'misebas-rapide']) { await p.evaluate(v => { if (v === 'inventaire' && typeof mvMobEtat !== 'undefined') mvMobEtat.cat = 'agneaux'; render(v); }, v); eq(courtes(await texte()), [], nom + ' · ' + v + ' : aucune date sans année'); }
  eq(await p.evaluate(() => libelleLotMv(DB.mouvementsCollectifs[0])), 'Lot du 10/12/2026 · 1 agneau · Acheteur C', nom + ' · libellé d\'un lot');
  if (!pc) { await p.evaluate(() => render('agneaux')); check(/Né le 10\/11\/2026/.test(await texte()), nom + ' · agneau : « Né le 10/11/2026 »'); }
  await p.evaluate(() => { carnetOnglet = 'nouveau'; carnetSanitaireEtat = Object.assign(carnetEtatInitial(), { ecran: 2, produit: 'Produit A' }); render('sanitaire'); });
  check(/lait dès le 01\/01\/2027/.test(await texte()) && !courtes(await texte()).length, nom + ' · Carnet, animaux : délais en entier : ' + courtes(await texte()));
  // ---- 3. Vide définitive d'une brebis sortie : datée de sa sortie
  await p.evaluate(() => { render('detail', 'f53003'); ficheBrebisTab = 'repro'; render('detail', 'f53003'); document.getElementById('btn-marquer-vide-def').click(); });
  eq(await p.evaluate(() => (DB.brebis[2].videesDefinitives || []).map(v => [v.campagne, v.date, v.apresSortie])), [[2026, '2026-11-20', true]], nom + ' · vide définitive datée de la sortie');
  await p.evaluate(() => { render('detail', 'f53004'); ficheBrebisTab = 'repro'; render('detail', 'f53004'); document.getElementById('btn-marquer-vide-def').click(); });
  eq(await p.evaluate(() => (DB.brebis[3].videesDefinitives || []).map(v => [v.date, v.apresSortie])), [['2026-12-27', null]], nom + ' · brebis présente : date du jour, comme avant');
  // ---- 4. « Vendre l'agnelle », litrage
  await p.evaluate(() => showVendreAgnelleModal(DB.agnelles[0], () => {})); check(!/roster/i.test(await texte('.modal-card')), nom + ' · « Vendre l\'agnelle » : plus de « roster »'); await p.evaluate(() => document.querySelector('.modal-overlay').remove());
  if (pc) { await p.evaluate(() => { bilanCampagneTab = 'lactation'; render('bilan-campagne'); }); check(/Litrage par mois.*en litres/.test(await texte()) && !/milliers de litres/.test(await texte()), 'PC · litrage par mois en litres'); }
  // ---- 5. Modèles Excel : dates à barres ; exemples des deux versions ignorés
  const mod = await p.evaluate(async () => { const o = {}; for (const [k, f, i] of [['nouveaux-animaux', 'Brebis', 2], ['controle-laitier', 'Contrôle laitier', 0]]) { const x = Uint8Array.from(atob(MODELES_IMPORT[k].b64), c => c.charCodeAt(0)); o[k] = (await readXlsxRows(x.buffer, f)).map(r => r.join('|')); } return o; });
  const tout = JSON.stringify(mod); check(/Date d'entrée \(JJ\/MM\/AAAA\)/.test(tout) && /12\/09\/2026/.test(tout) && /04\/02\/2026/.test(tout) && !/JJ-MM|\d\d-\d\d-\d{4}/.test(tout), nom + ' · modèles : dates à barres : ' + (tout.match(/JJ-MM|\d\d-\d\d-\d{4}/g) || []));
  eq(await p.evaluate(() => ['12-09-2026', '12/09/2026', '13/09/2026'].map(d => retirerExemplesModele([['née', '00000051001', d, 'actif', '', '', '259001', '59001']], 'Brebis').nb)), [1, 1, 0], nom + ' · ligne d\'exemple ignorée, ancien et nouveau modèle ; modifiée = gardée');
  // ---- 6. Nouvelle campagne et première configuration
  if (!pc) for (const w of [320, 360]) { await p.setViewportSize({ width: w, height: 760 }); await p.evaluate(() => render('confirmation-nouvelle-campagne')); await p.waitForTimeout(60);
    eq(await p.evaluate(w => ['f-nc-debut', 'f-nc-fin'].map(i => document.getElementById(i).getBoundingClientRect().right <= w), w), [true, true], 'mobile ' + w + ' px · dates de la nouvelle campagne dans l\'écran'); }
  const clic = async s => { await p.evaluate(s => { document.querySelectorAll('.un-appui').forEach(x => x.classList.remove('un-appui')); document.querySelector(s).click(); }, s); await p.waitForTimeout(60); };
  const etape = () => p.evaluate(() => premconfEtat.etape);
  await p.evaluate(() => { premconfEtat = null; render('premiere-configuration'); }); await p.fill('#f-premconf-nom', 'GAEC du Test'); await clic('#btn-premconf-suivant');
  check(/indicatif de marquage.*Continuer quand même \?/.test(await texte('#question-charte')) && !/le nom/.test(await texte('#question-charte')), nom + ' · première configuration : ' + await texte('#question-charte')); eq(await etape(), 1, nom + ' · rien avant la réponse');
  await clic('#qc-non'); eq([await etape(), await p.evaluate(() => document.activeElement.id), await p.inputValue('#f-premconf-nom')], [1, 'f-premconf-marquage', 'GAEC du Test'], nom + ' · « Compléter » : le curseur sur l\'indicatif');
  await clic('#btn-premconf-suivant'); await clic('#qc-oui'); eq(await etape(), 2, nom + ' · « Continuer » : jamais bloqué');
  await p.evaluate(() => { premconfEtat = null; render('premiere-configuration'); }); await p.fill('#f-premconf-nom', 'GAEC du Test'); await p.fill('#f-premconf-marquage', '000012'); await clic('#btn-premconf-suivant'); eq([await etape(), await texte('#question-charte')], [2, ''], nom + ' · complet : aucune question');
  check(!err.length, nom + ' : aucune erreur : ' + err.join(' | '));
  await p.context().close(); console.log('OK ' + nom);
}
await b.close();
console.log('test_petites_corrections : OK');
