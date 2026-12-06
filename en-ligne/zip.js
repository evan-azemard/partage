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

export function zipTaille(entrees) {
  // VERROU : une taille illisible ne dégrade jamais l'archive en silence.
  if (!entrees.every((e) => Number.isSafeInteger(e.taille) && e.taille >= 0)) throw new Error("taille");
  return entrees.reduce((s, e) => s + 30 + 16 + 46 + 2 * nomOctets(e.nom).length + e.taille, 22);
}

export function zipPossible(entrees) {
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
export function zipFlux(entrees) {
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
