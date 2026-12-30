/* BIPER SON TROUPEAU OU DES ACHATS (lot D, 30/12/2026 ; téléphone). Boutons EN HAUT des listes Brebis, Béliers, Agnelles : « Biper mon troupeau » la première campagne seulement,
   « Biper des achats » toute l'année. Chaque bip crée la fiche et l'enregistre (écriture vérifiée) ; déjà bipée, déjà dans Ovilog, au registre, agneau connu : rien n'est écrit, c'est
   dit. Appareil plein puis « Réessayer » : une seule fiche. Appli fermée en pleine série : tout est là. « Annuler le dernier » : données exactes d'avant ; fiche remplie depuis : gardée.
   300 bips avec doublons : 0 perte, 0 double. Première configuration : « Biper mes brebis », « J'ai un fichier », « Plus tard ». Jeu SYNTHÉTIQUE. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
const check = (c, m) => { if (!c) throw new Error('FAIL: ' + m); };
const eq = (a, b, m) => check(JSON.stringify(a) === JSON.stringify(b), m + ' : ' + JSON.stringify(a) + ' au lieu de ' + JSON.stringify(b));
const nav = await chromium.launch(LAUNCH), ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), err = [];
const p = await ctx.newPage(); await p.clock.setFixedTime(new Date('2026-12-30T09:00:00'));
p.on('pageerror', e => err.push(e.message)); p.on('dialog', d => { err.push('boîte : ' + d.message()); d.accept(); });
await p.goto(URL_APP, { waitUntil: 'load' }); await p.waitForTimeout(200);
const depart = premiere => p.evaluate(premiere => {
  document.querySelectorAll('.modal-overlay, .sup-snack, .sheet-overlay').forEach(x => x.remove()); localStorage.removeItem('ovilog_serie_troupeau');
  DB = migrateData({}); DB.campagneDebut = 2026; DB.campagneDateDebut = '2026-08-01'; DB.campagneDateFin = '2027-07-31'; if (!premiere) { DB.campagneInitialisee = true; DB.campagneDateDemarrage = '2026-08-01'; }
  DB.exploitation = Object.assign(DB.exploitation || {}, { nom: 'Élevage du Test', typeSuivi: 'cls', indicatifMarquage: '000456', campagneMoisDebut: 8, campagneJourDebut: 1 });
  DB.brebis = [{ id: 'b0', eid: '250000045641018', numeroCourtTravailSieol: '418', statut: 'active', createdAt: 1, dateEntree: null, echographies: [], sanitaire: [], notes: [], mouvements: [], modesRepro: [], controleLaitier: [],
    agnelages: [{ id: 'g', campagne: 2026, date: '2026-11-10', lambs: [{ id: 'l', eid: '250000045671001', sexe: 'Femelle' }] }] }];
  saveData(DB); render('list');
}, premiere);
let dernier = 0;
const clic = async s => { await p.waitForTimeout(Math.max(0, 850 - (Date.now() - dernier))); await p.click(s); dernier = Date.now(); await p.waitForTimeout(80); };
const biper = async e => { await p.evaluate(e => window.onEidScanned(e), e); await p.waitForTimeout(10); };
const vue = () => p.evaluate(() => currentView), cartes = () => p.$$eval('#ba-liste .carte-liste', l => l.map(e => e.innerText.replace(/\s+/g, ' ').trim())), compteur = () => p.textContent('#ba-compteur .n');
const base = () => p.evaluate(() => JSON.stringify([DB.brebis, DB.beliers, DB.agnelles])), stocke = () => p.evaluate(() => { const d = JSON.parse(localStorage.getItem(DB_KEY)); return [d.brebis.length, (d.beliers || []).length, (d.agnelles || []).length]; });

// ---------- 1. Boutons en haut des listes ----------
for (const [premiere, attendu] of [[true, ['Biper mon troupeau', 'Biper des achats']], [false, ['Biper des achats']]]) for (const v of ['list', 'beliers', 'agnelles-inventaire']) {
  await depart(premiere); await p.evaluate(v => render(v), v);
  eq(await p.$$eval('[data-ajout]', l => l.map(e => e.textContent)), attendu, v + ' : boutons');
  check(await p.evaluate(() => { const r = document.querySelector('[data-ajout]').getBoundingClientRect(); return r.bottom < 420 && r.height >= 44; }), v + ' : en haut, 44 px');
}

// ---------- 2. Biper mon troupeau ----------
await depart(true); await clic('[data-ajout="depart"]'); eq(await vue(), 'biper-animaux', 'écran ouvert'); const avant = await base();
await biper('250000045651056'); eq([await compteur(), await cartes(), await stocke()], ['1', ['FR 000456 51056 campagne 2025'], [2, 0, 0]], '1er bip enregistré');
await biper('250000045651056'); await biper('250000045641018'); await biper('250000045671001');
const C = await cartes(); check(/^FR 000456 71001 Déjà dans Ovilog un agneau actif/.test(C[0]) && /^FR 000456 41018 Déjà dans Ovilog une brebis active.*Rien n'est changé/.test(C[1]) && /^FR 000456 51056 Déjà bipée$/.test(C[2]), 'déjà là : dit (' + C.slice(0, 3).join(' | ') + ')');
eq([await compteur(), await stocke()], ['1', [2, 0, 0]], 'rien d\'écrit en double');
eq(await p.evaluate(() => { const b = DB.brebis[1]; return [b.dateEntree, b.mouvements.map(m => [motifEntree(m, b), m.dateInconnue])]; }), [null, [['Inventaire de départ', true]]], 'inventaire de départ');
await clic('#ba-annuler'); eq([await base(), await compteur(), (await cartes()).filter(c => /Annulé/.test(c)).length], [avant, '0', 1], 'Annuler le dernier : données exactes d\'avant');
await biper('250000045651056'); eq(await compteur(), '1', 'rebipée après annulation');
await clic('.ba-cat[data-cat="belier"]'); await biper('250000099910001'); await clic('.ba-cat[data-cat="agnelle"]'); await biper('250000045672002');
eq([await compteur(), await stocke()], ['1', [2, 1, 1]], 'béliers et agnelles à part');
await clic('.ba-cat[data-cat="brebis"]'); await biper('250000045673003'); check(/campagne 2027 Boucle de cette campagne/.test((await cartes())[0]), 'campagne 2027, jamais 2017 : ' + (await cartes())[0]); check(/sans doute une agnelle\. Continuez/.test((await cartes())[0]) && !(await p.$('#question-charte')), 'boucle de la campagne : signalée, sans arrêter la série'); await clic('#ba-annuler');
// n° tapé, incomplet
await p.fill('#scan-troupeau', '21140'); await p.press('#scan-troupeau', 'Enter'); check(/en entier : FR et 11 chiffres/.test(await p.textContent('#ba-err')), 'n° court : refusé');
await p.fill('#scan-troupeau', 'FR 000789 21140'); await p.press('#scan-troupeau', 'Enter'); await p.waitForTimeout(50); eq(await compteur(), '2', 'n° officiel tapé');
// l'appli se ferme en pleine série
await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(300); await p.evaluate(() => { render('list'); }); await clic('[data-ajout="depart"]'); eq(await compteur(), '2', 'appli fermée : la série est là');
// fiche remplie depuis le bip : jamais retirée
await p.evaluate(() => { DB.brebis[DB.brebis.length - 1].notes = [{ id: 'n1', date: '2026-12-30', texte: 'boite' }]; saveData(DB); }); await clic('#ba-annuler');
check(/Fiche déjà remplie/.test(await p.textContent('#message-charte')), 'fiche remplie : gardée'); eq((await stocke())[0], 3, 'rien retiré'); await p.evaluate(() => document.getElementById('message-charte').remove());

// ---------- 3. Appareil plein, puis Réessayer ----------
await p.evaluate(() => { window.__set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === DB_KEY) throw new DOMException('plein', 'QuotaExceededError'); return window.__set.call(this, k, v); }; });
await biper('250000045652052'); check(/NON enregistrée/.test(await p.evaluate(() => document.body.innerText)), 'appareil plein : dit');
await p.evaluate(() => { Storage.prototype.setItem = window.__set; }); await p.waitForTimeout(850); await p.evaluate(() => [...document.querySelectorAll('button')].find(b => /^Réessayer/.test(b.textContent)).click()); await p.waitForTimeout(100);
eq([await compteur(), await p.evaluate(() => DB.brebis.filter(b => /52052$/.test(b.eid)).length)], ['3', 1], 'Réessayer : une seule fiche');
// « Laisser de côté », puis le même bip : enregistré, jamais « déjà bipée »
await p.evaluate(() => { Storage.prototype.setItem = function (k, v) { if (k === DB_KEY) throw new DOMException('plein', 'QuotaExceededError'); return window.__set.call(this, k, v); }; });
await biper('250000045652060'); await p.click('#sne-laisser'); await p.evaluate(() => { Storage.prototype.setItem = window.__set; }); await biper('250000045652060'); eq([await compteur(), (await stocke())[0]], ['4', 5], 'laissé de côté puis rebipé : enregistré');
await clic('#ba-fini'); eq(await vue(), 'numeros-travail', 'J\'ai fini : les n° de travail');

// ---------- 4. 300 bips, un sur sept en double ----------
await depart(true); await clic('[data-ajout="depart"]');
await p.evaluate(() => { for (let i = 0; i < 300; i++) { window.onEidScanned('25000004565' + String(1000 + i)); if (i % 7 === 0) window.onEidScanned('25000004565' + String(1000 + i)); } });
eq([await compteur(), await stocke(), await p.evaluate(() => new Set(DB.brebis.map(b => b.eid)).size), await p.evaluate(() => new Set(DB.brebis.map(b => b.id)).size)], ['300', [301, 0, 0], 301, 301], '300 bips : 0 perte, 0 double');

// ---------- 4 bis. Boucles de la campagne bipées dans « Brebis » : une seule question, à la fin ----------
const serieJeunes = async () => { await depart(true); await clic('[data-ajout="depart"]'); for (const e of ['250000045651056', '250000045672002', '250000045662001', '250000045672003', '250000045672004']) await biper(e); eq([await compteur(), await stocke(), !!(await p.$('#question-charte'))], ['5', [6, 0, 0], false], 'série jamais arrêtée'); await p.evaluate(() => { DB.brebis.find(b => /72004$/.test(b.eid)).notes = [{ id: 'n', date: '2026-12-30', texte: 'boite' }]; saveData(DB); }); await clic('#ba-fini'); };
await serieJeunes(); check(/3 animaux rangés dans « Brebis » ont une boucle de cette campagne \(FR 000456 72002, FR 000456 72003, FR 000456 72004\)\. Ce sont des agnelles \?/.test((await p.textContent('#question-charte')).replace(/\s+/g, ' ')), 'la question'); await p.click('#qc-oui'); await p.waitForTimeout(100);
eq([await stocke(), await p.evaluate(() => DB.agnelles.map(a => [a.eid.slice(-5), motifEntree(a.mouvements[0], a)])), await p.evaluate(() => DB.brebis.map(b => b.eid.slice(-5)))], [[4, 0, 2], [['72002', 'Inventaire de départ'], ['72003', 'Inventaire de départ']], ['41018', '51056', '62001', '72004']], 'deux agnelles ; la fiche déjà remplie reste'); check(/72004 : quelque chose a été ajouté/.test(await p.textContent('#message-charte')), 'et c\'est dit'); await p.evaluate(() => document.getElementById('message-charte').remove());
await serieJeunes(); await p.click('#qc-non'); await p.waitForTimeout(100); eq(await stocke(), [6, 0, 0], '« Non, des brebis » : rien ne change');
// appareil plein pendant la réponse, puis Réessayer
await serieJeunes(); await p.evaluate(() => { Storage.prototype.setItem = function (k, v) { if (k === DB_KEY) throw new DOMException('plein', 'QuotaExceededError'); return window.__set.call(this, k, v); }; }); await p.click('#qc-oui'); await p.waitForTimeout(80); eq(await p.evaluate(() => [DB.brebis.length, DB.agnelles.length]), [6, 0], 'pas enregistré : rien ne bouge');
await p.evaluate(() => { Storage.prototype.setItem = window.__set; }); await p.waitForTimeout(850); await p.click('#sne-reessayer'); await p.waitForTimeout(100); eq(await stocke(), [4, 0, 2], 'Réessayer : une seule fois'); await p.evaluate(() => document.getElementById('message-charte').remove());

// ---------- 5. Biper des achats ----------
await depart(false); await p.evaluate(() => render('beliers')); await clic('[data-ajout="achat"]');
eq([await p.textContent('.ba-cat.active'), await p.inputValue('#ba-date')], ['Béliers', '2026-12-30'], 'ouvert sur les béliers, date du jour');
await p.fill('#ba-date', '2026-12-15'); await p.dispatchEvent('#ba-date', 'change'); await biper('250000099910001');
eq(await p.evaluate(() => { const b = DB.beliers[0]; return [b.dateEntree, motifEntree(b.mouvements[0], b)]; }), ['2026-12-15', 'Achat'], 'achat daté');
await p.fill('#ba-date', '2027-01-15'); await p.dispatchEvent('#ba-date', 'change'); eq(await p.inputValue('#ba-date'), '2026-12-15', 'date future : refusée');
await clic('#ba-fini'); eq(await vue(), 'beliers', 'J\'ai fini : la liste');

// ---------- 5 bis. Vendeur : même règle que la création à la main (demandé seulement si la notification EDE est activée), une fois pour tout l'achat, facultatif ----------
const ede = v => p.evaluate(v => { window.OvilogSync = window.OvilogSync || {}; window.OvilogSync.reglagesAdmin = () => ({ connu: true, data: { notificationEde: v, notifierAPartirDu: '2026-08-01' } }); }, v), prov = () => p.evaluate(() => DB.brebis.slice(1).map(b => b.mouvements[0].provenance || null));
await depart(false); await ede(false); await clic('[data-ajout="achat"]'); check(!(await p.$('#ba-vendeur')), 'notification désactivée : pas demandé');
await depart(false); await ede(true); await p.evaluate(() => { DB.acheteurs = ['Éleveur B']; saveData(DB); render('list'); }); await clic('[data-ajout="achat"]'); await biper('250000099951001'); await biper('250000099951002'); eq(await prov(), [null, null], 'facultatif : jamais bloqué');
await p.selectOption('#ba-vendeur', 'Éleveur B'); await p.waitForTimeout(60); eq(await prov(), ['Éleveur B', 'Éleveur B'], 'choisi après deux bips : tout l\'achat'); await biper('250000099951003'); eq([await prov(), await p.inputValue('#ba-vendeur')], [['Éleveur B', 'Éleveur B', 'Éleveur B'], 'Éleveur B'], 'les bips suivants aussi, sans le redemander');
await p.selectOption('#ba-vendeur', { label: 'Ajouter…' }); await p.fill('#liste-ajout-input', 'Éleveur C'); await p.click('#liste-ajout-ok'); await p.waitForTimeout(60); await biper('250000099951004'); eq([await prov(), await p.evaluate(() => DB.acheteurs)], [['Éleveur B', 'Éleveur B', 'Éleveur B', 'Éleveur C'], ['Éleveur B', 'Éleveur C']], 'un autre vendeur : les premiers gardent le leur');
await clic('#ba-annuler'); eq((await prov()).length, 3, 'Annuler le dernier'); await clic('#ba-fini'); await depart(false); await ede(true); await p.evaluate(() => { DB.acheteurs = ['Éleveur B']; saveData(DB); render('list'); }); await clic('[data-ajout="achat"]'); await biper('250000099951005'); await p.selectOption('#ba-vendeur', 'Éleveur B'); await clic('#ba-annuler'); eq((await stocke())[0], 1, 'vendeur choisi après le bip : « Annuler le dernier » marche encore'); await ede(false);

// ---------- 6. Première configuration ----------
const config = async src => { await p.evaluate(() => { document.querySelectorAll('.modal-overlay, .sheet-overlay').forEach(x => x.remove()); DB = migrateData({}); premconfEtat = null; render('premiere-configuration'); }); await p.fill('#f-premconf-nom', 'Élevage du Test'); await p.fill('#f-premconf-marquage', '000456'); await clic('#btn-premconf-suivant');
  eq(await p.$$eval('.assistant-option b', l => l.map(e => e.textContent)), ['Biper mes brebis', 'J\'ai un fichier', 'Restaurer une sauvegarde', 'Plus tard'], 'première configuration : choix');
  await p.click('.assistant-option[data-source="' + src + '"]'); await p.fill('#f-premconf-debut', '2026-08-01'); await p.fill('#f-premconf-fin', '2027-07-31'); await clic('#btn-premconf-suivant'); await clic('#btn-premconf-retour'); };
await config('biper'); eq([await vue(), await p.textContent('.ba-cat.active')], ['biper-animaux', 'Brebis'], 'biper mes brebis');
await config('csv'); eq(await p.textContent('#depot-animaux-titre'), 'Je démarre avec mon troupeau', 'j\'ai un fichier');
await p.setInputFiles('#da-fichier', { name: 'l.csv', mimeType: 'text/csv', buffer: Buffer.from('N° officiel\r\n00045651056\r\n00045651057\r\n') }); await p.waitForSelector('#ia-questions'); await clic('#ia-continuer'); await clic('#ia-enregistrer'); eq((await stocke())[0], 2, 'fichier au téléphone');
check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rien ne déborde');
await config('zero'); eq(await vue(), 'home', 'plus tard : l\'Accueil');
eq(err, [], 'erreurs JavaScript');
await nav.close(); console.log('test_biper_animaux : TOUT VERT');
