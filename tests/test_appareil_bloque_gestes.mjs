/* Appareil bloqué (« Mise à jour obligatoire ») : AUCUN geste ne laisse croire à un enregistrement (27/12), PC et mobile. Bug corrigé : supprimer une note ou un
   mouvement montrait « … supprimé · Annuler » alors que rien n'était enregistré, et l'écran gardait le changement jusqu'à la réouverture.
   1. BALAI : chaque bouton de chaque écran (et des fenêtres qu'il ouvre, champs remplis) est touché sur un appareil bloqué. Dès qu'une écriture est refusée :
   message « Mise à jour obligatoire », jamais de bandeau « Annuler », ni « NON enregistrée », ni confirmation, stockage inchangé et mémoire revenue aux données
   enregistrées. 2. Suppressions de tous les éléments de fiche (glisser du mobile). 3. Verrou reçu pendant qu'un bandeau est ouvert : bandeau retiré.
   4. Formulaire : ce qui est tapé reste. 5. Longues opérations arrêtées au premier appui (import de sauvegarde, changement de campagne). 6. Appareil à jour :
   bandeau comme avant. 7. Code : tout bandeau passe par le contrôle, aucune confirmation directe après une écriture. Échoue avec le code d'avant.
   Compte de démo fictif (000789), réduit. */
import { chromium } from 'playwright';
import { readFileSync } from 'fs';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { fabriquerCompteDemo, construireBaseDemo } from './lib/demo_campagne.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));

// ---------- 7. code : rien ne peut contourner le contrôle
const code = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8');
const bandeaux = [...code.matchAll(/function (\w+)\([^)]*\) \{\n([^\n]*)\n(?:(?!\nfunction )[\s\S]){0,900}?el\.className = 'tri-snack/g)].map(m => [m[1], /ecrituresBloqueesVersion\(\)\) return;/.test(m[2])]);
check(bandeaux.length >= 5, 'bandeaux « Annuler » trouvés dans le code : ' + bandeaux.length);
eq(bandeaux.filter(b => !b[1]).map(b => b[0]), [], 'bandeau « Annuler » affiché sans contrôler l\'appareil bloqué');
const directs = [...code.matchAll(/saveData\(DB\);\s*(?:noterDernierImport\([^\n]*\);\s*)?alert\(([^\n]{0,60})/g)].map(m => m[1]);
eq(directs, [], 'confirmation affichée sans contrôler l\'écriture (annoncerEnregistre)');
check(/body\.ecritures-bloquees \.tri-snack \{ display: none; \}/.test(code), 'feuille de style : bandeaux cachés sur un appareil bloqué');

const browser = await chromium.launch(LAUNCH);
const cd = await browser.newContext(), pd = await cd.newPage(); pd.on('dialog', d => d.accept());
await pd.goto(URL_APP, { waitUntil: 'load' });
const demo = JSON.parse((await fabriquerCompteDemo(pd, construireBaseDemo('000789'))).json); await cd.close();

const preparer = demo => {
  window.__versionAppTest = 500; window.__bloque = false; window.open = () => null;
  window.OvilogSync = window.OvilogSync || {}; OvilogSync.verrouVersion = () => window.__bloque ? { versionMinimale: 900 } : null;
  OvilogSync.reglagesAdmin = () => ({ connu: true, data: { notificationEde: true, notifierAPartirDu: '2026-10-01' } });
  const d = migrateData(demo), N = d.campagneDebut, mb = b => (b.agnelages || []).find(a => a.campagne === N), actives = d.brebis.filter(b => (b.statut || 'active') === 'active');
  // compte réduit : quelques brebis de chaque situation (mise bas avec agneaux présents, partis, à trier, sans mise bas, sorties)
  const prendre = (f, n) => d.brebis.filter(f).slice(0, n), G = new Set();
  [prendre(b => b.statut && b.statut !== 'active', 3), actives.filter(b => mb(b)).slice(0, 9), actives.filter(b => !mb(b)).slice(0, 4), actives.filter(b => mb(b) && mb(b).lambs.every(l => l.statutFinal || l.sexe === 'Mort-né')).slice(0, 3),
    actives.filter(b => mb(b) && mb(b).lambs.some(l => l.sexe === 'Femelle' && l.eid && !l.triStatut && !l.statutFinal)).slice(0, 3)].flat().forEach(b => G.add(b));
  d.brebis = d.brebis.filter(b => G.has(b)); d.agnelles = d.agnelles.slice(0, 3); d.beliers = d.beliers.slice(0, 3); d.laitTank = d.laitTank.slice(-6); d.prelevementsQualite = d.prelevementsQualite.slice(-3);
  const eids = new Set(d.brebis.concat(d.agnelles, d.beliers).map(b => b.eid)); d.lots.forEach(l => { l.membres = (l.membres || []).filter(e => eids.has(e)); });
  d.mouvementsCollectifs = d.mouvementsCollectifs.slice(0, 3); d.registre = { brebis: {}, beliers: {}, agnelles: {} };
  const A = d.brebis.find(b => (b.statut || 'active') === 'active' && mb(b) && mb(b).lambs.some(l => l.eid && !l.statutFinal)), lamb = mb(A).lambs.find(l => l.eid && !l.statutFinal), vide = d.brebis.find(b => (b.statut || 'active') === 'active' && !mb(b));
  const note = i => [{ id: 'note' + i, texte: 'Note ' + i, date: '2026-12-01' }], soin = i => [{ id: 'soin' + i, type: 'Vaccin', produit: 'Ovivaccin', date: '2026-12-01', dose: '2 cc' }], mvt = i => ({ id: 'mvt' + i, type: 'Entrée', cause: 'Achat', date: '2026-10-02' });
  [A, d.beliers[0], d.agnelles[0], lamb].forEach((x, i) => { x.notes = note(i); x.sanitaire = (x.sanitaire || []).concat(soin(i)); x.mouvements = (x.mouvements || []).concat(mvt(i)); });
  A.echographies = (A.echographies || []).concat([{ id: 'echoT', date: '2026-10-20', campagne: N, resultat: 'Pleine' }]);
  vide.agnelages = (vide.agnelages || []).filter(a => a.campagne !== N);
  d.brebis.push({ id: 'simple', eid: '250000078988888', statut: 'active', createdAt: 1, dateEntree: '2026-10-02', mouvements: [mvt(9)], sanitaire: [], notes: [], echographies: [], agnelages: [], controleLaitier: [], modesRepro: [], videesDefinitives: [] });   // aucune saisie : peut être supprimée
  localStorage.setItem(DB_KEY, JSON.stringify(d)); window.__base = JSON.stringify(loadData()); localStorage.setItem(DB_KEY, window.__base);
  window.__ids = { A: A.id, vide: vide.id, belier: d.beliers[0].id, agnelle: d.agnelles[0].id, agneau: lamb.eid };
  const refuser = refuserEcritureBloquee; window.__refus = 0; refuserEcritureBloquee = f => { window.__refus++; return refuser(f); };
  const S = {}, v = (n, f) => { S[n] = f; }, R = x => () => render(x), I = window.__ids;
  ['brebis', 'repro', 'controles', 'ctrl', 'sanitaire', 'mouvements', 'notes'].forEach(t => v('fiche brebis ' + t, () => { ficheBrebisTab = t; ficheBrebisTabSheepId = I.A; render('detail', I.A); }));
  v('fiche brebis sans mise bas', () => { ficheBrebisTab = 'repro'; ficheBrebisTabSheepId = I.vide; render('detail', I.vide); });
  v('fiche bélier', () => { currentBelierId = I.belier; render('belier-detail'); }); v('fiche agnelle', () => { currentAgnelleId = I.agnelle; render('agnelle-detail'); }); v('fiche agneau', () => { currentAgneauEid = I.agneau; render('agneau-detail'); });
  ['add-agnelage', 'add-controle', 'add-echo', 'add-mouvement', 'add-note'].forEach(x => v(x, () => render(x, I.vide)));
  ['add-mouvement-agneau', 'add-note-agneau'].forEach(x => v(x, () => { currentAgneauEid = I.agneau; render(x); }));
  ['add-mouvement-agnelle', 'add-note-agnelle'].forEach(x => v(x, () => { currentAgnelleId = I.agnelle; render(x); }));
  ['add-mouvement-belier', 'add-note-belier'].forEach(x => v(x, () => { currentBelierId = I.belier; render(x); }));
  ['add-agnelle', 'add-belier', 'add-sheep', 'add-lot', 'add-lot-reforme', 'add-lot-repro', 'add-ordonnance', 'agneaux', 'agnelles-inventaire', 'attendues-traite', 'beliers', 'confirmation-nouvelle-campagne', 'controle-laitier', 'documents-circulation', 'echo-rapide', 'echographies', 'home', 'identifier-agneaux', 'inventaire', 'list', 'liste-serie', 'lots', 'maj-inventaire', 'misebas-rapide', 'mouvement-groupe', 'ordonnances', 'partenaires', 'pretri-agnelles', 'produits-delais', 'registre', 'saisie-resume-campagne', 'sevrage-agnelles', 'sous-delai', 'traitements-collectifs'].forEach(x => v(x, R(x)));
  ['aTrier', 'gardees', 'ecartees'].forEach(t => v('tri ' + t, () => { triMobileOnglet = t; triMobileScan = null; triPcEtat = null; render('agnelles'); if (triPcEtat) { triPcEtat.onglet = t; render('agnelles'); } }));
  ['nouveau', 'soins'].forEach(t => v('carnet ' + t, () => { carnetOnglet = t; render('sanitaire'); }));
  ['incoherences', 'synthese', 'lactation', 'economique'].forEach(t => v('bilan ' + t, () => { bilanCampagneTab = t; render('bilan-campagne'); }));
  v('qualité', R('qualite')); ['calendrier', 'notes'].forEach(t => v('journal ' + t, () => { calendrierOnglet = t; render('journal'); }));
  ['exploitation', 'campagne', 'regles', 'listes', 'sauvegarde'].forEach(t => v('paramètres ' + t, () => { parametresTab = t; parametresRubrique = t; render('parametres'); }));
  d.lots.slice(0, 3).forEach(l => ['edit-lot', 'lot-search', 'lot-repro-detail'].forEach(x => v(x + ' ' + (l.type || '') + ' ' + l.id, () => { currentLotId = l.id; render(x); })));
  window.S = S;
  window.__raz = () => {
    document.querySelectorAll('.sheet-overlay,.modal-overlay,.tri-snack').forEach(e => e.remove()); localStorage.setItem(DB_KEY, window.__base); DB = JSON.parse(window.__base);
    window.__bloque = false; messageMajObligatoireMontre = false; editContext = null; identEtat = null; triPcEtat = null; carnetSanitaireEtat = null; lotsPcEtat = null; const t = document.getElementById('app-toast'); if (t) { t.classList.remove('show'); t.textContent = ''; } updateHeaderSyncBadge();
  };
  const dessus = () => [...document.querySelectorAll('.sheet-overlay,.modal-overlay')].pop() || document.getElementById('app');
  window.__cibles = () => {
    const vus = new Set(), l = [];
    dessus().querySelectorAll('button,[role=button],input[type=checkbox],select').forEach(e => {
      if (!e.getClientRects().length || e.disabled) return;
      const k = e.tagName + '|' + (e.id || String(e.className).replace(/\s+(active|selected|on|actif)\b/g, '')).replace(/\d+/g, '#') + '|' + (e.tagName === 'SELECT' ? '' : e.textContent.replace(/[\d\s]+/g, ' ').trim().slice(0, 30));
      if (vus.has(k) || /export|imprimer|pdf|excel|t[ée]l[ée]charger/i.test(k)) return; vus.add(k); l.push([k, e]);
    });
    return l;
  };
  window.__remplir = () => dessus().querySelectorAll('input,select,textarea').forEach(e => {
    if (!e.getClientRects().length || e.disabled || e.readOnly || /checkbox|radio|file/.test(e.type)) return;
    const dire = () => { e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); };
    if (e.tagName === 'SELECT') { if (!e.value && e.options.length > 1) { e.selectedIndex = 1; dire(); } }
    else if (!e.value && !/scan|recherche|search/i.test(e.id)) { e.value = e.type === 'date' ? '2026-12-09' : e.type === 'number' || e.inputMode === 'numeric' || /dose|quantite|nb/.test(e.id) ? '5' : 'Test'; dire(); }
  });
  window.__etat = () => ({ refus: window.__refus, stock: localStorage.getItem(DB_KEY) === window.__base, mem: JSON.stringify(DB) === window.__base, snack: [...document.querySelectorAll('.tri-snack')].map(e => e.innerText).join('|'), rouge: !!document.getElementById('saisie-non-enregistree'),
    maj: /Mise à jour obligatoire/.test((document.getElementById('question-charte') || {}).innerText || ''), toast: (document.querySelector('#app-toast.show') || {}).textContent || '', fenetre: !!document.querySelector('.sheet-overlay,.modal-overlay') });
  return Object.keys(S);
};
// une écriture refusée : tout ce qui ne va pas
const defauts = e => [!e.stock && 'stockage changé', e.snack && 'bandeau « ' + e.snack + ' »', e.rouge && '« NON enregistrée »', e.refus && !e.maj && 'pas de message', !e.mem && 'mémoire pas revenue', e.refus && e.toast && 'message « ' + e.toast + ' »', e.refus && e.alertes.length && 'boîte « ' + e.alertes[0] + ' »', e.errs.length && 'erreur JS ' + e.errs[0]].filter(Boolean);

const bilan = await Promise.all([true, false].map(async pc => {
  const T = pc ? 'PC' : 'mobile', pb = [], refuses = [];
  const ctx = await browser.newContext({ viewport: pc ? { width: 1600, height: 1000 } : { width: 390, height: 844 } });
  if (pc) await ctx.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.500', refocus: () => {} }; });
  const page = await ctx.newPage(); let alertes = [], errs = [];
  page.on('dialog', d => { if (d.type() === 'alert') alertes.push(d.message().slice(0, 80)); d.accept().catch(() => {}); }); page.on('pageerror', e => errs.push(e.message)); page.on('download', d => d.cancel().catch(() => {}));
  await page.clock.install({ time: new Date('2026-12-10T09:00:00') }); await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);
  const vues = await page.evaluate(preparer, demo);
  const etat = async () => { await page.clock.runFor(30); const e = await page.evaluate(() => __etat());
    // le retour aux données enregistrées part à la fin du geste : l'horloge simulée le rend parfois quelques ms après runFor (1 geste sur 900, jamais avec l'horloge réelle) ; attendu 1 s au plus
    for (let i = 0; i < 20 && !e.mem; i++) { await new Promise(r => setTimeout(r, 50)); e.mem = (await page.evaluate(() => __etat())).mem; }
    e.alertes = alertes; e.errs = errs; return e; };
  const ouvrir = nom => { alertes = []; errs = []; return page.evaluate(n => { __raz(); S[n](); window.__refus = 0; window.__bloque = true; updateHeaderSyncBadge(); }, nom); };
  const toucher = (k, remplir) => page.evaluate(({ k, remplir }) => {
    if (remplir) __remplir(); const c = __cibles().find(x => x[0] === k); if (!c) return false; const e = c[1];
    if (e.tagName === 'SELECT') { if (e.options.length < 2) return false; e.selectedIndex = e.selectedIndex === e.options.length - 1 ? 0 : e.selectedIndex + 1; e.dispatchEvent(new Event('change', { bubbles: true })); } else e.click(); return true;
  }, { k, remplir });

  // ---------- 1. balai
  let gestes = 0;
  for (const nom of vues) {
    await ouvrir(nom); const ks = await page.evaluate(() => __cibles().map(x => x[0])), vide = await page.evaluate(() => [...document.querySelectorAll('#app input, #app select, #app textarea')].some(e => e.getClientRects().length && !e.value && !/checkbox|radio|file/.test(e.type) && !/scan|recherche|search/i.test(e.id)));
    const file = ks.flatMap(k => vide && /BUTTON/.test(k) ? [[[k, false]], [[k, true]]] : [[[k, false]]]), vus = new Set(ks);   // champs vides à l'écran : aussi rempli
    for (let i = 0; i < file.length && i < 34; i++) {
      await ouvrir(nom); let ok = true; for (const [k, r] of file[i]) { ok = ok && await toucher(k, r); await page.clock.runFor(30); } if (!ok) continue;
      gestes++; const e = await etat(), lib = nom + ' › ' + file[i].map(x => x[0].split('|').slice(1).join('·')).join(' › '), d = defauts(e);
      if (d.length) pb.push(lib + ' : ' + d.join(', ')); if (e.refus) refuses.push(lib);
      if (!e.refus && file[i].length < 3) for (const k of await page.evaluate(() => __cibles().map(x => x[0]))) if (!vus.has(k) && vus.size < 34) { vus.add(k); file.push([...file[i], [k, true]]); }
    }
  }
  // ---------- 2. suppressions de tous les éléments de fiche (glisser du mobile)
  const kinds = ['notes', 'mouvements', 'sanitaire', 'echographies'].map(k => ['fiche brebis notes', k]).concat(...['belier', 'agnelle', 'agneau'].map(a => ['notes', 'mouvements', 'sanitaire'].map(k => ['fiche ' + (a === 'belier' ? 'bélier' : a), a + '-' + k])));
  for (const [ecran, kind] of kinds) {
    const f = () => page.evaluate(k => { const s = k.split('-'), I = window.__ids, l = s[1] ? (s[0] === 'belier' ? DB.beliers.find(b => b.id === I.belier) : s[0] === 'agnelle' ? DB.agnelles.find(b => b.id === I.agnelle) : findLambByEid(I.agneau)) : findSheep(I.A); deleteItem(k, l[s[1] || s[0]].length - 1); }, kind);
    await ouvrir(ecran); await f(); const e = await etat(), d = defauts(e); check(e.refus > 0, T + ' : ' + kind + ' : écriture refusée'); if (d.length) pb.push('supprimer ' + kind + ' : ' + d.join(', '));
    // 6. appareil à jour : bandeau comme avant ; 3. verrou reçu pendant qu'il est ouvert : retiré, rien d'autre ne change
    await page.evaluate(n => { __raz(); S[n](); }, ecran); await f();
    check(/supprimée? ?|Annuler/.test(await page.evaluate(() => (document.querySelector('.tri-snack') || {}).innerText || '')), T + ' : ' + kind + ' : bandeau « Annuler » sur un appareil à jour');
    const v = await page.evaluate(() => { const av = localStorage.getItem(DB_KEY); window.__bloque = true; updateHeaderSyncBadge(); return [document.querySelectorAll('.tri-snack').length, localStorage.getItem(DB_KEY) === av, JSON.stringify(DB) === av]; });
    eq(v, [0, true, true], T + ' : ' + kind + ' : verrou reçu pendant qu\'un bandeau est ouvert');
  }
  // gestes que le balai ne sait pas remplir : mouvement, soin du Carnet, animal entier, mise bas, n° officiel, lot de mouvements, régularisation, classement, adresse, conflits
  const directs = {
    'mouvement (vente)': ['add-mouvement', () => { const b = [...document.querySelectorAll('#app button')].find(x => x.textContent.trim() === 'Mort'); b.click(); document.getElementById('f-date').value = '2026-12-09'; document.getElementById('btn-save-mouvement').click(); }],
    'suppression d\'un animal': ['list', () => supprimerAnimalEntier('brebis', findSheep('simple'), 'brebis', 'La brebis', null, () => render('list'))],
    'régularisation d\'une sortie': ['bilan incoherences', () => { const b = DB.brebis.find(x => x.statut && x.statut !== 'active'); marquerReproInconnueApresSortie(b); enregistrerVerifie(() => afficherSnackAnnuler('x', () => {}), 'Régularisation', null); }],
    'classement d\'entrées': ['registre', () => { const c = DB.brebis.flatMap(x => (x.mouvements || []).filter(m => m.type === 'Entrée')); c.forEach(m => { m.motifEntree = 'inventaire'; }); saveData(DB); render('registre'); afficherSnackAnnuler('x', () => {}); }],
    'n° officiel corrigé': ['list', () => { const b = findSheep(__ids.vide), c = appliquerCorrectionEid(b, '250000078999999', liensEidDansBase(b.eid, b)); saveData(DB); afficherSnackCorrectionEid('N° officiel corrigé', c, () => render('list')); }],
    'lot de mouvements': ['inventaire', () => { const l = DB.mouvementsCollectifs.find(x => x && x.date); l.date = '2026-12-01'; saveData(DB); render('inventaire'); afficherSnackAnnuler('Lot modifié', () => {}); }],
    'soin supprimé du Carnet': ['carnet soins', () => { const b = findSheep(__ids.A), av = b.sanitaire.slice(); b.sanitaire.pop(); saveData(DB); afficherSnackSoinSupprime('Soin supprimé', av); render('sanitaire'); }],
    'mise à la traite': ['bilan incoherences', () => { const b = findSheep(__ids.A); marquerMiseTraite(b); enregistrerTraiteVerifie([b], () => afficherSnackMiseTraite([b], null), 'Mise à la traite'); }]
  };
  for (const [nom, [ecran, f]] of Object.entries(directs)) { await ouvrir(ecran); await page.evaluate(f); const e = await etat(), d = defauts(e); check(e.refus > 0, T + ' : ' + nom + ' : écriture refusée'); if (d.length) pb.push(nom + ' : ' + d.join(', ')); }
  // bips en série (sevrage, traite, pré-tri, échos, mises bas) : appareil bloqué joué dans test_ecritures_traite_tri et test_reessayer_ecrans
  // ---------- 4. formulaire : le texte tapé reste
  await ouvrir('add-note'); await page.evaluate(() => { document.getElementById('f-texte').value = 'Texte à garder'; document.getElementById('btn-save-note').click(); });
  const n = await etat(); eq([n.maj, n.mem, await page.evaluate(() => currentView + ' ' + (document.getElementById('f-texte') || {}).value)], [true, true, 'add-note Texte à garder'], T + ' : note refusée, texte gardé');
  // ---------- 5. longues opérations
  await ouvrir('paramètres sauvegarde'); const avantImport = await page.evaluate(() => { let choisi = 0; const c = document.getElementById('import-file'); c.click = () => { choisi++; }; document.getElementById('btn-import').click(); return choisi; });
  eq([avantImport, (await etat()).maj], [0, true], T + ' : import d\'une sauvegarde : arrêté avant le choix du fichier');
  await ouvrir('confirmation-nouvelle-campagne'); const b = await page.evaluate(async () => { let sauvegardes = 0; const s = sauvegardeVisibleAvantMutation; sauvegardeVisibleAvantMutation = async () => { sauvegardes++; return { ok: false, raison: 'test' }; }; const r = await executerChangementCampagne(); sauvegardeVisibleAvantMutation = s; return [r.ok, r.raison, sauvegardes]; });
  eq(b, [false, 'versionBloquee', 0], T + ' : changement de campagne : refusé avant la sauvegarde');
  if (process.env.OVILOG_DETAIL) console.log(T + ' ' + gestes + ' gestes\n' + [...new Set(refuses.map(x => x.split(' › ').pop()))].sort().join('\n'));
  await ctx.close();
  return { T, pb, refuses, gestes };
}));
await browser.close();
for (const { T, pb, refuses } of bilan) {
  check(!pb.length, T + ' : ' + pb.length + ' geste(s) en défaut sur un appareil bloqué :\n  ' + pb.slice(0, 40).join('\n  '));
  // le balai a vraiment essayé les gestes qui comptent
  const attendus = [/btn-pas-traite/, /(btn|ta)-garder/, /(btn|ta)-ecarter/, /btn-reconsiderer|ta-reconsiderer/, /btn-save-note/, /btn-save-exploitation/, /btn-save-repro/, /btn-save-seuil-cellules/, /btn-marquer-vide-def/, /pd-supprimer/, /qs-delete/, /btn-del-collectif/, /annuler·Annuler cette sortie/];
  eq(attendus.filter(r => !refuses.some(x => r.test(x))).map(String), [], T + ' : gestes jamais essayés par le balai (' + refuses.length + ' refusés)');
}
console.log('TEST_APPAREIL_BLOQUE_GESTES : TOUT VERT (' + bilan.map(b => b.T + ' : ' + b.gestes + ' gestes essayés, ' + b.refuses.length + ' écritures refusées, aucun bandeau « Annuler », aucune fausse confirmation').join(' ; ') + ')');
