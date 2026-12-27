/* Aucune suppression ne fait disparaître un agneau bouclé, soigné ou sorti, ni un animal sorti ou qui a du lait (24/12/2026), sur MOBILE et sur PC :
   1. PC, écran Mises bas, « Supprimer » d'une ligne : refus si un agneau est bouclé, soigné ou sorti (même message que la fiche de la mère) ; sinon
      confirmation (mère, date, agneaux), « Annuler » de la confirmation = rien, puis bandeau Annuler = base exacte ; avortement « pas traite » compris ;
      « Annuler cette saisie », juste après l'enregistrement, reste un geste (mobile et PC) ; le mobile n'a pas de bouton sur les lignes.
   2. « Modifier l'agnelage » › Retirer un agneau bouclé sans autre saisie : confirmation avec son n°, puis bandeau Annuler = base exacte ; agneau avec
      des soins ou une vente : l'avertissement d'avant, inchangé ; agneau pas bouclé : direct.
   3. et 4. Sortie « Perte », import « Lactation » : brebis, bélier, agnelle jamais supprimables (ni bouton, ni appel direct).
   Vrai enregistrement (stockage relu). Échoue avec le code d'avant. Jeu synthétique. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const browser = await chromium.launch(LAUNCH);
for (const pc of [false, true]) {
  const nom = pc ? 'PC' : 'mobile';
  const p = await (await browser.newContext({ viewport: pc ? { width: 1400, height: 900 } : { width: 390, height: 844 } })).newPage();
  p.on('pageerror', e => { throw new Error('PAGEERROR ' + nom + ' : ' + e.message); });
  p.on('dialog', d => { throw new Error('boîte native inattendue ' + nom + ' : ' + d.message()); });
  await p.addInitScript(d => { window.electronAPI = d ? { isDesktop: true, version: '1.0.test' } : undefined; }, pc);
  await p.clock.setFixedTime(new Date('2027-02-10T09:00:00'));
  await p.goto(URL_APP, { waitUntil: 'load' }); await p.waitForTimeout(300);
  await p.evaluate(() => {
    window.fiche = (n, x) => Object.assign({ id: 'f' + n, eid: '2500000456' + n, statut: 'active', createdAt: 1, echographies: [], agnelages: [], sanitaire: [], notes: [], controleLaitier: [], modesRepro: [], videesDefinitives: [], mouvements: [{ id: 'm' + n, type: 'Entrée', cause: 'Achat', date: '2025-01-01' }] }, x);
    window.poser = o => { document.querySelectorAll('.sup-snack, .sheet-overlay').forEach(e => e.remove()); localStorage.clear(); DB = migrateData({}); DB.campagneDebut = 2026; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true; DB.exploitation = Object.assign(DB.exploitation || {}, { indicatifMarquage: '000456' });
      DB.beliers = []; DB.agnelles = []; DB.lots = []; DB.brebis = []; Object.assign(DB, o); saveData(DB); saveData(DB); window.__avant = JSON.stringify(DB); };
    window.agneau = (id, x) => Object.assign({ id, sexe: 'Femelle', eid: '', sanitaire: [], mouvements: [] }, x);
    window.portee = lambs => [{ id: 'a1', date: '2026-11-05', campagne: 2026, codeRepro: 'MN', saisieA: 5, lambs }];
  });
  const exacte = () => p.evaluate(() => JSON.stringify(DB) === window.__avant && JSON.stringify(JSON.parse(localStorage.getItem(DB_KEY)).brebis) === JSON.stringify(JSON.parse(window.__avant).brebis));
  const texte = sel => p.evaluate(s => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; }, sel);
  const nbMb = () => p.evaluate(() => [DB, JSON.parse(localStorage.getItem(DB_KEY))].map(b => b.brebis[0].agnelages.length));
  const soin = { id: 's1', date: '2027-01-05', produit: 'Produit A', type: 'Traitement' };

  // ================ 1. « Supprimer » d'une ligne
  const LIGNE = '.btn-supprimer-mb-campagne';
  const ouvrir = lambs => p.evaluate(l => { poser({ brebis: [fiche('61001', { numeroCourtTravailSieol: '543', agnelages: portee(l.map((x, i) => agneau('l' + i, x))) })] }); render('misebas-rapide'); }, lambs);
  const REFUS = { 'bouclé': [{ eid: '250000045671001' }, {}], 'soigné sans n°': [{}, { sexe: 'Mâle', sanitaire: [soin] }], 'vendu': [{ eid: '250000045671001', statutFinal: 'vendu', mouvements: [{ id: 'v', type: 'Vente', date: '2027-01-02' }] }],
    'mort sans n°': [{ statutFinal: 'mort', mouvements: [{ id: 'v', type: 'Mort', date: '2026-11-20' }] }], 'sorti sans n° (ancienne donnée sans mouvement)': [{ statutFinal: 'mort' }] };
  REFUS['deux agneaux'] = [{ eid: '250000045671001' }, { sexe: 'Mâle', eid: '250000045671002', sanitaire: [soin] }];
  const ACCORD = { 'bouclé': '1 agneau bouclé (n°71001) : son n° doit', 'soigné sans n°': '1 agneau avec des soins ou des mouvements : ses saisies doivent', 'vendu': '1 agneau bouclé (n°71001) avec des soins ou des mouvements : son n° et ses saisies doivent',
    'mort sans n°': '1 agneau avec des soins ou des mouvements : ses saisies doivent', 'sorti sans n° (ancienne donnée sans mouvement)': '1 agneau avec des soins ou des mouvements : ses saisies doivent', 'deux agneaux': '2 agneaux bouclés (n°71001, n°71002) et 1 agneau avec des soins ou des mouvements : leurs n° et leurs saisies doivent' };
  for (const [cas, lambs] of Object.entries(REFUS)) {
    await ouvrir(lambs);
    if (!pc) { eq(await p.locator(LIGNE).count(), 0, 'mobile : pas de bouton sur une ligne'); continue; }
    eq(await texte(LIGNE), 'Supprimer', 'bouton de la ligne');
    await p.click(LIGNE);
    check(/Suppression impossible/.test(await texte('#message-charte') || '') && !(await p.$('#sup-confirm')), 'PC, agneau ' + cas + ' : refus, aucune confirmation');
    check((await texte('#message-charte')).includes('Cette mise bas a ' + ACCORD[cas] + ' rester au registre.'), 'accord, ' + cas + ' : ' + await texte('#message-charte'));
    eq([await nbMb(), await exacte()], [[1, 1], true], 'PC, agneau ' + cas + ' : rien n\'est changé');
    const ligne = await texte('#message-charte'); await p.click('#mc-ok');
    await p.evaluate(() => { currentSheepId = 'f61001'; render('detail', 'f61001'); deleteItem('agnelages', 0); });
    eq(await texte('#message-charte'), ligne, 'PC, agneau ' + cas + ' : même message que depuis la fiche de la mère');
  }
  if (pc) {
    await ouvrir([{}, { sexe: 'Mâle' }, { sexe: 'Mort-né', eid: undefined }]);
    await p.click(LIGNE);
    const q = await texte('#sup-confirm');
    check(/Supprimer la mise bas de la brebis 543 \?/.test(q) && /1 mâle, 1 femelle, 1 mort-né · 05\/11\/2026/.test(q), 'confirmation : mère, agneaux, date : ' + q);
    await p.click('#sup-annuler'); eq(await exacte(), true, 'confirmation refusée : rien n\'est changé');
    await p.click(LIGNE); await p.click('#sup-ok');
    eq(await nbMb(), [0, 0], 'confirmée : mise bas retirée (base et stockage)');
    check(/Mise bas du 05\/11\/2026 supprimée/.test(await texte('.sup-snack')) && await p.locator(LIGNE).count() === 0, 'bandeau Annuler, ligne disparue');
    await p.click('#sup-snack-annuler');
    eq([await exacte(), await p.locator(LIGNE).count()], [true, 1], 'Annuler : base et stockage exacts, ligne revenue');
    // un n° arrivé d'un autre appareil pendant la question : refus
    await p.click(LIGNE); await p.evaluate(() => { DB.brebis[0].agnelages[0].lambs[0].eid = '250000045671009'; }); await p.click('#sup-ok');
    check(/Suppression impossible/.test(await texte('#message-charte')) && (await nbMb())[0] === 1, 'agneau bouclé pendant la question : refus');
    // avortement « pas traite » : la marque part avec lui et revient avec « Annuler » ; une marque d'un autre motif reste
    await p.evaluate(() => { const ag = portee([agneau('l0', { sexe: 'Mort-né', avorton: true, eid: undefined })]); ag[0].avortement = true; ag[0].avortementTraite = false; poser({ brebis: [fiche('61001', { agnelages: ag, nonTraite: [{ id: 'n1', campagne: 2026, date: '2026-11-05', motif: MOTIF_AVORTEMENT }] })] }); render('misebas-rapide'); });
    await p.click(LIGNE); check(/Supprimer l'avortement de la brebis n°61001 \? Avortement · 1 avorton · 05\/11\/2026/.test(await texte('#sup-confirm')), 'avortement : ' + await texte('#sup-confirm'));
    await p.click('#sup-ok'); eq(await p.evaluate(() => [DB.brebis[0].agnelages.length, (DB.brebis[0].nonTraite || []).length]), [0, 0], 'avortement retiré avec sa marque « Pas traite »');
    await p.click('#sup-snack-annuler'); eq(await exacte(), true, 'avortement : Annuler exact, marque comprise');
  }
  // « Annuler cette saisie », juste après l'enregistrement : un geste, sans question, agneau bouclé compris
  await p.evaluate(() => { poser({ brebis: [fiche('61001', { numeroCourtTravailSieol: '543' })] }); render('misebas-rapide'); });
  await p.evaluate(() => { onEidScanned('250000045661001'); }); await p.waitForSelector('.eid-input-rapide');
  await p.evaluate(() => document.querySelector('.sexe-opt-rapide[data-val="Femelle"], .sexe-rapide[data-val="Femelle"], [data-val="Femelle"]').click());
  await p.fill('.eid-input-rapide', '250000045671001'); await p.click('#btn-valider-misebas'); await p.waitForSelector('#btn-annuler-derniere');
  eq(await nbMb(), [1, 1], nom + ' : mise bas enregistrée');
  await p.click('#btn-annuler-derniere');
  eq([await nbMb(), await p.locator('.sheet-overlay').count()], [[0, 0], 0], nom + ' : « Annuler cette saisie » reste un geste');

  // ================ 2. « Modifier l'agnelage » › Retirer
  const modifier = (l, origine) => p.evaluate(([l, o]) => { poser({ brebis: [fiche('61001', { numeroCourtTravailSieol: '543', agnelages: portee([agneau('l0', l), agneau('l1', { sexe: 'Mâle', eid: '250000045671002' })]) })] }); DB.brebis[0].agnelages[0].lambs.forEach(x => { if (x.eid) ensureLambEntreeMouvement(x, '2026-11-05'); }); saveData(DB); window.__avant = JSON.stringify(DB); currentSheepId = 'f61001'; editItem('agnelages', 0, o || undefined); }, [l, origine]);
  const RET = '.remove-lamb[data-id="1"]', ids = () => p.evaluate(() => DB.brebis[0].agnelages[0].lambs.map(l => l.id));
  for (const origine of [null, 'misebas-rapide']) {
    await modifier({ eid: '250000045671001' }, origine);
    await p.click(RET);
    check(/Retirer l'agneau n°71001 \?/.test(await texte('#sup-confirm') || ''), nom + ' : confirmation avec le n° : ' + await texte('#sup-confirm'));
    await p.click('#sup-annuler'); eq([await p.locator(RET).count(), await exacte()], [1, true], nom + ' : refusée : l\'agneau reste');
    await p.click(RET); await p.click('#sup-ok');
    eq([await p.locator(RET).count(), await exacte()], [0, true], nom + ' : retiré du formulaire, rien d\'enregistré avant « Enregistrer »');
    await p.click('#btn-save-agnelage');
    eq(await ids(), ['l1'], nom + ' : agneau retiré à l\'enregistrement'); check(/Agneau n°71001 retiré/.test(await texte('.sup-snack')), nom + ' : bandeau : ' + await texte('.sup-snack'));
    await p.click('#sup-snack-annuler');
    eq([await exacte(), await p.evaluate(() => currentView)], [true, origine || 'detail'], nom + ' : Annuler : base et stockage exacts, même écran');
  }
  await modifier({ eid: '250000045671001', sanitaire: [soin] }); await p.click(RET);
  eq(await p.locator('#sup-confirm').count(), 0, nom + ' : agneau soigné : pas de nouvelle question'); await p.click('#btn-save-agnelage');
  check(/n°71001 retiré : soins effacés/.test(await texte('#agnelage-pertes')) && await exacte(), nom + ' : agneau soigné : avertissement d\'avant, rien d\'enregistré');
  await p.click('#btn-pertes-confirmer'); eq([await ids(), await p.locator('.sup-snack').count()], [['l1'], 0], nom + ' : « Enregistrer quand même » : règle inchangée');
  await modifier({ eid: '250000045671001', statutFinal: 'vendu', mouvements: [{ id: 'v', type: 'Vente', date: '2027-01-02' }] }); await p.click(RET); await p.click('#btn-save-agnelage');
  check(/n°71001 retiré : vente ou mort effacés/.test(await texte('#agnelage-pertes')) && await exacte(), nom + ' : agneau vendu : avertissement d\'avant');
  await modifier({}); await p.click(RET); eq([await p.locator('#sup-confirm').count(), await p.locator(RET).count()], [0, 0], nom + ' : agneau pas bouclé, sans saisie : retiré directement, comme avant');

  // ================ 3. et 4. « Perte » (et l'ancien libellé), import « Lactation » ; témoin sans rien : supprimable
  const CATS = { brebis: ['brebis', '61001', '#btn-delete-sheep'], 'bélier': ['beliers', '31001', '#btn-delete-belier'], agnelle: ['agnelles', '71001', '#btn-delete-agnelle-fiche'] };
  const INFOS = { rien: [null, true], Perte: [{ mvt: 'Perte' }, false], 'import Lactation': [{ lact: 'lactationModele' }, false], 'Bilan de lactation': [{ lact: 'bilanLactation' }, false] };
  for (const [cat, [col, n, btn]] of Object.entries(CATS)) for (const [k, [info, supprimable]] of Object.entries(INFOS)) {
    const r = await p.evaluate(([col, n, info]) => {
      const f = fiche(n, col === 'agnelles' ? { origine: 'achetée' } : col === 'beliers' ? { statut: 'actif' } : {});
      if (info && info.mvt) { f.mouvements.push({ id: 'x', type: info.mvt, date: '2027-01-02' }); f.statut = 'perdue'; }
      poser(Object.assign({ [col]: [f] }, info && info.lact ? { [info.lact]: [{ eid: f.eid, campagne: 2025, lactationTotale: 300, lactTotale: 300 }] } : {}));
      if (col === 'brebis') { currentSheepId = f.id; ficheBrebisTab = 'ident'; ficheBrebisTabSheepId = f.id; render('detail', f.id); } else if (col === 'beliers') { currentBelierId = f.id; ficheBelierTab = 'ident'; render('belier-detail'); } else { currentAgnelleId = f.id; agnelleDetailOrigin = 'agnelles'; render('agnelle-detail'); }
    }, [col, n, info]).then(async () => [!!(await p.$(btn)), await p.evaluate(c => { supprimerAnimalEntier(c, DB[c][0], c === 'beliers' ? 'belier' : 'brebis', 'x', null, () => {}); return DB[c].length === 0; }, col)]);
    eq(r, [supprimable, supprimable], nom + ', ' + cat + ', ' + k + ' : [bouton Supprimer, supprimée par appel direct]');
  }
  console.log('OK ' + nom + ' : mises bas, Retirer, Perte, import Lactation.');
}
await browser.close();
console.log('test_blocages_suppression : OK');
