/* Bip pendant une saisie (décision du propriétaire, 28/12/2026), jeu SYNTHÉTIQUE, gestes réels (doigt, souris) :
   ÉCHOS : jamais de question. Résultat complet et « Enregistrer » oublié = enregistré par le bip suivant, « n°… : Vide enregistré · Annuler » ; incomplet = rien d'inventé,
   « pas enregistré · Reprendre », rappelé à « Terminer la session » ; même brebis bipée deux fois = rien ; « Passer » n'enregistre rien ; écriture refusée = la suivante ne s'ouvre pas.
   MISES BAS : la question nomme les deux brebis ; « Rester » dit la brebis pas prise. PARTOUT : n° inconnu sans question ni perte, choix remis comme avant pas compté,
   n° d'agneau jamais effacé par un bip. La grande série de 400 échos est dans test_bip_serie_echos. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const E = n => '2500000456' + n;
const b = await chromium.launch(LAUNCH);
async function ouvrir(pc) {
  const p = await (await b.newContext(pc ? { viewport: { width: 1500, height: 1000 } } : { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage();
  if (pc) await p.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test' }; });
  await p.clock.setFixedTime(new Date('2026-12-10T09:00:00'));
  p.on('pageerror', e => { throw new Error('PAGEERROR: ' + e.message); });
  await p.goto(URL_APP, { waitUntil: 'load' }); await p.waitForTimeout(300);
  return p;
}
const jeu = p => p.evaluate(() => {
  document.querySelectorAll('.sheet-overlay, .modal-overlay').forEach(x => x.remove()); champsSaisieTouches.clear();
  DB = migrateData({}); DB.campagneDebut = 2027; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true;
  DB.exploitation = Object.assign(DB.exploitation || {}, { nom: 'Élevage fictif', indicatifMarquage: '000456' });
  DB.brebis = Array.from({ length: 12 }, (_, i) => ({ id: 'b' + (30001 + i), eid: '2500000456' + (30001 + i), statut: 'active', createdAt: 1, dateEntree: null, echographies: [], agnelages: [], sanitaire: [], notes: [], controleLaitier: [], mouvements: [] }));
  DB.beliers = []; DB.agnelles = []; DB.lots = []; saveData(DB);
});
const biper = (p, n) => p.evaluate(e => onEidScanned(e), String(n).length === 5 ? E(n) : n);
const texte = (p, s) => p.evaluate(x => { const e = document.querySelector(x); return e ? e.innerText.replace(/\s+/g, ' ').trim() : null; }, s);
const question = p => p.evaluate(() => !!document.querySelector('#quitter-saisie, #question-charte'));
const echos = (p, n) => p.evaluate(id => JSON.parse(localStorage.getItem(DB_KEY)).brebis.find(x => x.id === id).echographies.map(e => [e.stade || e.special, e.agneaux || null]), 'b' + n);
const carte = p => p.evaluate(() => { const e = document.querySelector('#carte-echo-brebis, [data-brebis-trouvee]'); return e ? (e.innerText.match(/3\d{4}/) || [''])[0] : ''; });
const compteurs = p => p.evaluate(() => [document.getElementById('echo-n-pleines').textContent, document.getElementById('echo-n-vides').textContent].map(Number));

// ---- ÉCHOS (mobile) ----
{
  const p = await ouvrir(false), choisir = s => p.tap('.stade-opt[data-val="' + s + '"]'), nombre = () => p.tap('#agneaux-block .tab-btn');
  const session = async (derniere) => {
    await jeu(p); await p.evaluate(() => { resetEchoRapideSession(); render('echo-rapide'); });
    await p.evaluate(() => document.querySelector('#echo-type .tab-btn[data-val="constat"]').click()); await p.evaluate(() => document.querySelector('#echo-comptage [data-val="simple_double"]').click());
    await p.tap('#btn-start-echo-session'); if (derniere) await p.evaluate(() => { echoRapideSession.dernierEcho = true; });
  };
  await session();
  await biper(p, 30001); await choisir('Vide'); await biper(p, 30002);
  eq([await question(p), await carte(p), await echos(p, 30001), await compteurs(p)], [false, '30002', [['Vide', null]], [0, 1]], 'écho complète et « Enregistrer » oublié : enregistrée par le bip suivant');
  eq(await texte(p, '#echo-auto'), 'n°30001 : Vide enregistré Annuler', 'ce qui vient d\'être enregistré est dit');
  await p.tap('#echo-auto-annuler');
  eq([await carte(p), await echos(p, 30001), await compteurs(p), await texte(p, '#echo-incompletes')], ['30002', [], [0, 0], 'n°30001 : « Vide » pas enregistré Reprendre'], '« Annuler » : écho retirée, brebis à reprendre');
  await p.tap('[data-reprendre]');
  eq([await carte(p), await p.evaluate(() => (document.querySelector('.stade-opt.active') || {}).dataset?.val), await texte(p, '#echo-incompletes')], ['30001', 'Vide', null], '« Reprendre » : brebis et résultat reviennent');
  await biper(p, 30001); await biper(p, E(30001));
  eq([await echos(p, 30001), await carte(p), await p.evaluate(() => !!document.querySelector('.stade-opt.active'))], [[], '30001', true], 'même brebis bipée deux fois : ni enregistrement ni passage');
  await choisir('Pleine'); await biper(p, 30002);   // nombre manquant
  eq([await question(p), await carte(p), await echos(p, 30001), await texte(p, '#echo-incompletes')], [false, '30002', [], 'n°30001 : « Pleine » pas enregistré (nombre manquant) Reprendre'], 'résultat incomplet : rien d\'inventé, la série continue');
  await choisir('Pleine'); await biper(p, 30003); await choisir('Pleine'); await biper(p, 30004); await choisir('Pleine'); await biper(p, 30005); await choisir('Pleine');
  check(/et 1 autre, rappelée à « Terminer la session »/.test(await texte(p, '#echo-incompletes')), 'plusieurs incomplètes : les plus anciennes comptées');
  // n° inconnu pendant une saisie
  await biper(p, E(99999)); await biper(p, E(99998));
  eq([await question(p), await carte(p), await p.evaluate(() => !!document.querySelector('.stade-opt.active')), await texte(p, '#echo-inconnu')], [false, '30005', true, 'n°99999, n°99998 : pas une brebis du troupeau. Votre saisie n\'a pas changé.'], 'n° inconnu : dit, sans question, la saisie reste');
  await p.tap('#btn-fin-session-echo'); await p.waitForSelector('#fse-incompletes');
  const rappel = await texte(p, '#fse-incompletes'); check([30001, 30002, 30003, 30004, 30005].every(n => rappel.split('n°' + n).length === 2), '« Terminer la session » rappelle chaque incomplète une fois, celle à l\'écran comprise : ' + rappel);
  await p.tap('#fse-reprendre'); eq(await carte(p), '30005', '« Reprendre » depuis la fin de séance : celle à l\'écran d\'abord'); await nombre();
  await biper(p, 30001); check(await p.evaluate(() => !!document.querySelector('.stade-opt.active')), 're-bip d\'une incomplète : son résultat revient'); await nombre();
  for (const n of [30002, 30003, 30004]) { await biper(p, n); await nombre(); }
  // « Passer »
  await biper(p, 30006); await choisir('Vide'); await p.tap('#btn-passer-echo'); eq([await echos(p, 30006), await texte(p, '#echo-incompletes')], [[], null], '« Passer » n\'enregistre rien');
  eq(await compteurs(p), [5, 0], 'compteurs exacts'); for (const n of [30001, 30002, 30003, 30004, 30005]) check((await echos(p, n)).length === 1, n + ' : une seule écho');
  // choix annulé = rien
  const parasitisme = async () => { const c = p.locator('#chip-parasit'); await c.scrollIntoViewIfNeeded(); await c.tap(); };
  await biper(p, 30007); await parasitisme(); await parasitisme(); await biper(p, 30008); eq([await echos(p, 30007), await texte(p, '#echo-incompletes'), await question(p)], [[], null, false], 'choix touché puis retiré : pas compté comme rempli');
  await parasitisme(); await biper(p, 30009); check(/résultat manquant/.test(await texte(p, '#echo-incompletes')), 'parasitisme seul : dit incomplet ' + await texte(p, '#echo-incompletes')); await biper(p, 30008); await p.tap('#btn-passer-echo');
  // « Modifier » : inchangé = rien ; changé = corrigé ; Annuler = contenu d'avant
  await biper(p, 30001); await p.tap('#btn-modifier-echo'); await biper(p, 30009); eq([await echos(p, 30001), await texte(p, '#echo-auto')], [[['Pleine', (await echos(p, 30001))[0][1]]], null], '« Modifier » sans rien changer : rien');
  await biper(p, 30001); await p.tap('#btn-modifier-echo'); await choisir('Vide'); await biper(p, 30009);
  eq([await echos(p, 30001), await texte(p, '#echo-auto'), await compteurs(p)], [[['Vide', null]], 'n°30001 : Vide (corrigé) enregistré Annuler', [4, 1]], '« Modifier » changé : corrigé par le bip suivant');
  await p.tap('#echo-auto-annuler'); check((await echos(p, 30001))[0][0] === 'Pleine' && (await echos(p, 30001)).length === 1, 'Annuler une correction : l\'écho d\'avant revient'); eq(await compteurs(p), [5, 0], 'compteurs après Annuler');
  // écriture refusée : la suivante ne s'ouvre pas ; Réessayer l'ouvre
  await biper(p, 30010); await choisir('Vide');
  await p.evaluate(() => { const vrai = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === DB_KEY) throw new Error('QuotaExceededError'); return vrai.call(this, k, v); }; window.__lever = () => { Storage.prototype.setItem = vrai; }; });
  await biper(p, 30011); check(await p.$('#saisie-non-enregistree') && (await carte(p)) === '30010', 'refus : message, on reste sur la brebis'); await biper(p, 30012);
  await p.evaluate(() => window.__lever()); eq(await echos(p, 30010), [], 'refus : rien d\'enregistré'); await p.tap('#sne-reessayer');
  eq([await echos(p, 30010), await carte(p)], [[['Vide', null]], '30011'], '« Réessayer » : une seule écho, puis la suivante s\'ouvre'); check(/n°30012 n'a pas été prise/.test(await texte(p, '#echo-non-prise')), 'brebis bipée pendant le message : dite « pas prise »');
  // dernière écho de la campagne : la vide définitive suit et s'annule
  await session(true); await biper(p, 30001); await choisir('Vide'); await biper(p, 30002);
  const vd = () => p.evaluate(() => estVideDefinitiveCampagneN(DB.brebis[0], echoRapideSession.campagne)); check(await vd(), 'dernière écho : vide définitive posée');
  await p.tap('#echo-auto-annuler'); eq([await vd(), await echos(p, 30001)], [false, []], 'Annuler : vide définitive retirée aussi');
  // écho reçue d'un autre appareil pendant la saisie : jamais écrasée
  await session(); await biper(p, 30001); await choisir('Vide');
  await p.evaluate(() => { DB.brebis[0].echographies = [{ id: 'autre', type: 'constat', date: jourAujourdhuiISO(), stade: 'Pleine', agneaux: 'Double', nombreAgneaux: null, special: null, parasitisme: false, campagne: echoRapideSession.campagne }]; saveData(DB); });
  await biper(p, 30002); eq([await echos(p, 30001), await texte(p, '#echo-incompletes')], [[['Pleine', 'Double']], 'n°30001 : « Vide » pas enregistré (autre résultat déjà enregistré) Reprendre'], 'écho arrivée entre-temps : gardée, l\'éleveur choisit');
  await p.context().close();
}

// ---- MISES BAS (mobile et PC) ----
for (const pc of [false, true]) {
  const q = pc ? 'PC' : 'mobile', p = await ouvrir(pc), clic = s => pc ? p.click(s) : p.tap(s), n1 = () => p.inputValue('.eid-input-rapide');
  const rapide = async () => { await jeu(p); await p.evaluate(() => { resetMisebasRapideSession(); render('misebas-rapide'); }); await biper(p, 30001); await p.waitForSelector('#f-date-rapide'); };
  const sexe = v => clic('.sexe-opt-rapide[data-id="0"][data-val="' + v + '"]');
  await rapide(); await biper(p, 30002); check(!(await question(p)) && /30002/.test(await texte(p, '#mb-formulaire, #app')), q + ' : rien saisi, le bip suivant ouvre l\'autre brebis');
  await rapide(); await sexe('Femelle'); await p.fill('.eid-input-rapide', '71001'); await p.evaluate(() => document.activeElement.blur()); await biper(p, 30002);
  eq([await texte(p, '#quitter-saisie .sheet-title, #quitter-saisie div div'), await texte(p, '#qs-continuer'), await texte(p, '#qs-quitter')].slice(1), ['Rester sur n°30001', 'Passer à n°30002'], q + ' : les deux n° sur les boutons');
  check((await texte(p, '#quitter-saisie')).includes('Vous avez ' + (pc ? 'saisi' : 'bipé') + ' n°30002. La saisie de n°30001 n\'est pas enregistrée.'), q + ' : la question dit laquelle attend');
  await biper(p, 30003); await clic('#qs-continuer');
  eq([await n1(), await texte(p, '#mb-non-prise')], ['71001', 'n°30003, n°30002 n\'ont pas été prises. ' + (pc ? 'Saisissez-les' : 'Bipez-les') + ' après cette saisie.'], q + ' : « Rester » garde la saisie et dit les brebis pas prises');
  await biper(p, E(99999)); eq([await question(p), await n1(), await texte(p, '#mb-inconnu-saisie')], [false, '71001', 'n°99999 : pas une brebis du troupeau. Votre saisie n\'a pas changé.'], q + ' : n° inconnu, aucune question, rien de perdu');
  if (!pc) { await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await biper(p, E(99998)); check(/n°99998/.test(await texte(p, '#app-toast.show') || ''), 'n° inconnu, écran défilé jusqu\'aux agneaux : dit en bas aussi'); }
  await biper(p, 30001); eq([await question(p), await n1()], [false, '71001'], q + ' : même brebis, sa saisie reste');
  await clic('#btn-valider-misebas'); check(await p.evaluate(() => DB.brebis[0].agnelages.length === 1), q + ' : mise bas enregistrée'); check(/n°30003, n°30002/.test(await texte(p, '#mb-non-prise') || ''), q + ' : le rappel reste après l\'enregistrement');
  await biper(p, 30002); check(/n°30003 n'a pas été prise/.test(await texte(p, '#mb-non-prise')), q + ' : ouverte, elle sort du rappel');
  await clic('#btn-fin-session-mb'); check(/30003/.test(await texte(p, '#fin-seance-echo') || ''), q + ' : « Terminer la session » rappelle la brebis pas prise');
  // case du n° d'un agneau : jamais effacée
  const dansCase = e => p.evaluate(x => { document.querySelector('.eid-input-rapide').focus(); onEidScanned(x); }, e);
  await rapide(); await p.fill('.eid-input-rapide', '71001'); await dansCase(E(71002)); check((await n1()) === '71001' && /Videz-la pour le changer/.test(await texte(p, '#app-toast')), q + ' : n° d\'agneau tapé, jamais effacé par un bip');
  await dansCase(E(30002)); check((await n1()) === '71001' && await p.$('#quitter-saisie'), q + ' : brebis bipée, curseur dans la case de l\'agneau : la question, le n° reste'); await clic('#qs-continuer');
  await rapide(); await dansCase(E(71003)); check((await n1()).includes('71003'), q + ' : case vide, le bip la remplit'); await dansCase(E(71004)); check((await n1()).includes('71003'), q + ' : n° bipé, jamais remplacé par un autre bip');
  await p.evaluate(() => { DB.brebis[4].agnelages = [{ campagne: 2027, date: '2026-12-01', codeRepro: 'MN', lambs: [{ sexe: 'Mâle', eid: '250000045671010' }] }]; saveData(DB); render('home'); render('misebas-rapide'); }); await biper(p, 30006);
  check((await n1()).includes('71011'), q + ' : n° suivant proposé'); await dansCase(E(71020)); check((await n1()).includes('71020'), q + ' : un bip remplace la proposition');
  // fiche brebis (« Ajouter un agnelage ») et Identifier les agneaux (mobile) : même protection
  await p.evaluate(() => { champsSaisieTouches.clear(); editContext = null; currentSheepId = 'b30007'; render('add-agnelage', 'b30007'); }); await p.fill('input.eid-input', '71031');
  const caseFiche = e => p.evaluate(x => { document.querySelector('input.eid-input').focus(); onEidScanned(x); return document.querySelector('input.eid-input').value; }, e);
  eq([await caseFiche(E(71032)), await caseFiche(E(30008))], ['71031', '71031'], q + ', fiche brebis : n° d\'agneau jamais effacé par un bip');
  if (!pc) {
    await jeu(p); await p.evaluate(() => { DB.brebis[4].agnelages = [{ campagne: 2027, date: '2026-12-01', codeRepro: 'MN', lambs: [{ sexe: 'Mâle', eid: '' }] }]; saveData(DB); identEtat = null; render('identifier-agneaux'); });
    await p.fill('#id-q', '30005'); await p.press('#id-q', 'Enter'); await p.fill('#id-eid', '71041'); await p.evaluate(() => document.activeElement.blur());
    await biper(p, 71042); eq(await p.inputValue('#id-eid'), '71041', 'Identifier : n° tapé jamais effacé, curseur ailleurs compris'); await biper(p, 30006); eq(await p.inputValue('#id-eid'), '71041', 'Identifier : une brebis bipée ne remplit pas la case');
    await p.fill('#id-eid', ''); await biper(p, 71042); check((await p.inputValue('#id-eid')).includes('71042'), 'Identifier : case vide, le bip la remplit');
  }
  // choix touché puis retiré
  await rapide(); await clic('.mb-mode-btn[data-val="avo"]'); await clic('.mb-mode-btn[data-val="mb"], .mb-mode-btn:not([data-val="avo"])'); await biper(p, 30002); check(!(await question(p)), q + ' : choix touché puis retiré, aucune question');
  await p.context().close();
}
await b.close();
console.log('test_bip_pendant_saisie : OK');
