/* Changement de campagne pendant qu'un autre appareil est HORS RÉSEAU (lot 2, 27/12) : ce qu'il a saisi sur ses agnelles, devenues brebis entre-temps,
   ne se perd plus. Deux appareils, deux retours (l'appli restée ouverte ; l'appli fermée puis rouverte). Vérifie sur les deux appareils ET le serveur :
   soin, note et lot de repro reportés sur la brebis une seule fois ; vente datée d'avant la nouvelle campagne = sortie d'agnelle, jamais comptée dans la
   nouvelle campagne (sorties, mortalité, effectif, renouvellement) ; mort le jour même = sortie de la brebis, une fois ; agnelle gardée au tri ou achetée hors
   réseau = brebis comme les autres (sortie « Mise à jour inventaire » de l'agneau retirée) ; n°, parents, soin modifié, agnelle retirée des gardées = « à
   vérifier », rien d'écrit ; Synthèse figée jamais touchée ; appareil pas concerné : aucun message. Échoue avec le code d'avant (soin perdu).
   Faux serveur local, comptes jetables, aucune donnée réelle. SCENARIO=ouverte|fermee pour n'en jouer qu'un. */
import { demarrerHarnais } from './lib/harnais_sync.mjs';
const h = await demarrerHarnais();
const { check } = h, MDP = 'AuditTest12345!';
const E = n => '250000045670' + String(n).padStart(3, '0');
async function jouer(scenario) {
  const mail = 'bascule-' + scenario + '-' + Date.now() + '@ovilog-audit-jetable.test';
  const A = await h.ouvrir({ desktop: true });
  await h.inscrire(A, mail, MDP);
  await h.attendre(A, () => window.OvilogSync.getState().loggedIn, { label: 'A connecté' });
  await A.page.evaluate(() => {
    const E = n => '250000045670' + String(n).padStart(3, '0'), jour = jourAujourdhuiISO(), an = Number(jour.slice(0, 4)), ilYA = n => addDaysToDateStr(jour, -n);
    const C = an - 1;                                   // campagne qui se termine
    const agneau = (n, tri) => Object.assign({ sexe: 'Femelle', eid: E(n), sanitaire: [], mouvements: [{ type: 'Entrée', cause: 'Naissance', date: ilYA(200) }] }, tri ? { triStatut: tri } : {});
    const mere = (n, lambs) => ({ id: 'm' + n, eid: E(n), statut: 'active', createdAt: 1, echographies: [], sanitaire: [], notes: [], controleLaitier: [], mouvements: [{ type: 'Entrée', cause: 'Achat', date: ilYA(900) }],
      agnelages: lambs.length ? [{ date: ilYA(200), campagne: C, codeRepro: 'MN', lambs }] : [] });
    const agn = n => ({ id: 'a' + n, eid: E(n), origine: 'née', motherEid: E(1), dateEntree: ilYA(100), notes: [], sanitaire: [{ type: 'Vaccin', produit: 'Vaccin X', date: ilYA(90) }],
      mouvements: [{ type: 'Naissance', cause: null, date: ilYA(200) }, { type: 'Entrée', cause: 'Tri (renouvellement)', date: ilYA(100) }] });
    DB.campagneDebut = C; DB.campagneInitialisee = true; DB.campagneDateDemarrage = ilYA(360);
    DB.exploitation = Object.assign(DB.exploitation || {}, { nom: 'GAEC du Test', indicatifMarquage: '000456' });
    DB.acheteurs = ['Acheteur C'];
    DB.brebis = [mere(1, [101, 102, 103, 104, 105, 106, 107, 109].map(n => agneau(n, 'gardée')).concat([agneau(108), agneau(110)])), mere(2, []), mere(3, [])];
    DB.beliers = []; DB.agnelles = [101, 102, 103, 104, 105, 106, 107, 109].map(agn);
    saveData(DB);
  });
  const uid = A.uid;
  await h.attendreServeur(uid, 'agnelles', r => Object.keys(r.docs).length === 8, '8 agnelles sur le serveur');
  await h.attendreCalme(uid);
  let B = await h.ouvrir();
  await h.connecter(B, mail, MDP);
  await h.attendre(B, () => DB.agnelles.length === 8 && DB.brebis.length === 3, { timeout: 30000, label: 'B a tout reçu' });
  await h.attendreCalme(uid);

  // ---- B hors réseau : saisies sur les agnelles
  await h.reseau(B, { coupe: true });
  const mvts = await B.page.evaluate(() => {
    const E = n => '250000045670' + String(n).padStart(3, '0'), jour = jourAujourdhuiISO(), ag = n => DB.agnelles.find(a => a.eid === E(n)), hier = addDaysToDateStr(jour, -3);
    ag(101).sanitaire.push({ type: 'Traitement', produit: 'Produit hors réseau', date: jour, dureeJours: 1 });
    ag(101).notes = [{ date: jour, texte: 'Note hors réseau' }];
    CATEGORIE_ANIMAL_CONFIG.agnelles.applySortie(ag(102), 'Vente', null, 'Acheteur C', hier, null);
    CATEGORIE_ANIMAL_CONFIG.agnelles.applySortie(ag(103), 'Mort', 'Accident', null, jour, null);
    ag(104).pere = 'FR 000012 34567';
    ag(105).sanitaire[0].dose = '4 cc';
    CATEGORIE_ANIMAL_CONFIG.agnelles.applySortie(ag(109), 'Mort', 'Maladie', null, hier, null);
    revenirSurTriAgnelle(ag(106));
    // gardée au tri hors réseau, avec un soin ; achetée et créée hors réseau
    const m = DB.brebis.find(b => b.eid === E(1)), a = m.agnelages[0], l = a.lambs.find(x => x.eid === E(108));
    const g = garderAgnelleTri({ lamb: l, motherEid: m.eid, date: a.date });
    g.sanitaire.push({ type: 'Traitement', produit: 'Soin de la gardée', date: jour });
    creerAgnelleImport({ eidVal: '250000001281111', origine: 'Achetée', pereVal: '', mereVal: '', motifReponse: 'achat' }, { dateParsee: addDaysToDateStr(jour, -10) });
    saveData(DB);
    return { jour, hier };
  });

  // ---- A change de campagne
  const r = await A.page.evaluate(async () => { const x = await executerChangementCampagne(null); return { ok: x.ok, raison: x.raison || x.message, n: DB.brebis.length, inv: DB.brebis.find(b => b.id === 'm1').agnelages[0].lambs.filter(l => l.statutFinal === 'inventaire').length, figee: JSON.stringify(DB.synthesesCampagne) }; });
  check(r.ok && r.n === 11 && r.inv === 2, scenario + ' : changement de campagne sur A : 8 agnelles passées brebis, 2 agneaux sans devenir en inventaire : ' + JSON.stringify(r).slice(0, 300));
  await h.attendreCalme(uid, 2500);

  // ---- B revient
  if (scenario === 'fermee') {
    await B.page.close();
    const page = await B.ctx.newPage();
    B.erreurs = [];
    page.on('pageerror', e => B.erreurs.push(e.message)); page.on('dialog', d => { B.dialogues.push(d.message()); d.accept(); });
    await page.addInitScript(() => { window.__fakeReseau = {}; });
    const { readFileSync } = await import('fs'); const { LIB_DIR, URL_APP } = await import('./lib/config.mjs');
    const bundle = readFileSync(LIB_DIR + '/fake_firebase_bundle.mjs', 'utf8').replace('__FAKE_FIREBASE_PORT__', String(h.port));
    await page.route('**/vendor/firebase.bundle.js', x => x.fulfill({ status: 200, contentType: 'application/javascript', body: bundle }));
    await page.goto(URL_APP, { waitUntil: 'load' });
    B.page = page;
    await h.dormir(800);
    if (!(await page.evaluate(() => window.OvilogSync.getState().loggedIn))) await h.connecter(Object.assign(B, { rechargements: undefined }), mail, MDP);
  } else await h.reseau(B, { coupe: false });
  await h.attendre(B, C => DB.campagneDebut === C, { arg: Number(mvts.jour.slice(0, 4)), timeout: 30000, label: 'B reçoit la nouvelle campagne' });
  await h.dormir(8000);
  await h.attendreCalme(uid, 3000);

  const lire = d => d.page.evaluate(() => {
    const E = n => '250000045670' + String(n).padStart(3, '0'), f = e => DB.brebis.filter(b => b.eid === e), reg = e => (DB.registre.agnelles || {})[e] || {}, un = n => f(E(n))[0] || {};
    const soins = (b, p) => (b.sanitaire || []).filter(s => s.produit === p).length, sorties = l => (l || []).filter(m => estTypeSortie(m.type)).map(m => m.type + ' ' + m.date).join();
    const mv = bilanReproductionCampagne(DB.campagneDebut).mouvements.brebis.total, B0 = baseSortiesBrebisCampagne(), lamb = DB.brebis.find(b => b.id === 'm1').agnelages[0].lambs, L = n => lamb.find(x => x.eid === E(n));
    return { campagne: DB.campagneDebut, agnelles: DB.agnelles.length, fiches: DB.brebis.length, uniques: new Set(DB.brebis.map(b => b.eid)).size, presentes: animauxPresents('brebis').length,
      soin: soins(un(101), 'Produit hors réseau'), vaccin: soins(un(101), 'Vaccin X'), notes: (un(101).notes || []).map(n => n.texte).join(),
      vendueFiche: f(E(102)).length, vendueReg: sorties(reg(E(102)).mouvements), vendueSoins: (reg(E(102)).sanitaire || []).length,
      morteHier: [f(E(109)).length, sorties(reg(E(109)).mouvements)].join('/'), morteStatut: un(103).statut, morteMv: sorties(un(103).mouvements), morteReg: sorties(reg(E(103)).mouvements), morteVaccin: soins(un(103), 'Vaccin X'),
      pere: un(104).pere, dose: ((un(105).sanitaire || [])[0] || {}).dose || null, retiree: f(E(106)).length,
      gardee: [f(E(108)).length, un(108).statut, soins(un(108), 'Soin de la gardée'), (un(108).mouvements || []).length].join('/'), lamb108: [L(108).triStatut, L(108).statutFinal || null, sorties(L(108).mouvements)].join('/'), lamb110: L(110).statutFinal,
      inventaire: DB.mouvementsCollectifs.filter(m => m.type === 'Mise à jour inventaire').map(m => m.membres.length).join(), achetee: f('250000001281111').map(b => b.statut).join(),
      sorties: mv.sorties.total, mortes: mv.sorties.mortes, ventes: mv.sorties.ventes, renouv: mv.entrees.renouvellement, effectifDebut: B0.effectif, base: B0.base, mortalite: mortaliteBrebisCampagne().mortes,
      figee: JSON.stringify(DB.synthesesCampagne), conflits: OvilogSync.conflits().length };
  });
  const VEUT = { agnelles: 0, fiches: 11, uniques: 11, presentes: 10, soin: 1, vaccin: 1, notes: 'Note hors réseau', vendueFiche: 0, vendueReg: 'Vente ' + mvts.hier, vendueSoins: 1, morteHier: '0/Mort ' + mvts.hier,
    morteStatut: 'morte', morteMv: 'Mort ' + mvts.jour, morteReg: '', morteVaccin: 1, pere: '', dose: null, retiree: 1, gardee: '1/active/1/1', lamb108: 'gardée//', lamb110: 'inventaire', inventaire: '1', achetee: 'active',
    sorties: 1, mortes: 1, ventes: 0, renouv: 8, effectifDebut: 11, base: 11, mortalite: 1, figee: r.figee, conflits: 0 };
  for (const [nom, d] of [['téléphone', B], ['PC', A]]) {
    const x = await lire(d);
    const ecarts = Object.keys(VEUT).filter(k => JSON.stringify(x[k]) !== JSON.stringify(VEUT[k])).map(k => k + ' : ' + JSON.stringify(x[k]).slice(0, 80) + ' au lieu de ' + JSON.stringify(VEUT[k]).slice(0, 80));
    check(!ecarts.length, scenario + ', ' + nom + ' : ' + ecarts.join(' ; '));
  }
  // serveur : mêmes fiches que les appareils
  const srv = (await h.fiches(uid, 'brebis')).docs, cote = Object.values(srv);
  check(cote.length === 11 && Object.keys((await h.serveur(uid, 'agnelles')).docs).length === 0, scenario + ', serveur : 11 brebis, 0 agnelle (' + cote.length + ')');
  check(cote.find(b => b.eid === E(101)).sanitaire.filter(s => s.produit === 'Produit hors réseau').length === 1, scenario + ', serveur : le soin est sur la brebis');

  // à vérifier et reportées, sur le téléphone ; rien sur le PC
  const v = await B.page.evaluate(async () => { document.querySelectorAll('.sheet-overlay').forEach(x => x.remove()); render('home'); const p = document.getElementById('pastille-saisies-bascule'); const t = p && p.textContent, toast = (document.getElementById('app-toast') || {}).textContent || ''; if (p) p.click(); return { t, toast, nb: await OvilogSync.nbAppareilsCompte(), vue: currentView, S: DB.saisiesBascule, ecran: document.getElementById('app').innerText }; });
  check(v.vue === 'saisies-bascule' && /3 saisies à vérifier/.test(v.t), scenario + ' : pastille « 3 saisies à vérifier » : ' + v.t + ' · ' + JSON.stringify(v.S.verif).slice(0, 600));
  check(v.S.verif.map(x => x.type).sort().join() === 'champ,modif,retiree' && v.S.attente.length === 0, scenario + ' : père, soin modifié, agnelle retirée des gardées : ' + v.S.verif.map(x => x.type));
  check(/FR 000012 34567/.test(v.ecran) && /4 cc/.test(v.ecran) && !/figée|Reportées|EID/.test(v.ecran) && /saisies hors réseau sont reprises/.test(v.toast) && v.nb === 2, scenario + ' : écran clair : ' + v.ecran.slice(0, 900));
  check(await A.page.evaluate(() => { render('home'); return !document.getElementById('pastille-saisies-bascule'); }), scenario + ' : PC, aucun message');
  // « C'est vu » : la saisie vue ne revient pas après une nouvelle réception
  const reste = await B.page.evaluate(async () => { let n = 0; while (document.querySelector('.sb-vu') && n++ < 40) document.querySelector('.sb-vu').click(); reconcilierSaisiesBascule(); render('home'); return [n, !!document.getElementById('pastille-saisies-bascule')]; });
  check(!reste[1] && reste[0] >= 3, scenario + ' : tout vu, plus de pastille : ' + reste);
  const n0 = (await h.journal(uid)).length; await h.dormir(3000);
  check((await h.journal(uid)).length === n0, scenario + ' : au repos, plus aucune écriture');
  check(!A.erreurs.length && !B.erreurs.length, scenario + ' : aucune erreur : ' + A.erreurs.concat(B.erreurs).join(' | '));
  await A.ctx.close(); await B.ctx.close(); h.appareils = h.appareils.filter(d => d !== A && d !== B);
  console.log('OK ' + scenario);
}
for (const s of ['ouverte', 'fermee']) if (!process.env.SCENARIO || process.env.SCENARIO === s) await jouer(s);
await h.fin();
console.log('test_bascule_hors_reseau : OK');
