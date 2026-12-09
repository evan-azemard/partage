// LE MOTEUR DE TÉLÉCHARGEMENT DE LA PAGE EN LIGNE (n°662 livrable 21, 09/12/2026, essai d'Evan au
// téléphone : « stopper n'a rien enregistré, ça a tout vidé, je n'ai rien eu dans la galerie malgré
// plusieurs éléments téléchargés ; il manque X fichiers sur Y » ; la croix l'a trompé, elle a tout arrêté).
// CAUSE : une seule archive ; l'arrêter la jette entière, et des photos dans un .zip n'arrivent
// jamais dans la galerie. Ici, AU TÉLÉPHONE, les fichiers partent UN PAR UN sous leur vrai nom (au
// plus 2 à la fois, les deux premiers DANS le geste), chacun étant un téléchargement complet du
// navigateur ; SUR ORDINATEUR, l'archive est découpée en parties d'environ 200 Mo, « Nom (k sur K) ».
// VERROU `lance` : aucun chemin du téléphone n'emballe plusieurs fichiers dans une archive ; l'arrêt
// (`arreter`) exige le jeton que seule la confirmation nommée fabrique (aucune icône n'arrête).
// GARDE-FOU `controle` : le registre des fichiers finis (livres.js, clé « fichiers|… ») survit à
// l'arrêt et au rechargement ; au retour sur la page il réaffiche l'état ou propose « Reprendre ».
// n°660 (banc `cas_garde_fou_prepare_perdu`, 09/12/2026) CAUSE : le lot du téléphone attendait le
// service worker SANS le repli de charge.js : un lien jamais reçu était compté raté, rien n'arrivait.
// VERROU `part` : un lien jamais reçu en 12 s n'est jamais un raté, il passe par `repli` (la mémoire,
// voie.js `retient`). GARDE-FOU `termine` : un lot fini sans AUCUN lien reçu repart par `repli`.
// Panneau `dosPanneau` (songe-partage page_panneau, le même que la page du PC) : la croix, le retour,
// Échap et un toucher dehors RÉDUISENT en bandeau ; « Arrêter le téléchargement » est un texte.
// OFFRE : telecharger(ids, bouton) (aussi `window.dosTelecharger`), contexte(c), lance(o).
// CONSOMME : ident, prepare, telecharge (charge.js), livres.js, cleDe (suite.js), confirme (arret.js),
// flux (voie.js), `dosPanneau`, `dosFeuille`, `dosFerme`, `dosNote`, `dosQuitteSelection` s'il existe.

import { ident, prepare, telecharge } from "./charge.js";
import { livresDebut, livresLivre, livresFin, livresTous } from "./livres.js";
import { cleDe } from "./suite.js";
import { confirme } from "./arret.js";
import * as W from "./voie.js";

const PARTIE = 200 * 1048576, A_LA_FOIS = 2, GARDE_MS = 12000;
const REG = new Map();                    // cle → fiche du registre (lue d'avance : le clic reste synchrone)
let CTX = null, VIF = null;               // contexte de la page ; le lot qui tourne dans cette page

const s = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;
export const telephone = () => matchMedia("(pointer:coarse)").matches || innerWidth <= 700;
const relit = () => livresTous().then((l) => { REG.clear(); for (const x of l) REG.set(x.cle, x); }).catch(() => {});

// La page donne son contexte {partage, url, frappe, refus, max} une fois le code prouvé.
export function contexte(c) { CTX = c; relit().then(controle); }
window.dosTelecharger = telecharger;

// L'ENTRÉE UNIQUE : `ids` = numéros d'éléments de l'index (null = tout) ; appelée DANS le geste.
export function telecharger(ids, bouton) {
  if (!CTX) return false;
  const voulus = ids == null ? null : new Set(ids.map(String));
  const els = CTX.partage.index.elements.filter((el) => !voulus || voulus.has(String(el.n)));
  if (!els.length) return false;
  const b = bouton || document.querySelector("button[data-d]") || document.body;
  telecharge({ ...CTX, els, groupe: els.length === 1 ? null : CTX.partage.index.nom || "Partage", b });
  return true;
}

// Appelé par charge.telecharge pour plusieurs fichiers : vrai si le moteur s'en charge.
export function lance(o) {
  if (o.groupe === null || o.partie || o.els.length < 2) return false;
  CTX = CTX || { partage: o.partage, url: o.url, frappe: o.frappe, refus: o.refus, max: o.max };
  const sw = W.flux() && navigator.serviceWorker && navigator.serviceWorker.controller;
  if (telephone() && sw) return unParUn(o, sw, null), true;
  if (telephone()) return false;           // sans service worker : la voie mémoire, bornée (voie.js)
  return parParties(o);
}

// ORDINATEUR : parties d'environ 200 Mo, l'une après l'autre ; une partie finie reste.
export function decoupe(els) {
  const parts = [];
  for (const el of els) {
    const p = parts[parts.length - 1];
    if (p && p.t + el.t <= PARTIE) { p.els.push(el); p.t += el.t; } else parts.push({ els: [el], t: el.t });
  }
  return parts.map((p) => p.els);
}
function parParties(o) {
  const parts = decoupe(o.els), K = parts.length;
  if (K < 2) return false;
  const suite = (k) => telecharge({ ...o, els: parts[k], groupe: `${o.groupe} (${k + 1} sur ${K})`, partie: true,
    apres: (ok) => { if (ok && k + 1 < K) suite(k + 1); else if (ok) fin(o, K, K, [], false, "parties"); } });
  suite(0);
  return true;
}

// TÉLÉPHONE : un par un. `deja` : numéros des fichiers déjà enregistrés (reprise).
function unParUn(o, sw, deja) {
  const cle = "fichiers|" + cleDe(o, o.groupe + ".zip"), M = o.els.length;
  const fiche = REG.get(cle);
  if (!deja && fiche && fiche.livres.length && fiche.livres.length < M) return propose(o, fiche);
  const faits = new Set(deja || []);
  const file = o.els.filter((el) => !faits.has(el.f)), total = o.els.reduce((a, el) => a + el.t, 0);
  const encours = new Map(), rates = [];
  let octets = o.els.filter((el) => faits.has(el.f)).reduce((a, el) => a + el.t, 0), jeton = null, arrete = false;
  let unRecu = false;
  const P = dosPanneau(o.groupe, false);
  const maj = () => P.maj(octets + [...encours.values()].reduce((a, x) => a + x.o, 0), total,
    Math.min(M, faits.size + 1), M);
  const gestes = () => P.gestes([["Arrêter le téléchargement", demande, "lien"]]);
  P.note("Si le navigateur demande d'autoriser plusieurs téléchargements, acceptez : chaque fichier arrive à part, dans la galerie.");
  const demande = () => {
    const j = jeton = ident(), n = faits.size;
    P.confirme(`${s(n, "fichier")} déjà ${n > 1 ? "enregistrés restent" : "enregistré reste"} sur votre téléphone. ` +
      `Arrêter ${M - n > 1 ? "les " + (M - n) + " autres" : "le dernier"} ?`, () => { jeton = null; gestes(); }, () => arreter(j));
  };
  const arreter = (j) => {                                          // VERROU : jeton de la confirmation
    if (!j || j !== jeton) return void console.warn("[garde n°21] arrêt refusé sans confirmation");
    arrete = true;
    for (const id of encours.keys()) confirme(sw, id);
    encours.clear();
    termine();
  };
  // n°660 : le reste du lot part par la mémoire (le service worker ne reçoit pas ses liens), une fois.
  const repli = (pourquoi) => {
    if (arrete) return;
    arrete = true;
    for (const id of encours.keys()) confirme(sw, id);
    encours.clear();
    if (VIF && VIF.cle === cle) VIF = null;
    P.ferme();
    W.retient(pourquoi);
    telecharge({ ...o, els: o.els.filter((el) => !faits.has(el.f)) });
  };
  const termine = () => {
    if (!arrete && rates.length && !unRecu && !faits.size) {                 // GARDE-FOU n°660
      console.warn("[garde n°660] lot du téléphone fini sans aucun lien reçu : repris par la mémoire");
      rates.length = 0;
      return repli("aucun lien reçu");
    }
    if (VIF && VIF.cle === cle) VIF = null;
    P.ferme();
    if (!arrete && !rates.length) livresFin(cle);
    fin(o, faits.size, M, rates, arrete, "telephone", [...faits]);
  };
  const pompe = () => {
    while (!arrete && encours.size < A_LA_FOIS && file.length) part(file.shift());
    if (!arrete && !encours.size && !file.length) termine();
    else maj();
  };
  const part = (el) => {
    const id = ident(), x = { el, o: 0, recu: false };
    encours.set(id, x);
    const clore = (ok) => {
      clearTimeout(t);
      navigator.serviceWorker.removeEventListener("message", ecoute);
      if (!encours.delete(id)) return;                           // arrêté entre-temps
      setTimeout(() => cadre.remove(), 2000);
      if (ok) { faits.add(el.f); octets += el.t; livresLivre(cle, el.f); } else rates.push(el);
      pompe();
    };
    const t = setTimeout(() => { if (!x.recu) repli("lien jamais reçu"); }, GARDE_MS);   // VERROU n°660
    const ecoute = (e) => {
      const m = e.data;
      if (!m || m.id !== id) return;
      if (m.type === "recu") x.recu = unRecu = true;
      if (m.type === "avance") { x.recu = unRecu = true; x.o = m.octets || 0; maj(); }
      if (m.type === "fini") clore(true);
      if (m.type === "erreur" || m.type === "coupe") clore(false);
    };
    navigator.serviceWorker.addEventListener("message", ecoute);
    // Un CADRE par fichier : deux navigations de la page dans la même tâche s'annulent (mesuré :
    // la première est coupée) ; deux cadres partent ensemble. Les deux premiers : DANS le geste.
    const cadre = Object.assign(document.createElement("iframe"), { hidden: true, src: "dl/" + id });
    cadre.setAttribute("aria-hidden", "true");
    document.body.appendChild(cadre);
    setTimeout(() => cadre.remove(), 600000);
    const dossier = el.p.includes("/") ? el.p.slice(0, el.p.lastIndexOf("/") + 1) : "";
    prepare(o.partage, o.url, [el], dossier).then((elements) => {
      if (!encours.has(id)) return;
      sw.postMessage({ type: "prepare", id, zip: false, elements, nom: elements[0].nom, cle: null });
    }, () => clore(false));
  };
  livresDebut(cle, o.groupe + ".zip", o.els.map((el) => el.f), "moteur");
  VIF = { cle, maj };
  gestes();
  pompe();
}

// Le MESSAGE DE FIN (n°23 A) : il RESTE jusqu'à « OK » ; dit la vérité de la voie.
function fin(o, n, M, rates, arrete, voie, faits = []) {
  const ok = () => { dosFerme(); if (typeof window.dosQuitteSelection === "function") window.dosQuitteSelection(); };
  const reste = M - n;
  const reprendre = () => { dosFerme(); unParUn(o, navigator.serviceWorker.controller, faits); };
  const ici = voie === "parties" ? "dans vos Téléchargements" : "dans votre téléphone (Téléchargements, visibles dans la galerie)";
  const quoi = voie === "parties" ? s(M, "partie") + " .zip enregistrée" + (M > 1 ? "s" : "") : s(n, "fichier") + " enregistré" + (n > 1 ? "s" : "");
  if (!reste) return void dosFeuille("ok", "C'est arrivé", `${quoi} ${ici}.`, [["OK", ok, 1]], 1);
  const titre = arrete ? "Téléchargement arrêté" : `${n} sur ${M}, ${reste} à reprendre`;
  dosFeuille(arrete ? "pause" : "err", titre, `${s(n, "fichier")} ${ici}.`,
    [["OK", ok], [`Reprendre (${s(reste, "fichier")} restant${reste > 1 ? "s" : ""})`, reprendre, 1]], 1);
}

// Un lot interrompu (page rechargée, onglet tué) : la suite ne relit que le reste.
function propose(o, fiche) {
  const reste = o.els.filter((el) => !fiche.livres.includes(el.f)).length, n = fiche.livres.length;
  dosFeuille("pause", "Téléchargement interrompu", `${s(n, "fichier")} déjà enregistré${n > 1 ? "s" : ""}.`,
    [["Fermer", dosFerme], ["Tout retélécharger", () => { dosFerme(); unParUn(o, navigator.serviceWorker.controller, []); }],
      [`Reprendre (${s(reste, "fichier")} restant${reste > 1 ? "s" : ""})`, () => {
        dosFerme(); unParUn(o, navigator.serviceWorker.controller, fiche.livres);
      }, 1]], 1);
  DOSF.f.dataset.reprise = String(reste);
}

// GARDE-FOU : au retour, le lot vivant se réaffiche ; un lot mort se propose.
function controle() {
  if (VIF) return VIF.maj();
  if (!CTX) return;
  for (const [cle, f] of REG) {
    if (!cle.startsWith("fichiers|") || !f.livres.length || f.livres.length >= f.fs.length) continue;
    const els = CTX.partage.index.elements.filter((el) => f.fs.includes(el.f));
    if (els.length < 2 || (window.DOSF && DOSF.f && DOSF.f.isConnected)) continue;
    console.warn("[garde n°21] téléchargement interrompu trouvé : reprise proposée");
    return propose({ ...CTX, els, groupe: CTX.partage.index.nom || "Partage" }, f);
  }
}
if (globalThis.indexedDB) {
  relit();
  addEventListener("pageshow", () => relit().then(controle));
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") relit().then(controle); });
}
