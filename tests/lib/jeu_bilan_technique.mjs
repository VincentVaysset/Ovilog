/* Jeu synthétique du Bilan technique (aucune donnée réelle), partagé par test_bilan_technique et test_reproduction_synthese_egalites :
   sorties avant / après le début des mises bas, avortement noté à la mise bas, écho avortée et pseudogestation, tarie au contrôle sans lait,
   « non traite » d'une sortie, statut inconnu, traite sans mise bas, agnelles renouvelées, tank, chiffre saisi de Lactation.
   Exécuté DANS la page (passé par son texte : jeu.toString()). */
export function jeu() {
  let n = 0;
  const eid = () => '25000000052' + String(++n).padStart(4, '0');
  const fiche = (id, extra) => Object.assign({ id, eid: eid(), statut: 'active', createdAt: 1, echographies: [], notes: [], modesRepro: [], controleLaitier: [], sanitaire: [], agnelages: [],
    mouvements: [{ id: 'e' + id, type: 'Entrée', date: '2024-01-01' }] }, extra || {});
  const mb = (date, extra) => ({ agnelages: [Object.assign({ id: 'a' + date + n, date, campagne: 2026, lambs: [{ id: 'l' + date + n, sexe: 'Mâle' }, { id: 'm' + date + n, sexe: 'Femelle' }] }, extra || {})] });
  const ctrl = q => ({ controleLaitier: [{ id: 'c' + n, campagne: 2026, controle: 1, date: '2026-12-10', quantite: q, anomalie: q === null ? 9 : undefined }] });
  const sortie = (type, date) => ({ mouvements: [{ id: 'eS' + n, type: 'Entrée', date: '2024-01-01' }, { id: 's' + n, type, date }] });
  const renouvelee = { mouvements: [{ id: 'eR' + n, type: 'Entrée', cause: 'Renouvellement (bascule)', date: '2026-10-01' }] };
  DB.campagneDebut = 2026; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true;
  DB.exploitation = Object.assign(DB.exploitation || {}, { nom: 'GAEC Exemple', typeSuivi: 'cls' });
  const NT = { nonTraite: [{ campagne: 2026, date: '2026-12-15', motif: '' }] };
  DB.brebis = [
    fiche('T1', Object.assign(mb('2026-11-01'), ctrl(1200), renouvelee)),
    fiche('T2', Object.assign(mb('2026-11-05'), ctrl(900), renouvelee)),
    fiche('NT1', Object.assign(mb('2026-11-06'), NT)),
    fiche('TA1', Object.assign(mb('2026-11-07'), ctrl(null))),
    fiche('AV1', Object.assign(mb('2026-11-08', { avortement: true, avortementTraite: false, lambs: [{ id: 'av1', sexe: 'Mort-né', avorton: true }] }), { nonTraite: [{ campagne: 2026, date: '2026-11-08', motif: 'Avortement' }] })),
    fiche('VDP1', { videesDefinitives: [{ id: 'v1', campagne: 2026, date: '2026-12-01' }], echographies: [{ id: 'x1', date: '2026-10-20', type: 'constat', special: 'Avortée', campagne: 2026 }] }),
    fiche('VDP2', { videesDefinitives: [{ id: 'v2', campagne: 2026, date: '2026-12-01' }], echographies: [{ id: 'x2', date: '2026-10-20', type: 'constat', special: 'Pseudogestation', campagne: 2026 }] }),
    fiche('TSM', Object.assign({ videesDefinitives: [{ id: 'v4', campagne: 2026, date: '2026-12-01' }] }, ctrl(500))),     // vide, traite sans mise bas
    fiche('S_AV', Object.assign({ statut: 'vendue', reproInconnue: [{ campagne: 2026, date: '2026-10-15', apresSortie: true }] }, sortie('Vente', '2026-10-15'))),
    fiche('S_AP', Object.assign({ statut: 'vendue', videesDefinitives: [{ id: 'v3', campagne: 2026, date: '2026-12-01', apresSortie: true }] }, sortie('Vente', '2026-12-01'))),
    fiche('S_AP2', Object.assign({ statut: 'morte', reproInconnue: [{ campagne: 2026, date: '2026-12-05', apresSortie: true }] }, sortie('Mort', '2026-12-05'))),
    fiche('S_MBNT', Object.assign(mb('2026-11-03'), NT, { statut: 'vendue' }, sortie('Vente', '2026-12-20'))),
    fiche('S_MBT', Object.assign(mb('2026-11-04'), ctrl(800), { statut: 'vendue' }, sortie('Vente', '2026-12-20')))
  ];
  DB.laitTank = [{ id: 'k1', date: '2026-12-15', quantite: 2000 }, { id: 'k2', date: '2027-01-15', quantite: 1200 }];
  DB.bilanLactationSaisie = [{ campagne: 2026, brebisTraite: 10 }, { campagne: 2025, brebisTraite: 77 }];
  DB.beliers = []; DB.agnelles = []; DB.lots = []; DB.registre = { brebis: {}, beliers: {}, agnelles: {} }; DB.mouvementsCollectifs = [];
}
