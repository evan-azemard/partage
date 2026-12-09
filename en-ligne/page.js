// LA PAGE EN LIGNE, SON DÉROULÉ : lien, code, index, liste (dossiers compris), téléchargement, PC
// éteint compris, dans le navigateur du receveur, sans compte. n°535 aiguille.js ; n°548 le code ne
// passe QUE par garde.js ; n°575 genres.js (VERROU), minis_ici.js (GARDE-FOU). n°662 : rideau « Code
// validé » dans la MÊME tâche que le code accepté (VERROU dans `montre`, libéré par `pose`) ; l.14 :
// du code à la liste, la comète et sa phrase (dosAttente, emplacements, fondu), VERROU dans `pose`
// (aucun écran sans carte, feuille ni comète pendant un chargement) ; l.16 : `pose` remonte en haut ;
// l.10 : le pavé de la tête de page repris et armé dès la 1re image (pave_tete.js) ; l.20 : index gardé, PC en secours (index_garde.js).
// CONSOMME : pave_tete, noyau, vue, garde, minis, minis_ici, genres, voir, charge, aiguille, signale, voie, sw.js,
// `#reglages`, et anime.js (son, dosOk, armePave, dosFeuille, dosRideau, dosLeve, dosAttente…, dosHaut).

import * as W from "./voie.js"; import * as N from "./noyau.js";
import * as V from "./vue.js"; import * as G from "./garde.js"; import * as M from "./minis.js";
import { voir, sortVoir } from "./voir.js";
import { telecharge } from "./charge.js"; import { contexte } from "./moteur.js";
import * as A from "./aiguille.js"; import { normalise } from "./genres.js"; import * as F from "./frais.js";   // l.26 : liste relue en place
import { prePave } from "./pave_tete.js"; import * as IG from "./index_garde.js";
import { complete } from "./minis_ici.js"; import { erreur as signale } from "./signale.js";   // n°662 livrable 8

const R = JSON.parse(document.getElementById("reglages").textContent);
const main = document.querySelector("main"), corps = main.querySelector(".corps");
let partage = null;                 // {k, index, l} : montré seulement avec sa preuve (garde.js)
let dossier = "", idx = "";          // idx : l'index du lien lu (signalements, n°662)
let minis = new Map(), paquetLu = false;   // paquetLu : le paquet du dépôt connu : le navigateur fait le reste
const ATTENTE_MINIS = 4000;

const url = (id) => `${R.api}/drive/v3/files/${encodeURIComponent(id)}?alt=media&key=${R.cle}`;

function pose(html, classe) {
  if (dosEnCours() && !/carte-t|feuille|data-pave|comete/.test(html))   // VERROU n°662 l.14
    return console.warn("[verrou n°14] écran sans indicateur refusé pendant le chargement");
  if (/class="feuille|data-pave/.test(html)) dosAttenteFin();
  sortVoir();
  main.className = classe || "t-page"; document.documentElement.classList.remove("dos-reprend");   // l.27 : le voile de tête cède à tout écran posé
  corps.innerHTML = html;
  dosLeve();                                   // n°662 : la page est dessous, le rideau peut partir
  dosHaut();                                   // n°662 l.16 : en haut, garde-fou armé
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

const litIndex = (id) => IG.lit(id, (i) => N.lit(url(i), (f) => A.note("index du partage : " + f)), A.note, Date.now, A.reessayable);   // n°17, l.20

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
  arret(); dosAttenteFin();
  partage = null;
  G.purge();
  const b = /^#b\.([A-Za-z0-9_-]{20,64})\.([A-Za-z0-9_-]{43})$/.exec(location.hash);
  if (b) return parBoite(b);
  const l = N.lien(location.hash); idx = l ? l.index : "";
  if (!l) return etat("lien");
  try { sessionStorage.removeItem("dos-non"); } catch { /* ancien refus par rechargement */ }
  const pre = !!l.chiffres && !G.retenu(l) && prePave(l.chiffres, corps, main, V.pave(l.chiffres, false)), lu = litIndex(l.index);
  if (pre) { dosHaut(); demandeCode(l, lu.catch(() => new Promise(() => {})), false, true); }   // l.10
  else if (!G.retenu(l)) pose(`<div class="charge" role="status">Ouverture du partage…</div>`);   // l.27 : rouvert, le voile de tête reste
  let octets;
  try { octets = await lu; } catch (r) {
    A.note("index du partage : " + r);
    if (!A.reessayable(r)) return etat(r === "introuvable" ? "supprime" : r, r === "bloque");
    if (await IG.versPc(l.racine, location.hash.slice(1).split(".")[1], R.boite, A.note).then((pc) => pc && (A.note("stockage en ligne refusé : bascule vers l'ordinateur qui partage"), pose(`<div class="charge" role="status">Le stockage en ligne refuse l'accès : ouverture par l'ordinateur qui partage…</div>`), versRelais(pc), true))) return;   // l.20
    // Réseau coupé : « Reconnexion… », puis abandon propre avec le journal.
    arret = A.reconnecte({ deja: r, montre: ATTENTE, abandon: () => etat(r, true),
      essai: async () => { await litIndex(l.index); debut(); return true; } });
    return;
  }
  A.oublieJournal();
  if (A.estRenvoi(octets)) { IG.oublie(l.index);
    try { return versRelais(await A.ouvreRenvoi(l.racine, octets)); }
    catch { return etat("lien"); }
  }
  if (!l.chiffres) {
    try { return ouvre(l, await G.ouvreSansCode(l, octets)); }
    catch { return etat("lien"); }
  }
  if (!await G.reprend(l, octets, (o) => ouvre(l, o)) && !pre) demandeCode(l, octets, false);   // l.27
}

function demandeCode(l, octets, refuse, deja) {   // l.10 : octets ou sa promesse ; deja : pavé de tête
  const h = V.pave(l.chiffres, refuse);
  if (!h) return etat("lien");
  if (!deja) pose(h, "t-page pavepage");
  window.dosRepave = () => { G.purge("refus après ouverture"); partage = null; demandeCode(l, octets, true); };
  // n°662 l.12 : le pavé RESTE (comète) pendant la vérification ; faux = `non()` sur place.
  armePave(async (chiffres, non) => {
    let ouvert;
    try { ouvert = await G.ouvreAvecCode(l, chiffres, await octets); }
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
  dosAttente("Ouverture des fichiers…");       // n°662 l.14 : la comète du rideau dit ce qui charge
  ouvre(l, ouvert);
}

// n°662 l.14 : une ouverture qui échoue dit pourquoi et offre « Réessayer » (jamais l'écran figé).
const ouvre = (l, ouvert) => ouvreDedans(l, ouvert).catch((e) => { A.note("ouverture : " + e); etat("reseau", true); });

// Un dossier partagé s'ouvre DEDANS, comme sur la page servie par le PC ; VERROU n°575 (genres).
const prepare = (index) => { const pre = index.nom + "/", e = index.elements;
  if (e.length && e.every((el) => el.p.startsWith(pre))) e.forEach((el) => { el.p = el.p.slice(pre.length); }); normalise(e); return index; };
const moteur = () => contexte({ partage, url, frappe, refus: ditRefus, max: W.max() });
async function ouvreDedans(l, { k, index }) {
  if (index.expire && index.expire <= Date.now() / 1000) { IG.oublie(idx); return etat("expire"); }
  prepare(index);
  partage = { l, k, index }; moteur();   // l.23 : moteur prêt dès la preuve
  frappe("v");
  dossier = "";
  const tous = index.elements;
  if (valide && !(tous.length === 1 && !tous[0].p.includes("/"))) {   // n°662 l.14 : les emplacements
    rideauSur(); pose(V.liste(index, "", contenu("").map(() => V.G.squelette), 0), "t-page liste");
    dosSquelette(corps, "Préparation des aperçus…");
  }
  // Les miniatures avant la liste (rien ne saute) ; trop lentes : elles suivent.
  paquetLu = false;
  const attendues = M.charge(partage, url).then((m) => { paquetLu = true; return m; }, () => new Map());
  minis = await Promise.race([attendues, new Promise((ok) => setTimeout(() => ok(null), ATTENTE_MINIS))])
    || new Map();
  if (!valide && dosPremiere()) dosRideau("dos-intro", V.G.rideau);   // même tâche que la liste
  montre();
  F.arme({ partage: () => partage, dossier: () => dossier, minis: () => minis, prepare, change: moteur, cable, apres: ici,
    lit: (i) => N.lit(url(i), (f) => A.note("index du partage : " + f)) });   // l.26
  if (!paquetLu) attendues.then((m) => {
    if (!G.prouve(partage)) return;
    m.forEach((src, n) => minis.set(n, src));
    M.pose(corps, m, partage.index.elements);
    ici();
  });
}

// GARDE-FOU n°575 : ce que le paquet n'a pas apporté, le navigateur le fait.
const ici = () => { if (paquetLu && G.prouve(partage)) complete(corps, partage, url, minis, G.prouve); };

const contenu = (chemin) => N.contenu(partage.index.elements, chemin), sous = (chemin) => N.sous(partage.index.elements, chemin);
window.dosDeplie = (chemin) => (partage && G.prouve(partage) ? sous(chemin).map((el) => el.n) : []);   // n°662 l.22 : la sélection (page_selection) déplie un dossier
// VERROU n°662 : un code accepté sans rideau en reçoit un AVANT tout contenu ouvert (emplacements, liste).
function rideauSur() {
  if (valide && !document.documentElement.classList.contains("dos-valide")) {
    console.warn("[garde n°662] code accepté sans rideau : posé avant la liste"); dosRideau("dos-valide", V.G.rideau);
  }
}

function montre() {
  if (!G.prouve(partage)) return G.purge("liste demandée sans preuve");   // VERROU n°548
  rideauSur();
  valide = false;
  const { index } = partage, tous = index.elements;
  if (tous.length === 1 && !tous[0].p.includes("/")) {
    pose(V.accueil(tous[0], index.expire, minis.get(tous[0].n)));
  } else {
    pose(F.vue(index, dossier, minis), "t-page liste");
  }
  if (dosEnCours()) { corps.querySelector("form")?.classList.add("fondu"); dosAttenteLeve(); }   // l.14 : fin au rideau parti
  cable(corps); ici();
}
function cable(r) {   // les gestes d'une liste ou d'une carte posée en place (l.26)
  r.querySelectorAll("a[data-d]").forEach((a) => a.addEventListener("click", (e) => {
    e.preventDefault();
    dossier = a.dataset.d;
    montre();
  }));
  r.querySelectorAll("a[data-v]").forEach((a) => a.addEventListener("click", (e) => {
    e.preventDefault();
    const el = partage.index.elements.find((x) => String(x.n) === a.dataset.v);
    if (el) voir(ctx(), el);
  }));
  r.querySelectorAll("button[data-n], button[data-d]").forEach((b) => b.addEventListener("click", () => {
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
  const [titre, texte] = V.texteDe(raison);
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
window.addEventListener("pagehide", () => { G.oublie(); partage = null; main.className = "t-page"; corps.replaceChildren(); main.replaceChildren(...charpente); });   // l.27 : rien de la liste (sinon le garde-fou n°548 purge la clé de l'onglet)
window.addEventListener("pageshow", (e) => { if (e.persisted) debut(); });
if (navigator.serviceWorker) navigator.serviceWorker.register("sw.js").catch(() => {});
debut();
