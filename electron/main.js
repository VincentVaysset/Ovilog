// Point d'entrée Electron pour Ovilog Bureau. Charge exactement le même
// www/index.html que l'app Android/Capacitor -- aucune copie, aucune
// transformation. localStorage, Firebase Auth et la synchro Firestore
// (IndexedDB via persistentLocalCache) fonctionnent nativement dans le
// Chromium embarqué, sans code spécifique desktop pour ces aspects-là.
//
// Fenêtre + preload : socle minimal d'un chantier précédent, inchangé ici
// (juste de quoi lancer la fenêtre et exposer window.electronAPI). Ce
// chantier-ci ("Support Desktop Windows", packaging) y ajoute uniquement
// le bloc electron-updater plus bas -- voir electron-builder ("build" dans
// package.json, cible NSIS) et le nouveau job CI build-windows pour la
// partie publication.
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const log = require('electron-log');

// Langue de Chromium : français, AVANT le démarrage de l'appli. Le format affiché des champs date (jj/mm/aaaa) suit la langue du
// programme, pas l'attribut lang de la page : sans ce réglage, un Windows en anglais montrait 11/25/2026. Les dates enregistrées
// restent en aaaa-mm-jj (valeur du champ), rien ne change dans les données.
app.commandLine.appendSwitch('lang', 'fr-FR');

// Fichier de log consultable (par défaut sous Windows :
// %APPDATA%/Ovilog/logs/main.log) -- tant que l'auto-update n'est pas
// stabilisé, mieux vaut un résultat inspectable qu'un .catch(() => {})
// qui avale tout silencieusement (c'est exactement ce qui a masqué le
// bug de nommage d'artefact NSIS découvert sur ce chantier : la
// vérification "réussissait" en apparence alors que le téléchargement de
// l'installeur échouait en 404 en coulisses).
log.transports.file.level = 'info';

// require() différé et gardé par app.isPackaged : hors app packagée (npm
// start), il n'existe ni feed de mise à jour valide ni exécutable NSIS à
// remplacer -- charger electron-updater dans ce contexte lèverait une
// erreur de configuration sans aucun intérêt en développement.
let autoUpdater = null;
if (app.isPackaged) {
  ({ autoUpdater } = require('electron-updater'));
}

// Fenêtre courante (une seule à la fois en usage réel -- distribution
// Windows) et dernier statut electron-updater connu, tous deux nécessaires
// au bouton "Vérifier les mises à jour" de l'écran Paramètres (chantier
// "Correction bouton grisé sur PC") : dernierStatutMiseAJour permet à
// l'écran, rouvert après coup, d'afficher l'état réel sans attendre un
// nouvel événement ; fenetrePrincipale sert à relayer chaque changement de
// statut vers la page tant qu'elle est ouverte.
let fenetrePrincipale = null;
let dernierStatutMiseAJour = { status: 'idle' };
function envoyerStatutMiseAJour(statut) {
  dernierStatutMiseAJour = statut;
  if (fenetrePrincipale && !fenetrePrincipale.isDestroyed()) {
    fenetrePrincipale.webContents.send('ovilog-update-status', statut);
  }
}

function cheminIndexHtml() {
  // Packagé plus tard : www/ sera copié à côté de l'exécutable (voir
  // futur chantier packaging). En dev (npm start depuis electron/) : www/
  // est le dossier frère du dossier electron/ à la racine du dépôt.
  return app.isPackaged
    ? path.join(process.resourcesPath, 'www', 'index.html')
    : path.join(__dirname, '..', 'www', 'index.html');
}

function creerFenetrePrincipale() {
  const fenetre = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    icon: path.join(__dirname, 'build', 'icon.ico'),
    autoHideMenuBar: true,
    webPreferences: {
      // Aucune API Node nécessaire côté page (app 100% web, comme sous
      // Capacitor) -- on garde les réglages de sécurité par défaut
      // d'Electron plutôt que de les affaiblir sans raison.
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload.js'),
      // Transmet le numéro de version au préchargement (voir preload.js) --
      // app.getVersion() (jamais sandboxé, contrairement au préchargement)
      // lit exactement le même champ "version" de package.json que celui
      // packagé par electron-builder. process.argv (lu côté preload) est un
      // global toujours fourni par Electron, sandbox ou non -- contrairement
      // à require() d'un fichier arbitraire, qui a cassé window.electronAPI
      // en silence sur le build précédent (voir commentaire dans preload.js).
      additionalArguments: ['--ovilog-version=' + app.getVersion()],
    },
  });
  fenetre.loadFile(cheminIndexHtml());
  fenetrePrincipale = fenetre;
  fenetre.on('closed', () => { if (fenetrePrincipale === fenetre) fenetrePrincipale = null; });
  return fenetre;
}

app.whenReady().then(() => {
  creerFenetrePrincipale();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) creerFenetrePrincipale();
  });

  // Handlers IPC pour l'écran Paramètres (voir preload.js) -- enregistrés
  // même hors app packagée (autoUpdater alors null) : chaque handler
  // répond explicitement 'unavailable' plutôt que de laisser l'appel IPC
  // échouer faute de handler enregistré (utile en dev, npm start).
  ipcMain.handle('ovilog-check-for-updates', async () => {
    if (!autoUpdater) return { status: 'unavailable' };
    try {
      await autoUpdater.checkForUpdates();
    } catch (err) {
      envoyerStatutMiseAJour({ status: 'error', message: (err && err.message) || 'Erreur inconnue' });
    }
    return dernierStatutMiseAJour;
  });
  ipcMain.handle('ovilog-get-update-status', () => {
    return autoUpdater ? dernierStatutMiseAJour : { status: 'unavailable' };
  });
  // Téléchargement de la version trouvée, seulement sur le clic « Télécharger » de l'éleveur (autoDownload = false, voir plus bas).
  ipcMain.handle('ovilog-download-update', async () => {
    if (!autoUpdater) return { status: 'unavailable' };
    try { await autoUpdater.downloadUpdate(); }
    catch (err) { envoyerStatutMiseAJour({ status: 'error', message: (err && err.message) || 'Erreur inconnue' }); }
    return dernierStatutMiseAJour;
  });
  ipcMain.handle('ovilog-install-update', () => {
    if (autoUpdater) autoUpdater.quitAndInstall();
  });
  // Bug connu d'Electron sous Windows : après une boîte native (alert / confirm de la page), les champs ne reçoivent plus la frappe
  // (« des fois je n'arrive pas à écrire dans la case ») tant que la fenêtre n'a pas perdu puis repris le focus. La page appelle ceci
  // juste après chaque boîte (voir reparerFocusApresBoiteNative dans www/index.html) : on rend le focus clavier à la fenêtre.
  ipcMain.on('ovilog-refocus', (event) => {
    const fenetre = BrowserWindow.fromWebContents(event.sender);
    if (!fenetre || fenetre.isDestroyed()) return;
    fenetre.blur();
    fenetre.focus();
    event.sender.focus();
  });

  if (autoUpdater) {
    // Branché AVANT tout appel : electron-updater journalise lui-même
    // chaque étape de son cycle de vie (recherche, version trouvée, URL de
    // téléchargement, erreurs...) dès que ce logger est renseigné (sinon il
    // se contente d'un `console` par défaut, invisible dans une appli
    // packagée sans terminal).
    autoUpdater.logger = log;

    // Canal stable : les builds de main sont publiés en "pre-release" (voir build-apk.yml) et ne deviennent visibles qu'une fois promus à la main sur
    // GitHub (case "pre-release" décochée, "Set as the latest release" cochée). electron-updater ne doit donc proposer QUE les versions non pre-release.
    autoUpdater.allowPrerelease = false;

    // Mise à jour en UN CLIC, comme sur Android (décision du propriétaire, 18/12) : rien ne se télécharge sans « Télécharger » (fenêtre
    // « Nouvelle version disponible » ou Paramètres), rien ne s'installe sans « Redémarrer et installer », pas même à la fermeture.
    // Contrôle : test_maj_pc_un_clic (échoue si l'une de ces deux valeurs repasse à vrai).
    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = false;

    // Relaie chaque étape du cycle de vie vers l'écran Paramètres (voir
    // envoyerStatutMiseAJour/preload.js), que la vérification vienne de
    // l'appel silencieux au démarrage ci-dessous ou d'un clic manuel sur
    // "Vérifier les mises à jour" -- un seul jeu d'écouteurs pour les deux
    // déclencheurs, jamais dupliqué (chantier "Correction bouton grisé sur
    // PC"). Le téléchargement automatique en tâche de fond n'est pas
    // modifié : ces écouteurs ne font qu'observer, jamais déclencher quoi
    // que ce soit eux-mêmes (le téléchargement ne part que sur
    // « Télécharger », voir ovilog-download-update).
    autoUpdater.on('checking-for-update', () => envoyerStatutMiseAJour({ status: 'checking' }));
    autoUpdater.on('update-available', (info) => envoyerStatutMiseAJour({ status: 'available', version: info.version }));
    autoUpdater.on('update-not-available', () => envoyerStatutMiseAJour({ status: 'not-available' }));
    autoUpdater.on('download-progress', (p) => envoyerStatutMiseAJour({ status: 'downloading', percent: Math.round(p.percent) }));
    autoUpdater.on('update-downloaded', (info) => envoyerStatutMiseAJour({ status: 'downloaded', version: info.version }));
    // Erreur serveur TRANSITOIRE (5xx de GitHub, coupure réseau) : nouvelle vérification automatique après une attente croissante (3 reprises au plus), au lieu de
    // laisser l'appli sur « erreur » jusqu'au prochain redémarrage -- signalé en usage réel (erreur 500 au téléchargement, résolue d'elle-même quelques minutes plus tard).
    let reprisesMaj = 0;
    const ATTENTES_REPRISE_MAJ_MS = [20000, 60000, 180000];
    autoUpdater.on('error', (err) => {
      const message = (err && err.message) || 'Erreur inconnue';
      envoyerStatutMiseAJour({ status: 'error', message });
      if (/status (5\d\d)|\b5\d\d\b|ETIMEDOUT|ECONNRESET|ENOTFOUND|EAI_AGAIN|socket hang up/i.test(message) && reprisesMaj < ATTENTES_REPRISE_MAJ_MS.length) {
        const attente = ATTENTES_REPRISE_MAJ_MS[reprisesMaj++];
        log.warn(`Erreur de mise à jour transitoire (${message}) -- nouvelle tentative ${reprisesMaj}/${ATTENTES_REPRISE_MAJ_MS.length} dans ${attente / 1000} s`);
        setTimeout(() => { autoUpdater.checkForUpdates().catch(e => log.error(`Reprise de la vérification de mise à jour en échec : ${e && e.message || e}`)); }, attente);
      }
    });
    autoUpdater.on('update-downloaded', () => { reprisesMaj = 0; });
    autoUpdater.on('update-not-available', () => { reprisesMaj = 0; });

    // Vérification silencieuse une seule fois, ici, au démarrage -- comme
    // verifierMiseAJourAuDemarrage() côté Android (voir www/index.html) :
    // jamais d'erreur visible pour un simple défaut réseau ou l'absence de
    // release plus récente. En cas de mise à jour trouvée, la page affiche
    // « Nouvelle version disponible » ; le téléchargement ne part que sur
    // « Télécharger » et l'installation que sur « Redémarrer et installer »
    // (contrairement à Android, où le téléchargement doit
    // passer par un plugin natif pour contourner l'absence d'en-têtes CORS
    // sur les assets de release -- ce problème ne se pose pas ici, tout se
    // passe côté process principal Node, jamais dans un contexte navigateur).
    //
    // Pas de re-vérification périodique (l'ancien setInterval toutes les
    // 4h a été retiré, sur demande explicite) : la détection doit se faire
    // au redémarrage de l'appli, pas au bout d'un délai arbitraire pendant
    // qu'elle tourne déjà.
    // Vérification seule (ni téléchargement ni notification Windows) : la page affiche « Nouvelle version disponible » et attend un clic.
    autoUpdater.checkForUpdates()
      .then(result => {
        // result vaut null quand la vérification tourne déjà (jamais le
        // cas ici, un seul appel par démarrage) -- sinon, contient la
        // version trouvée même si elle n'est pas plus récente.
        if (result && result.updateInfo) {
          log.info(`Vérification de mise à jour terminée -- version distante : ${result.updateInfo.version}`);
        } else {
          log.info('Vérification de mise à jour terminée -- aucun résultat exploitable');
        }
      })
      .catch(err => {
        // Jamais d'erreur visible pour l'utilisateur ici (simple défaut
        // réseau, absence de release plus récente...) -- mais désormais
        // tracée dans le fichier de log plutôt qu'avalée en silence.
        log.error(`Échec de la vérification de mise à jour : ${err && err.stack || err}`);
      });
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
