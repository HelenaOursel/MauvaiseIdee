"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/Icon";
import { needsAttention } from "@/lib/data";
import type { IconName } from "@/lib/icons";
import { useStore } from "@/lib/store";

export function Sidebar() {
  const pathname = usePathname();
  const { designs, publications, accounts, settings } = useStore();

  const toValidate = designs.filter((d) => d.status === "a_valider").length;
  const generating = designs.filter((d) => d.status === "generation").length;
  const errors = publications.filter((p) => p.status === "erreur").length;
  const accountIssues = accounts.filter(needsAttention).length;

  const nav: { href: string; label: string; icon: IconName; badge?: string; alert?: boolean }[] = [
    { href: "/atelier", label: "Atelier", icon: "pen-nib", badge: generating ? `${generating} en cours` : undefined },
    { href: "/validation", label: "Validation", icon: "circle-check", badge: toValidate ? String(toValidate) : undefined },
    { href: "/canaux", label: "Canaux", icon: "boxes-stacked", badge: errors ? `${errors} erreur${errors > 1 ? "s" : ""}` : undefined, alert: errors > 0 },
    { href: "/tendances", label: "Tendances", icon: "arrow-trend-up" },
    { href: "/stats", label: "Statistiques", icon: "chart-line" },
    { href: "/styles", label: "Styles", icon: "palette" },
    { href: "/comptes", label: "Comptes", icon: "key", badge: accountIssues ? `${accountIssues} à revoir` : undefined, alert: accountIssues > 0 },
    { href: "/parametres", label: "Paramètres", icon: "gear" },
  ];

  return (
    <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col border-r-2 border-charbon bg-creme px-4 py-6">
      <Link href="/atelier" className="mb-8 block rounded-2xl border-2 border-charbon bg-charbon px-4 py-3 text-creme shadow-dur">
        <span className="block font-display text-xl font-extrabold leading-none tracking-tight">MAUVAISE IDÉE</span>
        <span className="mt-1 block text-xs font-semibold tracking-[0.3em] text-jaune">STUDIO</span>
      </Link>

      <nav className="flex flex-col gap-1.5">
        {nav.map((item) => {
          const active = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 rounded-xl border-2 px-3 py-2.5 font-semibold transition ${
                active ? "border-charbon bg-white shadow-dur-sm" : "border-transparent hover:bg-white/60"
              }`}
            >
              <Icon name={item.icon} className="w-4 text-charbon/70" />
              <span className="flex-1">{item.label}</span>
              {item.badge && (
                <span
                  className={`rounded-full border-2 border-charbon px-2 text-xs font-bold tabular-nums ${
                    item.alert ? "bg-corail" : "bg-jaune"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <Link
        href="/parametres"
        className="mt-auto block rounded-xl border-2 border-dashed border-charbon/30 p-3 text-xs leading-relaxed text-encre-douce hover:border-charbon/60"
      >
        <span className="mb-1 flex items-center gap-2 text-sm font-bold text-charbon">
          <Icon name={settings.demoMode ? "flask" : "bolt"} className="w-4" />
          {settings.demoMode ? "Mode démo" : "Mode réel"}
        </span>
        {settings.demoMode
          ? "Générations et publications simulées, aucun crédit dépensé."
          : "Dessins générés par Recraft : chaque lot consomme des unités."}
        {settings.autoValidation.enabled && <span className="mt-1 block font-semibold text-charbon">Validation automatique activée</span>}
      </Link>
    </aside>
  );
}
