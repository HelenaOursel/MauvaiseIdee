// Session Chrome des sites pilotés par script (Spreadshirt, Adobe Stock).
//   GET                         → état de la session
//   POST { action: "login" }    → ouvre une fenêtre Chrome pour se connecter (une seule fois)
//   POST { action: "check" }    → vérifie la session, sans fenêtre visible
//   POST { action: "forget" }   → supprime la session enregistrée

import { NextResponse } from "next/server";
import { checkSession, forgetSession, isScriptSite, siteStatus, startLogin } from "@/lib/server/browser";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ site: string }> }) {
  const { site } = await params;
  if (!isScriptSite(site)) return NextResponse.json({ error: "Site inconnu" }, { status: 400 });
  return NextResponse.json(siteStatus(site));
}

export async function POST(req: Request, { params }: { params: Promise<{ site: string }> }) {
  const { site } = await params;
  if (!isScriptSite(site)) return NextResponse.json({ error: "Site inconnu" }, { status: 400 });
  let body: { action?: string } = {};
  try {
    body = (await req.json()) as { action?: string };
  } catch {
    // corps vide
  }
  try {
    if (body.action === "login") startLogin(site);
    else if (body.action === "check") await checkSession(site);
    else if (body.action === "forget") await forgetSession(site);
    else return NextResponse.json({ error: "Action inconnue" }, { status: 400 });
    return NextResponse.json(siteStatus(site));
  } catch (e) {
    return NextResponse.json({ ...siteStatus(site), error: e instanceof Error ? e.message : String(e) }, { status: 409 });
  }
}
