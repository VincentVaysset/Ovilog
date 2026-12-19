/* Jeu SYNTHÉTIQUE des fiches bélier et agnelle (aucun EID ni nom réel ; indicatif 000456), posé PAR-DESSUS le jeu de la fiche brebis
   (lib/jeu_fiche_brebis.mjs, mères des agnelles). À évaluer dans la page après jeuFicheBrebis : page.evaluate(jeuFichesBelierAgnelle).
   Rend { beliers, agnelles } : identifiants de chaque cas. Horloge figée par le test au 04/12/2026, campagne 2026 (affichée 2027).
   Béliers : rA acheté (provenance, généalogie déclarative, n° de travail, soins dont un délai viande en cours, notes) ; rB né ici, entrée
   inconnue, rien d'autre ; rD actif simple ; rC vendu pendant la campagne (onglet Sortis).
   Agnelles : gN née ici gardée au tri (mère fIA, IA avec ISOL, grand-mère fMERE, frère vendu, pré-tri « à garder », soin, note) ;
   gS née ici, mère sortie (vendue) ; gA achetée (généalogie déclarative, rien d'autre). */
export function jeuFichesBelierAgnelle() {
  const eid = (an, n) => '2500000456' + an + String(n).padStart(4, '0');
  const soin = (date, produit, o) => Object.assign({ type: 'Traitement', sousType: 'Antiparasitaire', produit, date, quantiteCc: 4, intervenant: 'Éleveur' }, o || {});
  const belier = (id, e, o) => Object.assign({ id, eid: e, statut: 'actif', createdAt: 1, sanitaire: [], notes: [], mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2021-05-02' }] }, o || {});
  DB.beliers = [
    belier('rA', eid(1, 5001), { numeroTravailSieol: 'B12', dateEntree: '2023-04-15', origine: 'achetée', pere: 'Bélier X', mere: 'Brebis Y',
      mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2023-04-15', provenance: 'Élevage D' }],
      sanitaire: [soin('2026-11-30', 'Vermifuge', { delaiLaitJours: 7, delaiViandeJours: 28 }), soin('2026-01-10', 'Vaccin_A', { type: 'Vaccin', sousType: null, quantiteCc: null, dose: '2 mL' }),
        soin('2025-05-20', 'Vermifuge', { numeroOrdonnance: 'OR-2', commentaire: 'Boiterie' })],
      notes: [{ date: '2026-05-12', texte: 'Boiterie antérieure droite, soignée.', categorie: 'Santé' }, { date: '2025-09-01', texte: 'Calme' }] }),
    belier('rB', eid(2, 5002), { origine: 'née', mouvements: [{ type: 'Entrée', cause: 'Création', date: '2026-11-15', dateInconnue: true }] }),
    belier('rD', eid(0, 5004), { numeroTravailSieol: 'B20' }),
    belier('rC', eid(9, 5003), { statut: 'vendu', numeroTravailSieol: 'B07',
      mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2019-09-01' }, { type: 'Vente', date: '2026-11-20', acheteur: 'Acheteur C' }] })
  ];
  // Agnelle née ici, gardée au tri (comme garderAgnelleTri) : l'agneau de fIA porte triStatut « gardée »
  const fIA = DB.brebis.find(b => b.id === 'fIA'), fSO = DB.brebis.find(b => b.id === 'fSO');
  const lN = fIA.agnelages[0].lambs[0]; lN.triStatut = 'gardée';
  const lS = fSO.agnelages[0].lambs[0]; lS.triStatut = 'gardée';
  const ia = fIA.modesRepro[0].ia;
  DB.agnelles = [
    { id: 'gN', eid: lN.eid, origine: 'née', motherEid: fIA.eid, dateEntree: '2026-12-01', pere: ia.pereNumero, pereIa: Object.assign({}, ia),
      sanitaire: [soin('2026-12-02', 'Vaccin_A', { type: 'Vaccin', sousType: null, quantiteCc: 1 })], notes: [{ date: '2026-12-02', texte: 'Belle conformation' }],
      mouvements: [{ type: 'Naissance', cause: null, date: fIA.agnelages[0].date }, { type: 'Entrée', cause: 'Tri (renouvellement)', date: '2026-12-01' }] },
    { id: 'gS', eid: lS.eid, origine: 'née', motherEid: fSO.eid, dateEntree: '2026-12-02', sanitaire: [], notes: [],
      mouvements: [{ type: 'Naissance', cause: null, date: fSO.agnelages[0].date }, { type: 'Entrée', cause: 'Tri (renouvellement)', date: '2026-12-02' }] },
    { id: 'gA', eid: eid(6, 7001), origine: 'achetée', dateEntree: '2026-10-10', pere: 'FR 000999 01234', mere: 'FR 000777 05678', sanitaire: [], notes: [],
      mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2026-10-10' }] }
  ];
  DB.preTriAgnelles = { campagne: 2026, garder: [lN.eid], ecarter: [] };
  saveData(DB);
  return { beliers: DB.beliers.map(b => b.id), agnelles: DB.agnelles.map(a => a.id) };
}
