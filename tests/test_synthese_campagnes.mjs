/* Bilan technique › Synthèse PAR CAMPAGNE (11/12), sur la campagne de démonstration (base fictive, indicatif 000789) jouée par l'appli :
   campagne 2026 complète, vrai changement de campagne le 01/10/2026, campagne 2027 en cours.
   1. Sélecteur (PC et mobile) : campagne en cours et campagne 2026 ; 2026 = Synthèse FIGÉE au changement de campagne (« Définitif · figée au
      changement de campagne du 01/10/2026 »), mêmes chiffres que ceux rangés ce jour-là (130 PMB, 116 mises bas, 187 agneaux nés pour la
      démo du fichier de l'éleveur ; ici base fictive : chiffres relus dans la Synthèse figée) ; la campagne en cours reste calculée.
   2. Une vente après le changement de campagne ne change rien à la Synthèse 2026.
   3. Import d'un contrôle de la campagne 2026 après coup : traite et lait complétés (« complétés le … »), rien d'autre ne bouge ; un import
      sans effet ne note rien ; les 5 imports de campagne appellent la complétion.
   4. PDF synthèse de la campagne choisie : « Définitif · figée le … », sans filigrane.
   5. Campagne sans Synthèse figée (changement de campagne d'avant cette version) : « Synthèse non figée », rien de recalculé.
   6. « Vérifier avant de valider » : imports de la campagne qui se termine pas encore faits = encart ambre, « Continuer quand même ? »
      à la validation, « Revenir » = rien de changé. */
import { readFileSync } from 'fs';
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { fabriquerCompteDemo, construireBaseDemo } from './lib/demo_campagne.mjs';
import { lirePdfMots } from './lib/pdf_texte.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const browser = await chromium.launch(LAUNCH);
try {
  // ---------- campagne de démo jouée par l'appli (deux campagnes, vrai changement de campagne)
  const gen = await (await browser.newContext({ locale: 'fr-FR' })).newPage();
  const erreurs = []; gen.on('pageerror', e => erreurs.push(e.message)); gen.on('dialog', d => d.accept());
  await gen.goto(URL_APP, { waitUntil: 'load' }); await gen.waitForTimeout(300);
  const { json } = await fabriquerCompteDemo(gen, construireBaseDemo('000789'));
  check(!erreurs.length, 'démo jouée sans erreur : ' + erreurs.join(' | '));
  const demo = JSON.parse(json);
  const F = demo.synthesesCampagne && demo.synthesesCampagne[2025];
  check(F && F.figeeLe === '2026-10-01' && F.provisoire === false && !F.ecarts.length, 'Synthèse 2026 figée au changement de campagne du 01/10/2026, définitive, sans écart');
  const ligne = (S, id, lib) => S.sections.find(s => s.id === id).lignes.find(x => x.l === lib);
  const pmb = ligne(F, 'bt-repro', 'Brebis présentes à la mise bas (PMB)').n, mb = ligne(F, 'bt-repro', 'Ayant mis bas').n, nes = ligne(F, 'bt-agneaux', 'Agneaux nés (mort-nés inclus)').n;
  console.log('   Synthèse 2026 figée : PMB ' + pmb + ', mises bas ' + mb + ', agneaux nés ' + nes);

  const ouvrir = async desktop => {
    const ctx = await browser.newContext(desktop ? { viewport: { width: 1500, height: 1100 }, locale: 'fr-FR', acceptDownloads: true } : { viewport: { width: 412, height: 900 }, isMobile: true, hasTouch: true, locale: 'fr-FR' });
    const page = await ctx.newPage();
    if (desktop) await page.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test' }; });
    page.on('pageerror', e => { throw new Error('PAGEERROR ' + e.message); });
    await page.clock.setFixedTime(new Date('2026-12-10T09:00:00'));
    await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);
    await page.evaluate(j => { DB = migrateData(JSON.parse(j)); saveData = () => true; bilanCampagneTab = 'synthese'; render('bilan-campagne'); }, json);
    return page;
  };
  const etat = page => page.evaluate(() => ({
    options: [...document.querySelectorAll('#bt-campagne-select option')].map(o => o.textContent),
    classe: (document.getElementById('bt-campagne-select') || {}).className,
    statut: (document.getElementById('bt-definitif') || document.getElementById('bt-provisoire') || {}).textContent || '',
    html: (document.getElementById('bt-synthese') || {}).innerHTML || '',
    texte: (document.getElementById('app') || {}).innerText.replace(/\s+/g, ' ')
  }));
  const choisir = (page, c) => page.evaluate(c => { const s = document.getElementById('bt-campagne-select'); s.value = String(c); s.dispatchEvent(new Event('change')); }, c);

  for (const desktop of [true, false]) {
    const nom = desktop ? 'PC' : 'mobile', page = await ouvrir(desktop);
    // ---------- 1. sélecteur : campagne en cours (calculée) et 2026 (figée)
    let e = await etat(page);
    check(e.options.includes('Campagne 2027 (en cours)') && e.options.includes('Campagne 2026'), nom + ' : sélecteur avec la campagne en cours et 2026 : ' + JSON.stringify(e.options));
    check(desktop ? e.classe === '' : e.classe === 'bc-select', nom + ' : même composant que Reproduction et Lactation');
    check(/Provisoire/.test(e.statut), nom + ' : campagne en cours « Provisoire »');
    await choisir(page, 2025);
    e = await etat(page);
    check(/Définitif · figée au changement de campagne du 01\/10\/2026/.test(e.statut), nom + ' : 2026 « Définitif · figée au changement de campagne du 01/10/2026 » : ' + e.statut);
    const fige = await page.evaluate(() => JSON.stringify(syntheseCampagneDonnees(2025).sections));
    check(fige === JSON.stringify(F.sections), nom + ' : chiffres affichés = Synthèse rangée le jour du changement de campagne');
    check(e.texte.includes(pmb) && e.texte.includes(nes), nom + ' : PMB et agneaux nés à l\'écran');
    // ---------- 2. vente après le changement de campagne : rien ne bouge pour 2026
    const avant = e.html;
    await page.evaluate(() => { const b = DB.brebis.find(s => (s.statut || 'active') === 'active'); CATEGORIE_ANIMAL_CONFIG.brebis.applySortie(b, TYPE_MVT.VENTE, null, null, '2026-12-05', null); render('bilan-campagne'); });
    check((await etat(page)).html === avant, nom + ' : une vente après le changement de campagne ne change rien à la Synthèse 2026');
    if (!desktop) { await page.context().close(); continue; }

    // ---------- 3. import d'un contrôle 2026 après coup : traite et lait complétés
    const r = await page.evaluate(() => {
      const S0 = JSON.parse(JSON.stringify(DB.synthesesCampagne[2025]));
      const sansEffet = completerSyntheseFigee(2025, 'import du contrôle laitier SIEOL');
      // une brebis ayant mis bas en 2026 et non traite reçoit un contrôle avec lait de la campagne 2026
      const nonTraite = S0.base.ayant.map(e => brebisDuBilan().find(x => cleanEid(x.eid) === cleanEid(e))).find(x => x && situationTraitePourCampagne(x, 2025).code !== 'traite');
      if (!nonTraite) return { pasDeCas: true };
      const fiche = DB.brebis.find(x => x.eid === nonTraite.eid) || DB.registre.brebis[nonTraite.eid];
      (fiche.nonTraite || []).splice(0);
      fiche.controleLaitier = (fiche.controleLaitier || []).concat([{ campagne: 2025, controle: 4, date: '2026-07-07', quantite: 600 }]);
      const fait = completerSyntheseFigee(2025, 'import du contrôle laitier SIEOL');
      const S1 = DB.synthesesCampagne[2025];
      const lig = (S, id, l) => S.sections.find(s => s.id === id).lignes.find(x => x.l === l).n;
      bilanSyntheseCampagneAffichee = 2025; render('bilan-campagne');
      return { sansEffet, fait, avant: lig(S0, 'bt-traite', 'Traites'), apres: lig(S1, 'bt-traite', 'Traites'), complete: S1.completeeLe, par: S1.completeePar,
        autresInchanges: ['bt-troupeau', 'bt-repro', 'bt-agneaux'].every(id => JSON.stringify(S0.sections.find(s => s.id === id)) === JSON.stringify(S1.sections.find(s => s.id === id))),
        ligneEcran: (document.getElementById('bt-completee') || {}).textContent || '' };
    });
    if (!r.pasDeCas) {
      check(r.sansEffet === false, 'complétion sans changement : rien n\'est noté');
      check(r.fait === true && Number(r.apres) === Number(r.avant) + 1 && r.complete === '2026-12-10' && r.autresInchanges, 'contrôle 2026 importé après coup : une traite de plus, troupeau / repro / agneaux inchangés : ' + JSON.stringify(r));
      check(/Traite et lait complétés le 10\/12\/2026 \(import du contrôle laitier SIEOL\)/.test(r.ligneEcran), 'écran : « Traite et lait complétés le … » : ' + r.ligneEcran);
    }
    const appels = (readFileSync(new URL('../www/index.html', import.meta.url), 'utf8').match(/completerSyntheseFigee\(/g) || []).length;
    check(appels >= 6, 'les 5 imports de campagne appellent la complétion (' + (appels - 1) + ')');
    // ---------- 4. PDF de la campagne choisie
    const b64 = await page.evaluate(() => { const o = buildSyntheseTechniquePdfBytes(2025); let s = ''; for (let i = 0; i < o.length; i++) s += String.fromCharCode(o[i]); return btoa(s); });
    const mots = lirePdfMots(Buffer.from(b64, 'base64')).mots.join(' ');
    check(/Campagne 2026/.test(mots) && /Définitif · figée le 01\/10\/2026/.test(mots) && !/PROVISOIRE/.test(mots), 'PDF 2026 : « Définitif · figée le 01/10/2026 », sans filigrane');
    // ---------- 5. campagne sans Synthèse figée
    await page.evaluate(() => { delete DB.synthesesCampagne[2025]; bilanSyntheseCampagneAffichee = 2025; render('bilan-campagne'); });
    const nf = await page.evaluate(() => (document.getElementById('bt-non-figee') || {}).textContent || '');
    check(/Synthèse non figée : changement de campagne fait avant cette version/.test(nf), 'campagne sans Synthèse figée : message, rien de recalculé');
    // ---------- 6. « Vérifier avant de valider » : imports manquants, « Continuer quand même ? »
    const v = await page.evaluate(() => {
      DB.exploitation = Object.assign({}, DB.exploitation, { typeSuivi: 'cls', nbControlesSuivi: 4 });
      renderConfirmationNouvelleCampagne();
      const carte = (document.getElementById('carte-imports-manquants') || {}).textContent || '';
      const c = document.getElementById('f-nc-confirm'); if (c) { c.checked = true; c.dispatchEvent(new Event('change')); }
      const avant = DB.campagneDebut;
      document.getElementById('btn-confirmer-nouvelle-campagne').click();
      const q = (document.getElementById('question-charte') || {}).textContent || '';
      document.getElementById('qc-non').click();
      return { carte, q, inchange: DB.campagneDebut === avant && !document.getElementById('question-charte') };
    });
    check(/pas encore faits/.test(v.carte) && /dernier contrôle laitier prévu \(C4\)/.test(v.carte) && /Bilan de lactation SIEOL/.test(v.carte), 'encart ambre des imports manquants : ' + v.carte);
    check(/Continuer quand même \?/.test(v.q) && v.inchange, '« Continuer quand même ? » à la validation, « Revenir » = rien de changé');
    await page.context().close();
  }
  console.log('test_synthese_campagnes : OK');
} finally { await browser.close(); }
