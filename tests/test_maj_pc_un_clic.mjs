/* Mise à jour en UN CLIC sur PC (Electron), comme sur Android : rien ne se télécharge sans « Télécharger », rien ne s'installe sans
   « Redémarrer et installer » (pas même à la fermeture). Page : fenêtre « Nouvelle version disponible » (Plus tard | Télécharger), « Plus tard »
   retenu pour CETTE version (une plus récente réapparaît), avancement, « Redémarrer et installer » ; Paramètres › Synchro et sauvegarde :
   « Télécharger » dans le bandeau. Programme du PC (electron/main.js) : autoDownload et autoInstallOnAppQuit à faux, vérification seule au
   démarrage (jamais checkForUpdatesAndNotify), commande « Télécharger » exposée par preload.js. Fausse interface du PC, aucune donnée réelle. */
import { chromium } from 'playwright';
import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { LAUNCH, URL_APP } from './lib/config.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const ici = path.dirname(fileURLToPath(import.meta.url));

// ---------- 1. Programme du PC : réglages qui empêchent tout téléchargement ou installation sans clic
const sansCommentaires = s => s.split('\n').map(l => l.replace(/\/\/.*$/, '')).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
const main = sansCommentaires(readFileSync(path.join(ici, '..', 'electron', 'main.js'), 'utf8'));
const preload = sansCommentaires(readFileSync(path.join(ici, '..', 'electron', 'preload.js'), 'utf8'));
check(/autoUpdater\.autoDownload\s*=\s*false\s*;/.test(main), 'main.js : autoUpdater.autoDownload = false');
check(/autoUpdater\.autoInstallOnAppQuit\s*=\s*false\s*;/.test(main), 'main.js : autoUpdater.autoInstallOnAppQuit = false');
check(!/autoDownload\s*=\s*true|autoInstallOnAppQuit\s*=\s*true/.test(main), 'main.js : jamais repassés à vrai');
check(!/checkForUpdatesAndNotify\s*\(/.test(main), 'main.js : plus de checkForUpdatesAndNotify (téléchargement et notification d\'office)');
check(/ipcMain\.handle\(\s*'ovilog-download-update'[\s\S]{0,300}downloadUpdate\(\)/.test(main), 'main.js : téléchargement seulement par la commande « Télécharger »');
check(/downloadUpdate\s*:\s*\(\)\s*=>\s*ipcRenderer\.invoke\(\s*'ovilog-download-update'\s*\)/.test(preload), 'preload.js : downloadUpdate exposé à la page');
console.log('OK 1 programme du PC : ni téléchargement ni installation d\'office');

// ---------- 2. Page : fenêtre, Plus tard, Télécharger, Redémarrer et installer
const browser = await chromium.launch(LAUNCH);
const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
await ctx.addInitScript(() => {
  window.__maj = { dl: 0, inst: 0, cb: null, initial: (() => { try { return JSON.parse(sessionStorage.getItem('__majInitial') || 'null'); } catch (e) { return null; } })() };
  window.electronAPI = {
    isDesktop: true, platform: 'win32', version: '1.0.1', refocus: () => {},
    checkForUpdates: async () => window.__maj.initial,
    getUpdateStatus: async () => window.__maj.initial,
    onUpdateStatus: cb => { window.__maj.cb = cb; },
    downloadUpdate: async () => { window.__maj.dl++; return { status: 'downloading' }; },
    installUpdateNow: async () => { window.__maj.inst++; }
  };
});
const p = await ctx.newPage();
p.on('pageerror', e => { throw new Error('PAGEERROR: ' + e.message); });
const ouvrir = async initial => { await p.evaluate(i => sessionStorage.setItem('__majInitial', JSON.stringify(i)), initial).catch(() => {}); await p.goto(URL_APP, { waitUntil: 'load' }); await p.waitForTimeout(500); };
const envoyer = s => p.evaluate(s => window.__maj.cb(s), s);
const compte = () => p.evaluate(() => ({ dl: window.__maj.dl, inst: window.__maj.inst }));
const fenetre = () => p.evaluate(() => { const o = document.getElementById('update-popup-overlay'); return o ? { titre: o.querySelector('#update-popup-titre').textContent, bouton: o.querySelector('#update-popup-install').textContent, statut: o.querySelector('#update-popup-status').textContent, pc: o.dataset.pc } : null; });

await p.goto(URL_APP, { waitUntil: 'load' }); await ouvrir(null);
check(await p.evaluate(() => isDesktopMode() && typeof window.__maj.cb === 'function'), 'PC : la page écoute les étapes de la mise à jour dès le démarrage');
check(!(await fenetre()), 'aucune version trouvée : pas de fenêtre');
await envoyer({ status: 'available', version: '1.0.600' }); await p.waitForTimeout(200);
let f = await fenetre();
check(f && f.pc === '1' && f.titre === 'Nouvelle version disponible' && f.bouton === 'Télécharger', 'version trouvée : fenêtre « Nouvelle version disponible » avec « Télécharger » : ' + JSON.stringify(f));
await p.waitForTimeout(1500);
check(JSON.stringify(await compte()) === '{"dl":0,"inst":0}', 'rien téléchargé ni installé sans clic');
await p.click('#update-popup-later');
check(!(await fenetre()) && await p.evaluate(() => localStorage.getItem('ovilog_update_dismissed_pc')) === '1.0.600', '« Plus tard » : fenêtre fermée, version retenue');
// même version au démarrage suivant (statut déjà connu) ou renvoyée : pas de fenêtre ; une plus récente : fenêtre
await ouvrir({ status: 'available', version: '1.0.600' });
check(!(await fenetre()), '« Plus tard » retenu au démarrage suivant');
await envoyer({ status: 'available', version: '1.0.600' }); await p.waitForTimeout(200);
check(!(await fenetre()), '« Plus tard » retenu : même version renvoyée, pas de fenêtre');
await envoyer({ status: 'available', version: '1.0.601' }); await p.waitForTimeout(200);
check(!!(await fenetre()), 'version plus récente : la fenêtre réapparaît');
// Télécharger : un téléchargement demandé, avancement, puis « Redémarrer et installer » sans installation d'office
await p.click('#update-popup-install');
check((await compte()).dl === 1 && /Téléchargement en cours/.test((await fenetre()).statut), '« Télécharger » : un téléchargement demandé, avancement affiché');
await envoyer({ status: 'downloading', version: '1.0.601', percent: 42 }); await p.waitForTimeout(100);
check(/42 %/.test((await fenetre()).statut), 'avancement en %');
await envoyer({ status: 'downloaded', version: '1.0.601' }); await p.waitForTimeout(100);
f = await fenetre();
check(f.titre === 'Version 1.0.601 prête à installer' && f.bouton === 'Redémarrer et installer', 'téléchargée : « Redémarrer et installer » : ' + JSON.stringify(f));
await p.waitForTimeout(1500);
check((await compte()).inst === 0, 'téléchargée : rien d\'installé sans le second clic');
await p.click('#update-popup-later');
check((await compte()).inst === 0 && !(await fenetre()), 'fenêtre fermée par « Plus tard » : toujours rien d\'installé');
console.log('OK 2 fenêtre : Plus tard retenu, Télécharger puis Redémarrer et installer, rien sans clic');

// ---------- 3. Paramètres › Synchro et sauvegarde (PC) : « Télécharger » puis « Redémarrer et installer »
await ouvrir(null);
await p.evaluate(() => { parametresTab = 'sauvegarde'; parametresRubrique = 'sauvegarde'; render('parametres'); });
await p.waitForSelector('#update-pret', { state: 'attached' }); await p.waitForTimeout(300);
await envoyer({ status: 'available', version: '1.0.700' }); await p.waitForTimeout(200);
await p.click('#update-popup-later');   // la fenêtre est apparue aussi ; « Plus tard » ne cache pas le bandeau de Paramètres
const bandeau = () => p.evaluate(() => { const b = document.getElementById('update-pret'); return b && !b.classList.contains('hidden') ? { texte: document.getElementById('update-pret-texte').textContent, bouton: document.getElementById('btn-update-pret').textContent } : null; });
let b = await bandeau();
check(b && b.texte === 'Version 1.0.700 disponible' && b.bouton === 'Télécharger', 'Paramètres : bandeau « Télécharger » : ' + JSON.stringify(b));
check(!/arrière-plan/.test(await p.evaluate(() => document.getElementById('app').innerText)), 'Paramètres : plus de « téléchargement en arrière-plan »');
const dlAvant = (await compte()).dl;
await p.click('#btn-update-pret');
check((await compte()).dl === dlAvant + 1, 'Paramètres : « Télécharger » demande le téléchargement');
await envoyer({ status: 'downloaded', version: '1.0.700' }); await p.waitForTimeout(200);
b = await bandeau();
check(b && b.bouton === 'Redémarrer et installer' && (await compte()).inst === 0, 'Paramètres : téléchargée, « Redémarrer et installer », rien d\'installé');
await p.click('#btn-update-pret');
check((await compte()).inst === 1, 'Paramètres : « Redémarrer et installer » installe');
console.log('OK 3 Paramètres : Télécharger puis Redémarrer et installer');
await browser.close();
console.log('test_maj_pc_un_clic : OK');
