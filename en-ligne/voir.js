// LA VISIONNEUSE DE LA PAGE EN LIGNE (n°548, 07/12/2026, Evan : « un clic montre
// le fichier : image, PDF, audio, vidéo, texte »).
// POURQUOI : sur la page servie par le PC, un fichier se REGARDE d'un clic
// (`songepartage/page_voir.py`) ; la page en ligne fait de même, avec le même
// dessin (✕ ronde, nom, « type · poids · date », rang, barre « ‹ Précédent »,
// « Télécharger », « Suivant › », ← → Échap) et la même liste fermée de genres
// (écrite dans l'index au dépôt, jamais HTML ni SVG).
// Le fichier vient de `voir/<id>` (service worker, déchiffré en flux, type de la
// liste fermée) ; un texte est posé par `textContent` (rien n'y est interprété).
// Sans service worker : déchiffré en mémoire (borné), adresse `blob:`.
// Pendant le chargement : la phrase de ce qui se charge et sa progression réelle.
// OFFRE : voir(ctx, el), sortVoir(). CONSOMME : ident, prepare, barre, clair (charge.js),
// esc, date (vue.js), lisible (noyau.js), prouve (garde.js).

import { erreur as signale } from "./signale.js";
import * as N from "./noyau.js";
import * as V from "./vue.js";
import { barre, clair, ident, prepare } from "./charge.js";
import { prouve } from "./garde.js";

const MEMOIRE_MAX = 300 << 20;          // sans service worker, au-delà : on télécharge
const CROIX = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>`;
let clavier = null;

function scene(genre, src, nom, mini) {
  const t = V.esc(nom);
  if (genre === "image") return `<img class="vue" src="${src}" alt="${t}">`;
  if (genre === "pdf") return `<iframe src="${src}" title="${t}"></iframe>` +
    `<a class="retour" href="${src}" target="_blank" rel="noopener">Ouvrir dans un onglet</a>`;
  if (genre === "texte") return `<pre class="texte" tabindex="0"></pre>`;
  if (genre === "video") return `<video controls preload="metadata" playsinline src="${src}">` +
    `Ce navigateur ne lit pas cette vidéo.</video>`;
  return (mini ? `<img class="pochette" src="${V.esc(mini)}" alt="">` : "") +
    `<audio controls preload="metadata" src="${src}"></audio>`;
}

function bout(classe, voisin, texte) {
  return voisin ? `<a class="fleche ${classe}" href="" data-v="${voisin.n}">${texte}</a>`
    : `<span class="fleche ${classe}" aria-disabled="true">${texte}</span>`;
}

// ctx : {partage, url, main, corps, minis, voisins(el), retour(), telecharge(els, b), frappe, refus, index}
export function voir(ctx, el) {
  if (!prouve(ctx.partage)) return ctx.retour();
  const genre = el.a[1], nom = el.p.split("/").pop();
  const liste = ctx.voisins(el), rang = liste.indexOf(el);
  const prec = liste[rang - 1], suiv = liste[rang + 1];
  const meta = [el.y, N.lisible(el.t), V.date(el.d)].filter(Boolean).join(" · ");
  const sw = navigator.serviceWorker && navigator.serviceWorker.controller;
  const id = ident(), src = "voir/" + id;
  ctx.main.className = "carte voir";
  document.body.classList.add("voir");
  ctx.corps.innerHTML = `<a class="croix" href="" aria-label="Fermer">${CROIX}</a>` +
    `<div class="voir-haut"><div class="titre"><h1>${V.esc(nom)}</h1><p>${V.esc(meta)}</p></div>` +
    (liste.length > 1 ? `<span class="rang">${rang + 1} / ${liste.length}</span>` : "") + `</div>` +
    `<div class="scene"><div class="ici"></div></div><div class="bas">` +
    (liste.length > 1 ? bout("prec", prec, `‹ <span class="mot">Précédent</span>`) : "") +
    `<form autocomplete="off"><button type="button" data-n="${el.n}">Télécharger</button></form>` +
    (liste.length > 1 ? bout("suiv", suiv, `<span class="mot">Suivant</span> ›`) : "") + `</div>`;
  const ici = ctx.corps.querySelector(".ici");
  const suivi = barre(ici, "Chargement", nom, el.t);
  const ferme = () => { ote(); ctx.retour(); };
  const va = (v) => { ote(); voir(ctx, v); };
  ctx.corps.querySelector("a.croix").addEventListener("click", (e) => { e.preventDefault(); ferme(); });
  ctx.corps.querySelectorAll("a.fleche[data-v]").forEach((a) => a.addEventListener("click", (e) => {
    e.preventDefault();
    va(a.dataset.v === String(prec && prec.n) ? prec : suiv);
  }));
  const dl = ctx.corps.querySelector("button[data-n]");
  dl.addEventListener("click", () => ctx.telecharge([el], dl));
  ote();
  clavier = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "ArrowLeft" && prec) va(prec);
    else if (e.key === "ArrowRight" && suiv) va(suiv);
    else if (e.key === "Escape") ferme();
  };
  document.addEventListener("keydown", clavier);
  charge(ctx, el, { genre, nom, sw, id, src, ici, suivi });
}

function ote() {
  if (clavier) document.removeEventListener("keydown", clavier);
  clavier = null;
}

export function sortVoir() {
  ote();
  document.body.classList.remove("voir");
}

async function charge(ctx, el, o) {
  const mini = ctx.minis.get(el.n);
  let src = o.src;
  try {
    if (el.v) {                   // n°662 HEIC : la vue JPEG, jamais l'original HEIC
      pose(o, URL.createObjectURL(await vueJpeg(ctx.partage, ctx.url, el)), mini);
      o.suivi.fin(true, 0);
      return;
    }
    const [pret] = await prepare(ctx.partage, ctx.url, [el]);
    ctx.frappe("t");
    if (o.sw) {
      const fini = new Promise((ok) => {
        const ecoute = (e) => {
          const m = e.data;
          if (!m || m.id !== o.id) return;
          if (m.type === "avance") o.suivi.dit(m.octets);
          if (m.type === "fini" || m.type === "erreur") {
            navigator.serviceWorker.removeEventListener("message", ecoute);
            ok(m.type === "fini" ? null : m.raison);
          }
        };
        navigator.serviceWorker.addEventListener("message", ecoute);
      });
      await new Promise((ok) => { const c = new MessageChannel(); c.port1.onmessage = ok;
        o.sw.postMessage({ type: "prepare", voir: true, id: o.id, zip: false,
          elements: [pret], nom: o.nom, mime: el.a[0] }, [c.port2]); });
      pose(o, src, mini);
      if (o.genre === "texte") texte(o, await (await fetch(src)).text());
      const raison = await fini;
      if (raison) throw raison;
    } else {
      if (el.t > MEMOIRE_MAX) throw "lourd";
      const blob = await new Response(await clair(pret, (k) => o.suivi.dit(o.n = (o.n || 0) + k))).blob();
      if (o.genre !== "texte") src = URL.createObjectURL(new Blob([blob], { type: el.a[0] }));
      pose(o, src, mini);
      if (o.genre === "texte") texte(o, await blob.text());
    }
    o.suivi.fin(true, 0);
  } catch (r) {
    o.suivi.fin(false);
    if (r !== "lourd") signale(r === "corrompu" ? r : "apercu", ctx.frappe, ctx.index);   // n°662 livrable 8
    const phrase = r === "lourd" ? "Trop lourd pour être regardé ici : téléchargez-le."
      : N.PHRASES[r] || N.PHRASES.reseau;
    o.ici.insertAdjacentHTML("afterend", V.refus(phrase));
    const re = ctx.corps.querySelector(".refus .reessayer");
    if (re) re.addEventListener("click", () => voir(ctx, el));
  }
}

const texte = (o, t) => { o.ici.parentNode.querySelector("pre.texte").textContent = t; };

function pose(o, src, mini) {
  if (o.pose) return;
  o.pose = true;
  o.ici.insertAdjacentHTML("afterend", scene(o.genre, src, o.nom, mini));
}

// n°662 HEIC : la vue JPEG d'un HEIC, HEIF ou TIFF, scellée à part au dépôt sous
// `HKDF(K, "songe-nuage/vue/<n>")` (`songenuage/vues.py`) ; « Télécharger »
// rend toujours l'original. Un contenu qui n'est pas un JPEG est refusé.
export async function vueJpeg(partage, url, el) {
  const r = await fetch(url(el.v), { credentials: "omit", cache: "no-store" });
  if (!r.ok) throw N.raison(r.status, await r.text());
  const o = await N.ouvreJson(partage.k, "vue/" + el.n, new Uint8Array(await r.arrayBuffer()));
  const j = o && typeof o.j === "string" ? o.j : "";
  if (!/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(j)) throw "reseau";
  return new Blob([Uint8Array.from(atob(j), (c) => c.charCodeAt(0))], { type: "image/jpeg" });
}
