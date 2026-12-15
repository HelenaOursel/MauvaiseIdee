// Veille des tendances (Google Trends via SerpApi) : thèmes par défaut, calcul des évolutions,
// suggestions rédigées et rapport simulé pour le mode démo. Partagé entre serveur et interface.

import type { RisingQuery, TrendReport, TrendSeries, TrendSettings, TrendTheme } from "./types";

export const DEFAULT_TREND_THEMES: TrendTheme[] = [
  { id: "animaux", label: "Animaux", query: "t-shirt animaux", group: "sujet", related: true },
  { id: "humour", label: "Humour", query: "t-shirt humour", group: "sujet", related: true },
  { id: "message", label: "T-shirts à message", query: "t-shirt message", group: "sujet", related: false },
  { id: "chat", label: "Chat", query: "t-shirt chat", group: "animal", related: false },
  { id: "capybara", label: "Capybara", query: "capybara", group: "animal", related: false },
  { id: "paresseux", label: "Paresseux", query: "paresseux", group: "animal", related: false },
  { id: "abstrait", label: "Abstrait", query: "art abstrait", group: "style", related: false },
  { id: "minimaliste", label: "Minimaliste", query: "minimaliste", group: "style", related: false },
  { id: "retro", label: "Rétro", query: "rétro vintage", group: "style", related: false },
  { id: "aquarelle", label: "Aquarelle", query: "aquarelle", group: "style", related: false },
];

export const DEFAULT_TRENDS: TrendSettings = {
  themes: DEFAULT_TREND_THEMES,
  geo: "FR",
  source: "web",
  autoDaily: true,
};

export const GROUP_LABEL: Record<TrendTheme["group"], string> = { sujet: "Sujet", style: "Style", animal: "Animal" };

/** Offre gratuite SerpApi : 250 recherches par mois. */
export const SERPAPI_FREE_MONTHLY = 250;

/** Requêtes par veille : 1 par groupe de 5 thèmes (courbes), + 1 par thème « recherches associées ». */
export function requestsPerRun(s: TrendSettings): number {
  return Math.ceil(s.themes.length / 5) + s.themes.filter((t) => t.related).length;
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/** Évolution des 4 dernières semaines face aux 8 précédentes ; null si le volume est trop faible pour conclure. */
export function computeGrowth(points: { v: number }[]): number | null {
  if (points.length < 12) return null;
  const recent = avg(points.slice(-4).map((p) => p.v));
  const before = avg(points.slice(-12, -4).map((p) => p.v));
  if (before < 3 && recent < 3) return null;
  return before === 0 ? 1 : recent / before - 1;
}

const pct = (g: number) => `${g >= 0 ? "+" : "−"}${Math.round(Math.abs(g) * 100)} %`;

export interface Suggestion {
  tone: "hausse" | "baisse" | "nouveau" | "info";
  text: string;
  themeId?: string;
  idea?: string; // idée à proposer à l'Atelier
}

/** Suggestions rédigées à partir du rapport, des plus marquantes aux plus discrètes. */
export function buildSuggestions(report: TrendReport, themes: TrendTheme[]): Suggestion[] {
  const label = (id: string) => themes.find((t) => t.id === id)?.label ?? id;
  const group = (id: string) => themes.find((t) => t.id === id)?.group;
  const out: Suggestion[] = [];
  const withGrowth = report.series.filter((s): s is TrendSeries & { growth: number } => s.growth !== null);

  const rising = withGrowth.filter((s) => s.growth >= 0.15).sort((a, b) => b.growth - a.growth);
  for (const s of rising.slice(0, 3)) {
    const g = group(s.themeId);
    const what = g === "style" ? `Le style « ${label(s.themeId)} »` : g === "animal" ? `Les designs « ${label(s.themeId)} »` : `Les designs « ${label(s.themeId)} »`;
    out.push({
      tone: "hausse",
      text: `${what} ${g === "style" ? "est" : "sont"} en hausse : ${pct(s.growth)} sur les 4 dernières semaines.`,
      themeId: s.themeId,
      idea: g === "style" ? undefined : label(s.themeId),
    });
  }

  for (const q of report.rising.filter((r) => r.breakout).slice(0, 3)) {
    out.push({
      tone: "nouveau",
      text: `Recherche qui explose autour de « ${label(q.seed)} » : « ${q.query} » (${q.growthLabel}).`,
      idea: q.query,
    });
  }

  const falling = withGrowth.filter((s) => s.growth <= -0.15).sort((a, b) => a.growth - b.growth);
  for (const s of falling.slice(0, 2)) {
    out.push({ tone: "baisse", text: `« ${label(s.themeId)} » ralentit : ${pct(s.growth)}. Pas la priorité en ce moment.`, themeId: s.themeId });
  }

  // Style le plus porteur parmi les styles suivis.
  const styles = withGrowth.filter((s) => group(s.themeId) === "style").sort((a, b) => b.growth - a.growth);
  if (styles.length >= 2 && styles[0].growth > 0 && !rising.includes(styles[0])) {
    out.push({ tone: "info", text: `Parmi les styles suivis, la tendance penche vers « ${label(styles[0].themeId)} » (${pct(styles[0].growth)}).`, themeId: styles[0].themeId });
  }

  if (!out.length) out.push({ tone: "info", text: "Pas de mouvement marqué cette semaine : les thèmes suivis sont stables." });
  return out;
}

/** Liens pour voir des exemples, toutes boutiques confondues (à ouvrir soi-même). */
export const shoppingLink = (q: string) => `https://www.google.com/search?tbm=shop&q=${encodeURIComponent(q)}`;
export const imagesLink = (q: string) => `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(q)}`;
export const trendsLink = (q: string, geo: string) =>
  `https://trends.google.com/trends/explore?date=today%2012-m&geo=${encodeURIComponent(geo)}&q=${encodeURIComponent(q)}`;

function mulberry32(seed: number) {
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Rapport fictif, stable sur la journée (mode démo). */
export function mockReport(s: TrendSettings, now = new Date()): TrendReport {
  const day = Math.floor(now.getTime() / 86_400_000);
  const series: TrendSeries[] = s.themes.map((t, i) => {
    const rnd = mulberry32(day * 31 + i * 977 + t.query.length);
    const base = 25 + rnd() * 45;
    const drift = (rnd() - 0.45) * 1.6; // pente sur les dernières semaines
    const points = Array.from({ length: 52 }, (_, w) => {
      const late = Math.max(0, w - 40);
      const v = base + Math.sin((w / 52) * Math.PI * 2 + i) * 8 + late * drift * 2.2 + (rnd() - 0.5) * 6;
      return { t: Math.floor(now.getTime() / 1000) - (51 - w) * 7 * 86_400, v: Math.max(0, Math.min(100, Math.round(v))) };
    });
    return { themeId: t.id, query: t.query, points, growth: computeGrowth(points) };
  });
  const ideas: Record<string, string[]> = {
    animaux: ["t-shirt capybara drôle", "t-shirt axolotl"],
    humour: ["t-shirt phrase drôle travail", "t-shirt humour noir"],
  };
  const rising: RisingQuery[] = s.themes
    .filter((t) => t.related)
    .flatMap((t) =>
      (ideas[t.id] ?? [`${t.query} original`]).map((q, k) => ({
        seed: t.id,
        query: q,
        growthLabel: k === 0 ? "Record" : "+250 %",
        breakout: k === 0,
      })),
    );
  return { runAt: now.toISOString(), geo: s.geo, source: s.source, simulated: true, series, rising, requests: 0, errors: [] };
}
