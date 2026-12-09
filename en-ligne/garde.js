// LE VERROU ET LE GARDE-FOU DU CODE DE LA PAGE EN LIGNE (n°548, 07/12/2026).
// POURQUOI : Evan, connecté puis la page rechargée, a vu le pavé revenir et un
// code FAUX ouvrir quand même. L'ancienne page lisait le code dans un champ
// `<input type=password>` d'un formulaire `method=post` : tout ce qui écrit
// dans ce champ (gestionnaire de mots de passe qui l'avait retenu, remplissage
// automatique, page restaurée, extension) pouvait remplacer les chiffres tapés
// par le BON code au moment de l'envoi. Côté données rien ne fuit (l'index et
// chaque fichier ne s'ouvrent qu'avec la clé tirée du code, prouvé par le banc).
//
// VERROU (point unique où un partage s'ouvre, `ouvreAvecCode`) : la clé ne
// vient QUE des chiffres tapés sur le pavé, passés de main en main en mémoire
// (le pavé en ligne n'a plus ni champ ni formulaire à envoyer) ; exactement N
// chiffres ASCII, sinon refus ; un partage n'est montré que s'il porte la
// PREUVE posée ici après un déchiffrement réussi de l'index avec cette clé.
// GARDE-FOU : `purge` vide ce qu'une séance a pu laisser (stockage de session
// hors drapeaux d'animation, stockage local, caches, demandes du service
// worker) au départ et à chaque refus ; `surveille` regarde la page : une liste,
// un nom de fichier ou un bouton de téléchargement visibles SANS preuve ⇒ purge,
// retour au pavé, coupable écrit dans la console (`[garde n°548]`).
// OFFRE : purge, aNeuf, ouvreAvecCode, ouvreSansCode, prouve, oublie, surveille.
// CONSOMME : cle, ouvreIndex (noyau.js).

import * as N from "./noyau.js";

// Drapeaux d'animation de la page servie et journal de visite (faits seulement :
// jamais un secret, une clé, une adresse ni un code).
const PERMIS = new Set(["dos-vu", "dos-non", "dos-code", "dos-journal", "dos-essais"]);
let preuve = null;                      // {k, index, lien} : posée par ce module seul

export function purge(raison) {
  preuve = null;
  try {
    for (const c of Object.keys(sessionStorage)) if (!PERMIS.has(c)) sessionStorage.removeItem(c);
    localStorage.clear();
  } catch { /* stockage refusé : rien n'y est */ }
  try { if (globalThis.caches) caches.keys().then((l) => l.forEach((c) => caches.delete(c))); } catch { /* */ }
  try {
    const sw = navigator.serviceWorker && navigator.serviceWorker.controller;
    if (sw) sw.postMessage({ type: "purge" });
  } catch { /* */ }
  if (raison) console.warn("[garde n°548] " + raison);
}

async function scelle(l, k, octets) {
  const index = await N.ouvreIndex(k, octets);       // lève si la clé (le code) est fausse
  preuve = { k, index, lien: l.index };
  return { k, index };
}

// Le SEUL chemin d'un partage à code : les chiffres tapés, rien d'autre.
export async function ouvreAvecCode(l, chiffres, octets) {
  if (typeof chiffres !== "string" || !/^[0-9]+$/.test(chiffres) || chiffres.length !== l.chiffres)
    throw new Error("code");
  return scelle(l, await N.cle(l.racine, chiffres), octets);
}

export async function ouvreSansCode(l, octets) {
  if (l.chiffres) throw new Error("code");
  return scelle(l, await N.cle(l.racine), octets);
}

export const prouve = (p) => !!(p && preuve && p.k === preuve.k && p.index === preuve.index &&
  p.l && p.l.index === preuve.lien);

export const oublie = () => { preuve = null; };

// Ce que la page ne montre jamais sans preuve : liste, noms, téléchargements, visionneuse.
const DEVOILE = "ul li, button[data-n], button[data-d], .nm, .scene, main.liste, main.voir, .grille:not(.decor)";

export function surveille(main, etat, retour) {
  let vu = false;
  const regarde = () => {
    if (vu || prouve(etat()) || !main.querySelector(DEVOILE) && !main.matches(DEVOILE)) return;
    vu = true;
    purge("contenu visible sans le bon code : " + (main.className || "?"));
    main.querySelectorAll(DEVOILE).forEach((n) => n.remove());    // rien ne reste à l'écran
    retour();
    setTimeout(() => { vu = false; }, 0);                         // jamais de boucle sans fin
  };
  new MutationObserver(regarde).observe(main, { childList: true, subtree: true, attributes: true,
    attributeFilter: ["class"] });
  setInterval(regarde, 1000);
  return regarde;
}

// n°660 (Evan : « le bouton doit vider le cache, la session, le stockage local… pour
// vraiment refaire fonctionner ») : « Réessayer » d'une page entière remet TOUT à neuf
// (stockages, caches, service worker désinscrit), puis recharge : l'aiguillage est relu.
export async function aNeuf(b) {
  b.disabled = true;
  b.textContent = "Remise à neuf…";
  purge("réessayer : page remise à neuf");
  try { if (globalThis.caches) for (const c of await caches.keys()) await caches.delete(c); } catch { /* */ }
  try {
    const sw = navigator.serviceWorker;
    if (sw && sw.getRegistrations) for (const r of await sw.getRegistrations()) await r.unregister();
  } catch { /* */ }
  location.reload();
}
