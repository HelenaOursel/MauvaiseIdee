// Veille des tendances Google (SerpApi).
//   GET  → dernier rapport enregistré (data/trends.json), ou null
//   POST → lance une veille avec les thèmes reçus, enregistre et renvoie le rapport

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { TRENDS_FILE, trendsRising, trendsTimeseries } from "@/lib/server/services";
import { computeGrowth } from "@/lib/trends";
import type { TrendReport, TrendSettings } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ configured: !!process.env.SERPAPI_API_KEY, report: JSON.parse(await readFile(TRENDS_FILE, "utf8")) as TrendReport });
  } catch {
    return NextResponse.json({ configured: !!process.env.SERPAPI_API_KEY, report: null });
  }
}

let running = false; // une seule veille à la fois

export async function POST(req: Request) {
  if (!process.env.SERPAPI_API_KEY) {
    return NextResponse.json({ error: "Clé SerpApi absente : ajoute SERPAPI_API_KEY dans .env.local" }, { status: 503 });
  }
  let s: TrendSettings;
  try {
    s = (await req.json()) as TrendSettings;
  } catch {
    return NextResponse.json({ error: "Corps JSON attendu" }, { status: 400 });
  }
  const themes = (Array.isArray(s?.themes) ? s.themes : [])
    .filter((t) => typeof t?.query === "string" && t.query.trim())
    .slice(0, 40)
    .map((t) => ({ ...t, query: t.query.trim().slice(0, 100) }));
  const geo = /^[A-Z]{2}$/.test(s?.geo) ? s.geo : "FR";
  const source = s?.source === "shopping" ? "shopping" : "web";
  if (!themes.length) return NextResponse.json({ error: "Aucun thème à suivre" }, { status: 400 });
  if (running) return NextResponse.json({ error: "Une veille est déjà en cours" }, { status: 409 });

  running = true;
  const report: TrendReport = { runAt: new Date().toISOString(), geo, source, series: [], rising: [], requests: 0, errors: [] };
  try {
    // Courbes : 5 recherches par requête (chaque groupe a sa propre échelle 0–100, l'évolution reste comparable).
    for (let i = 0; i < themes.length; i += 5) {
      const group = themes.slice(i, i + 5);
      try {
        const res = await trendsTimeseries(group.map((t) => t.query), geo, source);
        report.requests++;
        res.forEach((r, k) => report.series.push({ themeId: group[k].id, query: r.query, points: r.points, growth: computeGrowth(r.points) }));
      } catch (e) {
        report.errors.push(e instanceof Error ? e.message : String(e));
      }
    }
    for (const t of themes.filter((x) => x.related)) {
      try {
        const res = await trendsRising(t.query, geo, source);
        report.requests++;
        report.rising.push(...res.slice(0, 8).map((r) => ({ seed: t.id, ...r })));
      } catch (e) {
        report.errors.push(e instanceof Error ? e.message : String(e));
      }
    }
    if (report.series.length || report.rising.length) {
      await mkdir(path.dirname(TRENDS_FILE), { recursive: true });
      await writeFile(TRENDS_FILE, JSON.stringify(report, null, 2));
    }
    return NextResponse.json({ report }, { status: report.series.length || report.rising.length ? 200 : 502 });
  } finally {
    running = false;
  }
}
