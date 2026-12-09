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
// n°662 l.27 (09/12/2026, Evan : une image ouverte, « retour », et le code redemandé) :
// VERROU : le bon code laisse à l'ONGLET sa clé dérivée (`sessionStorage`, jamais le code),
// que `reprend` éprouve en déchiffrant l'index comme un code tapé ; retour, actualisation,
// cache arrière rouvrent donc sans pavé. Une clé fausse ou périmée est oubliée : le pavé.
// OFFRE : purge, aNeuf, ouvreAvecCode, ouvreSansCode, prouve, oublie, surveille, retenu, reprend.
// CONSOMME : cle, ouvreIndex (noyau.js).

import * as N from "./noyau.js";
import { perime } from "./index_garde.js";

// Drapeaux d'animation de la page servie et journal de visite (faits seulement :
// jamais un secret, une clé, une adresse ni un code).
const PERMIS = new Set(["dos-vu", "dos-non", "dos-code", "dos-journal", "dos-essais", "dos-ix"]);
// l.20 : l'index gardé reste chiffré tel que le stockage en ligne le sert (index_garde.js) : jamais purgé ici.
const GARDE = "dos-index";
// l.22 : « Grille » ou « Liste » (page_selection), un choix d'affichage, jamais un secret.
const VUE = "dos-vue";
const OUVERT = "dos-ouvert:";      // n°662 l.27 : + l'index ; la clé dérivée de l'onglet
const ASTUCE = "dos-voir-astuce";   // n°662 l.24 : l'indication de la visionneuse, montrée une fois
let preuve = null;                      // {k, index, lien} : posée par ce module seul

export function purge(raison) {
  preuve = null;
  try {
    for (const c of Object.keys(sessionStorage))   // l.27 : la clé de l'onglet survit au départ, jamais à un refus
      if (!PERMIS.has(c) && !(raison === undefined && c.startsWith(OUVERT))) sessionStorage.removeItem(c);
    for (const c of Object.keys(localStorage)) if (c !== VUE && c !== ASTUCE) localStorage.removeItem(c);   // l.22 : la vue ; l.24 : l'astuce vue
  } catch { /* stockage refusé : rien n'y est */ }
  try { if (globalThis.caches) caches.keys().then((l) => l.forEach((c) => c !== GARDE && caches.delete(c))); } catch { /* */ }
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
  const k = await N.cle(l.racine, chiffres), o = await scelle(l, k, octets);
  try { sessionStorage.setItem(OUVERT + l.index, btoa(String.fromCharCode(...k))); } catch { /* privé */ }
  return o;
}

const garde_ = (l) => { try { return sessionStorage.getItem(OUVERT + l.index); } catch { return null; } };
export const retenu = (l) => !!(l && l.chiffres && garde_(l));

// GARDE-FOU l.27 : la page arrivée au pavé alors que l'onglet porte l'ouverture se rouvre
// seule (le pavé n'est pas peint) ; `ouvre(o)` montre la liste. Faux : le pavé, clé oubliée.
// Nominal : le verrou de tête (`PRE_PAVE`, classe `dos-reprend`) a déjà caché le pavé, rien n'est écrit ;
// sans lui (panne), le garde-fou rouvre et l'écrit `[garde n°27]`.
export async function reprend(l, octets, ouvre) {
  if (!retenu(l)) return false;
  const voile = document.documentElement.classList.contains("dos-reprend");   // VERROU de tête posé
  try {
    const k = Uint8Array.from(atob(garde_(l)), (c) => c.charCodeAt(0));
    const o = await scelle(l, k, await octets);
    if (!voile) console.warn("[garde n°27] pavé atteint avec l'ouverture de cet onglet : rouvert seul");   // panne seulement
    ouvre(o);
    return true;
  } catch { purge("clé de l'onglet refusée"); return false; }
  finally { document.documentElement.classList.remove("dos-reprend"); }   // voile de tête (onglet.CSS) levé
}

export async function ouvreSansCode(l, octets) {
  if (l.chiffres) throw new Error("code");
  return scelle(l, await N.cle(l.racine), octets);
}

export const prouve = (p) => !!(p && preuve && p.k === preuve.k && p.index === preuve.index &&
  p.l && p.l.index === preuve.lien);

export const oublie = () => { preuve = null; };

// l.26 : un index RELU s'ouvre avec la clé déjà prouvée et devient la preuve (jamais sans elle).
export async function relit(p, octets) {
  if (!prouve(p)) throw new Error("preuve");
  const index = await N.ouvreIndex(p.k, octets);
  if (!prouve(p)) throw new Error("preuve");
  preuve.index = index; p.index = index;
  return index;
}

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
  try { if (globalThis.caches) for (const c of await caches.keys()) if (c !== GARDE) await caches.delete(c); } catch { /* */ }
  await perime();                      // l.20 : l'index gardé (chiffré) est relu d'abord, gardé en secours
  try {
    const sw = navigator.serviceWorker;
    if (sw && sw.getRegistrations) for (const r of await sw.getRegistrations()) await r.unregister();
  } catch { /* */ }
  location.reload();
}
