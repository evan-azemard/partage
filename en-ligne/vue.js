// LE RENDU DE LA PAGE EN LIGNE : en-tête, lignes, page d'un fichier seul,
// pavé du code, messages. POURQUOI : le receveur doit voir LA MÊME page que
// celle servie par le PC. Rien n'est redessiné ici à la main : tuiles, pavé et
// textes sont des GABARITS tirés à la génération des modules de la page servie
// (`outils/page_en_ligne.py`), ce fichier ne fait que les remplir.
// n°548 : une ligne regardable (genre `a` écrit au dépôt) porte `data-v` (clic =
// visionneuse, voir.js) ; la tuile d'attente `span.im[data-t]` reçoit sa
// miniature en place (minis.js) ; pas de pavé à lettres en ligne.
// OFFRE : tuile, image, entete, ligne, accueil, pave, message, refus, restant, date.
// CONSOMME : lisible (noyau.js), le JSON `#gabarits` de la page.

import { PHRASES, lisible } from "./noyau.js";

export const G = JSON.parse(document.getElementById("gabarits").textContent);
const FLECHE = G.fleche;

export const esc = (t) => String(t).replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#x27;" })[c]);

export function tuile(el, cote = 40) {
  let s;
  if (!el) s = G.tuile.dossier;
  else if (el.h === null || el.h === undefined) s = G.tuile.neutre.replace("QQQ", esc(el.e || ""));
  else {
    const e = esc(el.e || "");
    s = (e.length <= 3 ? G.tuile.court : G.tuile.long).replace(/QQQ(QQ)?/, e)
      .replaceAll(" 123)", " " + (Number(el.h) % 360) + ")");
  }
  return s.replaceAll("777", String(cote));
}

const deux = (n) => String(n).padStart(2, "0");
export function date(s) {
  if (!s) return "";
  const d = new Date(s * 1000);
  return `${deux(d.getDate())}/${deux(d.getMonth() + 1)}/${d.getFullYear()} ` +
    `${deux(d.getHours())}:${deux(d.getMinutes())}`;
}

// Comme `modele.texte_restant` de la page servie.
export function restant(expire, maintenant = Date.now() / 1000) {
  if (!expire) return "sans limite de temps";
  const s = Math.floor(expire - maintenant);
  if (s <= 0) return "écoulé";
  if (s < 3600) return Math.max(1, Math.floor(s / 60)) + " min";
  if (s < 86400) return Math.floor(s / 3600) + " h";
  return Math.floor(s / 86400) + " j";
}

const pluriel = (n, mot) => `${n} ${mot}${n === 1 ? "" : "s"}`;
const joint = (m) => m.filter(Boolean).join(" · ");

export function entete(nom, n, octets, expire, total) {
  const m = [pluriel(n, "fichier"), lisible(octets), "disponible " + restant(expire)];
  m.push(total ? `jusqu'à ${pluriel(total, "téléchargement")}` : "téléchargements illimités");
  return `<div class="tete">${tuile(null, 48)}<div><h1>${esc(nom)}</h1><p>${esc(joint(m))}</p></div></div>`;
}

// n°548 : la miniature (adresse `data:` vérifiée par minis.js) ou la tuile du
// type ; `data-t` la remplace en place quand le paquet arrive après la liste.
export function image(el, mini, cote = 40) {
  const dedans = mini ? `<img class="mini" src="${esc(mini)}" alt="" width="${cote}" height="${cote}">`
    : tuile(el, cote);
  return `<span class="im" data-t="${el.n}" data-c="${cote}">${dedans}</span>`;
}

// Un fichier qui se regarde (genre d'aperçu écrit dans l'index) : nom et image
// mènent à la visionneuse (`data-v`), comme sur la page servie.
const seVoit = (el) => !el.dossier && Array.isArray(el.a);

// Une ligne : `el` un fichier de l'index, ou {dossier, nom, n, octets, chemin}.
export function ligne(el, mini) {
  const nom = el.dossier ? el.nom : el.p.split("/").pop();
  const meta = el.dossier ? joint(["Dossier", pluriel(el.n, "fichier"), lisible(el.octets)])
    : joint([el.y, lisible(el.t), date(el.d)]);
  const titre = el.dossier ? `<a class="nm" href="" data-d="${esc(el.chemin)}">${esc(nom)}</a>`
    : seVoit(el) ? `<a class="nm" href="" data-v="${el.n}">${esc(nom)}</a>` : `<span class="nm">${esc(nom)}</span>`;
  let img = el.dossier ? tuile(null) : image(el, mini);
  if (seVoit(el)) img = `<a class="vers" href="" data-v="${el.n}" tabindex="-1" aria-hidden="true">${img}</a>`;
  const valeur = el.dossier ? `data-d="${esc(el.chemin)}"` : `data-n="${el.n}"`;
  return `<li>${img}<div class="tx">${titre}<span class="mt">${esc(meta)}</span></div>` +
    `<button class="dl" type="button" ${valeur} aria-label="Télécharger ${esc(nom)}">${FLECHE}</button></li>`;
}

export function fil(nom, chemin) {
  if (!chemin) return "";
  const morceaux = chemin.split("/"), liens = [`<a href="" data-d="">${esc(nom)}</a>`];
  morceaux.forEach((m, k) => liens.push(k === morceaux.length - 1 ? esc(m)
    : `<a href="" data-d="${esc(morceaux.slice(0, k + 1).join("/"))}">${esc(m)}</a>`));
  return `<nav class="fil" aria-label="Emplacement">${liens.join(" <span>›</span> ")}</nav>`;
}

// La page d'un fichier seul : le bouton d'abord, puis le fichier.
export function accueil(el, expire, mini) {
  const meta = joint([el.y, lisible(el.t), date(el.d)]);
  let img = image(el, mini, mini ? 72 : 48), titre = esc(el.p);
  if (seVoit(el)) {
    img = `<a class="vers" href="" data-v="${el.n}" aria-label="Voir">${img}</a>`;
    titre = `<a class="nm" href="" data-v="${el.n}">${titre}</a>`;
  }
  return `<form autocomplete="off"><button type="button" data-n="${el.n}">Télécharger</button></form>` +
    `<div class="tete bas-bouton">${img}<div><h1>${titre}</h1><p>${esc(meta)}</p></div></div>` +
    `<p>${esc("Disponible " + restant(expire))}</p>`;
}

// n°548 : un pavé de N chiffres seulement (le dépôt refuse tout autre code) ;
// aucun champ ni formulaire envoyable (verrou de garde.js).
export function pave(n, refuse) {
  let h = G.pave[String(n)];
  if (!h) return null;
  if (refuse) h = h.replace("data-pave", "data-pave data-non") + G.refus_code;
  return h;
}

// Une page entière qui dit pourquoi ; « Réessayer » quand réessayer peut servir.
export function message(cle) {
  const [titre, texte] = G.textes[cle] || (PHRASES[cle] ? ["Partage indisponible", PHRASES[cle]]
    : G.textes.introuvable);
  const encore = cle === "bloque" || cle === "reseau" || cle === "eteint";
  return `<h1>${esc(titre)}</h1><p>${esc(texte)}</p>` +
    (encore ? `<button type="button" class="principal reessayer">Réessayer</button>` : "");
}

// Un échec sur l'élément : pourquoi, et « Réessayer » (jamais un doublon).
export function refus(phrase) {
  return `<div class="refus" role="alert">${esc(phrase)} <button type="button" class="reessayer">Réessayer</button></div>`;
}
