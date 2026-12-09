// LE PAVÉ POSÉ PAR LA TÊTE DE PAGE (n°662 livrable 10, 09/12/2026, Evan : « la barre du code
// s'affiche d'un coup après avoir vu l'écran 500 ms »). Le script de tête haché par la CSP
// (`outils/page_en_ligne.py`, `PRE_PAVE`) pose le pavé dans `.corps` AVANT la première image ;
// `page.js` le reprend tel quel au lieu de le reposer après la lecture de l'index.
// GARDE-FOU : un pavé de tête différent de `vue.pave(n)` est écrit et refusé (le chemin
// d'avant le repose, la feuille change sur place). OFFRE : prePave. CONSOMME : rien.

export function prePave(n, corps, main, pave) {
  const pre = corps.getAttribute("data-pre");
  corps.removeAttribute("data-pre");
  if (pre === null) return false;
  const d = document.createElement("div");
  d.innerHTML = pave || "";
  if (pre === String(n) && d.innerHTML === corps.innerHTML && main.className === "t-page pavepage") return true;
  console.warn("[garde n°10] pavé de la tête différent de vue.pave : reposé");
  return false;
}
