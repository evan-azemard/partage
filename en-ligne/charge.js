// LE TÉLÉCHARGEMENT DE LA PAGE EN LIGNE : d'un geste, en un seul envoi, avec sa
// progression réelle (n°548, 07/12/2026, Evan : « enlever la confirmation de
// téléchargement du navigateur ; un fichier d'un geste, plusieurs en un seul
// envoi ; une vraie progression avec une phrase qui dit ce qui se charge »).
// POURQUOI : l'ancienne page ouvrait un cadre caché APRÈS un travail async :
// hors du geste du receveur, le navigateur demandait une confirmation (et
// « Télécharger tout » au-delà de 4 Go partait fichier par fichier). Ici le lien
// `dl/<id>` est ouvert DANS le geste (navigation, pièce jointe : la page reste) ;
// le service worker attend la demande qui suit (sw.js) ; plusieurs fichiers =
// UNE archive (ZIP64 au besoin, zip.js).
// Sans service worker : déchiffré en mémoire (archive comprise), puis offert.
// n°660 : la VOIE est choisie par `voie.js` (verrou : les navigateurs à moteur WebKit passent
// par la mémoire, en archives bornées) ; `suit` est le garde-fou qui reprend par la
// mémoire un téléchargement que le service worker n'a pas reçu ou a vu interrompu.
// n°662 l.11 (Evan : « il manque une croix pour stopper le téléchargement en cours ») : la croix
// de `barre` (et Échap) ARRÊTE pour de bon : `suivi.arret` (AbortController) coupe les lectures
// de la voie mémoire, « arrete » coupe celles du service worker (accusé attendu, renvoyé sinon :
// GARDE-FOU `confirme`) ; l'anneau part en glissant, « Téléchargement arrêté » s'efface, le bouton
// revient tel qu'avant. VERROU `vif` : après l'arrêt, plus aucun refus, bilan, signalement,
// reprise ni fichier offert (un arrêt n'est jamais une erreur).
// n°20 (Evan : archive figée à 83 % quand le téléphone a gelé l'onglet, puis « Reconnexion »
// en boucle) : la page ne fait qu'AFFICHER l'archive que le service worker assemble ; elle ne
// demande plus de rester ouverte ; une archive morte se reprend sans relire un fichier livré
// (suite.js : `avant`, `suit`) ; un refus nommé dit son motif et son heure (`nomme`, `attente`).
// OFFRE : ident, prepare, telecharge, barre, clair.
// CONSOMME : croix, retire, confirme (arret.js), cleElement, dechiffreur, lisible, raison (noyau.js), zipFlux,
// zipTaille (zip.js), `dosOk`, `dosFeuille`, `dosFerme`, `DOSF` (anime.js).

import * as N from "./noyau.js";
import { zipFlux, zipTaille, ditRate } from "./zip.js";
import * as W from "./voie.js";
import { croix, retire, confirme } from "./arret.js";
import * as S from "./suite.js";
import * as R from "./refus.js";
import { livresFin } from "./livres.js";
import { lance } from "./moteur.js";

const GARDE_MS = 12000;          // n°660 : délai pour que le service worker reçoive le lien

export const ident = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (x) =>
  x.toString(16).padStart(2, "0")).join("");

// Les éléments tels que le service worker les sert (adresse, clé, nom, taille).
export function prepare(partage, url, els, base = "") {
  return Promise.all(els.map(async (el) => ({ url: url(el.f), f: el.f, t: el.t, d: el.d, jusqua: R.quotaConnu(el.f),
    nom: el.p.slice(base.length), cle: await N.cleElement(partage.k, el.n) })));
}

// La progression de la maquette 3 : l'anneau (`page_tuiles.anneau`), pourcentage, nom de
// ce qui se charge (« Nom (i sur n).zip » partie par partie), « X Mo sur Y Mo ».
// `feuille` : dans la feuille d'état (téléchargement, puis « C'est arrivé ») ; sinon
// sous `ici` (visionneuse). La teinte de l'anneau passe par le CSSOM (aucun attribut style).
const PHRASE = { zip: "Préparation de l'archive. Vous pouvez changer d'application : si elle s'interrompt, la suite vous sera proposée ici.",
  un: "Téléchargement en cours.", voir: "Chargement de l'aperçu." };
export function barre(ici, verbe, nom, total, feuille = false) {
  const z = document.createElement("div");
  z.className = "progres";
  z.setAttribute("role", "status");
  z.innerHTML = `<div class="avance"><div class="anneau-t"><b></b></div><div><span class="q"></span>` +
    `<span class="s"></span></div></div><span class="avance-bas"></span>`;
  const [anneau, pc, q, s, bas] = ["anneau-t", "anneau-t b", "q", "s", "avance-bas"].map((c) => z.querySelector("." + c));
  const dit = (n) => {
    if (z.dataset.nom) nom = z.dataset.nom;           // n°660 : la partie en cours
    const p = total > 0 ? Math.floor(100 * Math.min(n, total) / total) : 0;
    anneau.style.setProperty("--p", String(p));
    pc.textContent = p + " %";
    q.textContent = nom;
    s.textContent = verbe === "Chargement" ? PHRASE.voir : /\.zip$/.test(nom) ? PHRASE.zip : PHRASE.un;
    bas.textContent = `${N.lisible(Math.min(n, total))} sur ${N.lisible(total)}`;
  };
  const pose = feuille ? (x) => { dosFeuille("tourne", nom, ""); DOSF.f.replaceChildren(x); } : (x) => ici.after(x);
  dit(0);
  pose(z);
  // `reste` : combien de temps « C'est arrivé » se lit (0 : la visionneuse montre déjà le fichier).
  let echap = null;
  const lache = () => { if (echap) removeEventListener("keydown", echap, true); echap = null; };
  return { dit, z, croix: (fn) => croix(z, fn, (e) => { echap = e; }), retire: (b) => { lache(); retire(z, b); },
    fin(ok, reste = 2500) {
    lache();
    if (!ok || !feuille) return void setTimeout(() => z.remove(), ok ? reste : 0);
    dit(total);
    if (!z.isConnected) return;                       // la personne a déjà fermé la feuille
    dosFeuille("ok", "C'est arrivé", `${nom} est dans vos téléchargements.`, [["Fermer", dosFerme, 1]]);
    const f = DOSF && DOSF.f;
    setTimeout(() => { if (DOSF && DOSF.f === f && f.querySelector(".rond.ok")) dosFerme(); }, reste);
  } };
}

// `groupe` : null = un fichier ; sinon le nom de l'archive (dossier ou tout).
// Appelé DANS le clic : rien d'async avant que le lien parte.
export function telecharge(o) {
  const { partage, url, els, groupe, b, frappe, refus, max } = o;
  if (!els.length) return;
  if (lance(o)) return;                                           // n°21 : un par un, ou par parties
  const base = groupe === null ? "" : (b.dataset.d ? b.dataset.d + "/" : "");
  const nomTout = groupe === null ? els[0].p.split("/").pop() : groupe + ".zip";
  const suiteDe = o.suiteDe && o.suiteDe !== "tout" ? o.suiteDe : null;
  const nom = suiteDe ? groupe + " (suite).zip" : nomTout;
  // n°20 : la suite d'une archive interrompue (seuls les restants) ou rien avant l'heure dite.
  const relancer = (reste, cle) => { if (!cle) livresFin(S.cleDe(o, nomTout)); telecharge({ ...o, els: reste, suiteDe: cle || "tout" }); };
  if (S.avant(o, nomTout, relancer)) return;
  const cle = groupe === null ? null : suiteDe || S.cleDe(o, nomTout);
  const total = groupe === null ? els[0].t
    : zipTaille(els.map((el) => ({ nom: el.p.slice(base.length), taille: el.t })));
  const sw = W.flux() && navigator.serviceWorker.controller;      // VERROU n°660
  const id = ident();
  const suivi = barre(b, "Téléchargement", nom, total, true);
  suivi.arret = new AbortController();
  const lache = S.veille(), fin = suivi.fin;
  suivi.fin = (...a) => { lache(); return fin(...a); };
  const vif = (f) => (...a) => (suivi.arret.signal.aborted ? undefined : f(...a));   // VERROU l.11
  suivi.croix(() => {
    if (suivi.arret.signal.aborted) return;
    suivi.arret.abort();
    if (sw) confirme(sw, id);
    lache();
    suivi.retire(b);
    if (o.apres) o.apres(false);
  });
  let demande = null, attendu = null;
  const reprise = (pourquoi) => {                                 // GARDE-FOU n°660
    if (suivi.arret.signal.aborted) return;
    W.retient(pourquoi);
    const d = () => enMemoire(demande, b, suivi, vif(refus), max, o);
    if (demande) d(); else attendu = d;
  };
  if (sw) {
    suit(id, b, suivi, vif(refus), reprise, o, cle, relancer);
    // Une NAVIGATION dans le geste (un lien `download` ne passe pas par le service
    // worker de tous les navigateurs) : la réponse est une pièce jointe, la page reste.
    const a = Object.assign(document.createElement("a"), { href: "dl/" + id, hidden: true });
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  prepare(partage, url, els, base).then((elements) => {
    if (suivi.arret.signal.aborted) return;
    frappe("t");
    demande = { type: "prepare", id, zip: groupe !== null, elements, nom, cle: sw ? cle : null,
      suite: (R.bloqueConnu(0) || {}).n || 0 };
    if (attendu) attendu();
    else if (sw) sw.postMessage(demande);
    else enMemoire(demande, b, suivi, vif(refus), max, o);
  });
}

// GARDE-FOU n°660 : le service worker doit dire « reçu » dans les 12 s ; un flux
// jamais reçu, ou coupé avant la fin (« coupe »), repart par la mémoire, une fois.
// n°15 : « Réessayer le fichier manquant » relance QUE les ratés (un seul : sans archive).
const relance = (o) => (els) => telecharge({ ...o, els, groupe: els.length === 1 ? null : o.groupe });

function suit(id, b, suivi, refus, reprise, o, cle = null, relancer = null) {
  let recu = false, fini = false;
  const oublie = cle ? S.suit(cle, o, relancer, () => { clearTimeout(minuterie); stop(); suivi.fin(false); }) : () => {};
  const stop = () => { fini = true; oublie(); navigator.serviceWorker.removeEventListener("message", ecoute); };
  const minuterie = setTimeout(() => { if (!recu && !fini) { stop(); reprise("lien jamais reçu"); } }, GARDE_MS);
  const ecoute = (e) => {
    const m = e.data;
    if (!m || m.id !== id) return;
    if (suivi.arret.signal.aborted) { clearTimeout(minuterie); return void stop(); }   // VERROU l.11
    if (m.type === "recu") recu = true;
    if (m.type === "avance") { recu = true; S.repris(suivi); suivi.dit(m.octets); }
    if (m.type === "attente") return S.attente(suivi, m);
    if (m.type === "coupe") { clearTimeout(minuterie); stop(); reprise("flux interrompu"); }
    if (m.type === "fini" || m.type === "erreur") {
      clearTimeout(minuterie);
      stop();
      if (m.type === "fini" && W.manque(m, o.els.length).length) {   // n°15 : archive partielle
        suivi.fin(false);
        S.memo(m.manquants, o);
        return void W.bilan(m, o, b, S.relanceFiltre(relance(o)));
      }
      suivi.fin(m.type === "fini");
      if (o.apres) o.apres(m.type === "fini");
      if (m.type === "fini") dosOk(b);
      else if (m.motif) S.nomme(b, m, o, () => b.click());            // n°20 : motif et heure
      else refus(b, m.raison);
    }
  };
  navigator.serviceWorker.addEventListener("message", ecoute);
}

// Le clair d'un élément, compté (progression) ; lève une raison si l'espace refuse.
// `signal` (l.11) : l'arrêt coupe la demande ET la lecture du corps.
// n°20 : `nomme` (archive en mémoire) lève {raison, motif, statut, apres} au lieu d'une raison seule.
export async function clair(el, compte, signal, nomme = false) {
  let r;
  try { r = await fetch(el.url, { credentials: "omit", cache: "no-store", signal }); }
  catch {
    if (signal && signal.aborted) throw "arrete";
    if (!(await N.sonde())) throw "reseau";
    throw nomme ? { raison: "bloque_google", motif: "anti_abus" } : "bloque_google";
  }
  if (!r.ok) {
    const type = r.headers.get("Content-Type") || "", corps = await r.text().catch(() => "");
    const q = N.raison(r.status, corps, type);
    throw nomme ? { raison: q, motif: N.motif(r.status, corps, type), statut: r.status, apres: N.apres(r) } : q;
  }
  return r.body.pipeThrough(N.dechiffreur(el.cle)).pipeThrough(new TransformStream({
    transform(m, s) { compte(m.length); s.enqueue(m); } }));
}

// Sans service worker, ou quand il est contourné (n°660 : moteur WebKit) :
// déchiffré en mémoire puis offert. Une archive ne dépasse JAMAIS `max` octets
// (VERROU : `decoupe`, puis refus d'en bâtir une plus grosse) : au-delà, plusieurs
// archives « Nom (i sur n).zip », l'une après l'autre. Plus lent, jamais faux.
async function enMemoire(d, b, suivi, refus, max = W.max(), o = null) {
  let n = 0;
  const manquants = [], signal = suivi.arret && suivi.arret.signal;   // n°15 : rang 1…n ; l.11
  const vit = () => { if (signal && signal.aborted) throw "arrete"; };
  const compte = (k) => suivi.dit(n += k);
  try {
    const parts = d.zip ? W.decoupe(d.elements, max) : [d.elements];
    for (let i = 0; i < parts.length; i++) {
      vit();
      const els = parts[i], nom = W.nomPartie(d.nom, i, parts.length);
      if (d.zip && els.length > 1 && els.reduce((s, el) => s + el.t, 0) > max) throw "trop";
      suivi.z.dataset.nom = nom;
      const flux = d.zip ? zipFlux(els.map((el) => ({ nom: el.nom, taille: el.t, date: el.d,
        flux: () => clair(el, compte, signal, true), jusqua: el.jusqua })), false, { signal, rate: (m) => manquants.push(...m.map((x) =>
        ({ ...x, i: x.i + d.elements.indexOf(els[0]) }))), quand: (e, k) => R.jusqua(e.motif, Date.now(), k, e.apres),
        attente: (a) => S.attente(suivi, a), dit: (m) => R.courte(m) || ditRate(m) }) : await clair(els[0], compte, signal);
      const blob = await new Response(flux).blob();
      vit();                                        // VERROU l.11 : jamais un fichier après l'arrêt
      offre(blob, nom);
    }
    vit();
    if (o && W.manque({ manquants }, o.els.length).length) {
      suivi.fin(false);
      S.memo(manquants, o);
      return void W.bilan({ manquants }, o, b, S.relanceFiltre(relance(o)));
    }
    suivi.fin(true);
    dosOk(b);
  } catch (r) {
    if (signal && signal.aborted) return;           // l.11 : l'arrêt n'est pas une erreur
    suivi.fin(false);
    if (r && r.motif) S.nomme(b, { motif: r.motif, jusqua: r.jusqua || R.jusqua(r.motif, Date.now()) }, o || { els: [] }, () => b.click());
    else refus(b, typeof r === "string" ? r : (r && r.raison) || "reseau");
  }
}

function offre(blob, nom) {
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: nom });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
