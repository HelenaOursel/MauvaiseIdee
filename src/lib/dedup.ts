// Contrôle anti-doublon.
// - Texte : comparaison approximative (trigrammes, coefficient de Dice) après normalisation
//   (minuscules, sans accents ni ponctuation). « Chat en pyjama » ≈ « Chat en pyjamas ! ».
// - Image : empreinte perceptuelle 64 bits (pHash/dHash dans la version réelle, calculée en Python
//   sur le fichier Recraft) comparée par distance de Hamming.

/** Seuils réglables dans Paramètres (mis à jour par le store). */
export const dedupConfig = {
  textThreshold: 0.85, // au-delà : considéré comme le même texte
  imageMaxDistance: 10, // bits différents sur 64 : en deçà, même image
  imageMaxRetries: 2, // régénérations automatiques si l'image est un doublon
};

export function setDedupConfig(c: Partial<typeof dedupConfig>) {
  Object.assign(dedupConfig, c);
}

const PLACEHOLDER = /slogan à écrire/i;
export const isPlaceholder = (s: string) => !s.trim() || PLACEHOLDER.test(s);

export function normalize(t: string): string {
  return t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function grams(s: string): Map<string, number> {
  const m = new Map<string, number>();
  const p = ` ${s} `;
  for (let i = 0; i < p.length - 2; i++) {
    const g = p.slice(i, i + 3);
    m.set(g, (m.get(g) ?? 0) + 1);
  }
  return m;
}

/** Similarité 0–1 entre deux textes (1 = identiques après normalisation). */
export function similarity(a: string, b: string): number {
  const na = normalize(a);
  const nb = normalize(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  const ga = grams(na);
  const gb = grams(nb);
  let common = 0;
  let total = 0;
  ga.forEach((n, g) => {
    common += Math.min(n, gb.get(g) ?? 0);
    total += n;
  });
  gb.forEach((n) => (total += n));
  return (2 * common) / total;
}

export interface Concept {
  character: string;
  slogan: string;
}

export interface DuplicateHit {
  id: string;
  field: "personnage" | "slogan" | "image";
  score: number; // 0–1
}

/** Cherche, parmi `others`, un design dont le personnage ou le slogan est trop proche. */
export function findConceptDuplicate(c: Concept, others: (Concept & { id: string })[]): DuplicateHit | null {
  let best: DuplicateHit | null = null;
  const keep = (hit: DuplicateHit) => {
    if (hit.score >= dedupConfig.textThreshold && (!best || hit.score > best.score)) best = hit;
  };
  for (const o of others) {
    keep({ id: o.id, field: "personnage", score: similarity(c.character, o.character) });
    if (!isPlaceholder(c.slogan) && !isPlaceholder(o.slogan)) {
      keep({ id: o.id, field: "slogan", score: similarity(c.slogan, o.slogan) });
    }
  }
  return best;
}

const POP = [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4];

export function hamming(a: string, b: string): number {
  let d = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) d += POP[parseInt(a[i], 16) ^ parseInt(b[i], 16)];
  return d;
}

export function findImageDuplicate(hash: string, others: { id: string; imageHash?: string }[]): DuplicateHit | null {
  let best: DuplicateHit | null = null;
  for (const o of others) {
    if (!o.imageHash) continue;
    const dist = hamming(hash, o.imageHash);
    if (dist <= dedupConfig.imageMaxDistance && (!best || 1 - dist / 64 > best.score)) {
      best = { id: o.id, field: "image", score: 1 - dist / 64 };
    }
  }
  return best;
}

export function describeHit(h: DuplicateHit): string {
  const pct = `${Math.round(h.score * 100)} %`;
  if (h.field === "image") return `Image quasi identique à ${h.id} (${pct})`;
  if (h.field === "slogan") return `Slogan trop proche de ${h.id} (${pct})`;
  return `Personnage déjà au catalogue : ${h.id} (${pct})`;
}

export function randomHash(rnd: () => number = Math.random): string {
  return Array.from({ length: 16 }, () => Math.floor(rnd() * 16).toString(16)).join("");
}

/**
 * Empreinte fictive d'une image générée (démo) : de temps en temps, on simule une image
 * presque identique à une existante pour montrer le contrôle et la régénération automatique.
 */
export function mockImageHash(existing: { imageHash?: string }[]): string {
  const hashes = existing.map((e) => e.imageHash).filter((h): h is string => !!h);
  if (hashes.length && Math.random() < 0.15) {
    const src = hashes[Math.floor(Math.random() * hashes.length)].split("");
    for (let k = 0; k < 3; k++) {
      const i = Math.floor(Math.random() * 16);
      src[i] = (parseInt(src[i], 16) ^ (1 << Math.floor(Math.random() * 4))).toString(16);
    }
    return src.join("");
  }
  return randomHash();
}
