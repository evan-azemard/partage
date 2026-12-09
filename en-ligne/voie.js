// LA VOIE D'UN TÉLÉCHARGEMENT DE LA PAGE EN LIGNE (n°660, 09/12/2026, Evan :
// « quelqu'un a essayé de télécharger des photos via le lien et ça ne marchait pas »).
// CAUSE : la page rendait chaque téléchargement par son service worker (`dl/<id>`).
// Le moteur des navigateurs des téléphones et tablettes à moteur WebKit (tous, quel que soit leur nom) et
// Safari ne savent pas enregistrer un fichier FABRIQUÉ par un service worker : leur
// gestionnaire de téléchargement redemande l'adresse au site (rien à cette adresse)
// ou enregistre 0 octet. Chaque essai échouait sans un mot.
// VERROU `flux()` : ces navigateurs ne prennent JAMAIS la voie du service worker ;
// ils passent par la mémoire (fichier déchiffré puis offert), et `decoupe` borne
// chaque archive en mémoire à `max` octets (« Nom (2 sur 4).zip ») : 700 Mo de
// photos ne font jamais tomber l'onglet d'un téléphone.
// GARDE-FOU (`charge.js`, `suit`) : un téléchargement que le service worker n'a pas
// reçu en 12 s, ou qu'il voit interrompu avant la fin, repart par la mémoire, et
// la page s'en souvient (`dos-voie`) : un AUTRE navigateur qui contourne le
// service worker est rattrapé sans être connu d'avance.
// n°15 : une archive partielle n'est plus « Échec » : `bilan` dit « 111 sur 112 téléchargés »,
// note chaque raté au journal « Détails » (élément, HTTP, raison ; le nom reste dans l'archive)
// et le signale sans nom (signale.js `detail`) ; « Réessayer le fichier manquant » ne relance
// QUE les ratés (`relance(els)`, fourni par charge.js). Même bilan pour la voie mémoire.
// OFFRE : contourne, flux, retient, decoupe, nomPartie, max, MAX_DEFAUT, manque, bilan.
// CONSOMME : note, journal (aiguille.js), erreur, detail (signale.js), ALIRE, ditRate (zip.js), courte, etiquette (refus.js),
// `dosFeuille`, `dosFerme`, `DOSJ` (anime.js).

import { journal, note } from "./aiguille.js";
import { detail, erreur } from "./signale.js";
import { ALIRE, ditRate } from "./zip.js";
import { courte, etiquette } from "./refus.js";

export const MAX_DEFAUT = 200e6;

// La borne lue dans les réglages de la page (`part`, posé par page_en_ligne.py).
export function max() {
  try {
    const v = JSON.parse(document.getElementById("reglages").textContent).part;
    return Number.isFinite(v) && v > 0 ? v : MAX_DEFAUT;
  } catch { return MAX_DEFAUT; }
}
const SOUVENIR = "dos-voie";          // `dos-*` : gardé par la purge de garde.js

// Les navigateurs dont le téléchargement ne passe pas par le service worker.
export function contourne(nav = navigator) {
  const ua = String(nav.userAgent || "");
  const ios = /iP(hone|ad|od)/.test(ua) || (/Macintosh/.test(ua) && (nav.maxTouchPoints || 0) > 1);
  const safari = /Safari\//.test(ua) && !/(Chrome|Chromium|CriOS|FxiOS|EdgiOS|Edg|OPR|Android)/.test(ua);
  return ios || safari;
}

function souvenu() {
  try { return sessionStorage.getItem(SOUVENIR) === "memoire"; } catch { return false; }
}

// Vrai : la voie du service worker est sûre ici ; faux : la mémoire.
export function flux(nav = navigator) {
  return !!(nav.serviceWorker && nav.serviceWorker.controller) && !contourne(nav) && !souvenu();
}

// Le garde-fou a vu le service worker contourné : la suite de la visite passe par la mémoire.
export function retient(pourquoi) {
  try { sessionStorage.setItem(SOUVENIR, "memoire"); } catch { /* navigation privée */ }
  console.warn("[garde n°660] téléchargement repris par la mémoire : " + pourquoi);
}

// Des archives d'au plus `max` octets, dans l'ordre ; un fichier plus gros que `max`
// part seul (jamais coupé : il resterait illisible).
export function decoupe(els, max = MAX_DEFAUT) {
  const parts = [];
  let cour = [], somme = 0;
  for (const el of els) {
    if (cour.length && somme + el.t > max) { parts.push(cour); cour = []; somme = 0; }
    cour.push(el);
    somme += el.t;
  }
  if (cour.length) parts.push(cour);
  return parts;
}

export function nomPartie(nom, i, n) {
  if (n <= 1) return nom;
  const base = nom.replace(/\.zip$/, "");
  return `${base} (${i + 1} sur ${n}).zip`;
}

// n°15 : les ratés d'une archive ({i rang 1…n, statut HTTP, raison}), validés.
export function manque(m, n = Infinity) {
  return ((m && m.manquants) || []).filter((x) => x && Number.isInteger(x.i) && x.i >= 1 && x.i <= n &&
    typeof x.raison === "string");
}

// « 111 sur 112 téléchargés » + « Réessayer le fichier manquant » ; faux s'il ne manque rien.
export function bilan(m, o, b, relance) {
  const rates = manque(m, o.els.length);
  if (!rates.length) return false;
  const n = o.els.length, k = rates.length, index = o.partage && o.partage.l && o.partage.l.index;
  for (const x of rates) note(`élément ${x.i} : HTTP ${x.statut || "aucun"}, ${etiquette(x.motif || x.raison)}` +
    (x.motif ? ` (${courte(x)})` : ""));                          // n°20 : accents, motif et heure
  erreur(rates.some((x) => x.raison === "corrompu") ? "corrompu" : "telechargement", o.frappe, index);
  rates.slice(0, 5).forEach((x) => detail(o.frappe, index, x));
  const raisons = [...new Set(rates.map((x) => courte(x) || ditRate(x)))].join(", ");
  const texte = `${k === 1 ? "Un fichier n'a" : k + " fichiers n'ont"} pas pu être téléchargé${k > 1 ? "s" : ""} ` +
    `(${raisons}). L'archive contient les autres et ${ALIRE}, qui ${k > 1 ? "les" : "le"} nomme.`;
  const geste = k === 1 ? "Réessayer le fichier manquant" : `Réessayer les ${k} fichiers manquants`;
  const els = rates.map((x) => o.els[x.i - 1]);
  if (globalThis.DOSJ) DOSJ.splice(0, DOSJ.length, ...journal());
  dosFeuille("pause", `${n - k} sur ${n} téléchargés`, texte,
    [["Fermer", dosFerme], [geste, () => { dosFerme(); relance(els); }, 1]], 1);
  return true;
}
