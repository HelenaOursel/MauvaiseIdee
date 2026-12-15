// Catalogue des canaux et configuration par défaut de chacun.
// Chaque type de canal a sa propre configuration (voir ChannelKind dans types.ts).

import type { ChannelConfig, ChannelId, ChannelInfo, ChannelKind, Design, ListingTemplate, PodProduct, ProductConfig, State } from "./types";

/** Canaux abandonnés : plus visibles nulle part, plus jamais appelés. */
export const RETIRED_CHANNELS: ChannelId[] = ["printify", "etsy"];

const ALL_CHANNELS: ChannelInfo[] = [
  {
    id: "printify",
    name: "Printify",
    kind: "fabricant",
    role: "Production",
    note: "Crée les produits et les maquettes",
    description: "Imprime et expédie les commandes. Les produits créés ici sont ensuite mis en vente sur ta boutique reliée (Etsy).",
    publishMode: "api",
  },
  {
    id: "etsy",
    name: "Etsy",
    kind: "boutique",
    role: "Vente",
    note: "Exige le produit Printify d'abord",
    description: "Ta boutique Etsy, alimentée par Printify : chaque produit fabriqué devient une fiche Etsy.",
    publishMode: "api",
    limits: { title: 140, tags: 13, tagLength: 20 },
  },
  {
    id: "amazon",
    name: "Amazon Merch",
    kind: "marketplace",
    role: "Vente et fabrication",
    note: "Amazon imprime et expédie",
    description:
      "Merch on Demand : Amazon fabrique, vend et expédie, tu touches une redevance par vente. Accès sur invitation, et pas d'API publique de dépôt : les designs se téléversent dans ton tableau de bord Merch.",
    publishMode: "manuel",
    limits: { title: 60, brand: 50, bullet: 256, description: 2000 },
  },
  {
    id: "spreadshirt",
    name: "Spreadshirt",
    kind: "marketplace",
    role: "Vente et fabrication",
    note: "Spreadshirt imprime et expédie",
    description:
      "Spreadshirt fabrique et expédie depuis l'Europe. Tes designs sont vendus dans ta boutique Spreadshop et, si tu le veux, sur la marketplace Spreadshirt.",
    publishMode: "manuel",
  },
  {
    id: "redbubble",
    name: "Redbubble",
    kind: "marketplace",
    role: "Vente et fabrication",
    note: "Redbubble imprime et expédie",
    description: "Redbubble fabrique et vend sur sa marketplace ; tu fixes ta marge. Pas d'API publique de dépôt : envoi manuel.",
    publishMode: "manuel",
  },
  {
    id: "adobestock",
    name: "Adobe Stock",
    kind: "stock",
    role: "Licences",
    note: "Vente de licences d'images",
    description:
      "Banque d'images : tes illustrations sont vendues en licence aux créatifs, tu touches une part à chaque téléchargement. Les images faites avec l'IA sont acceptées si elles sont signalées. Pas d'API de dépôt : l'app prépare les fichiers et le CSV des titres et mots-clés, que tu déposes dans le portail contributeur.",
    publishMode: "manuel",
    limits: { title: 70, tags: 49 },
  },
  {
    id: "pinterest",
    name: "Pinterest",
    kind: "social",
    role: "Social",
    note: "Épingles automatiques",
    description: "Une épingle par produit, qui renvoie vers la fiche de vente.",
    publishMode: "api",
    limits: { title: 100, description: 500 },
  },
  {
    id: "instagram",
    name: "Instagram",
    kind: "social",
    role: "Social",
    note: "Publication préparée, à poster toi-même",
    description:
      "Une publication par design : l'app prépare l'image au format 4:5 et la légende, tu la postes depuis ton téléphone. La publication automatique demande un compte professionnel relié à Meta et une image hébergée en ligne.",
    publishMode: "manuel",
    limits: { description: 2200, tags: 30 },
  },
  {
    id: "tiktok",
    name: "TikTok",
    kind: "social",
    role: "Social",
    note: "Audit requis : visibilité privée seulement",
    description: "Vidéos courtes. Tant que l'application n'est pas auditée par TikTok, les publications restent privées.",
    publishMode: "api",
  },
];

export const CHANNEL_CATALOG: ChannelInfo[] = ALL_CHANNELS.filter((c) => !RETIRED_CHANNELS.includes(c.id));

export const KIND_LABEL: Record<ChannelKind, string> = {
  fabricant: "Fabricant",
  boutique: "Boutique",
  marketplace: "Marketplace qui fabrique",
  stock: "Banque d'images",
  social: "Réseau social",
};

export const channelInfo = (id: ChannelId) => ALL_CHANNELS.find((c) => c.id === id)!;

const listing = (l: Partial<ListingTemplate>): ListingTemplate => ({
  title: "{titre} | {support} humoristique | {marque}",
  description:
    "{slogan}\n\nUn design {marque}, collection « {collection} ». Illustration originale, imprimée à la demande.\n\nEntretien : lavage à 30 °C, à l'envers.",
  tags: ["humour", "cadeau drôle", "animaux", "illustration", "mauvaise idée"],
  ...l,
});

const pod = (id: string, name: string, price: number, royalty: number, enabled = true): PodProduct => ({ id, name, enabled, price, royalty });

export const DEFAULT_CHANNEL_CONFIGS: Record<ChannelId, ChannelConfig> = {
  printify: { enabled: false, printify: { publishToStore: true, hideUntilReady: false } },
  etsy: {
    enabled: false,
    listing: listing({
      tags: ["tshirt humour", "cadeau drole", "animal rigolo", "tshirt animal", "humour francais", "illustration", "cadeau collegue", "mauvaise idee"],
      section: "Animaux en roue libre",
    }),
  },
  amazon: {
    enabled: false,
    listing: listing({
      title: "{titre} - {support} humour animal",
      brand: "Mauvaise Idée Studio",
      bullets: ["Illustration originale et humour décalé : le cadeau qui fait sourire.", "Coupe classique, imprimé durable."],
    }),
    podProducts: [
      pod("standard", "T-shirt standard", 19.99, 3.5),
      pod("premium", "T-shirt premium", 22.99, 4),
      pod("hoodie", "Sweat à capuche", 36.99, 6),
      pod("sweat", "Sweat", 32.99, 5, false),
    ],
  },
  spreadshirt: {
    enabled: true,
    marketplaceVisible: true,
    listing: listing({ title: "{titre}" }),
    podProducts: [
      pod("tshirt", "T-shirt", 22.99, 3),
      pod("hoodie", "Sweat à capuche", 39.99, 3),
      pod("mug", "Mug", 15.99, 2),
      pod("tote", "Tote bag", 17.99, 2, false),
    ],
  },
  redbubble: {
    enabled: false,
    listing: listing({ title: "{titre}" }),
    podProducts: [
      pod("tshirt", "T-shirt classique", 21, 3),
      pod("sticker", "Sticker", 3, 0.6),
      pod("poster", "Affiche", 16, 2.5),
      pod("mug", "Mug", 15, 2, false),
    ],
  },
  adobestock: {
    enabled: true,
    listing: {
      title: "{titre}, illustration humoristique",
      description: "",
      tags: ["humour", "illustration", "drôle", "animal", "personnage", "dessin", "vecteur", "mignon", "décalé", "graphique"],
    },
    stock: { category: 1, aiGenerated: true },
  },
  pinterest: {
    enabled: true,
    post: {
      caption: "{titre} : {slogan}\nDisponible en {support}.",
      hashtags: ["humour", "tshirtdrole", "illustration"],
      board: "Animaux en roue libre",
      format: "2:3",
      perWeek: 5,
      time: "19:00",
    },
  },
  instagram: {
    enabled: true,
    post: {
      caption: "{slogan}\n\nNouveau design « {titre} », dispo en {support}. Lien en bio.",
      hashtags: ["humour", "illustration", "tshirtdrole", "mauvaiseidee", "animauxdroles"],
      format: "4:5",
      perWeek: 3,
      time: "18:30",
    },
  },
  tiktok: {
    enabled: false,
    post: { caption: "{slogan} #humour", hashtags: ["humour", "tshirt"], format: "9:16", perWeek: 2, time: "20:00", privacy: "prive" },
  },
};

/** Complète une sauvegarde avec les canaux et réglages ajoutés depuis. */
export function mergeChannelConfigs(saved?: Partial<Record<ChannelId, ChannelConfig>>): Record<ChannelId, ChannelConfig> {
  const out = {} as Record<ChannelId, ChannelConfig>;
  for (const c of ALL_CHANNELS) out[c.id] = { ...DEFAULT_CHANNEL_CONFIGS[c.id], ...saved?.[c.id] };
  for (const id of RETIRED_CHANNELS) out[id] = { ...out[id], enabled: false };
  return out;
}

/**
 * Organisation des canaux. Version 2 : Spreadshirt (fabrication et vente), Adobe Stock (licences),
 * Pinterest et Instagram (promotion) ; Printify, Etsy, Redbubble et TikTok désactivés.
 * Une sauvegarde plus ancienne reçoit ces activations une seule fois, ses autres réglages sont gardés.
 */
export const CHANNEL_SETUP = 2;

export function applyChannelSetup(configs: Record<ChannelId, ChannelConfig>): Record<ChannelId, ChannelConfig> {
  const out = { ...configs };
  for (const c of CHANNEL_CATALOG) out[c.id] = { ...out[c.id], enabled: DEFAULT_CHANNEL_CONFIGS[c.id].enabled };
  return out;
}

export const enabledChannels = (configs: Record<ChannelId, ChannelConfig>) => CHANNEL_CATALOG.filter((c) => configs[c.id]?.enabled);

/** Une boutique (Etsy) ne peut publier qu'un produit déjà créé chez le fabricant. */
export const dependsOnPrintify = (id: ChannelId) => channelInfo(id).kind === "boutique";

/** Supports envoyés sur un canal, en noms, compatibles avec le type du design. */
export function supportNamesFor(channel: ChannelId, s: Pick<State, "products" | "channelProducts" | "channelConfigs">, kind?: Design["kind"]): string[] {
  const info = channelInfo(channel);
  if (info.kind === "marketplace") return (s.channelConfigs[channel]?.podProducts ?? []).filter((p) => p.enabled).map((p) => p.name);
  if (info.kind === "stock") return ["Image en licence"];
  if (channel === "tiktok") return [];
  // Sans Printify, les réseaux sociaux mettent en avant les produits des marketplaces activées.
  if (info.kind === "social" && !s.channelConfigs.printify?.enabled) return marketplaceSupports(s.channelConfigs);
  return printifySupportsFor(channel, s.products, s.channelProducts)
    .filter((p) => !kind || p.kinds.includes(kind))
    .map((p) => p.name);
}

/** Produits proposés par les marketplaces activées (Spreadshirt d'abord), sans doublon. */
export function marketplaceSupports(configs: Record<ChannelId, ChannelConfig>): string[] {
  const names = CHANNEL_CATALOG.filter((c) => c.kind === "marketplace" && configs[c.id]?.enabled).flatMap((c) =>
    (configs[c.id]?.podProducts ?? []).filter((p) => p.enabled).map((p) => p.name),
  );
  return [...new Set(names)];
}

/** Catégories Adobe Stock (colonne Category du CSV). */
export const ADOBE_CATEGORIES: [number, string][] = [
  [1, "Animaux"],
  [2, "Bâtiments et architecture"],
  [3, "Affaires"],
  [4, "Boissons"],
  [5, "Environnement"],
  [6, "États d'esprit"],
  [7, "Alimentation"],
  [8, "Ressources graphiques"],
  [9, "Loisirs"],
  [10, "Industrie"],
  [11, "Paysages"],
  [12, "Mode de vie"],
  [13, "Personnes"],
  [14, "Plantes et fleurs"],
  [15, "Culture et religion"],
  [16, "Science"],
  [17, "Questions sociales"],
  [18, "Sports"],
  [19, "Technologie"],
  [20, "Transport"],
  [21, "Voyage"],
];

/** Page d'envoi de chaque canal à envoi assisté. */
export const UPLOAD_PAGE: Partial<Record<ChannelId, string>> = {
  spreadshirt: "https://partner.spreadshirt.fr/designs",
  redbubble: "https://www.redbubble.com/portfolio/images/new",
  amazon: "https://merch.amazon.com/",
  adobestock: "https://contributor.stock.adobe.com/",
  instagram: "https://www.instagram.com/",
  pinterest: "https://www.pinterest.fr/pin-creation-tool/",
};

/** Supports Printify utilisés par un canal : cochés pour lui, et fabriqués par Printify pour les autres canaux. */
export function printifySupportsFor(
  channel: ChannelId,
  products: ProductConfig[],
  channelProducts: Partial<Record<ChannelId, string[]>>,
): ProductConfig[] {
  const ids = new Set(channelProducts[channel] ?? []);
  const made = new Set(channelProducts.printify ?? []);
  return products.filter((p) => p.enabled && ids.has(p.id) && (channel === "printify" || made.has(p.id)));
}

/** Remplit un modèle avec les informations d'un design. */
export function fillTemplate(tpl: string, d: Pick<Design, "character" | "slogan" | "collectionId">, ctx: { support: string; collection: string }) {
  const titre = d.character || d.slogan.replace(/[.!?…]+$/, "");
  return tpl
    .replaceAll("{titre}", titre)
    .replaceAll("{slogan}", d.slogan)
    .replaceAll("{personnage}", d.character)
    .replaceAll("{support}", ctx.support)
    .replaceAll("{collection}", ctx.collection)
    .replaceAll("{marque}", "Mauvaise Idée Studio");
}
