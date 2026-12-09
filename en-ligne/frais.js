// LA LISTE DE LA PAGE EN LIGNE RESTE À JOUR (n°662 livrable 26, 09/12/2026, Evan : « Actualiser
// ne montre pas les éléments ajoutés au partage »).
// CAUSE : l'index gardé 6 h sur l'appareil (index_garde.js, l.20) était servi sans jamais
// demander au stockage s'il avait changé : les ajouts restaient cachés jusqu'à 6 h.
// VERROU (`neuf`) : à l'ouverture, au retour (`pageshow`, page visible, via page_frais) si la
// dernière vérification date de plus de 2 min, et sur l'icône ↻ « Actualiser », une lecture LÉGÈRE de la
// version de l'index (métadonnées, jamais l'index entier : pas de « Sorry » rallumé) ; changée,
// l'index est relu (`IG.relit`), ouvert par la clé déjà prouvée (`G.relit`), et la grille posée
// en place (`dosFraisApplique`) : ajoutés en fondu, retirés partis, sélection et
// téléchargement en cours gardés. Hors connexion : icône en teinte douce, message en `title` et `aria-live`, jamais de bulle.
// OFFRE : arme(c), vue(index, dossier, minis). CONSOMME : page_frais (anime.js), index_garde,
// garde, noyau, vue. `c` : {partage(), dossier(), minis(), lit(id), prepare(index), change(), cable(el), apres()}.

import * as N from "./noyau.js";
import * as V from "./vue.js";
import * as G from "./garde.js";
import * as IG from "./index_garde.js";

export const ECART = 120000;
const R = JSON.parse(document.getElementById("reglages").textContent);
const meta = (id) => `${R.api}/drive/v3/files/${encodeURIComponent(id)}?fields=version,modifiedTime&key=${R.cle}`;

// La liste d'un dossier : LA vue de la grille (montre() et la relecture la partagent).
export function vue(index, dossier, minis) {
  const tous = index.elements, ici = N.contenu(tous, dossier);
  const octets = (dossier ? N.sous(tous, dossier) : tous).reduce((s, el) => s + el.t, 0);
  return V.liste(index, dossier, ici.map((el) => V.ligne(el, minis.get(el.n))), octets);
}

// Vrai si l'index a changé depuis la copie gardée. Lève si le réseau manque. Métadonnées
// refusées : seule l'icône ↻ relit (jamais une relecture entière automatique).
async function neuf(id, force) {
  let m;
  try {
    const r = await fetch(meta(id), { credentials: "omit", cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (!r.ok) { dosNote("version de l'index : HTTP " + r.status); return force; }
    m = await r.json();
  } catch (e) { if (e instanceof SyntaxError) return force; throw e; }
  const v = String(m.version || m.modifiedTime || ""), e = await IG.etat(id);
  const change = e.ver ? v !== e.ver : !(Date.parse(m.modifiedTime) < e.lu - 60000);
  await IG.marque(id, change ? e.ver : v);
  dosNote("version de l'index : " + (change ? "changée" : "inchangée"));
  return change ? v || "?" : false;
}

export function arme(c) {
  const relire = async (force) => {
    const p = c.partage();
    if (!p || !G.prouve(p) || !document.querySelector(".liste .grille:not(.decor)")) return "pas-liste";
    const v = await neuf(p.l.index, force);
    if (!v) return "pareil";
    const index = c.prepare(await G.relit(p, await IG.relit(p.l.index, c.lit, v)));
    if (index.expire && index.expire <= Date.now() / 1000) return "pas-liste";
    c.change();
    const t = document.createElement("template");
    t.innerHTML = vue(index, c.dossier(), c.minis());
    const x = dosFraisApplique(t.content.querySelector(".grille"), c.cable);
    c.apres();
    return x && (x.n || x.r) ? x : "pareil";
  };
  IG.etat(c.partage().l.index).then((e) => { dosFraisArme(relire, ECART, Math.max(e.lu, e.verif)); dosFraisRelit(false); });
}
