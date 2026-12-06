// LA PAGE EN LIGNE, SON DÉROULÉ : lire le lien, demander le code s'il y en a
// un, ouvrir l'index, montrer la liste (dossiers compris), télécharger.
// POURQUOI : le partage « En ligne » marche PC éteint ; la page publique fait
// tout dans le navigateur du receveur, sans compte et sans nom de service.
// Échéance : refusée ici même si l'espace n'a pas encore été purgé.
// Visites et téléchargements : un coup frappé sur la boîte, lu par le PC.
// n°535 : un lien basculé suit son aiguillage (aiguille.js) : renvoi vers le PC,
// ou lien du PC lu dans la boîte durable du poste (`#b.<jeton>.<clé>`).
// CONSOMME : noyau.js, vue.js, zip.js, aiguille.js, sw.js (service worker), le JSON
// `#reglages` (adresse de l'espace, clé de page, boîte) et les fonctions
// classiques `son`, `dosOk`, `armePave`, `intro` (anime.js, tirées de la page servie).

import * as N from "./noyau.js";
import * as V from "./vue.js";
import { zipPossible } from "./zip.js";
import * as A from "./aiguille.js";

const R = JSON.parse(document.getElementById("reglages").textContent);
const main = document.querySelector("main");
const corps = main.querySelector(".corps");
let partage = null;                 // {k, index, l}
let dossier = "";

const url = (id) => `${R.api}/drive/v3/files/${encodeURIComponent(id)}?alt=media&key=${R.cle}`;

function pose(html, classe) {
  main.className = classe || "carte";
  corps.innerHTML = html;
  corps.querySelectorAll(".reessayer").forEach((b) => b.addEventListener("click", () => {
    son("frappe");
    debut();
  }));
}

async function frappe(quoi) {
  try {
    const h = new Uint8Array(await crypto.subtle.digest("SHA-256",
      new TextEncoder().encode("songe-nuage:" + partage.l.index)));
    const sujet = "dream-" + Array.from(h, (b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
    await fetch(`${R.boite}/${sujet}`, { method: "POST", body: quoi, credentials: "omit" });
  } catch { /* une visite non comptée ne bloque jamais le receveur */ }
}

async function litIndex(id) {
  let r;
  try { r = await fetch(url(id), { credentials: "omit", cache: "no-store" }); }
  catch { throw "reseau"; }
  if (!r.ok) throw N.raison(r.status, await r.text().catch(() => ""));
  return new Uint8Array(await r.arrayBuffer());
}

let attente = 0;
const versRelais = (l) => location.replace(R.relais + "#" + l);

async function parBoite(m) {
  pose(`<div class="charge" role="status">Ouverture du partage…</div>`);
  let r;
  try { r = await A.parBoite(m[1], m[2], R.relais, (id) => fetch(url(id), { credentials: "omit", cache: "no-store" })); }
  catch (e) { return pose(V.message(typeof e === "string" ? e : "reseau")); }
  if (r && r.f) return location.replace("#" + r.f);
  pose(V.message("eteint"));
  clearTimeout(attente);
  attente = setTimeout(() => versRelais(m[1] + "." + m[2]), 20000);
}

async function debut() {
  clearTimeout(attente);
  const b = /^#b\.([A-Za-z0-9_-]{20,64})\.([A-Za-z0-9_-]{43})$/.exec(location.hash);
  if (b) return parBoite(b);
  const l = N.lien(location.hash);
  if (!l) return pose(V.message("lien"));
  pose(`<div class="charge" role="status">Ouverture du partage…</div>`);
  let octets;
  try { octets = await litIndex(l.index); } catch (r) { return pose(V.message(r)); }
  if (A.estRenvoi(octets)) {
    try { return versRelais(await A.ouvreRenvoi(l.racine, octets)); }
    catch { return pose(V.message("lien")); }
  }
  if (!l.chiffres) return ouvre(l, await N.cle(l.racine), octets);
  let non = false;
  try { non = !!sessionStorage.getItem("dos-non"); sessionStorage.removeItem("dos-non"); } catch { /* */ }
  demandeCode(l, octets, non);
}

function demandeCode(l, octets, refuse) {
  pose(V.pave(l.chiffres, refuse), "carte pavepage");
  armePave();
  corps.querySelector("form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const code = corps.querySelector("input[name=code]").value;
    const k = await N.cle(l.racine, code);
    try { await N.ouvreIndex(k, octets); }
    catch {
      // Comme la page servie : la page se recharge et dit « Ce n'est pas le bon code ».
      try { sessionStorage.setItem("dos-non", "1"); } catch { /* */ }
      return setTimeout(() => location.reload(), 300);
    }
    try { sessionStorage.setItem("dos-code", "1"); } catch { /* sans stockage */ }
    ouvre(l, k, octets);
  });
}

async function ouvre(l, k, octets) {
  let index;
  try { index = await N.ouvreIndex(k, octets); } catch { return pose(V.message("lien")); }
  if (index.expire && index.expire <= Date.now() / 1000) return pose(V.message("expire"));
  // Un dossier partagé s'ouvre DEDANS, comme sur la page servie par le PC.
  const pre = index.nom + "/";
  if (index.elements.length && index.elements.every((el) => el.p.startsWith(pre)))
    index.elements.forEach((el) => { el.p = el.p.slice(pre.length); });
  partage = { l, k, index };
  frappe("v");
  dossier = "";
  montre();
  intro();
}

function contenu(chemin) {
  const avant = chemin ? chemin + "/" : "";
  const fichiers = [], dossiers = new Map();
  for (const el of partage.index.elements) {
    if (!el.p.startsWith(avant)) continue;
    const reste = el.p.slice(avant.length);
    if (!reste.includes("/")) { fichiers.push(el); continue; }
    const nom = reste.split("/")[0];
    const d = dossiers.get(nom) || { dossier: true, nom, chemin: avant + nom, n: 0, octets: 0 };
    d.n++; d.octets += el.t;
    dossiers.set(nom, d);
  }
  const ordre = (a, b) => a.localeCompare(b, "fr", { numeric: true, sensitivity: "base" });
  return [...[...dossiers.values()].sort((a, b) => ordre(a.nom, b.nom)),
    ...fichiers.sort((a, b) => ordre(a.p, b.p))];
}

function sous(chemin) {
  const avant = chemin ? chemin + "/" : "";
  return partage.index.elements.filter((el) => el.p.startsWith(avant));
}

function montre() {
  const { index } = partage, tous = index.elements;
  if (tous.length === 1 && !tous[0].p.includes("/")) {
    pose(V.accueil(tous[0], index.expire));
  } else {
    const octets = tous.reduce((s, el) => s + el.t, 0);
    const bouton = dossier ? `<button class="principal" type="button" data-d="${V.esc(dossier)}">Télécharger ce dossier</button>`
      : `<button class="principal" type="button" data-d="">Télécharger tout</button>`;
    pose(V.entete(index.nom, tous.length, octets, index.expire, index.total) +
      `<form autocomplete="off">${V.fil(index.nom, dossier)}${bouton}<ul>${contenu(dossier).map(V.ligne).join("")}</ul></form>`,
    "carte liste");
  }
  corps.querySelectorAll("a[data-d]").forEach((a) => a.addEventListener("click", (e) => {
    e.preventDefault();
    dossier = a.dataset.d;
    montre();
  }));
  corps.querySelectorAll("button[data-n], button[data-d]").forEach((b) => b.addEventListener("click", () => {
    const els = b.dataset.n !== undefined ? partage.index.elements.filter((el) => String(el.n) === b.dataset.n)
      : sous(b.dataset.d);
    telecharge(els, b.dataset.n !== undefined ? null
      : (b.dataset.d.split("/").pop() || partage.index.nom), b);
  }));
}

function ditRefus(b, raison) {
  const vieux = corps.querySelector(".refus");
  if (vieux) vieux.remove();
  b.closest("form").insertAdjacentHTML("beforeend", V.refus(N.PHRASES[raison] || N.PHRASES.reseau));
  corps.querySelector(".refus .reessayer").addEventListener("click", () => {
    corps.querySelector(".refus").remove();
    b.click();
  });
}

const id = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (x) =>
  x.toString(16).padStart(2, "0")).join("");

// `groupe` : null = un fichier ; sinon le nom de l'archive (dossier ou tout).
async function telecharge(els, groupe, b) {
  if (!els.length) return;
  const base = groupe === null ? "" : (b.dataset.d ? b.dataset.d + "/" : "");
  const elements = await Promise.all(els.map(async (el) => ({ url: url(el.f), t: el.t, d: el.d,
    nom: el.p.slice(base.length), cle: await N.cleElement(partage.k, el.n) })));
  frappe("t");
  const sw = navigator.serviceWorker && navigator.serviceWorker.controller;
  if (groupe !== null && !zipPossible(elements.map((e) => ({ nom: e.nom, taille: e.t })))) {
    for (const el of elements) await telecharge([els[elements.indexOf(el)]], null, b);
    return;
  }
  const demande = { type: "prepare", id: id(), zip: groupe !== null, elements,
    nom: groupe === null ? elements[0].nom.split("/").pop() : groupe + ".zip" };
  if (!sw) return enMemoire(demande, b);
  await new Promise((ok) => { const c = new MessageChannel(); c.port1.onmessage = ok; sw.postMessage(demande, [c.port2]); });
  suit(demande.id, b);
  const cadre = document.createElement("iframe");
  cadre.hidden = true;
  cadre.src = "dl/" + demande.id;
  document.body.appendChild(cadre);
  setTimeout(() => cadre.remove(), 600000);
}

function suit(ident, b) {
  const garde = b.innerHTML;
  const ecoute = (e) => {
    const m = e.data;
    if (!m || m.id !== ident) return;
    if (m.type === "avance" && b.classList.contains("principal")) b.textContent = N.lisible(m.octets);
    if (m.type === "fini" || m.type === "erreur") {
      navigator.serviceWorker.removeEventListener("message", ecoute);
      b.innerHTML = garde;
      if (m.type === "fini") dosOk(b); else ditRefus(b, m.raison);
    }
  };
  navigator.serviceWorker.addEventListener("message", ecoute);
}

// Sans service worker (navigation privée de certains navigateurs) : un fichier
// à la fois, déchiffré en mémoire puis offert. Plus lent, jamais faux.
async function enMemoire(demande, b) {
  if (demande.zip) {
    for (const el of demande.elements) await enMemoire(Object.assign({}, demande, { zip: false,
      elements: [el], nom: el.nom.split("/").pop() }), b);
    return;
  }
  const el = demande.elements[0];
  try {
    const r = await fetch(el.url, { credentials: "omit", cache: "no-store" });
    if (!r.ok) throw N.raison(r.status, await r.text().catch(() => ""));
    const blob = await new Response(r.body.pipeThrough(N.dechiffreur(el.cle))).blob();
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: demande.nom });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    dosOk(b);
  } catch (r) {
    ditRefus(b, typeof r === "string" ? r : "reseau");
  }
}

window.addEventListener("hashchange", debut);
if (navigator.serviceWorker) navigator.serviceWorker.register("sw.js").catch(() => {});
debut();
