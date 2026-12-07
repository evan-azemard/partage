// LE TÉLÉCHARGEMENT DE LA PAGE EN LIGNE : d'un geste, en un seul envoi, avec sa
// progression réelle (n°548, 07/12/2026, Evan : « enlever la confirmation de
// téléchargement du navigateur ; un fichier d'un geste, plusieurs en un seul
// envoi ; une vraie progression avec une phrase qui dit ce qui se charge »).
// POURQUOI : l'ancienne page ouvrait un cadre caché APRÈS un travail async :
// hors du geste du receveur, le navigateur demandait une confirmation (et
// « Télécharger tout » au-delà de 4 Go partait fichier par fichier). Ici le lien
// `dl/<id>` est ouvert DANS le geste (navigation, pièce jointe : la page reste) ;
// le service worker attend la demande qui suit (sw.js) ; plusieurs fichiers =
// UNE archive (ZIP64 au besoin, zip.js).
// Sans service worker : déchiffré en mémoire (archive comprise), puis offert.
// OFFRE : ident, prepare, telecharge, barre, clair.
// CONSOMME : cleElement, dechiffreur, lisible, raison (noyau.js), zipFlux,
// zipTaille (zip.js), `dosOk` (anime.js).

import * as N from "./noyau.js";
import { zipFlux, zipTaille } from "./zip.js";

export const ident = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (x) =>
  x.toString(16).padStart(2, "0")).join("");

// Les éléments tels que le service worker les sert (adresse, clé, nom, taille).
export function prepare(partage, url, els, base = "") {
  return Promise.all(els.map(async (el) => ({ url: url(el.f), t: el.t, d: el.d,
    nom: el.p.slice(base.length), cle: await N.cleElement(partage.k, el.n) })));
}

// La progression sous le bouton : une barre et la phrase de ce qui se charge.
export function barre(ici, verbe, nom, total) {
  const z = document.createElement("div");
  z.className = "progres";
  z.setAttribute("role", "status");
  z.innerHTML = `<progress max="${Math.max(1, total)}" value="0"></progress><span></span>`;
  const phrase = z.querySelector("span"), p = z.querySelector("progress");
  const dit = (n) => {
    p.value = Math.min(n, total);
    phrase.textContent = `${verbe} de « ${nom} » : ${N.lisible(n)} sur ${N.lisible(total)}`;
  };
  dit(0);
  ici.after(z);
  // `reste` : combien de temps « est arrivé » se lit (0 : la visionneuse montre déjà le fichier).
  return { dit, z, fin(ok, reste = 2500) {
    if (ok) { dit(total); phrase.textContent = `« ${nom} » est arrivé`; }
    setTimeout(() => z.remove(), ok ? reste : 0);
  } };
}

// `groupe` : null = un fichier ; sinon le nom de l'archive (dossier ou tout).
// Appelé DANS le clic : rien d'async avant que le lien parte.
export function telecharge(o) {
  const { partage, url, els, groupe, b, frappe, refus } = o;
  if (!els.length) return;
  const base = groupe === null ? "" : (b.dataset.d ? b.dataset.d + "/" : "");
  const nom = groupe === null ? els[0].p.split("/").pop() : groupe + ".zip";
  const total = groupe === null ? els[0].t
    : zipTaille(els.map((el) => ({ nom: el.p.slice(base.length), taille: el.t })));
  const sw = navigator.serviceWorker && navigator.serviceWorker.controller;
  const id = ident();
  const suivi = barre(b.closest("li") ? b.closest("li").querySelector(".mt") : b, "Téléchargement", nom, total);
  if (sw) {
    suit(id, b, suivi, refus);
    // Une NAVIGATION dans le geste (un lien `download` ne passe pas par le service
    // worker de tous les navigateurs) : la réponse est une pièce jointe, la page reste.
    const a = Object.assign(document.createElement("a"), { href: "dl/" + id, hidden: true });
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  prepare(partage, url, els, base).then((elements) => {
    frappe("t");
    const demande = { type: "prepare", id, zip: groupe !== null, elements, nom };
    if (sw) sw.postMessage(demande); else enMemoire(demande, b, suivi, refus);
  });
}

function suit(id, b, suivi, refus) {
  const ecoute = (e) => {
    const m = e.data;
    if (!m || m.id !== id) return;
    if (m.type === "avance") suivi.dit(m.octets);
    if (m.type === "fini" || m.type === "erreur") {
      navigator.serviceWorker.removeEventListener("message", ecoute);
      suivi.fin(m.type === "fini");
      if (m.type === "fini") dosOk(b); else refus(b, m.raison);
    }
  };
  navigator.serviceWorker.addEventListener("message", ecoute);
}

// Le clair d'un élément, compté (progression) ; lève une raison si l'espace refuse.
export async function clair(el, compte) {
  let r;
  try { r = await fetch(el.url, { credentials: "omit", cache: "no-store" }); }
  catch { throw "reseau"; }
  if (!r.ok) throw N.raison(r.status, await r.text().catch(() => ""));
  return r.body.pipeThrough(N.dechiffreur(el.cle)).pipeThrough(new TransformStream({
    transform(m, s) { compte(m.length); s.enqueue(m); } }));
}

// Sans service worker (navigation privée de certains navigateurs) : tout en
// mémoire puis offert, l'archive comprise. Plus lent, jamais faux.
async function enMemoire(d, b, suivi, refus) {
  let n = 0;
  const compte = (k) => suivi.dit(n += k);
  try {
    const flux = d.zip ? zipFlux(d.elements.map((el) => ({ nom: el.nom, taille: el.t, date: el.d,
      flux: () => clair(el, compte) }))) : await clair(d.elements[0], compte);
    const blob = await new Response(flux).blob();
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: d.nom });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    suivi.fin(true);
    dosOk(b);
  } catch (r) {
    suivi.fin(false);
    refus(b, typeof r === "string" ? r : "reseau");
  }
}
