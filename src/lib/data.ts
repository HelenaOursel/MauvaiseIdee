import type { Account, ChannelInfo, CheckId, Collection, ProductType } from "./types";

export function daysUntil(iso?: string): number | null {
  if (!iso) return null;
  return Math.ceil((new Date(iso).getTime() - Date.now()) / 864e5);
}

export function expiresSoon(a: Account): boolean {
  const d = daysUntil(a.expiresAt);
  return a.status === "connecte" && d !== null && d <= 30;
}

/** Compte expiré, non connecté ou dont l'autorisation expire dans 30 jours ou moins. */
export const needsAttention = (a: Account) => a.status === "expire" || a.status === "deconnecte" || expiresSoon(a);

export const COLLECTIONS: Collection[] = [
  {
    id: "animaux",
    name: "Animaux en roue libre",
    description: "Collection pilote : animaux décalés, petites absurdités du quotidien.",
  },
  {
    id: "bureau",
    name: "Vie de bureau",
    description: "Réunions, mails et pauses café. Collection en préparation.",
  },
];

export const RECRAFT_STYLES = [
  { id: "mis-trait-epais", label: "MIS — Trait épais (style perso)" },
  { id: "vector_illustration", label: "Recraft — Vector illustration" },
  { id: "digital_illustration", label: "Recraft — Digital illustration" },
];

export const CHANNELS: ChannelInfo[] = [
  { id: "printify", name: "Printify", role: "Production", connected: true, note: "Crée les produits et les maquettes" },
  { id: "etsy", name: "Etsy", role: "Vente", connected: true, note: "Exige le produit Printify d'abord" },
  { id: "pinterest", name: "Pinterest", role: "Social", connected: true, note: "Épingles automatiques" },
  { id: "instagram", name: "Instagram", role: "Social", connected: false, note: "Publication préparée, envoi manuel" },
  { id: "tiktok", name: "TikTok", role: "Social", connected: false, note: "Audit requis : visibilité privée seulement" },
];

export const CHECKS: { id: CheckId; label: string; auto: boolean }[] = [
  { id: "fichier", label: "Fichier valide", auto: true },
  { id: "resolution", label: "Résolution ≥ 4500 px", auto: true },
  { id: "transparence", label: "Fond transparent", auto: true },
  { id: "coupe", label: "Aucun élément coupé", auto: true },
  { id: "orthographe", label: "Slogan sans faute", auto: true },
  { id: "doublon_texte", label: "Texte unique (personnage et slogan)", auto: true },
  { id: "doublon_image", label: "Image unique (empreinte visuelle)", auto: true },
  { id: "protege", label: "Aucun personnage ou logo protégé", auto: false },
  { id: "charte", label: "Ton conforme à la charte", auto: false },
];

// Réserve de concepts utilisée par la génération fictive (remplacée plus tard par l'IA texte).
export const CONCEPT_POOL: { character: string; slogan: string; collectionId: string }[] = [
  { character: "Escargot sportif", slogan: "Je suis dans les temps.", collectionId: "animaux" },
  { character: "Canard boudeur", slogan: "Ça ne casse pas trois pattes à un canard.", collectionId: "animaux" },
  { character: "Lama blasé", slogan: "J'ai connu mieux.", collectionId: "animaux" },
  { character: "Hérisson stressé", slogan: "Ne pas déranger.", collectionId: "animaux" },
  { character: "Chien philosophe", slogan: "J'abandonne avec élégance.", collectionId: "animaux" },
  { character: "Hamster au bureau", slogan: "Encore une réunion ?", collectionId: "animaux" },
  { character: "Paresseux en télétravail", slogan: "Connexion lente, comme moi.", collectionId: "animaux" },
  { character: "Manchot en retard", slogan: "J'arrive, je glisse.", collectionId: "animaux" },
  { character: "Mouton insomniaque", slogan: "Je me compte moi-même.", collectionId: "animaux" },
  { character: "Ours en hibernation", slogan: "Réveillez-moi au printemps.", collectionId: "animaux" },
  { character: "Flamant rose déséquilibré", slogan: "Je tiens debout. Globalement.", collectionId: "animaux" },
  { character: "Corbeau critique", slogan: "J'ai un avis. Sur tout.", collectionId: "animaux" },
  { character: "Tortue pressée", slogan: "Vite, mais pas trop.", collectionId: "animaux" },
  { character: "Chat devant la machine à café", slogan: "Pas avant mon troisième café.", collectionId: "bureau" },
  { character: "Hibou en visio", slogan: "Vous m'entendez ? Moi non.", collectionId: "bureau" },
  { character: "Castor du tableur", slogan: "Je construis des barrages de cellules.", collectionId: "bureau" },
  { character: "Panda en open space", slogan: "Mode avion activé.", collectionId: "bureau" },
  { character: "Koala de la pause déjeuner", slogan: "Sieste stratégique en cours.", collectionId: "bureau" },
];

export const PRODUCTS: Record<ProductType, { price: number; cost: number }> = {
  "T-shirt": { price: 24.9, cost: 12.4 },
  Mug: { price: 16.9, cost: 7.1 },
  Affiche: { price: 19.9, cost: 8.3 },
};

// Estimation des frais Etsy : transaction 6,5 % + paiement ~4 % + 0,30 € + mise en vente ~0,18 €.
export function etsyFees(price: number): number {
  return Math.round((price * 0.105 + 0.48) * 100) / 100;
}

export const ACCENTS = ["#F5C451", "#EF725E", "#83A78C"];

const EMOJI: [RegExp, string][] = [
  [/raton/i, "🦝"],
  [/chat/i, "🐱"],
  [/grenouille/i, "🐸"],
  [/pigeon/i, "🐦"],
  [/capybara|castor/i, "🦫"],
  [/poulpe/i, "🐙"],
  [/escargot/i, "🐌"],
  [/canard/i, "🦆"],
  [/lama/i, "🦙"],
  [/hérisson|herisson/i, "🦔"],
  [/chien/i, "🐶"],
  [/hamster/i, "🐹"],
  [/paresseux/i, "🦥"],
  [/manchot|pingouin/i, "🐧"],
  [/mouton/i, "🐑"],
  [/ours/i, "🐻"],
  [/flamant/i, "🦩"],
  [/corbeau/i, "🐦‍⬛"],
  [/tortue/i, "🐢"],
  [/hibou|chouette/i, "🦉"],
  [/panda/i, "🐼"],
  [/koala/i, "🐨"],
  [/renard/i, "🦊"],
  [/lapin/i, "🐰"],
];

export function emojiFor(character: string): string {
  return EMOJI.find(([re]) => re.test(character))?.[1] ?? "🐾";
}

export const collectionName = (id: string) => COLLECTIONS.find((c) => c.id === id)?.name ?? id;
export const channelName = (id: string) => CHANNELS.find((c) => c.id === id)?.name ?? id;
