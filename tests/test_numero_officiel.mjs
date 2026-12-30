/* N° officiel (chantier « N° officiel ») : l'EID reste la seule donnée enregistrée ; le n° officiel « FR 000456 71024 » est toujours DÉDUIT à
   l'affichage (numeroOfficielTexte), jamais stocké. 1) fonctions : n° officiel, n° électronique (puce) « 250 0 000456 71024 », anomalies
   (« 2501… », autre longueur, pas 250 : pastille ambre, jamais un blocage), saisie « FR » + 11 chiffres -> EID « 2500 » + 11 ; import
   (« FR » accepté). 2) fiches brebis, bélier, agnelle (mobile et PC) : Identité = n° officiel puis « N° électronique (puce) » une seule fois,
   aucun « EID » visible, pastille d'anomalie. 3) recherche : n° officiel tapé avec « FR » (liste Brebis, n° tapé commun, Carnet). 4) création
   d'une brebis par son n° officiel. 5) « Corriger le n° officiel » : ancien et nouveau affichés avant validation, fiche et lot mis à jour,
   Annuler. 6) Inventaire et registre (exports) : n° officiel « FR … », plus de colonne « EID complet ». 7) tous les écrans de consultation
   (liste de test_echappement), mobile et PC : aucun « EID » visible ni aucun EID brut. Échoue avec l'ancien code. Jeu synthétique. */
import { chromium } from 'playwright';
import { readFileSync } from 'fs';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { deposerImport, enFichier, enregistrerImport, texteImport } from './lib/porte_import.mjs';
import { jeuPcEcrans } from './lib/jeu_pc_ecrans.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const src = readFileSync(new URL('./test_echappement.mjs', import.meta.url), 'utf8');
const VUES = eval(src.match(/const VUES = (\[[\s\S]*?\n\]);/)[1]);
const browser = await chromium.launch(LAUNCH);

// ================================================================ 1. fonctions
{
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);
  const r = await page.evaluate(() => ({
    off: ['250000045671024', '250 000045671024', '00045671024', '250100045671024', '27600004567102', '123', '', null].map(numeroOfficielTexte),
    puce: ['250000045671024', '00045671024', ''].map(numeroElectroniqueTexte),
    ano: ['250000045671024', '00045671024', '250100045671024', '27600004567102', '2500000456710', ''].map(anomalieNumeroOfficiel),
    saisie: ['FR 000456 71024', 'fr00045671024', '000456 71024', '250000045671024', 'FR 000456', '1234'].map(v => { const x = eidDepuisSaisie(v); return [x.eid, x.complet]; }),
    import: ['FR 000456 71024', '00045671024', '250000045671024'].map(v => normaliserEidImport(v).eid)
  }));
  eq(r.off, ['FR 000456 71024', 'FR 000456 71024', 'FR 000456 71024', '250100045671024', '27600004567102', '123', null, null], 'numeroOfficielTexte');
  eq(r.puce, ['250 0 000456 71024', '00045671024', '—'], 'numeroElectroniqueTexte');
  eq(r.ano, [null, null, 'forme', 'etranger', 'forme', null], 'anomalieNumeroOfficiel (2501… et autres formes, pas 250)');
  eq(r.saisie, [['250000045671024', true], ['250000045671024', true], ['250000045671024', true], ['250000045671024', true], ['000456', false], ['1234', false]], 'eidDepuisSaisie');
  eq(r.import, ['250000045671024', '250000045671024', '250000045671024'], 'import : « FR » accepté, toujours 15 chiffres');
  // import « Nouveaux animaux » : un n° de forme anormale est signalé (encart ambre), créé quand même ; un n° normal ne l'est pas
  {
    const page = await (await browser.newContext({ viewport: { width: 1500, height: 1000 } })).newPage();   // les imports se font sur PC
    await page.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test' }; });
    await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);
    await page.evaluate(() => { DB = migrateData({}); DB.campagneInitialisee = true; DB.brebis = []; DB.beliers = []; DB.agnelles = []; DB.registre = { brebis: {}, beliers: {}, agnelles: {} }; saveData(DB); });
    await deposerImport(page, enFichier('achats.xlsx', { Brebis: [['Origine', 'N° officiel (ou EID)', 'Date d\'entrée', 'Statut'], ['achetée', 'FR 000456 71031', '01-09-2026', 'actif'], ['achetée', '250100045671032', '01-09-2026', 'actif']] }), { enregistrer: false });
    const t = await texteImport(page);
    check(/1 n° de forme inattendue, gardé tel quel/.test(t), 'import : le seul n° anormal signalé : ' + t);
    await enregistrerImport(page);
    eq(await page.evaluate(() => DB.brebis.map(b => b.eid)), ['250000045671031', '250100045671032'], 'import : « FR » accepté, n° anormal gardé tel quel');
    await page.context().close();
  }
  await page.context().close();
  console.log('OK 1 fonctions');
}

// jeu : brebis b1 (sans historique), b2 ; bélier r1 (boucle « 2501… » : anomalie) ; agnelle g1 ; un lot
const jeu = () => {
  try { localStorage.clear(); } catch (e) { /* ignoré */ }
  DB = migrateData({}); DB.campagneDebut = 2026; DB.campagneInitialisee = true; DB.campagneDateDemarrage = '2026-10-01';
  DB.exploitation = Object.assign(DB.exploitation || {}, { indicatifMarquage: '000456' });
  const f = (id, eid, x) => Object.assign({ id, eid, statut: 'active', createdAt: 1, echographies: [], agnelages: [], sanitaire: [], notes: [], controleLaitier: [], modesRepro: [],
    mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2024-01-01' }] }, x || {});
  DB.brebis = [f('b1', '250000045671098'), f('b2', '250000045671002', { numeroCourtTravailSieol: '590' })];
  DB.beliers = [{ id: 'r1', eid: '250100045621001', statut: 'actif', createdAt: 1, sanitaire: [], notes: [], mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2024-01-01' }] }];
  DB.agnelles = [{ id: 'g1', eid: '250000045661001', origine: 'achetée', dateEntree: '2026-06-01', sanitaire: [], notes: [], modesRepro: [], mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2026-06-01' }] }];
  DB.lots = [{ id: 'L1', nom: 'Lot essai', membres: ['250000045671098', '250000045671002'] }];
  DB.registre = { brebis: {}, beliers: {}, agnelles: {} };
  saveData(DB);
};
for (const pc of [false, true]) {
  const nom = pc ? 'PC' : 'mobile';
  const page = await (await browser.newContext({ viewport: pc ? { width: 1400, height: 950 } : { width: 390, height: 844 } })).newPage();
  await page.clock.setFixedTime(new Date('2026-12-10T09:00:00'));
  if (pc) await page.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
  const erreurs = []; page.on('pageerror', e => erreurs.push(e.message)); page.on('dialog', d => d.dismiss());
  await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);
  await page.evaluate(jeu);
  // ================================================================ 2. fiches
  const fiches = await page.evaluate(pc => {
    const t = () => document.getElementById('app').innerText;
    const o = {};
    ficheBrebisTabSheepId = 'b1'; ficheBrebisTab = 'ident'; detailOrigin = 'list'; render('detail', 'b1'); o.brebis = t();
    currentBelierId = 'r1'; ficheBelierTabId = 'r1'; ficheBelierTab = pc ? 'ensemble' : 'ident'; render('belier-detail'); o.belier = t(); o.pastille = !!document.querySelector('#app [data-anomalie-numero]');
    currentAgnelleId = 'g1'; ficheAgnelleTabId = 'g1'; ficheAgnelleTab = pc ? 'ensemble' : 'ident'; render('agnelle-detail'); o.agnelle = t();
    return o;
  }, pc);
  for (const [k, txt, off, puce] of [['brebis', fiches.brebis, 'FR 000456 71098', '250 0 000456 71098'], ['agnelle', fiches.agnelle, 'FR 000456 61001', '250 0 000456 61001']]) {
    check(txt.includes(off), nom + ' : fiche ' + k + ' : n° officiel « ' + off + ' » affiché');
    check(/N° électronique \(puce\)/.test(txt) && txt.split(puce).length === 2, nom + ' : fiche ' + k + ' : « N° électronique (puce) » une seule fois (' + puce + ')');
    check(!/\bEID\b/.test(txt), nom + ' : fiche ' + k + ' : aucun « EID » visible');
    check(!/\b2500000456\d{5}\b/.test(txt), nom + ' : fiche ' + k + ' : aucun EID brut');
  }
  check(fiches.pastille && /Boucle à vérifier|N° à vérifier/.test(fiches.belier), nom + ' : bélier « 2501… » : pastille ambre d\'anomalie');
  check(fiches.belier.includes('250100045621001'), nom + ' : bélier « 2501… » : n° montré tel qu\'enregistré');
  // ================================================================ 3. recherche avec « FR »
  const rech = await page.evaluate(() => {
    const o = {};
    o.tape = (resoudreNumeroTape(DB.brebis, 'FR 000456 71002').item || {}).id;
    o.liste = numerosRechercheAnimal(DB.brebis[1]).some(n => n.includes('fr00045671002'));
    o.carnet = resoudreNumeroCarnet(DB.brebis.map(b => Object.assign({}, b)), 'FR 000456 71002');
    return { tape: o.tape, liste: o.liste, carnet: o.carnet.statut, carnetId: o.carnet.item && o.carnet.item.id };
  });
  eq([rech.tape, rech.liste, rech.carnet, rech.carnetId], ['b2', true, 'trouve', 'b2'], nom + ' : n° officiel tapé avec « FR » retrouvé (n° tapé, liste, Carnet)');
  // ================================================================ 4. création par le n° officiel
  const cree = await page.evaluate(() => {
    render('add-sheep');
    const i = document.getElementById('input-eid'); i.value = 'FR 000456 71050'; i.dispatchEvent(new Event('input'));
    document.getElementById('btn-save-sheep').click();
    const b = DB.brebis.find(x => cleanEid(x.eid).endsWith('71050'));
    return b ? b.eid : null;
  });
  eq(cree, '250000045671050', nom + ' : brebis créée par « FR 000456 71050 » : EID reconstruit');
  // ================================================================ 5. « Corriger le n° officiel »
  const cor = await page.evaluate(pc => {
    ficheBrebisTabSheepId = 'b1'; ficheBrebisTab = 'ident'; render('detail', 'b1');
    const bouton = document.getElementById('btn-corriger-eid');
    const o = { libelle: bouton ? bouton.textContent.trim() : null };
    if (!bouton) return o;
    bouton.click();
    o.titre = (document.querySelector('.sheet-card') || {}).innerText || '';
    const i = document.getElementById('ce-eid'); i.value = 'FR 000456 71099'; i.dispatchEvent(new Event('input'));
    o.apercu = document.getElementById('ce-preview').textContent;
    document.getElementById('ce-save').click();
    o.eid = DB.brebis.find(b => b.id === 'b1').eid; o.lot = DB.lots[0].membres.slice();
    o.snack = (document.querySelector('.ce-snack') || {}).textContent || '';
    const annuler = document.getElementById('ce-snack-annuler'); if (annuler) annuler.click();
    o.apres = DB.brebis.find(b => b.id === 'b1').eid;
    return o;
  }, pc);
  eq(cor.libelle, 'Corriger le n° officiel', nom + ' : bouton « Corriger le n° officiel »');
  check(/Corriger le n° officiel/.test(cor.titre) && /FR 000456 71098/.test(cor.titre) && !/\bEID\b/.test(cor.titre), nom + ' : fenêtre : n° officiel actuel, sans « EID » : ' + cor.titre);
  check(/Ancien : FR 000456 71098 → Nouveau : FR 000456 71099/.test(cor.apercu), nom + ' : ancien et nouveau n° avant validation : ' + cor.apercu);
  eq([cor.eid, cor.lot], ['250000045671099', ['250000045671099', '250000045671002']], nom + ' : EID reconstruit « 2500 » + 11, lot mis à jour');
  check(/FR 000456 71098 → FR 000456 71099/.test(cor.snack), nom + ' : bandeau « N° officiel corrigé » : ' + cor.snack);
  eq(cor.apres, '250000045671098', nom + ' : Annuler remet le n° d\'avant');
  // ================================================================ 6. Inventaire, registre (exports)
  const inv = await page.evaluate(() => ({
    brebis: inventaireActifsColumns('brebis').map(c => c.header), agnelles: inventaireActifsColumns('agnelles').map(c => c.header),
    val: inventaireActifsColumns('brebis')[2].value(DB.brebis[1]),
    registre: libelleNumeroAgneauRegistre({ agneauEid: '250000045661009' }, true), sanitaire: numeroLigneSanitaire({ eid: '250000045671002' }, true)
  }));
  eq(inv.brebis, ['N° de travail', 'N° de travail complet', 'N° officiel'], nom + ' : Inventaire brebis');
  eq(inv.agnelles, ["N° d'ordre", 'N° officiel'], nom + ' : Inventaire agnelles et agneaux : plus de colonne « EID complet »');
  eq([inv.val, inv.registre, inv.sanitaire], ['FR 000456 71002', 'FR 000456 61009', 'FR 000456 71002'], nom + ' : n° officiel « FR » (Inventaire, registre, sanitaire)');
  check(!erreurs.length, nom + ' : erreurs JS : ' + erreurs.slice(0, 3).join(' | '));
  await page.context().close();
  console.log('OK ' + nom + ' : fiches, recherche, création, correction, inventaire, registre');
}

// ================================================================ 7. aucun « EID » ni EID brut à l'écran (écrans de consultation)
const fuites = [];
for (const [nom, ctx, pc] of [['mobile', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, false], ['PC', { viewport: { width: 1500, height: 950 } }, true]]) {
  const page = await (await browser.newContext(ctx)).newPage();
  await page.clock.setFixedTime(new Date('2026-12-10T09:00:00'));
  if (pc) await page.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus() {} }; });
  page.on('dialog', d => d.dismiss());
  await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);
  await page.evaluate(jeuPcEcrans);
  for (const v of VUES) {
    const [vue, prep, arg] = Array.isArray(v) ? v : [v, '', undefined];
    const r = await page.evaluate(({ vue, prep, arg }) => {
      try { if (prep) (0, eval)(prep); render(vue, arg === '__agneau' ? DB.brebis[0].agnelages[0].lambs[0].eid : arg); } catch (e) { return ['erreur au rendu ' + e.message]; }
      const vus = new Set(), eids = new Set([...DB.brebis, ...DB.beliers, ...DB.agnelles].filter(a => a.eid && !anomalieNumeroOfficiel(a.eid)).map(a => cleanEid(a.eid)));   // un EID de forme anormale est montré tel quel (voulu)
      const scan = lieu => {
        document.querySelectorAll('details').forEach(d => { d.open = true; });
        const t = document.getElementById('app').innerText;
        t.split('\n').forEach(l => { if (/\bEID\b/.test(l) || [...eids].some(e => l.replace(/\s+/g, '').includes(e))) vus.add(lieu + l.trim().slice(0, 120)); });
        document.querySelectorAll('#app input[placeholder]').forEach(i => { if (/\bEID\b/.test(i.placeholder)) vus.add(lieu + 'placeholder ' + i.placeholder); });
      };
      scan('');
      const SEL = '#app .fiche-tab-btn, #app .tab-btn, #app [role="tab"], #app .pc-onglets button, #app .seg-btn, #app .pc-seg2 button, #app .tri-onglet, #app .fbp-onglet';
      const n = Math.min(document.querySelectorAll(SEL).length, 24);
      for (let i = 0; i < n; i++) { const b = document.querySelectorAll(SEL)[i]; if (!b) break; const lib = b.textContent.trim().slice(0, 20); try { b.click(); } catch (e) {} scan('[' + lib + '] '); }
      return [...vus];
    }, { vue, prep, arg });
    r.forEach(l => fuites.push(nom + ' ' + (Array.isArray(v) ? v.slice(0, 2).join(' ') : v) + ' : ' + l));
  }
  await page.context().close();
}
if (fuites.length) console.log(fuites.slice(0, 40).join('\n'));
check(!fuites.length, fuites.length + ' affichage(s) d\'« EID » ou d\'EID brut (liste ci-dessus)');
console.log('OK 7 écrans de consultation mobile et PC : aucun « EID » ni EID brut');
await browser.close();
console.log('test_numero_officiel : OK');
