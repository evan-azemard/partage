// LES MINIATURES DE LA PAGE EN LIGNE (n°548, 07/12/2026, Evan : « les miniatures
// ne s'affichent pas dans la liste du lien »).
// POURQUOI : chaque fichier montre son image dans la liste, comme sur la page
// servie par le PC. Le dépôt (`songenuage/minis.py`) a scellé toutes les
// miniatures en UN paquet sous `HKDF(K, "songe-nuage/minis")` ; son identifiant
// vit dans l'index (`mp`) : rien ne se lit sans le bon code.
// Un partage déposé avant n°548 n'a pas de paquet : le navigateur fait les
// miniatures des images et des textes (minis_ici.js, n°575).
// OFFRE : charge(partage, url) -> Map(n -> adresse data:), pose(racine, images).
// CONSOMME : ouvreJson (noyau.js), image (vue.js).

import * as N from "./noyau.js";
import { image } from "./vue.js";

// Un JPEG en base64 commence par « /9j/ » ; rien d'autre n'entre dans un `src`.
const JPEG = /^\/9j\/[A-Za-z0-9+/]+={0,2}$/;

export async function charge(partage, url) {
  const images = new Map();
  const id = partage.index.mp;
  if (!id) return images;
  try {
    const r = await fetch(url(id), { credentials: "omit", cache: "no-store" });
    if (!r.ok) return images;
    const paquet = await N.ouvreJson(partage.k, "minis", new Uint8Array(await r.arrayBuffer()));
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
