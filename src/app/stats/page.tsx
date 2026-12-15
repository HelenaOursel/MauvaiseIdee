"use client";

import { useMemo, useState } from "react";
import { BarList, ColumnChart, type BarDatum } from "@/components/Charts";
import { Icon } from "@/components/Icon";
import { Button, Card, PageHeader, Tabs, euros } from "@/components/ui";
import { dayKey, daysAgo } from "@/lib/seed";
import { useStore } from "@/lib/store";
import { designTitle } from "@/lib/styles";
import type { Order, ProductType } from "@/lib/types";

type Period = "7" | "30" | "90";

const margin = (o: Order) => o.price - o.cost - o.fees;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

function delta(cur: number, prev: number): string | null {
  if (prev === 0) return null;
  const pct = ((cur - prev) / prev) * 100;
  return `${pct >= 0 ? "+" : ""}${pct.toFixed(0)} %`;
}

export default function StatsPage() {
  const { orders, clicks, designs, settings, products } = useStore();
  const [period, setPeriod] = useState<Period>("30");
  const [asTable, setAsTable] = useState(false);
  const days = Number(period);

  const s = useMemo(() => {
    const keys = Array.from({ length: days }, (_, i) => dayKey(daysAgo(days - 1 - i)));
    const from = keys[0];
    const prevFrom = dayKey(daysAgo(days * 2 - 1));
    const cur = orders.filter((o) => o.date >= from);
    const prev = orders.filter((o) => o.date >= prevFrom && o.date < from);

    const revenue = sum(cur.map((o) => o.price));
    const net = sum(cur.map(margin));
    const prevRevenue = sum(prev.map((o) => o.price));
    const prevNet = sum(prev.map(margin));

    const byDay: BarDatum[] = keys.map((k) => {
      const os = cur.filter((o) => o.date === k);
      const d = new Date(`${k}T12:00:00`);
      return {
        key: k,
        label: days <= 7 ? d.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric" }) : d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" }),
        tooltip: d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }),
        value: sum(os.map((o) => o.price)),
        detail: `${os.length} commande${os.length > 1 ? "s" : ""}`,
      };
    });

    // Supports activés, plus ceux qui apparaissent dans les commandes (même désactivés depuis).
    const productNames: ProductType[] = [...new Set([...products.filter((p) => p.enabled).map((p) => p.name), ...cur.map((o) => o.product)])];
    const byProduct = productNames
      .map((p) => {
        const os = cur.filter((o) => o.product === p);
        return { label: p, value: sum(os.map((o) => o.price)), detail: `${os.length} vte${os.length > 1 ? "s" : ""}` };
      })
      .sort((a, b) => b.value - a.value);

    const curClicks = clicks.filter((c) => c.date >= from);
    const clickLabels = { etsy: "Recherche Etsy", pinterest: "Pinterest", instagram: "Instagram" } as const;
    const byChannel = (Object.keys(clickLabels) as (keyof typeof clickLabels)[])
      .map((ch): { label: string; value: number } => ({ label: clickLabels[ch], value: sum(curClicks.filter((c) => c.channel === ch).map((c) => c.clicks)) }))
      .concat([{ label: "TikTok", value: 0 }])
      .sort((a, b) => b.value - a.value);
    const totalClicks = sum(byChannel.map((c) => c.value));

    const perDesign = designs
      .filter((d) => d.status === "valide")
      .map((d) => {
        const os = cur.filter((o) => o.designId === d.id);
        return { design: d, count: os.length, revenue: sum(os.map((o) => o.price)), net: sum(os.map(margin)) };
      })
      .sort((a, b) => b.revenue - a.revenue);

    return {
      revenue,
      net,
      count: cur.length,
      basket: cur.length ? revenue / cur.length : 0,
      dRevenue: delta(revenue, prevRevenue),
      dNet: delta(net, prevNet),
      dCount: delta(cur.length, prev.length),
      byDay,
      byProduct,
      byChannel,
      conversion: totalClicks ? (cur.length / totalClicks) * 100 : 0,
      perDesign,
    };
  }, [orders, clicks, designs, days, products]);

  const kpis = [
    { label: "Chiffre d'affaires", value: euros(s.revenue), delta: s.dRevenue },
    { label: "Marge nette estimée", value: euros(s.net), delta: s.dNet, hint: s.revenue ? `${((s.net / s.revenue) * 100).toFixed(0)} % du CA` : undefined },
    { label: "Commandes", value: String(s.count), delta: s.dCount },
    { label: "Panier moyen", value: euros(s.basket, 2), hint: `Conversion ${s.conversion.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} % des clics` },
  ];

  const sleeping = s.perDesign.filter((p) => p.count === 0);

  return (
    <>
      <PageHeader title="Statistiques" subtitle="Ventes Etsy, marges et trafic des canaux.">
        {settings.demoMode && (
          <span className="rounded-full border-2 border-dashed border-charbon/40 px-3 py-1 text-xs font-semibold text-encre-douce">
            Données simulées
          </span>
        )}
        <Tabs
          value={period}
          onChange={setPeriod}
          items={[
            { value: "7", label: "7 jours" },
            { value: "30", label: "30 jours" },
            { value: "90", label: "90 jours" },
          ]}
        />
      </PageHeader>

      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {kpis.map((k) => (
          <Card key={k.label} className="px-5 py-4">
            <p className="text-sm font-medium text-encre-douce">{k.label}</p>
            <p className="font-display text-3xl font-extrabold tabular-nums">{k.value}</p>
            <p className="mt-0.5 text-xs text-encre-douce">
              {k.delta && (
                <span className="font-semibold text-charbon">
                  <Icon name={k.delta.startsWith("+") ? "caret-up" : "caret-down"} /> {k.delta}
                </span>
              )}
              {k.delta && " vs période précédente"}
              {!k.delta && k.hint}
              {k.delta && k.hint && <span className="block">{k.hint}</span>}
            </p>
          </Card>
        ))}
      </div>

      <Card className="mb-8 p-6">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className="font-display text-xl font-bold">Chiffre d&apos;affaires par jour</h2>
          <Button size="sm" variant="ghost" onClick={() => setAsTable((v) => !v)}>
            {asTable ? "Voir le graphique" : "Voir le tableau"}
          </Button>
        </div>
        {!orders.length ? (
          <p className="grid h-48 place-items-center rounded-xl border-2 border-dashed border-charbon/20 text-sm text-encre-douce">
            Aucune vente pour l&apos;instant. Les commandes Etsy apparaîtront ici une fois la boutique branchée.
          </p>
        ) : asTable ? (
          <div className="max-h-80 overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-white">
                <tr className="border-b-2 border-charbon text-left text-xs uppercase tracking-wide text-encre-douce">
                  <th className="py-2 font-semibold">Jour</th>
                  <th className="py-2 text-right font-semibold">Commandes</th>
                  <th className="py-2 text-right font-semibold">CA</th>
                </tr>
              </thead>
              <tbody>
                {[...s.byDay].reverse().map((d) => (
                  <tr key={d.key} className="border-b border-charbon/10">
                    <td className="py-1.5 capitalize">{d.tooltip}</td>
                    <td className="py-1.5 text-right tabular-nums">{d.detail?.split(" ")[0]}</td>
                    <td className="py-1.5 text-right tabular-nums">{euros(d.value, 2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <ColumnChart data={s.byDay} format={(n) => euros(n)} />
        )}
      </Card>

      <div className="mb-8 grid gap-8 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="mb-5 font-display text-xl font-bold">Ventes par support</h2>
          <BarList items={s.byProduct} format={(n) => euros(n)} />
        </Card>
        <Card className="p-6">
          <h2 className="mb-1 font-display text-xl font-bold">Clics vers la boutique</h2>
          <p className="mb-5 text-xs text-encre-douce">TikTok : publication automatique pas encore auditée.</p>
          <BarList items={s.byChannel} format={(n) => n.toLocaleString("fr-FR")} />
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-charbon px-6 py-4">
          <h2 className="font-display text-xl font-bold">Performance par design</h2>
          {sleeping.length > 0 && (
            <p className="text-sm">
              <span className="mr-1 rounded-full border-2 border-charbon bg-jaune px-2 py-0.5 text-xs font-bold">
                {sleeping.length}
              </span>
              sans vente sur la période
            </p>
          )}
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b-2 border-charbon bg-creme text-left text-xs uppercase tracking-wide text-encre-douce">
              <th className="px-6 py-2.5 font-semibold">Design</th>
              <th className="px-3 py-2.5 text-right font-semibold">Commandes</th>
              <th className="px-3 py-2.5 text-right font-semibold">CA</th>
              <th className="px-3 py-2.5 text-right font-semibold">Marge nette</th>
              <th className="px-6 py-2.5 font-semibold">Part du CA</th>
            </tr>
          </thead>
          <tbody>
            {s.perDesign.map((p) => (
              <tr key={p.design.id} className="border-b border-charbon/10 last:border-0">
                <td className="px-6 py-2.5">
                  <Icon name={p.design.icon} className="mr-2 w-4 text-encre-douce" />
                  <span className="mr-2 text-xs font-bold text-encre-douce">{p.design.id}</span>
                  <span className="font-semibold">{designTitle(p.design)}</span>
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums">{p.count}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{euros(p.revenue)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{euros(p.net)}</td>
                <td className="px-6 py-2.5">
                  {p.count === 0 ? (
                    <span className="text-xs font-semibold text-encre-douce">À relancer ou retirer</span>
                  ) : (
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-32 rounded-full bg-charbon/8">
                        <div
                          className="h-full rounded-full bg-charbon"
                          style={{ width: `${s.revenue ? (p.revenue / s.revenue) * 100 : 0}%` }}
                        />
                      </div>
                      <span className="text-xs tabular-nums text-encre-douce">
                        {s.revenue ? ((p.revenue / s.revenue) * 100).toFixed(0) : 0} %
                      </span>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
