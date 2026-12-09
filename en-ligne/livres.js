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
export const LIVRES_VIE = 86400e3;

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
export function livresDebut(cle, nom, fs, id, maintenant = Date.now()) {
  return livresTouche(cle, (x) => ({ cle, nom: x ? x.nom : nom, fs: x ? [...new Set([...x.fs, ...fs])] : fs.slice(),
    livres: x ? x.livres : [], id, maj: maintenant })).catch(() => null);
}

export function livresLivre(cle, f, maintenant = Date.now()) {
  return livresTouche(cle, (x) => x && (x.livres.includes(f) ? x
    : { ...x, livres: x.livres.concat([f]), maj: maintenant })).catch(() => null);
}

export const livresFin = (cle) => livresTouche(cle, () => null).catch(() => null);

// Toutes les fiches encore valables ; les périmées sont effacées au passage.
export async function livresTous(maintenant = Date.now()) {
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
