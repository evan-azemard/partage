// Assemblé par page_en_ligne.py : noyau.js + zip.js + sw.js.
// LE NOYAU DE LA PAGE « EN LIGNE » (songe-nuage, 05/12/2026) : lire le lien,
// refaire la clé, ouvrir l'index, déchiffrer un fichier EN FLUX.
// POURQUOI : le receveur déchiffre dans son navigateur ; la clé vit après le `#`
// du lien et n'est jamais envoyée. Même format que `songenuage/chiffre.py`
// (prouvé par `banc-nuage --page`, qui déchiffre sous node des fichiers
// chiffrés par Python). Module sans dépendance : page, service worker et banc.
// OFFRE : lien, cle, cleElement, ouvreIndex, dechiffreur, raison, lisible.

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

// L'index chiffré → l'objet ; lève une erreur si la clé (le code) est fausse.
async function ouvreIndex(k, octets) {
  const o = new Uint8Array(octets);
  const c = await aes(await hkdf(k, "songe-nuage/index"));
  const clair = await sub.decrypt({ name: "AES-GCM", iv: o.slice(0, 12),
    additionalData: txt.encode("songe-nuage/index") }, c, o.slice(12));
  return JSON.parse(new TextDecoder().decode(clair));
}

function nonce(i) {
  const n = new Uint8Array(12);
  new DataView(n.buffer).setBigUint64(4, BigInt(i));
  return n;
}

// Flux d'octets chiffrés → flux du clair. Un bloc n'est déchiffré qu'une fois
// le suivant commencé (le DERNIER porte "f") : un fichier tronqué échoue.
function dechiffreur(cleAes) {
  let tampon = new Uint8Array(0), m = 0, i = 0;
  const colle = (a, b) => { const c = new Uint8Array(a.length + b.length); c.set(a); c.set(b, a.length); return c; };
  const bloc = async (octets, dernier) => new Uint8Array(await sub.decrypt({ name: "AES-GCM",
    iv: nonce(i++), additionalData: txt.encode(dernier ? "f" : "m") }, cleAes, octets));
  return new TransformStream({
    async transform(morceau, sortie) {
      tampon = colle(tampon, new Uint8Array(morceau));
      if (!m) {
        if (tampon.length < 8) return;
        if (ENTETE.some((v, j) => tampon[j] !== v)) throw new Error("entete");
        m = new DataView(tampon.buffer, tampon.byteOffset).getUint32(4) + 16;
        tampon = tampon.slice(8);
      }
      while (tampon.length > m) {
        sortie.enqueue(await bloc(tampon.slice(0, m), false));
        tampon = tampon.slice(m);
      }
    },
    async flush(sortie) {
      if (!m || !tampon.length) throw new Error("tronque");
      sortie.enqueue(await bloc(tampon, true));
    },
  });
}

// Réponse de l'espace en ligne → raison lisible (le receveur ne voit jamais
// le nom du service, seulement ce qui se passe et quoi faire).
function raison(statut, corps) {
  const c = String(corps || "");
  if (statut === 403 && /downloadQuotaExceeded|rateLimitExceeded|userRateLimitExceeded/.test(c))
    return "bloque";
  if (statut === 404) return "introuvable";
  if (statut === 429 || statut >= 500) return "bloque";
  return "reseau";
}

const PHRASES = {
  bloque: "Ce partage a été très téléchargé et son espace le freine un moment. Réessayez plus tard.",
  introuvable: "Ce partage n'existe plus : il a pris fin ou a été retiré.",
  reseau: "La connexion a été coupée. Réessayez.",
  code: "Ce code ne correspond pas.",
  lien: "Ce lien est incomplet : recopiez-le en entier.",
  expire: "Ce partage a pris fin.",
  eteint: "L'ordinateur qui partage est éteint ou hors ligne : ce lien remarchera dès qu'il sera rallumé. Nouvel essai automatique.",
};

function lisible(o) {
  const u = ["o", "Ko", "Mo", "Go", "To"];          // comme `depot.lisible`
  let i = 0;
  while (o >= 1000 && i < u.length - 1) { o /= 1000; i++; }
  return (i ? o.toFixed(1).replace(".", ",") : String(Math.floor(o))) + " " + u[i];
}
// « TÉLÉCHARGER TOUT » DE LA PAGE EN LIGNE : une archive ZIP écrite EN FLUX,
// sans compression (les octets rendus sont ceux des fichiers), taille connue
// d'avance (le navigateur montre une vraie progression).
// POURQUOI ICI : aucun serveur n'assemble l'archive, le service worker la
// construit pendant qu'il déchiffre. Au-delà de 4 Go ou 65 000 fichiers le ZIP
// simple ne suffit plus : `zipPossible` le dit et la page télécharge un par un.
// OFFRE : zipPossible, zipTaille, zipFlux.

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

function zipTaille(entrees) {
  // VERROU : une taille illisible ne dégrade jamais l'archive en silence.
  if (!entrees.every((e) => Number.isSafeInteger(e.taille) && e.taille >= 0)) throw new Error("taille");
  return entrees.reduce((s, e) => s + 30 + 16 + 46 + 2 * nomOctets(e.nom).length + e.taille, 22);
}

function zipPossible(entrees) {
  return entrees.length < 65535 && zipTaille(entrees) < LIMITE;
}

function entete(sig, champs) {
  const taille = champs.reduce((s, [n]) => s + n, 0);
  const b = new Uint8Array(taille), v = new DataView(b.buffer);
  let p = 0;
  v.setUint32(p, sig, true); p += 4;
  for (const [n, x] of champs.slice(1)) {
    if (x instanceof Uint8Array) b.set(x, p);
    else if (n === 2) v.setUint16(p, x, true);
    else v.setUint32(p, x, true);
    p += n;
  }
  return b;
}

// entrees : [{nom, taille, date, flux: () => Promise<ReadableStream>}] ;
// chaque flux doit rendre exactement `taille` octets (sinon l'archive échoue).
function zipFlux(entrees) {
  const central = [];
  let i = 0, pos = 0;
  return new ReadableStream({
    async pull(sortie) {
      if (i === entrees.length) {
        const debut = pos;
        let taille = 0;
        for (const c of central) { sortie.enqueue(c); taille += c.length; }
        sortie.enqueue(entete(0x06054b50, [[4], [2, 0], [2, 0], [2, central.length],
          [2, central.length], [4, taille], [4, debut], [2, 0]]));
        sortie.close();
        i++;
        return;
      }
      const e = entrees[i++], nom = nomOctets(e.nom), [heure, jour] = dos(e.date);
      const local = entete(0x04034b50, [[4], [2, 20], [2, 0x0808], [2, 0], [2, heure], [2, jour],
        [4, 0], [4, e.taille], [4, e.taille], [2, nom.length], [2, 0], [nom.length, nom]]);
      const ici = pos;
      sortie.enqueue(local);
      pos += local.length;
      let c = 0, n = 0;
      const lecteur = (await e.flux()).getReader();
      for (;;) {
        const { done, value } = await lecteur.read();
        if (done) break;
        c = crc(c, value);
        n += value.length;
        sortie.enqueue(value);
      }
      if (n !== e.taille) throw new Error("taille");
      pos += n;
      sortie.enqueue(entete(0x08074b50, [[4], [4, c], [4, n], [4, n]]));
      pos += 16;
      central.push(entete(0x02014b50, [[4], [2, 20], [2, 20], [2, 0x0808], [2, 0], [2, heure],
        [2, jour], [4, c], [4, n], [4, n], [2, nom.length], [2, 0], [2, 0], [2, 0], [2, 0],
        [4, 0], [4, ici], [nom.length, nom]]));
    },
  });
}
// LE SERVICE WORKER DE LA PAGE EN LIGNE : il rend chaque téléchargement EN FLUX,
// déchiffré pendant qu'il arrive, comme un vrai fichier du site (nom, taille,
// progression du navigateur), sans jamais tout garder en mémoire.
// POURQUOI : l'espace en ligne ne sert que du chiffré ; sans service worker la
// page devrait tout déchiffrer en mémoire avant d'offrir le fichier (repli
// gardé dans `page.js` pour les navigateurs qui le refusent).
// Assemblé par `outils/page_en_ligne.py` : noyau.js + zip.js + ce fichier, en
// un seul script classique (un service worker module n'est pas partout).
// CONSOMME : dechiffreur, raison (noyau.js), zipFlux, zipTaille (zip.js).

const ATTENTE = new Map();

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("message", (e) => {
  const d = e.data;
  if (!d || d.type !== "prepare" || !/^[a-z0-9]{24}$/.test(d.id)) return;
  ATTENTE.set(d.id, Object.assign({}, d, { client: e.source && e.source.id }));
  setTimeout(() => ATTENTE.delete(d.id), 120000);
  if (e.ports && e.ports[0]) e.ports[0].postMessage("pret");
});

self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  const m = /\/dl\/([a-z0-9]{24})$/.exec(u.pathname);
  if (u.origin !== self.location.origin || !m) return;
  const d = ATTENTE.get(m[1]);
  ATTENTE.delete(m[1]);
  e.respondWith(d ? sert(d) : new Response(null, { status: 204 }));
});

async function dit(d, message) {
  const c = d.client && await self.clients.get(d.client);
  if (c) c.postMessage(Object.assign({ id: d.id }, message));
}

// Le flux clair d'un élément ; lève {raison} si l'espace refuse.
async function clair(el) {
  let r;
  try { r = await fetch(el.url, { credentials: "omit", cache: "no-store" }); }
  catch { throw { raison: "reseau" }; }
  if (!r.ok) throw { raison: raison(r.status, await r.text().catch(() => "")) };
  return r.body.pipeThrough(dechiffreur(el.cle));
}

function compte(d, flux) {
  let n = 0, dernier = 0;
  return flux.pipeThrough(new TransformStream({
    transform(b, s) {
      n += b.length;
      s.enqueue(b);
      const t = Date.now();
      if (t - dernier > 250) { dernier = t; dit(d, { type: "avance", octets: n }); }
    },
    flush() { dit(d, { type: "fini", octets: n }); },
  }));
}

function nomEntete(nom) {
  const propre = Array.from(nom, (c) => (c >= " " && c <= "~" && !"\"\\;".includes(c) ? c : "_"))
    .join("").trim() || "fichier";
  return "attachment; filename=\"" + propre.slice(0, 150) + "\"; filename*=UTF-8''" +
    encodeURIComponent(nom).slice(0, 600);
}

async function sert(d) {
  let flux, taille;
  try {
    if (d.zip) {
      const entrees = d.elements.map((el) => ({ nom: el.nom, taille: el.t, date: el.d,
        flux: () => clair(el) }));
      await clair(d.elements[0]).then((f) => f.cancel());       // l'espace répond-il ?
      flux = zipFlux(entrees);
      taille = zipTaille(entrees);
    } else {
      flux = await clair(d.elements[0]);
      taille = d.elements[0].t;
    }
  } catch (err) {
    dit(d, { type: "erreur", raison: (err && err.raison) || "reseau" });
    return new Response(null, { status: 204 });
  }
  return new Response(compte(d, surveille(d, flux)), { headers: {
    "Content-Type": "application/octet-stream",
    "Content-Disposition": nomEntete(d.nom),
    "Content-Length": String(taille),
    "Cache-Control": "no-store",
  } });
}

// Une coupure EN COURS (réseau, blocage, morceau abîmé) : la page le dit avec
// « Réessayer », le navigateur voit un téléchargement échoué, jamais un faux fichier.
function surveille(d, flux) {
  const lecteur = flux.getReader();
  return new ReadableStream({
    async pull(s) {
      try {
        const { done, value } = await lecteur.read();
        if (done) s.close(); else s.enqueue(value);
      } catch (err) {
        dit(d, { type: "erreur", raison: (err && err.raison) || "reseau" });
        s.error(err);
      }
    },
    cancel(r) { return lecteur.cancel(r); },
  });
}
