/* Compte de démonstration : une campagne complète et cohérente (aucune donnée réelle), fabriquée PAR L'APPLI.
   Le plan (qui, quand, quoi) est calculé ici, en Node, de façon déterministe (graine fixe) ; chaque saisie est ensuite jouée
   DANS la page avec les fonctions d'Ovilog (creerLotReproductionJournalise, construireAgnelageMiseBas, enregistrerMiseBas,
   construireSoinCarnet, appliquerMouvementCollectifPc, garderAgnelleTri, marquerMiseTraite…), l'horloge de la page étant
   placée à la date de chaque saisie. Rien n'est écrit à la main dans la base, hors les listes de réglages et les relevés.

   Base : les animaux d'un fichier « Nouveaux animaux » importé (brebis, béliers, agnelles de l'année avec mère et père) ;
   construireBaseDemo(indicatif) en fabrique une de même forme (indicatif fictif) pour le test permanent.
   Campagne : début le 01/10/2026 (campagne 2027), « aujourd'hui » = DATE_DEMO. */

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

/* Plan de la campagne d'après la base : groupes, dates, portées, puis la liste ordonnée des saisies { date, op, args }. */
export function planDemo(base) {
  const r = rng(2027);
  const pick = arr => arr[Math.floor(r() * arr.length)];
  const melange = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const ind = base.exploitation.indicatifMarquage;
  const nat = e => String(e).slice(-11);
  const brebis = base.brebis.slice().sort((a, b) => a.eid.localeCompare(b.eid));
  const parNat = new Map(brebis.map(b => [nat(b.eid), b]));
  const femellesParMere = new Map();
  base.agnelles.forEach(a => { const m = parNat.get(nat(a.mere)); if (!m) throw new Error('mère inconnue : ' + a.mere); if (!femellesParMere.has(m.eid)) femellesParMere.set(m.eid, []); femellesParMere.get(m.eid).push(a); });
  const meresAgnelles = brebis.filter(b => femellesParMere.has(b.eid));
  // antenaises = brebis du millésime le plus jeune (année d'entrée la plus récente des brebis nées ici) ; leur chiffre de n° d'ordre
  const anJeune = brebis.reduce((m, b) => Math.max(m, +String(b.dateEntree || '0').slice(0, 4)), 0);
  const chiffreAnt = (brebis.find(b => String(b.dateEntree || '').startsWith(String(anJeune))) || {}).eid[10];
  const antenaises = brebis.filter(b => b.eid[10] === chiffreAnt);
  const autres = melange(brebis.filter(b => b.eid[10] !== chiffreAnt && !femellesParMere.has(b.eid)));
  if (antenaises.length < 20 || meresAgnelles.length < 20 || autres.length < 60) throw new Error('base trop petite pour la démo');
  // Groupes : RE = mères d'agnelles du lot IA (vides à la 1re écho, retour de bélier) ; MN = autres mères d'agnelles + reste hors lot
  const mA = melange(meresAgnelles);
  const nbRE = Math.round(mA.length * 0.6);
  const RE = mA.slice(0, nbRE), MNmeres = mA.slice(nbRE);
  const iaAutres = autres.slice(0, 60 - RE.length);
  const IAdirect = iaAutres.slice(0, 27), IAavortement = iaAutres[27], IAavortee = iaAutres[28], IApseudo = iaAutres[29];
  const IAreste = iaAutres.slice(30);                       // vides à la 1re écho
  const IAresteVides = IAreste.slice(0, 4), IAresteRetour = IAreste.slice(4);
  const MNautres = autres.slice(60 - RE.length);
  const MNautresVides = MNautres.slice(0, 4), MNautresPleines = MNautres.slice(4);
  const EPpleines = antenaises.slice(0, antenaises.length - 5), EPvides = antenaises.slice(-5);
  const EPrattrapees = EPvides.slice(0, 2), EPvidesDef = EPvides.slice(2);
  const DATE_IA = '2026-06-15', DATE_EP = '2026-07-14', ECHO1 = '2026-08-28', ECHO2 = '2026-09-15';
  const ev = [];
  const add = (date, op, args) => ev.push({ date, op, args: args || {} });

  // Réglages de compte (listes, produits, suivi laitier) avant tout
  add('2026-05-02', 'reglages', { produits: PRODUITS, acheteurs: ACHETEURS, intervenants: INTERVENANTS, causes: CAUSES_ADULTES, causesAgneaux: CAUSES_AGNEAUX });
  add(DATE_IA, 'lot', { id: 'lot-ia-demo', nom: 'IA juin 2026', mode: 'IA', date: DATE_IA, eids: RE.concat(iaAutres).map(b => b.eid) });
  add(DATE_EP, 'lot', { id: 'lot-ep-demo', nom: 'Éponges antenaises juillet 2026', mode: 'EP', date: DATE_EP, eids: antenaises.map(b => b.eid) });
  // Échographies : 1er passage (lots IA et éponge), « dernière écho » (repasses + groupe hors lot)
  const echo = (b, stade, special) => ({ eid: b.eid, stade, special: special || null });
  add(ECHO1, 'echos', { dernier: false, liste: [].concat(
    IAdirect.map(b => echo(b, 'IA')), [echo(IAavortement, 'IA'), echo(IAavortee, 'IA')],
    RE.map(b => echo(b, 'Vide')), [echo(IApseudo, 'Vide')], IAreste.map(b => echo(b, 'Vide')),
    EPpleines.map(b => echo(b, 'Début')), EPvides.map(b => echo(b, 'Vide'))) });
  add(ECHO2, 'echos', { dernier: true, liste: [].concat(
    RE.map(b => echo(b, 'Retour 1')), IAresteRetour.map(b => echo(b, 'Retour 1')), IAresteVides.map(b => echo(b, 'Vide')),
    [echo(IAavortee, 'Vide', 'Avortée'), echo(IApseudo, 'Vide', 'Pseudogestation')],
    EPrattrapees.map(b => echo(b, 'Retour 1')), EPvidesDef.map(b => echo(b, 'Vide')),
    MNmeres.map(b => echo(b, 'Fin')), MNautresPleines.map(b => echo(b, 'Milieu')), MNautresVides.map(b => echo(b, 'Vide'))) });

  // Changement de campagne (01/10/2026) : les antenaises (agnelles de l'an dernier) passent brebis
  add('2026-10-01', 'renouvellement', { eids: antenaises.map(b => b.eid) });
  // Vaccin collectif de toutes les brebis
  add('2026-10-05', 'soinCollectif', { produit: 'Ovivaccin', eids: brebis.map(b => b.eid), intervenant: 'Éleveur' });
  add('2026-10-08', 'journal', { type: 'Tonte', note: 'Tonte des antenaises avant les mises bas.' });

  // Mises bas
  // nouveaux agneaux : même chiffre de millésime que les agnelles de l'année, n° à la suite du plus grand
  const chiffreAgn = base.agnelles[0].eid[10];
  let nAgneau = Math.max(...base.agnelles.map(a => +a.eid.slice(-4)));
  const nouveauN = () => chiffreAgn + pad(++nAgneau, 4);
  const portee = () => { const x = r(); return x < 0.45 ? 1 : x < 0.95 ? 2 : 3; };
  const sexe = () => (r() < 0.5 ? 'Mâle' : 'Femelle');
  const misesBas = [];
  const etaler = (liste, debut, fin) => liste.map((b, i) => ({ b, date: jour(debut, Math.round(i * (Date.parse(fin) - Date.parse(debut)) / 86400000 / Math.max(1, liste.length - 1))) }));
  // MN : mères d'agnelles (femelles déjà numérotées + parfois un mâle)
  const avecFemelles = (b, date, code) => {
    const fem = femellesParMere.get(b.eid).map(a => ({ sexe: 'Femelle', n: a.eid.slice(-5), pere: a.pere }));
    const lambs = fem.slice();
    if (fem.length === 1 && r() < 0.45) lambs.push({ sexe: 'Mâle', n: nouveauN() });
    misesBas.push({ eid: b.eid, date, code, lambs });
  };
  etaler(MNmeres, '2026-10-12', '2026-11-28').forEach(x => avecFemelles(x.b, x.date, 'MN'));
  etaler(RE, '2026-11-22', '2026-12-09').forEach(x => avecFemelles(x.b, x.date, 'RE'));
  etaler(IAdirect, '2026-11-06', '2026-11-14').forEach(x => {
    const n = portee(); misesBas.push({ eid: x.b.eid, date: x.date, code: 'IA', lambs: Array.from({ length: n }, () => ({ sexe: sexe(), n: nouveauN() })) });
  });
  etaler(EPpleines.slice(0, 13), '2026-12-05', '2026-12-10').forEach(x => {
    const n = portee() === 3 ? 2 : portee(); misesBas.push({ eid: x.b.eid, date: x.date, code: 'EP', lambs: Array.from({ length: n }, () => ({ sexe: sexe(), n: nouveauN() })) });
  });
  // 3 mort-nés (portées IA doubles), 1 adoption (agneau d'une triple, ou d'une double, élevé par une mère d'un simple)
  const ia = misesBas.filter(m => m.code === 'IA');
  ia.filter(m => m.lambs.length === 2).slice(0, 3).forEach((m, i) => { m.lambs[1] = { sexe: 'Mort-né', sexeMortNe: i === 1 ? 'Femelle' : 'Mâle', cause: i === 0 ? 'Faiblesse à la naissance' : '' }; });
  const donneuse = ia.find(m => m.lambs.length === 3) || ia.filter(m => m.lambs.length === 2 && m.lambs.every(l => l.sexe !== 'Mort-né'))[0];
  const adoptive = ia.find(m => m.lambs.length === 1 && m.eid !== donneuse.eid);
  donneuse.lambs[donneuse.lambs.length - 1].adoptive = adoptive.eid;
  // Agneaux pas encore bouclés : les mises bas des deux derniers jours
  misesBas.filter(m => m.date >= jour(DATE_DEMO, -1)).forEach(m => m.lambs.forEach(l => { if (l.sexe !== 'Mort-né' && !l.pere) l.n = ''; }));
  misesBas.forEach(m => add(m.date, 'miseBas', m));
  add('2026-10-25', 'avortement', { eid: IAavortement.eid, nb: 2, traite: true });

  // Soins individuels
  const lambIA = ia[0].lambs.find(l => l.sexe !== 'Mort-né' && l.n);
  add('2026-10-20', 'soin', { eid: MNautresPleines[0].eid, produit: 'Vermiclair', intervenant: 'Éleveur', motif: 'Strongles' });
  add('2026-11-16', 'soin', { eid: '2500' + ind + lambIA.n, produit: 'Inflamoxin', intervenant: INTERVENANTS[0], motif: 'Boiterie' });
  // Morts : 1 brebis pleine (avant mise bas), 1 vide définitive ; 2 agneaux
  add('2026-10-28', 'sortieBrebis', { eid: MNautresPleines[1].eid, type: 'Mort', cause: 'Entérotoxémie' });
  add('2026-11-10', 'sortieBrebis', { eid: MNautresVides[0].eid, type: 'Mort', cause: 'Pneumonie' });
  const agneauMort1 = ia[2].lambs.find(l => l.sexe === 'Mâle' && l.n) || ia[2].lambs.find(l => l.n);
  const mereRE = misesBas.filter(m => m.code === 'RE' && m.date <= '2026-11-28').find(m => m.lambs.some(l => l.sexe === 'Mâle' && l.n));
  add('2026-11-20', 'mortAgneau', { n: agneauMort1.n, cause: 'Diarrhée' });
  add('2026-12-03', 'mortAgneau', { n: mereRE ? mereRE.lambs.find(l => l.sexe === 'Mâle' && l.n).n : misesBas.find(m => m.code === 'MN').lambs[0].n, cause: 'Écrasé' });
  // Tri des agnelles et vente groupée : portées MN d'octobre (mères ensuite à la traite)
  const octobre = misesBas.filter(m => m.code === 'MN' && m.date < '2026-11-01');
  const femOct = octobre.flatMap(m => m.lambs.filter(l => l.sexe === 'Femelle').map(l => l.n));
  const gardOct = femOct.slice(0, Math.min(6, femOct.length - 2)), ecartOct = femOct.slice(gardOct.length);
  add('2026-11-18', 'tri', { garder: gardOct, ecarter: ecartOct });
  const malesOct = octobre.flatMap(m => m.lambs.filter(l => l.sexe === 'Mâle' && l.n).map(l => l.n));
  add('2026-11-20', 'venteAgneaux', { n: malesOct.concat(ecartOct), acheteur: ACHETEURS[0] });
  const femNov = misesBas.filter(m => (m.code === 'MN' || m.code === 'IA') && m.date >= '2026-11-01' && m.date <= '2026-11-20').flatMap(m => m.lambs.filter(l => l.sexe === 'Femelle' && l.n).map(l => l.n));
  add('2026-12-09', 'tri', { garder: femNov.slice(0, 2), ecarter: femNov.slice(2, 4) });
  // Traite : mères d'octobre (agneaux réglés) + avortée « traite » ; 1 pas traite ; 2 mises à la traite
  const traites = octobre.map(m => m.eid);
  const pasTraite = traites[traites.length - 1];
  const auControle = traites.slice(0, -1).concat([IAavortement.eid]);
  add('2026-11-21', 'pasTraite', { eid: pasTraite });
  const qte = () => 1000 + Math.round(r() * 120) * 10;
  const tank = [];
  for (let d = '2026-11-21'; d <= DATE_DEMO; d = jour(d, 1)) tank.push({ date: d, quantite: Math.round(auControle.length * (1.55 + r() * 0.2) * 10) / 10 + (d >= '2026-12-01' ? 3 : 0) });
  add('2026-11-24', 'controle', { n: 1, tank: tank.find(x => x.date === '2026-11-24').quantite, liste: auControle.map(eid => ({ eid, q: qte() })) });
  add('2026-11-25', 'journal', { type: 'Visite vétérinaire', note: 'Visite sanitaire annuelle, rien à signaler.' });
  add('2026-12-01', 'miseTraite', { eids: [ia[3].eid, ia[4].eid] });
  add('2026-12-02', 'venteBrebis', { eids: IAresteVides.slice(0, 3).map(b => b.eid), acheteur: ACHETEURS[1] });
  add('2026-12-06', 'soin', { eid: auControle[0], produit: 'Mammicilline', intervenant: INTERVENANTS[0], motif: 'Mammite' });
  add('2026-12-08', 'controle', { n: 2, tank: tank.find(x => x.date === '2026-12-08').quantite, liste: auControle.map(eid => ({ eid, q: qte() - 100 })) });
  // Tank : un relevé par jour depuis le début de la traite ; 2 prélèvements qualité
  add(DATE_DEMO, 'tank', { releves: tank, prelevements: [
    { date: '2026-11-30', volumeLait: 14, tb: 72.5, tp: 54.1, cellules: 410000, floreTotale: 28000, coliformes: 12, butyriques: 300, listeria: 'negatif', salmonelles: 'negatif' },
    { date: '2026-12-08', volumeLait: 17, tb: 73.8, tp: 55.0, cellules: 520000, floreTotale: 35000, coliformes: 20, butyriques: 400, listeria: 'negatif', salmonelles: 'negatif' }] });
  // 6 notes
  const gardee = gardOct[0];
  add(DATE_DEMO, 'notes', { notes: [
    { cle: { brebis: auControle[1] }, date: '2026-11-26', texte: 'Quartier gauche un peu dur, à surveiller.', categorie: null },
    { cle: { brebis: IAavortee.eid }, date: '2026-09-15', texte: 'Avortée à l\'écho, réforme à prévoir.', categorie: null },
    { cle: { brebis: RE[0].eid }, date: '2026-11-23', texte: 'Mise bas difficile, aidée.', categorie: null },
    { cle: { belier: base.beliers[0].eid }, date: '2026-10-02', texte: 'Boite de l\'antérieur droit, parage fait.', categorie: null },
    { cle: { agneau: lambIA.n }, date: '2026-11-16', texte: 'Boiterie, traité.', categorie: null },
    { cle: { agnelle: gardee }, date: '2026-11-18', texte: 'Belle conformation, mère bonne laitière.', categorie: null }] });
  ev.sort((a, b) => a.date.localeCompare(b.date));
  return { evenements: ev, groupes: { IA: RE.length + iaAutres.length, EP: antenaises.length, misesBas: misesBas.length + 1 } };
}

/* Opérations jouées DANS la page (texte injecté une fois). Chaque op lit la base au moment du geste. */
export function opsDemo() {
  const parEid = e => (DB.brebis || []).find(b => cleanEid(b.eid) === cleanEid(e));
  const agneauParN = n => { for (const s of DB.brebis) for (const ag of (s.agnelages || [])) for (const l of (ag.lambs || [])) if (l.eid && cleanEid(l.eid).endsWith(n)) return { l, s, ag }; return null; };
  const err = m => { throw new Error('démo : ' + m); };
  window.__demoOps = {
    reglages(a) {
      DB.campagneDebut = 2026; DB.campagneDateDebut = '2026-10-01'; DB.campagneDateFin = '2027-09-30';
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
      const animaux = a.eids.map(e => parEid(e) || err('lot : ' + e));
      const lot = creerLotReproductionJournalise({ id: a.id, nom: a.nom, mode: a.mode, cible: 'Brebis', dateCreation: a.date, dateEvenement: a.date, campagneMisesBas: 2026 }, a.eids);
      animaux.forEach(b => { b.modesRepro = b.modesRepro || []; b.modesRepro.push({ date: a.date, mode: a.mode, campagne: campagneMisesBasDuLot(lot), codeSieol: REPRO_CODE_SIEOL[a.mode], lotId: lot.id }); });
      saveData(DB);
    },
    echos(a) {
      a.liste.forEach(x => {
        const b = parEid(x.eid) || err('écho : ' + x.eid);
        b.echographies = b.echographies || [];
        b.echographies.push({ id: idAleatoireElement(), type: 'stade', date: jourAujourdhuiISO(), stade: x.stade, agneaux: null, nombreAgneaux: null, special: x.special, parasitisme: null, campagne: 2026 });
        if (a.dernier && x.stade === 'Vide') marquerVideDefinitive(b, 2026);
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
    renouvellement(a) {
      a.eids.forEach(e => { const b = parEid(e); b.mouvements = b.mouvements || []; b.mouvements.push({ type: 'Entrée', cause: 'Renouvellement (agnelle devenue brebis)', date: jourAujourdhuiISO() }); });
      DB.campagneDateDemarrage = jourAujourdhuiISO(); DB.campagneInitialisee = true; saveData(DB);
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
    pasTraite(a) { marquerNonTraite(parEid(a.eid), (DB.motifsNonTraite || [])[0] || ''); saveData(DB); },
    miseTraite(a) { a.eids.forEach(e => marquerMiseTraite(parEid(e))); saveData(DB); },
    controle(a) {
      a.liste.forEach(x => { const b = parEid(x.eid); b.controleLaitier = b.controleLaitier || []; b.controleLaitier.push({ id: idAleatoireElement(), campagne: 2026, controle: a.n, date: jourAujourdhuiISO(), quantite: x.q }); });
      // résumé du troupeau, comme l'import SIEOL du contrôle laitier (suivi CLS) : l'Accueil le lit
      const total = a.liste.reduce((s, x) => s + x.q, 0);
      upsertResumeControleLaitier(2026, a.n, { date: jourAujourdhuiISO(), laitTotal: a.tank || Math.round(total / 100) / 10, laitControle: null, coefAc: null, nbBrebis: a.liste.length, nbEch: null,
        nbAntenaises: null, laitAntenaises: null, nbAdultes: null, laitAdultes: null, laitTroupeau: Math.round(total / a.liste.length) });
      saveData(DB);
    },
    tank(a) {
      DB.laitTank = a.releves.map(x => ({ id: nouvelIdFiche(), date: x.date, quantite: x.quantite }));
      DB.prelevementsQualite = a.prelevements.map(x => Object.assign({ id: nouvelIdFiche() }, x));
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
  await page.clock.setFixedTime(new Date('2026-05-01T09:00:00'));
  await page.evaluate(b => {
    const vide = migrateData({ brebis: [] });
    DB = migrateData(Object.assign(vide, { brebis: b.brebis, beliers: b.beliers, agnelles: [], exploitation: Object.assign({}, vide.exploitation, b.exploitation) }));
    saveData(DB);
  }, base);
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
