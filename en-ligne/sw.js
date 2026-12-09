// Assemblé par page_en_ligne.py : noyau.js + refus.js + livres.js + zip.js + sw.js.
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
const ITERATIONS = 600000;
const ENTETE = [0x53, 0x4e, 0x55, 0x31];          // "SNU1"

function deb64(t) {
  const b = atob(t.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - t.length % 4) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}

// "#<index>.<racine>[.c<n>]" → {index, racine, chiffres} ou null (lien abîmé).
function lien(fragment) {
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

async function cle(racine, code, iterations = ITERATIONS) {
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

async function cleElement(k, n) {
  return aes(await hkdf(k, "songe-nuage/element/" + n));
}

// Un objet scellé (`chiffre.ferme_json`) → l'objet ; lève si la clé (le code)
// est fausse. `quoi` : "index", ou "minis" (paquet des miniatures, n°548).
async function ouvreJson(k, quoi, octets) {
  const o = new Uint8Array(octets), info = "songe-nuage/" + quoi;
  const c = await aes(await hkdf(k, info));
  const clair = await sub.decrypt({ name: "AES-GCM", iv: o.slice(0, 12),
    additionalData: txt.encode(info) }, c, o.slice(12));
  return JSON.parse(new TextDecoder().decode(clair));
}

const ouvreIndex = (k, octets) => ouvreJson(k, "index", octets);

function nonce(i) {
  const n = new Uint8Array(12);
  new DataView(n.buffer).setBigUint64(4, BigInt(i));
  return n;
}

// Flux d'octets chiffrés → flux du clair. Un bloc n'est déchiffré qu'une fois
// le suivant commencé (le DERNIER porte "f") : un fichier tronqué échoue.
// Une erreur qui porte sa raison (le service worker et l'archive la lisent).
function faute(raison, quoi = raison) {
  return Object.assign(new Error(quoi), { raison });
}

function dechiffreur(cleAes) {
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
function raison(statut, corps, type = "") {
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
function motif(statut, corps, type = "") {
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
async function sonde(delai = 5000) {
  const ici = globalThis.registration ? globalThis.registration.scope : String(globalThis.location).split("#")[0];
  const arret = new AbortController(), t = setTimeout(() => arret.abort(), delai);
  try { await fetch(ici, { credentials: "omit", cache: "no-store", signal: arret.signal }); return true; }
  catch { return false; } finally { clearTimeout(t); }
}

const PHRASES = {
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
function apres(r, maintenant = Date.now()) {
  const v = r && r.headers && r.headers.get("Retry-After");
  if (!v) return 0;
  const s = /^\d+$/.test(v.trim()) ? Number(v) * 1000 : Date.parse(v) - maintenant;
  return Number.isFinite(s) && s > 0 ? Math.min(s, 3600000) : 0;
}

// VERROU n°17 : aucune réponse n'est attendue sans fin. Rend les octets ; lève la raison
// (`raison`) après avoir noté « HTTP <statut> <type> » ; une réponse qui ne vient pas en
// `delai` ms (son corps en 5 × `delai`) est « reseau » (délai dépassé).
const DELAI_REPONSE = 12000;
async function lit(adresse, note = () => {}, delai = DELAI_REPONSE) {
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

function lisible(o) {
  const u = ["o", "Ko", "Mo", "Go", "To"];          // comme `depot.lisible`
  let i = 0;
  while (o >= 1000 && i < u.length - 1) { o /= 1000; i++; }
  return (i ? o.toFixed(1).replace(".", ",") : String(Math.floor(o))) + " " + u[i];
}

// Ce que montre le dossier `chemin` de l'index : ses sous-dossiers (comptés), puis ses fichiers.
function contenu(elements, chemin) {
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

function sous(elements, chemin) {
  const avant = chemin ? chemin + "/" : "";
  return elements.filter((el) => el.p.startsWith(avant));
}
// LES REFUS DU STOCKAGE EN LIGNE, NOMMÉS ET DATÉS (n°20, 09/12/2026, essai d'Evan au téléphone :
// « Télécharger tout » figé à 83 %, puis « Reconnexion… Le stockage en ligne ne répond pas » en boucle).
// CAUSE : tout refus non lisible (page « Sorry » sans en-tête d'accès, donc TypeError) devenait
// « reseau » ; les quotas (par fichier, par jour, par minute) n'avaient ni nom ni heure, et les
// essais repartaient toutes les quelques secondes, ce qui prolonge le blocage.
// VERROU : `jusqua` donne pour CHAQUE motif l'heure avant laquelle aucun essai ne part
// (quota du fichier : premier refus + 24 h ; quota du jour : prochain minuit à l'heure du
// Pacifique ; minute : « Retry-After » ou le calendrier ; blocage anti-abus : le calendrier
// 30 s, 2 min, 10 min, 30 min puis 1 h) ; l'heure est arrondie à la minute SUIVANTE : l'essai
// part à l'heure dite, jamais avant. `phrase` dit le motif et l'heure, jamais « réseau ».
// Script sans import : le service worker le reçoit tel quel (page_en_ligne.py).
// OFFRE : CALENDRIER, ARRONDI, delaiEssai, minuitPacifique, jusqua, hm, jourHeure, phrase, courte,
// etiquette, memoQuota, quotaConnu, memoBloque, bloqueConnu.

const CALENDRIER = [30e3, 120e3, 600e3, 1800e3, 3600e3];
const ARRONDI = 60e3;                     // l'heure annoncée est une minute pleine
const JOUR = 86400e3;

// L'attente après le n-ième refus de suite (1 : 30 s … 5 et plus : 1 h).
function delaiEssai(n) {
  const k = Math.min(Math.max(1, Math.floor(n) || 1), CALENDRIER.length);
  return CALENDRIER[k - 1];
}

const plein = (ms) => Math.ceil(ms / ARRONDI) * ARRONDI;

// Heure du Pacifique (h, min, s) d'un instant ; repli UTC-8 sans base de fuseaux.
function pacifique(ms) {
  try {
    const f = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", hour12: false,
      hour: "2-digit", minute: "2-digit", second: "2-digit" });
    const p = Object.fromEntries(f.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
    return [Number(p.hour) % 24, Number(p.minute), Number(p.second)];
  } catch {
    const d = new Date(ms - 8 * 3600e3);
    return [d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()];
  }
}

// Le prochain minuit à l'heure du Pacifique (remise à zéro du quota journalier), en ms.
function minuitPacifique(maintenant) {
  const [h, m, s] = pacifique(maintenant);
  let t = maintenant - (maintenant % 1000) + (JOUR - (h * 3600 + m * 60 + s) * 1000);
  for (let k = 0; k < 2; k++) {             // jour de changement d'heure : recale d'une heure
    const [h2] = pacifique(t);
    if (h2 === 0) break;
    t += h2 >= 12 ? 3600e3 : -3600e3;
  }
  return t;
}

// L'heure avant laquelle AUCUN essai ne part, selon le motif ; 0 : pas d'heure.
// n : rang du refus de suite (calendrier) ; apres : « Retry-After » en ms.
function jusqua(motif, maintenant, n = 1, apres = 0) {
  if (motif === "quota_fichier") return plein(maintenant + JOUR);
  if (motif === "quota_jour") return minuitPacifique(maintenant);
  if (motif === "minute") return maintenant + (apres > 0 ? apres : delaiEssai(n));
  if (motif === "anti_abus") return plein(maintenant + delaiEssai(n));
  return 0;
}

const deux = (x) => String(x).padStart(2, "0");
// HH:MM à l'heure de la personne qui regarde la page.
const hm = (ms) => { const d = new Date(ms); return deux(d.getHours()) + ":" + deux(d.getMinutes()); };
const jourHeure = (ms) => { const d = new Date(ms);
  return "le " + deux(d.getDate()) + "/" + deux(d.getMonth() + 1) + " à " + hm(ms); };
const secondes = (quand, maintenant) => Math.max(0, Math.ceil((quand - maintenant) / 1000));

// La phrase complète d'un refus nommé (feuille de la page) ; "" pour un motif inconnu.
function phrase(motif, quand, maintenant = Date.now()) {
  if (motif === "quota_fichier") return "Ce fichier a atteint la limite de téléchargement du stockage en ligne. " +
    "Il redevient disponible au plus tard " + jourHeure(quand) + ".";
  if (motif === "quota_jour") return "Le stockage en ligne a atteint sa limite de téléchargements pour " +
    "aujourd'hui. Disponible de nouveau à " + hm(quand) + ".";
  if (motif === "minute") return "Le stockage en ligne demande une courte pause. Nouvel essai dans " +
    secondes(quand, maintenant) + " s.";
  if (motif === "anti_abus") return "Le stockage en ligne bloque temporairement ce partage (souvent moins " +
    "d'une heure, jusqu'à 24 h). Prochain essai à " + hm(quand) + ".";
  return "";
}

// La même chose en quelques mots (bilan, fichier À LIRE de l'archive).
function courte(m) {
  const q = m && m.jusqua;
  if (m && m.motif === "quota_fichier") return "limite de téléchargement du fichier atteinte, disponible au plus tard " + jourHeure(q);
  if (m && m.motif === "quota_jour") return "limite du jour atteinte, disponible de nouveau à " + hm(q);
  if (m && m.motif === "minute") return "trop de demandes en peu de temps";
  if (m && m.motif === "anti_abus") return "partage bloqué un moment par le stockage en ligne, prochain essai à " + hm(q);
  return "";
}

// Les raisons écrites en clair, accents compris (journal « Détails »).
const ETIQUETTES = { reseau: "réseau", bloque: "stockage saturé", bloque_google: "blocage temporaire du stockage",
  introuvable: "introuvable", corrompu: "abîmé", arrete: "arrêté", quota_fichier: "quota du fichier",
  quota_jour: "quota du jour", minute: "limite par minute", anti_abus: "blocage anti-abus" };
const etiquette = (r) => ETIQUETTES[r] || String(r || "réseau");

// Mémoire de la page (localStorage, `dos-*` gardé par la purge de garde.js) : l'heure de
// fin du quota d'un fichier (premier refus + 24 h, jamais repoussée par un refus suivant)
// et le blocage anti-abus du partage (heure du prochain essai, rang dans le calendrier).
const QUOTA = "dos-quota-", BLOQUE = "dos-bloque";
const lu = (k) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch { return null; } };
const ecrit = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* privé */ } };
function memoQuota(f, quand, maintenant = Date.now()) {
  const deja = lu(QUOTA + f);
  if (!(typeof deja === "number" && deja > maintenant)) ecrit(QUOTA + f, quand);
}
function quotaConnu(f, maintenant = Date.now()) {
  const q = lu(QUOTA + f);
  return typeof q === "number" && q > maintenant ? q : 0;
}
function memoBloque(quand, n) { ecrit(BLOQUE, { jusqua: quand, n }); }
function bloqueConnu(maintenant = Date.now()) {
  const b = lu(BLOQUE);
  return b && typeof b.jusqua === "number" && b.jusqua > maintenant ? b : null;
}
// LE CARNET DES FICHIERS DÉJÀ LIVRÉS D'UNE ARCHIVE (n°20, 09/12/2026). Evan : « Télécharger tout »
// à 83 % (614 Mo sur 733 Mo), il passe dans sa galerie, le téléphone gèle l'onglet et le
// téléchargement s'arrête net. CAUSE : rien ne survivait à l'archive interrompue ; refaire
// « Télécharger tout » relisait les 614 Mo déjà reçus (et use le quota du stockage en ligne).
// VERROU : le service worker note ICI, au fil de l'archive, chaque fichier livré (IndexedDB :
// lisible même onglet gelé ou rechargé) ; une archive menée au bout efface sa fiche. La page
// (suite.js) voit une fiche restée ouverte sans archive vivante et propose « Reprendre (N
// fichiers restants) » : une archive « suite » des SEULS fichiers absents de `livres`.
// Une fiche vit 24 h au plus (au-delà, plus rien ne prouve que l'archive est encore là).
// Script sans import : le service worker le reçoit tel quel (page_en_ligne.py).
// OFFRE : livresDebut, livresLivre, livresFin, livresTous, LIVRES_VIE.

const LIVRES_BASE = "dos-livres";
const LIVRES_VIE = 86400e3;

function livresOuvre() {
  return new Promise((ok, non) => {
    const q = indexedDB.open(LIVRES_BASE, 1);
    q.onupgradeneeded = () => q.result.createObjectStore("archives", { keyPath: "cle" });
    q.onsuccess = () => ok(q.result);
    q.onerror = () => non(q.error);
  });
}

// Une transaction sur la fiche `cle` : `change(fiche ou undefined)` rend la nouvelle (null : effacée).
async function livresTouche(cle, change) {
  const db = await livresOuvre();
  try {
    return await new Promise((ok, non) => {
      const t = db.transaction("archives", "readwrite"), s = t.objectStore("archives");
      const g = s.get(cle);
      let rendu = null;
      g.onsuccess = () => {
        rendu = change(g.result);
        if (rendu) s.put(rendu); else s.delete(cle);
      };
      t.oncomplete = () => ok(rendu);
      t.onerror = t.onabort = () => non(t.error);
    });
  } finally { db.close(); }
}

// Début (ou suite) d'une archive : la liste complète `fs` est gardée, `livres` jamais perdu.
function livresDebut(cle, nom, fs, id, maintenant = Date.now()) {
  return livresTouche(cle, (x) => ({ cle, nom: x ? x.nom : nom, fs: x ? [...new Set([...x.fs, ...fs])] : fs.slice(),
    livres: x ? x.livres : [], id, maj: maintenant })).catch(() => null);
}

function livresLivre(cle, f, maintenant = Date.now()) {
  return livresTouche(cle, (x) => x && (x.livres.includes(f) ? x
    : { ...x, livres: x.livres.concat([f]), maj: maintenant })).catch(() => null);
}

const livresFin = (cle) => livresTouche(cle, () => null).catch(() => null);

// Toutes les fiches encore valables ; les périmées sont effacées au passage.
async function livresTous(maintenant = Date.now()) {
  let db;
  try { db = await livresOuvre(); } catch { return []; }
  try {
    const tous = await new Promise((ok) => {
      const q = db.transaction("archives").objectStore("archives").getAll();
      q.onsuccess = () => ok(q.result || []);
      q.onerror = () => ok([]);
    });
    for (const x of tous) if (!(maintenant - x.maj < LIVRES_VIE)) livresFin(x.cle);
    return tous.filter((x) => maintenant - x.maj < LIVRES_VIE);
  } finally { db.close(); }
}
// « TÉLÉCHARGER TOUT » DE LA PAGE EN LIGNE : une archive ZIP écrite EN FLUX,
// sans compression (les octets rendus sont ceux des fichiers), taille connue
// d'avance (le navigateur montre une vraie progression).
// POURQUOI ICI : aucun serveur n'assemble l'archive, le service worker la
// construit pendant qu'il déchiffre. n°548 (Evan : « plusieurs fichiers en un
// seul envoi ») : au-delà de 4 Go ou 65 535 fichiers l'archive passe en ZIP64,
// jamais plus un téléchargement par fichier.
// n°15 (09/12/2026, Evan : « Télécharger tout », 112 fichiers ⇒ « Échec de 1 téléchargement ») :
// CAUSE : un seul flux pour toute l'archive ; un refus (403, 429, coupure) sur UN fichier
// levait l'erreur du flux entier, sans nouvel essai.
// VERROU (`un`) : un fichier ne peut faire échouer que LUI : 4 essais (attente exponentielle
// avec part aléatoire, « Retry-After » respecté pour 429 et 403 de quota), un essai repris
// après coupure saute les octets déjà écrits ; un échec définitif n'entre pas dans le
// répertoire central, l'archive se termine avec les autres et `A-LIRE-fichiers-manquants.txt`
// qui les nomme. Seule une archive dont AUCUN fichier n'arrive échoue (raison du dernier).
// Les ratés : `o.rate(manquants)` et `flux.manquants` ({i rang, nom, statut HTTP, raison}).
// n°20 (Evan, archive figée à 83 % puis « Reconnexion » en boucle) : un refus NOMMÉ (`motif`,
// refus.js) a sa conduite : quota du fichier ou du jour = aucun essai avant l'heure (le fichier
// manque, avec son heure) ; limite par minute = attente puis nouvel essai ; anti-abus = le
// calendrier 30 s, 2 min, 10 min (`o.paliers`), puis les fichiers restants ne sont PAS lus :
// l'archive se termine et la page propose la suite à l'heure dite. `o.attente` annonce chaque
// attente ; `o.livre(rang)` dit qu'un fichier est parti vers le navigateur (carnet livres.js).
// OFFRE : zip64, zipTaille, zipFlux, ALIRE, pause, ditRate.

const LIMITE = 0xffffffff;
const TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc(c, octets) {
  c = ~c;
  for (let i = 0; i < octets.length; i++) c = TABLE[(c ^ octets[i]) & 0xff] ^ (c >>> 8);
  return ~c >>> 0;
}

function dos(secondes) {
  const d = new Date((secondes || 0) * 1000);
  const an = Math.max(1980, d.getFullYear());
  return [(d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
    ((an - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()];
}

const nomOctets = (nom) => new TextEncoder().encode(nom);

function simple(entrees) {
  return entrees.reduce((s, e) => s + 30 + 16 + 46 + 2 * nomOctets(e.nom).length + e.taille, 22);
}

// ZIP64 seulement quand il le faut (les vieux lecteurs lisent le ZIP simple) ;
// `force` : le banc prouve l'archive ZIP64 sans écrire 4 Go.
function zip64(entrees, force = false) {
  return force || entrees.length >= 0xffff || simple(entrees) >= LIMITE;
}

function zipTaille(entrees, force = false) {
  // VERROU : une taille illisible ne dégrade jamais l'archive en silence.
  if (!entrees.every((e) => Number.isSafeInteger(e.taille) && e.taille >= 0)) throw new Error("taille");
  if (!zip64(entrees, force)) return simple(entrees);
  return entrees.reduce((s, e) => s + 30 + 20 + 24 + 46 + 28 + 2 * nomOctets(e.nom).length + e.taille,
    56 + 20 + 22);
}

function entete(sig, champs) {
  const taille = champs.reduce((s, [n]) => s + n, 0);
  const b = new Uint8Array(taille), v = new DataView(b.buffer);
  let p = 0;
  v.setUint32(p, sig, true); p += 4;
  for (const [n, x] of champs.slice(1)) {
    if (x instanceof Uint8Array) b.set(x, p);
    else if (n === 2) v.setUint16(p, x, true);
    else if (n === 8) v.setBigUint64(p, BigInt(x), true);
    else v.setUint32(p, x, true);
    p += n;
  }
  return b;
}

const ALIRE = "A-LIRE-fichiers-manquants.txt";
const ESSAIS = 4, BASE = 1000, PLAFOND = 60000;
const DITS = { bloque_google: "accès limité par le stockage en ligne", bloque: "stockage en ligne saturé",
  introuvable: "fichier retiré", corrompu: "fichier arrivé abîmé", reseau: "connexion coupée" };
// Pourquoi un fichier manque, en clair (À LIRE et bilan de la page : une seule source).
const ditRate = (m) => (m.statut === 403 && m.raison === "reseau" ? "accès refusé par le stockage en ligne"
  : DITS[m.raison] || DITS.reseau);
const dort = (ms) => new Promise((ok) => setTimeout(ok, ms));
const zfaute = (raison, quoi) => Object.assign(new Error(quoi), { raison });
const normalise = (x) => (typeof x === "string" ? { raison: x }
  : { raison: (x && x.raison) || "reseau", statut: x && x.statut, apres: x && x.apres, motif: (x && x.motif) || "" });
const ARRET_NET = new Set(["quota_fichier", "quota_jour"]);     // n°20 : aucun essai avant l'heure

// L'attente avant l'essai k+1 : « Retry-After » s'il est dit (429, quota), sinon exponentielle.
function pause(err, k, base = BASE, alea = Math.random) {
  if (err.apres > 0 && (err.statut === 429 || err.raison === "bloque")) return Math.min(err.apres, PLAFOND);
  return Math.min(PLAFOND, base * 2 ** (k - 1) + Math.floor(alea() * base));
}

function texteALire(manquants, dit = ditRate) {
  const n = manquants.length;
  return `Fichiers manquants dans cette archive\n\n${n} fichier${n > 1 ? "s n'ont" : " n'a"} pas pu être ` +
    `téléchargé${n > 1 ? "s" : ""} :\n` + manquants.map((m) => `  • ${m.nom} (élément ${m.i}` +
    `${m.statut ? ", HTTP " + m.statut : ""} : ${dit(m)})`).join("\n") +
    `\n\nRevenez sur la page du partage et touchez « Réessayer » : seuls ces fichiers repartent.\n`;
}

// entrees : [{nom, taille, date, flux: () => Promise<ReadableStream>}] ; chaque flux doit
// rendre exactement `taille` octets. o : {essais, base, alea, attend, rate} (banc : injectés).
// n°662 l.11 : `o.signal` (arrêt demandé par la croix) : plus AUCUN essai ni pause, le flux
// lève « arrete » ; `cancel()` (navigateur qui abandonne) clôt la boucle de même.
function zipFlux(entrees, force = false, o = {}) {
  const z = zip64(entrees, force), PLEIN = 0xffffffff, version = z ? 45 : 20;
  const essais = o.essais || ESSAIS, base = o.base ?? BASE, alea = o.alea || Math.random;
  const attend = o.attend || dort, central = [], manquants = [];
  const quand = o.quand || ((err, n) => Date.now() + pause(err, n, base, alea));
  let i = 0, pos = 0, fin = false, suite = o.suite || 0, abandon = null, parti = -1;
  const manque = (e, rang, err, j = 0) => manquants.push({ i: rang + 1, nom: e.nom, statut: err.statut || 0,
    raison: err.raison, ...(err.motif ? { motif: err.motif, jusqua: j } : {}) });
  const arrete = () => fin === "arrete" || (o.signal && o.signal.aborted);
  const halte = () => zfaute("arrete", "arrêt demandé");
  // Une pause entre deux essais, abrégée par l'arrêt (rien ne reste en attente).
  const patiente = (ms) => (o.signal ? Promise.race([attend(ms), new Promise((ok) =>
    o.signal.addEventListener("abort", ok, { once: true }))]) : attend(ms));

  // Une entrée : en-tête local posé au premier octet, données, descripteur, fiche centrale.
  async function un(sortie, e, rang) {
    if (rang >= 0 && abandon) return manque(e, rang, abandon, abandon.jusqua);   // n°20 : partage bloqué
    if (rang >= 0 && e.jusqua > Date.now()) return manque(e, rang, { raison: "bloque", statut: 403, motif: "quota_fichier" }, e.jusqua);
    const nom = nomOctets(e.nom), [heure, jour] = dos(e.date);
    let c = 0, n = 0, ici = -1, err = null;
    const pose = () => {
      if (ici >= 0) return;
      const local = entete(0x04034b50, [[4], [2, version], [2, 0x0808], [2, 0], [2, heure], [2, jour],
        [4, 0], [4, z ? PLEIN : e.taille], [4, z ? PLEIN : e.taille], [2, nom.length], [2, z ? 20 : 0],
        [nom.length, nom], ...(z ? [[2, 1], [2, 16], [8, e.taille], [8, e.taille]] : [])]);
      ici = pos;
      sortie.enqueue(local);
      pos += local.length;
    };
    for (let k = 1; k <= essais; k++) {
      let lecteur = null;
      if (arrete()) throw halte();                     // VERROU l.11 : aucun essai après l'arrêt
      try {
        lecteur = (await e.flux()).getReader();
        let lu = 0;
        for (;;) {
          const { done, value } = await lecteur.read();
          if (done) break;
          const debut = lu;
          lu += value.length;
          if (lu <= n) continue;                       // déjà écrit par un essai d'avant
          const v = debut < n ? value.subarray(n - debut) : value;
          if (n + v.length > e.taille) throw zfaute("corrompu", "taille");
          pose();
          c = crc(c, v);
          n += v.length;
          pos += v.length;
          sortie.enqueue(v);
        }
        if (n !== e.taille) throw zfaute("corrompu", "taille");
        pose();
        const fin = entete(0x08074b50, z ? [[4], [4, c], [8, n], [8, n]] : [[4], [4, c], [4, n], [4, n]]);
        sortie.enqueue(fin);
        pos += fin.length;
        central.push(entete(0x02014b50, [[4], [2, version], [2, version], [2, 0x0808], [2, 0], [2, heure],
          [2, jour], [4, c], [4, z ? PLEIN : n], [4, z ? PLEIN : n], [2, nom.length], [2, z ? 28 : 0],
          [2, 0], [2, 0], [2, 0], [4, 0], [4, z ? PLEIN : ici], [nom.length, nom],
          ...(z ? [[2, 1], [2, 24], [8, n], [8, n], [8, ici]] : [])]));
        suite = 0;
        parti = rang;
        return;
      } catch (x) {
        if (lecteur) lecteur.cancel().catch(() => {});
        if (arrete()) throw halte();                   // un arrêt n'est jamais un raté à réessayer
        err = normalise(x);
        if (ARRET_NET.has(err.motif)) return manque(e, rang, err, quand(err, 1));
        if (err.raison === "introuvable") break;
        if (err.motif === "anti_abus" || err.motif === "minute") {
          const n = ++suite;
          if (err.motif === "anti_abus" && n > (o.paliers ?? 3)) {       // la suite attendra l'heure
            abandon = { ...err, jusqua: quand(err, n) };
            return manque(e, rang, abandon, abandon.jusqua);
          }
          if (err.motif === "anti_abus") k--;                            // bornée par les paliers
          else if (k === essais) break;
          const j = quand(err, n);
          if (o.attente) o.attente({ motif: err.motif, jusqua: j, i: rang + 1 });
          await patiente(Math.max(0, j - Date.now()));
          continue;
        }
        if (k === essais) break;
        await patiente(pause(err, k, base, alea));
      }
    }
    manque(e, rang, err, err.motif ? quand(err, suite || 1) : 0);
  }

  function termine(sortie) {
    const debut = pos, nb = central.length;
    let taille = 0;
    for (const c of central) { sortie.enqueue(c); taille += c.length; }
    if (z) {
      sortie.enqueue(entete(0x06064b50, [[4], [8, 44], [2, 45], [2, 45], [4, 0], [4, 0],
        [8, nb], [8, nb], [8, taille], [8, debut]]));
      sortie.enqueue(entete(0x07064b50, [[4], [4, 0], [8, debut + taille], [4, 1]]));
    }
    sortie.enqueue(entete(0x06054b50, [[4], [2, 0], [2, 0], [2, z ? 0xffff : nb],
      [2, z ? 0xffff : nb], [4, z ? PLEIN : taille], [4, z ? PLEIN : debut], [2, 0]]));
    sortie.close();
  }

  const flux = new ReadableStream({
    async pull(sortie) {
      if (parti >= 0 && o.livre) o.livre(parti);     // le navigateur a repris : le fichier est parti
      parti = -1;
      if (fin) return;
      while (i < entrees.length) {                  // un raté n'écrit rien : le suivant tout de suite
        const avant = pos;
        await un(sortie, entrees[i], i++);
        if (pos > avant) return;
      }
      fin = true;
      if (o.rate) o.rate(manquants.slice());
      if (manquants.length && manquants.length === entrees.length) {
        const m = manquants[manquants.length - 1];
        throw Object.assign(zfaute(m.raison, "aucun fichier"), m.motif ? { motif: m.motif, jusqua: m.jusqua } : {});
      }
      if (manquants.length) {
        const octets = new TextEncoder().encode(texteALire(manquants, o.dit));
        await un(sortie, { nom: ALIRE, taille: octets.length, date: Date.now() / 1000,
          flux: async () => new Blob([octets]).stream() }, -1);
      }
      if (parti >= 0 && o.livre) o.livre(parti);
      parti = -1;
      termine(sortie);
    },
    cancel() { fin = "arrete"; },
  });
  return Object.assign(flux, { manquants });
}
// LE SERVICE WORKER DE LA PAGE EN LIGNE : il rend chaque téléchargement EN FLUX,
// déchiffré pendant qu'il arrive, comme un vrai fichier du site (nom, taille,
// progression du navigateur), sans jamais tout garder en mémoire.
// POURQUOI : l'espace en ligne ne sert que du chiffré ; sans service worker la
// page devrait tout déchiffrer en mémoire avant d'offrir le fichier (repli
// gardé dans `page.js` pour les navigateurs qui le refusent).
// Assemblé par `outils/page_en_ligne.py` : noyau.js + zip.js + ce fichier, en
// un seul script classique (un service worker module n'est pas partout).
// n°548 : `dl/<id>` peut être ouvert AVANT que la demande arrive (le clic part
// dans le geste du receveur : aucune confirmation du navigateur), il l'attend ;
// `voir/<id>` sert la visionneuse EN LIGNE (type de la liste fermée, réutilisable
// 10 min pour les lecteurs audio et vidéo) ; « avance » dit aussi le total ;
// « purge » (garde-fou de garde.js) oublie toute demande.
// n°660 : « recu » dès que le lien `dl/` trouve sa demande, « coupe » si le
// navigateur abandonne le flux avant 1 Mio (moteur WebKit : 0 octet enregistré) :
// la page (garde-fou de charge.js) reprend alors par la mémoire.
// n°15 : une archive ne fait plus échouer tout le .zip pour UN fichier : chaque fichier
// a ses essais (zip.js, VERROU), plus de sonde du premier fichier ; l'archive n'annonce
// plus de taille (un fichier manquant la raccourcit : une taille promise ferait échouer
// le téléchargement entier) ; « fini » porte `manquants` ({i, statut, raison}, jamais un nom).
// n°17 : une réponse de l'espace attendue au plus `DELAI_REPONSE` ms, un flux muet 30 s
// est coupé (« reseau », réessayé) ; la raison porte statut HTTP et « Retry-After ».
// n°662 l.11 (Evan : « il manque une croix pour stopper le téléchargement en cours ») :
// « arrete » {id} coupe VRAIMENT : chaque demande porte UN AbortController (`d.arret`) que
// partagent toutes ses lectures (fetch, archive, flux muet) ; arrêtée, la réponse au
// navigateur ÉCHOUE (aucun fichier conclu), la demande est oubliée, et l'arrêt est
// accusé (« arrete », que la page attend). VERROU : `clair` refuse toute lecture d'une
// demande arrêtée, et un arrêt ne dit jamais « coupe » ni « erreur » (il n'est pas une
// panne, rien ne repart). Un arrêt qui précède sa demande est retenu 2 min (`ARRETES`).
// n°20 (Evan : archive figée à 83 % quand le téléphone a gelé l'onglet) : l'archive est lue,
// déchiffrée et assemblée ICI, la page ne fait qu'afficher ; chaque fichier parti vers le
// navigateur est noté au carnet (livres.js, fiche `d.cle`) : une archive morte quand même se
// reprend sans relire un fichier livré. Un refus est NOMMÉ (`motif`) et daté (refus.js `jusqua`) ;
// une lecture refusée sans réponse lisible sonde notre page (`sonde`) avant de dire « réseau ».
// « actifs » : la page demande quelles archives vivent encore (une fiche sans archive = morte).
// CONSOMME : dechiffreur, raison, motif, sonde, apres, DELAI_REPONSE (noyau.js), jusqua, courte
// (refus.js), livresDebut, livresLivre, livresFin (livres.js), zipFlux, zipTaille, ditRate (zip.js).

const ATTENTE = new Map();
const ATTENDUS = new Map();          // n°548 : un lien `dl/` cliqué AVANT que sa demande arrive
const EN_COURS = new Map();          // l.11 : les demandes servies, pour les arrêter
const ARRETES = new Set();           // l.11 : arrêts arrivés avant (ou pendant) leur demande
const VOIR_S = 600000, PRET_S = 120000, DELAI_DEMANDE = 15000, COUPE_AVANT = 1 << 20, MUET = 30000;
// Ce qu'une visionneuse reçoit EN LIGNE : liste fermée (jamais HTML ni SVG,
// rien d'exécutable sur l'origine de la page), le reste part en téléchargement.
const VUS = /^(image\/(png|jpeg|gif|webp|avif|bmp)|application\/pdf|audio\/[a-z0-9.+-]+|video\/[a-z0-9.+-]+|text\/plain; charset=utf-8)$/;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("message", (e) => {
  const d = e.data;
  if (d && d.type === "purge") { ATTENTE.clear(); return; }      // garde-fou de la page (garde.js)
  if (d && d.type === "actifs") return e.source && e.source.postMessage({ type: "actifs",
    cles: [...EN_COURS.values()].map((x) => x.cle).filter(Boolean) });
  if (d && d.type === "arrete" && /^[a-z0-9]{24}$/.test(d.id)) return arrete(d.id, e.source);
  if (!d || d.type !== "prepare" || !/^[a-z0-9]{24}$/.test(d.id) || ARRETES.has(d.id)) return;
  const entree = Object.assign({}, d, { client: e.source && e.source.id, arret: new AbortController() });
  ATTENTE.set(d.id, entree);
  setTimeout(() => ATTENTE.delete(d.id), d.voir ? VOIR_S : PRET_S);
  const attend = ATTENDUS.get(d.id);
  if (attend) { ATTENDUS.delete(d.id); attend(entree); }
  if (e.ports && e.ports[0]) e.ports[0].postMessage("pret");
});

// l.11 : tout s'arrête (lectures, archive, réponse), la demande est oubliée, l'arrêt accusé.
function arrete(id, source) {
  ARRETES.add(id);
  setTimeout(() => ARRETES.delete(id), PRET_S);
  ATTENTE.delete(id);
  const attend = ATTENDUS.get(id);
  if (attend) { ATTENDUS.delete(id); attend(null); }
  const d = EN_COURS.get(id);
  if (d) { d.arret.abort(); EN_COURS.delete(id); if (d.cle) livresFin(d.cle); if (d.sortie) try { d.sortie.error(new Error("arrêt")); } catch { /* déjà close */ } }
  if (source) source.postMessage({ id, type: "arrete" });
}

// La demande d'un identifiant : tout de suite, ou dès qu'elle arrive (15 s au plus).
function demande(id) {
  const d = ATTENTE.get(id);
  if (d) return Promise.resolve(d);
  return new Promise((ok) => {
    ATTENDUS.set(id, ok);
    setTimeout(() => { if (ATTENDUS.get(id) === ok) { ATTENDUS.delete(id); ok(null); } }, DELAI_DEMANDE);
  });
}

// n°662 l.26 : la page passe TOUJOURS par le réseau (jamais une copie gardée par le navigateur,
// cause de « copie hors ligne » et des listes anciennes), un second essai, puis, sans réseau, une
// page à nous qui le dit et offre « Réessayer ».
const HORS = "<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width'><title>Hors connexion</title>"
  + "<body style='margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0d12;color:#e8eaf0;font:16px Manrope,system-ui,sans-serif'>"
  + "<div style='text-align:center;padding:24px'><p class=dos-hors>Hors connexion, la liste peut être ancienne.</p>"
  + "<button onclick='location.reload()' style='font:inherit;padding:10px 22px;border-radius:999px;border:0'>Réessayer</button></div>";
const reseau = (u) => fetch(u, { cache: "no-store", credentials: "same-origin" });
// UNE route des flux (téléchargement, visionneuse) pour les deux écouteurs. Un lien /dl/ suivi par
// le navigateur est une NAVIGATION : donnée au réseau, elle rendait un 404 et aucun fichier
// (cas_apercu_au_navigateur rouge, 09/12/2026). Ordre : l'écouteur des flux d'abord.
const FLUX = /\/(dl|voir)\/([a-z0-9]{24})$/;
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  const m = FLUX.exec(u.pathname);
  if (u.origin !== self.location.origin || !m) return;
  e.respondWith(demande(m[2]).then((d) => {
    if (!d) return new Response(null, { status: 204 });
    if (m[1] === "dl") { ATTENTE.delete(m[2]); dit(d, { type: "recu" }); return sert(d, false); }
    return d.voir ? sert(d, true) : new Response(null, { status: 204 });
  }));
});
self.addEventListener("fetch", (e) => {
  if (e.request.mode !== "navigate" || new URL(e.request.url).origin !== self.location.origin) return;
  if (FLUX.test(new URL(e.request.url).pathname)) return;        // VERROU : un flux n'est jamais une page
  const u = e.request.url;
  e.respondWith(reseau(u).catch(() => reseau(u)).catch(() =>
    new Response(HORS, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } })));
});

async function dit(d, message) {
  if (d.arret && d.arret.signal.aborted && message.type !== "arrete") return;   // VERROU l.11
  const c = d.client && await self.clients.get(d.client);
  if (c) c.postMessage(Object.assign({ id: d.id }, message));
}

// Le flux clair d'un élément ; lève {raison, statut, apres} si l'espace refuse.
async function clair(el, d) {
  if (d.arret.signal.aborted) {                 // GARDE-FOU l.11 : une lecture après l'arrêt
    console.warn("[garde n°11] lecture refusée : téléchargement arrêté");
    throw { raison: "arrete" };
  }
  const arret = new AbortController();
  d.arret.signal.addEventListener("abort", () => arret.abort(), { once: true });
  let t = setTimeout(() => arret.abort(), DELAI_REPONSE), r;
  try { r = await fetch(el.url, { credentials: "omit", cache: "no-store", signal: arret.signal }); }
  catch {
    clearTimeout(t);                          // n°20 : notre page répond = blocage, pas réseau
    if (!arret.signal.aborted && await sonde()) throw { raison: "bloque_google", motif: "anti_abus" };
    throw { raison: "reseau" };
  }
  clearTimeout(t);
  if (!r.ok) {
    const type = r.headers.get("Content-Type") || "", corps = await r.text().catch(() => "");
    throw { raison: raison(r.status, corps, type), motif: motif(r.status, corps, type), statut: r.status, apres: apres(r) };
  }
  const veille = new TransformStream({       // un flux muet MUET ms est coupé, puis réessayé
    start() { t = setTimeout(() => arret.abort(), MUET); },
    transform(b, s) { clearTimeout(t); t = setTimeout(() => arret.abort(), MUET); s.enqueue(b); },
    flush() { clearTimeout(t); },
  });
  return r.body.pipeThrough(veille).pipeThrough(dechiffreur(el.cle));
}

function compte(d, flux, total) {
  let n = 0, dernier = 0;
  return flux.pipeThrough(new TransformStream({
    transform(b, s) {
      n += b.length;
      s.enqueue(b);
      const t = Date.now();
      if (t - dernier > 250) { dernier = t; dit(d, { type: "avance", octets: n, total }); }
    },
    flush() {
      if (d.cle) livresFin(d.cle);           // n°20 : archive menée au bout, plus rien à reprendre
      dit(d, { type: "fini", octets: n, total, manquants: d.manquants || [] });
    },
  }));
}

function nomEntete(nom) {
  const propre = Array.from(nom, (c) => (c >= " " && c <= "~" && !"\"\\;".includes(c) ? c : "_"))
    .join("").trim() || "fichier";
  return "attachment; filename=\"" + propre.slice(0, 150) + "\"; filename*=UTF-8''" +
    encodeURIComponent(nom).slice(0, 600);
}

async function sert(d, voir) {
  let flux, taille;
  try {
    if (d.zip) {
      const entrees = d.elements.map((el) => ({ nom: el.nom, taille: el.t, date: el.d, jusqua: el.jusqua || 0,
        flux: () => clair(el, d) }));
      if (d.cle) await livresDebut(d.cle, d.nom, d.elements.map((el) => el.f), d.id);
      flux = zipFlux(entrees, false, { signal: d.arret.signal, suite: d.suite || 0,
        quand: (err, k) => jusqua(err.motif, Date.now(), k, err.apres),
        attente: (a) => dit(d, { type: "attente", ...a }), dit: (m) => courte(m) || ditRate(m),
        livre: (rang) => d.cle && d.elements[rang] && livresLivre(d.cle, d.elements[rang].f),
        rate: (m) => { d.manquants = m.map(({ i, statut, raison: q, motif: mo, jusqua: j }) =>
          ({ i, statut, raison: q, ...(mo ? { motif: mo, jusqua: j } : {}) })); } });
      taille = zipTaille(entrees);
    } else {
      const q = d.elements[0].jusqua || 0;   // n°20 : quota connu du fichier, aucun essai avant l'heure
      if (q > Date.now()) throw { raison: "bloque", statut: 403, motif: "quota_fichier", jusqua: q };
      flux = await clair(d.elements[0], d);
      taille = d.elements[0].t;
    }
  } catch (err) {
    dit(d, erreur(err));
    return new Response(null, { status: 204 });
  }
  if (d.arret.signal.aborted) return new Response(null, { status: 204 });
  EN_COURS.set(d.id, d);
  const vu = voir && !d.zip && VUS.test(d.mime || "");
  const tetes = { "Content-Type": vu ? d.mime : "application/octet-stream",
    "Content-Disposition": vu ? "inline" : nomEntete(d.nom),
    "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
  if (!d.zip) tetes["Content-Length"] = String(taille);      // n°15 : jamais pour une archive
  return new Response(compte(d, surveille(d, flux), taille), { headers: tetes });
}

// L'échec dit à la page : raison, et pour un refus nommé son motif et son heure (n°20).
const erreur = (err) => Object.assign({ type: "erreur", raison: (err && err.raison) || "reseau" },
  err && err.motif ? { motif: err.motif, jusqua: err.jusqua || jusqua(err.motif, Date.now(), 1, err.apres) } : {});

// Une coupure EN COURS (réseau, blocage, morceau abîmé) : la page le dit avec
// « Réessayer », le navigateur voit un téléchargement échoué, jamais un faux fichier.
function surveille(d, flux) {
  const lecteur = flux.getReader();
  let n = 0;
  return new ReadableStream({
    start(s) { d.sortie = s; },
    async pull(s) {
      try {
        const { done, value } = await lecteur.read();
        if (done) s.close(); else { n += value.length; s.enqueue(value); }
        if (done) EN_COURS.delete(d.id);
      } catch (err) {
        EN_COURS.delete(d.id);
        dit(d, erreur(err));                                                  // muet après un arrêt
        try { s.error(err); } catch { /* déjà en échec (arrêt) */ }
      }
    },
    cancel(r) {
      EN_COURS.delete(d.id);
      if (n < COUPE_AVANT) dit(d, { type: "coupe" });          // n°660 (muet après un arrêt)
      d.arret.abort();                                          // l.11 : plus rien ne se lit
      return lecteur.cancel(r);
    },
  });
}
