/* Appareil bloqué (« Mise à jour obligatoire »), aide commune : joue UN geste sur un appareil bloqué et rend la liste de ce qui ne va pas.
   `mise` et `geste` : fonctions (texte) jouées dans la page ; le verrou n'est posé qu'après la mise en place, comme un verrou reçu en cours de route. */
export const jouerBloque = (page, mise, geste) => page.evaluate(async ({ mise, geste }) => {
  const s = window.OvilogSync = window.OvilogSync || {}, avantVerrou = s.verrouVersion, avantVersion = window.__versionAppTest;
  const fermer = () => document.querySelectorAll('.sheet-overlay,.modal-overlay,.tri-snack').forEach(e => e.remove());
  try {
    fermer(); eval('(' + mise + ')')();
    const texte = localStorage.getItem(DB_KEY); let refus = 0; const refuser = refuserEcritureBloquee; refuserEcritureBloquee = f => { refus++; return refuser(f); };
    window.__versionAppTest = 500; s.verrouVersion = () => ({ versionMinimale: 900 }); messageMajObligatoireMontre = false; updateHeaderSyncBadge();
    try { eval('(' + geste + ')')(); await new Promise(r => setTimeout(r, 40)); } finally { refuserEcritureBloquee = refuser; }
    const f = [];
    if (!refus) f.push('aucune écriture refusée (geste pas joué ?)');
    if (localStorage.getItem(DB_KEY) !== texte) f.push('stockage changé');
    const memoire = JSON.stringify(DB);   // mémoire = données enregistrées, relues (migrateData) ou jamais bougées (écho refusée : la fiche est remise aussitôt)
    if (memoire !== texte && memoire !== JSON.stringify(migrateData(JSON.parse(texte)))) f.push('mémoire pas revenue aux données enregistrées');
    if (document.querySelector('.tri-snack')) f.push('bandeau « ' + document.querySelector('.tri-snack').innerText + ' »');
    if (document.getElementById('saisie-non-enregistree')) f.push('« NON enregistrée » au lieu de « Mise à jour obligatoire »');
    if (!/Mise à jour obligatoire/.test((document.getElementById('question-charte') || {}).innerText || '')) f.push('pas de message « Mise à jour obligatoire »');
    if (document.querySelector('#app-toast.show')) f.push('message « ' + document.getElementById('app-toast').textContent + ' »');
    return f;
  } catch (e) { return [e.message + ' @ ' + String(e.stack).split('\n').slice(1, 3).join(' | ')]; }
  finally { if (avantVerrou) s.verrouVersion = avantVerrou; else delete s.verrouVersion; window.__versionAppTest = avantVersion; fermer(); updateHeaderSyncBadge(); }
}, { mise: String(mise), geste: String(geste) });
