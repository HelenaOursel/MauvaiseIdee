"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ImagesInfo } from "@/app/api/images/route";
import { Icon } from "@/components/Icon";
import { Button, Card, PageHeader, Switch } from "@/components/ui";
import { CHANNELS, CHECKS, COLLECTIONS } from "@/lib/data";
import { similarity } from "@/lib/dedup";
import type { IconName } from "@/lib/icons";
import { DEFAULT_SETTINGS } from "@/lib/settings";
import { useStore } from "@/lib/store";
import { DESIGN_KINDS } from "@/lib/styles";
import type { ChannelId, DesignKind, ImageFormat, Settings } from "@/lib/types";

const selectCls = "rounded-lg border-2 border-charbon bg-white px-2.5 py-1.5 text-sm";
const numberCls = "w-24 rounded-lg border-2 border-charbon bg-white px-2.5 py-1.5 text-sm tabular-nums";
const AUTO_CHANNELS: ChannelId[] = ["printify", "etsy", "pinterest", "instagram"];

const units = (n: number) => `${n.toLocaleString("fr-FR")} unités (${(n / 1000).toLocaleString("fr-FR", { style: "currency", currency: "USD" })})`;
const megas = (b: number) => `${(b / 1024 / 1024).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Mo`;

function Section({ title, icon, intro, children }: { title: string; icon: IconName; intro?: string; children: React.ReactNode }) {
  return (
    <Card className="p-6">
      <h2 className="flex items-center gap-2 font-display text-xl font-bold">
        <Icon name={icon} className="text-base text-encre-douce" />
        {title}
      </h2>
      {intro && <p className="mt-1 text-sm text-encre-douce">{intro}</p>}
      <div className="mt-5 space-y-4">{children}</div>
    </Card>
  );
}

function Row({ label, hint, children }: { label: string; hint?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-charbon/10 pt-4 first:border-0 first:pt-0">
      <div className="min-w-[15rem] flex-1">
        <p className="font-semibold">{label}</p>
        {hint && <p className="mt-0.5 text-sm text-encre-douce">{hint}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border-2 border-charbon/20 bg-white px-2.5 py-1 text-sm has-[:checked]:border-charbon has-[:checked]:bg-jaune/40">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="accent-charbon" />
      {children}
    </label>
  );
}

/** Ligne du tableau « ce qui est réel / simulé ». */
function Reality({ label, real, detail }: { label: string; real: boolean; detail: string }) {
  return (
    <li className="flex items-start gap-3 py-2">
      <span
        className={`mt-0.5 inline-flex w-20 shrink-0 justify-center rounded-full border-2 border-charbon px-2 text-xs font-bold ${
          real ? "bg-sauge" : "bg-charbon/10"
        }`}
      >
        {real ? "Réel" : "Simulé"}
      </span>
      <span className="text-sm">
        <strong>{label}</strong> <span className="text-encre-douce">{detail}</span>
      </span>
    </li>
  );
}

export default function ParametresPage() {
  const store = useStore();
  const { settings, designs, batches, publications, orders, accounts, updateSettings } = store;
  const [message, setMessage] = useState<string | null>(null);
  const [images, setImages] = useState<ImagesInfo | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const av = settings.autoValidation;
  const setAuto = (patch: Partial<Settings["autoValidation"]>) => updateSettings({ autoValidation: { ...av, ...patch } });
  const setDedup = (patch: Partial<Settings["dedup"]>) => updateSettings({ dedup: { ...settings.dedup, ...patch } });
  const setDefaults = (patch: Partial<Settings["defaults"]>) => updateSettings({ defaults: { ...settings.defaults, ...patch } });

  const recraft = accounts.find((a) => a.id === "recraft");
  const printify = accounts.find((a) => a.id === "printify");
  const recraftReal = !!recraft?.live && recraft.status === "connecte";
  const pending = designs.filter((d) => d.status === "a_valider").length;
  const rejected = designs.filter((d) => d.status === "rejete").length;
  const generating = designs.some((d) => d.status === "generation");
  const otherCount = store.inactive?.designs.length;

  // Les images des deux modes (démo et réel) sont protégées du nettoyage.
  const usedFiles = [...designs, ...(store.inactive?.designs ?? [])].map((d) => d.imageFile).filter((f): f is string => !!f);
  const orphans = images ? images.files.filter((f) => !usedFiles.includes(f)).length : 0;

  const loadImages = useCallback(async () => {
    try {
      const res = await fetch("/api/images", { cache: "no-store" });
      if (res.ok) setImages((await res.json()) as ImagesInfo);
    } catch {
      setImages(null);
    }
  }, []);
  useEffect(() => {
    void loadImages();
  }, [loadImages]);

  const flash = (m: string) => {
    setMessage(m);
    window.setTimeout(() => setMessage((cur) => (cur === m ? null : cur)), 5000);
  };

  function exportData() {
    const { settings: s, textStyles, illustrationStyles, typoStyles, accounts: acc } = store;
    // Les clés d'API ne sont jamais dans l'état du navigateur : seule une version masquée y figure.
    const data = { settings: s, textStyles, illustrationStyles, typoStyles, accounts: acc, designs, batches, publications, orders, clicks: store.clicks };
    const blob = new Blob([JSON.stringify({ app: "mauvaise-idee-studio", exportedAt: new Date().toISOString(), ...data }, null, 2)], {
      type: "application/json",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `mauvaise-idee-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    flash("Sauvegarde téléchargée.");
  }

  async function importData(file: File) {
    try {
      const error = store.importState(JSON.parse(await file.text()));
      flash(error ?? "Sauvegarde restaurée.");
    } catch {
      flash("Fichier illisible : JSON attendu.");
    }
  }

  async function cleanImages() {
    const res = await fetch("/api/images", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ keep: usedFiles }),
    });
    const j = (await res.json()) as { removed?: number; bytes?: number; error?: string };
    flash(res.ok ? `${j.removed} image${j.removed === 1 ? "" : "s"} supprimée${j.removed === 1 ? "" : "s"} (${megas(j.bytes ?? 0)}).` : `Erreur : ${j.error}`);
    void loadImages();
  }

  const ask = (text: string, fn: () => void, done: string) => () => {
    if (confirm(text)) {
      fn();
      flash(done);
    }
  };

  const sampleA = "Chat en pyjama";
  const sampleB = "Chat en pyjamas !";
  const sampleScore = similarity(sampleA, sampleB);

  return (
    <>
      <PageHeader title="Paramètres" subtitle="Mode de fonctionnement, automatisations et données de l'application." />

      {message && (
        <p role="status" className="mb-6 flex items-center gap-2 rounded-xl border-2 border-charbon bg-jaune px-4 py-2.5 text-sm font-semibold shadow-dur-sm">
          <Icon name="circle-check" /> {message}
        </p>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        <div className="space-y-6">
          <Section title="Mode de fonctionnement" icon={settings.demoMode ? "flask" : "bolt"}>
            <Row
              label="Mode démo"
              hint={
                settings.demoMode
                  ? "Tout est simulé : aucune API n'est appelée, aucun crédit n'est dépensé."
                  : "Les services branchés sont appelés pour de vrai et consomment des crédits."
              }
            >
              <span className="text-sm font-semibold">{settings.demoMode ? "Activé" : "Désactivé"}</span>
              <Switch label="Mode démo" checked={settings.demoMode} disabled={generating} onChange={(v) => updateSettings({ demoMode: v })} />
            </Row>

            <p className="flex gap-2 rounded-xl border-2 border-dashed border-charbon/30 p-3 text-sm text-encre-douce">
              <Icon name="database" className="mt-0.5" />
              <span>
                <strong className="text-charbon">Données séparées.</strong>{" "}
                {settings.demoMode
                  ? "La démo a ses propres designs, commandes et statistiques fictifs. Le mode réel démarre vide et ne contient que ce que tu y crées."
                  : "Tu ne vois que tes vraies données. Les données fictives de la démo sont mises de côté et reviennent si tu réactives le mode démo."}
                {otherCount !== undefined && ` (${otherCount} design${otherCount > 1 ? "s" : ""} côté ${settings.demoMode ? "réel" : "démo"}.)`}
                {generating && " Changement de mode impossible pendant une génération."}
              </span>
            </p>

            <div className="rounded-xl bg-creme px-4 py-2">
              <p className="pt-1 text-xs font-semibold tracking-wide text-encre-douce uppercase">
                {settings.demoMode ? "Si tu désactives le mode démo" : "En ce moment"}
              </p>
              <ul className="divide-y divide-charbon/10">
                <Reality
                  label="Dessins (Recraft)"
                  real={recraftReal}
                  detail={
                    recraftReal
                      ? `clé valide, solde ${units(recraft?.balance ?? 0)}.`
                      : "clé absente ou refusée : voir Comptes."
                  }
                />
                <Reality label="Slogans (IA texte)" real={false} detail="aucune IA texte branchée : propositions d'exemple." />
                <Reality label="Typographie" real detail="composée par l'application, sans coût." />
                <Reality
                  label="Publication Printify"
                  real={false}
                  detail={
                    printify?.live
                      ? "clé valide ; création des produits à brancher (support, fournisseur et prix à choisir)."
                      : "clé absente : voir Comptes."
                  }
                />
                <Reality label="Etsy, Pinterest, Instagram, TikTok" real={false} detail="pas encore branchés." />
              </ul>
            </div>

            <Row
              label="Plafond de dépense Recraft par lot"
              hint={
                settings.recraftMaxUnitsPerBatch > 0
                  ? `Un lot qui coûterait plus de ${units(settings.recraftMaxUnitsPerBatch)} est bloqué. 0 = sans plafond.`
                  : "Sans plafond."
              }
            >
              <input
                type="number"
                min={0}
                step={100}
                value={settings.recraftMaxUnitsPerBatch}
                onChange={(e) => updateSettings({ recraftMaxUnitsPerBatch: Math.max(0, Number(e.target.value) || 0) })}
                className={numberCls}
                aria-label="Plafond en unités"
              />
              <span className="text-sm text-encre-douce">unités</span>
            </Row>
          </Section>

          <Section
            title="Validation automatique"
            icon="circle-check"
            intro="Un design qui remplit tous les critères passe directement en « Validé » à la fin de sa génération."
          >
            <Row label="Activer la validation automatique" hint={av.enabled ? "Activée pour les prochaines générations." : "Tout passe par la page Validation."}>
              <Switch label="Validation automatique" checked={av.enabled} onChange={(v) => setAuto({ enabled: v })} />
            </Row>

            <div className={av.enabled ? "space-y-4" : "pointer-events-none space-y-4 opacity-40"} aria-disabled={!av.enabled}>
              <Row
                label="Contrôles automatiques réussis"
                hint={`Toujours exigé : ${CHECKS.filter((c) => c.auto).map((c) => c.label.toLowerCase()).join(", ")} (selon le type de design).`}
              >
                <span className="rounded-full border-2 border-charbon bg-sauge px-2 text-xs font-bold">Obligatoire</span>
              </Row>

              <Row label="Types de design concernés">
                {DESIGN_KINDS.map((k) => (
                  <Check
                    key={k.id}
                    checked={av.kinds.includes(k.id)}
                    onChange={(v) => setAuto({ kinds: v ? [...av.kinds, k.id] : av.kinds.filter((x) => x !== k.id) })}
                  >
                    {k.label}
                  </Check>
                ))}
              </Row>

              <Row label="Doublons autorisés à la main" hint="Un design généré malgré une ressemblance repasse par une validation humaine.">
                <Switch
                  label="Exclure les doublons autorisés"
                  checked={av.excludeAllowedDuplicates}
                  onChange={(v) => setAuto({ excludeAllowedDuplicates: v })}
                />
              </Row>

              <Row label="Dessins vectoriels uniquement" hint="Les dessins PNG (à agrandir avant impression) restent à valider à la main.">
                <Switch label="Vectoriels uniquement" checked={av.vectorOnly} onChange={(v) => setAuto({ vectorOnly: v })} />
              </Row>

              <Row label="Maximum par jour" hint="Garde-fou : au-delà, la validation redevient manuelle. 0 = sans limite.">
                <input
                  type="number"
                  min={0}
                  value={av.maxPerDay}
                  onChange={(e) => setAuto({ maxPerDay: Math.max(0, Number(e.target.value) || 0) })}
                  className={numberCls}
                  aria-label="Maximum de validations automatiques par jour"
                />
              </Row>

              <Row label="Publier automatiquement sur" hint="Juste après la validation automatique. Etsy attend le produit Printify.">
                {AUTO_CHANNELS.map((c) => (
                  <Check
                    key={c}
                    checked={av.autoPublish.includes(c)}
                    onChange={(v) => setAuto({ autoPublish: v ? [...av.autoPublish, c] : av.autoPublish.filter((x) => x !== c) })}
                  >
                    {CHANNELS.find((x) => x.id === c)?.name}
                  </Check>
                ))}
              </Row>

              <p className="flex gap-2 rounded-xl border-2 border-dashed border-charbon/30 p-3 text-sm text-encre-douce">
                <Icon name="exclamation" className="mt-0.5 text-corail" />
                <span>
                  Les contrôles humains (marque protégée, respect de la charte) sont alors considérés comme faits. Les designs
                  concernés portent la mention « Validé automatiquement » : jette un œil de temps en temps.
                  {!settings.demoMode && " En mode réel, la coupe des dessins n'est pas encore vérifiée automatiquement."}
                </span>
              </p>

              <Row label="Designs déjà en attente" hint={`${pending} design${pending > 1 ? "s" : ""} à valider en ce moment.`}>
                <Button
                  size="sm"
                  disabled={!pending}
                  onClick={() => {
                    const n = store.applyAutoValidation();
                    flash(n ? `${n} design${n > 1 ? "s" : ""} validé${n > 1 ? "s" : ""} automatiquement.` : "Aucun design en attente ne remplit les critères.");
                  }}
                >
                  <Icon name="wand" /> Appliquer maintenant
                </Button>
              </Row>
            </div>
          </Section>
        </div>

        <div className="space-y-6">
          <Section title="Anti-doublon" icon="copy" intro="Jamais deux fois le même texte ni la même image, sauf demande explicite.">
            <Row
              label={`Seuil de ressemblance des textes : ${Math.round(settings.dedup.textThreshold * 100)} %`}
              hint={
                <>
                  « {sampleA} » et « {sampleB} » se ressemblent à {Math.round(sampleScore * 100)} % :{" "}
                  <strong>{sampleScore >= settings.dedup.textThreshold ? "considérés comme doublons" : "acceptés tous les deux"}</strong>.
                </>
              }
            >
              <input
                type="range"
                min={0.6}
                max={1}
                step={0.01}
                value={settings.dedup.textThreshold}
                onChange={(e) => setDedup({ textThreshold: Number(e.target.value) })}
                className="w-40 accent-charbon"
                aria-label="Seuil de ressemblance des textes"
              />
            </Row>
            <Row
              label={`Tolérance des images : ${settings.dedup.imageMaxDistance} bits sur 64`}
              hint="Deux empreintes qui diffèrent de moins de bits que ce seuil désignent la même image. Plus haut = plus strict."
            >
              <input
                type="range"
                min={0}
                max={24}
                value={settings.dedup.imageMaxDistance}
                onChange={(e) => setDedup({ imageMaxDistance: Number(e.target.value) })}
                className="w-40 accent-charbon"
                aria-label="Tolérance des images"
              />
            </Row>
            <Row
              label="Régénérations automatiques d'une image en doublon"
              hint={settings.demoMode ? "En mode réel, chaque tentative est facturée par Recraft." : "Chaque tentative est facturée par Recraft."}
            >
              <input
                type="number"
                min={0}
                max={5}
                value={settings.dedup.imageMaxRetries}
                onChange={(e) => setDedup({ imageMaxRetries: Math.min(5, Math.max(0, Number(e.target.value) || 0)) })}
                className={numberCls}
                aria-label="Nombre de régénérations"
              />
            </Row>
          </Section>

          <Section title="Valeurs par défaut de l'Atelier" icon="pen-nib" intro="Le formulaire de l'Atelier s'ouvre avec ces choix.">
            <Row label="Type de design">
              <select value={settings.defaults.kind} onChange={(e) => setDefaults({ kind: e.target.value as DesignKind })} className={selectCls}>
                {DESIGN_KINDS.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.label}
                  </option>
                ))}
              </select>
            </Row>
            <Row label="Collection">
              <select value={settings.defaults.collectionId} onChange={(e) => setDefaults({ collectionId: e.target.value })} className={selectCls}>
                {COLLECTIONS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Row>
            <Row label="Nombre de designs par lot">
              <input
                type="number"
                min={1}
                max={12}
                value={settings.defaults.count}
                onChange={(e) => setDefaults({ count: Math.min(12, Math.max(1, Number(e.target.value) || 1)) })}
                className={numberCls}
                aria-label="Nombre de designs par lot"
              />
            </Row>
            <Row label="Format des dessins" hint="Vectoriel (SVG) : net à toute taille, 80 unités. PNG : 35 unités, à agrandir.">
              <select value={settings.defaults.format} onChange={(e) => setDefaults({ format: e.target.value as ImageFormat })} className={selectCls}>
                <option value="vector">Vectoriel (SVG)</option>
                <option value="raster">PNG</option>
              </select>
            </Row>
            <Row label="Détourage automatique (PNG)">
              <Switch label="Détourage" checked={settings.defaults.removeBackground} onChange={(v) => setDefaults({ removeBackground: v })} />
            </Row>
          </Section>

          <Section title="Données" icon="database" intro="Tout est gardé dans ce navigateur ; les images Recraft dans le dossier data/images du projet.">
            <p className="text-sm font-semibold">{settings.demoMode ? "Données de la démo" : "Données réelles"}</p>
            <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              {[
                ["Designs", designs.length],
                ["Lots", batches.length],
                ["Publications", publications.length],
                ["Commandes", orders.length],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl bg-creme px-3 py-2">
                  <dt className="text-encre-douce">{label}</dt>
                  <dd className="font-display text-2xl font-bold tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>

            <Row label="Sauvegarde" hint="Fichier JSON avec designs, styles et paramètres. Les clés d'API n'y figurent jamais.">
              <Button size="sm" onClick={exportData}>
                <Icon name="download" /> Exporter
              </Button>
              <Button size="sm" onClick={() => fileInput.current?.click()}>
                <Icon name="upload" /> Importer
              </Button>
              <input
                ref={fileInput}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f && confirm("Remplacer toutes les données actuelles par cette sauvegarde ?")) void importData(f);
                }}
              />
            </Row>

            <Row label="Designs rejetés" hint={`${rejected} design${rejected > 1 ? "s" : ""}. Une fois supprimés, leurs textes ne bloquent plus l'anti-doublon.`}>
              <Button
                size="sm"
                disabled={!rejected}
                onClick={ask(`Supprimer définitivement les ${rejected} designs rejetés ?`, store.deleteRejected, "Designs rejetés supprimés.")}
              >
                <Icon name="trash" /> Supprimer
              </Button>
            </Row>

            <Row
              label="Images générées"
              hint={
                images
                  ? `${images.count} fichier${images.count > 1 ? "s" : ""} (${megas(images.bytes)}), dont ${orphans} inutilisé${orphans > 1 ? "s" : ""}.`
                  : "Lecture du dossier…"
              }
            >
              <Button
                size="sm"
                disabled={!orphans}
                onClick={() => {
                  if (confirm(`Supprimer les ${orphans} images qui ne sont plus liées à aucun design ?`)) void cleanImages();
                }}
              >
                <Icon name="broom" /> Nettoyer
              </Button>
            </Row>

            <Row label="Styles" hint="Remet les styles de texte, d'illustration et de typographie d'origine. Tes styles créés seront perdus.">
              <Button
                size="sm"
                onClick={ask("Remplacer tous les styles par ceux d'origine ?", store.restoreDefaultStyles, "Styles d'origine restaurés.")}
              >
                <Icon name="rotate-right" /> Restaurer
              </Button>
            </Row>

            <Row label="Paramètres" hint="Remet cette page à ses valeurs d'origine (mode démo activé).">
              <Button
                size="sm"
                disabled={JSON.stringify(settings) === JSON.stringify(DEFAULT_SETTINGS)}
                onClick={ask("Remettre tous les paramètres à leurs valeurs d'origine ?", store.resetSettings, "Paramètres d'origine restaurés.")}
              >
                <Icon name="rotate-right" /> Restaurer
              </Button>
            </Row>

            <div className="rounded-xl border-2 border-corail p-4">
              <p className="flex items-center gap-2 font-semibold">
                <Icon name="exclamation" className="text-corail" /> Zone de remise à zéro
              </p>
              <div className="mt-3 space-y-3">
                <Row
                  label={settings.demoMode ? "Vider les données de la démo" : "Vider les données réelles"}
                  hint={`Supprime designs, lots, publications, commandes et statistiques du mode ${settings.demoMode ? "démo" : "réel"}. Garde styles, comptes et paramètres, et les données de l'autre mode.`}
                >
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={ask(
                      `Supprimer tous les designs, lots, publications, commandes et statistiques du mode ${settings.demoMode ? "démo" : "réel"} ?`,
                      store.startFresh,
                      "Base vidée.",
                    )}
                  >
                    <Icon name="broom" /> Vider
                  </Button>
                </Row>
                <Row label="Recharger les données d'exemple" hint="Remet la démo à son état d'origine (designs MIS-001 à MIS-010, statistiques fictives). Les données réelles ne sont pas touchées.">
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={ask("Remettre les données de la démo à leur état d'origine ?", store.resetDemo, "Données de la démo rechargées.")}
                  >
                    <Icon name="flask" /> Recharger
                  </Button>
                </Row>
              </div>
            </div>
          </Section>
        </div>
      </div>

      <p className="mt-8 text-sm text-encre-douce">
        Les clés d&apos;API se gèrent dans le fichier <code>.env.local</code> et s&apos;affichent dans{" "}
        <Link href="/comptes" className="underline">
          Comptes
        </Link>
        .
      </p>
    </>
  );
}
