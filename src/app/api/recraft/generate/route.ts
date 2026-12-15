// Génération réelle d'une illustration avec Recraft (consomme des unités API).
// Étapes : génération → détourage éventuel (PNG) → copie locale du fichier.

import { NextResponse } from "next/server";
import { ApiError, RECRAFT_COST, recraftGenerate, recraftRemoveBackground, saveImage } from "@/lib/server/services";

export const dynamic = "force-dynamic";

interface Body {
  designId: string;
  prompt: string;
  format: "vector" | "raster";
  removeBackground?: boolean;
  palette?: string[];
  styleId?: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: Request) {
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Corps de requête invalide" }, { status: 400 });
  }
  if (!body.prompt?.trim() || !body.designId || !["vector", "raster"].includes(body.format)) {
    return NextResponse.json({ error: "Champs requis : designId, prompt, format" }, { status: 400 });
  }

  try {
    const gen = await recraftGenerate({
      prompt: body.prompt.slice(0, 4000),
      format: body.format,
      palette: body.palette,
      // Seul un vrai identifiant de style Recraft (UUID) est transmis.
      styleId: body.styleId && UUID.test(body.styleId) ? body.styleId : undefined,
    });
    let url = gen.url;
    let credits = gen.credits;
    // Le SVG est déjà sans fond ; le détourage ne concerne que le PNG.
    if (body.format === "raster" && body.removeBackground) {
      const rb = await recraftRemoveBackground(url);
      url = rb.url;
      credits += rb.credits;
    }
    const file = await saveImage(url, body.designId);
    return NextResponse.json({ file, credits, model: gen.model, estimated: RECRAFT_COST[body.format] });
  } catch (e) {
    const status = e instanceof ApiError ? e.status : 500;
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: status >= 400 ? status : 500 });
  }
}
