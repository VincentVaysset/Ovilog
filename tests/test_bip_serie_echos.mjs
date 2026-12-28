/* 400 échos en ne touchant presque jamais « Enregistrer » (demande du propriétaire, 28/12/2026), jeu SYNTHÉTIQUE, mobile, vraie synchro (faux serveur) :
   bips rapides, re-bips (même brebis, brebis déjà passée, « Modifier »), n° inconnus, résultats incomplets, choix retirés, « Passer », « Annuler », « Reprendre »,
   écriture refusée par l'appareil (« Réessayer » ou « Laisser de côté »), réseau coupé puis revenu, fiches reçues d'un autre appareil en cours de série.
   Attendu : 0 perte, 0 double, rien d'inventé, compteurs = base = appareil = serveur = 2e appareil ; chaque incomplète rappelée à « Terminer la session ».
   Échoue avec le code d'avant (question à chaque bip, écho complète perdue si l'on passe). OVILOG_GRAINE : autre tirage. */
import { demarrerHarnais } from './lib/harnais_sync.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const h = await demarrerHarnais();
const GRAINES = process.env.OVILOG_GRAINE ? [Number(process.env.OVILOG_GRAINE)] : [11, 2027];
const MOBILE = { contexte: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } };
async function serie(graine) {
  const A = await h.ouvrir(MOBILE), mail = 'serie' + graine + '@example.fr', N = 540;
  await h.inscrire(A, mail, 'motdepasse1'); await A.page.waitForTimeout(300);
  await A.page.evaluate(N => {
    DB.campagneInitialisee = true; DB.exploitation = Object.assign(DB.exploitation || {}, { nom: 'Élevage fictif' });
    DB.brebis = Array.from({ length: N }, (_, i) => ({ id: 's' + i, eid: '2500000456' + (40001 + i), statut: 'active', createdAt: 1, dateEntree: null, echographies: [], agnelages: [], sanitaire: [], notes: [], controleLaitier: [], modesRepro: [], mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2024-01-01' }] }));
    DB.beliers = []; DB.agnelles = []; saveData(DB);
  }, N);
  await h.attendreServeur(A.uid, 'brebis', r => Object.keys(r.docs).length === N, N + ' brebis au serveur');
  const r = await A.page.evaluate(async ({ graine, N }) => {
    let x = graine; const hasard = () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; }, un = l => l[Math.floor(hasard() * l.length)];
    const eid = i => '2500000456' + (40001 + i), attendu = {}, cote = {}, n = { bips: 0, boutons: 0, auto: 0, incomplets: 0, inconnus: 0, memes: 0, dejaPassees: 0, modifs: 0, passes: 0, annules: 0, reprises: 0, refus: 0, laisses: 0, coupures: 0, recues: 0 };
    const erreurs = [], dire = t => { if (erreurs.length < 8) erreurs.push('bip ' + n.bips + ' : ' + t); };
    const q = s => document.querySelector(s), carte = () => { const m = (q('#carte-echo-brebis, [data-brebis-trouvee]') || { innerText: '' }).innerText.match(/4\d{4}/); return m ? Number(m[0]) - 40001 : -1; };
    resetEchoRapideSession(); render('echo-rapide'); q('#echo-type .tab-btn[data-val="constat"]').click(); q('#echo-comptage [data-val="exact"]').click(); q('#btn-start-echo-session').click();
    const biper = i => { n.bips++; onEidScanned(typeof i === 'number' ? eid(i) : i); };
    let cur = -1, saisie = null;   // ce que l'éleveur a choisi pour la brebis à l'écran
    const lire = () => { const a = q('.stade-opt.active'), nb = q('#nombre-agneaux-group .tab-btn.active'); return { stade: a ? a.dataset.val : null, nb: nb && !q('#nombre-agneaux-block').classList.contains('hidden') ? Number(nb.dataset.val) : null }; };
    const complet = s => !!s && (s.stade === 'Vide' || (s.stade === 'Pleine' && !!s.nb));
    const choisir = incomplet => { q('.stade-opt[data-val="' + (hasard() < 0.25 && !incomplet ? 'Vide' : 'Pleine') + '"]').click(); if (lire().stade === 'Pleine' && !incomplet) un([...document.querySelectorAll('#nombre-agneaux-group .tab-btn')]).click(); saisie = lire(); };
    const quitter = () => { if (cur < 0 || !saisie || !saisie.stade) return; if (complet(saisie)) { attendu[cur] = saisie; delete cote[cur]; n.auto++; } else { cote[cur] = saisie; n.incomplets++; } };
    const ouvrir = i => { quitter(); biper(i); if (q('#quitter-saisie')) { dire('question posée au bip'); q('#qs-quitter').click(); } if (carte() !== i) dire('brebis ' + i + ' pas ouverte'); cur = i; saisie = cote[i] && !attendu[i] ? cote[i] : null; if (saisie && JSON.stringify(lire()) !== JSON.stringify(saisie)) dire('résultat mis de côté pas revenu ' + i); if (saisie) delete cote[i]; };
    let suivante = 0, coupe = false; const vrai = Storage.prototype.setItem;
    while (suivante < N - 30) {
      if (hasard() < 0.02) { coupe = !coupe; window.__fakeReseau.coupe = coupe; n.coupures += coupe ? 1 : 0; }
      if (hasard() < 0.04) { n.recues++; window.__appliquerSynchro(() => { DB.brebis = DB.brebis.map(b => JSON.parse(JSON.stringify(b))); }); }
      const t = hasard();
      if (t < 0.05) { const i = Object.keys(attendu).map(Number), c = i.length && un(i); if (i.length && c !== cur) { ouvrir(c); n.dejaPassees++; if (!q('#btn-modifier-echo')) dire('re-bip d\'une brebis passée sans « Modifier »'); else if (hasard() < 0.5) { q('#btn-modifier-echo').click(); choisir(false); n.modifs++; } } continue; }
      if (t < 0.09) { const i = Object.keys(cote).map(Number); if (i.length) { const c = un(i); if (hasard() < 0.5) ouvrir(c); else { const b = q('[data-reprendre="s' + c + '"]'); if (!b) continue; quitter(); b.click(); cur = c; saisie = cote[c]; delete cote[c]; if (carte() !== c) dire('« Reprendre » n\'ouvre pas ' + c); } n.reprises++; choisir(false); } continue; }
      ouvrir(suivante++);
      if (hasard() < 0.06) { const nb = 1 + Math.floor(hasard() * 3); for (let k = 0; k < nb && suivante < N - 30; k++) ouvrir(suivante++); }   // bips rapides : rien choisi
      const u = hasard();
      if (u < 0.10) choisir(true); else if (u < 0.13) { const p = q('#chip-parasit'); p.click(); q('#chip-parasit').click(); } else choisir(false);
      if (hasard() < 0.08) { const avant = JSON.stringify(lire()); biper(cur); if (hasard() < 0.5) biper(cur); n.memes++; if (carte() !== cur || JSON.stringify(lire()) !== avant) dire('même brebis : la saisie a bougé'); if (JSON.stringify((DB.brebis[cur].echographies || []).length) !== (attendu[cur] ? '1' : '0')) dire('même brebis : enregistrée'); }
      if (saisie && saisie.stade && hasard() < 0.05) { const avant = JSON.stringify(lire()); biper('25000009991' + (1000 + n.bips)); n.inconnus++; if (carte() !== cur || JSON.stringify(lire()) !== avant || !q('#echo-inconnu')) dire('n° inconnu : la saisie a bougé'); }
      if (hasard() < 0.03) { q('#btn-passer-echo').click(); n.passes++; cur = -1; saisie = null; continue; }
      if (complet(saisie) && hasard() < 0.02) { q('#btn-valider-echo').click(); n.boutons++; attendu[cur] = saisie; cur = -1; saisie = null; continue; }
      if (complet(saisie) && hasard() < 0.04 && suivante < N - 30) {   // écriture refusée au bip suivant
        n.refus++; const ici = cur, apres = suivante++;
        Storage.prototype.setItem = function (k, v) { if (k === DB_KEY) throw new Error('QuotaExceededError'); return vrai.call(this, k, v); };
        biper(apres); Storage.prototype.setItem = vrai;
        if (!q('#saisie-non-enregistree') || carte() !== ici) { dire('refus : la suivante s\'est ouverte, ou une question a arrêté la série'); break; } if ((DB.brebis[ici].echographies || []).length) dire('refus : écho restée en mémoire');
        if (hasard() < 0.6) { q('#sne-reessayer').click(); attendu[ici] = saisie; n.auto++; if (carte() !== apres) dire('« Réessayer » n\'ouvre pas la suivante'); cur = apres; saisie = null; }
        else { n.laisses++; q('#sne-laisser').click(); if (!q('#echo-non-prise') || !q('#echo-non-prise').innerText.includes(String(40001 + apres))) dire('brebis pas prise pas dite'); ouvrir(apres); }
        choisir(false); continue;
      }
      if (complet(saisie) && hasard() < 0.05 && !attendu[cur] && suivante < N - 30) { const c = cur, s = saisie; ouvrir(suivante++); q('#echo-auto-annuler').click(); n.annules++; delete attendu[c]; cote[c] = s; n.auto--; if (carte() !== cur) dire('Annuler change de brebis'); choisir(false); }
      if (n.bips % 25 === 0) await new Promise(f => setTimeout(f, 5));
    }
    // « Terminer la session » : tout ce qui manque est rappelé, une fois chacun
    const ouverte = cur >= 0 && saisie && saisie.stade ? 1 : 0; q('#btn-fin-session-echo').click();
    const rappel = q('#fse-incompletes') ? q('#fse-incompletes').querySelectorAll('li').length : 0, attendus = Object.keys(cote).length + ouverte;
    if (rappel !== attendus) dire('fin de séance : ' + rappel + ' rappelées, ' + attendus + ' à reprendre');
    for (let g = 0; g < 200 && q('#fse-reprendre'); g++) { q('#fse-reprendre').click(); cur = carte(); saisie = lire(); if (!complet(saisie)) choisir(false); saisie = lire(); q('#btn-valider-echo').click(); attendu[cur] = saisie; delete cote[cur]; q('#btn-fin-session-echo').click(); }
    const compteurs = compteursSeanceEcho(); window.__fakeReseau.coupe = false;
    const verif = brebis => { const f = []; brebis.forEach(b => { const i = Number(b.eid.slice(-5)) - 40001, e = b.echographies || [], a = attendu[i]; if (e.length !== (a ? 1 : 0)) f.push(b.eid.slice(-5) + ' : ' + e.length + ' écho(s), attendu ' + (a ? 1 : 0)); else if (a && (e[0].stade !== a.stade || (e[0].nombreAgneaux || null) !== a.nb)) f.push(b.eid.slice(-5) + ' : mauvais résultat'); }); return f; };
    const v = Object.values(attendu);
    return { erreurs, n, attendu, compteurs: [compteurs.pleines, compteurs.vides], reel: [v.filter(a => a.stade === 'Pleine').length, v.filter(a => a.stade === 'Vide').length], base: verif(DB.brebis), stockage: verif(JSON.parse(localStorage.getItem(DB_KEY)).brebis), nb: DB.brebis.length };
  }, { graine, N });
  const dit = ' (tirage ' + graine + ')';
  check(!r.erreurs.length, 'série' + dit + ' :\n  ' + r.erreurs.join('\n  '));
  check(!r.base.length && !r.stockage.length && r.nb === N, 'pertes, doubles ou inventions' + dit + ' : ' + JSON.stringify([r.base.slice(0, 6), r.stockage.slice(0, 6), r.nb]));
  check(JSON.stringify(r.compteurs) === JSON.stringify(r.reel), 'compteurs' + dit + ' ' + JSON.stringify(r.compteurs) + ' ≠ ' + JSON.stringify(r.reel));
  const total = Object.keys(r.attendu).length; check(total >= 400 && r.n.auto > 330 && r.n.incomplets > 15 && r.n.inconnus > 5 && r.n.refus > 3 && r.n.annules > 3 && r.n.coupures > 1 && r.n.boutons < 30, 'scénario trop pauvre' + dit + ' ' + JSON.stringify(r.n));
  // serveur puis 2e appareil
  const faux = docs => Object.values(docs).filter(d => { const a = r.attendu[Number(d.eid.slice(-5)) - 40001], e = d.echographies || []; return e.length !== (a ? 1 : 0) || (a && (e[0].stade !== a.stade || (e[0].nombreAgneaux || null) !== a.nb)); }).map(d => d.eid.slice(-5));
  let f = null; for (let k = 0; k < 150; k++) { f = faux((await h.fiches(A.uid, 'brebis')).docs); if (!f.length) break; await h.dormir(200); }
  check(!f.length, 'serveur' + dit + ' : ' + f.length + ' fiches différentes ' + f.slice(0, 6));
  const B = await h.ouvrir(MOBILE); await h.connecter(B, mail, 'motdepasse1'); await h.attendre(B, N => DB.brebis.length === N, { label: '2e appareil', arg: N });
  const g = faux(await B.page.evaluate(() => DB.brebis)); check(!g.length, '2e appareil' + dit + ' : ' + g.slice(0, 6));
  check(!A.erreurs.length && !B.erreurs.length, 'erreurs JavaScript : ' + A.erreurs.concat(B.erreurs).join(' | '));
  console.log('tirage ' + graine + ' : ' + total + ' échos enregistrées, ' + JSON.stringify(r.n));
  await A.ctx.close(); await B.ctx.close();
}
try { for (const g of GRAINES) await serie(g); console.log('test_bip_serie_echos : OK (0 perte, 0 double)'); } finally { await h.fin(); }
