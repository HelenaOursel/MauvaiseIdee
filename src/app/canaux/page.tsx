"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChannelCard, PublicationCell } from "@/components/ChannelBits";
import { Icon } from "@/components/Icon";
import { Button, Card, PageHeader, Tabs } from "@/components/ui";
import { CHANNEL_CATALOG, KIND_LABEL, dependsOnPrintify, enabledChannels, supportNamesFor } from "@/lib/channels";
import { useStore } from "@/lib/store";
import { designTitle } from "@/lib/styles";
import type { ChannelId, ChannelInfo, Design, Publication } from "@/lib/types";

type Filter = "tous" | "a_traiter" | "erreurs";

export default function CanauxPage() {
  const store = useStore();
  const { designs, publications, accounts, channelConfigs, publishAll, updateChannelConfig } = store;
  const [filter, setFilter] = useState<Filter>("tous");

  // Ancien lien /canaux#supports : les supports sont désormais dans la page Printify.
  useEffect(() => {
    if (window.location.hash === "#supports") window.location.replace("/canaux/printify#supports");
  }, []);

  const channels = enabledChannels(channelConfigs);
  const available = CHANNEL_CATALOG.filter((c) => !channelConfigs[c.id]?.enabled);
  const validated = designs.filter((d) => d.status === "valide");
  const pubOf = (designId: string, channel: ChannelId) => publications.find((p) => p.designId === designId && p.channel === channel);
  const printifyDone = (designId: string) => pubOf(designId, "printify")?.status === "publie";

  const readyCount = (c: ChannelId) =>
    validated.filter((d) => {
      const s = pubOf(d.id, c)?.status;
      if (s !== "a_faire" && s !== "erreur") return false;
      return !dependsOnPrintify(c) || printifyDone(d.id);
    }).length;

  const rows = [...validated].reverse().filter((d) => {
    const ps = channels.map((c) => pubOf(d.id, c.id)?.status);
    if (filter === "erreurs") return ps.includes("erreur");
    if (filter === "a_traiter") return ps.some((s) => s === "a_faire" || s === "erreur");
    return true;
  });

  return (
    <>
      <PageHeader title="Canaux" subtitle="Où en est chaque design validé. Chaque canal a sa propre page de réglages." />

      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {channels.map((c) => (
          <ChannelCard
            key={c.id}
            channel={c}
            account={accounts.find((a) => a.id === c.id)}
            supports={c.id === "tiktok" ? null : supportNamesFor(c.id, store)}
            pubs={publications.filter((p) => p.channel === c.id && validated.some((d) => d.id === p.designId))}
            ready={readyCount(c.id)}
            onPublishAll={() => publishAll(c.id)}
          />
        ))}
      </div>

      {available.length > 0 && (
        <Card className="mb-8 p-5">
          <h2 className="mb-1 font-display text-xl font-bold">Ajouter un canal</h2>
          <p className="mb-4 text-sm text-encre-douce">Active un canal pour lui donner sa page de réglages et l&apos;ajouter à la diffusion.</p>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {available.map((c) => (
              <AvailableChannel key={c.id} channel={c} onEnable={() => updateChannelConfig(c.id, { enabled: true })} />
            ))}
          </div>
        </Card>
      )}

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
                  {channels.map((c) => (
                    <th key={c.id} className="px-3 py-2.5 font-semibold">
                      <Link href={`/canaux/${c.id}`} className="hover:underline">
                        {c.name}
                      </Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((d) => (
                  <Row key={d.id} design={d} channels={channels} pubOf={pubOf} printifyDone={printifyDone(d.id)} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}

function AvailableChannel({ channel: c, onEnable }: { channel: ChannelInfo; onEnable: () => void }) {
  return (
    <div className="flex flex-col rounded-xl border-2 border-dashed border-charbon/30 p-4">
      <div className="mb-1 flex items-center justify-between gap-2">
        <p className="font-display text-lg font-bold">{c.name}</p>
        <span className="rounded-md bg-creme px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-encre-douce">{KIND_LABEL[c.kind]}</span>
      </div>
      <p className="mb-3 flex-1 text-sm text-encre-douce">{c.description}</p>
      <Button size="sm" onClick={onEnable}>
        <Icon name="plus" /> Activer {c.name}
      </Button>
    </div>
  );
}

function Row({
  design: d,
  channels,
  pubOf,
  printifyDone,
}: {
  design: Design;
  channels: ChannelInfo[];
  pubOf: (id: string, c: ChannelId) => Publication | undefined;
  printifyDone: boolean;
}) {
  return (
    <tr className="border-b border-charbon/10 align-top last:border-0">
      <td className="px-5 py-3">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg border-2 border-charbon text-lg" style={{ background: d.accent }}>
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
      {channels.map((c) => (
        <td key={c.id} className="px-3 py-3">
          <PublicationCell design={d} channel={c.id} pub={pubOf(d.id, c.id)} blocked={dependsOnPrintify(c.id) && !printifyDone} />
        </td>
      ))}
    </tr>
  );
}
