/* Parcours complet sur le compte de démonstration (aucune donnée réelle : base fictive, indicatif 000789, ou OVILOG_DEMO_JSON).
   1. La campagne de démo est jouée par l'appli (tests/lib/demo_campagne.mjs), puis chargée sur le FAUX SERVEUR : un PC s'inscrit,
      importe la sauvegarde par « Importer une sauvegarde » ; un mobile se connecte au même compte et la reçoit.
   2. Sur chaque appareil (PC, mobile) : chaque ligne du menu, chaque onglet (et sous-onglet), les fiches brebis, bélier, agnelle et agneau
      avec leurs onglets : aucune erreur JavaScript ni console, aucun écran vide, aucun « undefined », « NaN », « [object Object] »,
      « Invalid Date » ; chaque « Export PDF » / « Export Excel » (et PDF des fiches, synthèse) donne un vrai fichier (%PDF / zip).
   3. Chiffres identiques entre Accueil, Synthèse, Reproduction et Brebis à régulariser (brebis présentes, mises bas, agneaux nés,
      prolificité), et contrôles de cohérence de la Synthèse sans écart.
   4. Gestes sur ces données : mise bas, soin, mouvement, annulation (bandeau Annuler), tri d'une agnelle.
   Captures de chaque écran : OVILOG_CAPTURES=<dossier> (jamais dans le dépôt). */
import { repondreQuestion } from './lib/question.mjs';
import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import path from 'path';
import { demarrerHarnais } from './lib/harnais_sync.mjs';
import { URL_APP } from './lib/config.mjs';
import { fabriquerCompteDemo, construireBaseDemo, DATE_DEMO } from './lib/demo_campagne.mjs';

const CAPTURES = process.env.OVILOG_CAPTURES || null;
const anomalies = [];
const noter = (ou, quoi) => { anomalies.push(ou + ' : ' + quoi); };
const h = await demarrerHarnais();
const check = h.check;
try {
  // ---------- 1. Campagne jouée par l'appli, puis sauvegarde
  let json;
  if (process.env.OVILOG_DEMO_JSON) json = readFileSync(process.env.OVILOG_DEMO_JSON, 'utf8');
  else {
    const ctx = await h.browser.newContext(); const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto(URL_APP, { waitUntil: 'load' });
    json = (await fabriquerCompteDemo(p, construireBaseDemo('000789'))).json;
    check(!errs.length, 'campagne de démo jouée sans erreur : ' + errs.join(' | '));
    await ctx.close();
  }
  const demo = JSON.parse(json);
  console.log('1. Campagne de démo : ' + demo.brebis.length + ' brebis, ' + demo.brebis.reduce((n, b) => n + (b.agnelages || []).length, 0) + ' mises bas');
  // deux campagnes : 2026 complète (résumé figé au changement de campagne), 2027 en cours ; rien dans le futur ; tank en litres entiers ;
  // contrôles laitiers de 100 à 2 500 mL, multiples de 20
  if (!process.env.OVILOG_DEMO_JSON) {
    check(demo.campagneDebut === 2026 && demo.resumesCampagne && demo.resumesCampagne[2025], 'démo : campagne 2027 en cours, résumé de la campagne 2026 figé au changement de campagne');
    const F26 = demo.synthesesCampagne && demo.synthesesCampagne[2025];
    check(F26 && F26.provisoire === false && !F26.ecarts.length && F26.figeeLe === '2026-10-01', 'démo : Synthèse 2026 figée au changement de campagne, définitive, sans écart');
    const futur = [...new Set((json.match(/"(\d{4}-\d{2}-\d{2})/g) || []).map(x => x.slice(1)).filter(d => d > DATE_DEMO && d !== demo.campagneDateFin))];
    check(!futur.length, 'démo : aucune date dans le futur : ' + futur.slice(0, 5).join(', '));
    check(demo.laitTank.length > 200 && demo.laitTank.every(l => Number.isInteger(l.quantite) && l.quantite > 0), 'démo : relevés du tank quotidiens, en litres entiers');
    const q = demo.brebis.flatMap(b => (b.controleLaitier || []).map(c => c.quantite)).filter(v => typeof v === 'number');
    check(q.length > 300 && q.every(v => v >= 100 && v <= 2500 && v % 20 === 0), 'démo : quantités des contrôles de 100 à 2 500 mL, multiples de 20');
    check(new Set(demo.brebis.flatMap(b => (b.controleLaitier || []).filter(c => c.campagne === 2025).map(c => c.controle))).size === 4, 'démo : 4 contrôles laitiers en 2026');
  }

  // ---------- Chargement sur le faux serveur : PC (import), puis mobile (connexion au même compte)
  const LOCAL = !!process.env.OVILOG_PARCOURS_LOCAL;   // captures : chaque appareil importe la sauvegarde pour lui seul, sans synchro
  let pc, mob;
  if (LOCAL) {
    const charger = async desktop => {
      const dev = await h.ouvrir({ desktop, contexte: desktop ? { viewport: { width: 1600, height: 1000 }, acceptDownloads: true, locale: 'fr-FR' } : { viewport: { width: 412, height: 900 }, isMobile: true, hasTouch: true, acceptDownloads: true, locale: 'fr-FR' } });
      await dev.page.clock.setFixedTime(new Date(DATE_DEMO + 'T09:00:00'));
      dev.consoles = []; dev.page.on('console', m => { if (m.type() === 'error') dev.consoles.push(m.text()); });
      await dev.page.evaluate(() => { DB.campagneDebut = 2026; DB.campagneInitialisee = true; parametresTab = 'sauvegarde'; parametresRubrique = 'sauvegarde'; render('parametres'); });
      await dev.page.setInputFiles('#import-file', { name: 'demo.json', mimeType: 'application/json', buffer: Buffer.from(json) });
      await h.attendre(dev, n => DB.brebis.length === n && currentView === 'home', { label: 'import local', arg: demo.brebis.length, timeout: 20000 });
      return dev;
    };
    pc = await charger(true); mob = await charger(false);
    console.log('   chargée localement sur chaque appareil (sans synchro)');
  } else {
    const email = 'demo-' + Date.now() + '@ovilog-audit-jetable.test', mdp = 'AuditTest12345!';
    pc = await h.ouvrir({ desktop: true, contexte: { viewport: { width: 1600, height: 1000 }, acceptDownloads: true, locale: 'fr-FR' } });
    await pc.page.clock.setFixedTime(new Date(DATE_DEMO + 'T09:00:00'));
    pc.consoles = []; pc.page.on('console', m => { if (m.type() === 'error') pc.consoles.push(m.text()); });
    await h.inscrire(pc, email, mdp);
    await h.attendre(pc, () => window.OvilogSync.getState().loggedIn && currentView === 'premiere-configuration', { label: 'compte neuf', timeout: 30000 });
    await pc.page.evaluate(() => { parametresTab = 'sauvegarde'; parametresRubrique = 'sauvegarde'; render('parametres'); });
    await pc.page.waitForSelector('#import-file', { state: 'attached' });
    await pc.page.setInputFiles('#import-file', { name: 'demo.json', mimeType: 'application/json', buffer: Buffer.from(json) });
    await h.attendre(pc, n => DB.brebis.length === n && currentView === 'home', { label: 'import de la démo', arg: demo.brebis.length, timeout: 20000 });
    check(pc.dialogues.some(d => /^Import réussi/.test(d)), 'PC : « Import réussi », obtenu ' + JSON.stringify(pc.dialogues));
    await h.attendreServeur(pc.uid, 'brebis', r => Object.keys(r.docs || {}).length === demo.brebis.length, 'brebis de la démo sur le serveur', 60000);
    await h.attendreCalme(pc.uid, 2500);
    // les listes du compte (produits, acheteurs, relevés du tank, calendrier, intervenants) sont sur le serveur après l'import
    const LISTES = ['produits', 'acheteurs', 'laitTank', 'journal', 'intervenants'];
    const nbLocal = LISTES.map(k => k === 'produits' ? Object.values(demo.produits || {}).flat().length : (demo[k] || []).length);   // contenu de la sauvegarde
    const srv = await h.serveur(pc.uid, 'listesCompte');
    const nbServeur = LISTES.map(k => { const d = (srv.docs || {})[k]; return d ? Object.values(d.el || {}).filter(e => Object.values(e.v || {}).some(v => !v.s)).length : 0; });
    check(JSON.stringify(nbServeur) === JSON.stringify(nbLocal), 'listes du compte envoyées au serveur après « Importer une sauvegarde » (' + LISTES.join('/') + ') : sauvegarde ' + nbLocal.join('/') + ', serveur ' + nbServeur.join('/'));
    mob = await h.ouvrir({ contexte: { viewport: { width: 412, height: 900 }, isMobile: true, hasTouch: true, acceptDownloads: true, locale: 'fr-FR' } });
    await mob.page.clock.setFixedTime(new Date(DATE_DEMO + 'T09:05:00'));
    mob.consoles = []; mob.page.on('console', m => { if (m.type() === 'error') mob.consoles.push(m.text()); });
    await h.connecter(mob, email, mdp);
    await h.attendre(mob, n => DB.brebis.length === n && (DB.brebis.reduce((s, b) => s + (b.agnelages || []).length, 0) > 0), { label: 'mobile : démo reçue du serveur', arg: demo.brebis.length, timeout: 60000 });
    await mob.page.waitForTimeout(1500);
    // La migration unique du registre (tâche de fond après la connexion) pose registreCollectionMigree20260930 : attendue sur les DEUX appareils
    // avant la 1re empreinte, sinon le marqueur, posé pendant une visite, passe pour une donnée modifiée par la visite (échec intermittent).
    for (const [dev, nom] of [[pc, 'PC'], [mob, 'mobile']]) await h.attendre(dev, () => DB.registreCollectionMigree20260930 === true, { label: nom + ' : migration du registre terminée', timeout: 60000 });
    console.log('   chargée sur le faux serveur : PC (import) et mobile (connexion au même compte)');

  }
  // ---------- 2. Parcours
  const SEL_ONGLETS = ['.tab-bar.onglets-nav .tab-btn', '.tab-bar.tri-seg-pc .tab-btn', '[id^="onglets-liste-"] .tab-btn', '.pc-onglets .opt-btn', '#bt-sous-onglets .tab-btn',
    '.cn-onglets .tab-btn', '.fiche-tab-btn', '.ep-tabs button', '[role="tablist"] [role="tab"]'].join(', ');
  const SUSPECTS = /\bundefined\b|\bNaN\b|\[object Object\]|Invalid Date/;
  // Une simple visite ne modifie AUCUNE donnée : empreinte de la base (hors état de synchro) relevée à chaque écran
  const empreinteBase = dev => dev.page.evaluate(() => { const c = {}; Object.keys(DB).sort().forEach(k => { c[k] = JSON.stringify(DB[k]); }); return c; });
  async function controlerBase(dev, ou) {
    const e = await empreinteBase(dev);
    if (dev.empreinte) { const ch = Object.keys(Object.assign({}, e, dev.empreinte)).filter(k => e[k] !== dev.empreinte[k]); if (ch.length) noter(ou, 'données modifiées par la visite : ' + ch.join(', ') + ch.slice(0, 2).map(k => ' [' + k + ' avant ' + String(dev.empreinte[k]).slice(0, 160) + ' / après ' + String(e[k]).slice(0, 160) + ']').join('')); }
    dev.empreinte = e;
  }
  async function etat(dev, ou) {
    await controlerBase(dev, ou);
    const t = await dev.page.evaluate(() => { const a = document.getElementById('app'); return { texte: a ? a.innerText : '', vue: typeof currentView !== 'undefined' ? currentView : '' }; });
    if (t.texte.replace(/\s+/g, '').length < 20) noter(ou, 'écran vide');
    const m = t.texte.match(SUSPECTS); if (m) noter(ou, 'texte suspect « ' + m[0] + ' » : …' + t.texte.slice(Math.max(0, m.index - 60), m.index + 40).replace(/\s+/g, ' ') + '…');
    return t;
  }
  let nCapture = 0;
  async function capture(dev, nom) {
    if (!CAPTURES) return;
    const d = path.join(CAPTURES, dev.nom); mkdirSync(d, { recursive: true });
    await dev.page.screenshot({ path: path.join(d, String(++nCapture).padStart(3, '0') + '-' + nom.replace(/[^a-z0-9]+/gi, '-').toLowerCase().slice(0, 70) + '.png') });
  }
  function erreursDepuis(dev, ou) {
    dev.erreurs.splice(0).forEach(e => noter(ou, 'erreur JS : ' + e));
    dev.consoles.splice(0).filter(e => !/Failed to load resource|favicon/.test(e)).forEach(e => noter(ou, 'console : ' + e.slice(0, 200)));
  }
  const exportsFaits = new Set();
  let nbExports = 0;
  async function exporter(dev, ou) {
    const boutons = await dev.page.evaluate(() => [...document.querySelectorAll('#app button, #app a.btn')].filter(b => b.offsetParent && /^(Export (PDF|Excel)|PDF fiche|PDF synthèse|Exporter le PDF)$/.test(b.textContent.trim())).map((b, i) => { b.dataset.parcoursExport = String(i); return b.textContent.trim(); }));
    for (let i = 0; i < boutons.length; i++) {
      const cle = dev.nom + '|' + ou + '|' + boutons[i];
      if (exportsFaits.has(cle)) continue; exportsFaits.add(cle);
      const vueAvant = await dev.page.evaluate(() => currentView);
      try {
        const attente = dev.page.waitForEvent('download', { timeout: 15000 });
        attente.catch(() => {});   // clic en échec : l'attente du fichier ne doit pas faire tomber le test, l'échec est noté comme anomalie ci-dessous
        await dev.page.click('[data-parcours-export="' + i + '"]');
        // plusieurs campagnes avec des relevés du tank : l'appli demande laquelle exporter (la campagne en cours, proposée en premier)
        const choix = await dev.page.waitForSelector('.export-camp-opt', { timeout: 800 }).catch(() => null);
        if (choix) await choix.click();
        const dl = await attente;
        const f = await dl.path(); const b = readFileSync(f);
        const pdf = /PDF/.test(boutons[i]);
        if (pdf ? b.slice(0, 4).toString() !== '%PDF' : b.slice(0, 2).toString() !== 'PK') noter(ou, boutons[i] + ' : fichier invalide (' + dl.suggestedFilename() + ')');
        else nbExports++;
      } catch (e) { noter(ou, boutons[i] + ' : aucun fichier (' + String(e.message).split('\n')[0].slice(0, 120) + ')'); }
      await dev.page.keyboard.press('Escape').catch(() => {});
      await dev.page.evaluate(() => document.querySelectorAll('.modal-overlay, .sheet-overlay').forEach(o => o.remove()));
      if (await dev.page.evaluate(() => currentView) !== vueAvant) noter(ou, boutons[i] + ' : l\'écran a changé après l\'export');
      erreursDepuis(dev, ou + ' › ' + boutons[i]);
    }
  }
  // Onglets d'un écran : chacun visité (et ses sous-onglets, un niveau), capture et exports
  async function parcourirOnglets(dev, ou, profondeur, vus, parents) {
    const onglets = await dev.page.evaluate(sel => [...document.querySelectorAll(sel)].filter(b => b.offsetParent && !b.disabled).map(b => b.textContent.replace(/\(\d+\)|\d+$/g, '').replace(/\s+/g, ' ').trim()), SEL_ONGLETS);
    for (const lib of onglets) {
      if (parents && parents.includes(lib)) continue;   // sous-onglets : seulement ceux apparus avec cet onglet
      if (vus.has(lib)) continue; vus.add(lib);
      const ok = await dev.page.evaluate(([sel, l]) => { const b = [...document.querySelectorAll(sel)].find(x => x.offsetParent && x.textContent.replace(/\(\d+\)|\d+$/g, '').replace(/\s+/g, ' ').trim() === l); if (!b) return false; b.click(); return true; }, [SEL_ONGLETS, lib]);
      if (!ok) continue;
      await dev.page.waitForTimeout(450);
      const o = ou + ' › ' + lib;
      await etat(dev, o); erreursDepuis(dev, o); await capture(dev, o); await exporter(dev, o);
      if (profondeur < 2) await parcourirOnglets(dev, o, profondeur + 1, vus, onglets.concat(parents || []));
    }
  }
  async function visiterVue(dev, ou, ouvrir) {
    await dev.page.evaluate(ouvrir.fn, ouvrir.arg);
    await dev.page.waitForTimeout(600);
    await etat(dev, ou); erreursDepuis(dev, ou); await capture(dev, ou); await exporter(dev, ou);
    await parcourirOnglets(dev, ou, 0, new Set(), null);
  }
  const vues = { };
  for (const dev of [Object.assign(pc, { nom: 'pc' }), Object.assign(mob, { nom: 'mobile' })]) {
    erreursDepuis(dev, dev.nom + ' (chargement)');
    const menu = await dev.page.evaluate(() => [...document.querySelectorAll('#nav-drawer .nav-item, .nav-item')].filter(b => getComputedStyle(b).display !== 'none' && !b.classList.contains('hidden')).map(b => [b.dataset.view, b.textContent.trim()]));
    vues[dev.nom] = menu.map(m => m[1]);
    for (const [vue, lib] of menu) {
      if (vue === 'parametres') continue;
      await visiterVue(dev, dev.nom + ' · ' + lib, { fn: v => { const b = [...document.querySelectorAll('.nav-item')].find(x => x.dataset.view === v); b.click(); }, arg: vue });
    }
    // Paramètres : chaque rubrique (PC : onglets ; mobile : rubriques)
    if (dev.nom === 'pc') await visiterVue(dev, 'pc · Paramètres', { fn: () => { parametresTab = 'exploitation'; render('parametres'); } });
    else for (const r of await dev.page.evaluate(() => parametresRubriquesMobile())) await visiterVue(dev, 'mobile · Paramètres › ' + r, { fn: x => { parametresRubrique = x; render('parametres'); }, arg: r });
    // Fiches : une brebis qui a mis bas et qui est traite, un bélier, une agnelle gardée, un agneau bouclé
    const ids = await dev.page.evaluate(() => {
      const b = DB.brebis.find(s => (s.agnelages || []).length && (s.controleLaitier || []).length && (s.sanitaire || []).length > 1) || DB.brebis[0];
      let agneau = null; DB.brebis.some(s => (s.agnelages || []).some(a => (a.lambs || []).some(l => { if (l.eid && !l.statutFinal && !l.triStatut && (l.sanitaire || []).length) { agneau = l.eid; return true; } return false; })));
      return { brebis: b.id, belier: DB.beliers[0].id, agnelle: (DB.agnelles[0] || {}).id, agneau };
    });
    await visiterVue(dev, dev.nom + ' · Fiche brebis', { fn: id => { render('detail', id); }, arg: ids.brebis });
    await visiterVue(dev, dev.nom + ' · Fiche bélier', { fn: id => { currentBelierId = id; render('belier-detail'); }, arg: ids.belier });
    if (ids.agnelle) await visiterVue(dev, dev.nom + ' · Fiche agnelle', { fn: id => { currentAgnelleId = id; render('agnelle-detail'); }, arg: ids.agnelle });
    else noter(dev.nom, 'aucune agnelle gardée dans la démo');
    if (ids.agneau) await visiterVue(dev, dev.nom + ' · Fiche agneau', { fn: e => { currentAgneauEid = e; render('agneau-detail'); }, arg: ids.agneau });
    else noter(dev.nom, 'aucun agneau bouclé avec un soin dans la démo');
    await dev.page.evaluate(() => render('home'));
  }
  console.log('2. Parcours : PC ' + vues.pc.length + ' lignes de menu, mobile ' + vues.mobile.length + ' ; ' + nbExports + ' exports, ' + (CAPTURES ? nCapture + ' captures' : 'sans captures'));

  // ---------- 3. Chiffres : Accueil = Synthèse = Reproduction = Brebis à régulariser (mêmes fonctions, et contrôles de la Synthèse)
  for (const dev of [pc, mob]) {
    const c = await dev.page.evaluate(() => {
      const bt = bilanTechniqueData(), br = bilanReproductionCampagne(DB.campagneDebut).groupes.total, G = bilanARegulariserData().groupes;
      const presentes = DB.brebis.filter(s => (s.statut || 'active') === 'active').length;
      const sommeGroupes = ['aRegulariser', 'allaitantes', 'attendues', 'traites', 'pasTraites', 'videsDefinitives'].reduce((n, k) => n + G[k].length, 0);
      render('home');
      const texte = document.getElementById('app').innerText.replace(/\s+/g, ' ');
      return { ecarts: bt.ecarts.map(e => e.texte), presentes, sommeGroupes, misesBas: br.misesBas, nes: br.nes.total, prolif: br.prolificite, accueil: texte, cb: campagneBilanChiffres(DB.brebis.filter(s => (s.statut || 'active') === 'active')) };
    });
    check(!c.ecarts.length, dev.nom + ' : Synthèse sans écart : ' + c.ecarts.join(' | '));
    if (c.sommeGroupes !== c.presentes) noter(dev.nom + ' · Brebis à régulariser', 'groupes ' + c.sommeGroupes + ' ≠ brebis présentes ' + c.presentes);
    if (!c.accueil.includes(String(c.misesBas))) noter(dev.nom + ' · Accueil', 'mises bas ' + c.misesBas + ' absentes');
    console.log('3. ' + dev.nom + ' : présentes ' + c.presentes + ', mises bas ' + c.misesBas + ', agneaux nés ' + c.nes + ', prolificité ' + c.prolif);
  }

  // ---------- 4. Gestes sur ces données (chacun relu sur l'autre appareil par la synchro)
  if (!LOCAL) {
  const compte = (dev, fn, arg) => dev.page.evaluate(fn, arg);
  const nbMisesBas = () => DB.brebis.reduce((n, b) => n + (b.agnelages || []).filter(a => a.campagne === DB.campagneDebut).length, 0);
  // a. Mise bas (mobile, saisie rapide) d'une brebis du lot éponge pas encore agnelée
  const cible = await compte(mob, () => { const b = DB.brebis.find(s => (s.statut || 'active') === 'active' && !(s.agnelages || []).length && (s.modesRepro || []).some(m => m.mode === 'EP') && (s.echographies || []).some(e => e.stade === 'Début')); return b && b.eid; });
  check(!!cible, 'une brebis du lot éponge à faire agneler');
  const mb0 = await compte(mob, nbMisesBas);
  await mob.page.evaluate(() => { resetMisebasRapideSession(); render('misebas-rapide'); });
  await mob.page.fill('#scan-misebas', cible.slice(-5)); await mob.page.press('#scan-misebas', 'Enter');
  await mob.page.waitForSelector('#f-date-rapide');
  await mob.page.evaluate(() => { const q = document.querySelector('#repro-question-rapide .repro-question-btn[data-code="EP"]'); if (q) q.click(); });
  await mob.page.click('.sexe-opt-rapide[data-id="0"][data-val="Femelle"]');
  await mob.page.fill('.eid-input-rapide[data-id="0"]', '79990');
  await mob.page.click('#btn-valider-misebas'); await mob.page.waitForSelector('#mb-confirmation');
  check(await compte(mob, nbMisesBas) === mb0 + 1, 'mobile : mise bas enregistrée');
  const code = await compte(mob, e => { const b = DB.brebis.find(s => s.eid === e); return b.agnelages[b.agnelages.length - 1].codeRepro; }, cible);
  check(code === 'EP', 'mise bas du lot éponge : code EP posé d\'office, obtenu ' + code);
  await h.attendre(pc, n => DB.brebis.reduce((s, b) => s + (b.agnelages || []).filter(a => a.campagne === DB.campagneDebut).length, 0) === n, { label: 'PC : mise bas reçue', arg: mb0 + 1, timeout: 30000 });
  console.log('4a. mise bas (mobile, code EP d\'office) reçue sur le PC');
  // b. Soin (PC, Carnet sanitaire) sur une brebis
  const brebisSoin = await compte(pc, () => DB.brebis.find(s => (s.statut || 'active') === 'active' && !(s.sanitaire || []).some(x => x.produit === 'Vermiclair')).eid);
  const soins0 = await compte(pc, e => DB.brebis.find(s => s.eid === e).sanitaire.length, brebisSoin);
  await pc.page.evaluate(() => { carnetSanitaireEtat = null; carnetOnglet = 'nouveau'; render('sanitaire'); });
  await pc.page.click('.cs-type[data-val="Traitement"]');
  await pc.page.selectOption('#cs-categorie', 'Antiparasitaire');
  const produitPropose = await pc.page.waitForFunction(() => [...document.querySelectorAll('#cs-produit option')].some(o => o.value === 'Vermiclair'), null, { timeout: 8000 }).then(() => true, () => false);
  if (!produitPropose) {
    const diag = await pc.page.evaluate(() => ({ categorie: (document.querySelector('#cs-categorie') || {}).value, options: [...document.querySelectorAll('#cs-produit option')].map(o => o.value), produits: DB.produits, vue: currentView,
      conflits: window.OvilogSync && OvilogSync.conflits ? OvilogSync.conflits().length : null }));
    throw new Error('FAIL: PC Carnet, Vermiclair absent du choix des produits (Antiparasitaire) : ' + JSON.stringify(diag));
  }
  await pc.page.selectOption('#cs-produit', 'Vermiclair'); await pc.page.fill('#cs-dose', '10'); await pc.page.selectOption('#cs-voie', { index: 1 });
  await pc.page.click('#cs-suivant'); await pc.page.waitForSelector('#cs-table');
  await pc.page.click('#cs-table tr.clic[data-eid="' + brebisSoin + '"]');
  await pc.page.click('#cs-enregistrer'); await repondreQuestion(pc.page); await pc.page.waitForSelector('#cs-dernier-lot');
  check(await compte(pc, e => DB.brebis.find(s => s.eid === e).sanitaire.length, brebisSoin) === soins0 + 1, 'PC : soin enregistré');
  await h.attendre(mob, ([e, n]) => DB.brebis.find(s => s.eid === e).sanitaire.length === n, { label: 'mobile : soin reçu', arg: [brebisSoin, soins0 + 1], timeout: 30000 });
  console.log('4b. soin (PC, Carnet) reçu sur le mobile');
  // c. Mouvement (PC, Mouvements d'animaux) : vente d'une brebis vide définitive
  const vendue = await compte(pc, () => { const b = DB.brebis.find(s => (s.statut || 'active') === 'active' && (s.videesDefinitives || []).length); return { id: b.id, eid: b.eid }; });
  await pc.page.evaluate(() => { mvPcEtat = null; render('inventaire'); });
  await pc.page.click('.mv-type[data-val="Vente"]'); await pc.page.selectOption('#mv-acheteur', { index: 1 });
  await pc.page.click('tr.clic[data-id="' + vendue.id + '"]');
  await pc.page.click('#mv-valider'); await repondreQuestion(pc.page);
  await h.attendre(pc, id => DB.brebis.find(s => s.id === id).statut !== 'active', { label: 'PC : brebis vendue', arg: vendue.id, timeout: 10000 });
  await h.attendre(mob, id => DB.brebis.find(s => s.id === id).statut !== 'active', { label: 'mobile : vente reçue', arg: vendue.id, timeout: 30000 });
  console.log('4c. mouvement (PC, vente) reçu sur le mobile');
  // d. Tri d'une agnelle (mobile) puis Annuler (bandeau) : la fiche d'agnelle apparaît puis disparaît
  const ag0 = await compte(mob, () => DB.agnelles.length);
  await mob.page.evaluate(() => { triMobileOnglet = 'aTrier'; render('agnelles'); }); await mob.page.waitForTimeout(400);
  await mob.page.click('.btn-garder >> nth=0');
  check(await compte(mob, () => DB.agnelles.length) === ag0 + 1, 'mobile : agnelle gardée');
  await mob.page.click('#tri-toast-annuler');
  check(await compte(mob, () => DB.agnelles.length) === ag0, 'mobile : Annuler remet le tri d\'avant');
  console.log('4d. tri d\'une agnelle puis Annuler (mobile)');
  erreursDepuis(pc, 'pc · gestes'); erreursDepuis(mob, 'mobile · gestes');
  }
  writeFileSync(path.join(process.env.OVILOG_PARCOURS_RAPPORT_DIR || '/tmp', 'parcours_demo_anomalies.json'), JSON.stringify(anomalies, null, 1));
  if (anomalies.length) { console.log('ANOMALIES (' + anomalies.length + ') :\n- ' + anomalies.join('\n- ')); }
  check(!anomalies.length, anomalies.length + ' anomalie(s) dans le parcours');
  console.log('test_parcours_demo : OK');
} catch (e) {
  if (anomalies.length) console.log('ANOMALIES relevées avant l\'échec (' + anomalies.length + ') :\n- ' + anomalies.join('\n- '));
  throw e;
} finally { await h.fin(); }
