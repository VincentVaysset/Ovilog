/* La campagne d'une écho n'est JAMAIS changée toute seule (27/12). Avant, un correctif du 05/09/2026 propre à un seul élevage passait toute écho de la
   campagne 2025 (affichée 2026) en 2026 (affichée 2027), à chaque ouverture et à chaque réception, sur tous les comptes : les échos d'une campagne passée
   se mélangeaient à celles de la campagne en cours. Vérifie : ouverture, sauvegarde restaurée, serveur, second appareil, réouverture. L'ancienne écho
   SANS campagne garde son rétro-tag par date. Échoue avec le code d'avant. Faux serveur local, compte jetable, aucune donnée réelle. */
import { demarrerHarnais } from './lib/harnais_sync.mjs';
const h = await demarrerHarnais();
const { check } = h;
const mail = 'echos-campagne-' + Date.now() + '@ovilog-audit-jetable.test', MDP = 'AuditTest12345!';
const camp = a => a.page.evaluate(() => DB.brebis.find(b => b.id === 'b1').echographies.map(e => [e.date, e.campagne]).sort().join(' | '));
const VEUT = '2025-11-20,2025 | 2026-08-25,2026 | 2026-11-20,2026';
const pc = await h.ouvrir({ desktop: true });
await h.inscrire(pc, mail, MDP);
await h.attendre(pc, () => window.OvilogSync.getState().loggedIn, { label: 'PC connecté' });
await pc.page.evaluate(() => {
  const e = (date, campagne) => Object.assign({ type: 'constat', stade: 'Vide', date }, campagne === undefined ? {} : { campagne });
  // ouverture / restauration d'une sauvegarde : migrateData ne touche pas la campagne écrite
  const m = migrateData({ campagneDebut: 2026, campagneInitialisee: true, campagneDateDemarrage: '2026-10-01', brebis: [{ id: 'b1', eid: '250000045651001', statut: 'active', createdAt: 1, agnelages: [], notes: [], sanitaire: [],
    mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2025-01-10' }], echographies: [e('2025-11-20', 2025), e('2026-08-25', 2026), e('2026-11-20', 2026)] },
    { id: 'b2', eid: '250000045651002', statut: 'active', createdAt: 1, agnelages: [], notes: [], sanitaire: [], mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2025-01-10' }], echographies: [e('2026-11-20')] }] });
  DB = m; saveData(DB);
});
check(await camp(pc) === VEUT, 'ouverture ou restauration : campagnes gardées telles quelles : ' + await camp(pc));
check(await pc.page.evaluate(() => DB.brebis.find(b => b.id === 'b2').echographies[0].campagne === 2026), 'une ancienne écho sans campagne est toujours rangée d\'après sa date');
// compteurs : l'écho de la campagne passée n'entre pas dans la campagne en cours
check(await pc.page.evaluate(() => passagesEchoCampagne(2026).length === 2 && passagesEchoCampagne(2025).length === 1), 'passages : 2 pour la campagne en cours, 1 pour la précédente');
const uid = pc.uid;
await h.attendreCalme(uid);
const serveur = async () => (((await h.fiches(uid, 'brebis')).docs.b1 || {}).echographies || []).map(e => [e.date, e.campagne]).sort().join(' | ');
check(await serveur() === VEUT, 'serveur : mêmes campagnes : ' + await serveur());
// second appareil, puis réouverture
const tel = await h.ouvrir();
await h.connecter(tel, mail, MDP);
await h.attendre(tel, () => (DB.brebis || []).some(b => b.id === 'b1' && b.echographies.length === 3), { timeout: 30000, label: 'le téléphone reçoit les échos' });
check(await camp(tel) === VEUT, 'réception sur un autre appareil : campagnes gardées : ' + await camp(tel));
await tel.page.reload({ waitUntil: 'load' });
await h.attendre(tel, () => (DB.brebis || []).some(b => b.id === 'b1' && b.echographies.length === 3), { timeout: 30000, label: 'réouverture' });
await h.attendreCalme(uid);
check(await camp(tel) === VEUT && await serveur() === VEUT, 'réouverture : rien n\'a bougé, ni sur l\'appareil ni sur le serveur');
await h.fin();
console.log('TEST OK : la campagne d\'une écho n\'est jamais changée toute seule.');
