// Question de la charte (#question-charte) : répond « oui » (ou « non ») si elle est posée ; rend son texte, '' s'il n'y en a pas
export async function repondreQuestion(p, oui = true) {
  const texte = await p.evaluate(() => { const q = document.getElementById('question-charte'); return q ? q.innerText.replace(/\s+/g, ' ') : ''; });
  if (texte) await p.evaluate(oui => document.getElementById(oui ? 'qc-oui' : 'qc-non').click(), oui);
  return texte;
}
