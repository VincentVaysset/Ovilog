/* Reports après un changement de campagne fait ailleurs (lot 2), cas limites joués directement dans la page, PC et mobile : rejoués deux fois = même
   résultat (jamais de doublon) ; brebis introuvable = gardée et montrée après une minute ; vente d'avant la campagne mais brebis qui a des saisies depuis =
   à vérifier, rien d'écrit ; même vente entre le début réglé et le jour du changement ; agnelle gardée sur les DEUX appareils = une seule brebis ;
   agnelle achetée après le changement = reste agnelle ; n° déjà porté = à vérifier ; saisie reçue d'un autre appareil pendant l'opération = gardée ;
   écran « Vérifier avant de valider » : rappel d'ouvrir les autres appareils. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
const b = await chromium.launch(LAUNCH);
const check = (c, m) => { if (!c) throw new Error('FAIL: ' + m); };
for (const bureau of [true, false]) {
  const p = await (await b.newContext({ viewport: bureau ? { width: 1400, height: 900 } : { width: 390, height: 844 } })).newPage();
  const err = []; p.on('pageerror', e => err.push(e.message)); p.on('dialog', d => d.accept());
  await p.addInitScript(d => { if (d) window.electronAPI = { isDesktop: true, version: '1.0.test' }; }, bureau);
  await p.goto(URL_APP, { waitUntil: 'load' }); await p.waitForTimeout(200);
  const r = await p.evaluate(async () => {
    const E = n => '250000045670' + String(n).padStart(3, '0'), J = '2026-10-20', out = {};
    const mvE = { id: 'p', type: 'Entrée', cause: 'Renouvellement (agnelle devenue brebis)', date: J };
    const brebis = (n, x) => Object.assign({ id: 'b' + n, eid: E(n), statut: 'active', createdAt: 1, echographies: [], agnelages: [], sanitaire: [], notes: [], modesRepro: [], controleLaitier: [], mouvements: [Object.assign({}, mvE, { id: 'p' + n })] }, x || {});
    const agn = (n, x) => Object.assign({ id: 'a' + n, eid: E(n), origine: 'née', dateEntree: '2026-05-01', sanitaire: [], mouvements: [{ id: 't' + n, type: 'Entrée', cause: 'Tri (renouvellement)', date: '2026-05-01' }] }, x || {});
    const B = window.saisiesBasculeSync;
    DB.campagneDebut = 2026; DB.campagneInitialisee = true; DB.campagneDateDemarrage = J; DB.registre = { brebis: {}, beliers: {}, agnelles: {} };
    const vente = d => ({ id: 'v' + d, type: 'Vente', cause: null, acheteur: 'Acheteur C', date: d });
    const lamb = { id: 'l7', sexe: 'Femelle', eid: E(7), triStatut: 'gardée', sanitaire: [], mouvements: [] };
    DB.brebis = [brebis(1), brebis(2), brebis(3, { echographies: [{ id: 'e', date: '2026-10-25', type: 'constat', resultat: 'Pleine', campagne: 2026 }] }), brebis(4), brebis(7),
      brebis(50, { mouvements: [{ id: 'z', type: 'Entrée', cause: 'Achat', date: '2020-01-01' }], agnelages: [{ id: 'mb', date: '2025-11-01', campagne: 2025, lambs: [lamb] }] })];
    DB.agnelles = [agn(7, { id: 'a7bis', campagneSaisie: 2025, sanitaire: [{ id: 's7', type: 'Traitement', produit: 'X7', date: '2026-10-19' }] }),
      agn(8, { campagneSaisie: 2025, origine: 'achetée', dateEntree: '2026-11-02', mouvements: [{ id: 't8', type: 'Entrée', cause: 'Achat', date: '2026-11-02' }] }),
      agn(50, { id: 'a50', campagneSaisie: 2025 })];
    noterAgnelleIci('a7bis'); noterAgnelleIci('a8'); noterAgnelleIci('a50');
    // 1 : soin ajouté ; 2 : vente entre le 1er octobre réglé et le changement (20/10) ; 3 : vente ancienne mais écho depuis ; 9 : introuvable
    B.noterAgnelleDisparue('a1', agn(1), agn(1, { sanitaire: [{ id: 's1', type: 'Vaccin', produit: 'V', date: '2026-10-21' }] }));
    B.noterAgnelleDisparue('a4', agn(4), agn(4));                        // rien de neuf : rien noté
    out.attente0 = DB.saisiesBascule.attente.length;
    [[2, '2026-10-05'], [3, '2026-10-05']].forEach(([n, d]) => { DB.registre.agnelles[E(n)] = { sanitaire: [], agnelages: [], echographies: [], controleLaitier: [], modesRepro: [], mouvements: [agn(n).mouvements[0], vente(d)] }; B.agnellesRetireesIci.set(E(n), Date.now() - 10000); });
    B.noterAgnelleDisparue('a9', agn(9), agn(9, { notes: [{ id: 'n9', date: J, texte: 'Perdue ?' }] }));
    const etat = () => ({ brebis: DB.brebis.map(x => x.id).sort().join(), agn: DB.agnelles.map(a => a.id + ':' + a.campagneSaisie).join(), s1: DB.brebis.find(x => x.id === 'b1').sanitaire.length, s7: DB.brebis.find(x => x.id === 'b7').sanitaire.length,
      st3: DB.brebis.find(x => x.id === 'b3').statut, reg2: DB.registre.agnelles[E(2)].mouvements.map(m => m.type).join(), attente: DB.saisiesBascule.attente.map(x => x.id).join(), faits: DB.saisiesBascule.faits.length, verif: DB.saisiesBascule.verif.map(x => x.type).sort().join() });
    reconcilierSaisiesBascule(); reconcilierSaisiesBascule(); out.un = etat();
    reconcilierSaisiesBascule(); out.deux = etat();
    const mv = bilanReproductionCampagne(2026).mouvements.brebis.total; out.bilan = [mv.sorties.total, mv.entrees.renouvellement, baseSortiesBrebisCampagne().effectif].join();
    out.visible0 = nbSaisiesBascule(); DB.saisiesBascule.attente[0].le -= 120000; out.visible1 = nbSaisiesBascule();
    document.querySelectorAll('.sheet-overlay').forEach(x => x.remove());
    render('saisies-bascule'); out.ecran = document.getElementById('app').innerText; out.deborde = document.documentElement.scrollWidth > innerWidth + 1;
    // « C'est vu » : la carte part, la saisie reste archivée sur l'appareil ; Annuler remet tout comme avant ; la fiche n'est jamais touchée
    const S = () => JSON.stringify([DB.saisiesBascule.verif, DB.saisiesBascule.attente, DB.saisiesBascule.faits, DB.saisiesBascule.vus, DB.saisiesBascule.archives]), fiches = JSON.stringify([DB.brebis, DB.agnelles]);
    out.boutons = [...new Set([...document.querySelectorAll('#app .card .btn')].map(b => b.textContent))].sort().join('|'); out.vu = [];
    for (const sorte of ['attente', 'verif']) {
      const avant = S(), nb = document.querySelectorAll('.sb-vu').length, b = document.querySelector('.sb-vu[data-sorte="' + sorte + '"]'), texte = JSON.stringify(sorte === 'attente' ? DB.saisiesBascule.attente[0].loc : DB.saisiesBascule.verif[0].texte);
      b.click(); const parti = document.querySelectorAll('.sb-vu').length === nb - 1, garde = JSON.stringify(JSON.parse(localStorage.getItem(DB_KEY)).saisiesBascule.archives).includes(texte);
      const sn = document.getElementById('sup-snack-annuler'); if (sn) sn.click();
      out.vu.push([sorte, parti, garde, !!sn, S() === avant, document.querySelectorAll('.sb-vu').length === nb, JSON.stringify([DB.brebis, DB.agnelles]) === fiches].join());
    }
    // saisie d'un autre appareil reçue pendant l'opération (copie de la bascule)
    agnellesDeLaBascule = new Map([['a4', agn(4)]]);
    B.noterAgnelleDisparue('a4', B.copieBascule('a4'), agn(4, { notes: [{ id: 'n4', date: J, texte: 'Pendant' }] })); reconcilierSaisiesBascule();
    out.notes4 = (DB.brebis.find(x => x.id === 'b4').notes || []).length;
    // statut « inventaire » revenu seul sur l'agneau d'une gardée (ordre d'arrivée des fiches) : remis ; la sortie voulue d'un autre agneau reste
    lamb.statutFinal = 'inventaire'; reconcilierSaisiesBascule(); out.seul = DB.brebis.find(x => x.id === 'b50').agnelages[0].lambs[0].statutFinal || null;
    out.rappel = []; for (const n of [0, 1, 2, null]) { (window.OvilogSync = window.OvilogSync || {}).nbAppareilsCompte = async () => n; render('confirmation-nouvelle-campagne'); await new Promise(r => setTimeout(r, 20)); out.rappel.push(document.getElementById('carte-autres-appareils').getClientRects().length); }
    // saisies reprises : un bandeau, une fois, et plus rien ; jamais pendant une saisie (dit au prochain Accueil)
    DB.saisiesBascule = null; render('home'); const toast = () => (document.querySelector('#app-toast.show') || {}).textContent || '', cacher = () => { const t = document.getElementById('app-toast'); if (t) t.classList.remove('show'); };
    cacher(); noterFaitBascule(E(1), 'soin repris'); noterFaitBascule(E(1), 'note reprise'); noterFaitBascule(E(3), 'sortie reprise'); currentView = 'add-note'; annoncerSaisiesReprises(); out.toast = [toast()];
    render('home'); out.toast.push(toast(), !!document.getElementById('pastille-saisies-bascule'), DB.saisiesBascule.faits.length); cacher(); render('home'); out.toast.push(toast());
    return out;
  });
  const nom = bureau ? 'PC' : 'mobile';
  check(r.attente0 === 1, nom + ' : fiche sans rien de neuf, rien noté');
  check(JSON.stringify(r.un) === JSON.stringify(r.deux), nom + ' : rejoué = identique : ' + JSON.stringify([r.un, r.deux]));
  check(r.un.brebis === 'b1,b3,b4,b50,b7' && r.un.reg2 === 'Entrée,Vente', nom + ' : vente du 05/10 (avant le changement du 20/10) = sortie d\'agnelle : ' + JSON.stringify(r.un));
  check(r.un.s1 === 1 && r.un.s7 === 1 && r.un.st3 === 'active', nom + ' : soin reporté, gardée deux fois = une brebis avec ce soin, brebis avec écho gardée : ' + JSON.stringify(r.un));
  check(r.un.agn === 'a8:2026,a50:2026' && r.un.attente === 'a9' && r.un.verif === 'conflit,sortie', nom + ' : achetée après = reste agnelle ; n° déjà porté et vente contredite à vérifier : ' + JSON.stringify(r.un));
  check(r.bilan === '0,4,5', nom + ' : bilan de la nouvelle campagne, 0 sortie, 4 agnelles renouvelées, 5 brebis au début : ' + r.bilan);
  check(r.visible0 === 2 && r.visible1 === 3 && /n'existe plus dans le troupeau/.test(r.ecran) && /Perdue \?/.test(r.ecran) && !r.deborde, nom + ' : introuvable montrée après une minute : ' + r.ecran);
  check(r.vu.join(' ; ') === 'attente,true,true,true,true,true,true ; verif,true,true,true,true,true,true', nom + ' : « C\'est vu » : carte retirée, saisie archivée, Annuler exact, fiche jamais touchée : ' + r.vu.join(' ; '));
  check(!/Prendre|Garder la fiche/.test(r.boutons) && /C'est vu/.test(r.boutons) && /Voir la fiche/.test(r.boutons), nom + ' : seulement « Voir la fiche » et « C\'est vu » : ' + r.boutons);
  check(r.notes4 === 1, nom + ' : note arrivée pendant l\'opération gardée');
  check(r.seul === null, nom + ' : statut « inventaire » resté seul retiré');
  check(r.rappel.map(Boolean).join() === 'false,false,true,true', nom + ' : « Vos autres appareils » seulement s\'il y en a plusieurs (ou nombre inconnu) : ' + r.rappel);
  check(JSON.stringify(r.toast) === JSON.stringify(['', 'Vos saisies hors réseau sont reprises (2 animaux).', false, 0, '']), nom + ' : saisies reprises = un bandeau, ni pastille ni carte : ' + JSON.stringify(r.toast));
  check(!/Reportées|Tout est vu|Synthèse/.test(r.ecran), nom + ' : écran = seulement ce qui reste à vérifier : ' + r.ecran);
  check(!err.length, nom + ' : ' + err.join(' | '));
  await p.context().close();
}
await b.close();
console.log('test_bascule_reports : OK');
