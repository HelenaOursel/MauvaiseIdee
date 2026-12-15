// Téléchargement d'un fichier de dossier d'envoi assisté.

import { readFile } from "node:fs/promises";
import path from "node:path";
import { channelDir, isDossierChannel } from "@/lib/server/dossiers";

const TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", svg: "image/svg+xml", txt: "text/plain; charset=utf-8" };

export async function GET(_req: Request, { params }: { params: Promise<{ channel: string; file: string }> }) {
  const { channel, file } = await params;
  if (!isDossierChannel(channel) || !/^[A-Za-z0-9_-]+\.(png|jpg|svg|txt)$/.test(file)) return new Response("Nom invalide", { status: 400 });
  try {
    const data = await readFile(path.join(channelDir(channel), file));
    const ext = file.split(".").pop()!;
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": TYPES[ext],
        "Content-Disposition": `attachment; filename="${file}"`,
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return new Response("Introuvable", { status: 404 });
  }
}
