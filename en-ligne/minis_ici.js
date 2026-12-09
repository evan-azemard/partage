// LES MINIATURES FAITES PAR LE NAVIGATEUR DU RECEVEUR (n°575, 07/12/2026, Evan :
// « on n'a pas les miniatures des images non plus, ni des documents »).
// POURQUOI : les miniatures viennent du paquet scellé au dépôt (minis.js). Un
// partage déposé avant n°548 n'en a pas, et un partage déjà donné ne se refait
// pas (son code n'est connu que de la personne qui le reçoit).
// GARDE-FOU : la liste montrée, toute ligne regardable encore sans miniature
// (image jusqu'à `IMAGE_MAX`, texte) reçoit la sienne, faite ICI : déchiffrée
// en mémoire avec la clé de l'élément (jamais sans la preuve du code), réduite
// sur un canevas, posée à la place de sa tuile au même côté (rien ne bouge).
// Une à la fois, au plus `MAXI` par page ; le coupable est écrit UNE fois.
// Une miniature impossible n'est jamais une faute : la tuile reste.
// Livrable 18 : depuis, le dépôt met TOUTES les images au paquet (HEIC par sa vue) ;
// ce rattrapage ne sert plus qu'aux partages d'avant, en attendant `songe-nuage
// miniatures <id>` ou la purge qui refait leur paquet.
// OFFRE : complete(racine, partage, url, minis, prouve).
// CONSOMME : prepare, clair (charge.js), image (vue.js).

import { image } from "./vue.js";
import { clair, prepare } from "./charge.js";
import { vueJpeg } from "./voir.js";

const IMAGE_MAX = 12 << 20, TEXTE_LU = 16 << 10, MAXI = 80, COTE = 240, QUALITE = 0.78;
const COTE_IMAGE = 96, QUALITE_IMAGE = 0.7;   // livrable 18 : comme le paquet du dépôt (minis.py)
const encours = new Set();
let dit = false;

export async function complete(racine, partage, url, minis, prouve) {
  const elements = new Map(partage.index.elements.map((el) => [el.n, el]));
  const faire = [...racine.querySelectorAll("span.im[data-t]")]
    .filter((s) => !s.querySelector("img.mini"))
    .map((s) => elements.get(Number(s.dataset.t)))
    .filter((el) => el && Array.isArray(el.a) && !minis.has(el.n) && !encours.has(el.n)
      && ((el.a[1] === "image" && el.t <= IMAGE_MAX) || el.a[1] === "texte"))
    .slice(0, MAXI);
  if (!faire.length) return;
  if (!dit) {
    dit = true;
    console.info(`[garde n°575] ${faire.length} miniature(s) absente(s) du partage (déposé sans ` +
      "paquet de miniatures) : faites par le navigateur");
  }
  faire.forEach((el) => encours.add(el.n));
  for (const el of faire) {
    if (!prouve(partage)) return;
    let src = null;
    try { src = await fabrique(partage, url, el); } catch { src = null; }
    encours.delete(el.n);
    if (!src || !prouve(partage)) continue;
    minis.set(el.n, src);
    document.querySelectorAll(`span.im[data-t="${el.n}"]`).forEach((s) => {
      if (!s.querySelector("img.mini")) s.outerHTML = image(el, src, Number(s.dataset.c) || 40);
    });
  }
}

async function fabrique(partage, url, el) {
  if (el.v) return reduit(await vueJpeg(partage, url, el), el);   // n°662 HEIC : par sa vue
  const [pret] = await prepare(partage, url, [el]);
  const flux = await clair(pret, () => {});
  if (el.a[1] === "image") return reduit(await new Response(flux).blob(), el);
  return feuille(await debut(flux));
}

async function reduit(blob, el) {
  const bmp = await createImageBitmap(new Blob([blob], { type: el.a[0] }));
  const r = Math.min(1, COTE_IMAGE / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * r)), h = Math.max(1, Math.round(bmp.height * r));
  const c = canevas(w, h);
  c.getContext("2d").drawImage(bmp, 0, 0, w, h);
  bmp.close();
  return c.toDataURL("image/jpeg", QUALITE_IMAGE);
}

// Seul le début d'un texte est lu (le reste du flux est abandonné).
async function debut(flux) {
  const lecteur = flux.getReader(), morceaux = [];
  let n = 0;
  while (n < TEXTE_LU) {
    const { done, value } = await lecteur.read();
    if (done) break;
    morceaux.push(value);
    n += value.length;
  }
  lecteur.cancel().catch(() => {});
  const tout = new Uint8Array(Math.min(n, TEXTE_LU));
  let o = 0;
  for (const m of morceaux) { tout.set(m.subarray(0, tout.length - o), o); o += Math.min(m.length, tout.length - o); }
  return new TextDecoder().decode(tout);
}

// Comme `songepartage/miniature_doc.texte` : une feuille carrée claire, les
// premières lignes en grosses lettres (lisibles comme des lignes à 40 px).
function feuille(texte) {
  const lignes = texte.replace(/\t/g, "    ").split(/\r?\n/);
  if (!lignes.some((l) => l.trim())) return null;
  const c = canevas(COTE, COTE), x = c.getContext("2d");
  x.fillStyle = "#fafaf7";
  x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = "#28282e";
  x.font = "20px ui-monospace, monospace";
  x.textBaseline = "top";
  let y = 18;
  for (const l of lignes)
    for (let i = 0; i < Math.max(1, l.length); i += 17) {
      if (y > COTE - 38) return c.toDataURL("image/jpeg", QUALITE);
      x.fillText(l.slice(i, i + 17), 18, y);
      y += 26;
    }
  return c.toDataURL("image/jpeg", QUALITE);
}

function canevas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}
