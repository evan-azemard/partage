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
export function zip64(entrees, force = false) {
  return force || entrees.length >= 0xffff || simple(entrees) >= LIMITE;
}

export function zipTaille(entrees, force = false) {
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

export const ALIRE = "A-LIRE-fichiers-manquants.txt";
const ESSAIS = 4, BASE = 1000, PLAFOND = 60000;
const DITS = { bloque_google: "accès limité par le stockage en ligne", bloque: "stockage en ligne saturé",
  introuvable: "fichier retiré", corrompu: "fichier arrivé abîmé", reseau: "connexion coupée" };
// Pourquoi un fichier manque, en clair (À LIRE et bilan de la page : une seule source).
export const ditRate = (m) => (m.statut === 403 && m.raison === "reseau" ? "accès refusé par le stockage en ligne"
  : DITS[m.raison] || DITS.reseau);
const dort = (ms) => new Promise((ok) => setTimeout(ok, ms));
const zfaute = (raison, quoi) => Object.assign(new Error(quoi), { raison });
const normalise = (x) => (typeof x === "string" ? { raison: x }
  : { raison: (x && x.raison) || "reseau", statut: x && x.statut, apres: x && x.apres, motif: (x && x.motif) || "" });
const ARRET_NET = new Set(["quota_fichier", "quota_jour"]);     // n°20 : aucun essai avant l'heure

// L'attente avant l'essai k+1 : « Retry-After » s'il est dit (429, quota), sinon exponentielle.
export function pause(err, k, base = BASE, alea = Math.random) {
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
export function zipFlux(entrees, force = false, o = {}) {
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
