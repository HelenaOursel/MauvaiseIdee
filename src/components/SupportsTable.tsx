"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { ProductEditor } from "@/components/ProductEditor";
import { Button, Card, Tabs, euros } from "@/components/ui";
import { CHANNELS, etsyFees } from "@/lib/data";
import { PRODUCT_CHANNELS, productMissing } from "@/lib/products";
import { useStore } from "@/lib/store";
import type { ProductConfig } from "@/lib/types";

/** Supports d'impression Printify et choix des canaux qui les utilisent. */
export function SupportsTable() {
  const { products, channelProducts, channelConfigs, saveProduct, deleteProduct, toggleChannelProduct, restoreDefaultProducts } = useStore();
  // Colonnes : canaux activés qui utilisent les supports Printify.
  const cols = PRODUCT_CHANNELS.filter((c) => channelConfigs[c]?.enabled);
  const [editing, setEditing] = useState<{ product: ProductConfig; isNew: boolean } | null>(null);
  const [search, setSearch] = useState("");
  const [show, setShow] = useState<"tous" | "actifs" | "a_completer" | "inactifs">("tous");

  // Recherche sur le nom, le support Printify, le fournisseur, le pays et les couleurs ; accents ignorés.
  const fold = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const words = fold(search).split(/\s+/).filter(Boolean);
  const shown = products.filter((p) => {
    if (show === "actifs" && !p.enabled) return false;
    if (show === "inactifs" && p.enabled) return false;
    if (show === "a_completer" && !(p.enabled && productMissing(p).length)) return false;
    const hay = fold([p.name, p.blueprintTitle, p.blueprintId, p.providerTitle, p.providerCountry, ...p.colors, ...p.sizes].filter(Boolean).join(" "));
    return words.every((w) => hay.includes(w));
  });

  function addProduct() {
    setEditing({
      isNew: true,
      product: {
        id: `support-${Date.now().toString(36)}`,
        name: "",
        icon: "tag",
        enabled: true,
        colors: [],
        sizes: [],
        variantIds: [],
        price: 19.9,
        cost: 9,
        kinds: ["combo", "illustration", "typo"],
      },
    });
  }

  return (
    <>
      <div className="mb-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <p className="rounded-2xl border-2 border-dashed border-charbon/30 px-5 py-4 text-sm leading-relaxed text-encre-douce">
          <strong className="text-charbon">Comment ça marche.</strong> Chaque design validé est imprimé sur les supports cochés pour{" "}
          <strong className="text-charbon">Printify</strong>, qui les fabrique. Les autres canaux ne reçoivent que des supports fabriqués :
          Etsy les met en vente, Pinterest et Instagram en font la promotion. Un support n&apos;accepte que les types de design choisis
          dans sa configuration (par exemple, pas de slogan seul sur une affiche). Amazon Merch, Spreadshirt et Redbubble fabriquent eux-mêmes :
          leurs produits se règlent dans leur propre page.
        </p>
        <div className="flex flex-col gap-2">
          <Button variant="primary" onClick={addProduct}>
            <Icon name="plus" /> Ajouter un support
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => confirm("Remettre les supports d'origine ? Tes réglages de supports seront perdus.") && restoreDefaultProducts()}
          >
            <Icon name="rotate-right" /> Supports d&apos;origine
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b-2 border-charbon px-5 py-4">
          <div className="relative min-w-60 flex-1">
            <Icon name="magnifying-glass" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-encre-douce" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher : nom, modèle (3001), fournisseur, pays, couleur…"
              aria-label="Rechercher un support"
              className="w-full rounded-lg border-2 border-charbon bg-white py-1.5 pl-8 pr-3 text-sm"
            />
          </div>
          <Tabs
            value={show}
            onChange={setShow}
            items={[
              { value: "tous", label: "Tous", count: products.length },
              { value: "actifs", label: "Activés", count: products.filter((p) => p.enabled).length },
              { value: "a_completer", label: "À compléter", count: products.filter((p) => p.enabled && productMissing(p).length).length },
              { value: "inactifs", label: "Désactivés", count: products.filter((p) => !p.enabled).length },
            ]}
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[60rem] text-sm">
            <thead>
              <tr className="border-b-2 border-charbon bg-creme text-left text-xs uppercase tracking-wide text-encre-douce">
                <th className="px-5 py-2.5 font-semibold">Support</th>
                <th className="px-3 py-2.5 font-semibold">Configuration Printify</th>
                <th className="px-3 py-2.5 text-right font-semibold">Prix · marge</th>
                {cols.map((c) => (
                  <th key={c} className="px-3 py-2.5 text-center font-semibold">
                    {CHANNELS.find((x) => x.id === c)?.name}
                  </th>
                ))}
                <th className="px-3 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {shown.length === 0 && (
                <tr>
                  <td colSpan={cols.length + 4} className="px-5 py-10 text-center text-encre-douce">
                    Aucun support ne correspond.{" "}
                    {search && (
                      <button className="font-semibold underline" onClick={() => setSearch("")}>
                        Effacer la recherche
                      </button>
                    )}
                  </td>
                </tr>
              )}
              {shown.map((p) => {
                const missing = productMissing(p);
                const margin = p.price - p.cost - etsyFees(p.price);
                const made = (channelProducts.printify ?? []).includes(p.id);
                return (
                  <tr key={p.id} className={`border-b border-charbon/10 last:border-0 ${p.enabled ? "" : "opacity-50"}`}>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <span className="grid size-10 shrink-0 place-items-center rounded-lg border-2 border-charbon bg-white text-lg">
                          <Icon name={p.icon} />
                        </span>
                        <div>
                          <p className="font-semibold">{p.name}</p>
                          <p className="text-xs text-encre-douce">{p.enabled ? "Activé" : "Désactivé"}</p>
                        </div>
                      </div>
                    </td>
                    <td className="max-w-80 px-3 py-3">
                      <p className="truncate" title={p.blueprintTitle}>
                        {p.blueprintTitle ?? <span className="text-encre-douce">Aucun support choisi</span>}
                      </p>
                      <p className="text-xs text-encre-douce">
                        {p.providerTitle ? `${p.providerTitle}${p.providerCountry ? ` (${p.providerCountry})` : ""}` : "Fournisseur à choisir"}
                        {p.variantIds.length > 0 && ` · ${p.variantIds.length} variante${p.variantIds.length > 1 ? "s" : ""}`}
                      </p>
                      {missing.length > 0 && (
                        <p className="mt-0.5 text-xs font-semibold text-corail">À compléter : {missing.join(", ")}</p>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      <p className="font-semibold">{euros(p.price, 2)}</p>
                      <p className={`text-xs ${margin < 0 ? "font-semibold text-corail" : "text-encre-douce"}`}>{euros(margin, 2)} net</p>
                    </td>
                    {cols.map((c) => {
                      const on = (channelProducts[c] ?? []).includes(p.id);
                      const blocked = c !== "printify" && !made;
                      const name = CHANNELS.find((x) => x.id === c)?.name;
                      return (
                        <td key={c} className="px-3 py-3 text-center">
                          <input
                            type="checkbox"
                            checked={on && !blocked}
                            disabled={blocked || !p.enabled}
                            onChange={() => toggleChannelProduct(c, p.id)}
                            title={blocked ? "Coche d'abord Printify : ce support doit être fabriqué" : `${p.name} sur ${name}`}
                            aria-label={`${p.name} sur ${name}`}
                            className="size-4 accent-charbon disabled:opacity-30"
                          />
                        </td>
                      );
                    })}
                    <td className="px-3 py-3 text-right">
                      <Button size="sm" onClick={() => setEditing({ product: p, isNew: false })}>
                        Configurer
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {editing && (
        <ProductEditor
          key={editing.product.id}
          initial={editing.product}
          isNew={editing.isNew}
          onClose={() => setEditing(null)}
          onSave={(p) => {
            saveProduct(p);
            // Un nouveau support est fabriqué et mis en vente par défaut.
            if (editing.isNew) {
              toggleChannelProduct("printify", p.id);
              toggleChannelProduct("etsy", p.id);
            }
            setEditing(null);
          }}
          onDelete={() => {
            deleteProduct(editing.product.id);
            setEditing(null);
          }}
        />
      )}
    </>
  );
}

