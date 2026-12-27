/* Écritures du chantier « Sevrage et traite » (20/12), sur mobile ET PC, depuis CHAQUE écran où le bouton existe : Mise à la traite, Pas traite et son
   motif, Retirer la marque, Mettre à la traite toutes, Garder, Écarter, Reconsidérer (écartée et gardée), Changer d'avis, bip de sevrage (les quatre cas
   qui écrivent), Toutes sevrées, bip en salle de traite et « Mettre à la traite quand même ».
   A. Le geste puis « Annuler » (bandeau, « Annuler » de la fiche, « Annuler le dernier ») : base ET stockage relu EXACTEMENT comme avant le geste
      (seule équivalence admise : une liste de marques de traite vide = absente, aucune marque), aucune erreur.
   B. Le geste avec l'enregistrement refusé par l'appareil, puis « Réessayer » : écran, base et stockage identiques au même geste réussi du premier
      coup (écrit une seule fois, écran à jour), message fermé, aucune erreur. Jeu synthétique, aucune donnée réelle. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { jouerBloque } from './lib/appareil_bloque.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const browser = await chromium.launch(LAUNCH);
const erreurs = [];
const ouvrir = async pc => {
  const ctx = await browser.newContext({ viewport: pc ? { width: 1500, height: 1000 } : { width: 390, height: 844 } });
  if (pc) await ctx.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
  const p = await ctx.newPage();
  await p.clock.setFixedTime(new Date('2027-03-20T09:00:00'));
  p.on('pageerror', e => erreurs.push((pc ? 'PC : ' : 'mobile : ') + e.message));
  p.on('dialog', d => d.accept());
  await p.goto(URL_APP, { waitUntil: 'load' }); await p.waitForTimeout(300);
  await p.evaluate(() => {
    window.__jeu = () => {
      try { localStorage.clear(); } catch (e) { /* ignoré */ }
      DB = migrateData({}); DB.campagneDebut = 2026; DB.campagneInitialisee = true; DB.campagneDateDemarrage = '2026-10-01';
      DB.exploitation = Object.assign(DB.exploitation || {}, { indicatifMarquage: '000456', typeSuivi: 'cls' });
      DB.motifsNonTraite = ['Mammite', 'Avortement'];
      const fiche = (i, lambs, x) => Object.assign({ id: 'm' + i, eid: '25000001299' + String(1000 + i), statut: 'active', createdAt: 1, mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2024-01-01' }], sanitaire: [], notes: [], echographies: [], controleLaitier: [], modesRepro: [],
        agnelages: lambs ? [{ id: 'a' + i, date: '2026-11-1' + i, campagne: 2026, codeRepro: 'MN', lambs }] : [] }, x || {});
      const f = (i, x) => Object.assign({ id: 'l' + i, eid: '2500000456' + String(60000 + i), sexe: 'Femelle', adopte: false, sanitaire: [], mouvements: [] }, x || {});
      DB.brebis = [
        fiche(0, [f(0)]),                                                                  // agnelle à trier (pré-tri : à garder)
        fiche(1, [f(1)]),                                                                  // agnelle à trier (pré-tri : à écarter)
        fiche(2, [f(2, { triStatut: 'écartée' })]),                                        // écartée
        fiche(3, [f(3)]),                                                                  // sera gardée (gardée pas sevrée)
        fiche(4, [{ sexe: 'Mort-né', adopte: false }]),                                    // attendue à la traite
        fiche(5, [{ sexe: 'Mâle', adopte: false, statutFinal: 'vendu', mouvements: [{ type: 'Vente', date: '2027-01-10' }] }]),   // attendue
        fiche(6, [{ sexe: 'Mâle', adopte: false }]),                                       // allaitante
        fiche(7, [{ sexe: 'Mort-né', adopte: false }], { nonTraite: [{ campagne: 2026, date: '2027-01-05', motif: 'Mammite' }], controleLaitier: [{ controle: 1, quantite: 1.2, campagne: 2026 }] })   // marquée pas traite mais contrôlée
      ];
      DB.agnelles = []; DB.beliers = []; DB.lots = []; DB.registre = { brebis: {}, beliers: {}, agnelles: {} };
      DB.preTriAgnelles = { campagne: 2026, garder: [DB.brebis[0].agnelages[0].lambs[0].eid], ecarter: [DB.brebis[1].agnelages[0].lambs[0].eid] };
      saveData(DB);
      garderAgnelleTri(getCandidatesATrier().find(c => c.lamb.id === 'l3'));             // gardée au tri, pas sevrée
      const anc = garderAgnelleTri(getCandidatesATrier().find(c => c.lamb.id === 'l1')); delete anc.aSevrer;   // ancienne gardée (d'avant le chantier)
      saveData(DB);
      ficheBrebisTab = 'ctrl'; ficheBrebisTabSheepId = null;
      triMobileOnglet = 'aTrier'; triMobileScan = null; triMobileToast = null; triPcEtat = null;
      try { localStorage.removeItem('ovilog_serie_sevrage'); localStorage.removeItem('ovilog_serie_traite'); } catch (e) { /* ignoré */ }
    };
    window.__refuser = () => { const vrai = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === DB_KEY) throw new Error('QuotaExceededError'); return vrai.call(this, k, v); }; return () => { Storage.prototype.setItem = vrai; }; };
    const neutre = t => String(t).replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/g, 'ID').replace(/\b\d{13}[a-z0-9]{4,}(-\d+)?\b/g, 'ID').replace(/\be(?=[0-9a-z]*\d)[0-9a-z]{6,}\b/g, 'ID').replace(/data-info-id="ib\d+"/g, '');
    // données comparées : brebis et agnelles ; une liste de marques de traite vide = absente (aucune marque)
    const donnees = b => JSON.stringify({ brebis: (b.brebis || []).map(x => { const c = Object.assign({}, x); ['miseTraite', 'nonTraite'].forEach(k => { if (Array.isArray(c[k]) && !c[k].length) delete c[k]; }); return c; }), agnelles: b.agnelles || [], registre: b.registre || {} });
    window.__donnees = () => ({ base: neutre(donnees(DB)), stockage: neutre(donnees(JSON.parse(localStorage.getItem(DB_KEY) || '{}'))) });
    window.__photo = () => Object.assign({ vue: currentView, ecran: neutre(app.innerHTML.replace(/<div[^>]*class="[^"]*(tri-snack|pt-snack)[^"]*"[\s\S]*?<\/div>/g, '')), message: !!document.getElementById('saisie-non-enregistree') }, window.__donnees());
    window.__clic = sel => { const b = document.querySelector(sel); if (!b) throw new Error('bouton absent : ' + sel); b.click(); };
    window.__choisir = (sel, v) => { const s = document.querySelector(sel); if (!s) throw new Error('liste absente : ' + sel); s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); };
    window.__bip = (sel, v) => { const c = document.querySelector(sel); c.value = v; c.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); };
  });
  return p;
};
const mobile = await ouvrir(false), pc = await ouvrir(true);
const EID = i => '25000001299' + String(1000 + i), AG = i => '2500000456' + String(60000 + i);
const ficheCorps = (id, tab) => `ficheBrebisTab = '${tab || 'ctrl'}'; ficheBrebisTabSheepId = '${id}'; currentSheepId = '${id}'; render('detail', '${id}');`;
const fiche = (id, tab) => `() => { ${ficheCorps(id, tab)} }`;
const regulariser = `() => { bilanCampagneTab = 'incoherences'; render('bilan-campagne'); }`;
const attendues = `() => render('attendues-traite')`;
const sevrage = `() => render('sevrage-agnelles')`;
const triMob = o => `() => { triMobileOnglet = '${o}'; triMobileScan = null; triMobileToast = null; render('agnelles'); }`;
const triPc = o => `() => { triPcEtat = null; render('agnelles'); if ('${o}' !== 'aTrier') [...document.querySelectorAll('.tri-onglet')].find(x => x.dataset.onglet === '${o}').click(); }`;
const preTriCorps = eid => `preTriMobile = { sens: 'garder', sel: null, toast: null }; render('pretri-agnelles'); onEidScanned('${eid}');`;
const preTriMob = eid => `() => { ${preTriCorps(eid)} }`;

/* [nom, appareils ('m', 'p', 'mp'), mise en place (écran ouvert, état de départ), geste, annuler (null = pas d'annulation à l'écran)] */
const S = [
  ['Brebis à régulariser · Mise à la traite', 'mp', regulariser, `() => __clic('.btn-mise-traite[data-id="m4"]')`, `() => __clic('#mt-snack-annuler')`],
  ['Brebis à régulariser · Pas traite', 'mp', regulariser, `() => __clic('.btn-pas-traite[data-id="m4"]')`, `() => __clic('#pt-snack-annuler')`],
  ['Fiche · Pas traite (allaitante)', 'mp', fiche('m6'), `() => __clic('#pt-bloc-fiche .btn-pas-traite')`, `() => __clic('#pt-fiche-annuler')`],
  ['Bandeau « Pas traite » · motif', 'mp', `() => { bilanCampagneTab = 'incoherences'; render('bilan-campagne'); __clic('.btn-pas-traite[data-id="m4"]'); }`, `() => __choisir('#pt-snack-motif', 'Mammite')`, null],
  ['Fiche · Mise à la traite', 'mp', fiche('m4'), `() => __clic('#pt-bloc-fiche .btn-mise-traite')`, `() => __clic('#mt-fiche-annuler')`],
  ['Fiche · Mise à la traite puis Annuler du bandeau', 'mp', fiche('m4'), `() => __clic('#pt-bloc-fiche .btn-mise-traite')`, `() => __clic('#mt-snack-annuler')`],
  ['Fiche · Pas traite', 'mp', fiche('m4'), `() => __clic('#pt-bloc-fiche .btn-pas-traite')`, `() => __clic('#pt-fiche-annuler')`],
  ['Fiche · motif de « Pas traite »', 'mp', `() => { ${ficheCorps('m4')} __clic('#pt-bloc-fiche .btn-pas-traite'); }`, `() => __choisir('#pt-fiche-motif', 'Avortement')`, null],
  ['Fiche · Retirer la marque « pas traite »', 'mp', fiche('m7'), `() => __clic('#pt-retirer-marque')`, null],
  ['Fiche (onglet Repro) · Mise à la traite', 'm', fiche('m5', 'repro'), `() => __clic('#pt-badge-attendue .btn-mise-traite')`, `() => __clic('#mt-snack-annuler')`],
  ['Fiche (onglet Repro) · Pas traite', 'm', fiche('m5', 'repro'), `() => __clic('#pt-badge-attendue .btn-pas-traite')`, `() => __clic('#pt-snack-annuler')`],
  ['Mettre à la traite toutes (élevage non suivi)', 'mp', `() => { DB.exploitation.typeSuivi = 'non_suivi'; saveData(DB); bilanCampagneTab = 'incoherences'; render('bilan-campagne'); __clic('#btn-mise-traite-toutes'); }`, `() => __clic('#question-charte .btn-primary')`, `() => __clic('#mt-snack-annuler')`],
  ['Attendues · carte · Mise à la traite', 'mp', attendues, `() => __clic('#att-cartes .btn-mise-traite[data-id="m4"]')`, `() => __clic('#mt-snack-annuler')`],
  ['Attendues · carte · Pas traite', 'mp', attendues, `() => __clic('#att-cartes .btn-pas-traite[data-id="m4"]')`, `() => __clic('#pt-snack-annuler')`],
  ['Attendues · bip d\'une attendue', 'mp', attendues, `() => __bip('#scan-traite', '${EID(5)}')`, `() => __clic('#at-annuler')`],
  ['Attendues · quand même (agneau sous elle)', 'mp', `() => { render('attendues-traite'); __bip('#scan-traite', '${EID(6)}'); }`, `() => __clic('#at-quand-meme')`, `() => __clic('#at-annuler')`],
  ['Attendues · quand même (marquée pas traite)', 'mp', `() => { marquerNonTraite(DB.brebis[4], 'Mammite'); saveData(DB); render('attendues-traite'); __bip('#scan-traite', '${EID(4)}'); }`, `() => __clic('#at-quand-meme')`, `() => __clic('#at-annuler')`],
  ['Tri · Garder', 'm', triMob('aTrier'), `() => __clic('.btn-garder')`, `() => __clic('#tri-toast-annuler')`],
  ['Tri · Écarter', 'm', triMob('aTrier'), `() => __clic('.btn-ecarter')`, `() => __clic('#tri-toast-annuler')`],
  ['Tri · Reconsidérer une écartée', 'm', triMob('ecartees'), `() => __clic('.btn-reconsiderer[data-bloc="ecartees"]')`, `() => __clic('#tri-toast-annuler')`],
  ['Tri · Reconsidérer une gardée', 'm', triMob('gardees'), `() => __clic('.btn-reconsiderer[data-bloc="gardees"]')`, `() => __clic('#tri-toast-annuler')`],
  ['Tri / pré-tri · Garder', 'p', triPc('aTrier'), `() => __clic('.ta-garder')`, `() => __clic('#tri-toast-annuler')`],
  ['Tri / pré-tri · Écarter', 'p', triPc('aTrier'), `() => __clic('.ta-ecarter')`, `() => __clic('#tri-toast-annuler')`],
  ['Tri · Reconsidérer une écartée', 'p', triPc('ecartees'), `() => __clic('.ta-reconsiderer')`, `() => __clic('#tri-toast-annuler')`],
  ['Tri · Reconsidérer une gardée', 'p', triPc('gardees'), `() => __clic('.ta-reconsiderer')`, `() => __clic('#tri-toast-annuler')`],
  ['Pré-tri · Garder', 'm', preTriMob(AG(0)), `() => __clic('.pt-garder')`, `() => __clic('#pt-toast-annuler')`],
  ['Pré-tri · Écarter', 'm', preTriMob(AG(0)), `() => __clic('.pt-ecarter')`, `() => __clic('#pt-toast-annuler')`],
  ['Pré-tri · Changer d\'avis (gardée → écartée)', 'm', `() => { ${preTriCorps(AG(3))} __clic('.pt-changer'); }`, `() => __clic('#qc-oui')`, `() => __clic('#pt-toast-annuler')`],
  ['Pré-tri · Changer d\'avis (écartée → gardée)', 'm', `() => { ${preTriCorps(AG(2))} __clic('.pt-changer'); }`, `() => __clic('#qc-oui')`, `() => __clic('#pt-toast-annuler')`],
  ['Sevrage · gardée à sevrer', 'mp', sevrage, `() => __bip('#scan-sevrage', '${AG(3)}')`, `() => __clic('#sv-annuler')`],
  ['Sevrage · ancienne gardée (date ajoutée)', 'mp', sevrage, `() => __bip('#scan-sevrage', '${AG(1)}')`, `() => __clic('#sv-annuler')`],
  ['Sevrage · à trier (gardée et sevrée)', 'mp', sevrage, `() => __bip('#scan-sevrage', '${AG(0)}')`, `() => __clic('#sv-annuler')`],
  ['Sevrage · écartée (gardée et sevrée)', 'mp', sevrage, `() => __bip('#scan-sevrage', '${AG(2)}')`, `() => __clic('#sv-annuler')`],
  ['Sevrage · Toutes sevrées', 'mp', `() => { render('sevrage-agnelles'); __clic('#sv-toutes'); }`, `() => __clic('#question-charte .btn-primary')`, `() => __clic('#sv-annuler')`]
];
const ecarts = [];
let nA = 0, nB = 0;
for (const [nom, ou, miseEnPlace, geste, annuler] of S) {
  for (const [p, lib] of [[mobile, 'mobile'], [pc, 'PC']]) {
    if (!ou.includes(lib === 'PC' ? 'p' : 'm')) continue;
    const titre = lib + ' · ' + nom;
    const jouer = mode => p.evaluate(({ mode, miseEnPlace, geste, annuler }) => {
      try {
        window.__jeu(); eval('(' + miseEnPlace + ')')();
        const avant = window.__donnees();
        if (mode === 'annuler') { eval('(' + geste + ')')(); if (document.getElementById('saisie-non-enregistree')) return { erreur: 'message « NON enregistrée » sans raison' }; eval('(' + annuler + ')')(); return { avant, apres: window.__donnees(), message: !!document.getElementById('saisie-non-enregistree') }; }
        if (mode === 'normal') { eval('(' + geste + ')')(); return window.__photo(); }
        const lever = window.__refuser();
        try { eval('(' + geste + ')')(); } finally { lever(); }
        if (!document.getElementById('saisie-non-enregistree')) return { erreur: 'pas de message « NON enregistrée » au refus' };
        document.getElementById('sne-reessayer').click();
        return window.__photo();
      } catch (e) { return { erreur: e.message + " @ " + String(e.stack).split("\n").slice(1, 3).join(" | ") }; }
    }, { mode, miseEnPlace, geste, annuler });
    // A. geste puis Annuler
    if (annuler) {
      const r = await jouer('annuler');
      if (r.erreur) ecarts.push(titre + ' · Annuler : ' + r.erreur);
      else {
        nA++;
        if (r.message) ecarts.push(titre + ' · Annuler : message « NON enregistrée »');
        for (const k of ['base', 'stockage']) if (r.avant[k] !== r.apres[k]) { let i = 0; while (r.avant[k][i] === r.apres[k][i]) i++; ecarts.push(titre + ' · Annuler : ' + k + ' pas comme avant (…' + r.avant[k].slice(Math.max(0, i - 60), i + 60) + ' ≠ …' + r.apres[k].slice(Math.max(0, i - 60), i + 60) + ')'); }
      }
    }
    // C. appareil bloqué : seulement « Mise à jour obligatoire », rien d'enregistré, rien à annuler (le motif du bandeau « Pas traite » n'existe plus : bandeau retiré)
    if (!/^Bandeau/.test(nom)) for (const x of await jouerBloque(p, `() => { window.__jeu(); (${miseEnPlace})(); }`, geste)) ecarts.push(titre + ' · appareil bloqué : ' + x);
    // B. refus puis Réessayer = geste réussi du premier coup
    const a = await jouer('normal'), b = await jouer('refus');
    if (a.erreur || b.erreur) { ecarts.push(titre + ' · Réessayer : ' + (a.erreur || b.erreur)); continue; }
    nB++;
    const diff = k => { if (a[k] === b[k]) return null; let i = 0; while (a[k][i] === b[k][i]) i++; return k + ' (…' + String(a[k]).slice(Math.max(0, i - 50), i + 60).replace(/\s+/g, ' ') + ' ≠ …' + String(b[k]).slice(Math.max(0, i - 50), i + 60).replace(/\s+/g, ' ') + ')'; };
    const d = ['vue', 'ecran', 'base', 'stockage'].map(diff).filter(Boolean);
    if (b.message) d.push('message « NON enregistrée » encore ouvert');
    if (a.base !== a.stockage) d.push('premier coup : base ≠ stockage');
    if (b.base !== b.stockage) d.push('après Réessayer : base ≠ stockage');
    if (d.length) ecarts.push(titre + ' · Réessayer : ' + d.join(' ; '));
  }
}
check(!ecarts.length, ecarts.length + ' écart(s) :\n  ' + ecarts.join('\n  '));
check(!erreurs.length, 'erreurs JS : ' + erreurs.slice(0, 5).join(' | '));
await browser.close();
console.log('test_ecritures_traite_tri : OK (' + nA + ' gestes puis « Annuler » = état exact d\'avant ; ' + nB + ' gestes refusés puis « Réessayer » = écrits une fois, écran à jour ; mobile et PC, aucune erreur)');
