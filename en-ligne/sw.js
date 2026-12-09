// Assemblé par page_en_ligne.py : noyau.js + zip.js + sw.js.
// LE NOYAU DE LA PAGE « EN LIGNE » (songe-nuage, 05/12/2026) : lire le lien,
// refaire la clé, ouvrir l'index, déchiffrer un fichier EN FLUX.
// POURQUOI : le receveur déchiffre dans son navigateur ; la clé vit après le `#`
// du lien et n'est jamais envoyée. Même format que `songenuage/chiffre.py`
// (prouvé par `banc-nuage --page`, qui déchiffre sous node des fichiers
// chiffrés par Python). Module sans dépendance : page, service worker et banc.
// OFFRE : lien, cle, cleElement, ouvreJson, ouvreIndex, dechiffreur, raison, lisible,
// contenu (ce qu'un dossier montre : sous-dossiers puis fichiers), sous (tout ce qu'il contient).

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
// « TÉLÉCHARGER TOUT » DE LA PAGE EN LIGNE : une archive ZIP écrite EN FLUX,
// sans compression (les octets rendus sont ceux des fichiers), taille connue
// d'avance (le navigateur montre une vraie progression).
// POURQUOI ICI : aucun serveur n'assemble l'archive, le service worker la
// construit pendant qu'il déchiffre. n°548 (Evan : « plusieurs fichiers en un
// seul envoi ») : au-delà de 4 Go ou 65 535 fichiers l'archive passe en ZIP64,
// jamais plus un téléchargement par fichier.
// OFFRE : zip64, zipTaille, zipFlux.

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

// entrees : [{nom, taille, date, flux: () => Promise<ReadableStream>}] ;
// chaque flux doit rendre exactement `taille` octets (sinon l'archive échoue).
function zipFlux(entrees, force = false) {
  const z = zip64(entrees, force), PLEIN = 0xffffffff, version = z ? 45 : 20;
  const central = [];
  let i = 0, pos = 0;
  return new ReadableStream({
    async pull(sortie) {
      if (i === entrees.length) {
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
        i++;
        return;
      }
      const e = entrees[i++], nom = nomOctets(e.nom), [heure, jour] = dos(e.date);
      const local = entete(0x04034b50, [[4], [2, version], [2, 0x0808], [2, 0], [2, heure], [2, jour],
        [4, 0], [4, z ? PLEIN : e.taille], [4, z ? PLEIN : e.taille], [2, nom.length], [2, z ? 20 : 0],
        [nom.length, nom], ...(z ? [[2, 1], [2, 16], [8, e.taille], [8, e.taille]] : [])]);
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
      const fin = entete(0x08074b50, z ? [[4], [4, c], [8, n], [8, n]] : [[4], [4, c], [4, n], [4, n]]);
      sortie.enqueue(fin);
      pos += fin.length;
      central.push(entete(0x02014b50, [[4], [2, version], [2, version], [2, 0x0808], [2, 0], [2, heure],
        [2, jour], [4, c], [4, z ? PLEIN : n], [4, z ? PLEIN : n], [2, nom.length], [2, z ? 28 : 0],
        [2, 0], [2, 0], [2, 0], [4, 0], [4, z ? PLEIN : ici], [nom.length, nom],
        ...(z ? [[2, 1], [2, 24], [8, n], [8, n], [8, ici]] : [])]));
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
// n°548 : `dl/<id>` peut être ouvert AVANT que la demande arrive (le clic part
// dans le geste du receveur : aucune confirmation du navigateur), il l'attend ;
// `voir/<id>` sert la visionneuse EN LIGNE (type de la liste fermée, réutilisable
// 10 min pour les lecteurs audio et vidéo) ; « avance » dit aussi le total ;
// « purge » (garde-fou de garde.js) oublie toute demande.
// n°660 : « recu » dès que le lien `dl/` trouve sa demande, « coupe » si le
// navigateur abandonne le flux avant 1 Mio (moteur WebKit : 0 octet enregistré) :
// la page (garde-fou de charge.js) reprend alors par la mémoire.
// CONSOMME : dechiffreur, raison (noyau.js), zipFlux, zipTaille (zip.js).

const ATTENTE = new Map();
const ATTENDUS = new Map();          // n°548 : un lien `dl/` cliqué AVANT que sa demande arrive
const VOIR_S = 600000, PRET_S = 120000, DELAI_DEMANDE = 15000, COUPE_AVANT = 1 << 20;
// Ce qu'une visionneuse reçoit EN LIGNE : liste fermée (jamais HTML ni SVG,
// rien d'exécutable sur l'origine de la page), le reste part en téléchargement.
const VUS = /^(image\/(png|jpeg|gif|webp|avif|bmp)|application\/pdf|audio\/[a-z0-9.+-]+|video\/[a-z0-9.+-]+|text\/plain; charset=utf-8)$/;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("message", (e) => {
  const d = e.data;
  if (d && d.type === "purge") { ATTENTE.clear(); return; }      // garde-fou de la page (garde.js)
  if (!d || d.type !== "prepare" || !/^[a-z0-9]{24}$/.test(d.id)) return;
  const entree = Object.assign({}, d, { client: e.source && e.source.id });
  ATTENTE.set(d.id, entree);
  setTimeout(() => ATTENTE.delete(d.id), d.voir ? VOIR_S : PRET_S);
  const attend = ATTENDUS.get(d.id);
  if (attend) { ATTENDUS.delete(d.id); attend(entree); }
  if (e.ports && e.ports[0]) e.ports[0].postMessage("pret");
});

// La demande d'un identifiant : tout de suite, ou dès qu'elle arrive (15 s au plus).
function demande(id) {
  const d = ATTENTE.get(id);
  if (d) return Promise.resolve(d);
  return new Promise((ok) => {
    ATTENDUS.set(id, ok);
    setTimeout(() => { if (ATTENDUS.get(id) === ok) { ATTENDUS.delete(id); ok(null); } }, DELAI_DEMANDE);
  });
}

self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  const m = /\/(dl|voir)\/([a-z0-9]{24})$/.exec(u.pathname);
  if (u.origin !== self.location.origin || !m) return;
  e.respondWith(demande(m[2]).then((d) => {
    if (!d) return new Response(null, { status: 204 });
    if (m[1] === "dl") { ATTENTE.delete(m[2]); dit(d, { type: "recu" }); return sert(d, false); }
    return d.voir ? sert(d, true) : new Response(null, { status: 204 });
  }));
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

function compte(d, flux, total) {
  let n = 0, dernier = 0;
  return flux.pipeThrough(new TransformStream({
    transform(b, s) {
      n += b.length;
      s.enqueue(b);
      const t = Date.now();
      if (t - dernier > 250) { dernier = t; dit(d, { type: "avance", octets: n, total }); }
    },
    flush() { dit(d, { type: "fini", octets: n, total }); },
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
  const vu = voir && !d.zip && VUS.test(d.mime || "");
  return new Response(compte(d, surveille(d, flux), taille), { headers: {
    "Content-Type": vu ? d.mime : "application/octet-stream",
    "Content-Disposition": vu ? "inline" : nomEntete(d.nom),
    "Content-Length": String(taille),
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  } });
}

// Une coupure EN COURS (réseau, blocage, morceau abîmé) : la page le dit avec
// « Réessayer », le navigateur voit un téléchargement échoué, jamais un faux fichier.
function surveille(d, flux) {
  const lecteur = flux.getReader();
  let n = 0;
  return new ReadableStream({
    async pull(s) {
      try {
        const { done, value } = await lecteur.read();
        if (done) s.close(); else { n += value.length; s.enqueue(value); }
      } catch (err) {
        dit(d, { type: "erreur", raison: (err && err.raison) || "reseau" });
        s.error(err);
      }
    },
    cancel(r) {
      if (n < COUPE_AVANT) dit(d, { type: "coupe" });          // n°660
      return lecteur.cancel(r);
    },
  });
}
