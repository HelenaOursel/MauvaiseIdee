// Création réelle d'une épingle Pinterest (écrit sur le compte : seulement sur action explicite).

import { NextResponse } from "next/server";
import { ApiError, pinterestCreatePin, pinterestSandbox } from "@/lib/server/services";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let b: Record<string, unknown>;
  try {
    b = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Corps de requête invalide" }, { status: 400 });
  }
  const str = (k: string) => (typeof b[k] === "string" ? (b[k] as string) : "");
  const image = str("image").replace(/^data:image\/\w+;base64,/, "");
  const mime = str("mime") || "image/jpeg";
  if (!str("boardId") || !str("title") || !image) return NextResponse.json({ error: "Tableau, titre et image requis" }, { status: 400 });
  if (!["image/jpeg", "image/png"].includes(mime)) return NextResponse.json({ error: "Format d'image refusé" }, { status: 400 });
  const link = str("link");
  if (link && !/^https:\/\//.test(link)) return NextResponse.json({ error: "Le lien doit commencer par https://" }, { status: 400 });
  try {
    const pin = await pinterestCreatePin({
      boardId: str("boardId"),
      title: str("title"),
      description: str("description"),
      link: link || undefined,
      altText: str("altText") || undefined,
      image,
      mime,
    });
    const sandbox = pinterestSandbox();
    return NextResponse.json({ id: pin.id, url: sandbox ? undefined : `https://www.pinterest.com/pin/${pin.id}/`, sandbox });
  } catch (e) {
    const status = e instanceof ApiError ? e.status : 500;
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: status >= 400 ? status : 500 });
  }
}
