// OÙ MÈNE UN LIEN BASCULÉ (n°535, 06/12/2026) : la page en ligne suit l'aiguillage.
// POURQUOI : un partage change de mode sans que son lien change. Deux cas arrivent ici :
//  · un lien EN LIGNE dont le partage vit maintenant sur le PC : son index est un
//    RENVOI chiffré par la racine du lien (`SNR1`, même format que
//    `songenuage/chiffre.py`) ⇒ on repart vers la page relais du PC ;
//  · un lien DU PC dont la boîte publique a oublié l'aiguillage (PC éteint plus
//    de 12 h) : la page relais envoie `#b.<jeton>.<clé du poste>` ; on lit
//    l'INSCRIPTION du poste (à côté du relais, signée par sa clé), puis sa BOÎTE
//    DURABLE (fichier public), puis l'entrée de ce lien, signée elle aussi.
// Aucune signature fausse n'est suivie.
// MAQUETTE 3 (09/12/2026, Evan : « un loader qui fasse comme s'il y avait une maintenance
// ou que le lien allait se reconnecter ») : ordinateur éteint, tunnel fermé ou réseau
// coupé = « Reconnexion… » qui réessaie seule (`reconnecte`), puis abandon propre ; le
// journal (`note`, `journal`) suit la visite d'une page à l'autre (relais compris) et
// ne garde que des FAITS : jamais d'adresse, de jeton, de clé ni de code.
// OFFRE : estRenvoi, ouvreRenvoi, parBoite, reconnecte, note, journal, oublieJournal.

const sub = globalThis.crypto.subtle;
const txt = new TextEncoder();
const RENVOI = [0x53, 0x4e, 0x52, 0x31];          // "SNR1"
const VERS_PC = /^[A-Za-z0-9_-]{20,64}\.[A-Za-z0-9_-]{43}$/;
const EN_LIGNE = /^[A-Za-z0-9_-]{10,200}\.[A-Za-z0-9_-]{43}(\.c\d{1,2})?$/;

function deb64(t) {
  const b = atob(t.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - t.length % 4) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}

async function hex(texte, n = 16) {
  const h = new Uint8Array(await sub.digest("SHA-256", txt.encode(texte)));
  return Array.from(h.slice(0, n), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function estRenvoi(octets) {
  const o = new Uint8Array(octets);
  return o.length > 30 && RENVOI.every((v, i) => o[i] === v);
}

// Les octets d'un renvoi → "<jeton>.<clé du poste>" (ou une erreur).
export async function ouvreRenvoi(racine, octets) {
  const o = new Uint8Array(octets).slice(4);
  const base = await sub.importKey("raw", racine, "HKDF", false, ["deriveBits"]);
  const bits = await sub.deriveBits({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(32),
    info: txt.encode("songe-nuage/renvoi") }, base, 256);
  const k = await sub.importKey("raw", bits, "AES-GCM", false, ["decrypt"]);
  const clair = await sub.decrypt({ name: "AES-GCM", iv: o.slice(0, 12),
    additionalData: txt.encode("songe-nuage/renvoi") }, k, o.slice(12));
  const l = JSON.parse(new TextDecoder().decode(clair)).l;
  if (!VERS_PC.test(l)) throw new Error("renvoi");
  return l;
}

async function signe(cle, scelle) {
  const [c, s] = String(scelle || "").split(".");
  if (!c || !s) return null;
  const charge = deb64(c);
  if (!await sub.verify({ name: "Ed25519" }, cle, deb64(s), charge)) return null;
  return JSON.parse(new TextDecoder().decode(charge));
}

async function versEnLigne(jeton, v) {
  const brut = deb64(v);
  const k = await sub.importKey("raw", await sub.digest("SHA-256", txt.encode("songe-partage:vers:" + jeton)),
    { name: "AES-GCM" }, false, ["decrypt"]);
  const f = new TextDecoder().decode(await sub.decrypt({ name: "AES-GCM", iv: brut.slice(0, 12) }, k, brut.slice(12)));
  if (!EN_LIGNE.test(f)) throw new Error("vers");
  return f;
}

// "#b.<jeton>.<clé>" → {f: fragment en ligne} | {pc: true} | null (rien d'inscrit).
// `lit(id)` rend la réponse d'un fichier public de l'espace en ligne.
export async function parBoite(jeton, pub, relais, lit) {
  const cle = await sub.importKey("raw", deb64(pub), { name: "Ed25519" }, false, ["verify"]);
  const r = await fetch(relais + "boites/" + (await hex("songe-nuage:boite:" + pub)) + ".json",
    { cache: "no-store", credentials: "omit" });
  if (r.status === 404) return null;
  if (!r.ok) throw "reseau";
  const ins = await signe(cle, (await r.json()).s);
  if (!ins || typeof ins.d !== "string") return null;
  const b = await lit(ins.d);
  if (!b.ok) throw b.status === 404 ? "introuvable" : "reseau";
  const entree = (await b.json())["dream-" + (await hex("songe-partage:" + jeton))];
  const m = entree ? await signe(cle, entree) : null;
  if (!m) return null;
  if (typeof m.v === "string") return { f: await versEnLigne(jeton, m.v) };
  return m.p ? { pc: true } : null;
}

// LE JOURNAL D'UNE VISITE : heure + fait, 40 lignes, en stockage de session (`dos-*`,
// gardé par la purge de garde.js) pour survivre aux allers-retours avec la page relais.
const JOURNAL = "dos-journal", ESSAIS = "dos-essais";
const lu = (k, d) => { try { return JSON.parse(sessionStorage.getItem(k)) ?? d; } catch { return d; } };
const ecrit = (k, v) => { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch { /* privé */ } };

export function note(fait) {
  const d = new Date(), h = [d.getHours(), d.getMinutes(), d.getSeconds()]
    .map((n) => String(n).padStart(2, "0")).join(":");
  ecrit(JOURNAL, [...lu(JOURNAL, []), h + "  " + String(fait).slice(0, 120)].slice(-40));
}
export const journal = () => lu(JOURNAL, []);
export function oublieJournal() {
  try { sessionStorage.removeItem(JOURNAL); sessionStorage.removeItem(ESSAIS); } catch { /* */ }
}

// Les passages par la page relais déjà faits pendant cette visite (boucle bornée).
export function passages(ajoute = 0) {
  const n = Number(lu(ESSAIS, 0)) + ajoute;
  if (ajoute) ecrit(ESSAIS, n);
  return n;
}

// « Reconnexion… » : `essai()` rend vrai quand c'est revenu ; toutes les `pas` ms,
// `max` fois au plus, puis `abandon()`. `montre(n)` dit l'essai en cours. Rend un arrêt.
export function reconnecte({ essai, montre, abandon, pas = 4000, max = 30 }) {
  let n = 0, fini = false, t = 0;
  const tour = async () => {
    if (fini) return;
    n++;
    montre(n);
    let ok = false;
    try { ok = await essai(n); } catch (e) { note("essai " + n + " : " + (typeof e === "string" ? e : "échec")); }
    if (fini || ok) return;
    if (n >= max) { fini = true; return abandon(); }
    t = setTimeout(tour, pas);
  };
  t = setTimeout(tour, 0);
  return () => { fini = true; clearTimeout(t); };
}
