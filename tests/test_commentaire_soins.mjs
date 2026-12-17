/* Commentaire d'un soin, AFFICHAGE seul (commentaireSoinHtml) : encadré jaune clair (--ch-jaune-note), bulle grise, texte en italique, en entier,
   sous chaque soin qui en a un ; rien pour un commentaire vide. Écrans : 4 fiches mobiles (brebis, bélier, agnelle, agneau ; onglet Sanitaire),
   4 fiches PC (Sanitaire : ligne pleine largeur qui suit son soin au tri), Carnet › Soins réalisés (cartes mobiles, tableau PC). Données jamais
   modifiées ; texte échappé ; jamais coupé ni débordant. saveData REMPLACÉ ; jeu synthétique (indicatif 000456), aucune donnée réelle. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const browser = await chromium.launch(LAUNCH);

const LONG = 'Piqué le matin, 2e jour sur 5 : boiterie avant gauche, à revoir ' + 'avec-un-mot-tres-long-sans-espace-'.repeat(6) + 'fin du commentaire.';
const PIEGE = '<b>gras</b> & "guillemets"';
const prep = ({ LONG, PIEGE }) => {
  DB = migrateData({}); saveData = () => true;
  DB.campagneDebut = 2026; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true;
  DB.exploitation = Object.assign(DB.exploitation || {}, { indicatifMarquage: '000456' });
  DB.produits = { vaccins: [], antibiotiques: ['Produit A'], antiparasitaires: [], antiinflammatoires: [], autres: [] };
  DB.produitsInfo = { 'Produit A': { delaiLait: 7, delaiViande: 28, surOrdonnance: false } };
  const soin = (date, commentaire) => ({ type: 'Traitement', sousType: 'Antibiotique', produit: 'Produit A', date, quantiteCc: 2, intervenant: 'Intervenant A', ...(commentaire !== undefined ? { commentaire } : {}) });
  const base = { statut: 'active', createdAt: 1, echographies: [], notes: [], mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2024-01-01' }], controleLaitier: [], modesRepro: [], videesDefinitives: [] };
  DB.brebis = [{ ...base, id: 'b1', eid: '250000045601023', sanitaire: [soin('2026-11-10', 'Piqué le soir'), soin('2026-11-11', LONG), soin('2026-11-12', ''), soin('2026-11-13', '   '), soin('2026-11-14', PIEGE), soin('2026-11-15')],
    agnelages: [{ date: '2026-11-01', campagne: 2027, codeRepro: 'MN', lambs: [{ sexe: 'Mâle', adopte: false, eid: '250000045671001', sanitaire: [soin('2026-11-12', 'Agneau : piqué le matin'), soin('2026-11-13', '')] }] }] }];
  DB.beliers = [{ ...base, statut: 'actif', id: 'r1', eid: '250000045600501', agnelages: [], sanitaire: [soin('2026-11-12', 'Bélier : piqué le matin'), soin('2026-11-13')] }];
  DB.agnelles = [{ ...base, id: 'g1', eid: '250000045671002', agnelages: [], sanitaire: [soin('2026-11-12', 'Agnelle : piqué le soir'), soin('2026-11-13', '')] }];
  DB.lots = []; DB.registre = { brebis: {}, beliers: {}, agnelles: {} };
  window.__avant = JSON.stringify(DB);
};

for (const mobile of [true, false]) {
  const ctx = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1500, height: 1100 } });
  if (!mobile) await ctx.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
  const p = await ctx.newPage();
  const T = mobile ? 'mobile' : 'PC';
  await p.clock.setFixedTime(new Date('2026-11-20T09:00:00'));
  p.on('pageerror', e => { throw new Error('PAGEERROR: ' + e.message); });
  await p.goto(URL_APP, { waitUntil: 'load' }); await p.waitForTimeout(300);
  await p.evaluate(prep, { LONG, PIEGE });
  check(await p.evaluate(() => isDesktopMode()) === !mobile, T + ' : mode attendu');

  // Encadrés affichés : textes dans l'ordre de l'écran, style, icône, rien de coupé ni de débordant
  const encadres = () => p.evaluate(() => [...document.querySelectorAll('.soin-commentaire')].filter(e => e.offsetParent).map(e => {
    const cs = getComputedStyle(e), txt = e.querySelector('.soin-com-txt'), ic = e.querySelector('svg.soin-com-ic');
    const conteneur = e.closest('.carte-liste, .history-item, td, .card') || document.body;
    const r = e.getBoundingClientRect(), rc = conteneur.getBoundingClientRect();
    return { texte: txt.textContent, html: txt.innerHTML, fond: cs.backgroundColor, italique: getComputedStyle(txt).fontStyle, couleur: cs.color,
      icone: !!ic && getComputedStyle(ic).color, iconeCachee: ic && ic.getAttribute('aria-hidden'),
      deborde: txt.scrollWidth > txt.clientWidth + 1 || r.right > rc.right + 1 || r.right > window.innerWidth + 1, coupe: getComputedStyle(txt).textOverflow === 'ellipsis' || txt.scrollHeight > txt.clientHeight + 1 };
  }));
  const verifier = (liste, attendus, ou) => {
    check(JSON.stringify(liste.map(x => x.texte)) === JSON.stringify(attendus), `${T} ${ou} : commentaires affichés ${JSON.stringify(liste.map(x => x.texte))} attendu ${JSON.stringify(attendus)}`);
    liste.forEach(x => {
      check(x.fond === 'rgb(255, 248, 214)', `${T} ${ou} : fond jaune clair (${x.fond})`);
      check(x.italique === 'italic', `${T} ${ou} : italique`);
      check(x.couleur === 'rgb(43, 38, 28)', `${T} ${ou} : texte couleur normale de la charte (${x.couleur})`);
      check(x.icone === 'rgb(138, 134, 112)' && x.iconeCachee === 'true', `${T} ${ou} : bulle grise des icônes`);
      check(!x.deborde && !x.coupe, `${T} ${ou} : texte en entier, sans débordement`);
    });
    const piege = liste.find(x => x.texte === PIEGE);
    if (piege) check(!/<b>/.test(piege.html) && /&lt;b&gt;/.test(piege.html), `${T} ${ou} : texte échappé`);
  };
  // Fiche brebis : du plus récent au plus ancien ; vide et blancs = rien
  const ATT_BREBIS = [PIEGE, LONG, 'Piqué le soir'];
  const ouvrir = async (code) => { await p.evaluate(code); await p.waitForTimeout(150); };
  await ouvrir(() => { ficheBrebisTab = 'sanit'; ficheBrebisTabSheepId = 'b1'; render('detail', 'b1'); });
  verifier(await encadres(), ATT_BREBIS, 'fiche brebis');
  await ouvrir(() => { currentBelierId = 'r1'; ficheBelierTab = 'sanit'; ficheBelierTabId = 'r1'; render('belier-detail'); });
  verifier(await encadres(), ['Bélier : piqué le matin'], 'fiche bélier');
  await ouvrir(() => { currentAgnelleId = 'g1'; ficheAgnelleTab = 'sanit'; ficheAgnelleTabId = 'g1'; render('agnelle-detail'); });
  verifier(await encadres(), ['Agnelle : piqué le soir'], 'fiche agnelle');
  await ouvrir(() => { currentAgneauEid = '250000045671001'; ficheAgneauTab = 'sanit'; ficheAgneauTabEid = '250000045671001'; render('agneau-detail'); });
  verifier(await encadres(), ['Agneau : piqué le matin'], 'fiche agneau');

  if (!mobile) {
    // PC : la ligne du commentaire suit son soin au tri, lignes alternées gardées
    await ouvrir(() => { ficheBrebisTab = 'sanit'; ficheBrebisTabSheepId = 'b1'; render('detail', 'b1'); });
    for (let k = 0; k < 2; k++) {
      await p.click('#fbp-soins th .tt-tete >> nth=0'); await p.waitForTimeout(100);
      const ok = await p.evaluate(() => {
        const rows = [...document.querySelectorAll('#fbp-soins tbody tr')];
        const pairesOk = rows.every((r, i) => !r.classList.contains('soin-com-ligne') || (i > 0 && !rows[i - 1].classList.contains('soin-com-ligne')));
        const lien = rows.filter(r => r.classList.contains('soin-com-ligne')).every(r => {
          const prec = r.previousElementSibling, d = prec.cells[0].dataset.tri;
          return ({ '2026-11-10': 'Piqué le soir', '2026-11-14': '<b>gras</b> & "guillemets"' }[d] || null) === null ? d === '2026-11-11' : r.textContent.trim() === ({ '2026-11-10': 'Piqué le soir', '2026-11-14': '<b>gras</b> & "guillemets"' }[d]);
        });
        const soins = rows.filter(r => !r.classList.contains('soin-com-ligne'));
        const zebre = rows.every(r => { const soin = r.classList.contains('soin-com-ligne') ? r.previousElementSibling : r; return r.classList.contains('alt') === (soins.indexOf(soin) % 2 === 1); });
        return pairesOk && lien && zebre;
      });
      check(ok, T + ' : commentaire collé à son soin et lignes alternées après tri ' + (k ? 'décroissant' : 'croissant'));
    }
    check(await p.evaluate(() => !/Piqué le soir/.test([...document.querySelectorAll('#fbp-soins .fbp-petit')].map(e => e.textContent).join(' '))), T + ' : commentaire retiré de la ligne grise de l\'intervenant');
  }

  // Carnet › Soins réalisés : brebis, agneau, bélier, agnelle, du plus récent au plus ancien
  await ouvrir(() => { carnetSanitaireEtat = null; carnetOnglet = 'nouveau'; render('sanitaire'); });
  await p.click('#cs-onglet-soins'); await p.waitForSelector(mobile ? '#cs-cartes-derniers' : '#cs-table-derniers');
  const carnet = await encadres();
  verifier(carnet, carnet.map(x => x.texte), 'Carnet');
  const attendusCarnet = [PIEGE, LONG, 'Piqué le soir', 'Bélier : piqué le matin', 'Agnelle : piqué le soir', 'Agneau : piqué le matin'];
  check(carnet.length === attendusCarnet.length && attendusCarnet.every(t => carnet.some(x => x.texte === t)), T + ' Carnet : un encadré par soin commenté ' + JSON.stringify(carnet.map(x => x.texte)));
  if (mobile) check(await p.evaluate(() => [...document.querySelectorAll('#cs-cartes-derniers .carte-liste')].every(c => !c.querySelector('.soin-commentaire') || c.querySelector('.soin-commentaire').nextElementSibling === c.querySelector('.carte-liste-acts'))), T + ' Carnet : encadré dans la carte, au-dessus des boutons');
  else check(await p.evaluate(() => [...document.querySelectorAll('#cs-table-derniers tr.soin-com-ligne')].every(r => r.cells.length === 1 && r.cells[0].colSpan === r.previousElementSibling.cells.length)), T + ' Carnet : ligne pleine largeur sous le soin');

  // Affichage seul : données intactes
  check(await p.evaluate(() => JSON.stringify(DB) === window.__avant), T + ' : aucune donnée modifiée');
  await ctx.close();
}
await browser.close();
console.log('test_commentaire_soins : OK');
