// LA SUITE D'UNE ARCHIVE INTERROMPUE ET LES REFUS NOMMÉS, CÔTÉ PAGE (n°20, 09/12/2026, essai
// d'Evan au téléphone : « Télécharger tout » figé à 83 % quand il est allé dans sa galerie,
// puis « Reconnexion… Le stockage en ligne ne répond pas » en boucle).
// L'archive se fait dans le service worker (sw.js) ; la page n'affiche que sa progression.
// GARDE-FOU `controle` : au retour sur la page (visibilitychange, pageshow) et au chargement, une
// fiche du carnet (livres.js) sans archive vivante au service worker est une archive MORTE :
// la page propose « Reprendre (N fichiers restants) », une archive « suite » des seuls absents
// du carnet ; « Télécharger tout » la propose aussi au lieu de tout relire (`avant`).
// VERROU `avant` : aucun essai avant l'heure annoncée : partage bloqué (anti-abus) ⇒ la feuille
// dit l'heure, rien ne part ; un fichier au quota connu n'est jamais relancé avant son heure.
// `veille` garde l'écran allumé pendant la préparation (Wake Lock, s'il existe).
// OFFRE : avant, cleDe, suit, attente, nomme, memo, relanceFiltre, veille.
// CONSOMME : livresTous (livres.js), refus.js, `dosFeuille`, `dosFerme`, `DOSF` (anime.js).

import { livresTous } from "./livres.js";
import * as R from "./refus.js";

const MORTS = new Map();                  // cle → fiche d'une archive morte (lue au chargement)
const COURANTS = new Map();               // cle → {o, relancer} : archives vivantes de cette page
const PALIER_SUITE = 4;                   // le rang du calendrier après un abandon (30 min)

export const cleDe = (o, nom) => ((o.partage && o.partage.l && o.partage.l.index) || "") + "|" + nom;

// Les archives vivantes au service worker (cles) ; [] s'il ne répond pas (mort ou absent).
function actifs() {
  const sw = navigator.serviceWorker && navigator.serviceWorker.controller;
  if (!sw) return Promise.resolve([]);
  return new Promise((ok) => {
    const ecoute = (e) => { if (e.data && e.data.type === "actifs") { fin(); ok(e.data.cles || []); } };
    const fin = () => { clearTimeout(t); navigator.serviceWorker.removeEventListener("message", ecoute); };
    const t = setTimeout(() => { fin(); ok([]); }, 3000);
    navigator.serviceWorker.addEventListener("message", ecoute);
    sw.postMessage({ type: "actifs" });
  });
}

// GARDE-FOU : relit le carnet ; une archive de CETTE page morte en route ⇒ « Reprendre ».
async function controle() {
  const [fiches, vivants] = await Promise.all([livresTous(), actifs()]);
  MORTS.clear();
  for (const x of fiches) if (!vivants.includes(x.cle) && x.livres.length) MORTS.set(x.cle, x);
  for (const [cle, c] of COURANTS) {
    if (!MORTS.has(cle)) continue;
    COURANTS.delete(cle);
    console.warn("[garde n°20] archive interrompue (service worker arrêté) : suite proposée");
    c.morte();
    propose(c.o, MORTS.get(cle), c.relancer);
  }
}
if (globalThis.indexedDB) {
  controle();
  addEventListener("pageshow", controle);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") controle(); });
}

const restants = (o, fiche) => o.els.filter((el) => !fiche.livres.includes(el.f));

function propose(o, fiche, relancer) {
  const reste = restants(o, fiche), n = reste.length, k = fiche.livres.length;
  dosFeuille("pause", "Téléchargement interrompu", `${k} fichier${k > 1 ? "s sont" : " est"} déjà dans « ${fiche.nom} ». ` +
    `Reprendre ne télécharge que ${n > 1 ? "les " + n + " autres" : "le dernier"}, dans une archive « suite ».`,
  [["Fermer", dosFerme], ["Tout retélécharger", () => { dosFerme(); MORTS.delete(fiche.cle); relancer(o.els, null); }],
    [`Reprendre (${n} fichier${n > 1 ? "s" : ""} restant${n > 1 ? "s" : ""})`, () => {
      dosFerme(); MORTS.delete(fiche.cle); relancer(reste, fiche.cle);
    }, 1]], 1);
  DOSF.f.dataset.reprise = String(n);
}

// VERROU, appelé DANS le clic avant tout lien : rend vrai si rien ne doit partir maintenant.
export function avant(o, nom, relancer) {
  if (o.suiteDe) return false;
  const b = o.groupe !== null && R.bloqueConnu();
  if (b) return feuilleHeure("anti_abus", b.jusqua, null), true;
  const fiche = o.groupe !== null && MORTS.get(cleDe(o, nom));
  if (fiche && restants(o, fiche).length && restants(o, fiche).length < o.els.length) return propose(o, fiche, relancer), true;
  return false;
}

// Une archive vivante de la page, que `controle` surveille ; rend la fonction « finie ».
export function suit(cle, o, relancer, morte) {
  COURANTS.set(cle, { o, relancer, morte });
  return () => COURANTS.delete(cle);
}

const TITRES = { quota_fichier: "Limite de téléchargement atteinte", quota_jour: "Limite du jour atteinte",
  minute: "Courte pause", anti_abus: "Partage bloqué un moment" };

// La feuille d'un refus nommé, recalée chaque seconde ; « Réessayer » n'existe qu'à l'heure dite.
function feuilleHeure(motif, quand, reessayer) {
  let t = null;
  const pose = () => {
    const passe = Date.now() >= quand;
    dosFeuille("pause", TITRES[motif] || "Patientez", R.phrase(motif, quand),
      [["Fermer", () => { clearInterval(t); dosFerme(); }, passe ? 0 : 1],
        ...(passe && reessayer ? [["Réessayer", () => { clearInterval(t); dosFerme(); reessayer(); }, 1]] : [])], 1);
    Object.assign(DOSF.f.dataset, { motif, jusqua: String(quand) });
    return passe;
  };
  if (pose()) return;
  const f = DOSF.f;
  t = setInterval(() => {
    if (DOSF.f !== f || !f.dataset.motif) return clearInterval(t);
    if (motif === "minute" || Date.now() >= quand) { if (pose()) clearInterval(t); }
  }, 1000);
}

// Un refus nommé reçu (archive où rien n'est venu, fichier seul) : mémorisé puis dit.
export function nomme(b, m, o, reessayer) {
  memo([{ i: 1, motif: m.motif, jusqua: m.jusqua }], o.els.length === 1 ? o : { els: [] });
  feuilleHeure(m.motif, m.jusqua, reessayer);
}

// Les refus datés mémorisés : quota d'un fichier (premier refus + 24 h), partage bloqué.
export function memo(manquants, o) {
  for (const x of manquants || []) {
    if (x.motif === "quota_fichier" && o.els[x.i - 1] && o.els[x.i - 1].f) R.memoQuota(o.els[x.i - 1].f, x.jusqua);
    if (x.motif === "anti_abus") R.memoBloque(x.jusqua, PALIER_SUITE);
  }
}

// « Réessayer les fichiers manquants » : jamais un fichier avant son heure ni un partage bloqué.
export const relanceFiltre = (relance) => (els) => {
  const b = R.bloqueConnu();
  if (b) return feuilleHeure("anti_abus", b.jusqua, () => relance(els));
  const libres = els.filter((el) => !R.quotaConnu(el.f));
  if (libres.length) return relance(libres);
  const q = Math.min(...els.map((el) => R.quotaConnu(el.f)));
  feuilleHeure("quota_fichier", q, null);
};

// L'attente annoncée PENDANT l'archive (limite par minute, anti-abus) : une ligne sous
// l'anneau, compteur réel ; elle s'efface dès que les octets reprennent.
export function attente(suivi, m) {
  let l = suivi.z.querySelector(".attente-refus");
  if (!l) { l = document.createElement("p"); l.className = "attente-refus"; suivi.z.appendChild(l); }
  Object.assign(l.dataset, { motif: m.motif, jusqua: String(m.jusqua) });
  const dit = () => { l.textContent = R.phrase(m.motif, m.jusqua); };
  dit();
  clearInterval(suivi.tic);
  suivi.tic = setInterval(() => { if (!l.isConnected || Date.now() > m.jusqua + 1000) return clearInterval(suivi.tic); dit(); }, 1000);
}
export function repris(suivi) {
  const l = suivi.z.querySelector(".attente-refus");
  if (l) { clearInterval(suivi.tic); l.remove(); }
}

// Wake Lock pendant la préparation ; repris au retour sur la page ; rend « relâche ».
export function veille() {
  if (!navigator.wakeLock) return () => {};
  let verrou = null, fini = false;
  const prend = () => { if (!fini && document.visibilityState === "visible")
    navigator.wakeLock.request("screen").then((v) => { verrou = v; if (fini) v.release(); }).catch(() => {}); };
  const vu = () => prend();
  document.addEventListener("visibilitychange", vu);
  prend();
  return () => { fini = true; document.removeEventListener("visibilitychange", vu); if (verrou) verrou.release().catch(() => {}); };
}
