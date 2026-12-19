/* Compte de démonstration : une campagne complète et cohérente (aucune donnée réelle), fabriquée PAR L'APPLI.
   Le plan (qui, quand, quoi) est calculé ici, en Node, de façon déterministe (graine fixe) ; chaque saisie est ensuite jouée
   DANS la page avec les fonctions d'Ovilog (creerLotReproductionJournalise, construireAgnelageMiseBas, enregistrerMiseBas,
   construireSoinCarnet, appliquerMouvementCollectifPc, garderAgnelleTri, marquerMiseTraite…), l'horloge de la page étant
   placée à la date de chaque saisie. Rien n'est écrit à la main dans la base, hors les listes de réglages et les relevés.

   Base : les animaux d'un fichier « Nouveaux animaux » importé (brebis, béliers, agnelles de l'année avec mère et père) ;
   construireBaseDemo(indicatif) en fabrique une de même forme (indicatif fictif) pour le test permanent.
   Deux campagnes : 2026 complète (01/10/2025 → 30/09/2026), vrai changement de campagne au 01/10/2026, puis 2027 en cours jusqu'à
   DATE_DEMO (« aujourd'hui », jamais de date dans le futur). */

export const DATE_DEMO = '2026-12-10';
export const ACHETEURS = ['Coopérative Exemple', 'Négoce Exemple'];
export const INTERVENANTS = ['Vétérinaire Exemple', 'Technicien Exemple'];
export const PRODUITS = [
  { nom: 'Ovivaccin', type: 'Vaccin', cle: 'vaccins', lait: 0, viande: 0, dose: 2, voie: 'Sous-cutanée' },
  { nom: 'Mammicilline', type: 'Traitement', categorie: 'Antibiotique', cle: 'antibiotiques', lait: 7, viande: 14, dose: 5, voie: 'Intramammaire', ordonnance: true },
  { nom: 'Vermiclair', type: 'Traitement', categorie: 'Antiparasitaire', cle: 'antiparasitaires', lait: 3, viande: 21, dose: 10, voie: 'Orale' },
  { nom: 'Inflamoxin', type: 'Traitement', categorie: 'Anti-inflammatoire', cle: 'antiinflammatoires', lait: 2, viande: 10, dose: 1, voie: 'Intramusculaire' }
];
export const CAUSES_ADULTES = ['Entérotoxémie', 'Pneumonie', 'Mammite', 'Accident'];
export const CAUSES_AGNEAUX = ['Diarrhée', 'Écrasé', 'Faiblesse à la naissance'];

// Générateur pseudo-aléatoire à graine (mulberry32) : même plan à chaque fois
function rng(graine) {
  let a = graine >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const jour = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const pad = (n, l) => String(n).padStart(l, '0');

/* Base de même forme que le fichier de démo (150 brebis : 10 de 2019, 15 de 2020, 20 de 2021, 25 de 2022, 25 de 2023, 25 de 2024,
   30 de 2025 ; 6 béliers ; 40 agnelles de l'année, mère et père connus). Indicatif fictif, à 6 chiffres. */
export function construireBaseDemo(indicatif) {
  const r = rng(7);
  const eid = n => '2500' + indicatif + n;
  const brebis = [], beliers = [], agnelles = [];
  const annees = [[0, 10, 2019], [1, 15, 2020], [2, 20, 2021], [3, 25, 2022], [4, 25, 2023], [5, 25, 2024], [6, 30, 2025]];
  annees.forEach(([chiffre, nb, an]) => {
    for (let i = 1; i <= nb; i++) {
      const achetee = an <= 2020 && i > nb - 3;
      const date = achetee ? (an + 1) + '-03-10' : an + '-' + pad(10 + Math.floor(r() * 3), 2) + '-' + pad(1 + Math.floor(r() * 28), 2);
      brebis.push({ id: 'B' + chiffre + pad(i, 4), eid: eid(chiffre + pad(i, 4)), createdAt: 1, dateEntree: date, pere: '', mere: '', echographies: [], agnelages: [], sanitaire: [],
        mouvements: [{ type: 'Entrée', date, cause: 'Import Nouveaux animaux (' + (achetee ? 'achetée' : 'née') + ')' }], controleLaitier: [], statut: 'active',
        numeroLongTravailSieol: String(an + 1).slice(2) + pad(i, 4), numeroCourtTravailSieol: String(an + 1).slice(3) + pad(i, 2) });
    }
  });
  ['09001', '19002', '19003', '29004', '39005', '49006'].forEach((n, i) => beliers.push({ id: 'R' + i, eid: eid(n), createdAt: 1, dateEntree: (2021 + i) + '-06-0' + (i + 1), sanitaire: [],
    mouvements: [{ type: 'Entrée', date: (2021 + i) + '-06-0' + (i + 1), cause: 'Import Nouveaux animaux (achetée)' }], statut: 'actif', numeroTravailSieol: 'BEL-0' + (i + 1) }));
  // 40 agnelles : 3 mères à 3, 4 à 2, 23 à 1 (30 mères, nées de 2019 à 2024), père = un bélier
  const meres = brebis.filter(b => b.eid[10] !== '6');
  const choisies = []; const pris = new Set();
  while (choisies.length < 30) { const b = meres[Math.floor(r() * meres.length)]; if (!pris.has(b.eid)) { pris.add(b.eid); choisies.push(b); } }
  const parMere = choisies.map((b, i) => i < 3 ? 3 : i < 7 ? 2 : 1);
  let k = 0;
  choisies.forEach((m, i) => { for (let j = 0; j < parMere[i]; j++) {
    k++; const p = beliers[Math.floor(r() * beliers.length)];
    agnelles.push({ id: 'AG' + k, eid: eid('7' + pad(k, 4)), origine: 'née', dateEntree: '2026-12-05', pere: p.eid.slice(4), mere: m.eid.slice(4), sanitaire: [],
      mouvements: [{ type: 'Entrée', date: '2026-12-05', cause: 'Import Nouveaux animaux (née)' }], numeroLongTravailSieol: '27' + pad(k, 4), numeroCourtTravailSieol: '7' + pad(k, 2) });
  } });
  return { brebis, beliers, agnelles, exploitation: { nom: 'Exploitation de démonstration', indicatifMarquage: indicatif, adresse: 'Lieu-dit Les Prés', campagneMoisDebut: 10, campagneJourDebut: 1, numeroCheptel: '00000001', telephone: '' } };
}

/* Plan des DEUX campagnes d'après la base (le troupeau d'aujourd'hui) :
   - campagne 2026 (01/10/2025 → 30/09/2026) COMPLÈTE : troupeau = brebis de la base sauf les antenaises d'aujourd'hui (nées pendant
     cette campagne : ce sont ses agnelles gardées au tri) + 10 vieilles brebis fictives (n° 9xxxx) réformées, vendues ou mortes ;
     lots IA et éponges, échos, toutes les mises bas, tous les agneaux réglés (tri, ventes, morts), traite, 4 contrôles laitiers,
     tank quotidien en litres entiers, qualité du lait, vides définitives, réformes : Synthèse DÉFINITIVE avant la bascule ;
   - vraie bascule (changement de campagne de l'appli) au 01/10/2026 : les agnelles gardées deviennent les antenaises ;
   - campagne 2027 en cours jusqu'à DATE_DEMO : lots (posés en été), échos, mises bas d'octobre à décembre (agnelles de la base),
     premières ventes, tri, début de traite, 2 contrôles, tank.
   Rien dans le futur. Même plan à chaque fois (graines fixes). */
const ROUND20 = v => Math.round(v / 20) * 20;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function vieillesBrebis(ind) {
  return Array.from({ length: 10 }, (_, i) => {
    const date = '2018-' + pad(10 + (i % 3), 2) + '-' + pad(3 + i * 2, 2);
    return { id: 'V9' + pad(i + 1, 4), eid: '2500' + ind + '9' + pad(i + 1, 4), createdAt: 1, dateEntree: date, pere: '', mere: '', echographies: [], agnelages: [], sanitaire: [],
      mouvements: [{ type: 'Entrée', date, cause: 'Import Nouveaux animaux (née)' }], controleLaitier: [], statut: 'active',
      numeroLongTravailSieol: '19' + pad(i + 1, 4), numeroCourtTravailSieol: '9' + pad(i + 1, 2) };
  });
}

/* Une campagne. P = { an (année de début), brebis (présentes au départ, objets), antenaises (EID), antenaisesAgnelles (lot éponge posé
   sur des agnelles), femelles [{ n (5 chiffres), pere, mere (EID) }] (femelles de la base nées cette campagne), chiffreAgn, nDepart,
   complet, fin, vieilles, ind, graine }. Rend { evenements, tank, prelevements, groupes }. */
function planCampagne(P) {
  const r = rng(P.graine);
  const pick = arr => arr[Math.floor(r() * arr.length)];
  const melange = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const an = P.an, an1 = an + 1, A = (md, y) => (y || an) + '-' + md;
  const ev = [];
  const add = (date, op, args) => { if (date <= P.fin) ev.push({ date, op, args: args || {} }); };
  const estAnt = new Set(P.antenaises);
  const vieilles = new Set((P.vieilles ? [].concat(P.vieilles.reforme, P.vieilles.vides, [P.vieilles.mortePleine]) : []).map(b => b.eid));
  const brebis = P.brebis.slice().sort((a, b) => a.eid.localeCompare(b.eid));
  const adultes = brebis.filter(b => !estAnt.has(b.eid));
  // femelles de la base nées cette campagne : chacune chez sa mère (déclarée dans la base) ; mère inconnue, antenaise ou vieille = une autre adulte
  const femellesParMere = new Map();
  const ajoutF = (eid, f) => { if (!femellesParMere.has(eid)) femellesParMere.set(eid, []); femellesParMere.get(eid).push(f); };
  const possibles = melange(adultes.filter(b => !vieilles.has(b.eid)));
  let k = 0;
  P.femelles.forEach(f => {
    const m = f.mere && adultes.find(b => !vieilles.has(b.eid) && b.eid.slice(-11) === String(f.mere).slice(-11));
    if (m && (femellesParMere.get(m.eid) || []).length < 3) ajoutF(m.eid, f);
    else { let c; do { c = possibles[k++ % possibles.length]; } while ((femellesParMere.get(c.eid) || []).length >= 2); ajoutF(c.eid, f); }
  });
  const meresAgnelles = adultes.filter(b => femellesParMere.has(b.eid));
  const reste = melange(adultes.filter(b => !femellesParMere.has(b.eid) && !vieilles.has(b.eid)));
  const mA = melange(meresAgnelles);
  const nbRE = Math.round(mA.length * 0.6);
  const RE = mA.slice(0, nbRE), MNmeres = mA.slice(nbRE);
  const nIA = 60 - RE.length;
  // vieilles (campagne complète) : 7 dans l'IA directe (6 réformées après le dernier contrôle, 1 morte pendant la traite),
  // 2 vides définitives (1 morte, 1 vendue en réforme), 1 morte pleine avant sa mise bas
  const V = P.vieilles;
  const autres = V ? V.reforme.concat(reste.slice(0, nIA - 7), V.vides, reste.slice(nIA - 7, nIA - 4), [V.mortePleine], reste.slice(nIA - 4)) : reste;   // MNautresPleines[1] = la vieille morte pleine
  if (P.antenaises.length < 20 || meresAgnelles.length < 15 || autres.length < 60) throw new Error('base trop petite pour la démo (' + P.antenaises.length + '/' + meresAgnelles.length + '/' + autres.length + ')');
  const iaAutres = autres.slice(0, nIA);
  const IAdirect = iaAutres.slice(0, 27), IAavortement = iaAutres[27], IAavortee = iaAutres[28], IApseudo = iaAutres[29];
  const IAreste = iaAutres.slice(30), IAresteVides = IAreste.slice(0, 4), IAresteRetour = IAreste.slice(4);
  const MNautres = autres.slice(nIA), MNautresVides = MNautres.slice(0, 4), MNautresPleines = MNautres.slice(4);
  const ant = P.antenaises.slice().sort();
  const EPpleines = ant.slice(0, ant.length - 5), EPvides = ant.slice(-5), EPrattrapees = EPvides.slice(0, 2), EPvidesDef = EPvides.slice(2);
  const DATE_IA = A('06-15'), DATE_EP = A('07-14'), ECHO1 = A('08-28'), ECHO2 = A('09-15'), ECHO_ANT = A('10-06');

  add(DATE_IA, 'lot', { id: 'lot-ia-' + an1, nom: 'IA juin ' + an, mode: 'IA', date: DATE_IA, campagne: an, cible: 'Brebis', eids: RE.concat(iaAutres).map(b => b.eid) });
  add(DATE_EP, 'lot', { id: 'lot-ep-' + an1, nom: 'Éponges antenaises juillet ' + an, mode: 'EP', date: DATE_EP, campagne: an, cible: P.antenaisesAgnelles ? 'Agnelles' : 'Brebis', eids: ant });
  const echo = (eid, stade, special) => ({ eid, stade, special: special || null });
  add(ECHO1, 'echos', { campagne: an, dernier: false, liste: [].concat(IAdirect.map(b => echo(b.eid, 'IA')), [echo(IAavortement.eid, 'IA'), echo(IAavortee.eid, 'IA')],
    RE.map(b => echo(b.eid, 'Vide')), [echo(IApseudo.eid, 'Vide')], IAreste.map(b => echo(b.eid, 'Vide'))) });
  add(ECHO2, 'echos', { campagne: an, dernier: true, liste: [].concat(RE.map(b => echo(b.eid, 'Retour 1')), IAresteRetour.map(b => echo(b.eid, 'Retour 1')), IAresteVides.map(b => echo(b.eid, 'Vide')),
    [echo(IAavortee.eid, 'Vide', 'Avortée'), echo(IApseudo.eid, 'Vide', 'Pseudogestation')],
    MNmeres.map(b => echo(b.eid, 'Fin')), MNautresPleines.map(b => echo(b.eid, 'Milieu')), MNautresVides.map(b => echo(b.eid, 'Vide'))) });
  // antenaises : écho après le changement de campagne (elles sont brebis à cette date)
  add(ECHO_ANT, 'echos', { campagne: an, dernier: true, liste: [].concat(EPpleines.map(e => echo(e, 'Début')), EPrattrapees.map(e => echo(e, 'Retour 1')), EPvidesDef.map(e => echo(e, 'Vide'))) });
  add(A('10-05'), 'soinCollectif', { produit: 'Ovivaccin', eids: brebis.map(b => b.eid).concat(P.antenaisesAgnelles ? ant : []).filter((e, i, t) => t.indexOf(e) === i), intervenant: 'Éleveur' });
  add(A('10-08'), 'journal', { type: 'Tonte', note: 'Tonte des antenaises avant les mises bas.' });

  // ---- Mises bas (dates dans les zones où l'appli pose le code d'office)
  let nAgneau = P.nDepart;
  const nouveauN = () => P.chiffreAgn + pad(++nAgneau, 4);
  const portee = () => { const x = r(); return x < 0.45 ? 1 : x < 0.95 ? 2 : 3; };
  const sexe = () => (r() < 0.5 ? 'Mâle' : 'Femelle');
  const misesBas = [];
  const etaler = (liste, debut, fin) => liste.map((b, i) => ({ b, date: jour(debut, Math.round(i * (Date.parse(fin) - Date.parse(debut)) / 86400000 / Math.max(1, liste.length - 1))) }));
  const avecFemelles = (eid, date, code) => {
    const fem = femellesParMere.get(eid).map(f => ({ sexe: 'Femelle', n: f.n, pere: f.pere, base: true }));
    const lambs = fem.slice();
    if (fem.length === 1 && r() < 0.45) lambs.push({ sexe: 'Mâle', n: nouveauN() });
    misesBas.push({ eid, date, code, lambs });
  };
  const nouveaux = (eid, date, code, max) => { let n = portee(); if (max) n = Math.min(n, max); misesBas.push({ eid, date, code, lambs: Array.from({ length: n }, () => ({ sexe: sexe(), n: nouveauN() })) }); };
  etaler(MNmeres, A('10-12'), A('11-28')).forEach(x => avecFemelles(x.b.eid, x.date, 'MN'));
  etaler(RE, A('11-22'), A('12-09')).forEach(x => avecFemelles(x.b.eid, x.date, 'RE'));
  etaler(IAdirect, A('11-06'), A('11-14')).forEach(x => nouveaux(x.b.eid, x.date, 'IA'));
  etaler(EPpleines, A('12-05'), A('12-13')).forEach(x => nouveaux(x.b, x.date, 'EP', 2));
  etaler(IAresteRetour, A('12-10'), A('12-20')).forEach(x => nouveaux(x.b.eid, x.date, 'RE'));
  etaler(EPrattrapees.map(e => ({ eid: e })), A('12-24'), A('01-05', an1)).forEach(x => nouveaux(x.b.eid, x.date, 'RE', 2));
  etaler(MNautresPleines.filter((b, i) => i !== 1), A('12-08'), A('01-25', an1)).forEach(x => nouveaux(x.b.eid, x.date, 'MN'));   // [1] meurt pleine le 28/10
  misesBas.forEach(m => { m.lambs.forEach(l => { l.ne = m.date; l.mere = m.eid; }); });
  const ia = misesBas.filter(m => m.code === 'IA');
  ia.filter(m => m.lambs.length === 2).slice(0, 3).forEach((m, i) => { m.lambs[1] = { sexe: 'Mort-né', sexeMortNe: i === 1 ? 'Femelle' : 'Mâle', cause: i === 0 ? 'Faiblesse à la naissance' : '', ne: m.date, mere: m.eid }; });
  const donneuse = ia.find(m => m.lambs.length === 3) || ia.filter(m => m.lambs.length === 2 && m.lambs.every(l => l.sexe !== 'Mort-né'))[0];
  const adoptive = ia.find(m => m.lambs.length === 1 && m.eid !== donneuse.eid);
  donneuse.lambs[donneuse.lambs.length - 1].adoptive = adoptive.eid;
  // campagne en cours : les agneaux des deux derniers jours ne sont pas encore bouclés
  if (!P.complet) misesBas.filter(m => m.date >= jour(P.fin, -1)).forEach(m => m.lambs.forEach(l => { if (l.sexe !== 'Mort-né' && !l.base) l.n = ''; }));
  misesBas.forEach(m => add(m.date, 'miseBas', m));
  add(A('10-25'), 'avortement', { eid: IAavortement.eid, nb: 2, traite: true });

  // ---- Soins, morts
  // agneau soigné : campagne complète = un agneau de l'IA ; campagne en cours = un agneau encore là aujourd'hui (né après le 15/11)
  const lambIA = P.complet ? ia[0].lambs.find(l => l.sexe !== 'Mort-né' && l.n)
    : misesBas.filter(m => m.date >= A('11-15') && m.date <= jour(P.fin, -5)).flatMap(m => m.lambs).find(l => l.sexe === 'Mâle' && l.n);
  add(A('10-20'), 'soin', { eid: MNautresPleines[0].eid, produit: 'Vermiclair', intervenant: 'Éleveur', motif: 'Strongles' });
  add(P.complet ? A('11-16') : jour(lambIA.ne, 3), 'soin', { eid: '2500' + P.ind + lambIA.n, produit: 'Inflamoxin', intervenant: INTERVENANTS[0], motif: 'Boiterie' });
  const sorties = new Map();   // eid brebis -> date de sortie
  const sortieBrebis = (eid, date, type, cause) => { add(date, 'sortieBrebis', { eid, type, cause }); sorties.set(eid, date); };
  sortieBrebis(MNautresPleines[1].eid, A('10-28'), 'Mort', 'Entérotoxémie');
  sortieBrebis(MNautresVides[0].eid, A('11-10'), 'Mort', 'Pneumonie');
  const mortsAgneaux = new Map();   // n -> date
  const agneauMort1 = ia[2].lambs.find(l => l.sexe === 'Mâle' && l.n) || ia[2].lambs.find(l => l.n && !l.base);
  const mereRE = misesBas.filter(m => m.code === 'RE' && m.date <= A('11-28')).find(m => m.lambs.some(l => l.sexe === 'Mâle' && l.n));
  const agneauMort2 = mereRE ? mereRE.lambs.find(l => l.sexe === 'Mâle' && l.n) : null;
  add(A('11-20'), 'mortAgneau', { n: agneauMort1.n, cause: 'Diarrhée' }); mortsAgneaux.set(agneauMort1.n, A('11-20'));
  if (agneauMort2) { add(A('12-03'), 'mortAgneau', { n: agneauMort2.n, cause: 'Écrasé' }); mortsAgneaux.set(agneauMort2.n, A('12-03')); }

  // ---- Devenir des agneaux : séances de tri (femelles d'au moins 25 jours), vente le lendemain (mâles et écartées)
  // séances de tri / vente : tous les 10 jours (campagne complète), toutes les semaines et la veille d'aujourd'hui (campagne en cours)
  const seances = [];
  const pas = P.complet ? 10 : 7, derniere = P.complet ? A('02-28', an1) : jour(P.fin, -1);
  for (let d = A('11-10'); d <= derniere; d = jour(d, pas)) seances.push(d);
  if (seances[seances.length - 1] !== derniere && !P.complet) seances.push(derniere);
  const vivants = misesBas.flatMap(m => m.lambs).filter(l => l.sexe !== 'Mort-né' && l.n && !mortsAgneaux.has(l.n));
  const regle = new Map(), ecartees = new Set();   // n -> date où l'agneau est réglé (gardée, vendu) ; écartées au tri
  mortsAgneaux.forEach((d, n) => regle.set(n, d));
  seances.forEach(s => {
    const ageMin = l => (!P.complet && l.base ? 20 : 25);   // campagne en cours : les agnelles du fichier triées dès 20 jours
    const prets = vivants.filter(l => !regle.has(l.n) && jour(l.ne, ageMin(l)) <= s);
    const fem = prets.filter(l => l.sexe === 'Femelle' && !ecartees.has(l.n));
    const garder = fem.filter(l => l.base).map(l => l.n), ecarter = fem.filter(l => !l.base).map(l => l.n);
    if (garder.length || ecarter.length) add(s, 'tri', { garder, ecarter });
    garder.forEach(n => regle.set(n, s)); ecarter.forEach(n => ecartees.add(n));
    // vente le lendemain : mâles et écartées d'au moins 30 jours (une écartée plus jeune attend la séance suivante)
    const vendre = prets.filter(l => !(l.sexe === 'Femelle' && l.base) && jour(l.ne, 30) <= jour(s, 1)).map(l => l.n);
    if (vendre.length) add(jour(s, 1), 'venteAgneaux', { n: vendre, acheteur: ACHETEURS[0] });
    vendre.forEach(n => regle.set(n, jour(s, 1)));
  });

  // ---- Traite : une mère est mise à la traite quand tous les agneaux qu'elle élève sont réglés
  // dernière vieille de l'IA directe : morte pendant la traite ; 6 autres réformées (vendues) après le dernier contrôle
  if (V) sortieBrebis(V.reforme[6].eid, A('04-10', an1), 'Mort', 'Mammite');
  const eleves = new Map();
  misesBas.forEach(m => m.lambs.forEach(l => { if (l.sexe === 'Mort-né') return; const e = l.adoptive || m.eid; if (!eleves.has(e)) eleves.set(e, []); eleves.get(e).push(l); }));
  const debutsTraite = [];
  misesBas.forEach(m => {
    const ls = eleves.get(m.eid) || [];
    if (ls.some(l => !l.n || !regle.has(l.n))) return;   // agneau pas encore réglé (ou pas bouclé) : allaitante
    const d = ls.length ? ls.map(l => regle.get(l.n)).sort().pop() : jour(m.date, 3);
    if (sorties.has(m.eid) && sorties.get(m.eid) <= d) return;
    debutsTraite.push({ eid: m.eid, debut: d, ant: estAnt.has(m.eid), vieille: vieilles.has(m.eid) });
  });
  debutsTraite.push({ eid: IAavortement.eid, debut: A('10-28'), ant: false, vieille: vieilles.has(IAavortement.eid) });
  debutsTraite.sort((a, b) => a.debut.localeCompare(b.debut) || a.eid.localeCompare(b.eid));
  // pas traites : une mère de triplés (allaitante) et, pour la campagne complète, une vieille au pis abîmé ; les autres traites
  const triple = misesBas.find(m => m.lambs.filter(l => l.sexe !== 'Mort-né').length === 3 && debutsTraite.some(t => t.eid === m.eid));
  const pasTraites = new Set([triple ? triple.eid : debutsTraite[debutsTraite.length - 1].eid]);
  const finTraite = A('08-20', an1);
  const traites = debutsTraite.filter(t => !pasTraites.has(t.eid) && t.debut <= P.fin);
  debutsTraite.filter(t => pasTraites.has(t.eid) && t.debut <= P.fin).forEach(t => add(t.debut, 'pasTraite', { eid: t.eid }));
  const dateReforme = A('07-20', an1);
  traites.forEach(t => {
    add(t.debut, 'miseTraite', { eids: [t.eid] });
    t.pic = (t.vieille ? 1.0 + 0.6 * r() : 1.3 + 1.1 * r()) * (t.ant ? 0.75 : 1);
    t.fin = sorties.has(t.eid) ? sorties.get(t.eid) : V && V.reforme.slice(0, 6).some(b => b.eid === t.eid) ? dateReforme : finTraite;
  });
  const litres = (t, d) => {
    if (d < t.debut || d >= t.fin) return 0;
    const k = (Date.parse(d) - Date.parse(t.debut)) / 86400000;
    const y = t.pic * (k < 25 ? 0.8 + 0.2 * k / 25 : Math.max(0, 1 - (k - 25) / 290));
    return y < 0.35 ? 0 : y;
  };
  // tarie = premier jour sans lait (rendement trop bas) avant la fin prévue
  traites.forEach(t => { let d = t.debut; while (d < t.fin && litres(t, d) > 0) d = jour(d, 1); t.tarie = d; t.fin = d; });
  // ---- Tank : un relevé par jour de traite, litres entiers = lait des brebis traites ce jour-là
  const tank = [];
  if (traites.length) for (let d = traites[0].debut; d <= P.fin && d < finTraite; d = jour(d, 1)) {
    const q = Math.round(traites.reduce((s, t) => s + litres(t, d), 0));
    if (q > 0) tank.push({ date: d, quantite: q });
  }
  const tankDu = d => (tank.find(x => x.date === d) || {}).quantite || null;
  // ---- Contrôles laitiers (CLS) : quantité de l'éprouvette en mL, multiple de 20, de 100 à 2 500 ; tarie depuis = code 09 sans lait
  const datesCtl = P.complet ? [A('01-20', an1), A('03-17', an1), A('05-12', an1), A('07-07', an1)] : [P.fin];   // campagne en cours : 1er contrôle aujourd'hui
  datesCtl.forEach((d, i) => {
    const liste = [];
    traites.forEach(t => {
      if (t.debut > d || (sorties.has(t.eid) && sorties.get(t.eid) <= d)) return;
      const y = litres(t, d);
      if (y > 0) liste.push({ eid: t.eid, q: clamp(ROUND20(y * (0.92 + 0.16 * r()) * 1000), 100, 2500) });
      else if (t.tarie <= d && i > 0 && t.debut <= datesCtl[i - 1]) liste.push({ eid: t.eid, q: null, anomalie: 9 });
    });
    add(d, 'controle', { n: i + 1, campagne: an, tank: tankDu(d), liste });
  });
  if (V) add(dateReforme, 'venteBrebis', { eids: V.reforme.slice(0, 6).map(x => x.eid), acheteur: ACHETEURS[1] });
  if (V) add(A('12-02'), 'venteBrebis', { eids: [MNautresVides[1].eid], acheteur: ACHETEURS[1] });
  if (!P.complet) add(A('12-02'), 'venteBrebis', { eids: IAresteVides.slice(0, 3).map(b => b.eid), acheteur: ACHETEURS[1] });
  // mammite soignée pendant la traite
  const t0 = traites.find(t => !t.vieille);
  if (t0) add(jour(t0.debut, P.complet ? 40 : 15) <= P.fin ? jour(t0.debut, P.complet ? 40 : 15) : P.fin, 'soin', { eid: t0.eid, produit: 'Mammicilline', intervenant: INTERVENANTS[0], motif: 'Mammite' });
  // ---- Qualité du lait : prélèvements les 5, 15 et 25 du mois, volume = relevé du jour
  const prelevements = [];
  tank.filter(x => ['05', '15', '25'].includes(x.date.slice(8))).forEach((x, i) => {
    prelevements.push({ date: x.date, volumeLait: x.quantite, tb: Math.round((66 + 10 * r()) * 10) / 10, tp: Math.round((50 + 7 * r()) * 10) / 10, cellules: 300000 + Math.round(r() * 60) * 10000,
      floreTotale: 10000 + Math.round(r() * 50) * 1000, coliformes: 5 + Math.round(r() * 50), butyriques: 100 + Math.round(r() * 14) * 100, listeria: 'negatif', salmonelles: 'negatif' });
  });
  add(A('11-25'), 'journal', { type: 'Visite vétérinaire', note: 'Visite sanitaire annuelle, rien à signaler.' });
  return { evenements: ev, tank, prelevements,
    groupes: { misesBas: misesBas.filter(m => m.date <= P.fin).length + 1, traites: traites.length, IAdirect, RE, MNautresPleines, IAavortee, lambIA, ia, femellesGardees: [...regle.keys()].filter(n => vivants.some(l => l.n === n && l.base)) } };
}

export function planDemo(base) {
  const ind = base.exploitation.indicatifMarquage;
  const chiffre = b => b.eid[10];
  // millésimes de la base : antenaises d'aujourd'hui = le plus jeune (nées pendant la campagne 2026), celles de la campagne 2026 = le suivant
  const anEntree = b => +String(b.dateEntree || '0').slice(0, 4);
  const anJeune = base.brebis.reduce((m, b) => Math.max(m, anEntree(b)), 0);
  const cJeune = chiffre(base.brebis.find(b => anEntree(b) === anJeune));
  const ant27 = base.brebis.filter(b => chiffre(b) === cJeune);
  const anPrec = base.brebis.filter(b => chiffre(b) !== cJeune).reduce((m, b) => Math.max(m, anEntree(b)), 0);
  const cPrec = chiffre(base.brebis.find(b => chiffre(b) !== cJeune && anEntree(b) === anPrec));
  const vieilles = vieillesBrebis(ind);
  // antenaises de la campagne 2026 : agnelles passées brebis au changement de campagne du 01/10/2025 (comptées dans le renouvellement)
  const brebis26 = base.brebis.filter(b => chiffre(b) !== cJeune).map(b => chiffre(b) !== cPrec ? b
    : Object.assign({}, b, { mouvements: (b.mouvements || []).concat([{ type: 'Entrée', date: '2025-10-01', cause: 'Renouvellement (agnelle devenue brebis)' }]) })).concat(vieilles);
  const V = { reforme: vieilles.slice(0, 7), vides: vieilles.slice(7, 9), mortePleine: vieilles[9] };
  const nMax = (liste, c) => liste.reduce((m, x) => x.eid[10] === c ? Math.max(m, +x.eid.slice(-4)) : m, 0);
  const mereDe = b => b.mereEid || (b.mere ? '2500' + String(b.mere).slice(-11) : '');
  const p26 = planCampagne({ an: 2025, brebis: brebis26, antenaises: brebis26.filter(b => chiffre(b) === cPrec).map(b => b.eid), antenaisesAgnelles: false,
    femelles: ant27.map(b => ({ n: b.eid.slice(-5), pere: b.pere || '', mere: mereDe(b) })), chiffreAgn: cJeune, nDepart: nMax(ant27, cJeune),
    complet: true, fin: '2026-09-30', vieilles: V, ind, graine: 2026 });
  const p27 = planCampagne({ an: 2026, brebis: base.brebis.filter(b => chiffre(b) !== cJeune), antenaises: ant27.map(b => b.eid), antenaisesAgnelles: true,
    femelles: base.agnelles.map(a => ({ n: a.eid.slice(-5), pere: a.pere || '', mere: a.motherEid || (a.mere ? '2500' + String(a.mere).slice(-11) : '') })), chiffreAgn: base.agnelles[0].eid[10],
    nDepart: nMax(base.agnelles, base.agnelles[0].eid[10]), complet: false, fin: DATE_DEMO, ind, graine: 2027 });
  const ev = [];
  const add = (date, op, args) => ev.push({ date, op, args: args || {} });
  add('2025-05-02', 'reglages', { produits: PRODUITS, acheteurs: ACHETEURS, intervenants: INTERVENANTS, causes: CAUSES_ADULTES, causesAgneaux: CAUSES_AGNEAUX });
  ev.push(...p26.evenements);
  // relevés du tank et prélèvements de la campagne 2026 enregistrés AVANT le changement de campagne (la Synthèse figée en tient compte)
  add('2026-09-30', 'tank', { releves: p26.tank, prelevements: p26.prelevements });
  add('2026-09-30', 'controleSynthese', {});
  add('2026-10-01', 'bascule', { debut: '2026-10-01', fin: '2027-09-30' });
  add('2026-10-02', 'numerosTravail', { liste: ant27.map(b => ({ eid: b.eid, court: b.numeroCourtTravailSieol || null, long: b.numeroLongTravailSieol || null })) });
  ev.push(...p27.evenements);
  // notes
  const g = p27.groupes;
  const gardee = g.femellesGardees[0];
  add(DATE_DEMO, 'notes', { notes: [
    { cle: { brebis: p26.groupes.IAdirect[10].eid }, date: '2026-02-14', texte: 'Bonne laitière, à garder.', categorie: null },
    { cle: { brebis: g.IAavortee.eid }, date: '2026-09-15', texte: 'Avortée à l\'écho, réforme à prévoir.', categorie: null },
    { cle: { brebis: g.RE[0].eid }, date: '2026-11-23', texte: 'Mise bas difficile, aidée.', categorie: null },
    { cle: { belier: base.beliers[0].eid }, date: '2026-10-02', texte: 'Boite de l\'antérieur droit, parage fait.', categorie: null },
    { cle: { agneau: g.lambIA.n }, date: jour(g.lambIA.ne, 3), texte: 'Boiterie, traité.', categorie: null }].concat(gardee ? [{ cle: { agnelle: gardee }, date: '2026-11-20', texte: 'Belle conformation, mère bonne laitière.', categorie: null }] : []) });
  add(DATE_DEMO, 'tank', { releves: p27.tank, prelevements: p27.prelevements });
  ev.sort((a, b) => a.date.localeCompare(b.date));
  return { evenements: ev, brebisDepart: brebis26, groupes: { misesBas26: p26.groupes.misesBas, misesBas27: p27.groupes.misesBas, misesBas: p27.groupes.misesBas, traites26: p26.groupes.traites, traites27: p27.groupes.traites } };
}

/* Opérations jouées DANS la page (texte injecté une fois). Chaque op lit la base au moment du geste. */
export function opsDemo() {
  const parEid = e => (DB.brebis || []).find(b => cleanEid(b.eid) === cleanEid(e));
  const agneauParN = n => { for (const s of DB.brebis) for (const ag of (s.agnelages || [])) for (const l of (ag.lambs || [])) if (l.eid && cleanEid(l.eid).endsWith(n)) return { l, s, ag }; return null; };
  const err = m => { throw new Error('démo : ' + m); };
  window.__demoOps = {
    reglages(a) {
      // compte ouvert pour la campagne 2026 (01/10/2025 → 30/09/2026) ; la campagne 2027 viendra par le changement de campagne de l'appli
      DB.campagneDebut = 2025; DB.campagneDateDebut = '2025-10-01'; DB.campagneDateFin = '2026-09-30'; DB.campagneDateDemarrage = '2025-10-01'; DB.campagneInitialisee = true;
      DB.bilanEconomiqueActif = false; DB.bilanEconomiqueDisponible = false;   // compte neuf : pas de Bilan économique
      DB.schemaDonnees = schemaVersionsListes();   // compte neuf : fiches et listes rangées par versions dès le départ (comme une sauvegarde d'aujourd'hui)
      DB.exploitation = Object.assign({}, DB.exploitation, { typeSuivi: 'cls', nbControlesSuivi: 4, campagneMoisDebut: 10, campagneJourDebut: 1 });
      DB.acheteurs = a.acheteurs.slice(); DB.intervenants = a.intervenants.slice();
      DB.causesMortalite = a.causes.slice(); DB.causesMortaliteAgneaux = a.causesAgneaux.slice();
      DB.produits = DB.produits || {};
      a.produits.forEach(p => {
        DB.produits[p.cle] = DB.produits[p.cle] || [];
        if (!DB.produits[p.cle].includes(p.nom)) DB.produits[p.cle].push(p.nom);
        ecrireFicheProduit(p.nom, { delaiLait: p.lait, delaiViande: p.viande, surOrdonnance: !!p.ordonnance });
      });
      saveData(DB);
    },
    lot(a) {
      const animaux = a.eids.map(e => parEid(e) || (DB.agnelles || []).find(x => cleanEid(x.eid) === cleanEid(e)) || err('lot : ' + e));
      const lot = creerLotReproductionJournalise({ id: a.id, nom: a.nom, mode: a.mode, cible: a.cible, dateCreation: a.date, dateEvenement: a.date, campagneMisesBas: a.campagne }, a.eids);
      animaux.forEach(b => { b.modesRepro = b.modesRepro || []; b.modesRepro.push({ date: a.date, mode: a.mode, campagne: campagneMisesBasDuLot(lot), codeSieol: REPRO_CODE_SIEOL[a.mode], lotId: lot.id }); });
      saveData(DB);
    },
    echos(a) {
      a.liste.forEach(x => {
        const b = parEid(x.eid) || err('écho : ' + x.eid);
        b.echographies = b.echographies || [];
        b.echographies.push({ id: idAleatoireElement(), type: 'stade', date: jourAujourdhuiISO(), stade: x.stade, agneaux: null, nombreAgneaux: null, special: x.special, parasitisme: null, campagne: a.campagne });
        if (a.dernier && x.stade === 'Vide') marquerVideDefinitive(b, a.campagne);
      });
      saveData(DB);
    },
    miseBas(a) {
      const b = parEid(a.eid) || err('mise bas : ' + a.eid);
      const s = situationReproMiseBas(b, a.date);
      if ((s.code || null) !== a.code) err('code repro ' + a.eid + ' ' + a.date + ' : attendu ' + a.code + ', appli ' + JSON.stringify(s.code));
      const lambs = a.lambs.map(l => l.sexe === 'Mort-né' ? { sexe: 'Mort-né', sexeMortNe: l.sexeMortNe, cause: l.cause } : { sexe: l.sexe, eid: l.n, adopte: !!l.adoptive, adoptNum: l.adoptive || '' });
      const c = construireAgnelageMiseBas(b, { date: a.date, codeRepro: s.code, lambs });
      if (c.erreur) err('mise bas ' + a.eid + ' : ' + c.erreur);
      a.lambs.forEach((l, i) => { if (l.pere && c.agnelage.lambs[i].eid) c.agnelage.lambs[i].pere = l.pere; });
      const r = enregistrerMiseBas(b, c.agnelage);
      if (!r.ok) err('mise bas non enregistrée ' + a.eid);
    },
    avortement(a) {
      const b = parEid(a.eid);
      const c = construireAvortement(b, { date: jourAujourdhuiISO(), nbAvortons: a.nb, traite: a.traite });
      if (c.erreur) err(c.erreur);
      if (!enregistrerMiseBas(b, c.agnelage).ok) err('avortement');
    },
    soinCollectif(a) {
      const p = a.produit, f = ficheProduit(p), t = typeSoinProduit(p);
      const modele = construireSoinCarnet({ type: t.type, categorie: t.categorie, produit: p, dateDebut: jourAujourdhuiISO(), dureeJours: '1', dose: '2', voie: 'Sous-cutanée', faitPar: a.intervenant,
        delaiLait: String(f.delaiLait), delaiViande: String(f.delaiViande), commentaire: '', ordonnance: '', prescripteur: '', motif: '', lot: '', peremption: '', veterinaireResponsable: '' });
      const soinId = 'S-' + Date.now().toString(36) + '-demo', collectifId = 'TC-' + Date.now().toString(36) + '-demo';
      a.eids.forEach(e => { const b = parEid(e); b.sanitaire = b.sanitaire || []; b.sanitaire.push(Object.assign({}, modele, { id: soinId, collectif: true, collectifId })); });
      DB.traitementsCollectifs = DB.traitementsCollectifs || [];
      DB.traitementsCollectifs.push({ id: collectifId, categorie: 'brebis', type: modele.type, sousType: modele.sousType, produit: p, date: modele.date, quantiteCc: modele.quantiteCc, intervenant: modele.intervenant, commentaire: '', membres: a.eids.slice(), numeroOrdonnance: null, createdAt: Date.now(), source: 'carnet-pc' });
      saveData(DB);
    },
    soin(a) {
      const p = a.produit, f = ficheProduit(p), t = typeSoinProduit(p);
      const cible = parEid(a.eid) || (agneauParN(a.eid.slice(-5)) || {}).l || err('soin : ' + a.eid);
      const soin = construireSoinCarnet({ type: t.type, categorie: t.categorie, produit: p, dateDebut: jourAujourdhuiISO(), dureeJours: '1', dose: '5', voie: '', faitPar: a.intervenant,
        delaiLait: String(f.delaiLait), delaiViande: String(f.delaiViande), commentaire: '', ordonnance: '', prescripteur: '', motif: a.motif || '', lot: '', peremption: '', veterinaireResponsable: '' });
      soin.id = 'S-' + Date.now().toString(36) + '-demo';
      cible.sanitaire = cible.sanitaire || []; cible.sanitaire.push(soin);
      saveData(DB);
    },
    // Fin de la campagne 2026 : Synthèse DÉFINITIVE (rien à régulariser), sans écart
    controleSynthese() {
      const bt = bilanTechniqueData();
      if (bt.provisoire) err('Synthèse encore provisoire avant le changement de campagne : ' + JSON.stringify(bt.restes) + ' ' + JSON.stringify(bilanARegulariserData().groupes.aRegulariser.map(x => x.sheep ? x.sheep.eid : x.eid || x)).slice(0, 300) + ' sorties ' + JSON.stringify(sortiesARegulariserData()).slice(0, 300));
      if (bt.ecarts.length) err('Synthèse avec écart : ' + bt.ecarts.map(e => e.texte).join(' | '));
    },
    // Vrai changement de campagne de l'appli (appareil jamais connecté : bascule locale ; la sauvegarde visible est simulée)
    async bascule(a) {
      sauvegardeVisibleAvantMutation = async () => ({ ok: true });
      purgeOldAutoBackups = async () => {};
      const r = await executerChangementCampagne({ debut: a.debut, fin: a.fin });
      if (!r || !r.ok) err('changement de campagne : ' + JSON.stringify(r));
      if ((r.agnellesEnConflit || []).length || (r.agneauxSortisInventaire || 0)) err('changement de campagne : ' + JSON.stringify(r));
    },
    // n° de travail des antenaises (comme l'import « N° de travail »)
    numerosTravail(a) {
      a.liste.forEach(x => { const b = parEid(x.eid) || err('n° de travail : ' + x.eid); if (x.court) b.numeroCourtTravailSieol = x.court; if (x.long) b.numeroLongTravailSieol = x.long; });
      saveData(DB);
    },
    sortieBrebis(a) { const b = parEid(a.eid); CATEGORIE_ANIMAL_CONFIG.brebis.applySortie(b, a.type, a.cause, null, jourAujourdhuiISO(), null); saveData(DB); },
    venteBrebis(a) {
      const animaux = animauxMouvementPc('brebis').filter(x => a.eids.some(e => cleanEid(e) === cleanEid(x.eid)));
      if (animaux.length !== a.eids.length) err('vente brebis');
      appliquerMouvementCollectifPc({ categorie: 'brebis', type: TYPE_MVT.VENTE, cause: null, acheteur: a.acheteur, date: jourAujourdhuiISO(), animaux }, null);
    },
    venteAgneaux(a) {
      const animaux = animauxMouvementPc('agneaux').filter(x => a.n.some(n => x.eid && cleanEid(x.eid).endsWith(n)));
      if (animaux.length !== a.n.length) err('vente agneaux : ' + animaux.length + '/' + a.n.length);
      appliquerMouvementCollectifPc({ categorie: 'agneaux', type: TYPE_MVT.VENTE, cause: null, acheteur: a.acheteur, date: jourAujourdhuiISO(), animaux }, null);
    },
    mortAgneau(a) {
      const x = agneauParN(a.n) || err('mort agneau ' + a.n);   // « Déclarer mort » sur la fiche de l'agneau : même écriture que le mouvement d'agneau
      CATEGORIE_ANIMAL_CONFIG.agneaux.applySortie(x.l, TYPE_MVT.MORT, a.cause, null, jourAujourdhuiISO(), undefined);
      saveData(DB);
    },
    tri(a) {
      const cands = (typeof candidatsTriAgnelles === 'function' ? candidatsTriAgnelles() : null);
      const trouve = n => { const x = agneauParN(n); if (!x) err('tri : ' + n); return { lamb: x.l, motherEid: x.s.eid, date: x.ag.date }; };
      a.garder.forEach(n => { if (!garderAgnelleTri(trouve(n))) err('garder ' + n); });
      a.ecarter.forEach(n => { if (!ecarterAgnelleTri(trouve(n))) err('écarter ' + n); });
      return cands ? cands.length : null;
    },
    pasTraite(a) { marquerNonTraite(parEid(a.eid) || err('pas traite ' + a.eid), (DB.motifsNonTraite || [])[0] || ''); saveData(DB); },
    miseTraite(a) { a.eids.forEach(e => marquerMiseTraite(parEid(e) || err('mise à la traite ' + e))); saveData(DB); },
    controle(a) {
      a.liste.forEach(x => { const b = parEid(x.eid) || err('contrôle ' + x.eid); b.controleLaitier = b.controleLaitier || []; b.controleLaitier.push(Object.assign({ id: idAleatoireElement(), campagne: a.campagne, controle: a.n, date: jourAujourdhuiISO(), quantite: x.q }, x.anomalie ? { anomalie: x.anomalie } : {})); });
      // résumé du troupeau, comme l'import SIEOL du contrôle laitier (suivi CLS) : l'Accueil le lit
      const avecLait = a.liste.filter(x => x.q), total = avecLait.reduce((s, x) => s + x.q, 0);
      upsertResumeControleLaitier(a.campagne, a.n, { date: jourAujourdhuiISO(), laitTotal: a.tank || Math.round(total / 1000), laitControle: Math.round(total / 1000), coefAc: null, nbBrebis: avecLait.length, nbEch: null,
        nbAntenaises: null, laitAntenaises: null, nbAdultes: null, laitAdultes: null, laitTroupeau: Math.round(total / avecLait.length) });
      saveData(DB);
    },
    tank(a) {   // ajoutés aux relevés déjà là (un relevé par date)
      const dates = new Set(a.releves.map(x => x.date));
      DB.laitTank = (DB.laitTank || []).filter(x => !dates.has(x.date)).concat(a.releves.map(x => ({ id: nouvelIdFiche(), date: x.date, quantite: x.quantite })));
      DB.prelevementsQualite = (DB.prelevementsQualite || []).concat(a.prelevements.map(x => Object.assign({ id: nouvelIdFiche() }, x)));
      saveData(DB);
    },
    journal(a) { DB.journal = DB.journal || []; DB.journal.push({ type: a.type, date: jourAujourdhuiISO(), note: a.note }); saveData(DB); },
    notes(a) {
      a.notes.forEach(n => {
        let cible = null;
        if (n.cle.brebis) cible = parEid(n.cle.brebis);
        else if (n.cle.belier) cible = (DB.beliers || []).find(b => cleanEid(b.eid) === cleanEid(n.cle.belier));
        else if (n.cle.agneau) cible = (agneauParN(n.cle.agneau) || {}).l;
        else if (n.cle.agnelle) cible = (DB.agnelles || []).find(x => cleanEid(x.eid).endsWith(n.cle.agnelle));
        if (!cible) err('note : ' + JSON.stringify(n.cle));
        cible.notes = cible.notes || [];
        cible.notes.push({ id: idAleatoireElement(), date: n.date, texte: n.texte });
      });
      saveData(DB);
    }
  };
}

/* Joue le plan dans la page (déjà chargée sur l'appli, base vide), à partir de la base d'animaux. Rend le JSON de la sauvegarde
   (même contenu que « Exporter mes données »). */
export async function fabriquerCompteDemo(page, base) {
  const plan = planDemo(base);
  // le troupeau au départ de la campagne 2026 : la base sans les antenaises d'aujourd'hui (nées pendant cette campagne) + les vieilles
  await page.clock.setFixedTime(new Date('2025-05-01T09:00:00'));
  await page.evaluate(b => {
    const vide = migrateData({ brebis: [] });
    DB = migrateData(Object.assign(vide, { brebis: b.brebis, beliers: b.beliers, agnelles: [], exploitation: Object.assign({}, vide.exploitation, b.exploitation) }));
    saveData(DB);
  }, { brebis: plan.brebisDepart, beliers: base.beliers, exploitation: base.exploitation });
  await page.evaluate('(' + opsDemo.toString() + ')()');
  let jourPrec = null, rang = 0;
  for (const e of plan.evenements) {
    rang = e.date === jourPrec ? rang + 1 : 0; jourPrec = e.date;
    await page.clock.setFixedTime(new Date(e.date + 'T08:00:00').getTime() + rang * 7 * 60000);
    await page.evaluate(([op, args]) => window.__demoOps[op](args), [e.op, e.args]);
  }
  await page.clock.setFixedTime(new Date(DATE_DEMO + 'T18:00:00'));
  return { json: await page.evaluate(() => JSON.stringify(DB, null, 2)), plan };
}
