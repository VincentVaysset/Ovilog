/* « Réessayer » après un refus d'enregistrement : l'écran repart EXACTEMENT comme après un geste réussi du premier coup (redessiné, bandeau, compteurs),
   sur tous les écrans à message « … NON enregistrée ». Chaque geste est joué deux fois sur le même jeu : (1) stockage qui accepte ; (2) stockage de
   l'appareil qui refuse, message bloquant, puis « Réessayer » accepté. Écran (vue, HTML de l'écran) et données (base ET stockage relu) comparés,
   identifiants tirés au hasard neutralisés (UUID de nouvelIdFiche, repli heure + caractères, ids d'éléments). Écrans à bip en série (liste de bip, lot de recherche) : après le refus, le bip suivant de la même bête
   l'enregistre (jamais « déjà dans la liste » ni « déjà trouvée »). Jeu synthétique, aucune donnée réelle. */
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
  await p.clock.setFixedTime(new Date('2026-11-26T09:00:00'));
  p.on('pageerror', e => erreurs.push(e.message));
  p.on('dialog', d => d.accept());
  await p.goto(URL_APP, { waitUntil: 'load' }); await p.waitForTimeout(300);
  await p.evaluate(() => {
    window.__jeu = () => {
      try { localStorage.clear(); } catch (e) { /* ignoré */ }
      DB = migrateData({}); DB.campagneDebut = 2026; DB.campagneInitialisee = true; DB.campagneDateDemarrage = '2025-10-01';
      DB.exploitation = Object.assign(DB.exploitation || {}, { indicatifMarquage: '000456', typeSuivi: 'cls' });
      DB.produits = { vaccins: [], antibiotiques: ['Produit A'], antiparasitaires: [], antiinflammatoires: [], autres: [] };
      DB.produitsInfo = { 'Produit A': { delaiLait: 3, delaiViande: 10, surOrdonnance: false } };
      DB.brebis = Array.from({ length: 6 }, (_, i) => ({ id: 'm' + i, eid: '25000001299' + String(1000 + i), statut: 'active', createdAt: 1, mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2024-01-01' }], sanitaire: [], notes: [], echographies: [], controleLaitier: [], modesRepro: [],
        agnelages: i < 4 ? [{ id: 'a' + i, date: '2026-01-1' + i, campagne: 2026, codeRepro: 'MN', lambs: [{ id: 'l' + i, eid: '2500000456' + String(60000 + i), sexe: 'Femelle' }] }] : [] }));
      DB.agnelles = []; DB.beliers = []; DB.lots = []; DB.registre = { brebis: {}, beliers: {}, agnelles: {} };
      const ag = i => DB.brebis[i].agnelages[0].lambs[0];
      ag(2).triStatut = 'écartée';
      DB.preTriAgnelles = { campagne: 2026, garder: [ag(0).eid, ag(2).eid], ecarter: [ag(1).eid] };
      saveData(DB);
      window.__bips = []; playBeep = f => { window.__bips.push(f); };
    };
    // refus du stockage de l'appareil pour la base (et les trouvées d'un lot) ; rend la fonction qui le lève
    window.__refuser = () => { const vrai = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === DB_KEY || String(k).startsWith(LOT_TROUVEES_PREFIX)) throw new Error('QuotaExceededError'); return vrai.call(this, k, v); }; return () => { Storage.prototype.setItem = vrai; }; };
    const neutre = t => String(t).replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/g, 'ID').replace(/\b\d{13}[a-z0-9]{4,}(-\d+)?\b/g, 'ID').replace(/\be(?=[0-9a-z]*\d)[0-9a-z]{6,}\b/g, 'ID').replace(/\bS-[a-z0-9]+-[a-z0-9]+\b/g, 'ID').replace(/"saisieA":\d+/g, '"saisieA":0').replace(/data-info-id="ib\d+"/g, '');
    window.__photo = () => {
      const st = JSON.parse(localStorage.getItem(DB_KEY) || '{}');
      const garder = b => JSON.stringify({ brebis: b.brebis, agnelles: b.agnelles, listeSerie: b.listeSerie || [] });
      return { vue: currentView, ecran: neutre(app.innerHTML), base: neutre(garder(DB)), stockage: neutre(garder(st)), message: !!document.getElementById('saisie-non-enregistree') };
    };
  });
  return p;
};
const mobile = await ouvrir(false), pc = await ouvrir(true);

// [nom, page, mise en place (écran ouvert), geste qui enregistre]
const SCENARIOS = [
  ['Tri des agnelles mobile · Garder', mobile, () => { triMobileOnglet = 'aTrier'; triMobileScan = null; triMobileToast = null; render('agnelles'); }, () => document.querySelector('.btn-garder').click()],
  ['Tri des agnelles mobile · Écarter', mobile, () => { triMobileOnglet = 'aTrier'; triMobileScan = null; triMobileToast = null; render('agnelles'); }, () => document.querySelector('.btn-ecarter').click()],
  ['Tri des agnelles mobile · Reconsidérer une écartée', mobile, () => { triMobileOnglet = 'ecartees'; triMobileScan = null; triMobileToast = null; render('agnelles'); }, () => document.querySelector('.btn-reconsiderer').click()],
  ['Pré-tri mobile · Garder', mobile, () => { preTriMobile = { sens: 'garder', sel: null, toast: null }; render('pretri-agnelles'); onEidScanned(DB.brebis[0].agnelages[0].lambs[0].eid); }, () => document.querySelector('.pt-garder').click()],
  ['Pré-tri mobile · Écarter (à l\'inverse)', mobile, () => { preTriMobile = { sens: 'garder', sel: null, toast: null }; render('pretri-agnelles'); onEidScanned(DB.brebis[0].agnelages[0].lambs[0].eid); }, () => document.querySelector('.pt-ecarter').click()],
  ['Pré-tri mobile · Changer d\'avis', mobile, () => { preTriMobile = { sens: 'garder', sel: null, toast: null }; render('pretri-agnelles'); onEidScanned(DB.brebis[2].agnelages[0].lambs[0].eid); document.querySelector('.pt-changer').click(); }, () => document.getElementById('qc-oui').click()],
  ['Tri des agnelles PC · Garder', pc, () => { triPcEtat = null; render('agnelles'); }, () => document.querySelector('.ta-garder').click()],
  ['Tri des agnelles PC · Écarter', pc, () => { triPcEtat = null; render('agnelles'); }, () => document.querySelector('.ta-ecarter').click()],
  ['Fiche brebis · Note', mobile, () => { render('add-note', 'm4'); document.getElementById('f-texte').value = 'Note de test'; }, () => document.getElementById('btn-save-note').click()],
  ['Fiche brebis · Contrôle laitier', mobile, () => { render('add-controle', 'm4'); document.querySelector('.ctrl-opt[data-val="1"]').click(); document.getElementById('f-quantite').value = '1400'; }, () => document.getElementById('btn-save-controle').click()],
  ['Échographies rapides', mobile, () => { resetEchoRapideSession(); render('echo-rapide'); document.getElementById('btn-start-echo-session').click(); const c = document.getElementById('scan-echo'); c.value = DB.brebis[5].eid; c.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); document.querySelector('.stade-opt').click(); const nb = document.querySelector('#nombre-agneaux-block:not(.hidden) .tab-btn'); if (nb) nb.click(); }, () => { document.getElementById('btn-valider-echo').click(); const q = document.getElementById('qc-oui'); if (q && !/Mise à jour/.test(q.parentNode.innerText)) q.click(); }],
  ['Mises bas rapides', mobile, () => { resetMisebasRapideSession(); render('misebas-rapide'); const c = document.getElementById('scan-misebas'); c.value = DB.brebis[5].eid; c.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); document.querySelector('.sexe-opt-rapide[data-id="0"][data-val="Mâle"]').click(); }, () => { document.getElementById('btn-valider-misebas').click(); const q = document.getElementById('qc-oui'); if (q && !/Mise à jour/.test(q.parentNode.innerText)) q.click(); }],
  ['Carnet sanitaire mobile · Soin', mobile, () => {
    carnetSanitaireEtat = null; carnetOnglet = 'nouveau'; render('sanitaire');
    const sel = (id, v) => { const e = document.getElementById(id); if (v !== undefined) e.value = v; else e.selectedIndex = 1; e.dispatchEvent(new Event('change', { bubbles: true })); e.dispatchEvent(new Event('input', { bubbles: true })); };
    sel('cs-produit', 'Produit A'); sel('cs-dose', '2'); sel('cs-voie'); sel('cs-date', '2026-11-20');
    document.getElementById('cs-suivant').click();
    document.querySelector('#cs-cards .sheep-item[data-eid="' + DB.brebis[4].eid + '"]').click();
  }, () => document.getElementById('cs-enregistrer').click()]
];
const ecarts = [];
for (const [nom, p, miseEnPlace, geste] of SCENARIOS) {
  const jouer = refus => p.evaluate(({ refus, miseEnPlace, geste }) => {
    window.__jeu(); eval('(' + miseEnPlace + ')')();
    if (!refus) { eval('(' + geste + ')')(); return window.__photo(); }
    const lever = window.__refuser();
    eval('(' + geste + ')')();
    lever();
    if (!document.getElementById('saisie-non-enregistree')) return { erreur: 'pas de message « NON enregistrée » au refus' };
    document.getElementById('sne-reessayer').click();
    return window.__photo();
  }, { refus, miseEnPlace: miseEnPlace.toString(), geste: geste.toString() });
  // appareil bloqué : seulement « Mise à jour obligatoire », rien d'enregistré, rien à annuler ni à réessayer
  for (const x of await jouerBloque(p, `() => { window.__jeu(); (${miseEnPlace})(); }`, geste)) ecarts.push(nom + ' · appareil bloqué : ' + x);
  const a = await jouer(false), b = await jouer(true);
  if (b.erreur) { ecarts.push(nom + ' : ' + b.erreur); continue; }
  const diff = k => { if (a[k] === b[k]) return null; let i = 0; while (a[k][i] === b[k][i]) i++; return k + ' (…' + String(a[k]).slice(Math.max(0, i - 40), i + 60).replace(/\s+/g, ' ') + ' ≠ …' + String(b[k]).slice(Math.max(0, i - 40), i + 60).replace(/\s+/g, ' ') + ')'; };
  const d = ['vue', 'ecran', 'base', 'stockage'].map(diff).filter(Boolean);
  if (b.message) d.push('message « NON enregistrée » encore ouvert');
  if (a.base !== a.stockage) d.push('premier coup : base ≠ stockage');
  if (d.length) ecarts.push(nom + ' : ' + d.join(' ; '));
}

// Écrans à bip en série : après le refus, un nouveau bip de la même bête l'enregistre (bip « trouvé », écran à jour)
const serie = await mobile.evaluate(() => {
  const r = [];
  // liste de bip (Créer une liste)
  window.__jeu(); DB.listeSerie = []; saveData(DB); render('liste-serie');
  const e = DB.brebis[4].eid;
  const biper = () => { const c = document.getElementById('scan-liste-serie'); c.value = e; c.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return (document.getElementById('scan-liste-feedback') || {}).textContent || ''; };   // bip neutre ici (pas de bips de recherche) : on lit le message
  let lever = window.__refuser(); biper(); lever();
  if (!document.getElementById('saisie-non-enregistree')) r.push('liste de bip : pas de message au refus');
  document.getElementById('sne-reessayer').click();
  if (DB.listeSerie.some(x => x.eid === cleanEid(e))) r.push('liste de bip : animal resté dans la liste en mémoire après le refus');
  const b2 = biper();
  const stocke = (JSON.parse(localStorage.getItem(DB_KEY) || '{}').listeSerie || []).filter(x => x.eid === cleanEid(e)).length;
  if (/déjà dans la liste/.test(b2) || stocke !== 1 || !app.innerHTML.includes(numeroAnimal(e))) r.push('liste de bip : nouveau bip « ' + b2 + ' », ' + stocke + ' dans le stockage, écran ' + (app.innerHTML.includes(numeroAnimal(e)) ? 'à jour' : 'pas à jour'));
  // lot de recherche
  window.__jeu(); DB.lots = [{ id: 'lr1', nom: 'Lot test', type: 'recherche', membres: DB.brebis.slice(0, 3).map(b => b.eid), createdAt: 1 }]; saveData(DB);
  currentLotId = 'lr1'; render('lot-search', 'lr1');
  const champ = () => document.querySelector('input[data-bips="recherche"]') || document.getElementById('scan-lot');
  const e2 = DB.brebis[1].eid;
  const biper2 = () => { window.__bips = []; const c = champ(); c.value = e2; c.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return window.__bips.slice(); };
  lever = window.__refuser(); biper2(); lever();
  if (!document.getElementById('saisie-non-enregistree')) r.push('lot de recherche : pas de message au refus');
  else document.getElementById('sne-reessayer').click();
  const b3 = biper2();
  if (b3[0] !== 1046 || !lireTrouveesLot('lr1').has(cleanEid(e2))) r.push('lot de recherche : nouveau bip ' + JSON.stringify(b3) + ', trouvée enregistrée : ' + lireTrouveesLot('lr1').has(cleanEid(e2)));
  return r;
});
ecarts.push(...serie);
check(!ecarts.length, ecarts.length + ' écran(s) en défaut après « Réessayer » :\n  ' + ecarts.join('\n  '));
check(!erreurs.length, 'erreurs JS : ' + erreurs.slice(0, 3).join(' | '));
await browser.close();
console.log('test_reessayer_ecrans : OK (' + SCENARIOS.length + ' gestes : écran et données après « Réessayer » identiques à un geste réussi du premier coup ; liste de bip et lot de recherche : le bip suivant enregistre)');
