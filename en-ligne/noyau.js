// LE NOYAU DE LA PAGE « EN LIGNE » (songe-nuage, 05/12/2026) : lire le lien,
// refaire la clé, ouvrir l'index, déchiffrer un fichier EN FLUX.
// POURQUOI : le receveur déchiffre dans son navigateur ; la clé vit après le `#`
// du lien et n'est jamais envoyée. Même format que `songenuage/chiffre.py`
// (prouvé par `banc-nuage --page`, qui déchiffre sous node des fichiers
// chiffrés par Python). Module sans dépendance : page, service worker et banc.
// OFFRE : lien, cle, cleElement, ouvreJson, ouvreIndex, dechiffreur, raison, lisible,
// contenu (ce qu'un dossier montre : sous-dossiers puis fichiers), sous (tout ce qu'il contient),
// faute, apres, lit, DELAI_REPONSE, motif, sonde (n°20).
// n°17 (09/12/2026, Evan : un JPG cliqué, rien 20 s puis « l'ordinateur ne répond pas ») :
// CAUSE : le stockage en ligne renvoie un 403 en text/html (« Sorry… », blocage anti-trafic)
// que `raison` classait « reseau » ; aucune réponse attendue n'était bornée. `raison` est la
// SEULE fonction qui classe une réponse : ce 403 devient `bloque_google` ; `lit` borne
// l'attente d'une réponse (`DELAI_REPONSE`) et note statut HTTP + type de contenu.
// n°15 : un déchiffrement ou une taille fausse lève `faute("corrompu")`, jamais une erreur
// muette (classée « reseau » avant).

const sub = globalThis.crypto.subtle;
const txt = new TextEncoder();
export const ITERATIONS = 600000;
const ENTETE = [0x53, 0x4e, 0x55, 0x31];          // "SNU1"

function deb64(t) {
  const b = atob(t.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - t.length % 4) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}

// "#<index>.<racine>[.c<n>]" → {index, racine, chiffres} ou null (lien abîmé).
export function lien(fragment) {
  const m = /^#?([A-Za-z0-9_-]{10,200})\.([A-Za-z0-9_-]{43})(?:\.c(\d{1,2}))?$/.exec(fragment || "");
  if (!m) return null;
  const racine = deb64(m[2]);
  if (racine.length !== 32) return null;
  return { index: m[1], racine, chiffres: m[3] ? Number(m[3]) : 0 };
}

async function hkdf(ikm, info) {
  const base = await sub.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  const bits = await sub.deriveBits({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(32),
    info: txt.encode(info) }, base, 256);
  return new Uint8Array(bits);
}

export async function cle(racine, code, iterations = ITERATIONS) {
  let ikm = racine;
  if (code) {
    const p = await sub.importKey("raw", txt.encode(code), "PBKDF2", false, ["deriveBits"]);
    const d = new Uint8Array(await sub.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: racine,
      iterations }, p, 256));
    ikm = new Uint8Array(64);
    ikm.set(racine);
    ikm.set(d, 32);
  }
  return hkdf(ikm, "songe-nuage/cle");
}

async function aes(octets) {
  return sub.importKey("raw", octets, "AES-GCM", false, ["decrypt"]);
}

export async function cleElement(k, n) {
  return aes(await hkdf(k, "songe-nuage/element/" + n));
}

// Un objet scellé (`chiffre.ferme_json`) → l'objet ; lève si la clé (le code)
// est fausse. `quoi` : "index", ou "minis" (paquet des miniatures, n°548).
export async function ouvreJson(k, quoi, octets) {
  const o = new Uint8Array(octets), info = "songe-nuage/" + quoi;
  const c = await aes(await hkdf(k, info));
  const clair = await sub.decrypt({ name: "AES-GCM", iv: o.slice(0, 12),
    additionalData: txt.encode(info) }, c, o.slice(12));
  return JSON.parse(new TextDecoder().decode(clair));
}

export const ouvreIndex = (k, octets) => ouvreJson(k, "index", octets);

function nonce(i) {
  const n = new Uint8Array(12);
  new DataView(n.buffer).setBigUint64(4, BigInt(i));
  return n;
}

// Flux d'octets chiffrés → flux du clair. Un bloc n'est déchiffré qu'une fois
// le suivant commencé (le DERNIER porte "f") : un fichier tronqué échoue.
// Une erreur qui porte sa raison (le service worker et l'archive la lisent).
export function faute(raison, quoi = raison) {
  return Object.assign(new Error(quoi), { raison });
}

export function dechiffreur(cleAes) {
  let tampon = new Uint8Array(0), m = 0, i = 0;
  const colle = (a, b) => { const c = new Uint8Array(a.length + b.length); c.set(a); c.set(b, a.length); return c; };
  const bloc = async (octets, dernier) => {
    try {
      return new Uint8Array(await sub.decrypt({ name: "AES-GCM",
        iv: nonce(i++), additionalData: txt.encode(dernier ? "f" : "m") }, cleAes, octets));
    } catch { throw faute("corrompu", "dechiffrement"); }
  };
  return new TransformStream({
    async transform(morceau, sortie) {
      tampon = colle(tampon, new Uint8Array(morceau));
      if (!m) {
        if (tampon.length < 8) return;
        if (ENTETE.some((v, j) => tampon[j] !== v)) throw faute("corrompu", "entete");
        m = new DataView(tampon.buffer, tampon.byteOffset).getUint32(4) + 16;
        tampon = tampon.slice(8);
      }
      while (tampon.length > m) {
        sortie.enqueue(await bloc(tampon.slice(0, m), false));
        tampon = tampon.slice(m);
      }
    },
    async flush(sortie) {
      if (!m || !tampon.length) throw faute("corrompu", "tronque");
      sortie.enqueue(await bloc(tampon, true));
    },
  });
}

// Réponse de l'espace en ligne → raison lisible (le receveur ne voit jamais
// le nom du service, seulement ce qui se passe et quoi faire).
// n°17 : un 403 en page HTML, ou dont le corps dit « Sorry », est le blocage anti-trafic du
// stockage en ligne pour CETTE connexion (`bloque_google`) : il se réessaie seul, plus tard.
export function raison(statut, corps, type = "") {
  const c = String(corps || "");
  if (statut === 403 && /downloadQuotaExceeded|dailyLimitExceeded|rateLimitExceeded|userRateLimitExceeded/.test(c))
    return "bloque";
  if (statut === 403 && (/text\/html/i.test(String(type || "")) || /Sorry/.test(c))) return "bloque_google";
  if (statut === 404) return "introuvable";
  if (statut === 429 || statut >= 500) return "bloque";
  return "reseau";
}

// n°20 : le motif PRÉCIS d'un refus lisible (refus.js le date) : `error.errors[0].reason` du
// JSON, sinon la page « Sorry » (anti-abus) ; "" quand rien ne le nomme.
export function motif(statut, corps, type = "") {
  const c = String(corps || "");
  let r = "";
  try { r = String(JSON.parse(c).error.errors[0].reason || ""); } catch { r = (/"reason"\s*:\s*"(\w+)"/.exec(c) || [])[1] || ""; }
  if (r === "downloadQuotaExceeded") return "quota_fichier";
  if (r === "dailyLimitExceeded") return "quota_jour";
  if (r === "userRateLimitExceeded" || r === "rateLimitExceeded" || statut === 429) return "minute";
  if (statut === 403 && (/text\/html/i.test(String(type || "")) || /Sorry/.test(c))) return "anti_abus";
  return "";
}

// n°20 : une lecture du stockage refusée SANS réponse lisible (TypeError) : notre propre page
// répond-elle ? Oui : ce n'est pas le réseau, c'est le blocage anti-abus (page « Sorry » sans
// en-tête d'accès) ; non : la connexion est vraiment coupée.
export async function sonde(delai = 5000) {
  const ici = globalThis.registration ? globalThis.registration.scope : String(globalThis.location).split("#")[0];
  const arret = new AbortController(), t = setTimeout(() => arret.abort(), delai);
  try { await fetch(ici, { credentials: "omit", cache: "no-store", signal: arret.signal }); return true; }
  catch { return false; } finally { clearTimeout(t); }
}

export const PHRASES = {
  bloque: "Ce partage a été très téléchargé et son espace le freine un moment. Réessayez plus tard.",
  introuvable: "Ce partage n'existe plus : il a pris fin ou a été retiré.",
  reseau: "La connexion a été coupée. Réessayez.",
  bloque_google: "Le stockage en ligne limite les accès depuis cette connexion. Réessayez dans un moment.",
  corrompu: "Ce fichier est arrivé abîmé. Réessayez.",
  code: "Ce code ne correspond pas.",
  lien: "Ce lien est incomplet : recopiez-le en entier.",
  expire: "Ce partage a pris fin.",
  eteint: "L'ordinateur qui partage est éteint ou hors ligne : ce lien remarchera dès qu'il sera rallumé. Nouvel essai automatique.",
};

// Le délai d'un « Retry-After » (secondes ou date), en ms ; 0 s'il n'y en a pas.
export function apres(r, maintenant = Date.now()) {
  const v = r && r.headers && r.headers.get("Retry-After");
  if (!v) return 0;
  const s = /^\d+$/.test(v.trim()) ? Number(v) * 1000 : Date.parse(v) - maintenant;
  return Number.isFinite(s) && s > 0 ? Math.min(s, 3600000) : 0;
}

// VERROU n°17 : aucune réponse n'est attendue sans fin. Rend les octets ; lève la raison
// (`raison`) après avoir noté « HTTP <statut> <type> » ; une réponse qui ne vient pas en
// `delai` ms (son corps en 5 × `delai`) est « reseau » (délai dépassé).
export const DELAI_REPONSE = 12000;
export async function lit(adresse, note = () => {}, delai = DELAI_REPONSE) {
  const arret = new AbortController();
  let t = setTimeout(() => arret.abort(), delai), r;
  try { r = await fetch(adresse, { credentials: "omit", cache: "no-store", signal: arret.signal }); }
  catch {
    clearTimeout(t);
    if (!arret.signal.aborted && await sonde()) {          // n°20 : jamais « réseau » si la page répond
      note("accès refusé par le stockage en ligne alors que la page répond : blocage temporaire");
      throw "bloque_google";
    }
    note(arret.signal.aborted ? `pas de réponse en ${delai / 1000} s` : "connexion refusée, page injoignable aussi : réseau");
    throw "reseau";
  }
  clearTimeout(t);
  t = setTimeout(() => arret.abort(), 5 * delai);             // le corps : borné lui aussi
  try {
    if (!r.ok) {
      const type = (r.headers.get("Content-Type") || "?").split(";")[0];
      const q = raison(r.status, await r.text().catch(() => ""), type);
      note(`HTTP ${r.status} ${type} (${q === "reseau" ? "réseau" : q})`);
      throw q;
    }
    return new Uint8Array(await r.arrayBuffer());
  } catch (e) {
    if (typeof e === "string") throw e;
    note(arret.signal.aborted ? `réponse coupée après ${delai / 1000} s` : "réponse coupée");
    throw "reseau";
  } finally { clearTimeout(t); }
}

export function lisible(o) {
  const u = ["o", "Ko", "Mo", "Go", "To"];          // comme `depot.lisible`
  let i = 0;
  while (o >= 1000 && i < u.length - 1) { o /= 1000; i++; }
  return (i ? o.toFixed(1).replace(".", ",") : String(Math.floor(o))) + " " + u[i];
}

// Ce que montre le dossier `chemin` de l'index : ses sous-dossiers (comptés), puis ses fichiers.
export function contenu(elements, chemin) {
  const avant = chemin ? chemin + "/" : "";
  const fichiers = [], dossiers = new Map();
  for (const el of elements) {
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

export function sous(elements, chemin) {
  const avant = chemin ? chemin + "/" : "";
  return elements.filter((el) => el.p.startsWith(avant));
}
