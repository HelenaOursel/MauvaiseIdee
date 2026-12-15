// Clients des API externes. À n'importer que depuis le code serveur (routes /api) :
// les jetons sont lus dans .env.local et ne sont jamais envoyés au navigateur.

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { RECRAFT_MODEL_INFO, RECRAFT_REMOVE_BACKGROUND_UNITS } from "@/lib/recraft";

const RECRAFT = "https://external.api.recraft.ai/v1";
const PRINTIFY = "https://api.printify.com/v1";
const USER_AGENT = "MauvaiseIdeeStudio/0.1";

export const IMAGES_DIR = path.join(process.cwd(), "data", "images");

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

/** « abcd••••••••wxyz » : pour l'affichage, jamais la clé elle-même. */
export function mask(token?: string): string | undefined {
  if (!token) return undefined;
  return `${token.slice(0, 4)}••••••••${token.slice(-4)}`;
}

async function readError(res: Response, service: string): Promise<ApiError> {
  // Les erreurs ne sont pas toujours en JSON (Recraft renvoie du texte brut en 401).
  const body = await res.text();
  let detail = body.slice(0, 300);
  try {
    const j = JSON.parse(body);
    detail = j.message ?? j.error?.message ?? j.error ?? j.code ?? detail;
  } catch {
    /* texte brut */
  }
  return new ApiError(`${service} ${res.status} : ${typeof detail === "string" ? detail : JSON.stringify(detail)}`, res.status);
}

// ---------------- Recraft ----------------

function recraftToken(): string {
  const t = process.env.RECRAFT_API_TOKEN;
  if (!t) throw new ApiError("RECRAFT_API_TOKEN absent de .env.local", 500);
  return t;
}

async function recraft<T>(endpoint: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${RECRAFT}${endpoint}`, {
    ...init,
    headers: { Authorization: `Bearer ${recraftToken()}`, "Content-Type": "application/json", ...init?.headers },
    cache: "no-store",
  });
  if (!res.ok) throw await readError(res, "Recraft");
  return res.json() as Promise<T>;
}

export const recraftMe = () => recraft<{ credits: number; email: string; id: string; name: string }>("/users/me");

/** Modèles Recraft V4.1 : SVG pour le vectoriel, raster 1K sinon. */
export const RECRAFT_MODELS = { vector: RECRAFT_MODEL_INFO.vector.id, raster: RECRAFT_MODEL_INFO.raster.id } as const;
/** Coût en unités (1 000 unités = 1 $), d'après la grille tarifaire Recraft. */
export const RECRAFT_COST = {
  vector: RECRAFT_MODEL_INFO.vector.units,
  raster: RECRAFT_MODEL_INFO.raster.units,
  removeBackground: RECRAFT_REMOVE_BACKGROUND_UNITS,
} as const;

const hexToRgb = (hex: string) => {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

export async function recraftGenerate(o: {
  prompt: string;
  format: "vector" | "raster";
  palette?: string[];
  styleId?: string;
}): Promise<{ url: string; credits: number; model: string }> {
  const model = RECRAFT_MODELS[o.format];
  const body: Record<string, unknown> = {
    prompt: o.prompt,
    model,
    size: "1:1",
    n: 1,
    response_format: "url",
  };
  if (o.format === "raster") body.image_format = "png";
  if (o.styleId) body.style_id = o.styleId;
  if (o.palette?.length) body.controls = { colors: o.palette.slice(0, 10).map((h) => ({ rgb: hexToRgb(h) })) };
  const r = await recraft<{ credits: number; data: { url: string }[] }>("/images/generations", {
    method: "POST",
    body: JSON.stringify(body),
  });
  const url = r.data?.[0]?.url;
  if (!url) throw new ApiError("Recraft : réponse sans image", 502);
  return { url, credits: r.credits, model };
}

export async function recraftRemoveBackground(imageUrl: string): Promise<{ url: string; credits: number }> {
  const r = await recraft<{ credits: number; image: { url: string } }>("/images/removeBackground", {
    method: "POST",
    body: JSON.stringify({ image_url: imageUrl, image_format: "png" }),
  });
  return { url: r.image.url, credits: r.credits };
}

/** Les liens Recraft expirent (~24 h) : on garde une copie locale du fichier. */
export async function saveImage(url: string, baseName: string): Promise<string> {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new ApiError(`Téléchargement de l'image impossible (${res.status})`, 502);
  const type = res.headers.get("content-type") ?? "";
  const ext = type.includes("svg") ? "svg" : type.includes("webp") ? "webp" : type.includes("jpeg") ? "jpg" : "png";
  const file = `${baseName.replace(/[^A-Za-z0-9_-]/g, "")}-${Date.now().toString(36)}.${ext}`;
  await mkdir(IMAGES_DIR, { recursive: true });
  await writeFile(path.join(IMAGES_DIR, file), Buffer.from(await res.arrayBuffer()));
  return file;
}

// ---------------- Printify ----------------

function printifyToken(): string {
  const t = process.env.PRINTIFY_API_TOKEN;
  if (!t) throw new ApiError("PRINTIFY_API_TOKEN absent de .env.local", 500);
  return t;
}

async function printify<T>(endpoint: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${PRINTIFY}${endpoint}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${printifyToken()}`,
      "User-Agent": USER_AGENT,
      "Content-Type": "application/json;charset=utf-8",
      ...init?.headers,
    },
    cache: "no-store",
  });
  if (!res.ok) throw await readError(res, "Printify");
  // Certaines actions (publication) répondent sans corps.
  const text = await res.text();
  return (text ? JSON.parse(text) : {}) as T;
}

export interface PrintifyShop {
  id: number;
  title: string;
  sales_channel: string;
}

export const printifyShops = () => printify<PrintifyShop[]>("/shops.json");

// --- Création et publication de produits (écriture : uniquement sur action de l'utilisatrice) ---

/** Envoie le fichier d'impression (PNG en base64) dans la médiathèque Printify. */
export const printifyUpload = (fileName: string, contents: string) =>
  printify<{ id: string; width: number; height: number }>("/uploads/images.json", {
    method: "POST",
    body: JSON.stringify({ file_name: fileName, contents }),
  });

export interface NewPrintifyProduct {
  title: string;
  description: string;
  tags: string[];
  blueprintId: number;
  providerId: number;
  variantIds: number[];
  /** Prix de vente dans la devise de la boutique Printify. */
  price: number;
  printArea?: { width: number; height: number; position?: string };
  visible: boolean;
}

/**
 * Place un fichier carré dans la zone d'impression : le plus grand possible avec une petite marge,
 * calé en haut sur une zone verticale (t-shirt, sweat), centré sinon (mug, affiche paysage…).
 * Printify exprime l'échelle par rapport à la largeur de la zone, et x/y en fraction de la zone.
 */
export function placement(area?: { width: number; height: number }) {
  if (!area) return { x: 0.5, y: 0.5, scale: 0.9 };
  const scale = Math.min(1, area.height / area.width) * 0.92;
  const half = (scale * area.width) / 2 / area.height;
  const y = area.height > area.width * 1.05 ? Math.min(0.5, half + 0.04) : 0.5;
  return { x: 0.5, y: Number(y.toFixed(4)), scale: Number(scale.toFixed(4)) };
}

export function printifyCreateProduct(shopId: number, imageId: string, p: NewPrintifyProduct) {
  const { x, y, scale } = placement(p.printArea);
  return printify<{ id: string }>(`/shops/${shopId}/products.json`, {
    method: "POST",
    body: JSON.stringify({
      title: p.title,
      description: p.description,
      tags: p.tags,
      blueprint_id: p.blueprintId,
      print_provider_id: p.providerId,
      visible: p.visible,
      variants: p.variantIds.map((id) => ({ id, price: Math.max(1, Math.round(p.price * 100)), is_enabled: true })),
      print_areas: [
        {
          variant_ids: p.variantIds,
          placeholders: [{ position: p.printArea?.position ?? "front", images: [{ id: imageId, x, y, scale, angle: 0 }] }],
        },
      ],
    }),
  });
}

/** Envoie le produit vers le canal de vente relié à la boutique Printify (Etsy…). */
export const printifyPublish = (shopId: number, productId: string) =>
  printify<unknown>(`/shops/${shopId}/products/${productId}/publish.json`, {
    method: "POST",
    body: JSON.stringify({ title: true, description: true, images: true, variants: true, tags: true, keyFeatures: true, shipping_template: true }),
  });

export const printifyProduct = (shopId: number, productId: string) =>
  printify<{ id: string; is_locked?: boolean; visible?: boolean; external?: { id?: string; handle?: string } }>(
    `/shops/${shopId}/products/${productId}.json`,
  );

/** Date d'expiration du jeton Printify (champ exp du JWT), sans appel réseau. */
export function printifyTokenExpiry(): string | undefined {
  try {
    const payload = JSON.parse(Buffer.from(printifyToken().split(".")[1], "base64url").toString());
    return payload.exp ? new Date(payload.exp * 1000).toISOString() : undefined;
  } catch {
    return undefined;
  }
}

// ---------------------------------------------------------------------------
// Catalogue Printify (lecture seule, gratuit) : supports, fournisseurs, variantes.
// Mis en cache en mémoire : le catalogue change rarement.

const CATALOG_TTL = 6 * 60 * 60 * 1000;
const cache = new Map<string, { at: number; value: unknown }>();

async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CATALOG_TTL) return hit.value as T;
  const value = await load();
  cache.set(key, { at: Date.now(), value });
  return value;
}

export interface Blueprint {
  id: number;
  title: string;
  brand: string;
  model: string;
  image?: string;
}

const allBlueprints = () =>
  cached("blueprints", async () => {
    const list = await printify<{ id: number; title: string; brand: string; model: string; images: string[] }[]>(
      "/catalog/blueprints.json",
    );
    return list.map((b): Blueprint => ({ id: b.id, title: b.title, brand: b.brand.trim(), model: b.model.trim(), image: b.images[0] }));
  });

const fold = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Recherche dans le catalogue : tous les mots doivent apparaître (titre, marque ou modèle). */
export async function searchBlueprints(q: string, limit = 24): Promise<Blueprint[]> {
  const words = fold(q).split(/\s+/).filter(Boolean);
  const list = await allBlueprints();
  if (!words.length) return [];
  return list.filter((b) => words.every((w) => fold(`${b.title} ${b.brand} ${b.model} ${b.id}`).includes(w))).slice(0, limit);
}

export interface Provider {
  id: number;
  title: string;
  country?: string;
  city?: string;
  productionDays?: number;
}

/** Fournisseurs d'un support, avec leur pays (utile pour livrer la France vite et sans douane). */
export const blueprintProviders = (blueprintId: number) =>
  cached(`providers-${blueprintId}`, async () => {
    const list = await printify<{ id: number; title: string; production_time?: { average: number } }[]>(
      `/catalog/blueprints/${blueprintId}/print_providers.json`,
    );
    const details = await Promise.all(
      list.map((p) =>
        cached(`provider-${p.id}`, () => printify<{ location?: { country?: string; city?: string } }>(`/catalog/print_providers/${p.id}.json`)).catch(
          () => ({}) as { location?: { country?: string; city?: string } },
        ),
      ),
    );
    return list.map(
      (p, i): Provider => ({
        id: p.id,
        title: p.title,
        country: details[i].location?.country,
        city: details[i].location?.city,
        productionDays: p.production_time?.average,
      }),
    );
  });

export interface VariantInfo {
  colors: string[];
  sizes: string[];
  variants: { id: number; color?: string; size?: string }[];
  /** Zone d'impression avant, en pixels (pour vérifier la résolution du fichier). */
  printArea?: { width: number; height: number; position: string };
}

export const providerVariants = (blueprintId: number, providerId: number) =>
  cached(`variants-${blueprintId}-${providerId}`, async (): Promise<VariantInfo> => {
    const r = await printify<{
      variants: {
        id: number;
        title: string;
        options: Record<string, string>;
        placeholders: { position: string; width: number; height: number }[];
      }[];
    }>(`/catalog/blueprints/${blueprintId}/print_providers/${providerId}/variants.json`);
    const variants = r.variants.map((v) => ({
      id: v.id,
      // Selon le support, la couleur et la taille portent des noms variés (color, size, paper, depth…).
      color: v.options.color ?? v.options.colour,
      size: v.options.size ?? Object.entries(v.options).find(([k]) => k !== "color" && k !== "colour")?.[1] ?? v.title,
    }));
    const front = r.variants[0]?.placeholders.find((p) => p.position === "front") ?? r.variants[0]?.placeholders[0];
    return {
      colors: [...new Set(variants.map((v) => v.color).filter((c): c is string => !!c))],
      sizes: [...new Set(variants.map((v) => v.size).filter((s): s is string => !!s))],
      variants,
      printArea: front ? { width: front.width, height: front.height, position: front.position } : undefined,
    };
  });

// ---------------------------------------------------------------------------
// Pinterest (API v5). Jeton d'accès généré dans le portail développeur Pinterest.
// En accès d'essai, les épingles ne sont visibles que par toi : PINTEREST_SANDBOX=1 pour l'environnement de test.

export const pinterestSandbox = () => process.env.PINTEREST_SANDBOX === "1";

async function pinterest<T>(endpoint: string, init?: RequestInit): Promise<T> {
  const token = process.env.PINTEREST_ACCESS_TOKEN;
  if (!token) throw new ApiError("PINTEREST_ACCESS_TOKEN absent de .env.local", 503);
  const base = pinterestSandbox() ? "https://api-sandbox.pinterest.com/v5" : "https://api.pinterest.com/v5";
  const res = await fetch(`${base}${endpoint}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "User-Agent": USER_AGENT, ...init?.headers },
    cache: "no-store",
  });
  if (!res.ok) throw await readError(res, "Pinterest");
  const text = await res.text();
  return (text ? JSON.parse(text) : {}) as T;
}

export const pinterestAccount = () => pinterest<{ username?: string; account_type?: string }>("/user_account");

export async function pinterestBoards(): Promise<{ id: string; name: string }[]> {
  const r = await pinterest<{ items?: { id: string; name: string }[] }>("/boards?page_size=100");
  return (r.items ?? []).map((b) => ({ id: b.id, name: b.name }));
}

export function pinterestCreatePin(p: { boardId: string; title: string; description: string; link?: string; altText?: string; image: string; mime: string }) {
  return pinterest<{ id: string }>("/pins", {
    method: "POST",
    body: JSON.stringify({
      board_id: p.boardId,
      title: p.title.slice(0, 100),
      description: p.description.slice(0, 500),
      ...(p.link ? { link: p.link } : {}),
      ...(p.altText ? { alt_text: p.altText.slice(0, 500) } : {}),
      media_source: { source_type: "image_base64", content_type: p.mime, data: p.image },
    }),
  });
}

// ---------------------------------------------------------------------------
// Google Trends via SerpApi (https://serpapi.com/google-trends-api).
// Seules les recherches réussies sont décomptées du quota mensuel.

const SERPAPI = "https://serpapi.com";
const serpKey = () => {
  const k = process.env.SERPAPI_API_KEY;
  if (!k) throw new ApiError("Clé SerpApi absente : ajoute SERPAPI_API_KEY dans .env.local", 503);
  return k;
};

async function serp<T>(params: Record<string, string>): Promise<T> {
  const url = new URL(`${SERPAPI}/search.json`);
  for (const [k, v] of Object.entries({ ...params, api_key: serpKey() })) url.searchParams.set(k, v);
  const res = await fetch(url, { cache: "no-store" });
  const j = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok || j.error) throw new ApiError(`SerpApi : ${j.error ?? `erreur ${res.status}`}`, res.ok ? 502 : res.status);
  return j;
}

export async function serpAccount(): Promise<{ plan?: string; left?: number; perMonth?: number; used?: number }> {
  const url = new URL(`${SERPAPI}/account.json`);
  url.searchParams.set("api_key", serpKey());
  const res = await fetch(url, { cache: "no-store" });
  const j = (await res.json().catch(() => ({}))) as {
    error?: string;
    plan_name?: string;
    plan_searches_left?: number;
    searches_per_month?: number;
    this_month_usage?: number;
  };
  if (!res.ok || j.error) throw new ApiError(`SerpApi : ${j.error ?? `erreur ${res.status}`}`, res.ok ? 502 : res.status);
  return { plan: j.plan_name, left: j.plan_searches_left, perMonth: j.searches_per_month, used: j.this_month_usage };
}

const trendCommon = (geo: string, source: "web" | "shopping") => ({
  engine: "google_trends",
  geo,
  hl: "fr",
  tz: "-60",
  date: "today 12-m",
  ...(source === "shopping" ? { gprop: "froogle" } : {}),
});

/** Intérêt dans le temps pour 1 à 5 recherches (une requête). */
export async function trendsTimeseries(queries: string[], geo: string, source: "web" | "shopping") {
  const j = await serp<{
    interest_over_time?: { timeline_data: { timestamp: string; values: { query: string; extracted_value: number }[] }[] };
  }>({ ...trendCommon(geo, source), data_type: "TIMESERIES", q: queries.join(",") });
  const timeline = j.interest_over_time?.timeline_data ?? [];
  return queries.map((q, i) => ({
    query: q,
    points: timeline.map((row) => ({ t: Number(row.timestamp), v: row.values[i]?.extracted_value ?? 0 })),
  }));
}

/** Recherches associées en forte hausse pour une recherche (une requête). */
export async function trendsRising(query: string, geo: string, source: "web" | "shopping") {
  const j = await serp<{ related_queries?: { rising?: { query: string; value: string; extracted_value: number }[] } }>({
    ...trendCommon(geo, source),
    data_type: "RELATED_QUERIES",
    q: query,
  });
  return (j.related_queries?.rising ?? []).map((r) => {
    const breakout = !/^[+\d]/.test(r.value); // « Breakout » / « Record » au lieu d'un pourcentage
    return { query: r.query, breakout, growthLabel: breakout ? "Record" : r.value.startsWith("+") ? r.value : `+${r.extracted_value} %` };
  });
}

export const TRENDS_FILE = path.join(process.cwd(), "data", "trends.json");
