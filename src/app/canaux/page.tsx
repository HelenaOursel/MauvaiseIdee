"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/Icon";
import { Button, Card, PageHeader, Tabs, dateCourte } from "@/components/ui";
import type { IconName } from "@/lib/icons";
import { CHANNELS } from "@/lib/data";
import { useStore } from "@/lib/store";
import { designTitle } from "@/lib/styles";
import type { Account, ChannelId, ChannelInfo, Design, Publication } from "@/lib/types";

type Filter = "tous" | "a_traiter" | "erreurs";

export default function CanauxPage() {
  const { designs, publications, accounts, publishAll } = useStore();
  const [filter, setFilter] = useState<Filter>("tous");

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
      <PageHeader title="Canaux" subtitle="Où en est chaque design validé, canal par canal." />

      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        {CHANNELS.map((c) => (
          <ChannelCard
            key={c.id}
            channel={c}
            account={accounts.find((a) => a.id === c.id)}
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
  );
}

function ChannelCard({
  channel: c,
  account,
  pubs,
  ready,
  onPublishAll,
}: {
  channel: ChannelInfo;
  account?: Account;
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
