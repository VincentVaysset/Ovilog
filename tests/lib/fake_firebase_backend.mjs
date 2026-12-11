/* Faux backend Firestore/Auth en mémoire, pour tester le VRAI code de synchro
   de index.html (writeBatch groupé, arrayUnion, onSnapshot) sans dépendre du
   réseau externe -- le proxy de ce bac à sable ne supporte pas le canal
   temps réel de Firestore (voir /root/.ccr/README.md : "gRPC / HTTP/2-only
   APIs" / "WebSocket upgrades" non supportés). Tourne en local (loopback),
   atteignable depuis Chromium sans passer par le proxy. Ne réimplémente que
   ce dont www/index.html a besoin : setDoc/updateDoc/deleteDoc regroupés en
   writeBatch, arrayUnion (merge de tableau), onSnapshot par polling. */
import http from 'http';
import { randomUUID } from 'crypto';

const users = new Map(); // email -> { uid, password, verifie, envois }
// Vérification de l'adresse e-mail (test_verification_email) : désactivée par défaut, tout compte est alors vérifié (les autres tests n'en voient rien).
let exigerVerification = false;
// « Règles non publiées » (test_bulle_contact) : toute écriture de l'appli dans feedback est refusée, comme avant la publication des règles dans la console
let refuserFeedback = false;
const userParUid = uid => [...users.values()].find(u => u.uid === uid);
const collections = new Map(); // uid -> { colName -> { docId -> data } }
const metas = new Map(); // uid -> data
const LIMITE_LOT_OCTETS_DEFAUT = 1000000;   // au-delà : « Transaction too big » (voir /batch)
let limiteLotOctets = LIMITE_LOT_OCTETS_DEFAUT, delaiLotMs = 0;   // delaiLotMs : réseau lent, chaque lot d'un appareil met ce temps à arriver
const refusLots = new Map();   // uid -> [{ operations, octets }] : lots refusés pour leur taille
const journaux = new Map(); // uid -> [{ n, clientId, ops: [{ type, path, lots? }] }] : toutes les écritures REÇUES, dans l'ordre (les tests y vérifient qui a écrit quoi, et quand)
const versions = new Map(); // uid -> { colName|'meta' -> integer, bumped on every write }
// Collections à la racine (bulle de contact) : feedback/{id}, admins/{uid} -- avec les MÊMES règles que firestore.rules (connecte, estAdmin, champs permis).
const racines = new Map(); // col -> { id -> data }
const racine = col => { if (!racines.has(col)) racines.set(col, {}); return racines.get(col); };
const CHAMPS_FEEDBACK = ['uid', 'exploitation', 'texte', 'type', 'date', 'dateServeur', 'campagne', 'ecran', 'version', 'appareil', 'statut', 'reponse', 'reponseDate', 'reponseLue'];
const estAdmin = uid => !!uid && racine('admins')[uid] !== undefined;
function resoudreSentinelles(data) { const r = {}; Object.keys(data || {}).forEach(k => { const v = data[k]; r[k] = v && v.__op === 'serverTimestamp' ? { __serverTime: true, ms: Date.now() } : v; }); return r; }
// Rapports d'erreurs automatiques : MÊMES règles que firestore.rules (création seule, champs fermés, typés et bornés ; ni modification ni suppression par l'appli)
const CHAMPS_ERREUR = ['uid', 'date', 'version', 'appareil', 'ecran', 'type', 'message', 'pile', 'nombre'];
function refusErreur(op, auth, id) {
  if (op.type === 'delete') return estAdmin(auth) ? null : 'suppression réservée à l\'administrateur';
  if (op.type !== 'set' || racine('erreurs')[id] !== undefined) return 'un rapport ne se modifie pas';
  const d = op.data || {}, cles = Object.keys(d);
  if (!id.startsWith(auth + '_')) return 'identifiant';
  if (!cles.every(k => CHAMPS_ERREUR.includes(k)) || !CHAMPS_ERREUR.every(k => cles.includes(k))) return 'champs';
  const chaine = (v, max, min = 0) => typeof v === 'string' && v.length >= min && v.length <= max;
  if (d.uid !== auth || !chaine(d.date, 30) || !chaine(d.version, 20) || !['android', 'pc'].includes(d.appareil) || !chaine(d.ecran, 60) || !chaine(d.type, 60, 1) || !chaine(d.message, 300)) return 'champ invalide';
  if (!Array.isArray(d.pile) || d.pile.length > 5 || !d.pile.every(l => chaine(l, 200))) return 'pile';
  if (!Number.isInteger(d.nombre) || d.nombre < 1 || d.nombre > 1000) return 'nombre';
  return null;
}
// Verrous de version (verrous/<uid>) : MÊMES règles que firestore.rules — écrits par un administrateur seul, champs fermés, version minimale entière,
// jamais abaissée, jamais supprimés. Registre des comptes (comptes/<uid>) : écrit par le compte lui-même (nom de l'exploitation, appareils, résultat
// de conversion), champs fermés ; lu et supprimé par l'administrateur.
function refusVerrousRacine(op, auth, id) {
  if (!estAdmin(auth)) return 'verrous : écriture réservée à l\'administrateur';
  if (op.type === 'delete') return 'verrous : jamais supprimé';
  const actuel = racine('verrous')[id] || null;
  const apres = op.type === 'update' || op.merge ? Object.assign({}, actuel || {}, op.data) : op.data;
  if (!Object.keys(apres).every(k => ['versionMinimale', 'activeLe', 'conversion'].includes(k))) return 'verrous : champ non permis';
  if (!Number.isInteger(apres.versionMinimale) || apres.versionMinimale <= 0) return 'verrous : version minimale invalide';
  if (actuel && apres.versionMinimale < (actuel.versionMinimale || 0)) return 'verrous : version minimale abaissée';
  return null;
}
function refusComptesRacine(op, auth, id) {
  if (op.type === 'delete') return estAdmin(auth) ? null : 'comptes : suppression réservée à l\'administrateur';
  if (auth !== id) return 'comptes : seulement le sien';
  const actuel = racine('comptes')[id] || null;
  const apres = op.type === 'update' || op.merge ? Object.assign({}, actuel || {}, op.data) : op.data;
  if (!Object.keys(apres).every(k => ['exploitation', 'appareils', 'conversion'].includes(k))) return 'comptes : champ non permis';
  if (apres.exploitation !== undefined && (typeof apres.exploitation !== 'string' || apres.exploitation.length > 120)) return 'comptes : exploitation';
  if (apres.appareils !== undefined && (typeof apres.appareils !== 'object' || Object.keys(apres.appareils).length > 20)) return 'comptes : appareils';
  return null;
}
// Renvoie null si l'opération est permise, sinon le motif du refus (permission-denied)
function refusRacine(op, auth) {
  const [col, id] = op.path.split('/');
  if (!auth) return 'non connecté';
  if (col === 'admins') return 'admins : écriture réservée à la console';
  if (col === 'verrous') return refusVerrousRacine(op, auth, id);
  if (col === 'comptes') return refusComptesRacine(op, auth, id);
  if (col === 'erreurs') return refusErreur(op, auth, id);
  if (col !== 'feedback') return 'collection inconnue';
  if (refuserFeedback) return 'règles non publiées';
  const actuel = racine('feedback')[id];
  if (op.type === 'set') {
    if (actuel !== undefined) return 'mise à jour par set';
    const d = op.data || {}, cles = Object.keys(d);
    if (!id.startsWith(auth + '_') || id.length <= auth.length + 1) return 'identifiant';
    if (!cles.every(k => CHAMPS_FEEDBACK.includes(k))) return 'champ non permis : ' + cles.filter(k => !CHAMPS_FEEDBACK.includes(k)).join(',');
    if (!['uid', 'texte', 'type', 'date', 'statut'].every(k => cles.includes(k))) return 'champ manquant';
    if (d.uid !== auth) return 'uid';
    if (typeof d.texte !== 'string' || !d.texte.length || d.texte.length > 2000) return 'texte';
    if (!['bug', 'question', 'idee'].includes(d.type)) return 'type';
    if (d.statut !== 'nouveau') return 'statut';
    if ((d.reponse || '') !== '') return 'reponse';
    if ('dateServeur' in d && !(d.dateServeur && d.dateServeur.__op === 'serverTimestamp')) return 'dateServeur';
    return null;
  }
  if (actuel === undefined) return 'document absent';
  if (op.type === 'delete') return estAdmin(auth) ? null : 'suppression réservée à l\'administrateur';
  if (op.type === 'update') {
    const cles = Object.keys(op.data || {}).filter(k => JSON.stringify(op.data[k]) !== JSON.stringify(actuel[k]));
    const apres = Object.assign({}, actuel, op.data);
    if (estAdmin(auth) && cles.every(k => ['statut', 'reponse', 'reponseDate', 'reponseLue'].includes(k)) && ['nouveau', 'lu', 'traite'].includes(apres.statut) && typeof apres.reponse === 'string' && apres.reponse.length <= 2000) return null;
    if (actuel.uid === auth && cles.every(k => k === 'reponseLue') && apres.reponseLue === true) return null;
    return 'mise à jour non permise : ' + cles.join(',');
  }
  return 'opération inconnue';
}

/* Verrou de version : MÊME règle que firestore.rules. Dès que verrous/{uid} (racine, écrit par l’administrateur) porte une versionMinimale, toute écriture du compte doit
   réécrire, dans la même requête, le jeton users/{uid}/ecritures/jeton avec l'heure du serveur (serverTimestamp) et vApp >= versionMinimale ; un ancien
   appareil (pas de jeton) est refusé, suppressions comprises. Le document du verrou ne baisse jamais, ne se supprime pas et n'est posé que par une
   version au moins égale. */
function refusVerrou(uid, ops) {
  const v = racine('verrous')[uid] || {};
  const min = Number.isInteger(v.versionMinimale) ? v.versionMinimale : 0;
  const jeton = ops.find(op => op.path === 'users/' + uid + '/ecritures/jeton' && op.type === 'set');
  const jd = (jeton && jeton.data) || {};
  const jetonOk = !!jeton && !!jd.vEcrit && jd.vEcrit.__op === 'serverTimestamp' && Number.isInteger(jd.vApp);
  if (!min) return null;
  if (!jetonOk) return 'verrou de version : écriture sans jeton (appareil trop ancien)';
  if (jd.vApp < min) return 'verrou de version : version ' + jd.vApp + ' plus ancienne que ' + min;
  return null;
}
function ensureUser(uid) {
  if (!collections.has(uid)) collections.set(uid, {});
  if (!versions.has(uid)) versions.set(uid, {});
}
function bumpVersion(uid, key) {
  const v = versions.get(uid);
  v[key] = (v[key] || 0) + 1;
}
// Sentinelles du vrai SDK, à n'importe quelle profondeur : serverTimestamp() -> heure du serveur ({ __serverTime, ms }, lue par le client comme un
// Timestamp) ; deleteField() n'a de sens que comme valeur d'un champ mis à jour (retire ce champ).
function resoudreProfond(v) {
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    if (v.__op === 'serverTimestamp') return { __serverTime: true, ms: Date.now() };
    const o = {};
    Object.keys(v).forEach(k => { const r = resoudreProfond(v[k]); if (!(r && r.__op === 'deleteField')) o[k] = r; });
    return o;
  }
  if (Array.isArray(v)) return v.map(resoudreProfond);
  return v;
}
// update() du vrai SDK : une clé « a.b.c » désigne un champ imbriqué (les maps manquantes sont créées, les autres champs de la map restent) ;
// deleteField() retire le champ ; arrayUnion seulement au premier niveau (seul usage de l'appli).
function appliquerMiseAJour(current, data) {
  const merged = JSON.parse(JSON.stringify(current || {}));
  Object.keys(data).forEach(k => {
    const v = data[k];
    const chemin = k.split('.');
    let cible = merged;
    for (let i = 0; i < chemin.length - 1; i++) {
      if (!cible[chemin[i]] || typeof cible[chemin[i]] !== 'object' || Array.isArray(cible[chemin[i]])) cible[chemin[i]] = {};
      cible = cible[chemin[i]];
    }
    const feuille = chemin[chemin.length - 1];
    if (v && v.__op === 'deleteField') delete cible[feuille];
    else if (v && v.__op === 'arrayUnion' && chemin.length === 1) cible[feuille] = applyArrayUnionIfNeeded(cible[feuille], v);
    else cible[feuille] = resoudreProfond(v);
  });
  return merged;
}
function applyArrayUnionIfNeeded(existingVal, incomingVal) {
  if (incomingVal && typeof incomingVal === 'object' && incomingVal.__op === 'arrayUnion') {
    const base = Array.isArray(existingVal) ? existingVal.slice() : [];
    incomingVal.values.forEach(v => {
      if (!base.some(b => JSON.stringify(b) === JSON.stringify(v))) base.push(v);
    });
    return base;
  }
  return incomingVal;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', c => { body += c; });
    req.on('end', () => { try { resolve(body ? JSON.parse(body) : {}); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}

function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
  res.end(JSON.stringify(obj));
}

function parsePath(path) {
  // users/{uid}/{colOrMeta}/{id}
  const parts = path.split('/');
  return { uid: parts[1], colName: parts[2], id: parts[3] };
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' }); res.end(); return; }
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname === '/auth/signup' && req.method === 'POST') {
      const { email, password } = await readBody(req);
      if (users.has(email)) return json(res, 400, { error: 'email-already-in-use' });
      const uid = randomUUID();
      users.set(email, { uid, password, verifie: !exigerVerification, envois: 0 });
      ensureUser(uid);
      return json(res, 200, { uid, emailVerified: !exigerVerification });
    }
    if (url.pathname === '/auth/login' && req.method === 'POST') {
      const { email, password } = await readBody(req);
      const u = users.get(email);
      if (!u || u.password !== password) return json(res, 400, { error: 'invalid-credential' });
      ensureUser(u.uid);
      return json(res, 200, { uid: u.uid, emailVerified: u.verifie !== false });
    }
    if (url.pathname === '/racine/config' && req.method === 'POST') { refuserFeedback = !!(await readBody(req)).refuserFeedback; return json(res, 200, { ok: true }); }
    if (url.pathname === '/auth/config' && req.method === 'POST') { exigerVerification = !!(await readBody(req)).exigerVerification; return json(res, 200, { ok: true }); }
    if (url.pathname === '/auth/verifier' && req.method === 'POST') { const u = users.get((await readBody(req)).email); if (u) u.verifie = true; return json(res, u ? 200 : 404, { ok: !!u }); }
    if (url.pathname === '/auth/sendVerification' && req.method === 'POST') { const u = userParUid((await readBody(req)).uid); if (u) u.envois++; return json(res, u ? 200 : 404, { ok: !!u }); }
    if (url.pathname === '/auth/user' && req.method === 'GET') { const u = userParUid(url.searchParams.get('uid')); return json(res, u ? 200 : 404, u ? { emailVerified: u.verifie !== false, envois: u.envois } : { error: 'user-not-found' }); }
    // Taille d'un lot (vrai serveur : « Transaction too big. Decrease transaction size. » — refus observé le 11/12 sur un lot de 387 opérations,
    // 1,1 Mo écrit + 150 fiches supprimées). Poids = octets écrits + taille des documents supprimés. Réglable par les tests (/lot/config).
    if (url.pathname === '/lot/config' && req.method === 'POST') { const b = await readBody(req); if ('limiteOctets' in b) limiteLotOctets = b.limiteOctets || LIMITE_LOT_OCTETS_DEFAUT; if ('delaiMs' in b) delaiLotMs = b.delaiMs || 0; return json(res, 200, { ok: true }); }
    if (url.pathname === '/lot/refus' && req.method === 'GET') return json(res, 200, refusLots.get(url.searchParams.get('uid')) || []);
    if (url.pathname === '/batch' && req.method === 'POST') {
      const { uid, ops, clientId, jetonVerifie, authUid } = await readBody(req);
      if (delaiLotMs && clientId !== 'test-direct') await new Promise(r => setTimeout(r, delaiLotMs));
      // Collections à la racine : règles de la bulle de contact (le test peut écrire directement, clientId « test-direct », comme la console)
      if (ops.some(op => !op.path.startsWith('users/'))) {
        if (clientId !== 'test-direct') for (const op of ops) { const motif = refusRacine(op, authUid); if (motif) return json(res, 403, { error: 'permission-denied', message: motif }); }
        for (const op of ops) {
          const [col, id] = op.path.split('/');
          const c = racine(col);
          const fusR = (a, b) => (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) ? Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(k => [k, k in b ? fusR(a[k], b[k]) : a[k]])) : b;
          if (op.type === 'set' && op.merge) c[id] = fusR(c[id] || {}, resoudreProfond(op.data));
          else if (op.type === 'set') c[id] = resoudreSentinelles(op.data);
          else if (op.type === 'update') c[id] = Object.assign({}, c[id] || {}, resoudreSentinelles(op.data));
          else if (op.type === 'delete') delete c[id];
          if (!journaux.has('racine')) journaux.set('racine', []);
          journaux.get('racine').push({ n: journaux.get('racine').length + 1, clientId: clientId || null, ops: [{ type: op.type, path: op.path, data: op.data }] });
        }
        return json(res, 200, { ok: true });
      }
      // Règle Firestore « email_verified == true » : un jeton non vérifié ne peut rien écrire (permission-denied)
      if (exigerVerification && jetonVerifie === false) return json(res, 403, { error: 'permission-denied', message: 'email non vérifié dans le jeton' });
      ensureUser(uid);
      // Règle Firestore : les réglages administrateur du compte (users/{uid}/reglagesAdmin) ne s'écrivent que par un compte administrateur (admins/<uid>)
      if (clientId !== 'test-direct' && ops.some(op => /\/reglagesAdmin\//.test(op.path)) && !(authUid && racine('admins')[authUid])) return json(res, 403, { error: 'permission-denied', message: 'réglages administrateur : compte non administrateur' });
      if (clientId !== 'test-direct') { const motif = refusVerrou(uid, ops); if (motif) return json(res, 403, { error: 'permission-denied', message: motif }); }
      const cols = collections.get(uid);
      // « Créer seulement si absent » (runTransaction du faux SDK) : refuse TOUT le batch si le document existe déjà -- 409, comme une transaction abandonnée.
      for (const op of ops) {
        if (!op.onlyIfAbsent) continue;
        const { colName, id } = parsePath(op.path);
        const existe = colName === 'meta' ? metas.has(uid) : !!(cols[colName] && cols[colName][id] !== undefined);
        if (existe) return json(res, 409, { error: 'already-exists', message: 'Document déjà présent : ' + op.path });
      }
      // Précondition Firestore réelle (confirmée à l'utilisateur avant codage
      // du correctif audit "Changement de campagne", point 1 de la 3e
      // demande) : update() sur un document qui n'existe plus échoue, et fait
      // échouer TOUT le batch -- validé AVANT toute application, pour rester
      // atomique comme le vrai writeBatch.commit().
      for (const op of ops) {
        const { colName, id } = parsePath(op.path);
        if (op.type === 'update' && colName !== 'meta') {
          if (!cols[colName] || cols[colName][id] === undefined) {
            return json(res, 400, { error: 'not-found', message: 'No document to update: ' + op.path });
          }
        }
      }
      // Plafond Firestore réel : un document de plus de 1 048 576 octets est refusé (invalid-argument), TOUT le batch avec (test_taille_meta).
      // Taille approchée par le JSON du document obtenu : suffisant pour simuler le refus, l'appli mesure de son côté avec la règle exacte.
      for (const op of ops) {
        const { colName } = parsePath(op.path);
        if (colName !== 'meta' || op.type === 'delete') continue;
        const current = metas.get(uid) || {};
        const apres = op.type === 'set' ? op.data : Object.assign({}, current, op.data);
        const taille = Buffer.byteLength(JSON.stringify(apres));
        if (taille > 1048576) return json(res, 400, { error: 'invalid-argument', message: 'Document "' + op.path + '" cannot be written because its size (' + taille.toLocaleString('en-US') + ' bytes) exceeds the maximum allowed size of 1,048,576 bytes.' });
      }
      if (clientId !== 'test-direct') {
        let octets = 0;
        for (const op of ops) {
          if (op.type === 'delete') { const { colName, id } = parsePath(op.path); const d = colName === 'meta' ? metas.get(uid) : cols[colName] && cols[colName][id]; octets += d ? Buffer.byteLength(JSON.stringify(d)) : 0; }
          else octets += Buffer.byteLength(JSON.stringify(op.data || {}));
        }
        if (octets > limiteLotOctets) {
          if (!refusLots.has(uid)) refusLots.set(uid, []);
          refusLots.get(uid).push({ operations: ops.length, octets });
          return json(res, 400, { error: 'invalid-argument', message: 'Transaction too big. Decrease transaction size.' });
        }
      }
      const touched = new Set();
      for (const op of ops) {
        const { uid: u2, colName, id } = parsePath(op.path);
        if (colName === 'meta') {
          const current = metas.get(uid) || {};
          if (op.type === 'set') { metas.set(uid, resoudreProfond(op.data)); }
          else if (op.type === 'update') metas.set(uid, appliquerMiseAJour(current, op.data)); else if (op.type === 'delete') { metas.delete(uid); }
          touched.add('meta');
          continue;
        }
        if (!cols[colName]) cols[colName] = {};
        if (op.type === 'set' && op.merge) {
          // set(…, { merge: true }) du vrai SDK : les maps imbriquées sont fusionnées, rien d'autre n'est retiré
          const fus = (a, b) => (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) ? Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(k => [k, k in b ? fus(a[k], b[k]) : a[k]])) : b;
          cols[colName][id] = fus(cols[colName][id] || {}, resoudreProfond(op.data));
        } else if (op.type === 'set') {
          cols[colName][id] = resoudreProfond(op.data);
        } else if (op.type === 'update') {
          cols[colName][id] = appliquerMiseAJour(cols[colName][id] || {}, op.data);
        } else if (op.type === 'delete') {
          delete cols[colName][id];
        }
        touched.add(colName);
      }
      touched.forEach(k => bumpVersion(uid, k));
      if (!journaux.has(uid)) journaux.set(uid, []);
      const jr = journaux.get(uid);
      jr.push({ n: jr.length + 1, clientId: clientId || null, ops: ops.map(op => {
        const e = { type: op.type, path: op.path };
        if (op.data && Array.isArray(op.data.lots)) e.lots = op.data.lots.map(l => l && l.id);
        if (op.data && 'registreCollectionMigree20260930' in op.data) e.drapeauMigration = op.data.registreCollectionMigree20260930;
        if (op.data && /\/meta\//.test(op.path)) e.cles = Object.keys(op.data);   // champs écrits dans meta (test_registre_temps1 : jamais « registre »)
        return e;
      }) });
      return json(res, 200, { ok: true });
    }
    if (url.pathname === '/journal' && req.method === 'GET') {
      return json(res, 200, journaux.get(url.searchParams.get('uid')) || []);
    }
    if (url.pathname === '/getdoc' && req.method === 'GET' && url.searchParams.get('racine')) {
      const col = url.searchParams.get('racine'), id = url.searchParams.get('id'), auth = url.searchParams.get('auth');
      if (col === 'admins' && (!auth || auth !== id)) return json(res, 403, { error: 'permission-denied' });
      if ((col === 'verrous' || col === 'comptes') && url.searchParams.get('test') !== '1' && !(auth && (auth === id || estAdmin(auth)))) return json(res, 403, { error: 'permission-denied' });
      const data = racine(col)[id];
      return json(res, 200, { exists: data !== undefined, data: data || null });
    }
    if (url.pathname === '/snapshot' && req.method === 'GET' && url.searchParams.get('racine')) {
      const col = url.searchParams.get('racine'), auth = url.searchParams.get('auth'), champ = url.searchParams.get('champ'), valeur = url.searchParams.get('valeur');
      if (url.searchParams.get('test') !== '1') {
        const permis = (col === 'feedback' && auth && (estAdmin(auth) || (champ === 'uid' && valeur === auth))) || ((col === 'erreurs' || col === 'verrous' || col === 'comptes') && estAdmin(auth));
        if (!permis) return json(res, 403, { error: 'permission-denied' });
      }
      const tous = racine(col), docs = {};
      Object.keys(tous).forEach(id => { if (!champ || tous[id][champ] === valeur) docs[id] = tous[id]; });
      return json(res, 200, { docs });
    }
    if (url.pathname === '/getdoc' && req.method === 'GET') {
      const uid = url.searchParams.get('uid');
      const colName = url.searchParams.get('col');
      const id = url.searchParams.get('id');
      ensureUser(uid);
      if (colName === 'meta') {
        const data = metas.get(uid);
        return json(res, 200, { exists: data !== undefined, data: data || null });
      }
      const cols = collections.get(uid);
      const data = (cols[colName] || {})[id];
      return json(res, 200, { exists: data !== undefined, data: data || null });
    }
    if (url.pathname === '/snapshot' && req.method === 'GET') {
      const uid = url.searchParams.get('uid');
      const colName = url.searchParams.get('col');
      ensureUser(uid);
      const v = (versions.get(uid) || {})[colName] || 0;
      if (colName === 'meta') {
        return json(res, 200, { version: v, exists: metas.has(uid), data: metas.get(uid) || null });
      }
      const cols = collections.get(uid);
      return json(res, 200, { version: v, docs: cols[colName] || {} });
    }
    json(res, 404, { error: 'not found' });
  } catch (e) {
    json(res, 500, { error: String(e) });
  }
});

const port = process.env.FAKE_FIREBASE_PORT ? Number(process.env.FAKE_FIREBASE_PORT) : 0;
server.listen(port, '127.0.0.1', () => {
  console.log('FAKE_FIREBASE_PORT=' + server.address().port);
});
