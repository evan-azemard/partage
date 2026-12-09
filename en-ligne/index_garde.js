// L'INDEX DU PARTAGE GARDÉ SUR L'APPAREIL, ET LE PC EN SECOURS (n°662 livrable 20, 09/12/2026 :
// au téléphone d'Evan, après ~600 Mo lus, un rechargement ; l'index est refusé depuis
// (« connexion refusée », blocage du stockage en ligne) et la page n'avait aucune autre voie).
// CAUSE : chaque ouverture relisait l'index sur le stockage en ligne (`cache: no-store`) et
// `garde.purge` vidait tous les caches au départ : un rechargement = une lecture de plus, et un
// refus = page morte. Un partage né en ligne n'avait AUCUNE voie vers le PC (par conception :
// aucun partage du PC n'existait ; `songe-nuage aussi-pc` en crée un, publié en secours).
// VERROU (`lit`, point unique où la page lit l'index) : l'index lu est gardé TEL QUEL (chiffré,
// il ne s'ouvre qu'avec le code) dans le cache `dos-index` ; pendant FRAIS (6 h) aucune relecture
// n'est possible ; plus vieux, il est relu, et si le stockage refuse (réseau, blocage) la copie
// gardée sert encore (7 jours au plus). RÈGLE DE PURGE : copie oubliée quand l'index lu dit
// « fin » (expiré), devient un renvoi (bascule), est introuvable ou refusé pour de bon ;
// « Réessayer » (garde.aNeuf) la marque périmée (relue d'abord, gardée en secours).
// GARDE-FOU : une seconde copie en stockage de session (`dos-ix`, même onglet) ; cache vidé par
// une autre cause (navigateur, purge) ⇒ copie remise, coupable écrit `[garde n°20]`.
// SECOURS (`versPc`) : le PC qui partage aussi publie sur la boîte publique, au sujet
// "dream-"+sha256("songe-nuage:secours:"+racine)[:32], un renvoi chiffré par la racine (SNR1,
// `songenuage/secours.py`) ; lu SANS le stockage en ligne, il mène à la page relais du PC.
// OFFRE : lit, oublie, perime, versPc, FRAIS, VIEUX ; l.26 : etat, marque, relit (frais.js). CONSOMME : ouvreRenvoi (aiguille.js).

import { ouvreRenvoi } from "./aiguille.js";

export const FRAIS = 6 * 3600e3, VIEUX = 7 * 24 * 3600e3;
const NOM = "dos-index", COPIE = "dos-ix", txt = new TextEncoder();
const hex = async (t, n = 32) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", txt.encode(t))),
  (b) => b.toString(16).padStart(2, "0")).join("").slice(0, n);
const adresse = async (id) => "/" + NOM + "/" + await hex("songe-nuage:index:" + id);
const b64 = (o) => { let s = ""; for (let i = 0; i < o.length; i += 32768) s += String.fromCharCode(...o.subarray(i, i + 32768)); return btoa(s); };
const deb64 = (t) => Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - t.length % 4) % 4)),
  (c) => c.charCodeAt(0));
const boite = async () => { try { return globalThis.caches ? await caches.open(NOM) : null; } catch { return null; } };
const copieLue = (id) => { try { const c = JSON.parse(sessionStorage.getItem(COPIE)); return c && c.id === id ? c : null; } catch { return null; } };
const copieEcrite = (id, lu, o) => { try { sessionStorage.setItem(COPIE, JSON.stringify({ id, lu, o: o.length < 3e6 ? b64(o) : "" })); } catch { /* plein, privé */ } };

async function pose(c, k, o, lu, perime = false, ver = "", verif = 0) {
  if (c) try { await c.put(k, new Response(o, { headers: { "x-dos-lu": String(lu), "x-dos-perime": perime ? "1" : "0",
    "x-dos-ver": ver, "x-dos-verif": String(verif) } })); } catch { /* */ }
}

// l.26 (frais.js) : la version connue de la copie gardée, l'heure de sa dernière vérification.
const entree = async (id) => { const c = await boite(), k = await adresse(id); return { c, k, r: c && await c.match(k).catch(() => null) }; };
export async function etat(id) {
  const { r } = await entree(id), s = r ? null : copieLue(id), h = r && r.headers;
  return h ? { lu: +h.get("x-dos-lu") || 0, ver: h.get("x-dos-ver") || "", verif: +h.get("x-dos-verif") || 0 } : { lu: s ? s.lu : 0, ver: "", verif: 0 };
}
export async function marque(id, ver) {
  const { c, k, r } = await entree(id);
  if (r) await pose(c, k, new Uint8Array(await r.arrayBuffer()), r.headers.get("x-dos-lu"), r.headers.get("x-dos-perime") === "1", ver, Date.now());
}
export async function relit(id, reseau, ver) {
  const { c, k } = await entree(id), t = Date.now(), neuf = await reseau(id);
  await pose(c, k, neuf, t, false, ver === "?" ? "" : ver, t); copieEcrite(id, t, neuf);
  return neuf;
}

// L'index `id` : la copie gardée si elle est fraîche, sinon `reseau(id)` (copie gardée en secours).
export async function lit(id, reseau, note = () => {}, maintenant = Date.now, reessayable = () => false) {
  const c = await boite(), k = await adresse(id), t = maintenant();
  const r = c && await c.match(k).catch(() => null); let lu = 0, perime = false, o = null;
  if (r) { lu = Number(r.headers.get("x-dos-lu")) || 0; perime = r.headers.get("x-dos-perime") === "1"; o = new Uint8Array(await r.arrayBuffer()); }
  else {
    const s = copieLue(id);
    if (s && s.o && t - s.lu < VIEUX) {
      o = deb64(s.o); lu = s.lu;
      console.warn("[garde n°20] index gardé disparu du cache (" + (c ? "vidé par une autre cause" : "cache indisponible") + ") : remis");
      await pose(c, k, o, lu);
    }
  }
  if (o && !perime && t >= lu && t - lu < FRAIS) { note("index du partage : gardé sur l'appareil, aucune relecture"); return o; }
  try {
    const neuf = await reseau(id);
    await pose(c, k, neuf, t); copieEcrite(id, t, neuf);
    return neuf;
  } catch (raison) {
    if (o && reessayable(raison) && t - lu < VIEUX) { note("index du partage : refusé (" + raison + "), copie gardée sur l'appareil"); return o; }
    if (!reessayable(raison)) await oublie(id);
    throw raison;
  }
}

export async function oublie(id) {
  try { sessionStorage.removeItem(COPIE); } catch { /* */ }
  const c = await boite();
  if (c) try { await c.delete(await adresse(id)); } catch { /* */ }
}

// « Réessayer » : chaque copie gardée sera relue d'abord (et servira encore si c'est refusé).
export async function perime() {
  const c = await boite();
  if (!c) return;
  try { for (const q of await c.keys()) { const r = await c.match(q); await pose(c, q, new Uint8Array(await r.arrayBuffer()), r.headers.get("x-dos-lu"), true); } } catch { /* */ }
}

// Le fragment "<jeton>.<clé du poste>" de la page relais du PC, publié en secours ; null sinon.
export async function versPc(racine, racineTexte, base, note = () => {}, delai = 8000) {
  try {
    const sujet = "dream-" + await hex("songe-nuage:secours:" + racineTexte);
    const r = await fetch(base + "/" + sujet + "/json?poll=1&since=all",
      { cache: "no-store", credentials: "omit", signal: AbortSignal.timeout(delai) });
    if (!r.ok) { note("secours du PC : boîte HTTP " + r.status); return null; }
    const m = (await r.text()).split("\n").filter(Boolean).map((x) => { try { return JSON.parse(x); } catch { return null; } })
      .filter((x) => x && x.event === "message" && typeof x.message === "string").pop();
    if (!m) { note("secours du PC : aucun publié pour ce lien"); return null; }
    return await ouvreRenvoi(racine, deb64(m.message.trim()));
  } catch (e) { note("secours du PC : illisible (" + (e && e.name || e) + ")"); return null; }
}
