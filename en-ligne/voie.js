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
// OFFRE : contourne, flux, retient, decoupe, nomPartie, max, MAX_DEFAUT.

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
