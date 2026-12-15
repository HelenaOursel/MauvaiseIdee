// Dossiers d'envoi assisté.
//   POST { channel, designId, meta, image?, ext?, copyImage? } → enregistre le fichier et ses textes
//   GET  ?channel=…                                           → liste des dossiers du canal
//   GET  ?channel=adobestock&format=csv&ids=a,b               → CSV des titres et mots-clés (Adobe Stock)
//   POST { action: "open", channel }                          → ouvre le dossier dans l'explorateur de fichiers

import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { NextResponse } from "next/server";
import { adobeCsv, channelDir, isDossierChannel, listDossiers, saveDossier, safeId } from "@/lib/server/dossiers";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const channel = url.searchParams.get("channel");
  if (!isDossierChannel(channel)) return NextResponse.json({ error: "Canal inconnu" }, { status: 400 });
  const ids = (url.searchParams.get("ids") ?? "").split(",").map(safeId).filter(Boolean);
  let items = await listDossiers(channel);
  if (ids.length) items = items.filter((d) => ids.includes(d.designId));
  if (url.searchParams.get("format") === "csv") {
    return new Response(adobeCsv(items), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="adobe-stock-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  }
  return NextResponse.json({ dir: channelDir(channel), items });
}

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Corps de requête invalide" }, { status: 400 });
  }
  const channel = body.channel;
  if (!isDossierChannel(channel)) return NextResponse.json({ error: "Canal inconnu" }, { status: 400 });

  if (body.action === "open") {
    const dir = channelDir(channel);
    await mkdir(dir, { recursive: true });
    const cmd = process.platform === "win32" ? "explorer.exe" : process.platform === "darwin" ? "open" : "xdg-open";
    spawn(cmd, [dir], { detached: true, stdio: "ignore" }).unref();
    return NextResponse.json({ ok: true, dir });
  }

  const meta = (body.meta ?? {}) as { title?: string; description?: string; tags?: string[]; category?: number; aiGenerated?: boolean };
  const designId = typeof body.designId === "string" ? body.designId : "";
  if (!designId || !meta.title) return NextResponse.json({ error: "designId et titre requis" }, { status: 400 });
  const tags = (Array.isArray(meta.tags) ? meta.tags : []).filter((t): t is string => typeof t === "string");

  try {
    const content =
      typeof body.copyImage === "string"
        ? { copyImage: body.copyImage }
        : typeof body.image === "string" && (body.ext === "png" || body.ext === "jpg")
          ? { base64: body.image.replace(/^data:image\/\w+;base64,/, ""), ext: body.ext as "png" | "jpg" }
          : null;
    if (!content) return NextResponse.json({ error: "Fichier manquant" }, { status: 400 });
    const saved = await saveDossier(
      channel,
      { designId, title: meta.title, description: meta.description, tags, category: meta.category, aiGenerated: meta.aiGenerated },
      content,
    );
    return NextResponse.json({ dossier: saved, dir: channelDir(channel) });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
