// L'ARRÊT D'UN TÉLÉCHARGEMENT EN COURS (n°662 livrable 11, 09/12/2026, Evan : « il manque une
// croix pour stopper le téléchargement en cours »). Un élément seul, une archive « i sur n » ou
// tout le partage : la croix de l'anneau (cible de 44 px, `songepartage/page_arret.CSS`) ou Échap.
// POURQUOI à part : `charge.js` (le téléchargement) appelle ; ici, ce que la personne voit et le
// garde-fou qui s'assure que le service worker a vraiment cessé de lire.
// Un arrêt n'est PAS une erreur : aucun rouge, aucun signalement (VERROU `vif` de charge.js).
// OFFRE : croix(z, fn, garde), retire(z, b), confirme(sw, id).
// CONSOMME : `DOSF`, `dosFerme` (anime.js), le message « arrete » du service worker (sw.js).

// l.11 : la croix (cible de 44 px, `page_arret.CSS`) et Échap, tant que l'anneau est là.
export function croix(z, fn, garde) {
  const x = Object.assign(document.createElement("button"), { type: "button", className: "croix",
    title: "Arrêter le téléchargement" });
  x.setAttribute("aria-label", "Arrêter le téléchargement");
  x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  x.addEventListener("click", fn);
  z.appendChild(x);
  const e = (ev) => {
    if (ev.key !== "Escape" || !z.isConnected) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();               // la visionneuse dessous ne se ferme pas
    fn();
  };
  addEventListener("keydown", e, true);
  garde(e);
}

// l.11 : l'anneau glisse et s'efface (transform, opacité), « Téléchargement arrêté » se lit
// puis s'efface ; le bouton revient à son état de départ, le focus aussi.
export function retire(z, b) {
  z.classList.add("part");
  const f = DOSF && DOSF.f;
  setTimeout(() => {
    z.remove();
    if (!DOSF || DOSF.f !== f) return;
    const c = Object.assign(document.createElement("div"), { className: "centre" });
    c.appendChild(Object.assign(document.createElement("p"), { className: "arret-dit",
      textContent: "Téléchargement arrêté" }));
    f.replaceChildren(c);
    setTimeout(() => c.classList.add("efface"), 1400);
    setTimeout(() => { if (DOSF && DOSF.f === f) dosFerme(); }, 1700);
  }, 260);
  if (b) {
    b.classList.remove("ok", "charge");
    b.removeAttribute("aria-busy");
    if (b.isConnected) b.focus({ preventScroll: true });
  }
}

// GARDE-FOU l.11 : l'arrêt doit être accusé par le service worker en 1,5 s ; sinon il est
// renvoyé (3 fois), noté `[garde n°11]` : un service worker endormi ou remplacé ne lit plus rien.
export function confirme(sw, id, k = 0) {
  let vu = false;
  const ecoute = (e) => { if (e.data && e.data.id === id && e.data.type === "arrete") vu = true; };
  navigator.serviceWorker.addEventListener("message", ecoute);
  (navigator.serviceWorker.controller || sw).postMessage({ type: "arrete", id });
  setTimeout(() => {
    navigator.serviceWorker.removeEventListener("message", ecoute);
    if (vu || k >= 3) return;
    console.warn("[garde n°11] arrêt non accusé par le service worker : renvoyé");
    confirme(sw, id, k + 1);
  }, 1500);
}
