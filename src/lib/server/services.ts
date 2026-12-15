// Clients des API externes. À n'importer que depuis le code serveur (routes /api) :
// les jetons sont lus dans .env.local et ne sont jamais envoyés au navigateur.

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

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
export const RECRAFT_MODELS = { vector: "recraftv4_1_vector", raster: "recraftv4_1" } as const;
/** Coût en unités (1 000 unités = 1 $), d'après la grille tarifaire Recraft. */
export const RECRAFT_COST = { vector: 80, raster: 35, removeBackground: 10 } as const;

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
