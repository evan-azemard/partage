// LES MINIATURES DE LA PAGE EN LIGNE (n°548, 07/12/2026, Evan : « les miniatures
// ne s'affichent pas dans la liste du lien »).
// POURQUOI : chaque fichier montre son image dans la liste, comme sur la page
// servie par le PC. Le dépôt (`songenuage/minis.py`) a scellé toutes les
// miniatures en UN paquet sous `HKDF(K, "songe-nuage/minis")` ; son identifiant
// vit dans l'index (`mp`) : rien ne se lit sans le bon code.
// Un partage déposé avant n°548 n'a pas de paquet : le navigateur fait les
// miniatures des images et des textes (minis_ici.js, n°575).
// OFFRE : charge(partage, url) -> Map(n -> adresse data:), pose(racine, images).
// n°17 : un paquet REFUSÉ (réseau, accès limité par le stockage en ligne) n'est plus une
// Map vide muette : il se redemande au rythme de la reconnexion (4, 8, 16… s) tant que le
// partage est ouvert ; page.js pose les miniatures en place dès qu'elles arrivent.
// CONSOMME : ouvreJson, lit (noyau.js), image (vue.js), note, reessayable, attente
// (aiguille.js), prouve (garde.js).

import * as N from "./noyau.js";
import { image } from "./vue.js";
import { attente, note, reessayable } from "./aiguille.js";
import { prouve } from "./garde.js";

const dort = (ms) => new Promise((ok) => setTimeout(ok, ms));

// Un JPEG en base64 commence par « /9j/ » ; rien d'autre n'entre dans un `src`.
const JPEG = /^\/9j\/[A-Za-z0-9+/]+={0,2}$/;

export async function charge(partage, url, essais = 8) {
  const images = new Map();
  const ids = (Array.isArray(partage.index.mps) && partage.index.mps.length ? partage.index.mps
    : [partage.index.mp]).filter((id) => typeof id === "string" && id);
  await Promise.all(ids.map((id) => unPaquet(partage, url, essais, images, id)));
  return images;
}

async function unPaquet(partage, url, essais, images, id) {
  let octets = null;
  for (let n = 1; !octets; n++) {
    try { octets = await N.lit(url(id), (f) => note("miniatures : " + f)); }
    catch (r) {
      if (!reessayable(r) || n >= essais || !prouve(partage)) return images;
      note(`miniatures : nouvel essai dans ${attente(n) / 1000} s`);
      await dort(attente(n));
      if (!prouve(partage)) return images;
    }
  }
  try {
    const paquet = await N.ouvreJson(partage.k, "minis", octets);
    for (const [n, b64] of Object.entries((paquet && paquet.images) || {}))
      if (/^\d+$/.test(n) && typeof b64 === "string" && JPEG.test(b64))
        images.set(Number(n), "data:image/jpeg;base64," + b64);
  } catch { /* une miniature manquante n'est jamais une faute : la tuile reste */ }
  return images;
}

// Les miniatures arrivées APRÈS la liste prennent la place de leur tuile, au même
// côté (rien ne bouge autour).
export function pose(racine, images, elements) {
  racine.querySelectorAll("span.im[data-t]").forEach((s) => {
    const n = Number(s.dataset.t), src = images.get(n);
    if (!src || s.querySelector("img.mini")) return;
    const el = elements.find((e) => e.n === n);
    if (el) s.outerHTML = image(el, src, Number(s.dataset.c) || 40);
  });
}
