/* Le robot clique comme une main (importé par config.mjs, donc par tous les tests) : après un bouton principal, l'appli ignore 300 ms un second appui
   au même endroit (double appui). Un robot rapide touchait le bouton apparu à la même place en moins de 300 ms, et le test échouait selon la vitesse de
   la machine. Avant chaque clic qui suit de près un bouton principal, le robot attend que ces 300 ms soient passées ; les autres clics ne sont pas
   ralentis. Le vrai double appui est joué à part, avec la souris et le doigt (page.mouse, page.touchscreen : jamais ralentis) : test_saisie_commencee. */
import { chromium } from 'playwright';
const PAUSE = 330, lancer = chromium.launch.bind(chromium), dernier = new WeakMap(); let fait = false;
const ralentir = (proto, noms, pageDe) => noms.forEach(nom => {
  const vrai = proto[nom]; if (typeof vrai !== 'function') return;
  proto[nom] = async function (...a) {
    const p = pageDe(this), t = p && dernier.get(p), reste = t ? t + PAUSE - Date.now() : 0;
    // typeof : page sans l'appli (PDF, about:blank) ; page en cours de changement : on attend quand même
    if (reste > 0 && await p.evaluate(() => typeof dernierAppuiPrincipal === 'undefined' ? false : !!dernierAppuiPrincipal).catch(() => true)) await new Promise(r => setTimeout(r, Math.max(0, t + PAUSE - Date.now())));
    const r = await vrai.apply(this, a); if (p) dernier.set(p, Date.now()); return r;
  };
});
chromium.launch = async (...a) => {
  const b = await lancer(...a);
  if (!fait) {
    fait = true;
    const p = await b.newPage(), h = await p.$('html');
    ralentir(Object.getPrototypeOf(p.mainFrame()), ['click', 'tap', 'check', 'uncheck', 'setChecked'], f => f.page());
    ralentir(Object.getPrototypeOf(h), ['click', 'tap', 'check', 'uncheck', 'setChecked'], x => x._frame && x._frame.page && x._frame.page());
    await p.context().close();
  }
  return b;
};
