// LE GENRE D'APERÇU DE CHAQUE FICHIER DE LA PAGE EN LIGNE, DÉCIDÉ ICI (n°575,
// 07/12/2026, Evan : « partagé par Drive, on ne peut pas lire une image, on n'a
// pas la prévisualisation »).
// POURQUOI : n°548 écrivait le genre (image, pdf, audio, video, texte) DANS
// l'index au dépôt et la page le croyait. Un partage déposé avant n°548 n'en a
// pas : rien ne s'ouvrait d'un clic. Et un index ne fait jamais foi : un genre
// « image » forgé sur un HTML le servirait dans l'origine de la page.
// VERROU : le genre vient de l'EXTENSION du nom, par la table FERMÉE tirée à la
// génération de `songenuage.minis.genre` (la même vérité que le dépôt,
// `page_en_ligne_gabarit.genres`), texte borné en poids ; l'`a` de l'index est
// remplacé pour TOUS les éléments à l'ouverture (`normalise`), ancien ou forgé.
// OFFRE : genre(el) -> [type servi, genre] | null, normalise(elements).
// CONSOMME : le JSON `#gabarits` (G.genres, vue.js).

import { G } from "./vue.js";

const ICI = true;                 // contre-essai du banc : false = la page relit l'index
const T = G.genres.table;
const VUES = G.genres.vues || [], ID = /^[A-Za-z0-9_-]{10,200}$/;
const VUE = true;                 // contre-essai du banc (n°662 HEIC) : false = vue ignorée

export function genre(el) {
  if (!ICI) return Array.isArray(el.a) ? el.a : null;
  const nom = String(el.p || "").split("/").pop();
  const point = nom.lastIndexOf(".");
  const ext = point > 0 ? nom.slice(point + 1).toLowerCase() : "";
  // n°662 HEIC : un HEIC, HEIF ou TIFF se regarde par SA vue JPEG (`v`, scellée à
  // part) ; sans vue, jamais annoncé lisible (VERROU, comme `minis.genre`).
  if (VUES.includes(ext)) return VUE && typeof el.v === "string" && ID.test(el.v)
    ? ["image/jpeg", "image"] : null;
  if (!Object.hasOwn(T, ext)) return null;
  const [type, sorte] = T[ext];
  if (sorte === "texte" && !(Number(el.t) <= G.genres.texte_max)) return null;
  return [type, sorte];
}

export function normalise(elements) {
  for (const el of elements) {
    const g = genre(el);
    if (g) el.a = g;
    else delete el.a;
  }
}
