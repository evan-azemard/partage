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

// entrees : [{nom, taille, date, flux: () => Promise<ReadableStream>}] ;
// chaque flux doit rendre exactement `taille` octets (sinon l'archive échoue).
export function zipFlux(entrees, force = false) {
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
