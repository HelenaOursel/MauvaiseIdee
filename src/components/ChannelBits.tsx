"use client";

import Link from "next/link";
import { Icon } from "@/components/Icon";
import { Button, Card, dateCourte } from "@/components/ui";
import { UPLOAD_PAGE } from "@/lib/channels";
import type { IconName } from "@/lib/icons";
import { useStore } from "@/lib/store";
import type { Account, ChannelId, ChannelInfo, Design, Publication } from "@/lib/types";

/** Carte d'un canal (vue d'ensemble) : statut du compte, supports, compteurs ; ouvre la page du canal. */
export function ChannelCard({
  channel: c,
  account,
  pubs,
  ready,
  onPublishAll,
  supports,
}: {
  channel: ChannelInfo;
  account?: Account;
  pubs: Publication[];
  ready: number;
  onPublishAll: () => void;
  supports: string[] | null;
}) {
  const published = pubs.filter((p) => p.status === "publie").length;
  const errors = pubs.filter((p) => p.status === "erreur").length;
  const running = pubs.filter((p) => p.status === "en_cours").length;
  const dot = ACCOUNT_DOT[account?.status ?? "deconnecte"];

  return (
    <Card className="flex flex-col p-4">
      <div className="mb-1 flex items-center justify-between gap-2">
        <Link href={`/canaux/${c.id}`} className="font-display text-lg font-bold hover:underline">
          {c.name}
        </Link>
        <span className="rounded-md bg-creme px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-encre-douce">{c.role}</span>
      </div>
      <p className="mb-3 flex flex-wrap items-center gap-1.5 text-xs">
        {c.publishMode === "manuel" ? (
          <span className="font-semibold">Envoi manuel</span>
        ) : (
          <>
            <span className={`size-2 rounded-full ${dot.cls}`} />
            <Link href={`/comptes#${c.id}`} className="font-semibold hover:underline">
              {dot.label}
            </Link>
          </>
        )}
        <span className="text-encre-douce">· {c.note}</span>
      </p>
      {supports && (
        <p className="mb-3 flex flex-wrap items-center gap-1 text-xs">
          {supports.length ? (
            supports.map((n) => (
              <span key={n} className="rounded-md bg-creme px-1.5 py-0.5 font-semibold">
                {n}
              </span>
            ))
          ) : (
            <Link href={`/canaux/${c.id}`} className="font-semibold text-corail underline">
              Aucun support : à choisir
            </Link>
          )}
        </p>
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
      <div className="mt-auto flex gap-2">
        <Button size="sm" variant="primary" className="flex-1" disabled={ready === 0 || running > 0} onClick={onPublishAll}>
          {running > 0 ? `Publication… (${running})` : `Tout publier (${ready})`}
        </Button>
        <Link href={`/canaux/${c.id}`}>
          <Button size="sm" aria-label={`Configurer ${c.name}`}>
            <Icon name="gear" />
          </Button>
        </Link>
      </div>
    </Card>
  );
}

export const ACCOUNT_DOT = {
  connecte: { label: "Connecté", cls: "bg-sauge" },
  limite: { label: "Accès limité", cls: "bg-jaune" },
  expire: { label: "Compte expiré", cls: "bg-corail" },
  deconnecte: { label: "Non connecté", cls: "bg-charbon/30" },
} as const;

export const STATUS: Record<Publication["status"], { label: string; icon: IconName; cls: string }> = {
  non_prevu: { label: "Non prévu", icon: "minus", cls: "border-charbon/20 text-encre-douce" },
  a_faire: { label: "À publier", icon: "circle", cls: "border-charbon/40 [&_svg]:scale-50" },
  en_cours: { label: "En cours…", icon: "spinner", cls: "border-charbon bg-jaune/60" },
  a_deposer: { label: "À déposer", icon: "upload", cls: "border-charbon bg-jaune/30" },
  publie: { label: "Publié", icon: "check", cls: "border-charbon bg-sauge/40" },
  erreur: { label: "Erreur", icon: "exclamation", cls: "border-charbon bg-corail/50" },
};

/** Envoi assisté : fichier à télécharger, textes à copier, site à ouvrir, puis « Marquer publié ». */
function DossierActions({ channel, pub, onDone }: { channel: ChannelId; pub: Publication; onDone: (url?: string) => void }) {
  const dossier = pub.dossier!;
  const link = "inline-flex items-center gap-1 text-xs font-semibold underline decoration-2 underline-offset-2 hover:text-corail";
  const copy = async () => {
    const text = [dossier.title, dossier.description, dossier.tags.length ? dossier.tags.join(", ") : ""].filter(Boolean).join("\n\n");
    await navigator.clipboard.writeText(text);
  };
  return (
    <div className="flex flex-col items-start gap-0.5">
      {pub.note && <span className="max-w-44 text-[11px] text-encre-douce">{pub.note}</span>}
      <a href={`/api/dossiers/${dossier.file}`} download className={link}>
        <Icon name="download" className="text-[10px]" /> Fichier
      </a>
      <button onClick={copy} className={link} title="Titre, description et mots-clés">
        <Icon name="copy" className="text-[10px]" /> Copier les textes
      </button>
      {UPLOAD_PAGE[channel] && (
        <a href={UPLOAD_PAGE[channel]} target="_blank" rel="noreferrer" className={link}>
          <Icon name="external" className="text-[10px]" /> Ouvrir le site
        </a>
      )}
      <button
        onClick={() => {
          const url = prompt("C'est déposé ? Colle le lien de la fiche (facultatif) :", "");
          if (url !== null) onDone(url);
        }}
        className="mt-0.5 rounded-md border-2 border-charbon bg-sauge/40 px-1.5 text-xs font-semibold hover:bg-sauge/70"
      >
        Marquer publié
      </button>
    </div>
  );
}

export function PublicationCell({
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
  const { publish, plan, markPublished } = useStore();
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
          {pub.url && (
            <a href={pub.url} target="_blank" rel="noreferrer" className="block font-semibold underline decoration-2 underline-offset-2 hover:text-corail">
              Voir la fiche
            </a>
          )}
        </span>
      )}
      {status === "en_cours" && pub?.note && <span className="max-w-40 text-[11px] text-encre-douce">{pub.note}</span>}
      {status === "a_deposer" && pub?.dossier && <DossierActions channel={channel} pub={pub} onDone={(url) => markPublished(d.id, channel, url)} />}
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

