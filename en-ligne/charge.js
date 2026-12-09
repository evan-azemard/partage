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
// n°660 : la VOIE est choisie par `voie.js` (verrou : les navigateurs à moteur WebKit passent
// par la mémoire, en archives bornées) ; `suit` est le garde-fou qui reprend par la
// mémoire un téléchargement que le service worker n'a pas reçu ou a vu interrompu.
// OFFRE : ident, prepare, telecharge, barre, clair.
// CONSOMME : cleElement, dechiffreur, lisible, raison (noyau.js), zipFlux,
// zipTaille (zip.js), `dosOk`, `dosFeuille`, `dosFerme`, `DOSF` (anime.js).

import * as N from "./noyau.js";
import { zipFlux, zipTaille } from "./zip.js";
import * as W from "./voie.js";

const GARDE_MS = 12000;          // n°660 : délai pour que le service worker reçoive le lien

export const ident = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (x) =>
  x.toString(16).padStart(2, "0")).join("");

// Les éléments tels que le service worker les sert (adresse, clé, nom, taille).
export function prepare(partage, url, els, base = "") {
  return Promise.all(els.map(async (el) => ({ url: url(el.f), t: el.t, d: el.d,
    nom: el.p.slice(base.length), cle: await N.cleElement(partage.k, el.n) })));
}

// La progression de la maquette 3 : l'anneau (`page_tuiles.anneau`), pourcentage, nom de
// ce qui se charge (« Nom (i sur n).zip » partie par partie), « X Mo sur Y Mo ».
// `feuille` : dans la feuille d'état (téléchargement, puis « C'est arrivé ») ; sinon
// sous `ici` (visionneuse). La teinte de l'anneau passe par le CSSOM (aucun attribut style).
const PHRASE = { zip: "Préparation de l'archive. Gardez cette page ouverte.",
  un: "Téléchargement en cours. Gardez cette page ouverte.", voir: "Chargement de l'aperçu." };
export function barre(ici, verbe, nom, total, feuille = false) {
  const z = document.createElement("div");
  z.className = "progres";
  z.setAttribute("role", "status");
  z.innerHTML = `<div class="avance"><div class="anneau-t"><b></b></div><div><span class="q"></span>` +
    `<span class="s"></span></div></div><span class="avance-bas"></span>`;
  const [anneau, pc, q, s, bas] = ["anneau-t", "anneau-t b", "q", "s", "avance-bas"].map((c) => z.querySelector("." + c));
  const dit = (n) => {
    if (z.dataset.nom) nom = z.dataset.nom;           // n°660 : la partie en cours
    const p = total > 0 ? Math.floor(100 * Math.min(n, total) / total) : 0;
    anneau.style.setProperty("--p", String(p));
    pc.textContent = p + " %";
    q.textContent = nom;
    s.textContent = verbe === "Chargement" ? PHRASE.voir : /\.zip$/.test(nom) ? PHRASE.zip : PHRASE.un;
    bas.textContent = `${N.lisible(Math.min(n, total))} sur ${N.lisible(total)}`;
  };
  const pose = feuille ? (x) => { dosFeuille("tourne", nom, ""); DOSF.f.replaceChildren(x); } : (x) => ici.after(x);
  dit(0);
  pose(z);
  // `reste` : combien de temps « C'est arrivé » se lit (0 : la visionneuse montre déjà le fichier).
  return { dit, z, fin(ok, reste = 2500) {
    if (!ok || !feuille) return void setTimeout(() => z.remove(), ok ? reste : 0);
    dit(total);
    if (!z.isConnected) return;                       // la personne a déjà fermé la feuille
    dosFeuille("ok", "C'est arrivé", `${nom} est dans vos téléchargements.`, [["Fermer", dosFerme, 1]]);
    const f = DOSF && DOSF.f;
    setTimeout(() => { if (DOSF && DOSF.f === f && f.querySelector(".rond.ok")) dosFerme(); }, reste);
  } };
}

// `groupe` : null = un fichier ; sinon le nom de l'archive (dossier ou tout).
// Appelé DANS le clic : rien d'async avant que le lien parte.
export function telecharge(o) {
  const { partage, url, els, groupe, b, frappe, refus, max } = o;
  if (!els.length) return;
  const base = groupe === null ? "" : (b.dataset.d ? b.dataset.d + "/" : "");
  const nom = groupe === null ? els[0].p.split("/").pop() : groupe + ".zip";
  const total = groupe === null ? els[0].t
    : zipTaille(els.map((el) => ({ nom: el.p.slice(base.length), taille: el.t })));
  const sw = W.flux() && navigator.serviceWorker.controller;      // VERROU n°660
  const id = ident();
  const suivi = barre(b, "Téléchargement", nom, total, true);
  let demande = null, attendu = null;
  const reprise = (pourquoi) => {                                 // GARDE-FOU n°660
    W.retient(pourquoi);
    const d = () => enMemoire(demande, b, suivi, refus, max);
    if (demande) d(); else attendu = d;
  };
  if (sw) {
    suit(id, b, suivi, refus, reprise);
    // Une NAVIGATION dans le geste (un lien `download` ne passe pas par le service
    // worker de tous les navigateurs) : la réponse est une pièce jointe, la page reste.
    const a = Object.assign(document.createElement("a"), { href: "dl/" + id, hidden: true });
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  prepare(partage, url, els, base).then((elements) => {
    frappe("t");
    demande = { type: "prepare", id, zip: groupe !== null, elements, nom };
    if (attendu) attendu();
    else if (sw) sw.postMessage(demande);
    else enMemoire(demande, b, suivi, refus, max);
  });
}

// GARDE-FOU n°660 : le service worker doit dire « reçu » dans les 12 s ; un flux
// jamais reçu, ou coupé avant la fin (« coupe »), repart par la mémoire, une fois.
function suit(id, b, suivi, refus, reprise) {
  let recu = false, fini = false;
  const stop = () => { fini = true; navigator.serviceWorker.removeEventListener("message", ecoute); };
  const minuterie = setTimeout(() => { if (!recu && !fini) { stop(); reprise("lien jamais reçu"); } }, GARDE_MS);
  const ecoute = (e) => {
    const m = e.data;
    if (!m || m.id !== id) return;
    if (m.type === "recu") recu = true;
    if (m.type === "avance") { recu = true; suivi.dit(m.octets); }
    if (m.type === "coupe") { clearTimeout(minuterie); stop(); reprise("flux interrompu"); }
    if (m.type === "fini" || m.type === "erreur") {
      clearTimeout(minuterie);
      stop();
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

// Sans service worker, ou quand il est contourné (n°660 : moteur WebKit) :
// déchiffré en mémoire puis offert. Une archive ne dépasse JAMAIS `max` octets
// (VERROU : `decoupe`, puis refus d'en bâtir une plus grosse) : au-delà, plusieurs
// archives « Nom (i sur n).zip », l'une après l'autre. Plus lent, jamais faux.
async function enMemoire(d, b, suivi, refus, max = W.max()) {
  let n = 0;
  const compte = (k) => suivi.dit(n += k);
  try {
    const parts = d.zip ? W.decoupe(d.elements, max) : [d.elements];
    for (let i = 0; i < parts.length; i++) {
      const els = parts[i], nom = W.nomPartie(d.nom, i, parts.length);
      if (d.zip && els.length > 1 && els.reduce((s, el) => s + el.t, 0) > max) throw "trop";
      suivi.z.dataset.nom = nom;
      const flux = d.zip ? zipFlux(els.map((el) => ({ nom: el.nom, taille: el.t, date: el.d,
        flux: () => clair(el, compte) }))) : await clair(els[0], compte);
      offre(await new Response(flux).blob(), nom);
    }
    suivi.fin(true);
    dosOk(b);
  } catch (r) {
    suivi.fin(false);
    refus(b, typeof r === "string" ? r : "reseau");
  }
}

function offre(blob, nom) {
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: nom });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
