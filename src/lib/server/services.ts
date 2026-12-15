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
  return res.json() as Promise<T>;
}

export interface PrintifyShop {
  id: number;
  title: string;
  sales_channel: string;
}

export const printifyShops = () => printify<PrintifyShop[]>("/shops.json");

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
  printArea?: { width: number; height: number };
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
      printArea: front ? { width: front.width, height: front.height } : undefined,
    };
  });
