"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { Button, Card, PageHeader, Tabs, dateCourte, euros } from "@/components/ui";
import type { IconName } from "@/lib/icons";
import { ProductEditor } from "@/components/ProductEditor";
import { CHANNELS, etsyFees } from "@/lib/data";
import { PRODUCT_CHANNELS, productMissing, productsFor } from "@/lib/products";
import { useStore } from "@/lib/store";
import { designTitle } from "@/lib/styles";
import type { Account, ChannelId, ChannelInfo, Design, ProductConfig, Publication } from "@/lib/types";

type Filter = "tous" | "a_traiter" | "erreurs";
type View = "diffusion" | "supports";

export default function CanauxPage() {
  const { designs, publications, accounts, products, channelProducts, publishAll } = useStore();
  const [filter, setFilter] = useState<Filter>("tous");
  const [view, setView] = useState<View>("diffusion");
  // Lien direct vers l'onglet : /canaux#supports (lu après montage pour éviter un écart d'hydratation).
  useEffect(() => {
    if (window.location.hash === "#supports") setView("supports");
  }, []);

  const validated = designs.filter((d) => d.status === "valide");
  const pubOf = (designId: string, channel: ChannelId) =>
    publications.find((p) => p.designId === designId && p.channel === channel);

  const printifyDone = (designId: string) => pubOf(designId, "printify")?.status === "publie";

  const readyCount = (c: ChannelId) =>
    validated.filter((d) => {
      const s = pubOf(d.id, c)?.status;
      if (s !== "a_faire" && s !== "erreur") return false;
      return c !== "etsy" || printifyDone(d.id);
    }).length;

  const rows = [...validated].reverse().filter((d) => {
    const ps = CHANNELS.map((c) => pubOf(d.id, c.id)?.status);
    if (filter === "erreurs") return ps.includes("erreur");
    if (filter === "a_traiter") return ps.some((s) => s === "a_faire" || s === "erreur");
    return true;
  });

  return (
    <>
      <PageHeader title="Canaux" subtitle="Où en est chaque design validé, et sur quels objets il est imprimé.">
        <Tabs
          value={view}
          onChange={(v) => {
            setView(v);
            history.replaceState(null, "", v === "supports" ? "#supports" : location.pathname);
          }}
          items={[
            { value: "diffusion", label: "Diffusion" },
            { value: "supports", label: "Supports", count: products.filter((p) => p.enabled).length },
          ]}
        />
      </PageHeader>

      {view === "supports" ? (
        <SupportsView />
      ) : (
      <>

      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        {CHANNELS.map((c) => (
          <ChannelCard
            key={c.id}
            channel={c}
            account={accounts.find((a) => a.id === c.id)}
            supports={c.id === "tiktok" ? null : productsFor(c.id, products, channelProducts)}
            onSupports={() => setView("supports")}
            pubs={publications.filter((p) => p.channel === c.id && validated.some((d) => d.id === p.designId))}
            ready={readyCount(c.id)}
            onPublishAll={() => publishAll(c.id)}
          />
        ))}
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-charbon px-5 py-4">
          <h2 className="font-display text-xl font-bold">Designs validés · {validated.length}</h2>
          <Tabs
            value={filter}
            onChange={setFilter}
            items={[
              { value: "tous", label: "Tous" },
              { value: "a_traiter", label: "À traiter" },
              { value: "erreurs", label: "Erreurs" },
            ]}
          />
        </div>

        {rows.length === 0 ? (
          <p className="px-5 py-12 text-center text-encre-douce">
            {validated.length === 0 ? (
              <>
                Aucun design validé. Passe par la{" "}
                <Link href="/validation" className="font-semibold underline">
                  Validation
                </Link>
                .
              </>
            ) : (
              "Rien dans ce filtre."
            )}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[56rem] text-sm">
              <thead>
                <tr className="border-b-2 border-charbon bg-creme text-left text-xs uppercase tracking-wide text-encre-douce">
                  <th className="px-5 py-2.5 font-semibold">Design</th>
                  {CHANNELS.map((c) => (
                    <th key={c.id} className="px-3 py-2.5 font-semibold">
                      {c.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((d) => (
                  <Row key={d.id} design={d} pubOf={pubOf} printifyDone={printifyDone(d.id)} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      </>
      )}
    </>
  );
}

/** Supports d'impression et choix des supports par canal. */
function SupportsView() {
  const { products, channelProducts, saveProduct, deleteProduct, toggleChannelProduct, restoreDefaultProducts } = useStore();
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
          dans sa configuration (par exemple, pas de slogan seul sur une affiche).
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
                {PRODUCT_CHANNELS.map((c) => (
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
                  <td colSpan={PRODUCT_CHANNELS.length + 4} className="px-5 py-10 text-center text-encre-douce">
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
                    {PRODUCT_CHANNELS.map((c) => {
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

function ChannelCard({
  channel: c,
  account,
  pubs,
  ready,
  onPublishAll,
  supports,
  onSupports,
}: {
  channel: ChannelInfo;
  account?: Account;
  supports: ProductConfig[] | null;
  onSupports: () => void;
  pubs: Publication[];
  ready: number;
  onPublishAll: () => void;
}) {
  const published = pubs.filter((p) => p.status === "publie").length;
  const errors = pubs.filter((p) => p.status === "erreur").length;
  const running = pubs.filter((p) => p.status === "en_cours").length;

  return (
    <Card className="flex flex-col p-4">
      <div className="mb-1 flex items-center justify-between gap-2">
        <h3 className="font-display text-lg font-bold">{c.name}</h3>
        <span className="rounded-md bg-creme px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-encre-douce">
          {c.role}
        </span>
      </div>
      <p className="mb-3 flex flex-wrap items-center gap-1.5 text-xs">
        <span className={`size-2 rounded-full ${ACCOUNT_DOT[account?.status ?? "deconnecte"].cls}`} />
        <Link href={`/comptes#${c.id}`} className="font-semibold hover:underline">
          {ACCOUNT_DOT[account?.status ?? "deconnecte"].label}
        </Link>
        <span className="text-encre-douce">· {c.note}</span>
      </p>
      {supports && (
        <button
          type="button"
          onClick={onSupports}
          className="mb-3 flex flex-wrap items-center gap-1 rounded-lg text-left text-xs hover:bg-creme"
          title="Choisir les supports de ce canal"
        >
          {supports.length ? (
            supports.map((p) => (
              <span key={p.id} className="inline-flex items-center gap-1 rounded-md bg-creme px-1.5 py-0.5 font-semibold">
                <Icon name={p.icon} className="text-[10px]" />
                {p.name}
              </span>
            ))
          ) : (
            <span className="font-semibold text-corail">Aucun support : à choisir</span>
          )}
        </button>
      )}
      <dl className="mb-4 grid grid-cols-3 gap-2 text-center">
        <div>
          <dt className="text-[11px] text-encre-douce">Publiés</dt>
          <dd className="font-display text-xl font-extrabold tabular-nums">{published}</dd>
        </div>
        <div>
          <dt className="text-[11px] text-encre-douce">Prêts</dt>
          <dd className="font-display text-xl font-extrabold tabular-nums">{ready}</dd>
        </div>
        <div>
          <dt className="text-[11px] text-encre-douce">Erreurs</dt>
          <dd className={`font-display text-xl font-extrabold tabular-nums ${errors ? "text-corail" : ""}`}>{errors}</dd>
        </div>
      </dl>
      <Button size="sm" variant="primary" className="mt-auto" disabled={ready === 0 || running > 0} onClick={onPublishAll}>
        {running > 0 ? `Publication… (${running})` : `Tout publier (${ready})`}
      </Button>
    </Card>
  );
}

function Row({
  design: d,
  pubOf,
  printifyDone,
}: {
  design: Design;
  pubOf: (id: string, c: ChannelId) => Publication | undefined;
  printifyDone: boolean;
}) {
  return (
    <tr className="border-b border-charbon/10 align-top last:border-0">
      <td className="px-5 py-3">
        <div className="flex items-center gap-3">
          <span
            className="grid size-10 shrink-0 place-items-center rounded-lg border-2 border-charbon text-lg"
            style={{ background: d.accent }}
          >
            <Icon name={d.icon} />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-wide text-encre-douce">{d.id}</p>
            <p className="max-w-56 truncate font-semibold" title={designTitle(d)}>
              {designTitle(d)}
            </p>
          </div>
        </div>
      </td>
      {CHANNELS.map((c) => (
        <td key={c.id} className="px-3 py-3">
          <Cell design={d} channel={c.id} pub={pubOf(d.id, c.id)} blocked={c.id === "etsy" && !printifyDone} />
        </td>
      ))}
    </tr>
  );
}

const ACCOUNT_DOT = {
  connecte: { label: "Connecté", cls: "bg-sauge" },
  limite: { label: "Accès limité", cls: "bg-jaune" },
  expire: { label: "Compte expiré", cls: "bg-corail" },
  deconnecte: { label: "Non connecté", cls: "bg-charbon/30" },
} as const;

const STATUS: Record<Publication["status"], { label: string; icon: IconName; cls: string }> = {
  non_prevu: { label: "Non prévu", icon: "minus", cls: "border-charbon/20 text-encre-douce" },
  a_faire: { label: "À publier", icon: "circle", cls: "border-charbon/40 [&_svg]:scale-50" },
  en_cours: { label: "En cours…", icon: "spinner", cls: "border-charbon bg-jaune/60" },
  publie: { label: "Publié", icon: "check", cls: "border-charbon bg-sauge/40" },
  erreur: { label: "Erreur", icon: "exclamation", cls: "border-charbon bg-corail/50" },
};

function Cell({
  design: d,
  channel,
  pub,
  blocked,
}: {
  design: Design;
  channel: ChannelId;
  pub?: Publication;
  blocked: boolean;
}) {
  const { publish, plan } = useStore();
  const status = pub?.status ?? "non_prevu";
  const s = STATUS[status];

  return (
    <div className="flex flex-col items-start gap-1">
      <span className={`inline-flex items-center gap-1 rounded-full border-2 px-2 py-0.5 text-xs font-semibold ${s.cls}`}>
        <Icon name={s.icon} className="text-[10px]" spin={status === "en_cours"} />
        {s.label}
      </span>

      {status === "publie" && pub?.updatedAt && (
        <span className="text-[11px] text-encre-douce">
          {dateCourte(pub.updatedAt)}
          {pub.note && <span className="block">{pub.note}</span>}
        </span>
      )}
      {status === "erreur" && pub?.error && <span className="max-w-40 text-[11px] text-corail">{pub.error}</span>}

      {(status === "a_faire" || status === "erreur") &&
        (blocked ? (
          <span className="text-[11px] text-encre-douce">Attend Printify</span>
        ) : (
          <button
            onClick={() => publish(d.id, channel)}
            className="text-xs font-semibold underline decoration-2 underline-offset-2 hover:text-corail"
          >
            {status === "erreur" ? "Réessayer" : "Publier"}
          </button>
        ))}
      {status === "non_prevu" && (
        <button onClick={() => plan(d.id, channel)} className="text-xs font-semibold text-encre-douce hover:text-charbon">
          + Ajouter
        </button>
      )}
    </div>
  );
}
