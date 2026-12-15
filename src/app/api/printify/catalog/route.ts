// Catalogue Printify (lecture seule, sans coût) :
//   ?q=t-shirt                     → supports correspondants
//   ?blueprint=12                  → fournisseurs de ce support
//   ?blueprint=12&provider=26      → couleurs, tailles, variantes, zone d'impression

import { NextResponse } from "next/server";
import { ApiError, blueprintProviders, providerVariants, searchBlueprints } from "@/lib/server/services";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!process.env.PRINTIFY_API_TOKEN) {
    return NextResponse.json({ error: "Clé Printify absente (.env.local)" }, { status: 503 });
  }
  const url = new URL(req.url);
  const q = url.searchParams.get("q");
  const blueprint = Number(url.searchParams.get("blueprint"));
  const provider = Number(url.searchParams.get("provider"));
  try {
    if (q !== null) return NextResponse.json({ blueprints: await searchBlueprints(q.slice(0, 80)) });
    if (Number.isInteger(blueprint) && blueprint > 0) {
      if (Number.isInteger(provider) && provider > 0) return NextResponse.json(await providerVariants(blueprint, provider));
      return NextResponse.json({ providers: await blueprintProviders(blueprint) });
    }
    return NextResponse.json({ error: "Paramètre q ou blueprint attendu" }, { status: 400 });
  } catch (e) {
    const status = e instanceof ApiError ? e.status : 500;
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status });
  }
}
