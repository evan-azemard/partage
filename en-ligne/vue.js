// LE RENDU DE LA PAGE EN LIGNE : en-tête, lignes, page d'un fichier seul,
// pavé du code, messages. POURQUOI : le receveur doit voir LA MÊME page que
// celle servie par le PC. Rien n'est redessiné ici à la main : tuiles, pavé et
// textes sont des GABARITS tirés à la génération des modules de la page servie
// (`outils/page_en_ligne.py`), ce fichier ne fait que les remplir.
// n°548 : une ligne regardable (genre `a` écrit au dépôt) porte `data-v` (clic =
// visionneuse, voir.js) ; la tuile d'attente `span.im[data-t]` reçoit sa
// miniature en place (minis.js) ; pas de pavé à lettres en ligne.
// MAQUETTE 3 (09/12/2026) : en-tête marque + pilule, grille de cartes (`ul.cartes`
// fondue dans `.grille` : chaque `li` reste une carte), pavé et
// états dans la FEUILLE de la page servie, sur des cartes fausses floues.
// OFFRE : tuile, image, tete, liste, ligne, accueil, pave, etat, message, refus,
// restant, date, esc, phraseAttente, texteDe.
// n°17 : « Reconnexion… » dit la VRAIE raison selon la voie (`phraseAttente`, seule à
// choisir) ; VERROU dans `etat` : sur la voie en ligne, aucune phrase de l'ordinateur ne
// passe ; heure du prochain essai, compte à rebours et numéro d'essai viennent de l'état de
// la reconnexion (aiguille.js, dont le garde-fou les recale chaque seconde).
// CONSOMME : lisible (noyau.js), voie, etatReprise, heure, journal (aiguille.js), `#gabarits`.

import { PHRASES, lisible } from "./noyau.js";
import * as A from "./aiguille.js";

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
const fleche = (attr, nom) => `<button class="dl" type="button" ${attr} aria-label="Télécharger ${esc(nom)}">${FLECHE}</button>`;

// L'en-tête de la maquette 3 : marque (et sa pilule), titre, phrase.
export function tete(titre, sous, bouton = "") {
  return `<div class="t-tete">${G.marque}${bouton}</div><h1>${esc(titre)}</h1><p class="t-sous">${esc(sous)}${G.voie || ""}</p>`;   // n°662 l.23 : pastille de voie
}

// n°662 l.23 : la taille du partage (index) sur la ligne « Disponible », nulle part ailleurs.
const sousTitre = (expire, total, octets = 0) => joint(["Disponible " + restant(expire), octets ? lisible(octets) : "",
  total ? `jusqu'à ${pluriel(total, "téléchargement")}` : ""]);

// Le bouton principal : « Tout télécharger » à la racine, « Télécharger ce dossier » dedans.
const pilule = (d, texte) => `<button class="bt p petit principal" type="button" data-d="${esc(d)}">${FLECHE}${texte}</button>`;

// n°548 : la miniature (adresse `data:` vérifiée par minis.js) ou la tuile du
// type ; `data-t` la remplace en place quand le paquet arrive après la liste.
export function image(el, mini, cote = 54) {
  const dedans = mini ? `<img class="mini" src="${esc(mini)}" alt="" width="${cote}" height="${cote}">`
    : tuile(el, cote);
  return `<span class="im" data-t="${el.n}" data-c="${cote}">${dedans}</span>`;
}

// Un fichier qui se regarde (genre d'aperçu écrit dans l'index) : nom et image
// mènent à la visionneuse (`data-v`), comme sur la page servie.
const seVoit = (el) => !el.dossier && Array.isArray(el.a);

// LA carte (`page_liste.carte`) : `el` un fichier de l'index, ou {dossier, nom, n, octets, chemin}.
export function ligne(el, mini) {
  const nom = el.dossier ? el.nom : el.p.split("/").pop();
  const meta = el.dossier ? joint([pluriel(el.n, "fichier"), lisible(el.octets)])
    : joint([lisible(el.t), date(el.d).slice(0, 10)]);
  const titre = el.dossier ? `<a class="nm" href="" data-d="${esc(el.chemin)}">${esc(nom)}</a>`
    : seVoit(el) ? `<a class="nm" href="" data-v="${el.n}">${esc(nom)}</a>` : `<span class="nm">${esc(nom)}</span>`;
  let img = el.dossier ? tuile(null, 54) : image(el, mini);
  if (seVoit(el)) img = `<a class="vers" href="" data-v="${el.n}" tabindex="-1" aria-hidden="true">${img}</a>`;
  const valeur = el.dossier ? `data-d="${esc(el.chemin)}"` : `data-n="${el.n}"`;
  return `<li class="carte-t">${img}<div class="tx">${titre}<span class="mt">${esc(meta)}</span></div>` +
    `<div class="pied"><span class="genre">${esc(el.dossier ? "Dossier" : el.y || "")}</span>${fleche(valeur, nom)}</div></li>`;
}

export function fil(nom, chemin) {
  if (!chemin) return "";
  const morceaux = chemin.split("/"), liens = [`<a href="" data-d="">${esc(nom)}</a>`];
  morceaux.forEach((m, k) => liens.push(k === morceaux.length - 1 ? esc(m)
    : `<a href="" data-d="${esc(morceaux.slice(0, k + 1).join("/"))}">${esc(m)}</a>`));
  return `<nav class="fil" aria-label="Emplacement">${liens.join(" <span>›</span> ")}</nav>`;
}

// En-tête (poids discret près de la pilule), fil, grille des cartes (n°662 l.16).
export function liste(index, dossier, lignes, octets) {
  const n = lignes.length;
  const bouton = dossier ? pilule(dossier, "Télécharger ce dossier") : pilule("", "Tout télécharger");
  return `<form autocomplete="off">${tete(`${pluriel(n, "élément")} à télécharger`,
    sousTitre(index.expire, index.total, (index.elements || []).reduce((s, el) => s + (el.t || 0), 0)), bouton)}${fil(index.nom, dossier)}` +
    `<div class="grille"><ul class="cartes">${lignes.join("")}</ul></div></form>`;
}

// La page d'un fichier seul : la carte sous l'en-tête et son bouton « Télécharger ».
export function accueil(el, expire, mini) {
  const bouton = `<button class="bt p petit" type="button" data-n="${el.n}">${FLECHE}Télécharger</button>`;
  return `<form autocomplete="off">${tete("1 fichier à télécharger", "Disponible " + restant(expire), bouton)}` +
    `<div class="grille"><ul class="cartes">${ligne(el, mini)}</ul></div></form>`;
}

// Cartes fausses floues + feuille : le fond des pages de code et d'état (aucune donnée).
const fond = (titre, feuille) => tete(titre, "Partagé avec Dreamglint OS") + G.decor + feuille;
const feuille = (dedans, vivant) => `<div class="voile"></div><section class="feuille"` +
  `${vivant ? ' role="status" aria-live="polite"' : ""}>${dedans}</section>`;

// n°548 : un pavé de N chiffres seulement (le dépôt refuse tout autre code) ;
// aucun champ ni formulaire envoyable (verrou de garde.js).
export function pave(n, refuse) {
  let h = G.pave[String(n)];
  if (!h) return null;
  if (refuse) h = h.replace("data-pave", "data-pave data-non") + G.refus_code;
  return G.tete_pave + G.decor + feuille(h);   // l.10 : même en-tête que la tête de page (PRE_PAVE)
}

// n°17 : LA phrase d'attente, choisie par la voie et la raison (une seule fonction).
const ATTENTES = { pc: "L'ordinateur qui partage ne répond pas encore.",
  bloque_google: "Le stockage en ligne limite les accès depuis cette connexion.",
  en_ligne: "Le stockage en ligne ne répond pas pour l'instant." };
export function phraseAttente(v, raison) {
  if (v === "pc") return ATTENTES.pc;
  return raison === "bloque_google" ? ATTENTES.bloque_google : ATTENTES.en_ligne;
}

// Le texte de « Reconnexion… » (HTML échappé, `data-*` relus par le garde-fou d'aiguille.js).
function attente(plus) {
  const e = A.etatReprise() || { n: Number((/(\d+)/.exec(plus) || [])[1]) || 0, enCours: true, voie: A.voie() };
  let p = phraseAttente(e.voie, e.raison);
  if (e.voie !== "pc" && /ordinateur/i.test(p)) {                  // VERROU n°17
    console.warn("[garde n°17] phrase de l'ordinateur refusée sur la voie en ligne");
    p = e.raison === "bloque_google" ? ATTENTES.bloque_google : ATTENTES.en_ligne;
  }
  const suite = e.enCours ? "Nouvel essai en cours."
    : `Nouvel essai à <span data-heure>${A.heure(e.prochain)}</span>, dans <span data-reste>${Math.ceil(e.delai / 1000)}</span> s.`;
  return `<p data-reprise>${esc(p)} ${suite} Essai <span data-essai>${e.n}</span>.</p>`;
}

// Titre et phrase d'une raison (n°17 : accès limité, fichier abîmé ont les leurs).
const TITRES = { bloque_google: "Accès limité", corrompu: "Fichier abîmé" };
export const texteDe = (cle, repli = G.textes.reseau) => G.textes[cle] ||
  (PHRASES[cle] ? [TITRES[cle] || "Partage indisponible", PHRASES[cle]] : repli);

// Un état (supprimé, expiré, bloqué, ordinateur muet…) : rond, titre, phrase, geste, journal.
export function etat(cle, journal = [], geste = "", plus = "") {
  const [titre, texte] = texteDe(cle, G.textes.supprime);
  const ic = G.icone_de[cle] || "err", rond = ic === "tourne" ? `<div class="rond tourne" aria-hidden="true"></div>`
    : `<div class="rond ${G.genres_rond[ic] || "err"}" aria-hidden="true">${G.icones[ic] || G.icones.err}</div>`;
  const encore = geste || (["bloque", "reseau", "eteint", "arrete"].includes(cle)
    ? `<button type="button" class="bt p reessayer">Réessayer</button>` : "");
  if (cle === "attente" && !journal.length) journal = A.journal();
  const det = journal.length ? `<details class="details"><summary>Détails</summary><pre>${esc(journal.join("\n"))}</pre></details>` : "";
  const corps = cle === "attente" ? attente(plus) : `<p>${esc(texte + plus)}</p>`;
  return fond("Fichiers partagés", feuille(`<div class="centre">${rond}<h2>${esc(titre)}</h2>` +
    `${corps}${encore}${det}</div>`, true));
}
export const message = (cle, journal) => etat(cle, journal);

// Un échec sur l'élément (visionneuse) : pourquoi, et « Réessayer » (jamais un doublon).
export function refus(phrase) {
  return `<div class="refus" role="alert">${esc(phrase)} <button type="button" class="reessayer">Réessayer</button></div>`;
}
