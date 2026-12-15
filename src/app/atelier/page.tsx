"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { DesignArt } from "@/components/DesignArt";
import { Icon } from "@/components/Icon";
import { TypoPreview } from "@/components/TypoArt";
import { Button, Card, PageHeader, dateCourte } from "@/components/ui";
import { COLLECTIONS, collectionName } from "@/lib/data";
import { describeHit, findConceptDuplicate } from "@/lib/dedup";
import type { IconName } from "@/lib/icons";
import { RECRAFT_MODEL_INFO, drawingUnits } from "@/lib/recraft";
import { parseIdea, useStore } from "@/lib/store";
import {
  COMBO_PLACEMENTS,
  DESIGN_KINDS,
  buildRecraftPrompt,
  buildTextPrompt,
  designTitle,
  hasDrawing,
  hasSlogan,
  kindLabel,
} from "@/lib/styles";
import type { DesignKind, ImageFormat } from "@/lib/types";

const QUICK_COUNTS = [1, 3, 5, 8, 12];
const KIND_ICON: Record<DesignKind, IconName> = { combo: "layer-group", illustration: "image", typo: "font" };

const IDEA_HINT: Record<DesignKind, string> = {
  combo: "Une idée par ligne, par exemple :\nParesseux en télétravail — Connexion lente, comme moi.",
  illustration: "Un personnage par ligne, par exemple :\nParesseux en télétravail",
  typo: "Un slogan par ligne, par exemple :\nCe n'est pas ma faute. C'est mon horoscope.",
};

function Section({ title, icon, children, aside }: { title: string; icon: IconName; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <fieldset className="mb-5 rounded-xl border-2 border-charbon/15 p-4">
      <legend className="flex items-center gap-1.5 px-1 text-sm font-semibold">
        <Icon name={icon} className="text-xs text-encre-douce" />
        {title}
        {aside}
      </legend>
      {children}
    </fieldset>
  );
}

const selectCls = "w-full rounded-lg border-2 border-charbon bg-white px-2.5 py-1.5 text-sm";

export default function AtelierPage() {
  const { designs, batches, accounts, textStyles, illustrationStyles, typoStyles, settings, launchBatch } = useStore();
  const defaults = settings.defaults;

  const [kind, setKind] = useState<DesignKind>(defaults.kind);
  const [collectionId, setCollectionId] = useState(
    COLLECTIONS.some((c) => c.id === defaults.collectionId) ? defaults.collectionId : COLLECTIONS[0].id,
  );
  const [count, setCount] = useState(Math.min(12, Math.max(1, defaults.count)));
  const [ideasText, setIdeasText] = useState("");
  const [textStyleId, setTextStyleId] = useState(textStyles[0]?.id ?? "");
  const [illustrationStyleId, setIllustrationStyleId] = useState(illustrationStyles[0]?.id ?? "");
  const [typoStyleId, setTypoStyleId] = useState(typoStyles[0]?.id ?? "");
  // Le format suit le style d'illustration (SVG par défaut), modifiable pour un lot.
  const [format, setFormat] = useState<ImageFormat>(
    (illustrationStyles.find((s) => s.id === illustrationStyleId) ?? illustrationStyles[0])?.format ?? "vector",
  );
  const [removeBackground, setRemoveBackground] = useState(defaults.removeBackground);
  const [lastBatchId, setLastBatchId] = useState<string | null>(null);
  const [forced, setForced] = useState<string[]>([]);

  // Arrivée depuis Tendances (/atelier?idee=…) : l'idée est préremplie, sans les mots « t-shirt », « sweat »…
  useEffect(() => {
    const idee = new URLSearchParams(window.location.search).get("idee");
    if (!idee) return;
    const clean = idee.replace(/\b(t-?shirts?|tee-?shirts?|sweats?|hoodies?)\b/gi, "").replace(/\s+/g, " ").trim();
    if (clean) setIdeasText(clean.charAt(0).toUpperCase() + clean.slice(1));
    history.replaceState(null, "", window.location.pathname);
  }, []);

  const drawing = hasDrawing(kind);
  const slogan = hasSlogan(kind);
  const textStyle = textStyles.find((s) => s.id === textStyleId) ?? textStyles[0];
  const illusStyle = illustrationStyles.find((s) => s.id === illustrationStyleId) ?? illustrationStyles[0];
  const typoStyle = typoStyles.find((s) => s.id === typoStyleId) ?? typoStyles[0];

  const recraft = accounts.find((a) => a.id === "recraft");
  // Mode réel : sans IA texte branchée, les slogans viennent de la réserve d'exemples (pas de blocage).
  const textAiReady = !settings.demoMode || accounts.find((a) => a.id === "ia_texte")?.status === "connecte";
  // Mode réel : les dessins sont demandés à Recraft et facturés (1 000 unités = 1 $).
  const live = !settings.demoMode && drawing;
  const unitCost = drawingUnits(format, removeBackground);
  const model = RECRAFT_MODEL_INFO[format];
  const cost = live ? count * unitCost : 0;
  const balance = recraft?.balance ?? 0;
  const recraftReady = recraft?.status === "connecte" && (settings.demoMode || !!recraft.live);
  const cap = settings.recraftMaxUnitsPerBatch;
  const liveIssue = !live
    ? null
    : !recraftReady
      ? "La clé Recraft est absente ou refusée."
      : balance < cost
        ? `Solde Recraft insuffisant : ${balance.toLocaleString("fr-FR")} unités pour ${cost.toLocaleString("fr-FR")} nécessaires.`
        : cap > 0 && cost > cap
          ? `Ce lot dépasse ton plafond de ${cap.toLocaleString("fr-FR")} unités (Paramètres).`
          : null;
  const blocked = !textAiReady || (drawing && !recraftReady) || !!liveIssue;

  const ideas = useMemo(() => ideasText.split("\n").map((l) => l.trim()).filter(Boolean), [ideasText]);
  // Aperçu du contrôle anti-doublon sur les idées imposées, avant tout appel aux IA.
  const ideaChecks = useMemo(() => {
    const existing = designs.map((d) => ({ id: d.id, character: d.character, slogan: d.slogan }));
    return ideas.map((line) => ({ line, hit: findConceptDuplicate(parseIdea(line, kind), existing) }));
  }, [ideas, designs, kind]);
  const duplicateIdeas = ideaChecks.filter((c) => c.hit);
  const keptIdeas = ideaChecks.filter((c) => !c.hit || forced.includes(c.line)).length;

  const textPrompt = useMemo(
    () =>
      buildTextPrompt({
        collectionName: collectionName(collectionId),
        kind,
        count,
        textStyle,
        ideas,
        catalogue: designs
          .filter((d) => d.status !== "generation")
          .map((d) => (d.slogan ? `${d.character ? d.character + " — " : ""}${d.slogan}` : d.character)),
      }),
    [collectionId, kind, count, textStyle, ideas, designs],
  );

  const generating = designs.some((d) => d.status === "generation");
  const currentBatchId = lastBatchId ?? batches.at(-1)?.id ?? null;
  const currentBatch = batches.find((b) => b.id === currentBatchId);
  const currentDesigns = designs.filter((d) => d.batchId === currentBatchId);
  const currentDone = currentDesigns.filter((d) => d.status !== "generation").length;

  const today = new Date().toDateString();
  const pipeline = [
    { label: "En génération", value: designs.filter((d) => d.status === "generation").length },
    { label: "À valider", value: designs.filter((d) => d.status === "a_valider").length, href: "/validation" },
    { label: "Validés", value: designs.filter((d) => d.status === "valide").length, href: "/canaux" },
    { label: "Créés aujourd'hui", value: designs.filter((d) => new Date(d.createdAt).toDateString() === today).length },
  ];

  function launch() {
    const id = launchBatch({
      collectionId,
      kind,
      count,
      ideas,
      textStyleId: slogan ? textStyle?.id : undefined,
      illustrationStyleId: drawing ? illusStyle?.id : undefined,
      typoStyleId: slogan ? typoStyle?.id : undefined,
      format,
      removeBackground,
      live,
      forcedIdeas: forced.filter((l) => ideas.includes(l)),
    });
    setLastBatchId(id);
    setIdeasText("");
    setForced([]);
  }

  const calls = [
    "1 appel IA texte",
    drawing ? `${count} génération${count > 1 ? "s" : ""} Recraft` : null,
    drawing && removeBackground && format === "raster" ? `${count} détourage${count > 1 ? "s" : ""}` : null,
    slogan ? "mise en forme typographique par l'application (gratuite)" : null,
  ].filter(Boolean);

  return (
    <>
      <PageHeader title="Atelier" subtitle="Décide ce que le studio produit aujourd'hui.">
        <Link href="/styles">
          <Button>
            <Icon name="palette" /> Gérer les styles
          </Button>
        </Link>
      </PageHeader>

      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {pipeline.map((p) => {
          const body = (
            <Card className="h-full px-5 py-4">
              <p className="text-sm font-medium text-encre-douce">{p.label}</p>
              <p className="font-display text-3xl font-extrabold tabular-nums">{p.value}</p>
            </Card>
          );
          return p.href ? (
            <Link key={p.label} href={p.href} className="transition hover:-translate-y-0.5">
              {body}
            </Link>
          ) : (
            <div key={p.label}>{body}</div>
          );
        })}
      </div>

      <div className="grid gap-8 xl:grid-cols-[minmax(0,28rem)_minmax(0,1fr)]">
        {/* Formulaire */}
        <Card className="p-6">
          <h2 className="mb-5 font-display text-2xl font-bold">Nouveau lot</h2>

          <p className="mb-2 text-sm font-semibold">Type de design</p>
          <div className="mb-5 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Type de design">
            {DESIGN_KINDS.map((k) => (
              <button
                key={k.id}
                role="radio"
                aria-checked={kind === k.id}
                onClick={() => setKind(k.id)}
                title={k.description}
                className={`flex flex-col items-center gap-1.5 rounded-xl border-2 px-2 py-3 text-center text-xs font-semibold leading-tight transition ${
                  kind === k.id ? "border-charbon bg-jaune shadow-dur-sm" : "border-charbon/20 bg-white hover:border-charbon"
                }`}
              >
                <Icon name={KIND_ICON[k.id]} className="text-lg" />
                {k.label}
              </button>
            ))}
          </div>

          <div className="mb-5 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
            <div>
              <label className="mb-1.5 block text-sm font-semibold" htmlFor="collection">
                Collection
              </label>
              <select id="collection" value={collectionId} onChange={(e) => setCollectionId(e.target.value)} className={selectCls}>
                {COLLECTIONS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <p className="mb-1.5 text-sm font-semibold">Nombre</p>
              <div className="flex items-center rounded-lg border-2 border-charbon bg-white">
                <button className="px-2.5 py-1 text-lg font-bold disabled:opacity-30" onClick={() => setCount((c) => Math.max(1, c - 1))} disabled={count <= 1} aria-label="Moins">
                  −
                </button>
                <span className="w-8 text-center font-display text-xl font-extrabold tabular-nums">{count}</span>
                <button className="px-2.5 py-1 text-lg font-bold disabled:opacity-30" onClick={() => setCount((c) => Math.min(12, c + 1))} disabled={count >= 12} aria-label="Plus">
                  +
                </button>
              </div>
            </div>
          </div>
          <div className="-mt-3 mb-5 flex justify-end gap-1">
            {QUICK_COUNTS.map((n) => (
              <button
                key={n}
                onClick={() => setCount(n)}
                className={`size-8 rounded-lg border-2 text-xs font-bold ${n === count ? "border-charbon bg-jaune" : "border-charbon/20 hover:border-charbon"}`}
              >
                {n}
              </button>
            ))}
          </div>

          {slogan && textStyle && (
            <Section title="Texte" icon="wand" aside={<span className="ml-1 rounded bg-creme px-1.5 text-[10px] font-bold uppercase tracking-wide text-encre-douce">IA texte</span>}>
              <label className="mb-1 block text-xs font-semibold text-encre-douce" htmlFor="text-style">
                Type de texte
              </label>
              <select id="text-style" value={textStyle.id} onChange={(e) => setTextStyleId(e.target.value)} className={`${selectCls} mb-1.5`}>
                {textStyles.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <p className="text-xs text-encre-douce">
                {textStyle.description} <span className="italic">Ex. : « {textStyle.examples[0]} »</span>
              </p>
            </Section>
          )}

          {drawing && illusStyle && (
            <Section title="Dessin" icon="image" aside={<span className="ml-1 rounded bg-creme px-1.5 text-[10px] font-bold uppercase tracking-wide text-encre-douce">Recraft</span>}>
              <label className="mb-1 block text-xs font-semibold text-encre-douce" htmlFor="illus-style">
                Style d&apos;illustration
              </label>
              <select
                id="illus-style"
                value={illusStyle.id}
                onChange={(e) => {
                  setIllustrationStyleId(e.target.value);
                  setFormat(illustrationStyles.find((s) => s.id === e.target.value)?.format ?? "vector");
                }}
                className={`${selectCls} mb-1.5`}
              >
                {illustrationStyles.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <p className="mb-3 text-xs text-encre-douce">{illusStyle.description}</p>
              <div className="mb-3 grid grid-cols-2 gap-2">
                {(
                  [
                    ["vector", "Vectoriel (SVG)"],
                    ["raster", "Image (PNG)"],
                  ] as const
                ).map(([v, label]) => (
                  <button
                    key={v}
                    onClick={() => setFormat(v)}
                    className={`rounded-lg border-2 px-2 py-1.5 text-sm font-semibold ${format === v ? "border-charbon bg-creme" : "border-charbon/20 hover:border-charbon"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <p className="mb-3 text-xs text-encre-douce">
                <strong className="text-charbon">Modèle :</strong> {model.label} (<code>{model.id}</code>) · {model.output} ·{" "}
                {unitCost} unités par dessin
                {format !== (illusStyle.format ?? "vector") && (
                  <span className="font-semibold text-charbon"> · différent du format du style</span>
                )}
              </p>
              {format === "vector" ? (
                <p className="text-xs text-encre-douce">Le SVG sort déjà sans fond : pas de détourage nécessaire.</p>
              ) : (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={removeBackground} onChange={(e) => setRemoveBackground(e.target.checked)} className="size-4 accent-charbon" />
                Détourage automatique (fond transparent, +10 unités)
              </label>
              )}
              {live && (
                <div className={`mt-3 rounded-lg border-2 px-3 py-2 text-xs ${liveIssue ? "border-corail bg-[#fdeee9]" : "border-sauge bg-sauge/15"}`}>
                  <p className="flex items-center gap-1.5 font-semibold">
                    <Icon name="bolt" /> Mode réel : {cost.toLocaleString("fr-FR")} unités au plus (≈{" "}
                    {(cost / 1000).toLocaleString("fr-FR", { style: "currency", currency: "USD" })})
                  </p>
                  <p className="mt-0.5 text-encre-douce">
                    {model.label} · {unitCost} unités par dessin · solde {balance.toLocaleString("fr-FR")} unités
                    {cap > 0 ? ` · plafond ${cap.toLocaleString("fr-FR")} par lot` : ""}
                  </p>
                </div>
              )}
            </Section>
          )}

          {slogan && typoStyle && (
            <Section title="Typographie" icon="font">
              <div className="grid grid-cols-[minmax(0,1fr)_5.5rem] gap-3">
                <div className="min-w-0">
                  <label className="mb-1 block text-xs font-semibold text-encre-douce" htmlFor="typo-style">
                    Style typographique
                  </label>
                  <select id="typo-style" value={typoStyle.id} onChange={(e) => setTypoStyleId(e.target.value)} className={`${selectCls} mb-1.5`}>
                    {typoStyles.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-encre-douce">{typoStyle.description}</p>
                  {kind === "combo" && (
                    <p className="mt-1 text-xs">
                      <strong>Placement :</strong> {COMBO_PLACEMENTS[typoStyle.comboPlacement].toLowerCase()}
                    </p>
                  )}
                </div>
                <TypoPreview style={typoStyle} text={textStyle?.examples[0] ?? "Ton slogan ici."} className="rounded-lg border-2 border-charbon" />
              </div>
            </Section>
          )}

          <label className="mb-1.5 block text-sm font-semibold" htmlFor="ideas">
            Idées imposées <span className="font-normal text-encre-douce">(facultatif)</span>
          </label>
          <textarea
            id="ideas"
            value={ideasText}
            onChange={(e) => setIdeasText(e.target.value)}
            rows={3}
            placeholder={IDEA_HINT[kind]}
            className="mb-1 w-full resize-y rounded-xl border-2 border-charbon bg-white px-3 py-2 text-sm placeholder:text-encre-douce/70"
          />
          {duplicateIdeas.length > 0 && (
            <ul className="mb-2 space-y-1.5 rounded-xl border-2 border-charbon bg-[#fdeee9] p-3 text-xs">
              {duplicateIdeas.map(({ line, hit }) => (
                <li key={line}>
                  <p>
                    <strong>« {line} »</strong> : {describeHit(hit!)}.
                  </p>
                  <label className="mt-0.5 flex items-center gap-1.5 font-semibold">
                    <input
                      type="checkbox"
                      className="size-3.5 accent-charbon"
                      checked={forced.includes(line)}
                      onChange={(e) => setForced((f) => (e.target.checked ? [...f, line] : f.filter((x) => x !== line)))}
                    />
                    Générer quand même (déclinaison volontaire)
                  </label>
                </li>
              ))}
            </ul>
          )}
          <p className="mb-4 text-xs text-encre-douce">
            {ideas.length > 0
              ? `${Math.min(keptIdeas, count)} idée(s) imposée(s), ${Math.max(0, count - keptIdeas)} proposée(s) par l'IA${ideas.length > keptIdeas ? `, ${ideas.length - keptIdeas} écartée(s)` : ""}.`
              : "Sans idée imposée, l'IA texte propose tous les concepts."}
          </p>

          <details className="mb-5 rounded-xl border-2 border-charbon/15 text-sm">
            <summary className="cursor-pointer px-4 py-2.5 font-semibold">
              <Icon name="wand" className="mr-1.5 text-xs text-encre-douce" />
              Voir les prompts envoyés aux IA
            </summary>
            <div className="space-y-3 border-t-2 border-charbon/10 px-4 py-3">
              <div>
                <p className="mb-1 text-xs font-semibold text-encre-douce">IA texte (concepts et slogans)</p>
                <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-creme p-3 font-mono text-[11px] leading-relaxed">{textPrompt}</pre>
              </div>
              {drawing && (
                <div>
                  <p className="mb-1 text-xs font-semibold text-encre-douce">Recraft (pour chaque personnage)</p>
                  <pre className="whitespace-pre-wrap rounded-lg bg-creme p-3 font-mono text-[11px] leading-relaxed">
                    {buildRecraftPrompt(illusStyle, "<personnage proposé par l'IA texte>")}
                  </pre>
                </div>
              )}
              {slogan && (
                <p className="text-xs text-encre-douce">
                  Le slogan n&apos;est jamais demandé à Recraft : l&apos;application le compose avec les polices du style
                  typographique, puis fusionne tout en un seul fichier d&apos;impression.
                </p>
              )}
            </div>
          </details>

          {blocked && (
            <p className="mb-3 rounded-lg bg-[#fdeee9] px-3 py-2 text-sm">
              {!textAiReady ? "L'IA texte n'est pas connectée." : (liveIssue ?? "Recraft n'est pas connecté.")}{" "}
              {liveIssue && cap > 0 && cost > cap && recraftReady && balance >= cost ? (
                <Link href="/parametres" className="font-semibold underline">
                  Voir les paramètres
                </Link>
              ) : (
                <Link href={`/comptes#${!textAiReady ? "ia_texte" : "recraft"}`} className="font-semibold underline">
                  Voir les comptes
                </Link>
              )}
            </p>
          )}
          {!settings.demoMode && slogan && (
            <p className="mb-3 rounded-lg bg-creme px-3 py-2 text-xs text-encre-douce">
              <strong className="text-charbon">Slogans d&apos;exemple.</strong> Aucune IA texte n&apos;est encore branchée :
              les slogans viennent de la réserve d&apos;exemples, à retoucher à la validation si besoin.
            </p>
          )}
          <Button variant="primary" size="lg" className="w-full" onClick={launch} disabled={blocked}>
            Lancer {count} design{count > 1 ? "s" : ""} · {kindLabel(kind).toLowerCase()}
          </Button>
          <p className="mt-2 text-center text-xs text-encre-douce">{calls.join(" · ")}</p>
          <p className="mt-3 rounded-lg bg-creme px-3 py-2 text-xs leading-relaxed text-encre-douce">
            <strong className="text-charbon">Anti-doublon.</strong> Chaque concept est comparé aux {designs.length} designs du
            catalogue (rejetés compris) avant tout appel, puis chaque image par son empreinte visuelle. Un doublon est
            écarté ou régénéré, sauf si tu le demandes explicitement.
          </p>
        </Card>

        {/* Lot en cours + historique */}
        <div className="min-w-0 space-y-8">
          <Card className="p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-bold">{generating ? "Lot en cours" : "Dernier lot"}</h2>
                {currentBatch && (
                  <p className="text-sm text-encre-douce">
                    {currentBatch.id} · {kindLabel(currentBatch.kind)} · {collectionName(currentBatch.collectionId)} ·{" "}
                    {currentDone}/{currentDesigns.length} terminé{currentDone > 1 ? "s" : ""}
                  </p>
                )}
              </div>
              {currentDesigns.some((d) => d.status === "a_valider") && (
                <Link href="/validation">
                  <Button variant="primary">
                    Aller à la validation <Icon name="arrow-right" />
                  </Button>
                </Link>
              )}
            </div>

            {currentBatch?.skipped && currentBatch.skipped.length > 0 && (
              <div className="mb-4 rounded-xl border-2 border-dashed border-charbon/40 px-4 py-3 text-sm">
                <p className="mb-1 font-semibold">
                  {currentBatch.skipped.length} élément{currentBatch.skipped.length > 1 ? "s" : ""} écarté
                  {currentBatch.skipped.length > 1 ? "s" : ""} par l&apos;anti-doublon
                </p>
                <ul className="space-y-0.5 text-xs text-encre-douce">
                  {currentBatch.skipped.map((sk) => (
                    <li key={sk.label}>
                      « {sk.label} » : {sk.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {currentDesigns.length === 0 ? (
              <p className="py-10 text-center text-encre-douce">Aucun lot pour l&apos;instant.</p>
            ) : (
              <>
                <div className="mb-5 h-2.5 overflow-hidden rounded-full border-2 border-charbon bg-creme">
                  <div className="h-full bg-sauge transition-all duration-500" style={{ width: `${(currentDone / currentDesigns.length) * 100}%` }} />
                </div>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 2xl:grid-cols-4">
                  {currentDesigns.map((d) => (
                    <div key={d.id} className="overflow-hidden rounded-xl border-2 border-charbon bg-white">
                      <DesignArt design={d} />
                      <div className="border-t-2 border-charbon px-3 py-2">
                        <p className="text-[11px] font-bold tracking-wide text-encre-douce">{d.id}</p>
                        <p className="truncate text-sm font-semibold" title={designTitle(d)}>
                          {designTitle(d)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </Card>

          <Card className="p-6">
            <h2 className="mb-4 font-display text-xl font-bold">Historique des lots</h2>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b-2 border-charbon text-left text-xs uppercase tracking-wide text-encre-douce">
                  <th className="py-2 pr-3 font-semibold">Lot</th>
                  <th className="py-2 pr-3 font-semibold">Date</th>
                  <th className="py-2 pr-3 font-semibold">Type</th>
                  <th className="py-2 pr-3 text-right font-semibold">Demandés</th>
                  <th className="py-2 pr-3 text-right font-semibold">Validés</th>
                  <th className="py-2 text-right font-semibold">Rejetés</th>
                </tr>
              </thead>
              <tbody>
                {[...batches].reverse().map((b) => {
                  const ds = designs.filter((d) => d.batchId === b.id);
                  return (
                    <tr
                      key={b.id}
                      onClick={() => setLastBatchId(b.id)}
                      className={`cursor-pointer border-b border-charbon/10 hover:bg-creme ${b.id === currentBatchId ? "bg-creme" : ""}`}
                    >
                      <td className="py-2 pr-3 font-semibold">{b.id}</td>
                      <td className="py-2 pr-3">{dateCourte(b.createdAt)}</td>
                      <td className="py-2 pr-3">
                        <Icon name={KIND_ICON[b.kind]} className="mr-1.5 text-xs text-encre-douce" />
                        {kindLabel(b.kind)}
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums">{b.count}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{ds.filter((d) => d.status === "valide").length}</td>
                      <td className="py-2 text-right tabular-nums">{ds.filter((d) => d.status === "rejete").length}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        </div>
      </div>
    </>
  );
}
