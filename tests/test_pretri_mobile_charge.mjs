/* Pré-tri des agnelles, écran de bip MOBILE (« Proposées à garder ») : test de charge, comme les séances d'écho et de mises bas (saisies sans perte).
   20 séances de 96 bips. À chaque bip : réception de synchro glissée au hasard (copies neuves des fiches, la moitié par remplacement brut qui laisse
   l'écran avec des objets orphelins) avant et après le bip ; agnelles hors de la liste (autre lot ou hors pré-tri) ; gestes à l'inverse de la proposition ;
   agnelle déjà confirmée rebipée puis « Changer d'avis » (question de la charte, « Revenir » parfois) ; « Annuler » du bandeau parfois ; stockage de
   l'appareil qui refuse l'écriture puis « Réessayer » (écran vérifié juste après : bandeau, compteurs, comme un geste réussi du premier coup). Contrôle à la fin de chaque séance, dans la base ET le stockage relu : chaque agnelle a exactement
   la décision du dernier geste (une décision par bip, aucune perte), une seule fiche d'agnelle par gardée et aucune pour les autres (aucun doublon),
   bip du lecteur conforme (trouvé / déjà trouvé / pas trouvé), compteurs de l'écran d'après la base. Jeu synthétique, aucune donnée réelle. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const SEANCES = 20, BIPS = 96;
const browser = await chromium.launch(LAUNCH);
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
await page.clock.setFixedTime(new Date('2026-11-26T09:00:00'));
const erreurs = []; page.on('pageerror', e => erreurs.push(e.message));
const dialogues = []; page.on('dialog', d => { dialogues.push(d.type()); d.accept(); });
await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);

let total = { bips: 0, synchros: 0, changer: 0, annuler: 0, refus: 0, hors: 0, inverse: 0 };
for (let s = 0; s < SEANCES; s++) {
  const r = await page.evaluate(({ graine, BIPS }) => {
    try { localStorage.clear(); } catch (e) { /* ignoré */ }
    let x = graine;
    const h = () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; };
    // 120 mères, une agnelle bouclée chacune (un mâle une fois sur trois) ; pré-tri : 96 à garder, 12 à écarter, 12 hors pré-tri
    DB = migrateData({}); DB.campagneDebut = 2026; DB.campagneInitialisee = true; DB.campagneDateDemarrage = '2025-10-01';
    DB.exploitation = Object.assign(DB.exploitation || {}, { indicatifMarquage: '000456' });
    DB.brebis = Array.from({ length: 120 }, (_, i) => ({ id: 'm' + i, eid: '25000001299' + String(1000 + i), statut: 'active', createdAt: 1, mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2024-01-01' }], sanitaire: [], notes: [], echographies: [], controleLaitier: [], modesRepro: [],
      agnelages: [{ id: 'a' + i, date: '2026-01-' + String(2 + (i % 25)).padStart(2, '0'), campagne: 2026, codeRepro: i % 2 ? 'IA' : 'MN', lambs: [{ id: 'l' + i, eid: '2500000456' + String(60000 + i), sexe: 'Femelle' }].concat(i % 3 ? [] : [{ id: 'l' + i + 'm', eid: '2500000456' + String(62000 + i), sexe: 'Mâle' }]) }] }));
    DB.agnelles = []; DB.beliers = []; DB.lots = [];
    const eids = DB.brebis.map(b => b.agnelages[0].lambs[0].eid);
    const garderL = eids.slice(0, 96), ecarterL = eids.slice(96, 108), horsL = eids.slice(108);
    DB.preTriAgnelles = { campagne: 2026, garder: garderL.slice(), ecarter: ecarterL.slice() };
    saveData(DB);
    let synchros = 0;
    const synchro = () => window.__appliquerSynchro(() => {
      synchros++;
      const brut = h() < 0.5;
      ['brebis', 'agnelles'].forEach(c => { const copies = (DB[c] || []).map(b => JSON.parse(JSON.stringify(b))); if (brut) DB[c] = copies; else window.__recevoirFiches(c, copies); });
    });
    const peutEtre = p => { if (h() < p) synchro(); };
    const bips = []; playBeep = f => { bips.push(f); };
    const refusStockage = () => { const vrai = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === DB_KEY) throw new Error('QuotaExceededError'); return vrai.call(this, k, v); }; return () => { Storage.prototype.setItem = vrai; }; };
    const modele = {};   // eid → 'gardée' | 'écartée' (absent = à trier) : décision du dernier geste
    const st = { changer: 0, annuler: 0, refus: 0, hors: 0, inverse: 0 };
    const ecarts = [];
    triMobileOnglet = 'aTrier'; triMobileScan = null; preTriMobile = { sens: 'garder', sel: null, toast: null }; render('pretri-agnelles');
    const num = e => e.slice(-5);
    // un geste (clic) qui enregistre ; une fois sur quinze, le stockage refuse puis « Réessayer »
    const geste = (sel, apres) => {
      const btn = document.querySelector(sel); if (!btn) { ecarts.push('bouton absent ' + sel); return false; }
      if (h() < 1 / 15) {
        const remettre = refusStockage(); btn.click(); remettre();
        if (!document.getElementById('saisie-non-enregistree')) { ecarts.push('stockage refusé sans message (' + sel + ')'); return false; }
        st.refus++; peutEtre(0.3);
        document.getElementById('sne-reessayer').click();
        if (document.getElementById('saisie-non-enregistree')) { ecarts.push('Réessayer : message encore là'); return false; }
        apres();
        // écran après « Réessayer » = écran après un geste réussi : bandeau, plus de fiche courte, compteurs d'après la base
        const tu = [...document.querySelectorAll('.pt-tuiles .tuile-charte .n')].map(t => t.textContent), c = garderL.filter(e => modele[e]).length;
        if (!document.getElementById('pt-toast') || document.getElementById('pt-fiche') || JSON.stringify(tu) !== JSON.stringify([String(c), String(96 - c)]))
          ecarts.push('écran pas redessiné après « Réessayer » (' + sel + ') : bandeau ' + !!document.getElementById('pt-toast') + ', fiche ' + !!document.getElementById('pt-fiche') + ', compteurs ' + JSON.stringify(tu) + ' attendu ' + c + ' / ' + (96 - c));
        return 'refus';
      }
      btn.click();
      if (document.getElementById('saisie-non-enregistree')) { ecarts.push('message « NON enregistrée » sans raison (' + sel + ')'); return false; }
      apres(); return true;
    };
    for (let k = 0; k < BIPS; k++) {
      const confirmees = Object.keys(modele), aConfirmer = garderL.filter(e => !modele[e]), horsLibres = ecarterL.concat(horsL).filter(e => !modele[e]);
      const t = h();
      let cible, cas;
      if (t < 0.12 && horsLibres.length) { cible = horsLibres[Math.floor(h() * horsLibres.length)]; cas = 'hors'; }
      else if (t < 0.3 && confirmees.length) { cible = confirmees[Math.floor(h() * confirmees.length)]; cas = 'deja'; }
      else if (aConfirmer.length) { cible = aConfirmer[Math.floor(h() * aConfirmer.length)]; cas = 'lot'; }
      else if (confirmees.length) { cible = confirmees[Math.floor(h() * confirmees.length)]; cas = 'deja'; }
      else continue;
      peutEtre(0.5);
      bips.length = 0;
      onEidScanned(cible);
      const attenduBip = cas === 'lot' ? 1046 : cas === 'deja' ? 440 : 220;
      if (bips[0] !== attenduBip) ecarts.push('bip ' + num(cible) + ' (' + cas + ') : ' + JSON.stringify(bips));
      const fiche = document.getElementById('pt-fiche');
      if (!fiche || !fiche.textContent.includes('n°' + num(cible))) { ecarts.push('fiche courte absente ou autre agnelle pour ' + num(cible)); continue; }
      peutEtre(0.4);
      let fait;
      if (cas === 'deja') {
        const vers = modele[cible] === 'gardée' ? 'écartée' : 'gardée';
        const b = document.querySelector('.pt-changer'); if (!b) { ecarts.push('pas de « Changer d\'avis » pour ' + num(cible)); continue; }
        b.click();
        const titre = (document.getElementById('qc-titre') || {}).textContent || '';
        if (titre !== 'Passer n°' + num(cible) + ' en ' + vers + ' ?') ecarts.push('question : ' + titre);
        peutEtre(0.4);
        if (h() < 0.2) { document.getElementById('qc-non').click(); continue; }   // « Revenir » : rien de changé
        st.changer++;
        fait = geste('#qc-oui', () => { modele[cible] = vers; });
      } else {
        const proposeGarder = cas === 'lot' ? true : ecarterL.includes(cible) ? false : h() < 0.5;
        const inverse = h() < 0.15, garder = inverse ? !proposeGarder : proposeGarder;
        if (cas === 'hors') st.hors++; if (inverse) st.inverse++;
        fait = geste(garder ? '.pt-garder' : '.pt-ecarter', () => { modele[cible] = garder ? 'gardée' : 'écartée'; });
      }
      // « Annuler » du bandeau (aussi après un « Réessayer » : le bandeau vient une fois l'écriture vérifiée)
      if (fait && h() < 0.07) {
        const a = document.getElementById('pt-toast-annuler');
        if (!a) { ecarts.push('bandeau Annuler absent après ' + num(cible)); continue; }
        peutEtre(0.3);
        const avant = cas === 'deja' ? (modele[cible] === 'gardée' ? 'écartée' : 'gardée') : undefined;
        a.click(); st.annuler++;
        if (avant) modele[cible] = avant; else delete modele[cible];
      }
    }
    // contrôle : base et stockage relu
    const stocke = JSON.parse(localStorage.getItem(DB_KEY) || '{}');
    const agneau = (b, e) => { for (const f of (b.brebis || [])) for (const ag of (f.agnelages || [])) for (const l of (ag.lambs || [])) if (l.eid === e) return l; return null; };
    [['base', DB], ['stockage', stocke]].forEach(([ou, b]) => {
      eids.forEach(e => {
        const l = agneau(b, e), n = (b.agnelles || []).filter(a => a.eid === e).length, att = modele[e];
        if (!l) { ecarts.push(ou + ' agneau ' + num(e) + ' introuvable'); return; }
        if ((l.triStatut || undefined) !== att) ecarts.push(ou + ' ' + num(e) + ' : ' + (l.triStatut || 'à trier') + ' au lieu de ' + (att || 'à trier'));
        if (n !== (att === 'gardée' ? 1 : 0)) ecarts.push(ou + ' ' + num(e) + ' : ' + n + ' fiche(s) d\'agnelle');
      });
      if ((b.agnelles || []).length !== Object.values(modele).filter(v => v === 'gardée').length) ecarts.push(ou + ' : ' + (b.agnelles || []).length + ' fiches d\'agnelles en tout');
      if (b.brebis.some(f => f.agnelages[0].lambs.some(l => l.sexe === 'Mâle' && l.triStatut))) ecarts.push(ou + ' : un mâle porte une décision de tri');
    });
    // compteurs de l'écran d'après la base
    preTriMobile = { sens: 'garder', sel: null, toast: null }; render('pretri-agnelles');
    const tuiles = [...document.querySelectorAll('.pt-tuiles .tuile-charte')].map(t => t.querySelector('.n').textContent);
    const conf = garderL.filter(e => modele[e]).length;
    if (JSON.stringify(tuiles) !== JSON.stringify([String(conf), String(96 - conf)])) ecarts.push('compteurs ' + JSON.stringify(tuiles) + ' attendu ' + conf + ' / ' + (96 - conf));
    if (document.getElementById('saisie-non-enregistree')) ecarts.push('message « NON enregistrée » resté ouvert');
    return { ecarts, synchros, st };
  }, { graine: 7000 + s * 104729, BIPS });
  check(!r.ecarts.length, 'séance ' + (s + 1) + ' : ' + r.ecarts.length + ' écart(s) : ' + r.ecarts.slice(0, 10).join(' ; '));
  total.bips += BIPS; total.synchros += r.synchros; Object.keys(r.st).forEach(k => { total[k] += r.st[k]; });
}
check(total.changer > 20 && total.annuler > 10 && total.refus > 20 && total.hors > 20 && total.inverse > 20, 'chaque cas joué assez souvent : ' + JSON.stringify(total));
check(!dialogues.length, 'aucune boîte native : ' + dialogues.join(', '));
check(!erreurs.length, 'erreurs JS : ' + erreurs.slice(0, 3).join(' | '));
await browser.close();
console.log('test_pretri_mobile_charge : OK (' + SEANCES + ' séances, ' + total.bips + ' bips, ' + total.synchros + ' synchros glissées, ' + total.hors + ' hors liste, ' + total.inverse + ' à l\'inverse, '
  + total.changer + ' « Changer d\'avis », ' + total.annuler + ' Annuler, ' + total.refus + ' stockages refusés puis Réessayer : 0 perte, 0 doublon)');
