"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { Button, Card, PageHeader } from "@/components/ui";
import type { IconName } from "@/lib/icons";
import { daysUntil, needsAttention } from "@/lib/data";
import { useStore } from "@/lib/store";
import type { Account, AccountStatus } from "@/lib/types";

const STATUS: Record<AccountStatus, { label: string; icon: IconName; cls: string }> = {
  connecte: { label: "Connecté", icon: "check", cls: "bg-sauge" },
  limite: { label: "Accès limité", icon: "circle-half-stroke", cls: "bg-jaune" },
  expire: { label: "Expiré", icon: "exclamation", cls: "bg-corail" },
  deconnecte: { label: "Non connecté", icon: "minus", cls: "bg-white" },
};

const CATEGORIES: Account["category"][] = ["Création", "Production", "Vente", "Social", "Infrastructure"];

function relative(iso: string): string {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "à l'instant";
  if (mins < 60) return `il y a ${mins} min`;
  const h = Math.round(mins / 60);
  if (h < 24) return `il y a ${h} h`;
  const d = Math.round(h / 24);
  return `il y a ${d} jour${d > 1 ? "s" : ""}`;
}

export default function ComptesPage() {
  const { accounts } = useStore();
  const ok = accounts.filter((a) => a.status === "connecte").length;
  const off = accounts.filter((a) => a.unavailable).length;
  const attention = accounts.filter(needsAttention);

  return (
    <>
      <PageHeader title="Comptes" subtitle="Les services branchés sur le studio : clés d'API, autorisations et consommation." />

      <div className="mb-8 grid gap-4 lg:grid-cols-[repeat(2,minmax(0,12rem))_minmax(0,1fr)]">
        <Card className="px-5 py-4">
          <p className="text-sm font-medium text-encre-douce">Connectés</p>
          <p className="font-display text-3xl font-extrabold tabular-nums">
            {ok}
            <span className="text-lg text-encre-douce">/{accounts.length - off}</span>
          </p>
          {off > 0 && <p className="text-xs text-encre-douce">{off} pas encore branchés</p>}
        </Card>
        <Card className="px-5 py-4">
          <p className="text-sm font-medium text-encre-douce">À revoir</p>
          <p className={`font-display text-3xl font-extrabold tabular-nums ${attention.length ? "text-corail" : ""}`}>
            {attention.length}
          </p>
        </Card>
        <div className="rounded-2xl border-2 border-dashed border-charbon/30 px-5 py-4 text-sm leading-relaxed text-encre-douce">
          <strong className="text-charbon">Sécurité.</strong> Les comptes « En direct » (Recraft, Pinterest, Google Trends) utilisent des
          clés gardées côté serveur dans <code>.env.local</code>, jamais envoyées au navigateur. Pour les autres, encore
          simulés, une clé saisie n&apos;est ni envoyée ni enregistrée : seuls ses premiers et derniers caractères
          sont conservés pour l&apos;affichage.
        </div>
      </div>

      {attention.length > 0 && (
        <Card className="mb-8 bg-[#fdeee9] px-5 py-4">
          <p className="mb-1.5 font-semibold">À faire</p>
          <ul className="space-y-1 text-sm">
            {attention.map((a) => (
              <li key={a.id}>
                <a href={`#${a.id}`} className="font-semibold underline decoration-2 underline-offset-2">
                  {a.name}
                </a>{" "}
                —{" "}
                {a.status === "expire"
                  ? "jeton expiré, reconnecter le compte"
                  : a.status === "deconnecte"
                    ? "pas encore connecté"
                    : a.live && a.balance === 0
                      ? "solde API à 0, recharger des unités sur recraft.ai"
                      : `l'autorisation expire dans ${daysUntil(a.expiresAt)} jours`}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="space-y-10">
        {CATEGORIES.map((cat) => {
          const list = accounts.filter((a) => a.category === cat);
          if (!list.length) return null;
          return (
            <section key={cat}>
              <h2 className="mb-4 font-display text-xl font-bold">{cat}</h2>
              <div className="grid gap-6 lg:grid-cols-2">
                {list.map((a) => (
                  <AccountCard key={a.id} account={a} />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}

function AccountCard({ account: a }: { account: Account }) {
  const { testAccount, connectAccount, disconnectAccount, selectPrintifyShop } = useStore();
  const off = !!a.unavailable;
  const [editingKey, setEditingKey] = useState(false);
  const [keyValue, setKeyValue] = useState("");
  const [authorizing, setAuthorizing] = useState(false);

  const s = STATUS[a.status];
  const days = daysUntil(a.expiresAt);
  const testing = a.status !== "deconnecte" && !a.lastCheck;
  const connected = a.status !== "deconnecte";

  function authorize() {
    setAuthorizing(true);
    window.setTimeout(() => {
      connectAccount(a.id);
      setAuthorizing(false);
    }, 1200);
  }

  function saveKey() {
    if (keyValue.trim().length < 8) return;
    connectAccount(a.id, keyValue.trim());
    setKeyValue("");
    setEditingKey(false);
  }

  return (
    <Card className="flex flex-col p-5">
      <div id={a.id} className="mb-3 flex scroll-mt-6 items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 font-display text-xl font-bold">
            {a.name}
            {a.live && (
              <span className="rounded-md border-2 border-charbon bg-jaune px-1.5 font-sans text-[10px] font-bold tracking-wide uppercase">
                En direct
              </span>
            )}
          </h3>
          <p className="text-sm text-encre-douce">{a.purpose}</p>
        </div>
        <span
          className={`inline-flex shrink-0 items-center gap-1 rounded-full border-2 border-charbon px-2.5 py-0.5 text-xs font-bold ${s.cls}`}
        >
          <Icon name={s.icon} className="text-[10px]" />
          {s.label}
        </span>
      </div>

      <dl className="mb-4 grid grid-cols-[8rem_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm">
        <dt className="text-encre-douce">Connexion</dt>
        <dd>{a.authType === "api_key" ? "Clé d'API" : "Autorisation OAuth"}</dd>

        {a.accountLabel && connected && (
          <>
            <dt className="text-encre-douce">Compte</dt>
            <dd className="truncate font-semibold">{a.accountLabel}</dd>
          </>
        )}

        {a.authType === "api_key" && (
          <>
            <dt className="text-encre-douce">Clé</dt>
            <dd className="font-mono text-xs leading-5">{a.secretHint ?? "—"}</dd>
          </>
        )}

        {a.scopes && connected && (
          <>
            <dt className="text-encre-douce">Droits</dt>
            <dd className="flex flex-wrap gap-1">
              {a.scopes.map((sc) => (
                <span key={sc} className="rounded-md bg-creme px-1.5 font-mono text-[11px] leading-5">
                  {sc}
                </span>
              ))}
            </dd>
          </>
        )}

        {days !== null && (
          <>
            <dt className="text-encre-douce">Expiration</dt>
            <dd className={days <= 30 ? "font-semibold text-corail" : ""}>
              {days < 0
                ? `expirée depuis ${-days} jour${-days > 1 ? "s" : ""}`
                : `dans ${days} jour${days > 1 ? "s" : ""}`}
              <span className="ml-1.5 font-normal text-encre-douce">
                ({new Date(a.expiresAt!).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })})
              </span>
            </dd>
          </>
        )}

        {connected && (
          <>
            <dt className="text-encre-douce">Dernier test</dt>
            <dd>
              {testing ? (
                <span className="pulse-doux">Test en cours…</span>
              ) : a.lastCheck ? (
                <>
                  <span className={a.lastCheckOk ? "" : "font-semibold text-corail"}>
                    <Icon name={a.lastCheckOk ? "check" : "xmark"} className="mr-1" />
                    {a.lastCheckOk ? "Réponse OK" : "Échec"}
                  </span>
                  <span className="ml-1.5 text-encre-douce">{relative(a.lastCheck)}</span>
                </>
              ) : (
                "—"
              )}
            </dd>
          </>
        )}
      </dl>

      {a.usage && connected && (
        <div className="mb-4">
          <div className="mb-1 flex justify-between text-sm">
            <span className="text-encre-douce">{a.usage.label}</span>
            <span className="tabular-nums">
              <strong>{a.usage.used.toLocaleString("fr-FR")}</strong> / {a.usage.limit.toLocaleString("fr-FR")}
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full border-2 border-charbon bg-creme">
            <div
              className={`h-full ${a.usage.used / a.usage.limit > 0.8 ? "bg-corail" : "bg-sauge"}`}
              style={{ width: `${Math.min(100, (a.usage.used / a.usage.limit) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {a.live && a.balance !== undefined && (
        <div className="mb-4 flex items-baseline justify-between rounded-xl border-2 border-charbon/15 px-3 py-2">
          <span className="text-sm text-encre-douce">Solde API</span>
          <span className={`tabular-nums ${a.balance === 0 ? "font-bold text-corail" : ""}`}>
            <strong className="font-display text-xl">{a.balance.toLocaleString("fr-FR")}</strong> unités
            <span className="ml-1.5 text-sm text-encre-douce">
              ≈ {(a.balance / 1000).toLocaleString("fr-FR", { style: "currency", currency: "USD" })}
            </span>
          </span>
        </div>
      )}

      {a.live && a.shops && a.shops.length > 0 && (
        <div className="mb-4">
          <p className="mb-1.5 text-sm text-encre-douce">Boutique utilisée</p>
          <div className="space-y-1.5">
            {a.shops.map((shop) => (
              <label
                key={shop.id}
                className="flex cursor-pointer items-center gap-2 rounded-lg border-2 border-charbon/20 px-3 py-1.5 text-sm has-[:checked]:border-charbon has-[:checked]:bg-creme"
              >
                <input
                  type="radio"
                  name="printify-shop"
                  checked={a.selectedShopId === shop.id}
                  onChange={() => selectPrintifyShop(shop.id)}
                  className="accent-charbon"
                />
                <span className="flex-1 font-semibold">{shop.title}</span>
                <span className={`rounded px-1.5 text-xs font-semibold ${shop.sales_channel === "etsy" ? "bg-sauge" : "bg-charbon/10"}`}>
                  {shop.sales_channel === "storefront" ? "Pop-up Store Printify" : shop.sales_channel}
                </span>
              </label>
            ))}
          </div>
        </div>
      )}

      {a.note && <p className="mb-4 rounded-lg bg-creme px-3 py-2 text-xs leading-relaxed">{a.note}</p>}

      {editingKey && (
        <div className="mb-3 flex gap-2">
          <input
            type="password"
            autoFocus
            value={keyValue}
            onChange={(e) => setKeyValue(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && saveKey()}
            placeholder={`Colle ta clé ${a.name}`}
            aria-label={`Clé d'API ${a.name}`}
            className="min-w-0 flex-1 rounded-xl border-2 border-charbon bg-white px-3 py-1.5 font-mono text-sm"
          />
          <Button size="sm" variant="primary" onClick={saveKey} disabled={keyValue.trim().length < 8}>
            Enregistrer
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setEditingKey(false)}>
            Annuler
          </Button>
        </div>
      )}

      <div className={`mt-auto flex flex-wrap gap-2 ${off ? "hidden" : ""}`}>
        {a.live && (
          <p className="w-full text-xs text-encre-douce">
            <Icon name="key" className="mr-1" />
            Clé lue côté serveur dans <code>.env.local</code> : pour la changer, modifie ce fichier puis redémarre l&apos;application.
          </p>
        )}
        {!a.live && a.authType === "api_key" && !editingKey && (
          <Button size="sm" variant={connected ? "secondary" : "primary"} onClick={() => setEditingKey(true)}>
            {connected ? "Remplacer la clé" : "Ajouter une clé"}
          </Button>
        )}
        {a.authType === "oauth" && (a.status === "expire" || a.status === "deconnecte") && (
          <Button size="sm" variant="primary" onClick={authorize} disabled={authorizing}>
            {authorizing ? "Autorisation…" : `${a.status === "expire" ? "Reconnecter" : "Connecter"} sur ${a.name}`}
          </Button>
        )}
        {a.authType === "oauth" && connected && a.status !== "expire" && (
          <Button size="sm" onClick={authorize} disabled={authorizing}>
            {authorizing ? "Renouvellement…" : "Renouveler l'autorisation"}
          </Button>
        )}
        {connected && (
          <Button size="sm" onClick={() => testAccount(a.id)} disabled={testing}>
            Tester
          </Button>
        )}
        {connected && !a.live && (
          <Button
            size="sm"
            variant="ghost"
            className="ml-auto text-corail"
            onClick={() => confirm(`Déconnecter ${a.name} ?`) && disconnectAccount(a.id)}
          >
            Déconnecter
          </Button>
        )}
      </div>
    </Card>
  );
}
