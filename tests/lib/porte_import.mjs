/* LA PORTE DES IMPORTS (PC, 30/12/2026) : Paramètres › Imports › « J'ai reçu un document du technicien ». Pilote commun des tests qui importent un fichier : le fichier est déposé,
   les questions de la page reçoivent les réponses données (morceaux de libellé), puis l'aperçu ; `enregistrer: false` s'arrête à l'aperçu ; `vu` : appelé à chaque page de questions ; `premier` : premier choix
   d'une question restée sans réponse. Une question sans réponse prévue garde
   ce qui est coché d'office ; rien de coché = erreur du test (jamais une réponse inventée). Renvoie { vue, questions }. */
import { xlsx } from './classeur.mjs';

const octets = x => {
  if (typeof x === 'string') return Buffer.from(x, 'utf8');
  if (x instanceof Uint8Array) return Buffer.from(x);
  const feuilles = Array.isArray(x) ? x : Object.entries(x).map(([nom, lignes]) => ({ nom, lignes }));
  return Buffer.from(xlsx(feuilles));
};
// x : texte CSV, octets, { Onglet: lignes } ou [{ nom, lignes }]
export const enFichier = (nom, x) => ({ name: nom, mimeType: 'application/octet-stream', buffer: octets(x) });

const etatPage = p => p.evaluate(() => {
  const q = document.querySelector('#ic-questions, #id-questions, #ia-questions');
  const m = document.querySelector('#ic-message, #id-message, #ia-message');
  return { questions: q ? [...document.querySelectorAll('.imp-question .imp-q')].map(e => e.textContent) : null, message: m ? m.textContent.trim() : '' };
});
const repondre = (p, r) => p.evaluate(r => {
  const nom = b => (b.querySelector('b') || b).textContent.trim();
  const L = [...document.querySelectorAll('.ic-choix, .id-choix, .ia-choix')];
  const b = L.find(x => nom(x) === r) || L.find(x => nom(x).includes(r));
  if (b && !b.classList.contains('selected')) b.click();
}, r);

export async function deposerImport(p, fichiers, o = {}) {
  await p.evaluate(() => {
    [...document.querySelectorAll('.sup-snack, .tri-snack, #message-charte')].forEach(x => x.remove());
    parametresTab = 'imports'; render('parametres');
  });
  await p.setInputFiles('#pi-fichier', fichiers);
  await p.waitForFunction(() => currentView !== 'parametres' || document.querySelector('#pi-message .msg-charte'), null, { timeout: 20000 });
  await p.waitForTimeout(120);
  const questions = [];
  for (let tour = 0; tour < 8; tour++) {
    const e = await etatPage(p);
    if (!e.questions) break;
    questions.push(...e.questions); if (o.vu) await o.vu();
    for (const r of [].concat(o.reponses || [])) await repondre(p, r);
    if (o.premier) await p.evaluate(() => document.querySelectorAll('.imp-question').forEach(q => { const c = q.querySelectorAll('.opt-btn'); if (c.length && ![...c].some(b => b.classList.contains('selected'))) c[0].click(); }));
    if (o.date) {
      for (const c of await p.$$('#app input[type=date]')) {
        if (await c.isVisible() && !(await c.inputValue())) await c.fill(o.date);
      }
    }
    await p.evaluate(() => document.querySelector('#ic-continuer, #id-continuer, #ia-continuer').click());
    await p.waitForTimeout(100);
    const apres = await etatPage(p);
    if (apres.questions && apres.message) throw new Error('Porte des imports : « ' + apres.message + ' » · questions : ' + questions.join(' | '));
  }
  if (o.deja) {
    await p.evaluate(v => { const b = document.querySelector('.ic-deja[data-v=' + v + '], .id-deja[data-v=' + v + ']'); if (b) b.click(); }, o.deja);
    await p.waitForTimeout(60);
  }
  if (o.enregistrer !== false) await enregistrerImport(p);
  return { vue: await p.evaluate(() => currentView), questions };
}

export async function enregistrerImport(p) {
  const fait = await p.evaluate(() => { const b = document.querySelector('#ic-enregistrer, #id-enregistrer, #ia-enregistrer'); if (b) b.click(); return !!b; });
  if (!fait) throw new Error('Porte des imports : pas de bouton « Enregistrer » : ' + (await texteImport(p)).slice(0, 500));
  await p.waitForTimeout(200);
}
export const texteImport = p => p.evaluate(() => document.getElementById('app').innerText.replace(/\s+/g, ' ').trim());
