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
// UN CADRE, PLUSIEURS FICHIERS (n°662 l.19, 09/12/2026, Evan sur son téléphone : visionneuse
// coupée au tiers, « Précédent » bloqué sur une page à moitié chargée) : le cadre est posé une
// fois, sa taille vient de la FENÊTRE (`page_voir.STYLE`, jamais du contenu) ; « Précédent » et
// « Suivant » ne changent que le haut, la barre et le média, dans ce cadre. L'ancien média reste
// jusqu'à ce que le nouveau soit décodé, qui glisse alors en place. La dernière demande gagne
// (`gen`), les précédentes sont annulées (`abandon`). En attendant : la comète, la phrase et la
// progression réelle au centre du cadre ; un échec : la raison et « Réessayer », dans le cadre.
// OFFRE : voir(ctx, el, sens), sortVoir(), vueJpeg(). CONSOMME : ident, prepare, clair
// (charge.js), esc, date, refus (vue.js), lisible, raison, PHRASES (noyau.js), prouve (garde.js).

import { erreur as signale } from "./signale.js";
import * as N from "./noyau.js";
import * as V from "./vue.js";
import { clair, ident, prepare } from "./charge.js";
import { prouve } from "./garde.js";

const MEMOIRE_MAX = 300 << 20;          // sans service worker, au-delà : on télécharge
const CROIX = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>`;
const ATTEND = `<div class="attend" role="status"><i class="comete"></i><span></span><small></small></div>`;
let clavier = null, gen = 0, abandon = null;

// n°662 l.27 (Evan : « retour » depuis une image redemandait le code) : la visionneuse est UNE
// entrée d'historique (`pushState` à l'ouverture, `replaceState` d'une image à l'autre) ; le
// retour du téléphone la FERME (`popstate`) et la liste revient à la même hauteur.
let ferme = null, haut = 0;
function entre(ctx, y) {
  if (!ferme) haut = y;
  try { history[ferme ? "replaceState" : "pushState"]({ dosVoir: 1 }, ""); } catch { /* */ }
  ferme = () => { sortVoir(); ctx.retour(); requestAnimationFrame(() => { if (window.DOSH) window.DOSH.g = 1; scrollTo(0, haut); }); };
}
function sort() {                   // UN chemin : l'entrée s'en va, `popstate` ferme (rien ne s'ouvre entre les deux)
  if (history.state && history.state.dosVoir) history.back();
  else if (ferme) ferme();
}
addEventListener("popstate", () => { if (ferme && !(history.state && history.state.dosVoir)) ferme(); });

function scene(genre, src, nom, mini, n) {
  const t = V.esc(nom), m = mini ? ` data-mini="${V.esc(mini)}"` : "";   // n°662 l.24 : halo, n du geste ↑
  if (genre === "image") return `<img class="vue" src="${src}" alt="${t}" data-n="${n}"${m}>`;
  if (genre === "pdf") return `<iframe src="${src}" title="${t}"></iframe>` +
    `<a class="retour" href="${src}" target="_blank" rel="noopener">Ouvrir dans un onglet</a>`;
  if (genre === "texte") return `<pre class="texte" tabindex="0"></pre>`;
  if (genre === "video") return `<video controls preload="metadata" playsinline src="${src}"${m}>` +
    `Ce navigateur ne lit pas cette vidéo.</video>`;
  return (mini ? `<img class="pochette" src="${V.esc(mini)}" alt="">` : "") +
    `<audio controls preload="metadata" src="${src}"></audio>`;
}

function bout(classe, voisin, texte, mini) {
  const m = voisin && mini ? ` data-mini="${V.esc(mini)}"` : "";   // n°662 l.24 : la carte voisine
  return voisin ? `<a class="fleche ${classe}" href="" data-v="${voisin.n}"${m}>${texte}</a>`
    : `<span class="fleche ${classe}" aria-disabled="true">${texte}</span>`;
}

// Le cadre, posé une seule fois tant que la visionneuse est ouverte ; vrai s'il est neuf.
function cadre(ctx) {
  if (document.body.classList.contains("voir") && ctx.corps.querySelector(":scope > .scene")) return false;
  ctx.main.className = "carte voir";
  document.body.classList.add("voir");
  ctx.corps.innerHTML = `<a class="croix" href="" aria-label="Fermer">${CROIX}</a>` +
    `<div class="voir-haut"><div class="titre"><h1></h1><p></p></div><span class="rang"></span></div>` +
    `<div class="scene">${ATTEND}</div><div class="bas"></div>`;
  ctx.corps.querySelector("a.croix").addEventListener("click", (e) => { e.preventDefault(); sort(); });
  return true;
}

// ctx : {partage, url, main, corps, minis, voisins(el), retour(), telecharge(els, b), frappe, refus, index}
// `sens` : -1 venu de « Précédent », 1 de « Suivant », 0 ouvert depuis la liste.
export function voir(ctx, el, sens = 0) {
  if (!prouve(ctx.partage)) return ctx.retour();
  const g = ++gen;
  if (abandon) abandon.abort();
  abandon = new AbortController();
  const genre = el.a[1], nom = el.p.split("/").pop();
  const liste = ctx.voisins(el), rang = liste.indexOf(el);
  const prec = liste[rang - 1], suiv = liste[rang + 1];
  const meta = [el.y, N.lisible(el.t), V.date(el.d)].filter(Boolean).join(" · ");
  const sw = navigator.serviceWorker && navigator.serviceWorker.controller;
  const id = ident(), src = "voir/" + id;
  const y = scrollY;                 // l.27 : lu AVANT le cadre (la page raccourcie ramène à 0)
  cadre(ctx);
  entre(ctx, y);
  const q = (s) => ctx.corps.querySelector(s);
  q(".voir-haut h1").textContent = nom;
  q(".voir-haut p").textContent = meta;
  q(".rang").textContent = liste.length > 1 ? `${rang + 1} / ${liste.length}` : "";
  const bas = q(".bas");
  bas.innerHTML = (liste.length > 1 ? bout("prec", prec, `‹ <span class="mot">Précédent</span>`, prec && ctx.minis.get(prec.n)) : "") +
    `<form autocomplete="off"><button type="button" data-n="${el.n}">Télécharger</button></form>` +
    (liste.length > 1 ? bout("suiv", suiv, `<span class="mot">Suivant</span> ›`, suiv && ctx.minis.get(suiv.n)) : "");
  const va = (v, d) => voir(ctx, v, d);
  bas.querySelectorAll("a.fleche[data-v]").forEach((a) => a.addEventListener("click", (e) => {
    e.preventDefault();
    if (prec && a.dataset.v === String(prec.n)) va(prec, -1); else va(suiv, 1);
  }));
  const dl = bas.querySelector("button[data-n]");
  dl.addEventListener("click", () => ctx.telecharge([el], dl));
  ote();
  clavier = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "ArrowLeft" && prec) va(prec, -1);
    else if (e.key === "ArrowRight" && suiv) va(suiv, 1);
    else if (e.key === "Escape") sort();
  };
  document.addEventListener("keydown", clavier);
  const sc = q(".scene"), att = sc.querySelector(".attend");
  sc.querySelectorAll(".refus, .vient").forEach((r) => r.remove());   // refus et demandes annulées
  // L'ancien média reste visible pendant qu'arrive le nouveau ; sans lui, la comète.
  att.hidden = !!sc.querySelector("[data-m]:not(.vient)");
  const o = { g, genre, nom, sw, id, src, sc, att, sens, num: el.n, signal: abandon.signal };
  o.suivi = attente(o, el.t);
  charge(ctx, el, o);
}

const vif = (o) => o.g === gen;

// La phrase et la progression réelle sous la comète ; « Toujours en cours… » passé 8 s.
function attente(o, total) {
  const [dit, p] = ["span", "small"].map((s) => o.att.querySelector(s));
  dit.textContent = "Chargement du fichier…";
  p.textContent = "";
  const t = setTimeout(() => { if (vif(o)) { dit.textContent = "Toujours en cours…"; o.att.hidden = false; } }, 8000);
  return { dit(n) { if (vif(o) && total > 0) p.textContent = `${N.lisible(Math.min(n, total))} sur ${N.lisible(total)}`; },
    fin() { clearTimeout(t); } };
}

function ote() {
  if (clavier) document.removeEventListener("keydown", clavier);
  clavier = null;
}

export function sortVoir() {
  ote();
  ferme = null;
  gen++;
  if (abandon) abandon.abort();
  document.body.classList.remove("voir");
}

async function charge(ctx, el, o) {
  const mini = ctx.minis.get(el.n);
  let src = o.src;
  try {
    if (el.v) {                   // n°662 HEIC : la vue JPEG, jamais l'original HEIC
      const b = await vueJpeg(ctx.partage, ctx.url, el, o.signal);
      if (vif(o)) await pose(o, URL.createObjectURL(b), mini);
      return;
    }
    const [pret] = await prepare(ctx.partage, ctx.url, [el]);
    if (!vif(o)) return;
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
      if (!vif(o)) return;
      const posee = pose(o, src, mini);
      if (o.genre === "texte") texte(o, await (await fetch(src)).text());
      const raison = await fini;
      if (raison) throw raison;
      await posee;
    } else {
      if (el.t > MEMOIRE_MAX) throw "lourd";
      const blob = await new Response(await clair(pret, (k) => o.suivi.dit(o.n = (o.n || 0) + k))).blob();
      if (!vif(o)) return;
      if (o.genre !== "texte") src = URL.createObjectURL(new Blob([blob], { type: el.a[0] }));
      const posee = pose(o, src, mini);
      if (o.genre === "texte") texte(o, await blob.text());
      await posee;
    }
  } catch (r) {
    if (!vif(o) || (r && r.name === "AbortError")) return;
    o.suivi.fin();
    if (r !== "lourd") signale(r === "corrompu" ? r : "apercu", ctx.frappe, ctx.index);   // n°662 livrable 8
    const phrase = r === "lourd" ? "Trop lourd pour être regardé ici : téléchargez-le."
      : N.PHRASES[r] || N.PHRASES.reseau;
    o.sc.querySelectorAll("[data-m]").forEach((x) => x.remove());
    o.att.hidden = true;
    o.sc.insertAdjacentHTML("beforeend", V.refus(phrase));
    const re = o.sc.querySelector(".refus .reessayer");
    if (re) re.addEventListener("click", () => voir(ctx, el));
  }
}

const texte = (o, t) => {
  const p = o.sc.querySelector(`pre.texte[data-m="${o.g}"]`);
  if (p) p.textContent = t;
};

// Le nouveau média entre caché par-dessus l'ancien ; une image n'est montrée qu'une fois
// décodée. Alors, dans la même image peinte, l'ancien part et le nouveau glisse en place.
function pose(o, src, mini) {
  if (o.pose) return o.pose;
  const t = document.createElement("template");
  t.innerHTML = scene(o.genre, src, o.nom, mini, o.num);
  const els = [...t.content.children];
  els.forEach((x) => { x.dataset.m = String(o.g); x.classList.add("vient"); });
  o.sc.prepend(...els);
  const img = o.genre === "image" ? els[0] : null;
  o.pose = (img ? img.decode() : Promise.resolve()).then(() => {
    if (!vif(o)) return;
    o.sc.querySelectorAll("[data-m]").forEach((x) => { if (x.dataset.m !== String(o.g)) x.remove(); });
    els.forEach((x) => { x.classList.remove("vient"); if (o.sens) x.classList.add(o.sens < 0 ? "entre-g" : "entre-d"); });
    o.att.hidden = true;
    o.suivi.fin();
  }, () => { throw "reseau"; });
  return o.pose;
}

// n°662 HEIC : la vue JPEG d'un HEIC, HEIF ou TIFF, scellée à part au dépôt sous
// `HKDF(K, "songe-nuage/vue/<n>")` (`songenuage/vues.py`) ; « Télécharger »
// rend toujours l'original. Un contenu qui n'est pas un JPEG est refusé.
export async function vueJpeg(partage, url, el, signal) {
  const r = await fetch(url(el.v), { credentials: "omit", cache: "no-store", signal });
  if (!r.ok) throw N.raison(r.status, await r.text());
  const o = await N.ouvreJson(partage.k, "vue/" + el.n, new Uint8Array(await r.arrayBuffer()));
  const j = o && typeof o.j === "string" ? o.j : "";
  if (!/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(j)) throw "reseau";
  return new Blob([Uint8Array.from(atob(j), (c) => c.charCodeAt(0))], { type: "image/jpeg" });
}
