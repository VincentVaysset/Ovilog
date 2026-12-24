/* Lots (PC, étape 2) : groupe de colonnes « Échos » (affiché d'office pour les lots de recherche et de réforme ; Mises bas pour la reproduction) filtré par
   l'entonnoir (filtreEntonnoir) : type, campagne de l'écho en cours / à venir, date, stade, nombre d'agneaux, cas particuliers dynamiques, « ou » dans une
   colonne, « et » entre colonnes ; colonnes, ligne d'information, saisie RÉELLE au clavier (dates, n°), sélection conservée en changeant de groupes ou de
   filtres, brebis déjà dans le lot signalées, « Ajouter ces N au lot » / « Retirer ces N du lot » (bandeau Annuler), filtres rapides = filtres posés. saveData REMPLACÉ par un compteur ; jeu synthétique ; export réel en LECTURE SEULE. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP, EXPORT_ORIGINAL, exportPresent, lireExport } from './lib/config.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const browser = await chromium.launch(LAUNCH);
const page = await (await browser.newContext({ viewport: { width: 1700, height: 2000 }, locale: 'en-US' })).newPage();
await page.clock.setFixedTime(new Date('2026-10-03T09:00:00'));
await page.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test' }; });
page.on('pageerror', e => { throw new Error('PAGEERROR: ' + e.message); });
let reponse = true; const confirms = [];
page.on('dialog', d => { if (d.type() === 'confirm') { confirms.push(d.message()); reponse ? d.accept() : d.dismiss(); } else d.accept(); });
await page.goto(URL_APP, { waitUntil: 'load' });
await page.waitForTimeout(300);

const jeu = () => page.evaluate(() => {
  DB = migrateData({}); window.__saves = 0; saveData = function () { window.__saves++; };
  DB.campagneDebut = 2026; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true;
  window.E = (d, n) => '2500000121' + d + String(n).padStart(4, '0');
  const e = (date, extra) => Object.assign({ type: 'stade', date, stade: null, agneaux: null, nombreAgneaux: null, special: null, parasitisme: false, campagne: 2026 }, extra);
  const b = (d, n, echos, extra) => Object.assign({ id: 'b' + d + n, eid: E(d, n), statut: 'active', createdAt: 1, echographies: echos, agnelages: [], sanitaire: [], mouvements: [{ type: 'Entrée', date: '2024-01-01' }], controleLaitier: [], modesRepro: [], videesDefinitives: [] }, extra || {});
  DB.brebis = [
    b(8, 1, [e('2026-09-01', { type: 'constat', stade: 'Pleine' })]),                                  // 80001 gestante (constat)
    b(8, 2, [e('2026-09-01', { type: 'constat', stade: 'Vide' })]),                                    // 80002 vide (constat)
    b(8, 3, [e('2026-09-01', { stade: 'Milieu', agneaux: 'Double' })]),                                // 80003
    b(9, 4, [e('2026-09-01', { stade: 'Fin', nombreAgneaux: 3 })]),                                    // 90004 (Double)
    b(9, 5, [e('2026-09-01', { stade: 'Début', nombreAgneaux: 1 })]),                                  // 90005 (Simple)
    b(9, 6, [e('2026-08-01', { stade: 'Vide' }), e('2026-09-01', { stade: 'Milieu', agneaux: 'Simple' })], {}),   // 90006 : la dernière écho (Milieu Simple) fait foi
    b(0, 7, []),                                                                                       // 00007 sans écho
    b(0, 8, [e('2026-10-02', { stade: 'Milieu', agneaux: 'Double', campagne: 2027 })]),                // 00008 écho « à venir »
    b(0, 9, [e('2026-09-03', { special: 'Avortée', parasitisme: true })]),                             // 00009
    b(0, 10, [e('2026-09-03', { special: 'Boiterie' })]),                                              // 00010 cas ajouté par l'éleveur
    b(0, 11, [e('2026-09-04', { type: 'constat', stade: 'Pleine', agneaux: 'Double' })]),              // 00011 constat compté
    b(0, 12, [e('2026-09-05', { stade: 'IA', agneaux: 'Simple' })]),                                   // 00012
    b(0, 13, [e('2026-09-02', { stade: 'Fin', campagne: undefined })]),                                // 00013 écho sans campagne
    b(0, 14, [e('2026-09-01', { stade: 'Vide' })], { statut: 'vendue' })                               // 00014 non active : jamais proposée
  ];
  DB.casParticuliers = ['Pseudogestation', 'Avortée'];
  DB.lots = []; DB.evenementsLots = []; DB.agnelles = [];
  lotsPcEtat = null; window.__avant = JSON.stringify(DB.brebis);
  render('lots');
});
const att = ms => page.waitForTimeout(ms || 450);
const $t = sel => page.evaluate(s => document.querySelector(s) ? document.querySelector(s).textContent.replace(/\s+/g, ' ').trim() : null, sel);
const nums = () => page.evaluate(() => [...document.querySelectorAll('#lt-table tr[data-eid]')].map(r => r.children[1].textContent.trim().split(' ')[0]));
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const creer = async (type, nom) => { await page.click(`#lt-type .opt-btn[data-val="${type}"]`); await page.fill('#lt-nom', nom); await page.click('#lt-creer'); await page.waitForSelector('#lt-table'); };
const groupesOn = () => page.evaluate(() => [...document.querySelectorAll('.lt-groupe.on')].map(b => b.dataset.k));
// entonnoir d'une colonne « liste » : coche les valeurs (et décoche les autres), puis Filtrer
const filtreListe = async (cle, valeurs) => {
  await page.click(`.fe-btn[data-fe-col="${cle}"]`);
  await page.evaluate(v => document.querySelectorAll('#fe-panneau .fe-val-liste').forEach(c => { c.checked = v.includes(c.value); c.dispatchEvent(new Event('change')); }), valeurs);
  await page.click('#fe-filtrer'); await att(100);
};
const chips = () => page.evaluate(() => [...document.querySelectorAll('.fe-chip-lib')].map(c => c.textContent));
const toutEnlever = async () => { if (await page.$('.fe-tout')) { await page.click('.fe-tout'); await att(100); } };

// ================================================================ 1. groupe de colonnes par défaut selon le type de lot
await jeu();
await creer('recherche', 'Doubles à suivre');
eq(await page.evaluate(() => [...document.querySelectorAll('.lt-groupe')].map(b => b.textContent.replace('✓ ', ''))), ['Mises bas', 'Échos', 'Contrôles', 'Lactation', 'IA'], 'groupes de colonnes (les anciens onglets)');
eq(await groupesOn(), ['echos'], 'lot de recherche : Échos affiché d\'office');
check(!(await page.$('#lt-onglets')), 'plus d\'onglets de critères');
check(await page.evaluate(() => DB.lots[0].membres.length === 0 && DB.lots[0].journal === 1), 'lot de recherche créé VIDE et journalisé');
await page.click('#lt-terminer');
await creer('reforme', 'Réforme test');
eq(await groupesOn(), ['echos'], 'lot de réforme : Échos');
await page.click('#lt-terminer');
await page.click('#lt-type .opt-btn[data-val="reproduction"]'); await page.fill('#lt-nom', 'IA test'); await page.click('#lt-creer'); await page.waitForSelector('#lt-table');
eq(await groupesOn(), ['misesbas'], 'lot de reproduction : Mises bas');
await page.click('.lt-groupe[data-k="echos"]'); await att(100);
eq(await groupesOn(), ['misesbas', 'echos'], 'plusieurs groupes à la fois');
await page.click('#lt-terminer');
console.log('OK 1 groupes de colonnes : recherche et réforme → Échos, reproduction → Mises bas ; lots créés vides.');

// ================================================================ 2. colonnes, tri âge décroissant puis n°, ligne d'info
await jeu();
await creer('recherche', 'Lot A');
const th = await page.evaluate(() => [...document.querySelectorAll('#lt-table th')].map(x => x.textContent.replace(/[▲▼]/g, '').trim()).filter(Boolean));
eq(th, ['N°', 'Millésime · âge', 'Statut de reproduction', 'Dernière écho', 'Type d\'écho', 'Stade / résultat', 'Agneaux (écho)', 'Cas particuliers', 'Lots'], 'colonnes (groupe Échos)');
eq(await page.evaluate(() => [...document.querySelectorAll('#lt-table th .fe-btn')].length), 8, 'un entonnoir par colonne filtrable (pas sur le N°)');
eq(await nums(), ['80001', '80002', '80003', '90004', '90005', '90006', '00007', '00008', '00009', '00010', '00011', '00012', '00013'], 'sans filtre : les 13 brebis actives (la vendue exclue), âge décroissant puis n° croissant');
const info = await $t('#lt-echo-resume');
check(info === 'Dernière écho de la campagne 2027 : vides 1 · simples 3 · doubles 3 · gestantes sans comptage 1 · cas particuliers 2 · sans écho 3 (13 brebis actives) — dont 1 avec des échos sans campagne, non rattachées', 'ligne d\'information : ' + info);
const ligne1 = await page.evaluate(() => [...document.querySelector('#lt-table tr[data-eid="' + E(8, 3) + '"]').children].slice(1, -1).map(c => c.textContent.replace(/\s+/g, ' ').trim()).join('|'));
check(/80003\|.*\|01\/09\/2026\|Stades\|Milieu\|2\+\|—/.test(ligne1), 'ligne : date, type, stade, agneaux « 2+ », cas : ' + ligne1);
const ligne9 = await page.evaluate(() => [...document.querySelector('#lt-table tr[data-eid="' + E(0, 9) + '"]').children].slice(1, -1).map(c => c.textContent.replace(/\s+/g, ' ').trim()).join('|'));
check(/PARASIT\. Avortée/.test(ligne9), 'pastilles de cas particuliers : ' + ligne9);
console.log('OK 2 colonnes, ordre, ligne d\'information.');

// ================================================================ 3. type, stades, comptage, « ou » / « et »
await filtreListe('echoType', ['constat']);
eq(await nums(), ['80001', '80002', '00011'], 'type Constat');
eq(await chips(), ['Type d\'écho : Constat'], 'filtre dans le bandeau');
await toutEnlever();
await filtreListe('echoStade', ['Milieu', 'Fin']); await filtreListe('echoAgn', ['Double']);
eq(await nums(), ['80003', '90004'], '(Milieu ou Fin) ET Double : comptage exact 3 = Double, Milieu Simple exclu');
eq(await chips(), ['Stade / résultat : Milieu ou Fin', 'Agneaux (écho) : Double (2 et plus)'], 'bandeau : Stade, puis Agneaux');
eq(await page.evaluate(() => [...document.querySelectorAll('.fe-n')].map(n => n.textContent)), ['3', '2'], 'compte à chaque niveau de l\'entonnoir (Milieu ou Fin : 3)');
await toutEnlever();
await filtreListe('echoAgn', ['Simple']);
eq(await nums(), ['90005', '90006', '00012'], 'Simple = agneaux Simple ou nombreAgneaux 1');
await toutEnlever();
await filtreListe('echoStade', ['Gestante']); await filtreListe('echoAgn', ['Double']);
eq(await nums(), ['00011'], 'Gestante ET Double : un constat peut être compté');
await toutEnlever();
console.log('OK 3 « ou » dans une colonne, « et » entre colonnes, comptage exact, constat compté.');

// ================================================================ 4. Vide + comptage : zéro résultat, filtres gardés
await filtreListe('echoStade', ['Vide']); await filtreListe('echoAgn', ['Double']);
eq(await nums(), [], 'Vide + Double : aucun résultat');
await filtreListe('echoStade', ['Vide', 'Milieu']);
eq(await nums(), ['80003'], 'Vide ou Milieu, ET Double : seuls les non vides comptent');
eq(await chips(), ['Stade / résultat : Vide ou Milieu', 'Agneaux (écho) : Double (2 et plus)'], 'filtre modifié : garde sa place');
await toutEnlever();
console.log('OK 4 Vide avec un nombre d\'agneaux : zéro résultat, filtres gardés, filtre modifié à sa place.');

// ================================================================ 5. cas particuliers dynamiques, campagne à venir
await page.click('.fe-btn[data-fe-col="echoCas"]');
eq(await page.evaluate(() => [...document.querySelectorAll('#fe-panneau .fe-val-liste')].map(c => c.value)), ['__parasitisme', 'Pseudogestation', 'Avortée', 'Boiterie', ''], 'cas : Parasitisme fixe + liste + valeur réellement présente + Aucun');
await page.click('#fe-annuler');
await filtreListe('echoCas', ['__parasitisme', 'Boiterie']);
eq(await nums(), ['00009', '00010'], 'Parasitisme ou Boiterie');
await page.evaluate(() => { DB.casParticuliers.push('Mammite'); render('lots'); });
await page.waitForSelector('#lt-table');
await page.click('.fe-btn[data-fe-col="echoCas"]');
check(await page.evaluate(() => !!document.querySelector('#fe-panneau .fe-val-liste[value="Mammite"]')), 'une valeur ajoutée à la liste apparaît aussitôt');
await page.click('#fe-annuler');
await toutEnlever();
await page.selectOption('#lt-echo-campagne', '2027'); await att(100);
await filtreListe('echoStade', ['Milieu']);
eq(await nums(), ['00008'], 'campagne à venir (2028) : seule l\'écho taguée à venir ; l\'écho de la campagne en cours n\'y entre pas');
await toutEnlever();
await page.selectOption('#lt-echo-campagne', '2026'); await att(100);
console.log('OK 5 cas particuliers lus dynamiquement, campagne de l\'écho en cours / à venir.');

// ================================================================ 6. SAISIE RÉELLE : date de l'écho (entre) et n°, caractère par caractère, focus conservé
await page.click('.fe-btn[data-fe-col="echoDate"]');
await page.selectOption('#fe-op', 'entre'); await att(100);
await page.click('#fe-v', { position: { x: 14, y: 14 } }); await page.keyboard.type('09012026', { delay: 40 });
await page.click('#fe-v2', { position: { x: 14, y: 14 } }); await page.keyboard.type('09012026', { delay: 40 });
check(await page.evaluate(() => document.activeElement && document.activeElement.id) === 'fe-v2' && await page.evaluate(() => document.getElementById('fe-v').value + '|' + document.getElementById('fe-v2').value) === '2026-09-01|2026-09-01', 'dates tapées au clavier, focus conservé');
await page.click('#fe-filtrer'); await att(100);
eq(await nums(), ['80001', '80002', '80003', '90004', '90005', '90006'], 'écho entre le 01/09 et le 01/09 : la dernière écho de 90006 fait foi');
eq(await chips(), ['Dernière écho entre le 01/09/2026 et le 01/09/2026'], 'libellé du filtre de date');
await page.click('#lt-q'); await page.keyboard.type('9000', { delay: 60 }); await att(600);
check(await page.evaluate(() => document.activeElement.id) === 'lt-q' && await page.evaluate(() => document.getElementById('lt-q').value) === '9000', 'n° tapé caractère par caractère, focus conservé');
eq(await nums(), ['90004', '90005', '90006'], 'recherche n° « 9000 » combinée au filtre de date');
await page.keyboard.type('4', { delay: 60 }); await att(600);
eq(await nums(), ['90004'], 'n° « 90004 »');
await page.fill('#lt-q', ''); await page.dispatchEvent('#lt-q', 'input'); await att(600);
await toutEnlever();
console.log('OK 6 saisie réelle au clavier : dates dans la fenêtre du filtre, n° caractère par caractère, focus conservé.');

// ================================================================ 7. sélection, affectation, Ajouter / Retirer ces N, filtres rapides
await page.click('tr[data-eid="' + await page.evaluate(() => E(8, 3)) + '"]'); await page.click('tr[data-eid="' + await page.evaluate(() => E(9, 4)) + '"]');
check(/2 sélectionnées/.test(await $t('#lt-compte')), 'sélection : ' + await $t('#lt-compte'));
await page.click('.lt-groupe[data-k="misesbas"]'); await filtreListe('echoAgn', ['Simple']);
await page.click('tr[data-eid="' + await page.evaluate(() => E(9, 5)) + '"]');
await toutEnlever();
check(/3 sélectionnées/.test(await $t('#lt-compte')) && /Affecter 3 brebis au lot/.test(await $t('#lt-affecter')), 'sélection conservée en changeant de groupes et de filtres : ' + await $t('#lt-affecter'));
check(await page.evaluate(() => document.getElementById('lt-affecter').classList.contains('btn-secondary')), '« Affecter la sélection » en blanc (le vert est pour « Ajouter ces N au lot »)');
await page.click('#lt-affecter'); await att(100);
eq(await page.evaluate(() => DB.lots.find(l => l.nom === 'Lot A').membres.map(cleanEid).sort()), await page.evaluate(() => [E(8, 3), E(9, 4), E(9, 5)].map(cleanEid).sort()), 'affectation : 3 brebis ajoutées');
check(await page.evaluate(() => { const l = DB.lots.find(x => x.nom === 'Lot A'); return l.journal === 1 && DB.evenementsLots.filter(ev => ev.lotId === l.id).length === 1; }), 'un événement groupé au journal');
const dej = await page.evaluate(() => { const r = document.querySelector('tr[data-eid="' + E(8, 3) + '"]'); return [r.textContent.includes('dans ce lot'), r.querySelector('input').disabled]; });
check(dej[0] && dej[1], 'brebis déjà dans le lot : signalée et non cochable');
await page.click('#lt-tout'); await att(100);
check(/Affecter 10 brebis au lot/.test(await $t('#lt-affecter')), 'Tout cocher : sur le résultat filtré, sans les brebis déjà dans le lot : ' + await $t('#lt-affecter'));
await page.click('#lt-rien'); await att(100);
// Ajouter ces N au lot (résultat du filtre), puis Annuler ; Retirer ces N du lot
check(!(await page.$('#lt-ajouter-filtre')), 'sans filtre : pas de « Ajouter ces N au lot »');
await filtreListe('echoType', ['constat']);
eq(await $t('#lt-ajouter-filtre'), 'Ajouter ces 3 au lot', '« Ajouter ces N au lot » = résultat du filtre');
check(await page.evaluate(() => document.getElementById('lt-ajouter-filtre').classList.contains('btn-primary')), 'en vert');
const nConfirm = confirms.length;
await page.click('#lt-ajouter-filtre'); await att(150);
eq(confirms.length, nConfirm, 'aucune boîte native');
eq(await page.evaluate(() => DB.lots.find(l => l.nom === 'Lot A').membres.length), 6, '3 constats ajoutés');
check(/3 brebis ajoutées au lot/.test(await $t('.sup-snack') || ''), 'bandeau Annuler');
await page.click('#sup-snack-annuler'); await att(150);
eq(await page.evaluate(() => DB.lots.find(l => l.nom === 'Lot A').membres.length), 3, 'Annuler : ajout retiré');
await toutEnlever();
await filtreListe('lots', ['ce']);
eq(await $t('#lt-retirer-filtre'), 'Retirer ces 3 du lot', '« Retirer ces N du lot » = ceux du résultat qui sont dans le lot');
await page.click('#lt-retirer-filtre'); await att(150);
eq(await page.evaluate(() => DB.lots.find(l => l.nom === 'Lot A').membres.length), 0, 'retirées');
await page.click('#sup-snack-annuler'); await att(150);
eq(await page.evaluate(() => DB.lots.find(l => l.nom === 'Lot A').membres.length), 3, 'Annuler : remises dans le lot');
await toutEnlever();
await page.click('#lt-rapide-reforme'); await att(100);
check(JSON.stringify(await chips()) === JSON.stringify(['Anomalies (tous contrôles) : Au moins une']) && (await groupesOn()).includes('controles'), 'filtre rapide « Critères réforme » = filtre posé + groupe Contrôles : ' + JSON.stringify(await chips()));
await page.click('#lt-rapide-ia'); await att(100);
const ia = await chips();
check(ia.length === 2 && ia[0] === '2 échecs IA de suite : Non' && /^Dernière mise bas avant le /.test(ia[1]) && (await groupesOn()).includes('ia') && (await groupesOn()).includes('misesbas'), 'filtre rapide « Critères IA » : ' + JSON.stringify(ia));
check(await page.evaluate(() => lotsPcEtat.selection.size) === 0, 'les filtres rapides ne cochent rien');
console.log('OK 7 sélection conservée, affectation (1 événement), déjà dans le lot signalée, Tout cocher sur le filtré, Ajouter / Retirer ces N avec Annuler, filtres rapides.');

// ================================================================ 8. aucune écriture sur les brebis
check(await page.evaluate(() => JSON.stringify(DB.brebis) === window.__avant), 'les brebis ne sont jamais modifiées par le panneau');
console.log('OK 8 aucune modification des brebis.');

// ================================================================ 9. données réelles, LECTURE SEULE
if (exportPresent(EXPORT_ORIGINAL)) {
  const j = JSON.stringify(lireExport(EXPORT_ORIGINAL));
  const out = await page.evaluate((json) => {
    DB = migrateData(JSON.parse(json)); window.__saves = 0; saveData = function () { window.__saves++; }; lotsPcEtat = null;
    const avant = JSON.stringify(DB.brebis);
    DB.lots = DB.lots || [];
    DB.lots.push({ id: 'LTEST', nom: 'Test lecture', dateCreation: '2026-10-03', membres: [], journal: 1, membresEmpreinte: empreinteMembresLot([]), journalN: 0 });
    lotsPcEtat = lotsPcEtatInitial(); lotsPcEtat.lotId = 'LTEST'; lotsPcEtat.F.echo.campagne = DB.campagneDebut + 1;
    render('lots');
    const lignes = document.querySelectorAll('#lt-table tr[data-eid]').length;
    const actives = DB.brebis.filter(s => (s.statut || 'active') === 'active').length;
    etatEntonnoir('lots').filtres = [{ cle: 'echoAgn', op: 'parmi', valeurs: ['Double'] }]; render('lots');
    const doubles = document.querySelectorAll('#lt-table tr[data-eid]').length;
    const attendus = DB.brebis.filter(s => (s.statut || 'active') === 'active' && echoCorrespond(s, Object.assign(criteresEchoVides(), { campagne: DB.campagneDebut + 1, agneaux: ['Double'] }))).length;
    const resume = document.getElementById('lt-echo-resume').textContent;
    return { lignes, actives, doubles, attendus, resume, intact: JSON.stringify(DB.brebis) === avant && window.__saves === 0 };
  }, j);
  check(out.intact && out.lignes === out.actives && out.doubles === out.attendus, 'données réelles : sans écriture ; liste = brebis actives, filtre Double = fonction commune : ' + JSON.stringify(out));
  console.log('OK 9 données réelles (lecture seule) : ' + out.lignes + ' brebis actives, ' + out.doubles + ' doubles en campagne à venir ; ' + out.resume);
}
await browser.close();
console.log('\nTOUS LES TESTS DU GROUPE PC « ÉCHOS » (ENTONNOIR) SONT PASSÉS');
