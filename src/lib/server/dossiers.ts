// Dossiers d'envoi assisté : pour chaque canal sans API de dépôt, le fichier prêt à téléverser
// et ses textes, rangés dans data/dossiers/<canal>/ (non versionné).

import { mkdir, readdir, readFile, writeFile, copyFile } from "node:fs/promises";
import path from "node:path";
import { IMAGES_DIR } from "./services";

export const DOSSIERS_DIR = path.join(process.cwd(), "data", "dossiers");

export const DOSSIER_CHANNELS = ["spreadshirt", "redbubble", "amazon", "adobestock", "instagram", "pinterest"] as const;
export type DossierChannel = (typeof DOSSIER_CHANNELS)[number];

export const isDossierChannel = (c: unknown): c is DossierChannel => DOSSIER_CHANNELS.includes(c as DossierChannel);

/** Nom de fichier sûr : lettres, chiffres, tiret, souligné. */
export const safeId = (s: string) => s.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40);

export interface DossierMeta {
  designId: string;
  file: string; // nom du fichier dans le dossier du canal
  title: string;
  description?: string;
  tags: string[];
  category?: number; // Adobe Stock
  aiGenerated?: boolean; // Adobe Stock
  createdAt: string;
}

export const channelDir = (channel: DossierChannel) => path.join(DOSSIERS_DIR, channel);

export async function saveDossier(
  channel: DossierChannel,
  meta: Omit<DossierMeta, "file" | "createdAt">,
  content: { base64: string; ext: "png" | "jpg" } | { copyImage: string },
): Promise<DossierMeta> {
  const dir = channelDir(channel);
  await mkdir(dir, { recursive: true });
  const id = safeId(meta.designId);
  let file: string;
  if ("copyImage" in content) {
    // Fichier Recraft d'origine (SVG) : copié tel quel.
    if (!/^[A-Za-z0-9_-]+\.(svg|png)$/.test(content.copyImage)) throw new Error("Image d'origine invalide");
    file = `${id}.${content.copyImage.split(".").pop()}`;
    await copyFile(path.join(IMAGES_DIR, content.copyImage), path.join(dir, file));
  } else {
    file = `${id}.${content.ext}`;
    await writeFile(path.join(dir, file), Buffer.from(content.base64, "base64"));
  }
  const full: DossierMeta = { ...meta, designId: id, file, createdAt: new Date().toISOString() };
  await writeFile(path.join(dir, `${id}.json`), JSON.stringify(full, null, 2));
  // Textes à copier-coller, à côté du fichier.
  const text = [
    `Titre : ${full.title}`,
    full.description ? `\nDescription :\n${full.description}` : "",
    `\nMots-clés : ${full.tags.join(", ")}`,
  ].join("\n");
  await writeFile(path.join(dir, `${id}.txt`), text, "utf8");
  return full;
}

export async function listDossiers(channel: DossierChannel): Promise<DossierMeta[]> {
  try {
    const names = (await readdir(channelDir(channel))).filter((n) => n.endsWith(".json"));
    const out: DossierMeta[] = [];
    for (const n of names) {
      try {
        out.push(JSON.parse(await readFile(path.join(channelDir(channel), n), "utf8")) as DossierMeta);
      } catch {
        // fichier abîmé : ignoré
      }
    }
    return out.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  } catch {
    return [];
  }
}

const csvCell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;

/**
 * CSV Adobe Stock (modèle officiel : Filename, Title, Keywords, Category, Releases).
 * Titre : 70 caractères au plus ; mots-clés : 49 au plus, séparés par des virgules.
 */
export function adobeCsv(items: DossierMeta[]): string {
  const rows = [["Filename", "Title", "Keywords", "Category", "Releases"].join(",")];
  for (const d of items) {
    rows.push(
      [csvCell(d.file), csvCell(d.title.slice(0, 70)), csvCell(d.tags.slice(0, 49).join(", ")), csvCell(d.category ?? ""), csvCell("")].join(","),
    );
  }
  return rows.join("\r\n") + "\r\n";
}
