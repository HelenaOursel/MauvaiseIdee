"use client";

import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { Button, Switch, euros } from "@/components/ui";
import { etsyFees } from "@/lib/data";
import type { IconName } from "@/lib/icons";
import { productMissing } from "@/lib/products";
import { RECRAFT_MODEL_INFO } from "@/lib/recraft";
import { DESIGN_KINDS } from "@/lib/styles";
import type { ProductConfig } from "@/lib/types";

// Réponses de /api/printify/catalog (mêmes formes que src/lib/server/services.ts).
interface Blueprint {
  id: number;
  title: string;
  brand: string;
  model: string;
  image?: string;
}
interface Provider {
  id: number;
  title: string;
  country?: string;
  city?: string;
  productionDays?: number;
}
interface VariantInfo {
  colors: string[];
  sizes: string[];
  variants: { id: number; color?: string; size?: string }[];
  printArea?: { width: number; height: number };
}

const ICON_CHOICES: { icon: IconName; label: string }[] = [
  { icon: "shirt", label: "Textile" },
  { icon: "mug-hot", label: "Mug" },
  { icon: "image", label: "Affiche" },
  { icon: "bag-shopping", label: "Sac" },
  { icon: "note-sticky", label: "Sticker" },
  { icon: "tag", label: "Autre" },
];

// Fournisseurs proches d'abord : livraison plus rapide et sans douane pour des clients en France.
const EU = new Set(["FR", "DE", "ES", "IT", "NL", "BE", "PL", "CZ", "LV", "LT", "PT", "AT", "SE", "DK", "FI", "IE", "SK", "SI", "HU", "RO", "BG", "HR", "GR", "LU", "EE"]);
const COUNTRY: Record<string, string> = {
  FR: "France", DE: "Allemagne", ES: "Espagne", IT: "Italie", NL: "Pays-Bas", BE: "Belgique", PL: "Pologne", CZ: "Tchéquie",
  LV: "Lettonie", LT: "Lituanie", PT: "Portugal", GB: "Royaume-Uni", US: "États-Unis", CA: "Canada", AU: "Australie", CN: "Chine",
};
const rank = (p: Provider) => (p.country === "FR" ? 0 : p.country && EU.has(p.country) ? 1 : p.country === "GB" ? 2 : 3);

const inputCls = "w-full rounded-lg border-2 border-charbon bg-white px-2.5 py-1.5 text-sm";
const labelCls = "mb-1 block text-xs font-semibold text-encre-douce";

async function catalog<T>(query: string): Promise<T> {
  const res = await fetch(`/api/printify/catalog?${query}`);
  const j = await res.json();
  if (!res.ok) throw new Error(j.error ?? `Erreur ${res.status}`);
  return j as T;
}

function Chips({
  options,
  selected,
  onChange,
  label,
}: {
  options: string[];
  selected: string[];
  onChange: (v: string[]) => void;
  label: string;
}) {
  const [filter, setFilter] = useState("");
  const shown = options.filter((o) => o.toLowerCase().includes(filter.toLowerCase()));
  return (
    <div>
      <div className="mb-1.5 flex flex-wrap items-center gap-2">
        <p className={`${labelCls} mb-0`}>
          {label} · {selected.length}/{options.length}
        </p>
        <button type="button" className="text-xs font-semibold underline" onClick={() => onChange(options)}>
          Tout
        </button>
        <button type="button" className="text-xs font-semibold underline" onClick={() => onChange([])}>
          Aucun
        </button>
        {options.length > 16 && (
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filtrer…"
            aria-label={`Filtrer : ${label}`}
            className="ml-auto w-32 rounded-md border-2 border-charbon/30 px-2 py-0.5 text-xs"
          />
        )}
      </div>
      <div className="flex max-h-36 flex-wrap gap-1 overflow-y-auto">
        {shown.map((o) => {
          const on = selected.includes(o);
          return (
            <button
              key={o}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? selected.filter((x) => x !== o) : [...selected, o])}
              className={`rounded-md border-2 px-1.5 py-0.5 text-xs font-semibold ${on ? "border-charbon bg-jaune" : "border-charbon/15 bg-white hover:border-charbon"}`}
            >
              {o}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ProductEditor({
  initial,
  isNew,
  onSave,
  onDelete,
  onClose,
}: {
  initial: ProductConfig;
  isNew: boolean;
  onSave: (p: ProductConfig) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const [p, setP] = useState<ProductConfig>(initial);
  const set = (patch: Partial<ProductConfig>) => setP((cur) => ({ ...cur, ...patch }));

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Blueprint[]>([]);
  const [searching, setSearching] = useState(false);
  const [providers, setProviders] = useState<Provider[] | null>(null);
  const [variants, setVariants] = useState<VariantInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Recherche dans le catalogue (après une courte pause de frappe).
  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([]);
      return;
    }
    const t = window.setTimeout(() => {
      setSearching(true);
      catalog<{ blueprints: Blueprint[] }>(`q=${encodeURIComponent(query.trim())}`)
        .then((r) => {
          setResults(r.blueprints);
          setError(null);
        })
        .catch((e: Error) => setError(e.message))
        .finally(() => setSearching(false));
    }, 300);
    return () => window.clearTimeout(t);
  }, [query]);

  // Fournisseurs du support choisi.
  useEffect(() => {
    setProviders(null);
    if (!p.blueprintId) return;
    catalog<{ providers: Provider[] }>(`blueprint=${p.blueprintId}`)
      .then((r) => setProviders([...r.providers].sort((a, b) => rank(a) - rank(b) || a.title.localeCompare(b.title))))
      .catch((e: Error) => setError(e.message));
  }, [p.blueprintId]);

  // Couleurs, tailles et zone d'impression du fournisseur choisi.
  useEffect(() => {
    setVariants(null);
    if (!p.blueprintId || !p.providerId) return;
    catalog<VariantInfo>(`blueprint=${p.blueprintId}&provider=${p.providerId}`)
      .then((v) => {
        setVariants(v);
        // Support sans couleur (affiche, sticker…) ou sans taille : rien à choisir de ce côté.
        setP((cur) => ({ ...cur, printArea: v.printArea }));
      })
      .catch((e: Error) => setError(e.message));
  }, [p.blueprintId, p.providerId]);

  // Variantes retenues = couleurs × tailles cochées, parmi celles qui existent vraiment.
  const matched = useMemo(() => {
    if (!variants) return null;
    return variants.variants.filter(
      (v) =>
        (!variants.colors.length || (v.color !== undefined && p.colors.includes(v.color))) &&
        (!variants.sizes.length || (v.size !== undefined && p.sizes.includes(v.size))),
    );
  }, [variants, p.colors, p.sizes]);

  const draft: ProductConfig = matched ? { ...p, variantIds: matched.map((v) => v.id) } : p;
  const missing = productMissing(draft);
  const margin = p.price - p.cost - etsyFees(p.price);
  const provider = providers?.find((x) => x.id === p.providerId);

  function chooseBlueprint(b: Blueprint) {
    set({
      blueprintId: b.id,
      blueprintTitle: b.model ? `${b.title} · ${b.brand} ${b.model}` : b.title,
      providerId: undefined,
      providerTitle: undefined,
      providerCountry: undefined,
      colors: [],
      sizes: [],
      variantIds: [],
      printArea: undefined,
    });
    setQuery("");
    setResults([]);
  }

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-charbon/40" onClick={onClose}>
      <aside
        className="flex h-full w-full max-w-xl flex-col border-l-2 border-charbon bg-creme shadow-dur"
        onClick={(e) => e.stopPropagation()}
        aria-label="Configurer le support"
      >
        <header className="flex items-center justify-between border-b-2 border-charbon px-6 py-4">
          <h2 className="font-display text-2xl font-bold">{isNew ? "Nouveau support" : p.name}</h2>
          <button onClick={onClose} aria-label="Fermer" className="rounded-lg p-1.5 hover:bg-charbon/10">
            <Icon name="xmark" />
          </button>
        </header>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
            <div>
              <label className={labelCls} htmlFor="pr-name">
                Nom affiché
              </label>
              <input id="pr-name" value={p.name} onChange={(e) => set({ name: e.target.value })} className={inputCls} />
            </div>
            <div className="flex items-center gap-2 pb-1">
              <span className="text-sm font-semibold">Activé</span>
              <Switch label="Support activé" checked={p.enabled} onChange={(v) => set({ enabled: v })} />
            </div>
          </div>

          <div>
            <p className={labelCls}>Icône</p>
            <div className="flex flex-wrap gap-1.5">
              {ICON_CHOICES.map((c) => (
                <button
                  key={c.icon}
                  type="button"
                  aria-pressed={p.icon === c.icon}
                  title={c.label}
                  onClick={() => set({ icon: c.icon })}
                  className={`grid size-9 place-items-center rounded-lg border-2 ${p.icon === c.icon ? "border-charbon bg-jaune" : "border-charbon/20 bg-white"}`}
                >
                  <Icon name={c.icon} />
                </button>
              ))}
            </div>
          </div>

          {/* Support du catalogue Printify */}
          <section className="rounded-xl border-2 border-charbon/15 bg-white p-4">
            <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
              <span className="grid size-5 place-items-center rounded-full bg-charbon text-[11px] text-creme">1</span>
              Support Printify
            </p>
            {p.blueprintId ? (
              <p className="mb-2 text-sm">
                <strong>{p.blueprintTitle}</strong> <span className="text-encre-douce">(n° {p.blueprintId})</span>
              </p>
            ) : (
              <p className="mb-2 text-sm text-encre-douce">Aucun support choisi.</p>
            )}
            <div className="relative">
              <Icon name="magnifying-glass" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-encre-douce" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Chercher dans le catalogue : 3001, hoodie, mug, poster, tote…"
                aria-label="Chercher un support Printify"
                className={`${inputCls} pl-8`}
              />
            </div>
            {searching && <p className="mt-2 text-xs text-encre-douce">Recherche…</p>}
            {results.length > 0 && (
              <ul className="mt-2 max-h-64 divide-y divide-charbon/10 overflow-y-auto rounded-lg border-2 border-charbon/15">
                {results.map((b) => (
                  <li key={b.id}>
                    <button type="button" onClick={() => chooseBlueprint(b)} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-creme">
                      {b.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={b.image} alt="" className="size-10 shrink-0 rounded border border-charbon/10 object-cover" />
                      ) : (
                        <span className="size-10 shrink-0 rounded bg-creme" />
                      )}
                      <span className="min-w-0 text-sm">
                        <span className="block truncate font-semibold">{b.title}</span>
                        <span className="text-xs text-encre-douce">
                          {[b.brand, b.model].filter((x) => x && x !== "Generic brand").join(" ")} · n° {b.id}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {query.trim().length >= 2 && !searching && !results.length && !error && (
              <p className="mt-2 text-xs text-encre-douce">Aucun support trouvé. Essaie en anglais (hoodie, poster, tote bag…).</p>
            )}
          </section>

          {/* Fournisseur */}
          {p.blueprintId && (
            <section className="rounded-xl border-2 border-charbon/15 bg-white p-4">
              <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
                <span className="grid size-5 place-items-center rounded-full bg-charbon text-[11px] text-creme">2</span>
                Fournisseur d&apos;impression
              </p>
              {!providers ? (
                <p className="text-xs text-encre-douce">Chargement des fournisseurs…</p>
              ) : (
                <>
                  <select
                    value={p.providerId ?? ""}
                    onChange={(e) => {
                      const pr = providers.find((x) => x.id === Number(e.target.value));
                      set({ providerId: pr?.id, providerTitle: pr?.title, providerCountry: pr?.country, colors: [], sizes: [], variantIds: [] });
                    }}
                    className={inputCls}
                    aria-label="Fournisseur d'impression"
                  >
                    <option value="">Choisir parmi {providers.length} fournisseurs…</option>
                    {providers.map((pr) => (
                      <option key={pr.id} value={pr.id}>
                        {pr.title} · {pr.country ? (COUNTRY[pr.country] ?? pr.country) : "pays inconnu"}
                        {pr.productionDays ? ` · ~${pr.productionDays.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} j de fabrication` : ""}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs text-encre-douce">
                    <Icon name="truck" />
                    {provider
                      ? provider.country && EU.has(provider.country)
                        ? "Fabriqué dans l'Union européenne : livraison plus rapide, pas de douane pour tes clients français."
                        : "Fabriqué hors de l'Union européenne : délais plus longs, frais de douane possibles pour tes clients."
                      : "Les fournisseurs en France et en Europe sont listés en premier."}
                  </p>
                </>
              )}
            </section>
          )}

          {/* Couleurs et tailles */}
          {p.providerId && (
            <section className="space-y-3 rounded-xl border-2 border-charbon/15 bg-white p-4">
              <p className="flex items-center gap-1.5 text-sm font-semibold">
                <span className="grid size-5 place-items-center rounded-full bg-charbon text-[11px] text-creme">3</span>
                Couleurs et tailles proposées
              </p>
              {!variants ? (
                <p className="text-xs text-encre-douce">Chargement des variantes…</p>
              ) : (
                <>
                  {variants.colors.length > 0 && <Chips label="Couleurs" options={variants.colors} selected={p.colors} onChange={(colors) => set({ colors })} />}
                  {variants.sizes.length > 0 && (
                    <Chips label={variants.colors.length ? "Tailles" : "Formats"} options={variants.sizes} selected={p.sizes} onChange={(sizes) => set({ sizes })} />
                  )}
                  <p className="text-xs">
                    <strong>{matched?.length ?? 0}</strong> variante{(matched?.length ?? 0) > 1 ? "s" : ""} retenue{(matched?.length ?? 0) > 1 ? "s" : ""}
                    {variants.printArea && (
                      <span className="text-encre-douce">
                        {" "}
                        · zone d&apos;impression avant : {variants.printArea.width} × {variants.printArea.height} px
                      </span>
                    )}
                  </p>
                  {variants.printArea && Math.max(variants.printArea.width, variants.printArea.height) > 1024 && (
                    <p className="rounded-lg bg-creme px-3 py-2 text-xs text-encre-douce">
                      Un dessin SVG ({RECRAFT_MODEL_INFO.vector.label}) s&apos;adapte sans perte à cette zone. Un PNG de 1024 px devra être
                      agrandi pour l&apos;occuper.
                    </p>
                  )}
                </>
              )}
            </section>
          )}

          {/* Prix */}
          <section className="rounded-xl border-2 border-charbon/15 bg-white p-4">
            <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
              <span className="grid size-5 place-items-center rounded-full bg-charbon text-[11px] text-creme">4</span>
              Prix et marge
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls} htmlFor="pr-price">
                  Prix de vente TTC (€)
                </label>
                <input
                  id="pr-price"
                  type="number"
                  min={0}
                  step={0.1}
                  value={p.price}
                  onChange={(e) => set({ price: Math.max(0, Number(e.target.value) || 0) })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls} htmlFor="pr-cost">
                  Coût de production estimé (€)
                </label>
                <input
                  id="pr-cost"
                  type="number"
                  min={0}
                  step={0.1}
                  value={p.cost}
                  onChange={(e) => set({ cost: Math.max(0, Number(e.target.value) || 0) })}
                  className={inputCls}
                />
              </div>
            </div>
            <p className="mt-2 text-sm">
              Marge nette par vente sur Etsy :{" "}
              <strong className={margin < 0 ? "text-corail" : ""}>{euros(margin, 2)}</strong>
              <span className="text-xs text-encre-douce"> (frais Etsy estimés {euros(etsyFees(p.price), 2)})</span>
            </p>
            <p className="mt-1 text-xs text-encre-douce">
              Le catalogue Printify ne donne pas le coût de fabrication : il s&apos;affiche dans Printify au moment de créer le produit. Ajuste
              cette estimation à ce moment-là.
            </p>
          </section>

          <div>
            <p className={labelCls}>Types de design imprimés sur ce support</p>
            <div className="flex flex-wrap gap-1.5">
              {DESIGN_KINDS.map((k) => {
                const on = p.kinds.includes(k.id);
                return (
                  <label
                    key={k.id}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border-2 border-charbon/20 bg-white px-2.5 py-1 text-sm has-[:checked]:border-charbon has-[:checked]:bg-jaune/40"
                  >
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() => set({ kinds: on ? p.kinds.filter((x) => x !== k.id) : [...p.kinds, k.id] })}
                      className="accent-charbon"
                    />
                    {k.label}
                  </label>
                );
              })}
            </div>
          </div>

          {error && <p className="rounded-lg bg-[#fdeee9] px-3 py-2 text-sm">Catalogue Printify : {error}</p>}
        </div>

        <footer className="flex flex-wrap items-center gap-2 border-t-2 border-charbon px-6 py-4">
          <Button variant="primary" onClick={() => onSave(draft)} disabled={!p.name.trim()}>
            Enregistrer
          </Button>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <span className="text-xs text-encre-douce">{missing.length ? `À compléter : ${missing.join(", ")}` : "Prêt pour Printify"}</span>
          {!isNew && (
            <Button variant="ghost" className="ml-auto text-corail" onClick={() => confirm(`Supprimer le support « ${p.name} » ?`) && onDelete()}>
              <Icon name="trash" /> Supprimer
            </Button>
          )}
        </footer>
      </aside>
    </div>
  );
}
