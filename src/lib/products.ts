// Supports d'impression par défaut. Les identifiants Printify (blueprint) viennent du catalogue réel ;
// le fournisseur, les couleurs et les tailles se choisissent dans Canaux → Supports.

import type { ChannelId, ProductConfig } from "./types";

const ALL_KINDS: ProductConfig["kinds"] = ["combo", "illustration", "typo"];

export const DEFAULT_PRODUCTS: ProductConfig[] = [
  {
    id: "tshirt",
    name: "T-shirt",
    icon: "shirt",
    enabled: true,
    blueprintId: 12,
    blueprintTitle: "Unisex Jersey Short Sleeve Tee · Bella+Canvas 3001",
    colors: [],
    sizes: [],
    variantIds: [],
    price: 24.9,
    cost: 12.4,
    kinds: ALL_KINDS,
  },
  {
    id: "sweat",
    name: "Sweat",
    icon: "shirt",
    enabled: false,
    blueprintId: 49,
    blueprintTitle: "Unisex Heavy Blend™ Crewneck Sweatshirt · Gildan 18000",
    colors: [],
    sizes: [],
    variantIds: [],
    price: 39.9,
    cost: 21,
    kinds: ALL_KINDS,
  },
  {
    id: "mug",
    name: "Mug",
    icon: "mug-hot",
    enabled: true,
    blueprintId: 68,
    blueprintTitle: "Mug 11oz",
    colors: [],
    sizes: [],
    variantIds: [],
    price: 16.9,
    cost: 7.1,
    kinds: ALL_KINDS,
  },
  {
    id: "affiche",
    name: "Affiche",
    icon: "image",
    enabled: true,
    blueprintId: 282,
    blueprintTitle: "Matte Vertical Posters",
    colors: [],
    sizes: [],
    variantIds: [],
    price: 19.9,
    cost: 8.3,
    kinds: ["combo", "illustration"],
  },
  {
    id: "tote",
    name: "Tote bag",
    icon: "bag-shopping",
    enabled: false,
    blueprintId: 553,
    blueprintTitle: "Cotton Tote Bag · AS Colour 1001",
    colors: [],
    sizes: [],
    variantIds: [],
    price: 19.9,
    cost: 9.5,
    kinds: ALL_KINDS,
  },
  {
    id: "sticker",
    name: "Sticker",
    icon: "note-sticky",
    enabled: false,
    blueprintId: 400,
    blueprintTitle: "Kiss-Cut Stickers",
    colors: [],
    sizes: [],
    variantIds: [],
    price: 4.9,
    cost: 2.1,
    kinds: ["combo", "illustration"],
  },
];

/** Canaux qui reçoivent des produits : Printify fabrique, Etsy vend, les réseaux font la promotion. */
export const PRODUCT_CHANNELS: ChannelId[] = ["printify", "etsy", "pinterest", "instagram"];

export const DEFAULT_CHANNEL_PRODUCTS: Partial<Record<ChannelId, string[]>> = {
  printify: ["tshirt", "mug", "affiche"],
  etsy: ["tshirt", "mug", "affiche"],
  pinterest: ["tshirt", "affiche"],
  instagram: ["tshirt"],
};

/** Ce qui manque à un support pour pouvoir créer le produit chez Printify. */
export function productMissing(p: ProductConfig): string[] {
  const m: string[] = [];
  if (!p.blueprintId) m.push("support Printify");
  if (!p.providerId) m.push("fournisseur");
  if (!p.variantIds.length) m.push(p.colors.length || p.sizes.length ? "variantes" : "couleurs et tailles");
  if (!(p.price > 0)) m.push("prix");
  return m;
}

/** Supports réellement envoyés sur un canal : activés et cochés pour ce canal (Etsy : seulement ceux fabriqués par Printify). */
export function productsFor(
  channel: ChannelId,
  products: ProductConfig[],
  channelProducts: Partial<Record<ChannelId, string[]>>,
): ProductConfig[] {
  const ids = new Set(channelProducts[channel] ?? []);
  const printify = new Set(channelProducts.printify ?? []);
  return products.filter((p) => p.enabled && ids.has(p.id) && (channel === "printify" || printify.has(p.id)));
}
