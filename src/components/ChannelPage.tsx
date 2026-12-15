"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ACCOUNT_DOT, PublicationCell } from "@/components/ChannelBits";
import { Icon } from "@/components/Icon";
import { SupportsTable } from "@/components/SupportsTable";
import { Button, Card, PageHeader, Switch, euros } from "@/components/ui";
import { KIND_LABEL, channelInfo, dependsOnPrintify, fillTemplate, printifySupportsFor, supportNamesFor } from "@/lib/channels";
import { collectionName } from "@/lib/data";
import { useStore } from "@/lib/store";
import { designTitle } from "@/lib/styles";
import type { ChannelConfig, ChannelId, ChannelInfo, Design, ListingTemplate, PodProduct, SocialTemplate } from "@/lib/types";

const inputCls = "w-full rounded-lg border-2 border-charbon bg-white px-2.5 py-1.5 text-sm";
const labelCls = "mb-1 block text-xs font-semibold text-encre-douce";

function Section({ title, intro, children, id }: { title: string; intro?: React.ReactNode; children: React.ReactNode; id?: string }) {
  return (
    <Card className="scroll-mt-6 p-6">
      <h2 id={id} className="font-display text-xl font-bold">
        {title}
      </h2>
      {intro && <p className="mt-1 text-sm text-encre-douce">{intro}</p>}
      <div className="mt-4">{children}</div>
    </Card>
  );
}

/** Compteur de caractères, rouge au-delà de la limite de la plateforme. */
function Count({ value, max }: { value: number; max?: number }) {
  if (!max) return null;
  return <span className={`text-xs tabular-nums ${value > max ? "font-bold text-corail" : "text-encre-douce"}`}>{value}/{max}</span>;
}

function TagsEditor({ tags, onChange, max, maxLength, prefix = "" }: { tags: string[]; onChange: (t: string[]) => void; max?: number; maxLength?: number; prefix?: string }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const t = draft.trim().replace(/^#/, "");
    if (t && !tags.includes(t)) onChange([...tags, t]);
    setDraft("");
  };
  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-1.5">
        {tags.map((t) => (
          <span
            key={t}
            className={`inline-flex items-center gap-1 rounded-md border-2 px-1.5 py-0.5 text-xs font-semibold ${maxLength && t.length > maxLength ? "border-corail bg-corail/15" : "border-charbon/20 bg-white"}`}
            title={maxLength && t.length > maxLength ? `Trop long : ${t.length}/${maxLength} caractères` : undefined}
          >
            {prefix}
            {t}
            <button onClick={() => onChange(tags.filter((x) => x !== t))} aria-label={`Retirer ${t}`} className="text-encre-douce hover:text-corail">
              <Icon name="xmark" className="text-[10px]" />
            </button>
          </span>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              add();
            }
          }}
          placeholder="Ajouter puis Entrée"
          aria-label="Ajouter un mot-clé"
          className={`${inputCls} max-w-60`}
        />
        <Count value={tags.length} max={max} />
        {maxLength && <span className="text-xs text-encre-douce">· {maxLength} caractères max par mot-clé</span>}
      </div>
    </div>
  );
}

const VARIABLES = "{titre} {slogan} {personnage} {support} {collection} {marque}";

/** Design d'exemple pour les aperçus : le dernier validé, sinon le dernier créé. */
function useSample(): Design | undefined {
  const { designs } = useStore();
  return [...designs].reverse().find((d) => d.status === "valide") ?? designs.at(-1);
}

function ListingSection({ info, cfg, update }: { info: ChannelInfo; cfg: ChannelConfig; update: (p: Partial<ChannelConfig>) => void }) {
  const l = cfg.listing!;
  const set = (patch: Partial<ListingTemplate>) => update({ listing: { ...l, ...patch } });
  const sample = useSample();
  const store = useStore();
  const support = supportNamesFor(info.id, store)[0] ?? "T-shirt";
  const fill = (t: string) => (sample ? fillTemplate(t, sample, { support, collection: collectionName(sample.collectionId) }) : t);
  const lim = info.limits ?? {};
  const title = fill(l.title);

  return (
    <Section title="Fiche produit" intro={<>Modèle appliqué à chaque design. Variables : <code className="text-xs">{VARIABLES}</code></>}>
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="space-y-4">
          {l.brand !== undefined && (
            <div>
              <div className="flex justify-between">
                <label className={labelCls} htmlFor="li-brand">
                  Nom de marque
                </label>
                <Count value={l.brand.length} max={lim.brand} />
              </div>
              <input id="li-brand" value={l.brand} onChange={(e) => set({ brand: e.target.value })} className={inputCls} />
            </div>
          )}
          <div>
            <div className="flex justify-between">
              <label className={labelCls} htmlFor="li-title">
                Titre
              </label>
              <span className="text-xs text-encre-douce">
                exemple : <Count value={title.length} max={lim.title} />
              </span>
            </div>
            <input id="li-title" value={l.title} onChange={(e) => set({ title: e.target.value })} className={inputCls} />
          </div>
          {l.bullets && (
            <div className="space-y-2">
              <p className={labelCls}>Points clés</p>
              {l.bullets.map((b, i) => (
                <div key={i}>
                  <input
                    value={b}
                    onChange={(e) => set({ bullets: l.bullets!.map((x, k) => (k === i ? e.target.value : x)) })}
                    aria-label={`Point clé ${i + 1}`}
                    className={inputCls}
                  />
                  <div className="text-right">
                    <Count value={fill(b).length} max={lim.bullet} />
                  </div>
                </div>
              ))}
            </div>
          )}
          <div>
            <div className="flex justify-between">
              <label className={labelCls} htmlFor="li-desc">
                Description
              </label>
              <Count value={fill(l.description).length} max={lim.description} />
            </div>
            <textarea id="li-desc" rows={6} value={l.description} onChange={(e) => set({ description: e.target.value })} className={`${inputCls} resize-y`} />
          </div>
          <div>
            <p className={labelCls}>Mots-clés</p>
            <TagsEditor tags={l.tags} onChange={(tags) => set({ tags })} max={lim.tags} maxLength={lim.tagLength} />
          </div>
          {l.section !== undefined && (
            <div>
              <label className={labelCls} htmlFor="li-section">
                Section de la boutique
              </label>
              <input id="li-section" value={l.section} onChange={(e) => set({ section: e.target.value })} className={inputCls} />
            </div>
          )}
        </div>

        <div>
          <p className={labelCls}>Aperçu {sample ? `avec ${sample.id} · ${designTitle(sample)}` : ""}</p>
          <div className="rounded-xl border-2 border-charbon/15 bg-white p-4 text-sm">
            {l.brand !== undefined && <p className="text-xs font-semibold text-encre-douce">{l.brand}</p>}
            <p className="mb-2 font-display text-lg font-bold leading-snug">{title}</p>
            {l.bullets && (
              <ul className="mb-2 list-disc space-y-0.5 pl-5">
                {l.bullets.map((b, i) => (
                  <li key={i}>{fill(b)}</li>
                ))}
              </ul>
            )}
            <p className="mb-3 whitespace-pre-line text-encre-douce">{fill(l.description)}</p>
            <div className="flex flex-wrap gap-1">
              {l.tags.map((t) => (
                <span key={t} className="rounded bg-creme px-1.5 py-0.5 text-xs">
                  {t}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Section>
  );
}

function SocialSection({ info, cfg, update }: { info: ChannelInfo; cfg: ChannelConfig; update: (p: Partial<ChannelConfig>) => void }) {
  const p = cfg.post!;
  const set = (patch: Partial<SocialTemplate>) => update({ post: { ...p, ...patch } });
  const sample = useSample();
  const store = useStore();
  const support = supportNamesFor(info.id, store)[0] ?? "T-shirt";
  const caption = sample ? fillTemplate(p.caption, sample, { support, collection: collectionName(sample.collectionId) }) : p.caption;
  const full = `${caption}\n\n${p.hashtags.map((h) => `#${h}`).join(" ")}`;
  const lim = info.limits ?? {};

  return (
    <Section title="Publication" intro={<>Modèle de légende pour chaque design. Variables : <code className="text-xs">{VARIABLES}</code></>}>
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="space-y-4">
          <div>
            <div className="flex justify-between">
              <label className={labelCls} htmlFor="po-caption">
                Légende
              </label>
              <Count value={full.length} max={lim.description} />
            </div>
            <textarea id="po-caption" rows={4} value={p.caption} onChange={(e) => set({ caption: e.target.value })} className={`${inputCls} resize-y`} />
          </div>
          <div>
            <p className={labelCls}>Hashtags</p>
            <TagsEditor tags={p.hashtags} onChange={(hashtags) => set({ hashtags })} max={lim.tags} prefix="#" />
          </div>
          {p.board !== undefined && (
            <div>
              <label className={labelCls} htmlFor="po-board">
                Tableau Pinterest
              </label>
              <input id="po-board" value={p.board} onChange={(e) => set({ board: e.target.value })} className={inputCls} />
            </div>
          )}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={labelCls} htmlFor="po-format">
                Format du visuel
              </label>
              <select id="po-format" value={p.format} onChange={(e) => set({ format: e.target.value as SocialTemplate["format"] })} className={inputCls}>
                <option value="2:3">Portrait 2:3</option>
                <option value="4:5">Portrait 4:5</option>
                <option value="1:1">Carré 1:1</option>
                <option value="9:16">Vertical 9:16</option>
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="po-week">
                Publications / semaine
              </label>
              <input
                id="po-week"
                type="number"
                min={0}
                max={21}
                value={p.perWeek}
                onChange={(e) => set({ perWeek: Math.min(21, Math.max(0, Number(e.target.value) || 0)) })}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls} htmlFor="po-time">
                Heure
              </label>
              <input id="po-time" type="time" value={p.time} onChange={(e) => set({ time: e.target.value })} className={inputCls} />
            </div>
          </div>
          {p.privacy !== undefined && (
            <div>
              <label className={labelCls} htmlFor="po-privacy">
                Visibilité
              </label>
              <select id="po-privacy" value={p.privacy} onChange={(e) => set({ privacy: e.target.value as "public" | "prive" })} className={inputCls}>
                <option value="prive">Privée</option>
                <option value="public" disabled>
                  Publique (après l&apos;audit TikTok de l&apos;application)
                </option>
              </select>
            </div>
          )}
        </div>
        <div>
          <p className={labelCls}>Aperçu {sample ? `avec ${sample.id} · ${designTitle(sample)}` : ""}</p>
          <div className="rounded-xl border-2 border-charbon/15 bg-white p-4 text-sm">
            <div
              className="mb-3 grid w-40 place-items-center rounded-lg bg-creme text-xs text-encre-douce"
              style={{ aspectRatio: p.format.replace(":", "/") }}
            >
              Visuel {p.format}
            </div>
            <p className="whitespace-pre-line">{full}</p>
            <p className="mt-3 text-xs text-encre-douce">
              {p.perWeek} publication{p.perWeek > 1 ? "s" : ""} par semaine, vers {p.time}.
            </p>
          </div>
        </div>
      </div>
    </Section>
  );
}

/** Supports Printify utilisés par une boutique ou un réseau (cochés parmi ceux que Printify fabrique). */
function PrintifySupportsSection({ info }: { info: ChannelInfo }) {
  const { products, channelProducts, toggleChannelProduct } = useStore();
  const made = printifySupportsFor("printify", products, channelProducts);
  const used = new Set(channelProducts[info.id] ?? []);
  return (
    <Section
      title={info.kind === "social" ? "Supports mis en avant" : "Supports mis en vente"}
      intro={
        <>
          Parmi les supports fabriqués par Printify.{" "}
          <Link href="/canaux/printify#supports" className="font-semibold underline">
            Gérer les supports
          </Link>
        </>
      }
    >
      {made.length === 0 ? (
        <p className="text-sm text-encre-douce">Aucun support fabriqué : coche-en dans la page Printify.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {made.map((p) => (
            <label
              key={p.id}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border-2 border-charbon/20 bg-white px-3 py-2 text-sm has-[:checked]:border-charbon has-[:checked]:bg-jaune/40"
            >
              <input type="checkbox" checked={used.has(p.id)} onChange={() => toggleChannelProduct(info.id, p.id)} className="accent-charbon" />
              <Icon name={p.icon} />
              <span className="font-semibold">{p.name}</span>
              {info.kind === "boutique" && <span className="text-xs text-encre-douce">{euros(p.price, 2)}</span>}
            </label>
          ))}
        </div>
      )}
    </Section>
  );
}

function PodProductsSection({ info, cfg, update }: { info: ChannelInfo; cfg: ChannelConfig; update: (p: Partial<ChannelConfig>) => void }) {
  const list = cfg.podProducts ?? [];
  const set = (id: string, patch: Partial<PodProduct>) => update({ podProducts: list.map((p) => (p.id === id ? { ...p, ...patch } : p)) });
  return (
    <Section
      title={`Produits ${info.name}`}
      intro={`${info.name} fabrique avec son propre catalogue : coche les produits proposés et indique le prix et ta redevance par vente selon le barème de la plateforme.`}
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[36rem] text-sm">
          <thead>
            <tr className="border-b-2 border-charbon text-left text-xs uppercase tracking-wide text-encre-douce">
              <th className="py-2 pr-2 font-semibold">Proposé</th>
              <th className="px-2 py-2 font-semibold">Produit</th>
              <th className="px-2 py-2 font-semibold">Prix de vente (€)</th>
              <th className="px-2 py-2 font-semibold">Ta redevance (€)</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.id} className="border-b border-charbon/10">
                <td className="py-1.5 pr-2">
                  <input type="checkbox" checked={p.enabled} onChange={(e) => set(p.id, { enabled: e.target.checked })} aria-label={`Proposer ${p.name}`} className="size-4 accent-charbon" />
                </td>
                <td className="px-2 py-1.5">
                  <input value={p.name} onChange={(e) => set(p.id, { name: e.target.value })} aria-label="Nom du produit" className={inputCls} />
                </td>
                <td className="px-2 py-1.5">
                  <input type="number" min={0} step={0.01} value={p.price} onChange={(e) => set(p.id, { price: Math.max(0, Number(e.target.value) || 0) })} aria-label={`Prix de ${p.name}`} className={`${inputCls} w-28`} />
                </td>
                <td className="px-2 py-1.5">
                  <input type="number" min={0} step={0.01} value={p.royalty} onChange={(e) => set(p.id, { royalty: Math.max(0, Number(e.target.value) || 0) })} aria-label={`Redevance de ${p.name}`} className={`${inputCls} w-28`} />
                </td>
                <td className="py-1.5 pl-2 text-right">
                  <button onClick={() => update({ podProducts: list.filter((x) => x.id !== p.id) })} aria-label={`Retirer ${p.name}`} className="rounded-lg p-1.5 text-corail hover:bg-corail/10">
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
        onClick={() => update({ podProducts: [...list, { id: `p-${Date.now().toString(36)}`, name: "Nouveau produit", enabled: true, price: 19.99, royalty: 2 }] })}
      >
        <Icon name="plus" /> Ajouter un produit
      </Button>
    </Section>
  );
}

function PrintifySection({ cfg, update }: { cfg: ChannelConfig; update: (p: Partial<ChannelConfig>) => void }) {
  const { accounts, selectPrintifyShop } = useStore();
  const account = accounts.find((a) => a.id === "printify");
  const opts = cfg.printify ?? { publishToStore: true, hideUntilReady: false };
  const set = (patch: Partial<typeof opts>) => update({ printify: { ...opts, ...patch } });
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Section title="Boutique Printify" intro="La boutique où les produits sont créés, et le canal de vente qui lui est relié.">
        {account?.live && account.shops?.length ? (
          <div className="space-y-1.5">
            {account.shops.map((shop) => (
              <label key={shop.id} className="flex cursor-pointer items-center gap-2 rounded-lg border-2 border-charbon/20 px-3 py-1.5 text-sm has-[:checked]:border-charbon has-[:checked]:bg-creme">
                <input type="radio" name="printify-shop" checked={account.selectedShopId === shop.id} onChange={() => selectPrintifyShop(shop.id)} className="accent-charbon" />
                <span className="flex-1 font-semibold">{shop.title}</span>
                <span className={`rounded px-1.5 text-xs font-semibold ${shop.sales_channel === "etsy" ? "bg-sauge" : "bg-charbon/10"}`}>
                  {shop.sales_channel === "storefront" ? "Pop-up Store Printify" : shop.sales_channel}
                </span>
              </label>
            ))}
            {!account.shops.some((s) => s.sales_channel === "etsy") ? (
              <p className="pt-1 text-xs text-encre-douce">Aucune boutique Etsy reliée : ajoute-la sur printify.com (nom de ta boutique en haut à gauche → Manage my stores → Add a new store → Etsy).</p>
            ) : (
              account.shops.find((s) => s.id === account.selectedShopId)?.sales_channel !== "etsy" && (
                <p className="pt-1 text-xs font-semibold text-corail">
                  La boutique choisie n&apos;est pas reliée à Etsy : les produits y seront créés, mais pas mis en vente sur Etsy.
                </p>
              )
            )}
          </div>
        ) : (
          <p className="text-sm text-encre-douce">
            {account?.status === "connecte" ? "Boutique de démonstration." : "Printify n'est pas connecté."}{" "}
            <Link href="/comptes#printify" className="font-semibold underline">
              Voir Comptes
            </Link>
          </p>
        )}
      </Section>
      <Section title="Publication des produits">
        <div className="space-y-4">
          <div className="rounded-lg bg-creme px-3 py-2 text-sm">
            <p className="font-semibold">Ce que fait « Publier » en mode réel</p>
            <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-encre-douce">
              <li>Le visuel validé est fusionné en un PNG transparent de 4000 × 4000 px (dessin, slogan ou les deux).</li>
              <li>Un produit est créé chez Printify pour chaque support coché et complet, avec les couleurs, tailles et prix choisis.</li>
              <li>Titre, description et mots-clés viennent du modèle de fiche Etsy.</li>
              <li>Si l&apos;option ci-dessous est active, le produit part aussitôt sur Etsy ; l&apos;app suit sa mise en ligne.</li>
            </ol>
            <p className="mt-1 text-xs text-encre-douce">
              Les prix sont envoyés tels quels, dans la devise de ta boutique Printify. Aucun frais Printify à la création : tu ne paies qu&apos;à la commande. Etsy facture environ 0,20 $ par fiche publiée.
            </p>
          </div>
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="font-semibold">Publier dans la boutique reliée</p>
              <p className="text-sm text-encre-douce">Le produit créé chez Printify part aussitôt sur Etsy. Sinon, il reste en brouillon chez Printify.</p>
            </div>
            <Switch label="Publier dans la boutique reliée" checked={opts.publishToStore} onChange={(v) => set({ publishToStore: v })} />
          </div>
          <div className="flex items-center justify-between gap-4 border-t border-charbon/10 pt-4">
            <div>
              <p className="font-semibold">Masquer jusqu&apos;à vérification des maquettes</p>
              <p className="text-sm text-encre-douce">La fiche est créée masquée : tu la rends visible après avoir regardé les maquettes Printify.</p>
            </div>
            <Switch label="Masquer jusqu'à vérification" checked={opts.hideUntilReady} onChange={(v) => set({ hideUntilReady: v })} />
          </div>
        </div>
      </Section>
    </div>
  );
}

export function ChannelPage({ id }: { id: ChannelId }) {
  const store = useStore();
  const { designs, publications, accounts, channelConfigs, updateChannelConfig, publishAll, plan } = store;
  const info = channelInfo(id);
  const cfg = channelConfigs[id];
  const update = (patch: Partial<ChannelConfig>) => updateChannelConfig(id, patch);
  const account = accounts.find((a) => a.id === id);

  // Ancre #supports (lien depuis les autres pages) : défilement après rendu.
  useEffect(() => {
    if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, []);

  const validated = designs.filter((d) => d.status === "valide");
  const pubOf = (designId: string) => publications.find((p) => p.designId === designId && p.channel === id);
  const printifyDone = (designId: string) => publications.some((p) => p.designId === designId && p.channel === "printify" && p.status === "publie");
  const pubs = validated.map((d) => pubOf(d.id)).filter((p) => !!p);
  const ready = validated.filter((d) => {
    const s = pubOf(d.id)?.status;
    return (s === "a_faire" || s === "erreur") && (!dependsOnPrintify(id) || printifyDone(d.id));
  }).length;
  const published = pubs.filter((p) => p.status === "publie").length;
  const errors = pubs.filter((p) => p.status === "erreur").length;
  const running = pubs.some((p) => p.status === "en_cours");
  const royalties = cfg.podProducts?.filter((p) => p.enabled) ?? [];
  // Designs validés avant l'activation du canal : rien n'est prévu pour eux sur ce canal.
  const notPlanned = validated.filter((d) => (pubOf(d.id)?.status ?? "non_prevu") === "non_prevu");

  return (
    <>
      <Link href="/canaux" className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-encre-douce hover:text-charbon">
        <Icon name="arrow-right" className="rotate-180 text-xs" /> Canaux
      </Link>
      <PageHeader title={info.name} subtitle={info.description}>
        <span className="rounded-md bg-creme px-2 py-1 text-xs font-bold uppercase tracking-wide text-encre-douce">{KIND_LABEL[info.kind]}</span>
        <label className="flex items-center gap-2 text-sm font-semibold">
          {cfg.enabled ? "Canal activé" : "Canal désactivé"}
          <Switch
            label="Canal activé"
            checked={cfg.enabled}
            disabled={id === "printify"}
            onChange={(v) => {
              if (!v && !confirm(`Désactiver ${info.name} ? Il disparaît de la diffusion ; ses réglages sont conservés.`)) return;
              update({ enabled: v });
            }}
          />
        </label>
      </PageHeader>

      {!cfg.enabled ? (
        <Card className="p-6 text-center">
          <p className="mb-3 text-encre-douce">Ce canal est désactivé : il n&apos;apparaît pas dans la diffusion.</p>
          <Button variant="primary" onClick={() => update({ enabled: true })}>
            Activer {info.name}
          </Button>
        </Card>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_repeat(3,minmax(0,8rem))_auto]">
            <Card className="flex flex-col justify-center px-5 py-4 text-sm">
              {info.publishMode === "manuel" ? (
                <>
                  <p className="font-semibold">Envoi manuel</p>
                  <p className="text-encre-douce">Pas d&apos;API publique de dépôt : pour chaque design, l&apos;app prépare le fichier, le titre et les mots-clés à téléverser.</p>
                </>
              ) : (
                <>
                  <p className="flex items-center gap-2 font-semibold">
                    <span className={`size-2.5 rounded-full ${ACCOUNT_DOT[account?.status ?? "deconnecte"].cls}`} />
                    {ACCOUNT_DOT[account?.status ?? "deconnecte"].label}
                    {account?.accountLabel && <span className="font-normal text-encre-douce">· {account.accountLabel}</span>}
                  </p>
                  <Link href={`/comptes#${id}`} className="text-encre-douce underline">
                    Gérer le compte
                  </Link>
                </>
              )}
            </Card>
            {[
              ["Publiés", published, ""],
              ["Prêts", ready, ""],
              ["Erreurs", errors, errors ? "text-corail" : ""],
            ].map(([l, v, cls]) => (
              <Card key={l as string} className="px-5 py-4">
                <p className="text-sm text-encre-douce">{l}</p>
                <p className={`font-display text-3xl font-extrabold tabular-nums ${cls}`}>{v}</p>
              </Card>
            ))}
            <div className="flex items-center">
              <Button variant="primary" size="lg" disabled={!ready || running} onClick={() => publishAll(id)}>
                {running ? "Publication…" : `Tout publier (${ready})`}
              </Button>
            </div>
          </div>

          {info.kind === "fabricant" && (
            <>
              <PrintifySection cfg={cfg} update={update} />
              <div>
                <h2 id="supports" className="mb-3 scroll-mt-6 font-display text-2xl font-bold">
                  Supports d&apos;impression
                </h2>
                <SupportsTable />
              </div>
            </>
          )}

          {info.kind === "boutique" && (
            <>
              <PrintifySupportsSection info={info} />
              <ListingSection info={info} cfg={cfg} update={update} />
            </>
          )}

          {info.kind === "marketplace" && (
            <>
              <PodProductsSection info={info} cfg={cfg} update={update} />
              {cfg.marketplaceVisible !== undefined && (
                <Section title="Visibilité">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="font-semibold">Vendre aussi sur la marketplace {info.name}</p>
                      <p className="text-sm text-encre-douce">Sinon, tes designs ne sont visibles que dans ta propre boutique.</p>
                    </div>
                    <Switch label="Visible sur la marketplace" checked={cfg.marketplaceVisible} onChange={(v) => update({ marketplaceVisible: v })} />
                  </div>
                </Section>
              )}
              <ListingSection info={info} cfg={cfg} update={update} />
              {id === "amazon" && (
                <p className="rounded-xl border-2 border-dashed border-charbon/30 p-4 text-sm text-encre-douce">
                  <strong className="text-charbon">Fichier pour Amazon Merch.</strong> Amazon demande un PNG de 4500 × 5400 px pour un
                  T-shirt standard : partir d&apos;un dessin SVG garantit cette taille sans perte. Redevance moyenne sur les produits proposés :{" "}
                  {royalties.length ? euros(royalties.reduce((n, p) => n + p.royalty, 0) / royalties.length, 2) : "–"}.
                </p>
              )}
            </>
          )}

          {info.kind === "social" && (
            <>
              {id !== "tiktok" && <PrintifySupportsSection info={info} />}
              <SocialSection info={info} cfg={cfg} update={update} />
            </>
          )}

          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-charbon px-5 py-4">
              <h2 className="font-display text-xl font-bold">Publications sur {info.name} · {validated.length}</h2>
              {notPlanned.length > 0 && (
                <Button size="sm" onClick={() => notPlanned.forEach((d) => plan(d.id, id))}>
                  <Icon name="plus" /> Prévoir les {notPlanned.length} design{notPlanned.length > 1 ? "s" : ""} non prévu{notPlanned.length > 1 ? "s" : ""}
                </Button>
              )}
            </div>
            {validated.length === 0 ? (
              <p className="px-5 py-10 text-center text-encre-douce">Aucun design validé pour l&apos;instant.</p>
            ) : (
              <div className="grid gap-px bg-charbon/10 sm:grid-cols-2 xl:grid-cols-3">
                {[...validated].reverse().map((d) => (
                  <div key={d.id} className="flex items-start gap-3 bg-white px-5 py-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-lg border-2 border-charbon text-lg" style={{ background: d.accent }}>
                      <Icon name={d.icon} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-bold tracking-wide text-encre-douce">{d.id}</p>
                      <p className="mb-1 truncate font-semibold" title={designTitle(d)}>
                        {designTitle(d)}
                      </p>
                      <PublicationCell design={d} channel={id} pub={pubOf(d.id)} blocked={dependsOnPrintify(id) && !printifyDone(d.id)} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </>
  );
}
