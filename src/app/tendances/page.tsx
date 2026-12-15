"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ColumnChart } from "@/components/Charts";
import { Icon } from "@/components/Icon";
import { Button, Card, PageHeader, Switch } from "@/components/ui";
import type { IconName } from "@/lib/icons";
import { useStore } from "@/lib/store";
import {
  GROUP_LABEL,
  SERPAPI_FREE_MONTHLY,
  buildSuggestions,
  imagesLink,
  requestsPerRun,
  shoppingLink,
  trendsLink,
  type Suggestion,
} from "@/lib/trends";
import type { TrendSeries, TrendTheme } from "@/lib/types";

const COUNTRIES: [string, string][] = [
  ["FR", "France"],
  ["BE", "Belgique"],
  ["CH", "Suisse"],
  ["CA", "Canada"],
  ["DE", "Allemagne"],
  ["GB", "Royaume-Uni"],
  ["US", "États-Unis"],
];

const TONE: Record<Suggestion["tone"], { icon: IconName; label: string; cls: string }> = {
  hausse: { icon: "arrow-trend-up", label: "En hausse", cls: "bg-sauge" },
  nouveau: { icon: "fire", label: "Qui explose", cls: "bg-jaune" },
  baisse: { icon: "arrow-trend-down", label: "En baisse", cls: "bg-corail" },
  info: { icon: "circle-half-stroke", label: "À noter", cls: "bg-creme" },
};

const pct = (g: number) => `${g >= 0 ? "+" : "−"}${Math.round(Math.abs(g) * 100)} %`;
const semaine = (t: number) => new Date(t * 1000).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
const inputCls = "rounded-lg border-2 border-charbon bg-white px-2.5 py-1.5 text-sm";

/** Courbe sur 12 mois, une seule série, avec repère et infobulle au survol. */
function Sparkline({ points, label }: { points: TrendSeries["points"]; label: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 160;
  const H = 40;
  if (points.length < 2) return <span className="text-xs text-encre-douce">Pas de données</span>;
  const max = Math.max(...points.map((p) => p.v), 1);
  const x = (i: number) => (i / (points.length - 1)) * W;
  const y = (v: number) => H - 3 - (v / max) * (H - 6);
  const d = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ");
  const h = hover !== null ? points[hover] : null;
  return (
    <div className="relative w-40">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="block h-10 w-40 overflow-visible"
        role="img"
        aria-label={`${label} : intérêt sur 12 mois, dernière semaine ${points.at(-1)!.v} sur 100`}
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setHover(Math.round(((e.clientX - r.left) / r.width) * (points.length - 1)));
        }}
        onMouseLeave={() => setHover(null)}
      >
        {/* zone des 4 dernières semaines, celles qui comptent pour l'évolution */}
        <rect x={x(points.length - 4)} y={0} width={W - x(points.length - 4)} height={H} className="fill-jaune/25" />
        <path d={d} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {h && hover !== null && (
          <>
            <line x1={x(hover)} x2={x(hover)} y1={0} y2={H} className="stroke-charbon/30" strokeWidth={1} />
            <circle cx={x(hover)} cy={y(h.v)} r={3.5} className="fill-white stroke-charbon" strokeWidth={2} />
          </>
        )}
      </svg>
      {h && (
        <span className="pointer-events-none absolute -top-8 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-md border-2 border-charbon bg-white px-2 py-0.5 text-[11px] font-semibold shadow-dur-sm">
          Semaine du {semaine(h.t)} : {h.v}
        </span>
      )}
    </div>
  );
}

function ThemeEditor() {
  const { trends, updateTrends } = useStore();
  const setTheme = (id: string, patch: Partial<TrendTheme>) =>
    updateTrends({ themes: trends.themes.map((t) => (t.id === id ? { ...t, ...patch } : t)) });
  const perRun = requestsPerRun(trends);
  const perMonth = perRun * 30;

  return (
    <Card className="p-6">
      <h2 className="mb-1 font-display text-xl font-bold">Réglages de la veille</h2>
      <p className="mb-5 text-sm text-encre-douce">
        Chaque thème est une recherche Google suivie. Formule-les comme tes clients chercheraient, en français.
      </p>

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <label className="text-sm">
          <span className="mb-1 block text-xs font-semibold text-encre-douce">Source</span>
          <select value={trends.source} onChange={(e) => updateTrends({ source: e.target.value as "web" | "shopping" })} className={`${inputCls} w-full`}>
            <option value="web">Recherche Google</option>
            <option value="shopping">Google Shopping (achats)</option>
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-xs font-semibold text-encre-douce">Pays</span>
          <select value={trends.geo} onChange={(e) => updateTrends({ geo: e.target.value })} className={`${inputCls} w-full`}>
            {COUNTRIES.map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <div className="text-sm">
          <span className="mb-1 block text-xs font-semibold text-encre-douce">Veille automatique quotidienne</span>
          <div className="flex items-center gap-2 pt-1">
            <Switch label="Veille automatique quotidienne" checked={trends.autoDaily} onChange={(v) => updateTrends({ autoDaily: v })} />
            <span className="text-xs text-encre-douce">{trends.autoDaily ? "Une fois par jour, à l'ouverture de l'app" : "Manuelle"}</span>
          </div>
        </div>
      </div>

      <p className={`mb-4 rounded-lg px-3 py-2 text-xs ${perMonth > SERPAPI_FREE_MONTHLY ? "bg-[#fdeee9]" : "bg-creme"}`}>
        <strong>{perRun} requêtes par veille</strong> (1 par groupe de 5 thèmes, + 1 par thème avec recherches associées), soit environ{" "}
        <strong>{perMonth} par mois</strong> en veille quotidienne, pour {SERPAPI_FREE_MONTHLY} gratuites chez SerpApi.
        {perMonth > SERPAPI_FREE_MONTHLY && " Retire des thèmes ou des recherches associées pour rester dans l'offre gratuite."}
      </p>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[40rem] text-sm">
          <thead>
            <tr className="border-b-2 border-charbon text-left text-xs uppercase tracking-wide text-encre-douce">
              <th className="py-2 pr-2 font-semibold">Nom</th>
              <th className="px-2 py-2 font-semibold">Recherche Google suivie</th>
              <th className="px-2 py-2 font-semibold">Type</th>
              <th className="px-2 py-2 text-center font-semibold" title="Recherches associées en forte hausse : 1 requête de plus">
                Associées
              </th>
              <th />
            </tr>
          </thead>
          <tbody>
            {trends.themes.map((t) => (
              <tr key={t.id} className="border-b border-charbon/10">
                <td className="py-1.5 pr-2">
                  <input value={t.label} onChange={(e) => setTheme(t.id, { label: e.target.value })} aria-label="Nom du thème" className={`${inputCls} w-full`} />
                </td>
                <td className="px-2 py-1.5">
                  <input value={t.query} onChange={(e) => setTheme(t.id, { query: e.target.value })} aria-label={`Recherche suivie pour ${t.label}`} className={`${inputCls} w-full`} />
                </td>
                <td className="px-2 py-1.5">
                  <select value={t.group} onChange={(e) => setTheme(t.id, { group: e.target.value as TrendTheme["group"] })} aria-label={`Type de ${t.label}`} className={inputCls}>
                    {Object.entries(GROUP_LABEL).map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-2 py-1.5 text-center">
                  <input
                    type="checkbox"
                    checked={t.related}
                    onChange={(e) => setTheme(t.id, { related: e.target.checked })}
                    aria-label={`Recherches associées pour ${t.label}`}
                    className="size-4 accent-charbon"
                  />
                </td>
                <td className="py-1.5 pl-2 text-right">
                  <button
                    onClick={() => updateTrends({ themes: trends.themes.filter((x) => x.id !== t.id) })}
                    aria-label={`Retirer ${t.label}`}
                    className="rounded-lg p-1.5 text-corail hover:bg-corail/10"
                  >
                    <Icon name="trash" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Button
        size="sm"
        className="mt-3"
        onClick={() =>
          updateTrends({
            themes: [...trends.themes, { id: `theme-${Date.now().toString(36)}`, label: "Nouveau thème", query: "", group: "sujet", related: false }],
          })
        }
      >
        <Icon name="plus" /> Ajouter un thème
      </Button>
    </Card>
  );
}

export default function TendancesPage() {
  const { trends, trendReport: report, trendsRunning, trendsError, runTrends, settings, accounts } = useStore();
  const [selected, setSelected] = useState<string | null>(null);
  const serp = accounts.find((a) => a.id === "tendances");
  const keyOk = !!serp?.live && serp.status === "connecte";

  const label = (id: string) => trends.themes.find((t) => t.id === id)?.label ?? id;
  const suggestions = useMemo(() => (report ? buildSuggestions(report, trends.themes) : []), [report, trends.themes]);
  const series = useMemo(
    () =>
      [...(report?.series ?? [])]
        .filter((s) => trends.themes.some((t) => t.id === s.themeId))
        .sort((a, b) => (b.growth ?? -9) - (a.growth ?? -9)),
    [report, trends.themes],
  );
  const detail = series.find((s) => s.themeId === selected);
  const outdated = report && trends.themes.some((t) => !report.series.some((s) => s.themeId === t.id));

  return (
    <>
      <PageHeader title="Tendances" subtitle="Ce qui monte dans les recherches Google, toutes boutiques confondues.">
        {report && (
          <span className="rounded-full border-2 border-dashed border-charbon/40 px-3 py-1 text-xs font-semibold text-encre-douce">
            {report.simulated
              ? "Données simulées"
              : `Veille du ${new Date(report.runAt).toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}`}
          </span>
        )}
        {!settings.demoMode && (
          <Button variant="primary" onClick={() => void runTrends()} disabled={!keyOk || trendsRunning}>
            <Icon name={trendsRunning ? "spinner" : "rotate-right"} className={trendsRunning ? "animate-spin" : ""} />
            {trendsRunning ? "Veille en cours…" : `Lancer la veille (${requestsPerRun(trends)} requêtes)`}
          </Button>
        )}
      </PageHeader>

      {!settings.demoMode && !keyOk && (
        <Card className="mb-8 p-5">
          <p className="font-semibold">Branche Google Trends pour lancer la vraie veille</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-encre-douce">
            <li>
              Crée un compte gratuit sur <strong className="text-charbon">serpapi.com</strong> (250 recherches par mois, sans carte bancaire).
            </li>
            <li>
              Copie ta clé d&apos;API et ajoute la ligne <code className="rounded bg-creme px-1">SERPAPI_API_KEY=ta_clé</code> dans le fichier{" "}
              <code className="rounded bg-creme px-1">.env.local</code>.
            </li>
            <li>Redémarre l&apos;application : la veille se lancera ensuite seule, une fois par jour.</li>
          </ol>
          <p className="mt-2 text-xs text-encre-douce">
            Google a une API officielle, encore réservée à quelques développeurs sur candidature ; SerpApi lit les mêmes données Google Trends.
          </p>
        </Card>
      )}

      {trendsError && <p className="mb-6 rounded-xl border-2 border-corail bg-[#fdeee9] px-4 py-2.5 text-sm">Veille : {trendsError}</p>}

      {!report ? (
        <Card className="mb-8 px-6 py-12 text-center text-encre-douce">
          {keyOk ? "Aucune veille pour l'instant : lance la première." : "Aucune veille pour l'instant."}
        </Card>
      ) : (
        <>
          <h2 className="mb-3 font-display text-2xl font-bold">Suggestions du jour</h2>
          <div className="mb-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {suggestions.map((s, i) => {
              const tone = TONE[s.tone];
              return (
                <Card key={i} className="flex flex-col p-5">
                  <span className={`mb-3 inline-flex w-fit items-center gap-1.5 rounded-full border-2 border-charbon px-2.5 py-0.5 text-xs font-bold ${tone.cls}`}>
                    <Icon name={tone.icon} /> {tone.label}
                  </span>
                  <p className="mb-4 flex-1 font-medium leading-snug">{s.text}</p>
                  <div className="flex flex-wrap gap-2">
                    {s.idea && (
                      <Link href={`/atelier?idee=${encodeURIComponent(s.idea)}`}>
                        <Button size="sm" variant="primary">
                          <Icon name="pen-nib" /> Créer dans l&apos;Atelier
                        </Button>
                      </Link>
                    )}
                    {(s.idea || s.themeId) && (
                      <a href={shoppingLink(s.idea ?? trends.themes.find((t) => t.id === s.themeId)?.query ?? "")} target="_blank" rel="noreferrer">
                        <Button size="sm">
                          <Icon name="external" /> Exemples
                        </Button>
                      </a>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>

          {detail && (
            <Card className="mb-6 p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-xl font-bold">
                  {label(detail.themeId)} <span className="text-base font-normal text-encre-douce">« {detail.query} », intérêt sur 12 mois</span>
                </h2>
                <Button size="sm" variant="ghost" onClick={() => setSelected(null)}>
                  <Icon name="xmark" /> Fermer
                </Button>
              </div>
              <ColumnChart
                data={detail.points.map((p) => ({
                  key: String(p.t),
                  label: new Date(p.t * 1000).toLocaleDateString("fr-FR", { month: "short" }),
                  tooltip: `Semaine du ${semaine(p.t)}`,
                  value: p.v,
                }))}
                format={(n) => `${Math.round(n)}`}
              />
              <p className="mt-2 text-xs text-encre-douce">
                Indice Google de 0 à 100 : 100 = semaine où la recherche a été la plus fréquente sur la période, dans son groupe de comparaison.
              </p>
            </Card>
          )}

          <div className="mb-8 grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
            <Card className="overflow-hidden">
              <div className="border-b-2 border-charbon px-5 py-4">
                <h2 className="font-display text-xl font-bold">Thèmes suivis</h2>
                <p className="text-xs text-encre-douce">
                  Évolution des 4 dernières semaines (zone jaune) face aux 8 précédentes.
                  {outdated && " Des thèmes ont changé depuis la dernière veille : ils apparaîtront à la prochaine."}
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[44rem] text-sm">
                  <thead>
                    <tr className="border-b-2 border-charbon bg-creme text-left text-xs uppercase tracking-wide text-encre-douce">
                      <th className="px-5 py-2.5 font-semibold">Thème</th>
                      <th className="px-3 py-2.5 font-semibold">12 mois</th>
                      <th className="px-3 py-2.5 text-right font-semibold">Évolution</th>
                      <th className="px-3 py-2.5 font-semibold">Voir</th>
                      <th className="px-3 py-2.5" />
                    </tr>
                  </thead>
                  <tbody>
                    {series.map((s) => {
                      const t = trends.themes.find((x) => x.id === s.themeId)!;
                      const g = s.growth;
                      return (
                        <tr key={s.themeId} className={`border-b border-charbon/10 last:border-0 ${selected === s.themeId ? "bg-jaune/15" : ""}`}>
                          <td className="px-5 py-2.5">
                            <button className="text-left" onClick={() => setSelected(s.themeId)}>
                              <span className="block font-semibold hover:underline">{t.label}</span>
                              <span className="text-xs text-encre-douce">
                                {GROUP_LABEL[t.group]} · « {s.query} »
                              </span>
                            </button>
                          </td>
                          <td className="px-3 py-2.5">
                            <Sparkline points={s.points} label={t.label} />
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums">
                            {g === null ? (
                              <span className="text-xs text-encre-douce">Volume trop faible</span>
                            ) : (
                              <span className={`inline-flex items-center gap-1 font-bold ${g >= 0.15 ? "text-[#3f6b4b]" : g <= -0.15 ? "text-[#b8452f]" : ""}`}>
                                <Icon name={g >= 0.05 ? "arrow-trend-up" : g <= -0.05 ? "arrow-trend-down" : "minus"} className="text-xs" />
                                {pct(g)}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-xs">
                            <a href={trendsLink(s.query, report.geo)} target="_blank" rel="noreferrer" className="mr-2 font-semibold underline">
                              Trends
                            </a>
                            <a href={shoppingLink(s.query)} target="_blank" rel="noreferrer" className="mr-2 font-semibold underline">
                              Shopping
                            </a>
                            <a href={imagesLink(s.query)} target="_blank" rel="noreferrer" className="font-semibold underline">
                              Images
                            </a>
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            {t.group !== "style" && (
                              <Link href={`/atelier?idee=${encodeURIComponent(t.label)}`} className="text-xs font-semibold underline">
                                Atelier
                              </Link>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="mb-1 font-display text-xl font-bold">Recherches qui explosent</h2>
              <p className="mb-4 text-xs text-encre-douce">Recherches associées en plus forte hausse sur 12 mois.</p>
              {report.rising.length === 0 ? (
                <p className="text-sm text-encre-douce">Aucune. Coche « Associées » sur des thèmes dans les réglages.</p>
              ) : (
                <ul className="space-y-2">
                  {report.rising.map((r, i) => (
                    <li key={`${r.seed}-${r.query}-${i}`} className="flex items-start justify-between gap-2 border-b border-charbon/10 pb-2 text-sm last:border-0">
                      <span className="min-w-0">
                        <a href={shoppingLink(r.query)} target="_blank" rel="noreferrer" className="font-semibold hover:underline">
                          {r.query}
                        </a>
                        <span className="block text-xs text-encre-douce">autour de « {label(r.seed)} »</span>
                      </span>
                      <span className={`shrink-0 rounded-md border-2 border-charbon px-1.5 text-xs font-bold ${r.breakout ? "bg-jaune" : "bg-white"}`}>
                        {r.breakout && <Icon name="fire" className="mr-1" />}
                        {r.growthLabel}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}

      <ThemeEditor />

      <p className="mt-6 text-xs text-encre-douce">
        Les tendances inspirent des thèmes et des styles : ne reproduis jamais un design repéré. L&apos;anti-doublon de l&apos;Atelier compare
        seulement tes propres designs entre eux.
      </p>
    </>
  );
}
