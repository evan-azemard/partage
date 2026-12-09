// LES REFUS DU STOCKAGE EN LIGNE, NOMMÉS ET DATÉS (n°20, 09/12/2026, essai d'Evan au téléphone :
// « Télécharger tout » figé à 83 %, puis « Reconnexion… Le stockage en ligne ne répond pas » en boucle).
// CAUSE : tout refus non lisible (page « Sorry » sans en-tête d'accès, donc TypeError) devenait
// « reseau » ; les quotas (par fichier, par jour, par minute) n'avaient ni nom ni heure, et les
// essais repartaient toutes les quelques secondes, ce qui prolonge le blocage.
// VERROU : `jusqua` donne pour CHAQUE motif l'heure avant laquelle aucun essai ne part
// (quota du fichier : premier refus + 24 h ; quota du jour : prochain minuit à l'heure du
// Pacifique ; minute : « Retry-After » ou le calendrier ; blocage anti-abus : le calendrier
// 30 s, 2 min, 10 min, 30 min puis 1 h) ; l'heure est arrondie à la minute SUIVANTE : l'essai
// part à l'heure dite, jamais avant. `phrase` dit le motif et l'heure, jamais « réseau ».
// Script sans import : le service worker le reçoit tel quel (page_en_ligne.py).
// OFFRE : CALENDRIER, ARRONDI, delaiEssai, minuitPacifique, jusqua, hm, jourHeure, phrase, courte,
// etiquette, memoQuota, quotaConnu, memoBloque, bloqueConnu.

export const CALENDRIER = [30e3, 120e3, 600e3, 1800e3, 3600e3];
export const ARRONDI = 60e3;                     // l'heure annoncée est une minute pleine
const JOUR = 86400e3;

// L'attente après le n-ième refus de suite (1 : 30 s … 5 et plus : 1 h).
export function delaiEssai(n) {
  const k = Math.min(Math.max(1, Math.floor(n) || 1), CALENDRIER.length);
  return CALENDRIER[k - 1];
}

const plein = (ms) => Math.ceil(ms / ARRONDI) * ARRONDI;

// Heure du Pacifique (h, min, s) d'un instant ; repli UTC-8 sans base de fuseaux.
function pacifique(ms) {
  try {
    const f = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", hour12: false,
      hour: "2-digit", minute: "2-digit", second: "2-digit" });
    const p = Object.fromEntries(f.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
    return [Number(p.hour) % 24, Number(p.minute), Number(p.second)];
  } catch {
    const d = new Date(ms - 8 * 3600e3);
    return [d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()];
  }
}

// Le prochain minuit à l'heure du Pacifique (remise à zéro du quota journalier), en ms.
export function minuitPacifique(maintenant) {
  const [h, m, s] = pacifique(maintenant);
  let t = maintenant - (maintenant % 1000) + (JOUR - (h * 3600 + m * 60 + s) * 1000);
  for (let k = 0; k < 2; k++) {             // jour de changement d'heure : recale d'une heure
    const [h2] = pacifique(t);
    if (h2 === 0) break;
    t += h2 >= 12 ? 3600e3 : -3600e3;
  }
  return t;
}

// L'heure avant laquelle AUCUN essai ne part, selon le motif ; 0 : pas d'heure.
// n : rang du refus de suite (calendrier) ; apres : « Retry-After » en ms.
export function jusqua(motif, maintenant, n = 1, apres = 0) {
  if (motif === "quota_fichier") return plein(maintenant + JOUR);
  if (motif === "quota_jour") return minuitPacifique(maintenant);
  if (motif === "minute") return maintenant + (apres > 0 ? apres : delaiEssai(n));
  if (motif === "anti_abus") return plein(maintenant + delaiEssai(n));
  return 0;
}

const deux = (x) => String(x).padStart(2, "0");
// HH:MM à l'heure de la personne qui regarde la page.
export const hm = (ms) => { const d = new Date(ms); return deux(d.getHours()) + ":" + deux(d.getMinutes()); };
export const jourHeure = (ms) => { const d = new Date(ms);
  return "le " + deux(d.getDate()) + "/" + deux(d.getMonth() + 1) + " à " + hm(ms); };
const secondes = (quand, maintenant) => Math.max(0, Math.ceil((quand - maintenant) / 1000));

// La phrase complète d'un refus nommé (feuille de la page) ; "" pour un motif inconnu.
export function phrase(motif, quand, maintenant = Date.now()) {
  if (motif === "quota_fichier") return "Ce fichier a atteint la limite de téléchargement du stockage en ligne. " +
    "Il redevient disponible au plus tard " + jourHeure(quand) + ".";
  if (motif === "quota_jour") return "Le stockage en ligne a atteint sa limite de téléchargements pour " +
    "aujourd'hui. Disponible de nouveau à " + hm(quand) + ".";
  if (motif === "minute") return "Le stockage en ligne demande une courte pause. Nouvel essai dans " +
    secondes(quand, maintenant) + " s.";
  if (motif === "anti_abus") return "Le stockage en ligne bloque temporairement ce partage (souvent moins " +
    "d'une heure, jusqu'à 24 h). Prochain essai à " + hm(quand) + ".";
  return "";
}

// La même chose en quelques mots (bilan, fichier À LIRE de l'archive).
export function courte(m) {
  const q = m && m.jusqua;
  if (m && m.motif === "quota_fichier") return "limite de téléchargement du fichier atteinte, disponible au plus tard " + jourHeure(q);
  if (m && m.motif === "quota_jour") return "limite du jour atteinte, disponible de nouveau à " + hm(q);
  if (m && m.motif === "minute") return "trop de demandes en peu de temps";
  if (m && m.motif === "anti_abus") return "partage bloqué un moment par le stockage en ligne, prochain essai à " + hm(q);
  return "";
}

// Les raisons écrites en clair, accents compris (journal « Détails »).
const ETIQUETTES = { reseau: "réseau", bloque: "stockage saturé", bloque_google: "blocage temporaire du stockage",
  introuvable: "introuvable", corrompu: "abîmé", arrete: "arrêté", quota_fichier: "quota du fichier",
  quota_jour: "quota du jour", minute: "limite par minute", anti_abus: "blocage anti-abus" };
export const etiquette = (r) => ETIQUETTES[r] || String(r || "réseau");

// Mémoire de la page (localStorage, `dos-*` gardé par la purge de garde.js) : l'heure de
// fin du quota d'un fichier (premier refus + 24 h, jamais repoussée par un refus suivant)
// et le blocage anti-abus du partage (heure du prochain essai, rang dans le calendrier).
const QUOTA = "dos-quota-", BLOQUE = "dos-bloque";
const lu = (k) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch { return null; } };
const ecrit = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* privé */ } };
export function memoQuota(f, quand, maintenant = Date.now()) {
  const deja = lu(QUOTA + f);
  if (!(typeof deja === "number" && deja > maintenant)) ecrit(QUOTA + f, quand);
}
export function quotaConnu(f, maintenant = Date.now()) {
  const q = lu(QUOTA + f);
  return typeof q === "number" && q > maintenant ? q : 0;
}
export function memoBloque(quand, n) { ecrit(BLOQUE, { jusqua: quand, n }); }
export function bloqueConnu(maintenant = Date.now()) {
  const b = lu(BLOQUE);
  return b && typeof b.jusqua === "number" && b.jusqua > maintenant ? b : null;
}
