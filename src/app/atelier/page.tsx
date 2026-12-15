"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { DesignArt } from "@/components/DesignArt";
import { Icon } from "@/components/Icon";
import { Button, Card, PageHeader, dateCourte } from "@/components/ui";
import { COLLECTIONS, RECRAFT_STYLES, collectionName } from "@/lib/data";
import { describeHit, findConceptDuplicate } from "@/lib/dedup";
import { useStore } from "@/lib/store";
import type { ImageFormat } from "@/lib/types";

const QUICK_COUNTS = [1, 3, 5, 8, 12];

export default function AtelierPage() {
  const { designs, batches, accounts, launchBatch } = useStore();
  const recraft = accounts.find((a) => a.id === "recraft");
  const recraftReady = recraft?.status === "connecte";

  const [collectionId, setCollectionId] = useState(COLLECTIONS[0].id);
  const [count, setCount] = useState(5);
  const [ideasText, setIdeasText] = useState("");
  const [styleId, setStyleId] = useState(RECRAFT_STYLES[0].id);
  const [format, setFormat] = useState<ImageFormat>("vector");
  const [removeBackground, setRemoveBackground] = useState(true);
  const [lastBatchId, setLastBatchId] = useState<string | null>(null);
  const [forced, setForced] = useState<string[]>([]);

  const ideas = ideasText.split("\n").map((l) => l.trim()).filter(Boolean);
  // Aperçu du contrôle anti-doublon sur les idées imposées, avant tout appel Recraft.
  const ideaChecks = useMemo(() => {
    const existing = designs.map((d) => ({ id: d.id, character: d.character, slogan: d.slogan }));
    return ideas.map((line) => {
      const [character, ...rest] = line.split(/\s+[—–|-]\s+/);
      const hit = findConceptDuplicate({ character, slogan: rest.join(" - ") || "Slogan à écrire" }, existing);
      return { line, hit };
    });
  }, [ideas, designs]);
  const duplicateIdeas = ideaChecks.filter((c) => c.hit);
  const keptIdeas = ideaChecks.filter((c) => !c.hit || forced.includes(c.line)).length;
  const generating = designs.some((d) => d.status === "generation");

  const currentBatchId = lastBatchId ?? batches.at(-1)?.id ?? null;
  const currentBatch = batches.find((b) => b.id === currentBatchId);
  const currentDesigns = designs.filter((d) => d.batchId === currentBatchId);
  const currentDone = currentDesigns.filter((d) => d.status !== "generation").length;

  const today = new Date().toDateString();
  const todayCount = useMemo(
    () => designs.filter((d) => new Date(d.createdAt).toDateString() === today).length,
    [designs, today],
  );

  const pipeline = [
    { label: "En génération", value: designs.filter((d) => d.status === "generation").length },
    { label: "À valider", value: designs.filter((d) => d.status === "a_valider").length, href: "/validation" },
    { label: "Validés", value: designs.filter((d) => d.status === "valide").length, href: "/canaux" },
    { label: "Créés aujourd'hui", value: todayCount },
  ];

  function launch() {
    const forcedIdeas = forced.filter((l) => ideas.includes(l));
    const id = launchBatch({ collectionId, count, ideas, styleId, format, removeBackground, forcedIdeas });
    setLastBatchId(id);
    setIdeasText("");
    setForced([]);
  }

  return (
    <>
      <PageHeader title="Atelier" subtitle="Décide ce que le studio produit aujourd'hui." />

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

      <div className="grid gap-8 xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        {/* Formulaire */}
        <Card className="p-6">
          <h2 className="mb-5 font-display text-2xl font-bold">Nouveau lot</h2>

          <label className="mb-1.5 block text-sm font-semibold" htmlFor="collection">
            Collection
          </label>
          <select
            id="collection"
            value={collectionId}
            onChange={(e) => setCollectionId(e.target.value)}
            className="mb-1 w-full rounded-xl border-2 border-charbon bg-white px-3 py-2"
          >
            {COLLECTIONS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <p className="mb-5 text-xs text-encre-douce">{COLLECTIONS.find((c) => c.id === collectionId)?.description}</p>

          <p className="mb-1.5 text-sm font-semibold">Nombre de designs</p>
          <div className="mb-5 flex items-center gap-3">
            <div className="flex items-center rounded-xl border-2 border-charbon bg-white">
              <button
                className="px-3 py-2 text-lg font-bold disabled:opacity-30"
                onClick={() => setCount((c) => Math.max(1, c - 1))}
                disabled={count <= 1}
                aria-label="Moins"
              >
                −
              </button>
              <span className="w-10 text-center font-display text-2xl font-extrabold tabular-nums">{count}</span>
              <button
                className="px-3 py-2 text-lg font-bold disabled:opacity-30"
                onClick={() => setCount((c) => Math.min(12, c + 1))}
                disabled={count >= 12}
                aria-label="Plus"
              >
                +
              </button>
            </div>
            <div className="flex gap-1">
              {QUICK_COUNTS.map((n) => (
                <button
                  key={n}
                  onClick={() => setCount(n)}
                  className={`size-9 rounded-lg border-2 text-sm font-bold ${
                    n === count ? "border-charbon bg-jaune" : "border-charbon/20 hover:border-charbon"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <label className="mb-1.5 block text-sm font-semibold" htmlFor="ideas">
            Idées imposées <span className="font-normal text-encre-douce">(facultatif)</span>
          </label>
          <textarea
            id="ideas"
            value={ideasText}
            onChange={(e) => setIdeasText(e.target.value)}
            rows={3}
            placeholder={"Une idée par ligne, par exemple :\nParesseux en télétravail — Connexion lente, comme moi."}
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
                      onChange={(e) =>
                        setForced((f) => (e.target.checked ? [...f, line] : f.filter((x) => x !== line)))
                      }
                    />
                    Générer quand même (déclinaison volontaire)
                  </label>
                </li>
              ))}
            </ul>
          )}
          <p className="mb-5 text-xs text-encre-douce">
            {ideas.length > 0
              ? `${Math.min(keptIdeas, count)} idée(s) imposée(s), ${Math.max(0, count - keptIdeas)} proposée(s) par l'IA${ideas.length > keptIdeas ? `, ${ideas.length - keptIdeas} écartée(s)` : ""}.`
              : "Sans idée imposée, l'IA propose tous les concepts et slogans."}
          </p>

          <fieldset className="mb-6 rounded-xl border-2 border-charbon/20 p-4">
            <legend className="px-1 text-sm font-semibold">Recraft</legend>
            <label className="mb-1 block text-xs font-semibold text-encre-douce" htmlFor="style">
              Style
            </label>
            <select
              id="style"
              value={styleId}
              onChange={(e) => setStyleId(e.target.value)}
              className="mb-3 w-full rounded-lg border-2 border-charbon bg-white px-2.5 py-1.5 text-sm"
            >
              {RECRAFT_STYLES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
            <p className="mb-1 text-xs font-semibold text-encre-douce">Format</p>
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
                  className={`rounded-lg border-2 px-2 py-1.5 text-sm font-semibold ${
                    format === v ? "border-charbon bg-creme" : "border-charbon/20 hover:border-charbon"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={removeBackground}
                onChange={(e) => setRemoveBackground(e.target.checked)}
                className="size-4 accent-charbon"
              />
              Détourage automatique (fond transparent)
            </label>
          </fieldset>

          {!recraftReady && (
            <p className="mb-3 rounded-lg bg-[#fdeee9] px-3 py-2 text-sm">
              Recraft n&apos;est pas connecté.{" "}
              <Link href="/comptes#recraft" className="font-semibold underline">
                Ajouter la clé
              </Link>
            </p>
          )}
          <Button variant="primary" size="lg" className="w-full" onClick={launch} disabled={!recraftReady}>
            Lancer {count} génération{count > 1 ? "s" : ""}
          </Button>
          <p className="mt-2 text-center text-xs text-encre-douce">
            {count} appel{count > 1 ? "s" : ""} Recraft
            {removeBackground && format === "raster" ? ` + ${count} détourage${count > 1 ? "s" : ""}` : ""} · le slogan
            est ajouté ensuite, hors image
          </p>
          <p className="mt-3 rounded-lg bg-creme px-3 py-2 text-xs leading-relaxed text-encre-douce">
            <strong className="text-charbon">Anti-doublon.</strong> Chaque concept est comparé aux {designs.length}{" "}
            designs du catalogue (rejetés compris) avant l&apos;appel Recraft, puis chaque image par son empreinte
            visuelle. Un doublon est écarté ou régénéré, sauf si tu le demandes explicitement.
          </p>
        </Card>

        {/* Lot en cours + historique */}
        <div className="min-w-0 space-y-8">
          <Card className="p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-bold">
                  {generating ? "Lot en cours" : "Dernier lot"}
                </h2>
                {currentBatch && (
                  <p className="text-sm text-encre-douce">
                    {currentBatch.id} · {collectionName(currentBatch.collectionId)} · {currentDone}/
                    {currentDesigns.length} terminé{currentDone > 1 ? "s" : ""}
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
                  <div
                    className="h-full bg-sauge transition-all duration-500"
                    style={{ width: `${(currentDone / currentDesigns.length) * 100}%` }}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 2xl:grid-cols-4">
                  {currentDesigns.map((d) => (
                    <div key={d.id} className="overflow-hidden rounded-xl border-2 border-charbon bg-white">
                      <DesignArt design={d} />
                      <div className="border-t-2 border-charbon px-3 py-2">
                        <p className="text-[11px] font-bold tracking-wide text-encre-douce">{d.id}</p>
                        <p className="truncate text-sm font-semibold">{d.character}</p>
                        <p className="truncate text-xs italic text-encre-douce">« {d.slogan} »</p>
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
                  <th className="py-2 pr-3 font-semibold">Collection</th>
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
                      className={`cursor-pointer border-b border-charbon/10 hover:bg-creme ${
                        b.id === currentBatchId ? "bg-creme" : ""
                      }`}
                    >
                      <td className="py-2 pr-3 font-semibold">{b.id}</td>
                      <td className="py-2 pr-3">{dateCourte(b.createdAt)}</td>
                      <td className="py-2 pr-3">{collectionName(b.collectionId)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{b.count}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">
                        {ds.filter((d) => d.status === "valide").length}
                      </td>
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
