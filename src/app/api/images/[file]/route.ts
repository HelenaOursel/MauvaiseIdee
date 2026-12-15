// Sert les images générées conservées dans data/images.

import { readFile } from "node:fs/promises";
import path from "node:path";
import { IMAGES_DIR } from "@/lib/server/services";

const TYPES: Record<string, string> = {
  svg: "image/svg+xml",
  png: "image/png",
  webp: "image/webp",
  jpg: "image/jpeg",
};

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  // Nom de fichier strict : pas de chemin, pas de « .. ».
  if (!/^[A-Za-z0-9_-]+\.(svg|png|webp|jpg)$/.test(file)) return new Response("Nom invalide", { status: 400 });
  try {
    const data = await readFile(path.join(IMAGES_DIR, file));
    const ext = file.split(".").pop()!;
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": TYPES[ext],
        "Cache-Control": "private, max-age=31536000, immutable",
        // Un SVG servi seul ne doit pas pouvoir exécuter de script.
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:",
      },
    });
  } catch {
    return new Response("Introuvable", { status: 404 });
  }
}
