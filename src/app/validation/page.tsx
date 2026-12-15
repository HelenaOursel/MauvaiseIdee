"use client";

import Link from "next/link";
import { useState } from "react";
import { DesignArt } from "@/components/DesignArt";
import { Icon } from "@/components/Icon";
import { Button, Card, PageHeader, Tabs, dateCourte } from "@/components/ui";
import { CHECKS, collectionName } from "@/lib/data";
import { isQaComplete } from "@/lib/qa";
import { useStore } from "@/lib/store";
import { checksFor, designTitle, hasDrawing, hasSlogan, kindLabel } from "@/lib/styles";
import type { Design } from "@/lib/types";

type Tab = "a_valider" | "valide" | "rejete";

const REJECT_REASONS = ["Pas drôle", "Style hors charte", "Trop proche d'un existant", "Dessin raté"];

export default function ValidationPage() {
  const { designs } = useStore();
  const [tab, setTab] = useState<Tab>("a_valider");

  const pending = designs.filter((d) => d.status === "a_valider" || d.status === "generation");
  const lists: Record<Tab, Design[]> = {
    a_valider: pending,
    valide: designs.filter((d) => d.status === "valide"),
    rejete: designs.filter((d) => d.status === "rejete"),
  };
  const shown = [...lists[tab]].reverse();

  return (
    <>
      <PageHeader
        title="Validation"
        subtitle="Rien n'est publié sans ton accord : chaque design doit passer tous les contrôles."
      >
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { value: "a_valider", label: "À valider", count: lists.a_valider.length },
            { value: "valide", label: "Validés", count: lists.valide.length },
            { value: "rejete", label: "Rejetés", count: lists.rejete.length },
          ]}
        />
      </PageHeader>

      {shown.length === 0 ? (
        <Card className="px-6 py-16 text-center">
          <p className="font-display text-2xl font-bold">Rien à valider. Profite.</p>
          <p className="mt-2 text-encre-douce">
            Lance un nouveau lot depuis l&apos;
            <Link href="/atelier" className="font-semibold underline">
              Atelier
            </Link>
            .
          </p>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((d) => (
            <ReviewCard key={`${d.id}-v${d.version}`} design={d} />
          ))}
        </div>
      )}
    </>
  );
}

function ReviewCard({ design: d }: { design: Design }) {
  const { updateSlogan, toggleManualCheck, validate, reject, restore, regenerate, allowDuplicate, textStyles, illustrationStyles, typoStyles } =
    useStore();
  const applicable = checksFor(d.kind);
  const checks = CHECKS.filter((c) => applicable.includes(c.id));
  const styleNames = [
    kindLabel(d.kind),
    textStyles.find((s) => s.id === d.textStyleId)?.name,
    illustrationStyles.find((s) => s.id === d.illustrationStyleId)?.name,
    typoStyles.find((s) => s.id === d.typoStyleId)?.name,
  ].filter(Boolean) as string[];
  const [slogan, setSlogan] = useState(d.slogan);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");

  const generating = d.status === "generation";
  const editable = d.status === "a_valider";
  const ready = isQaComplete(d);
  const autoFailed = checks.filter((c) => c.auto && !d.qa[c.id]).length;
  const isDuplicate = !d.qa.doublon_texte || (applicable.includes("doublon_image") && !d.qa.doublon_image);

  const commitSlogan = () => {
    if (slogan !== d.slogan) updateSlogan(d.id, slogan);
  };

  return (
    <Card className="flex flex-col overflow-hidden">
      <div className="relative border-b-2 border-charbon">
        <DesignArt design={d} slogan={slogan} />
        <StatusPill design={d} />
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-bold tracking-wide text-encre-douce">
              {d.id} · {collectionName(d.collectionId)}
            </p>
            <h3 className="truncate font-display text-xl font-bold" title={designTitle(d)}>
              {designTitle(d)}
            </h3>
          </div>
          <span className="shrink-0 text-xs text-encre-douce">{dateCourte(d.createdAt)}</span>
        </div>

        <div className="mb-3 flex flex-wrap gap-1">
          {styleNames.map((n, i) => (
            <span
              key={n}
              className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${i === 0 ? "bg-charbon text-creme" : "bg-creme"}`}
            >
              {n}
            </span>
          ))}
        </div>

        {d.status === "a_valider" && d.autoNote && d.autoNote !== "Validation automatique désactivée" && (
          <p className="mb-3 flex items-start gap-1.5 rounded-lg bg-creme px-2.5 py-1.5 text-xs text-encre-douce">
            <Icon name="wand" className="mt-0.5 text-[10px]" />
            <span>
              <strong className="text-charbon">Pas validé automatiquement.</strong> {d.autoNote}
            </span>
          </p>
        )}

        {hasSlogan(d.kind) && (
          <>
            <label className="mb-1 block text-xs font-semibold text-encre-douce" htmlFor={`slogan-${d.id}`}>
              Slogan <span className="font-normal">(écrit par l&apos;IA texte, modifiable)</span>
            </label>
            <input
              id={`slogan-${d.id}`}
              value={slogan}
              disabled={!editable}
              onChange={(e) => setSlogan(e.target.value)}
              onBlur={commitSlogan}
              onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
              className="mb-3 w-full rounded-xl border-2 border-charbon bg-white px-3 py-2 text-sm disabled:border-charbon/20 disabled:bg-creme/50"
            />
          </>
        )}

        {!generating && (
          <p className="mb-4 flex items-start gap-1.5 rounded-lg bg-creme px-2.5 py-1.5 text-xs text-encre-douce">
            <Icon name="layer-group" className="mt-0.5 text-[10px]" />
            <span>
              Fichier d&apos;impression : <strong className="text-charbon">1 seul fichier</strong>{" "}
              {d.kind === "combo"
                ? "(dessin et texte fusionnés)"
                : d.kind === "typo"
                  ? "(texte vectorisé)"
                  : "(dessin seul)"}
              , {hasDrawing(d.kind) && d.format === "raster" ? "PNG transparent 4500 × 5400 px" : "SVG + PNG transparent 4500 × 5400 px"}
            </span>
          </p>
        )}

        {!generating && (
          <ul className="mb-5 space-y-1.5 text-sm">
            {checks.map((c) => {
              const ok = d.qa[c.id];
              const note = d.qaNotes[c.id];
              return (
                <li key={c.id} className="flex items-start gap-2">
                  {c.auto ? (
                    <span
                      className={`mt-0.5 grid size-4 shrink-0 place-items-center rounded-full text-[9px] ${
                        ok ? "bg-sauge text-white" : "bg-corail text-white"
                      }`}
                    >
                      <Icon name={ok ? "check" : "exclamation"} label={ok ? "Réussi" : "Échec"} />
                    </span>
                  ) : (
                    <input
                      type="checkbox"
                      checked={ok}
                      disabled={!editable}
                      onChange={() => toggleManualCheck(d.id, c.id as "protege" | "charte")}
                      className="mt-0.5 size-4 shrink-0 accent-charbon"
                      aria-label={c.label}
                    />
                  )}
                  <span className={ok ? "" : "font-semibold"}>
                    {c.label}
                    {!c.auto && <span className="ml-1 text-xs font-normal text-encre-douce">(à cocher)</span>}
                    {note && (
                      <span className={`block text-xs font-normal ${ok ? "text-encre-douce" : "text-corail"}`}>{note}</span>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        )}

        <div className="mt-auto">
          {d.status === "a_valider" && !rejecting && (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="success"
                className="flex-1"
                disabled={!ready}
                onClick={() => validate(d.id)}
                title={ready ? "Valider ce design" : "Tous les contrôles doivent être au vert"}
              >
                Valider
              </Button>
              <Button onClick={() => regenerate(d.id)} title="Relancer la génération Recraft">
                <Icon name="rotate-right" /> Régénérer
              </Button>
              <Button variant="danger" onClick={() => setRejecting(true)}>
                Rejeter
              </Button>
              {isDuplicate && (
                <button
                  onClick={() =>
                    confirm(
                      "Ce design ressemble à un design existant. L'autoriser quand même (déclinaison volontaire) ?",
                    ) && allowDuplicate(d.id)
                  }
                  className="w-full rounded-lg border-2 border-dashed border-charbon/40 px-3 py-1.5 text-xs font-semibold hover:border-charbon"
                >
                  Autoriser ce doublon (demande explicite)
                </button>
              )}
              {!ready && (
                <p className="w-full text-xs text-encre-douce">
                  {autoFailed > 0
                    ? `${autoFailed} contrôle(s) automatique(s) en échec : corrige le slogan ou régénère.`
                    : "Coche les contrôles manuels pour valider."}
                </p>
              )}
            </div>
          )}

          {rejecting && (
            <div className="rounded-xl border-2 border-charbon bg-creme p-3">
              <p className="mb-2 text-sm font-semibold">Pourquoi ?</p>
              <div className="mb-2 flex flex-wrap gap-1.5">
                {REJECT_REASONS.map((r) => (
                  <button
                    key={r}
                    onClick={() => setReason(r)}
                    className={`rounded-full border-2 px-2.5 py-0.5 text-xs font-semibold ${
                      reason === r ? "border-charbon bg-corail" : "border-charbon/20 bg-white hover:border-charbon"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
              <input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Ou écris une raison…"
                className="mb-2 w-full rounded-lg border-2 border-charbon bg-white px-2.5 py-1.5 text-sm"
              />
              <div className="flex gap-2">
                <Button variant="danger" size="sm" onClick={() => reject(d.id, reason)}>
                  Confirmer le rejet
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setRejecting(false)}>
                  Annuler
                </Button>
              </div>
            </div>
          )}

          {d.status === "rejete" && (
            <div className="flex flex-wrap items-center gap-2">
              {d.rejectReason && <p className="w-full text-sm text-encre-douce">Raison : {d.rejectReason}</p>}
              <Button size="sm" onClick={() => restore(d.id)}>
                Remettre à valider
              </Button>
              <Button size="sm" onClick={() => regenerate(d.id)}>
                <Icon name="rotate-right" /> Régénérer
              </Button>
            </div>
          )}

          {d.status === "valide" && (
            <Link href="/canaux">
              <Button size="sm">
                Voir sa diffusion <Icon name="arrow-right" />
              </Button>
            </Link>
          )}
        </div>
      </div>
    </Card>
  );
}

function StatusPill({ design: d }: { design: Design }) {
  const map = {
    generation: { label: "En génération", cls: "bg-white" },
    a_valider: isQaComplete(d)
      ? { label: "Prêt à valider", cls: "bg-sauge" }
      : { label: "Contrôles à revoir", cls: "bg-jaune" },
    valide: { label: d.autoValidated ? "Validé automatiquement" : "Validé", cls: "bg-sauge" },
    rejete: { label: "Rejeté", cls: "bg-corail" },
  } as const;
  const s = map[d.status];
  return (
    <span className={`absolute left-3 top-3 rounded-full border-2 border-charbon px-2.5 py-0.5 text-xs font-bold ${s.cls}`}>
      {d.status === "valide" && <Icon name="check" className="mr-1" />}
      {d.status === "rejete" && <Icon name="xmark" className="mr-1" />}
      {s.label}
    </span>
  );
}
