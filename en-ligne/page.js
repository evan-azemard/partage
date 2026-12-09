// LA PAGE EN LIGNE, SON DÉROULÉ : lire le lien, demander le code s'il y en a
// un, ouvrir l'index, montrer la liste (dossiers compris), télécharger.
// POURQUOI : le partage « En ligne » marche PC éteint ; la page publique fait
// tout dans le navigateur du receveur, sans compte et sans nom de service.
// Échéance refusée ici même avant la purge ; visites frappées sur la boîte, lues par le PC.
// n°535 : un lien basculé suit son aiguillage (aiguille.js) : renvoi vers le PC,
// ou lien du PC lu dans la boîte durable du poste (`#b.<jeton>.<clé>`).
// n°548 : le code ne passe QUE par `garde.js` (verrou + garde-fou, voir son
// en-tête) ; miniatures (minis.js), visionneuse (voir.js), téléchargement d'un
// geste avec sa progression (charge.js).
// n°575 : le genre d'aperçu vient de l'extension (genres.js, VERROU : un ancien
// partage se regarde, un genre forgé ne compte pas) ; une ligne regardable sans
// miniature reçoit celle faite par le navigateur (minis_ici.js, GARDE-FOU).
// CONSOMME : noyau.js, vue.js, garde.js, minis.js, minis_ici.js, genres.js, voir.js, charge.js,
// aiguille.js, sw.js (service worker), le JSON `#reglages` (adresse de
// l'espace, clé de page, boîte) et les fonctions classiques `son`, `dosOk`,
// `armePave(rendu)`, `dosFeuille`, `dosRideau`, `dosLeve` (anime.js, tirées de la page servie).
// MAQUETTE 3 / n°662 : le rideau « Code validé » entre dans la MÊME tâche que
// l'acceptation du code (`rendu`) ; VERROU au seul point où la liste devient visible
// (`montre`) : un code tout juste accepté sans rideau en reçoit un AVANT la liste ;
// `pose` le libère une fois la page posée dessous. États propres (supprimé, expiré,
// bloqué, ordinateur muet) en feuille, « Reconnexion… » qui réessaie seule (aiguille.js).

import * as W from "./voie.js";
import * as N from "./noyau.js";
import * as V from "./vue.js";
import * as G from "./garde.js";
import * as M from "./minis.js";
import { voir, sortVoir } from "./voir.js";
import { telecharge } from "./charge.js";
import * as A from "./aiguille.js";
import { normalise } from "./genres.js";
import { complete } from "./minis_ici.js"; import { erreur as signale } from "./signale.js";   // n°662 livrable 8

const R = JSON.parse(document.getElementById("reglages").textContent);
const main = document.querySelector("main");
const corps = main.querySelector(".corps");
let partage = null;                 // {k, index, l} : montré seulement avec sa preuve (garde.js)
let dossier = "", idx = "";          // idx : l'index du lien lu (signalements, n°662)
let minis = new Map();
let paquetLu = false;               // le paquet du dépôt connu : le navigateur fait le reste
const ATTENTE_MINIS = 4000;

const url = (id) => `${R.api}/drive/v3/files/${encodeURIComponent(id)}?alt=media&key=${R.cle}`;

function pose(html, classe) {
  sortVoir();
  main.className = classe || "t-page";
  corps.innerHTML = html;
  dosLeve();                                   // n°662 : la page est dessous, le rideau peut partir
  corps.querySelectorAll(".reessayer").forEach((b) => b.addEventListener("click", () => {
    son("frappe");
    A.oublieJournal();
    G.aNeuf(b);   // n°660 : tout remis à neuf, puis le lien relu
  }));
}

// Un état en feuille, avec le journal de la visite sous « Détails » quand il sert.
const etat = (cle, avecJournal) => { arret(); signale(cle, frappe, idx); pose(V.etat(cle, avecJournal ? A.journal() : [])); };
const ATTENTE = (n) => pose(V.etat("attente", [], "", ` Essai ${n}.`));

async function frappe(quoi) {
  try {
    const h = new Uint8Array(await crypto.subtle.digest("SHA-256",
      new TextEncoder().encode("songe-nuage:" + (partage ? partage.l.index : idx))));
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

let arret = () => {}, valide = false;
const versRelais = (l) => location.replace(R.relais + "#" + l);

// Ordinateur éteint ou tunnel fermé : « Reconnexion… » qui relit la boîte toutes les 4 s,
// puis repasse par la page relais (3 fois au plus par visite), puis abandon propre.
async function parBoite(m) {
  pose(`<div class="charge" role="status">Ouverture du partage…</div>`);
  const lit = (id) => fetch(url(id), { credentials: "omit", cache: "no-store" });
  arret = A.reconnecte({ max: 5, montre: ATTENTE, async essai(n) {
    const r = await A.parBoite(m[1], m[2], R.relais, lit);
    if (r && r.f) { A.note("aiguillage trouvé"); location.replace("#" + r.f); return true; }
    A.note(r && r.pc ? `le partage vit sur l'ordinateur, il ne répond pas (essai ${n})`
      : `aucune inscription lisible (essai ${n})`);
    return false;
  }, abandon() {
    if (A.passages() >= 3) { A.note("abandon après 3 passages par la page relais"); return etat("eteint", true); }
    A.passages(1);
    A.note("nouvel essai par la page relais");
    versRelais(m[1] + "." + m[2]);
  } });
}

async function debut() {
  arret();
  partage = null;
  G.purge();
  const b = /^#b\.([A-Za-z0-9_-]{20,64})\.([A-Za-z0-9_-]{43})$/.exec(location.hash);
  if (b) return parBoite(b);
  const l = N.lien(location.hash); idx = l ? l.index : "";
  if (!l) return etat("lien");
  pose(`<div class="charge" role="status">Ouverture du partage…</div>`);
  let octets;
  try { octets = await litIndex(l.index); } catch (r) {
    A.note("index du partage : " + r);
    if (r !== "reseau") return etat(r === "introuvable" ? "supprime" : r, r === "bloque");
    // Réseau coupé : « Reconnexion… », puis abandon propre avec le journal.
    arret = A.reconnecte({ montre: ATTENTE, abandon: () => etat("reseau", true),
      essai: async () => { await litIndex(l.index); debut(); return true; } });
    return;
  }
  A.oublieJournal();
  if (A.estRenvoi(octets)) {
    try { return versRelais(await A.ouvreRenvoi(l.racine, octets)); }
    catch { return etat("lien"); }
  }
  if (!l.chiffres) {
    try { return ouvre(l, await G.ouvreSansCode(l, octets)); }
    catch { return etat("lien"); }
  }
  try { sessionStorage.removeItem("dos-non"); } catch { /* ancien refus par rechargement */ }
  demandeCode(l, octets, false);
}

function demandeCode(l, octets, refuse) {
  const h = V.pave(l.chiffres, refuse);
  if (!h) return etat("lien");
  pose(h, "t-page pavepage");
  window.dosRepave = () => { G.purge("refus après ouverture"); partage = null; demandeCode(l, octets, true); };
  // n°662 l.12 : le pavé RESTE (comète) pendant la vérification ; faux = `non()` sur place.
  armePave(async (chiffres, non) => {
    let ouvert;
    try { ouvert = await G.ouvreAvecCode(l, chiffres, octets); }
    catch { G.purge("code refusé"); return non(); }
    ouvreValide(l, ouvert);
  });
}

// VERROU n°662 l.12 : SEUL passage du pavé à la page ouverte, avec l'index déchiffré par ce code.
function ouvreValide(l, ouvert) {
  if (!G.prouve({ l, ...ouvert }) || !document.querySelector("form[data-pave]")) return console.warn("[garde n°662] ouverture sans code confirmé : refusée");
  try { sessionStorage.setItem("dos-code", "1"); } catch { /* sans stockage */ }
  valide = true;
  dosRideau("dos-valide", V.G.rideau);         // n°662 : même tâche que l'acceptation
  ouvre(l, ouvert);
}

async function ouvre(l, { k, index }) {
  if (index.expire && index.expire <= Date.now() / 1000) return etat("expire");
  // Un dossier partagé s'ouvre DEDANS, comme sur la page servie par le PC.
  const pre = index.nom + "/";
  if (index.elements.length && index.elements.every((el) => el.p.startsWith(pre)))
    index.elements.forEach((el) => { el.p = el.p.slice(pre.length); });
  normalise(index.elements);                                              // VERROU n°575
  partage = { l, k, index };
  frappe("v");
  dossier = "";
  // Les miniatures avant la liste (rien ne saute) ; trop lentes : elles suivent.
  paquetLu = false;
  const attendues = M.charge(partage, url).then((m) => { paquetLu = true; return m; });
  minis = await Promise.race([attendues, new Promise((ok) => setTimeout(() => ok(null), ATTENTE_MINIS))])
    || new Map();
  if (!valide && dosPremiere()) dosRideau("dos-intro", V.G.rideau);   // même tâche que la liste
  montre();
  if (!paquetLu) attendues.then((m) => {
    if (!G.prouve(partage)) return;
    m.forEach((src, n) => minis.set(n, src));
    M.pose(corps, m, partage.index.elements);
    ici();
  });
}

// GARDE-FOU n°575 : ce que le paquet n'a pas apporté, le navigateur le fait.
const ici = () => { if (paquetLu && G.prouve(partage)) complete(corps, partage, url, minis, G.prouve); };

const contenu = (chemin) => N.contenu(partage.index.elements, chemin);
const sous = (chemin) => N.sous(partage.index.elements, chemin);

function montre() {
  if (!G.prouve(partage)) return G.purge("liste demandée sans preuve");   // VERROU n°548
  if (valide && !document.documentElement.classList.contains("dos-valide")) {      // VERROU n°662
    console.warn("[garde n°662] code accepté sans rideau : posé avant la liste");
    dosRideau("dos-valide", V.G.rideau);
  }
  valide = false;
  const { index } = partage, tous = index.elements;
  if (tous.length === 1 && !tous[0].p.includes("/")) {
    pose(V.accueil(tous[0], index.expire, minis.get(tous[0].n)));
  } else {
    const ici = contenu(dossier), octets = (dossier ? sous(dossier) : tous).reduce((s, el) => s + el.t, 0);
    pose(V.liste(index, dossier, ici.map((el) => V.ligne(el, minis.get(el.n))), octets), "t-page liste");
  }
  corps.querySelectorAll("a[data-d]").forEach((a) => a.addEventListener("click", (e) => {
    e.preventDefault();
    dossier = a.dataset.d;
    montre();
  }));
  corps.querySelectorAll("a[data-v]").forEach((a) => a.addEventListener("click", (e) => {
    e.preventDefault();
    const el = partage.index.elements.find((x) => String(x.n) === a.dataset.v);
    if (el) voir(ctx(), el);
  }));
  ici();
  corps.querySelectorAll("button[data-n], button[data-d]").forEach((b) => b.addEventListener("click", () => {
    const els = b.dataset.n !== undefined ? partage.index.elements.filter((el) => String(el.n) === b.dataset.n)
      : sous(b.dataset.d);
    lance(els, b.dataset.n !== undefined ? null : (b.dataset.d.split("/").pop() || partage.index.nom), b);
  }));
}

function lance(els, groupe, b) {
  if (!G.prouve(partage)) return G.purge("téléchargement demandé sans preuve");
  telecharge({ partage, url, els, groupe, b, frappe, refus: ditRefus, max: W.max() });
}

// Ce que la visionneuse reçoit : la page, ses miniatures, les voisins qui se regardent.
const ctx = () => ({ partage, url, main, corps, minis, frappe, refus: ditRefus, index: idx,
  voisins: (el) => contenu(el.p.includes("/") ? el.p.slice(0, el.p.lastIndexOf("/")) : "")
    .filter((x) => !x.dossier && Array.isArray(x.a)),
  retour: () => (G.prouve(partage) ? montre() : debut()),
  telecharge: (els, b) => lance(els, null, b) });

// Un téléchargement refusé : la feuille dit pourquoi, « Réessayer » le relance, « Détails ».
function ditRefus(b, raison) {
  if (raison === "introuvable") raison = partage && partage.index.total ? "total" : "fini";   // jamais « Lien inconnu »
  const [titre, texte] = V.G.textes[raison] || V.G.textes.reseau;
  A.note("téléchargement : " + raison); signale(raison === "corrompu" ? raison : "telechargement", frappe, idx);
  DOSJ.splice(0, DOSJ.length, ...A.journal());
  dosFeuille(raison === "bloque" ? "pause" : "err", titre, texte,
    [["Fermer", dosFerme], ["Réessayer", () => { dosFerme(); b.click(); }, 1]], 1);
}

window.addEventListener("hashchange", debut);
// GARDE-FOU n°548 : un contenu visible sans preuve ramène au pavé, purgé.
// La charpente d'origine de la carte : le garde-fou la remet si une injection l'a remplacée.
const charpente = [...main.children];
G.surveille(main, () => partage, () => { partage = null; main.replaceChildren(...charpente); debut(); });
// GARDE-FOU n°575 bis : quitter la page OUBLIE le partage ouvert (preuve, liste) ; une page
// rendue par le cache avant-arrière du navigateur (« Précédent ») revient donc au pavé.
window.addEventListener("pagehide", () => { G.oublie(); partage = null; main.replaceChildren(...charpente); });
window.addEventListener("pageshow", (e) => { if (e.persisted) debut(); });
if (navigator.serviceWorker) navigator.serviceWorker.register("sw.js").catch(() => {});
debut();
