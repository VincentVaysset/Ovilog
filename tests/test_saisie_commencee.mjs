/* Une saisie commencée ne se perd jamais sans le dire (demande du propriétaire, 27/12/2026 : nombre d'avortons) : jeu SYNTHÉTIQUE, gestes réels (doigt, souris, clavier).
   1) retour Android, menu, logo, flèche, tuile « Identifier » depuis Mises bas, Échographies et la fiche : « Quitter sans enregistrer ? » dès qu'un champ est touché, même
      redessiné par un choix voisin ; « Continuer la saisie » garde tout ; rien touché = aucune question ;
   2) bip : le champ de scan ne reprend pas le curseur à une case ; la même brebis deux fois = la saisie reste ; une autre brebis = la question ;
   3) double appui sur « Enregistrer » : une seule mise bas, et rien d'autre ne s'ouvre dessous (« Supprimer » d'une ligne sur PC) ;
   4) clavier Ovilog (mobile) : toucher « Enregistrer » ou « Femelle » clavier ouvert touche bien ce bouton (la page ne bouge pas sous le doigt) ;
   5) « Mort-né » touché par erreur puis retiré : n° tapé et mère adoptive reviennent ; Identifier les agneaux : le n° tapé suit l'agneau touché. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const E = n => '2500000456' + n;
const preparer = () => {
  DB = migrateData({}); DB.campagneDebut = 2027; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true;
  DB.exploitation = Object.assign(DB.exploitation || {}, { nom: 'Élevage fictif', indicatifMarquage: '000456' });
  const fiche = n => ({ id: 'b' + n, eid: '2500000456' + n, statut: 'active', createdAt: 1, dateEntree: null, echographies: [], agnelages: [], sanitaire: [], notes: [], controleLaitier: [], mouvements: [] });
  DB.brebis = Array.from({ length: 40 }, (_, i) => fiche(String(31001 + i)));
  DB.brebis.slice(12, 34).forEach((b, i) => { b.agnelages = [{ campagne: 2027, date: '2026-11-0' + (1 + i % 9), codeRepro: 'MN', saisieA: 1000 + i, lambs: [{ sexe: 'Mâle', eid: '' }, { sexe: 'Femelle', eid: '' }] }]; });
  DB.beliers = []; DB.agnelles = []; DB.lots = []; saveData(DB); render('home');
};
const b = await chromium.launch(LAUNCH);
async function ouvrir(pc, h) {
  const p = await (await b.newContext(pc ? { viewport: { width: 1500, height: 1000 } } : { viewport: { width: 390, height: h || 844 }, hasTouch: true, isMobile: true })).newPage();
  if (pc) await p.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test' }; });
  await p.clock.setFixedTime(new Date('2026-12-10T09:00:00'));
  p.on('pageerror', e => { throw new Error('PAGEERROR: ' + e.message); });
  await p.goto(URL_APP, { waitUntil: 'load' }); await p.waitForTimeout(300); await p.evaluate(preparer);
  return p;
}
const question = p => p.evaluate(() => !!document.getElementById('quitter-saisie'));
const vue = p => p.evaluate(() => currentView);
const fermer = p => p.evaluate(() => { document.querySelectorAll('.sheet-overlay').forEach(x => x.remove()); champsSaisieTouches.clear(); });
const agnelage = (p, n) => p.evaluate(id => DB.brebis.find(x => x.id === id).agnelages, 'b' + n);

for (const pc of [false, true]) {
  const q = pc ? 'PC' : 'mobile', p = await ouvrir(pc), clic = s => pc ? p.click(s) : p.tap(s);
  const rapide = async (n = 31001) => { await fermer(p); await p.evaluate(() => { resetMisebasRapideSession(); render('misebas-rapide'); }); await p.fill('#scan-misebas', E(n)); await p.press('#scan-misebas', 'Enter'); await p.waitForSelector('#f-date-rapide'); };
  const avorter = async () => { await clic('.mb-mode-btn[data-val="avo"]'); await p.fill('#avo-nb', '3'); await clic('.avo-traite-btn[data-val="oui"]'); };
  const sorties = Object.assign(pc ? {} : { 'retour Android': () => p.evaluate(() => gererRetourAndroid()), 'tuile « Agneaux sans n° »': () => p.evaluate(() => document.getElementById('mb-tuile-ident').click()) },
    { menu: () => p.evaluate(() => navDrawer.querySelector('.nav-item[data-view="list"]').click()), logo: () => p.evaluate(() => document.getElementById('brand-lockup').click()) });

  // 1. quitter
  for (const [nom, sortir] of Object.entries(sorties)) {
    await rapide(); await sortir(); check(!(await question(p)) && (await vue(p)) !== 'misebas-rapide', q + ', ' + nom + ' : rien touché, aucune question');
    await rapide(); await avorter(); await sortir();
    check(await question(p) && (await vue(p)) === 'misebas-rapide', q + ', ' + nom + ' : nombre d\'avortons tapé, « Quitter sans enregistrer ? »');
    await clic('#qs-continuer'); eq(await p.inputValue('#avo-nb'), '3', q + ', ' + nom + ' : « Continuer la saisie » garde le nombre');
    await sortir(); await clic('#qs-quitter'); check((await vue(p)) !== 'misebas-rapide', q + ', ' + nom + ' : « Quitter sans enregistrer » sort');
    await rapide(); await p.fill('.eid-input-rapide', '71005'); await clic('#add-lamb-rapide'); await sortir();
    check(await question(p), q + ', ' + nom + ' : n° d\'agneau tapé puis redessiné par « + Ajouter un agneau », la question vient');
  }
  await fermer(p); await p.evaluate(() => { editContext = null; currentSheepId = 'b31002'; render('add-agnelage', 'b31002'); }); await avorter();
  await sorties.menu(); check(await question(p), q + ', fiche brebis, menu : la question vient'); await fermer(p);
  await p.evaluate(() => { currentSheepId = 'b31002'; render('add-agnelage', 'b31002'); }); await avorter();
  await p.evaluate(() => btnBack.onclick()); check(await question(p), q + ', fiche brebis, flèche : la question vient');
  if (!pc) {   // échographies rapides (mobile)
    const echo = async () => { await fermer(p); await p.evaluate(() => { resetEchoRapideSession(); render('echo-rapide'); }); await p.tap('#echo-type .tab-btn[data-val="constat"]'); };
    await echo(); await sorties['retour Android'](); check(!(await question(p)), 'échos : réglages de la séance, aucune question');
    await echo(); await p.tap('#btn-start-echo-session'); await p.fill('#scan-echo', E(31003)); await p.press('#scan-echo', 'Enter'); await p.tap('.stade-opt[data-val="Pleine"]');
    await sorties['retour Android'](); check(await question(p), 'échos : résultat choisi, la question vient'); await p.tap('#qs-continuer');
    await p.evaluate(e => onEidScanned(e), E(31003)); check(await p.evaluate(() => !!document.querySelector('.stade-opt.active')) && !(await question(p)), 'échos : même brebis bipée deux fois, le résultat choisi reste');
    await p.evaluate(e => onEidScanned(e), E(31004)); check(await question(p), 'échos : autre brebis bipée, la question vient');
    await p.tap('#qs-quitter'); check(/31004/.test(await p.textContent('#carte-echo-brebis, [data-brebis-trouvee]')), 'échos : « Quitter » passe à la brebis bipée');
  }

  // 2. bip pendant la saisie
  await rapide(); await avorter(); await p.evaluate(e => onEidScanned(e), E(31001));
  eq([await question(p), await p.inputValue('#avo-nb'), await p.inputValue('#scan-misebas')], [false, '3', ''], q + ' : même brebis bipée deux fois, la saisie reste');
  await p.evaluate(e => onEidScanned(e), E(31005)); check(await question(p), q + ' : autre brebis bipée, la question vient');
  await clic('#qs-continuer'); eq(await p.inputValue('#avo-nb'), '3', q + ' : autre brebis bipée puis « Continuer », le nombre reste');
  await p.evaluate(e => onEidScanned(e), E(31005)); await clic('#qs-quitter'); check(/31005/.test(await p.textContent('#app')) && !(await p.$('#avo-nb')), q + ' : « Quitter » ouvre la brebis bipée');
  await rapide(); await p.evaluate(e => { document.querySelector('.eid-input-rapide').focus(); onEidScanned(e); }, E(71006)); await sorties.menu(); check(await question(p), q + ' : n° d\'agneau BIPPÉ, la question vient');

  // 2 bis. curseur : le champ de scan ne le reprend jamais à une case où l'éleveur écrit (redessin suivi, une image plus tard, du retour au champ de scan)
  await fermer(p); await p.evaluate(() => { resetMisebasRapideSession(); render('misebas-rapide'); });
  eq(await p.evaluate(e => new Promise(r => { const c = document.getElementById('scan-misebas'); c.value = e; c.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); document.querySelector('.eid-input-rapide').focus();
    requestAnimationFrame(() => requestAnimationFrame(() => r(document.activeElement.className || document.activeElement.id))); }), E(31001)), 'eid-input-rapide', q + ' : le curseur reste dans la case touchée');

  // 3. double appui sur « Enregistrer »
  for (const n of [31006, 31007, 31008]) {
    await rapide(n); await avorter(); await p.locator('#btn-valider-misebas').scrollIntoViewIfNeeded(); const r = await p.locator('#btn-valider-misebas').boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2;
    if (pc) await p.mouse.dblclick(x, y); else { await p.touchscreen.tap(x, y); await p.touchscreen.tap(x, y); }
    await p.waitForTimeout(80);
    eq([(await agnelage(p, n)).map(a => a.lambs.length), await p.evaluate(() => document.querySelectorAll('.sheet-overlay, .modal-overlay:not(.hidden)').length), await vue(p)], [[3], 0, 'misebas-rapide'], q + ' : double appui sur « Enregistrer » : une mise bas, rien d\'autre ne s\'ouvre');
  }

  // 5. Mort-né touché par erreur
  await rapide(31009); await p.fill('.eid-input-rapide', '71009'); await clic('.mortne-check-rapide'); await clic('.mortne-check-rapide');
  eq(await p.inputValue('.eid-input-rapide'), '71009', q + ' : « Mort-né » touché par erreur puis retiré, le n° tapé revient');
  await p.context().close();
}

// 4. clavier Ovilog ouvert : le bouton touché est le bon
for (const h of [640, 740, 844]) {
  const p = await ouvrir(false, h);
  await p.evaluate(() => { resetMisebasRapideSession(); render('misebas-rapide'); }); await p.fill('#scan-misebas', E(31010)); await p.press('#scan-misebas', 'Enter');
  await p.tap('.mb-mode-btn[data-val="avo"]'); await p.tap('.avo-traite-btn[data-val="oui"]');
  await p.tap('#avo-nb'); await p.waitForSelector('#clavier-ovilog.ouvert'); await p.waitForTimeout(600); await p.tap('#clavier-ovilog .k[data-k="2"]');
  await p.tap('#btn-valider-misebas'); await p.waitForTimeout(60);
  eq((await agnelage(p, 31010)).map(a => [a.avortement && a.lambs.length]), [[2]], 'écran de ' + h + ' : clavier ouvert, « Enregistrer » enregistre du premier coup');
  check(!(await p.$('#clavier-ovilog.ouvert')), 'écran de ' + h + ' : clavier rangé après le toucher');
  // Identifier les agneaux : n° tapé puis autre agneau touché
  await p.evaluate(() => { identEtat = null; render('identifier-agneaux'); }); await p.fill('#id-q', '31013'); await p.press('#id-q', 'Enter');
  await p.tap('.id-agneau[data-li="0"]'); await p.fill('#id-eid', '71234'); await p.tap('.id-agneau[data-li="1"]');
  eq(await p.inputValue('#id-eid'), '71234', 'Identifier : le n° tapé suit l\'agneau touché');
  await p.context().close();
}
await b.close();
console.log('test_saisie_commencee : OK (quitter, bip, double appui, clavier, mort-né ; PC et mobile)');
