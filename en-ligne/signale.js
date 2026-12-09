// LE SIGNALEMENT D'UNE ERREUR VUE PAR LE VISITEUR (n°662 livrable 8, 09/12/2026,
// Evan : « Oui, remonte-les ») : quand la page montre une erreur, UN coup part sur la
// boîte du partage (le même canal que les visites, `frappe`) : « e:<type>:<appareil> ».
// Le PC le lit (songenuage/visites.py), le note et prévient une fois (songe-partage
// erreur-en-ligne).
// VERROU : le type vient de la liste FERMÉE tirée à la génération de
// `songepartage.erreurs_visiteurs.TYPES` (`G.erreurs`) ; l'appareil est une classe
// (telephone, tablette, ordinateur) ; jamais le lien, le code, un nom ni un texte.
// BORNE : au plus un par type, par partage et par visiteur toutes les 10 min (stockage
// local) ; un robot ne signale rien.
// n°15 : `detail` : un raté d'archive, « d:<élément>:<HTTP>:<raison> » (numéro de rang, code,
// raison de la liste fermée `RAISONS`) ; jamais un nom de fichier ; même borne de 10 min.
// OFFRE : erreur(cle, frappe, index), detail(frappe, index, rate), appareil(agent). CONSOMME : G (vue.js).

import { G } from "./vue.js";

const DE = { reseau: "reseau", eteint: "eteint", supprime: "introuvable", corrompu: "dechiffrement",
  telechargement: "telechargement", apercu: "apercu", navigateur: "navigateur" };
const FENETRE = 600000;

// Les motifs viennent de `songepartage.visites` (G.appareil) : la même règle que le PC.
const motif = (k) => new RegExp((G.appareil || {})[k] || "$^", "i");

export function appareil(agent = navigator.userAgent) {
  const a = String(agent || "").slice(0, 300);
  if (!a.trim() || !G.appareil || motif("robot").test(a)) return "";
  if (motif("tablette").test(a)) return "tablette";
  return motif("telephone").test(a) ? "telephone" : "ordinateur";
}

export function erreur(cle, frappe, index) {
  const t = DE[cle];
  const a = appareil();
  if (!t || !a || !index || !(G.erreurs || []).includes(t)) return false;
  try {
    const k = `dos-e:${index}:${t}`, n = Date.now();
    if (n - Number(localStorage.getItem(k) || 0) < FENETRE) return false;
    localStorage.setItem(k, String(n));
  } catch { /* sans stockage : le PC dédoublonne de toute façon */ }
  frappe(`e:${t}:${a}`);
  return true;
}

const RAISONS = new Set(["reseau", "bloque", "bloque_google", "introuvable", "corrompu"]);

export function detail(frappe, index, { i, statut, raison } = {}) {
  if (!Number.isInteger(i) || i < 1 || i > 99999 || !RAISONS.has(raison) || !index || !appareil()) return false;
  const s = Number.isInteger(statut) && statut >= 100 && statut < 600 ? statut : 0;
  try {
    const k = `dos-d:${index}:${i}`, n = Date.now();
    if (n - Number(localStorage.getItem(k) || 0) < FENETRE) return false;
    localStorage.setItem(k, String(n));
  } catch { /* sans stockage */ }
  frappe(`d:${i}:${s}:${raison}`);
  return true;
}
