/* Âge AFFICHÉ (règle du propriétaire, 24/12, remplace « l'âge avance au 1er janvier » du 12/11) : campagne en cours moins campagne de naissance (millésime
   de la boucle), la même pour toutes, dès le changement de campagne ; jamais d'après la date de naissance. PC et mobile. Échoue avec l'ancien code.
   1. valeurs, à quatre dates et après le changement de campagne ; agneaux toujours en jours puis en mois ; « Âge estimé » d'un n° tapé ;
   2. GARANTIE : aucun impact sur les tris, filtres, groupes et chiffres — l'ancienne règle est remise dans la page, tout doit sortir identique ;
   3. l'âge de la mère n'est plus dans la généalogie (fiche, PDF, tri mobile), ses jours de traite restent, sous elle. Jeu synthétique. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const browser = await chromium.launch(LAUNCH), erreurs = [];
const jeu = () => {
  DB = migrateData({}); saveData = () => true; DB.campagneDebut = 2026; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true;
  DB.exploitation = Object.assign(DB.exploitation || {}, { indicatifMarquage: '000456' }); DB.registre = { brebis: {}, beliers: {}, agnelles: {} };
  const f = (id, n, o) => Object.assign({ id, eid: '2500000456' + n, statut: 'active', createdAt: Date.parse('2022-01-01'), dateEntree: '2022-01-01', echographies: [], agnelages: [], sanitaire: [], notes: [], controleLaitier: [], modesRepro: [], mouvements: [{ id: 'e' + id, type: 'Entrée', cause: 'Achat', date: '2022-01-01' }] }, o || {});
  const neuve = { createdAt: Date.parse('2026-10-10'), dateEntree: '2026-10-10', mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2026-10-10' }] };
  DB.brebis = [];
  for (let i = 0; i < 40; i++) DB.brebis.push(f('b' + i, [3, 6, 0, 5, 2, 4, 1, 9][i % 8] + String(1000 + ((i * 37) % 97)), i % 3 ? { numeroCourtTravailSieol: String(100 + ((i * 53) % 89)) } : {}));
  DB.brebis[0].mouvements.unshift({ type: 'Naissance', date: '2022-11-20' });                                  // date connue : aucun effet sur l'âge
  DB.brebis.push(f('n1', '71500', Object.assign({ numeroCourtTravailSieol: '150' }, neuve)), f('n2', '71501', neuve));     // achats de l'année, boucle 7, à côté de boucles 6
  DB.brebis[3].agnelages = [{ id: 'a', date: '2026-11-05', campagne: 2026, codeRepro: 'IA', lambs: [{ id: 'l1', sexe: 'Femelle', eid: '250000045671001', triStatut: 'gardée', mouvements: [] }, { id: 'l2', sexe: 'Mâle', eid: '250000045671002', mouvements: [] }, { id: 'l3', sexe: 'Femelle', eid: '250000045671003', mouvements: [] }] }];
  DB.brebis[9].statut = 'morte'; DB.brebis[9].mouvements.push({ type: 'Mort', date: '2026-11-02' }); DB.brebis[12].echographies = [{ id: 'ec', date: '2026-10-15', campagne: 2026, stade: 'Vide' }];
  DB.beliers = ['31001', '61002', '71003', '51004'].map((n, i) => f('r' + i, n, Object.assign({ statut: 'actif' }, n[0] === '7' ? neuve : {})));
  DB.agnelles = [f('g1', '71001', Object.assign({}, neuve, { origine: 'née', motherEid: DB.brebis[3].eid, mouvements: [{ type: 'Naissance', date: '2026-11-05' }] })), f('g2', '71009', Object.assign({}, neuve, { origine: 'achetée' }))];
  DB.bilanLactation = [{ id: 'bl', eid: DB.brebis[3].eid, campagne: 2025, lactTotale: 312, classeParQuart: 1, dureeTraite: 210 }];
  DB.lots = [{ id: 'lot1', nom: 'Lot 1', type: 'recherche', cible: 'Brebis', dateCreation: '2026-10-10', membres: DB.brebis.filter((x, i) => i % 2).map(x => x.eid) }];
};
const ouvrir = async (pc, jour) => {
  const ctx = await browser.newContext({ viewport: pc ? { width: 1400, height: 950 } : { width: 390, height: 844 } });
  if (pc) await ctx.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
  const page = await ctx.newPage(); await page.clock.setFixedTime(new Date(jour + 'T09:00:00'));
  page.on('pageerror', e => erreurs.push(e.message)); page.on('dialog', d => d.accept());
  await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300); await page.evaluate(jeu); return page;
};
const E = n => '2500000456' + n;

// ================================================================ 1. valeurs : la même toute la campagne
for (const jour of ['2026-10-20', '2026-12-24', '2027-01-05', '2027-08-15']) {
  const page = await ouvrir(true, jour);
  eq(await page.evaluate(() => [DB.brebis[0], DB.brebis[8], DB.brebis[1], DB.brebis.find(b => b.id === 'n2'), DB.agnelles[0], DB.beliers[0]].map(a => age(a.eid))), [4, 4, 1, 0, 0, 4], jour + ' : boucle 3 = 4 ans (date de naissance connue ou non), boucle 6 = 1 an, campagne en cours = 0 an');
  eq(await page.evaluate(() => { DB.campagneDebut = 2027; const r = [age(DB.brebis[0].eid), age(DB.brebis[1].eid), age(DB.agnelles[0].eid)]; DB.campagneDebut = 2026; return r; }), [5, 2, 1], jour + ' : changement de campagne : un an de plus pour toutes');
  await page.context().close();
}
for (const pc of [true, false]) {
  const T = pc ? 'PC' : 'mobile', page = await ouvrir(pc, '2026-12-24');
  eq(await page.evaluate(() => [texteAgeAgneau('2026-12-12'), texteAgeAgneau('2026-10-01'), animauxMouvementPc('agneaux').map(texteAgeListe)]), ['12 j', '2 mois', ['49 j', '49 j']], T + ' : agneaux : jours puis mois, inchangé');
  // « Âge estimé » : création d'une brebis, d'un bélier ; correction du n°
  for (const vue of ['add-sheep', 'add-belier']) for (const [n, a] of [['00078971190', 0], ['00078931190', 4], ['00078961190', 1]]) {
    const t = await page.evaluate(([v, n]) => { if (!document.getElementById('preview') || currentView !== v) render(v); const i = document.getElementById('input-eid'); i.value = '2500' + n; i.dispatchEvent(new Event('input', { bubbles: true })); return document.getElementById('preview').textContent; }, [vue, n]);
    check(t.endsWith('Âge estimé : ' + a + ' an(s)'), T + ' : ' + vue + ' : boucle ' + n.slice(6) + ' : ' + a + ' an(s) : ' + t);
  }
  eq(await page.evaluate(([x, y]) => [ageEstime(x, DB.brebis[0]), ageEstime(x, DB.agnelles[1]), ageEstime(y, DB.brebis[0])], [E('71777'), E('21777')]), [10, 0, 5], T + ' : n° corrigé : un animal déjà là avant la campagne garde ses dix ans');

  // ================================================================ 2. aucun impact : ancienne règle remise dans la page
  const r = await page.evaluate(() => {
    const releve = () => {
      const O = {}, eids = l => l.map(x => x.eid || (x.sheep && x.sheep.eid)), pr = DB.brebis.filter(estBrebisPresente), t = f => { try { return f(); } catch (e) { return 'ERR ' + e.message; } };
      O.listes = [sortByAge(pr), sortByAge(DB.beliers), sortByAge(DB.agnelles)].map(eids); O.carnet = animauxEligiblesCarnet().map(x => x.cle); O.t12 = traitements12Mois().animaux.map(x => x.item.cle);
      O.mouvements = ['brebis', 'beliers', 'agnelles', 'agneaux'].map(c => animauxMouvementPc(c).map(x => x.id)); O.echos = eids(donneesEchoJour(2026).lignes);
      O.exportLot = eids(membresDuLotPourExport(DB.lots[0])); O.sorties = animauxSortisCampagne('brebis').map(x => x.a.eid);
      lotsPcEtat = lotsPcEtatInitial();
      for (const cible of ['Brebis', 'Agnelles']) { const lot = { id: 'x', cible, type: 'reforme', membres: [], dateCreation: '2026-10-10' }, l = lignesLotsPc(lot), c = colonnesLotsPc(lot, l).find(x => x.cle === 'age'); O['lots' + cible] = [eids(l), c.options.map(([v]) => [v, eids(l.filter(x => c.valeur(x) === v))])]; }
      O.chiffres = JSON.stringify([t(() => registreMouvementsRows()), t(() => registreIndicateursPc()), t(() => dashboardStatsData()), t(() => campagneBilanChiffres(pr)), t(() => bilanReproductionCampagne(2026)), t(() => bilanTechniqueData(2026)), t(() => mortaliteBrebisCampagne()), t(() => declarationAnnuelleChiffres(2026)), t(() => recapCampagneData(2026)),
        t(() => { const k = classementAntenaisesCampagne(campagneCohortPresente()); return [k.millesimeAntenaise, k.effectifAntenaises, k.effectifBrebis, statsParAgeExactTroupeau(campagneCohortPresente())]; })], (k, v) => v instanceof Map ? [...v] : v instanceof Set ? [...v] : k === 'age' ? undefined : v);
      render('bilan-campagne'); const g = {}; document.querySelectorAll('#app .bilan-eid-link[data-age]').forEach(e => { const y = anneeNaissance(e.dataset.eid); (g[y] = g[y] || new Set()).add(e.dataset.age); });
      O.ordreRegulariser = [...document.querySelectorAll('#app .bilan-eid-link[data-age]')].map(e => e.dataset.eid); const parMillesime = Object.values(g).map(s => s.size);
      return { O: JSON.stringify(O), parMillesime, err: (JSON.stringify(O).match(/ERR [^"]{0,60}/g) || []), n: O.listes[0].length + O.carnet.length };
    };
    const base = JSON.stringify(DB), nouveau = releve(), a = age, g = rangAge;
    age = eid => { const y = anneeNaissance(eid); return y === null ? null : Math.max(0, new Date().getFullYear() - y); }; rangAge = x => x === null || x === undefined ? -1 : x;   // règle du 12/11
    const ancien = releve(), change = age(DB.brebis[0].eid); age = a; rangAge = g;
    return { identique: ancien.O === nouveau.O, change, parMillesime: nouveau.parMillesime, err: nouveau.err, n: nouveau.n, intacte: JSON.stringify(DB) === base };
  });
  eq([r.identique, r.change, r.err, r.intacte], [true, 3, [], true], T + ' : tris, filtres, groupes, antenaises, bilans, registre, Déclaration : identiques avec l\'ancienne règle ; base intacte');
  check(r.n > 60 && r.parMillesime.length > 5 && r.parMillesime.every(x => x === 1), T + ' : Brebis à régulariser : un seul âge par millésime : ' + JSON.stringify(r));

  // ================================================================ 3. généalogie : plus d'âge de la mère, jours de traite sous elle
  const gen = await page.evaluate(pc => {
    DB.agnelles[0].pere = '00012341041'; currentAgnelleId = 'g1'; ficheAgnelleTabId = 'g1'; ficheAgnelleTab = pc ? 'ensemble' : 'genealogie'; render('agnelle-detail');
    const t = [...document.querySelectorAll('#app .card')].map(c => c.innerText.replace(/\s+/g, ' ')).find(x => /Mère :/.test(x)) || '';
    return { t, pdf: parentsTexte(DB.agnelles[0], DB.brebis[3].eid, 2026, ficheAgnelleDonnees(DB.agnelles[0]).mereDetail) };
  }, pc);
  check(/Mère : FR 000456 5\d{4}/.test(gen.t) && !/\d ans?\b/.test(gen.t), T + ' : fiche agnelle : généalogie sans âge : ' + gen.t);
  check(!/\d ans?\b/.test(JSON.stringify(gen.pdf)) && /210 j de traite/.test(JSON.stringify(gen.pdf)), T + ' : PDF : jours de traite, sans âge : ' + JSON.stringify(gen.pdf));
  if (pc) check(/Mère : .*210 j de traite.*Père :/.test(gen.t), 'PC : jours de traite sous la mère, avant le père : ' + gen.t);
  else {
    const t = await page.evaluate(() => { render('agnelles'); const c = document.querySelector('.carte-liste.tri-selectionnable'); c.click(); return document.getElementById('tri-genealogie').innerText.replace(/\s+/g, ' '); });
    check(/Mère : FR 000456 5\d{4}/.test(t) && !/\d ans?\b/.test(t), 'mobile : tri des agnelles : généalogie sans âge : ' + t);
  }
  await page.context().close();
}
eq(erreurs, [], 'aucune erreur JavaScript');
await browser.close();
console.log('test_age_campagne : OK (âge = campagne en cours moins campagne de naissance ; aucun tri, filtre, groupe ni chiffre changé ; plus d\'âge de la mère)');
