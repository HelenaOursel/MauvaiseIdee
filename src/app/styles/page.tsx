"use client";

import { useState } from "react";
import { Composition } from "@/components/DesignArt";
import { Icon } from "@/components/Icon";
import { TypoPreview } from "@/components/TypoArt";
import { Button, Card, PageHeader, Tabs } from "@/components/ui";
import { BRAND, BRAND_COLORS } from "@/lib/data";
import { RECRAFT_MODEL_INFO } from "@/lib/recraft";
import { useStore } from "@/lib/store";
import { COMBO_PLACEMENTS, FONTS, LAYOUTS, ORNAMENTS } from "@/lib/styles";
import type { IllustrationStyle, TextStyle, TypoFont, TypoLayout, TypoOrnament, TypoStyle } from "@/lib/types";

type Tab = "texte" | "illustration" | "typo";
type Draft =
  | { type: "texte"; value: TextStyle }
  | { type: "illustration"; value: IllustrationStyle }
  | { type: "typo"; value: TypoStyle };

const newId = (name: string) =>
  `${name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 30) || "style"}-${Date.now().toString(36)}`;

const colorName = (hex: string) => BRAND_COLORS.find((c) => c.hex.toLowerCase() === hex.toLowerCase())?.name ?? hex;

const inputCls = "w-full rounded-lg border-2 border-charbon bg-white px-2.5 py-1.5 text-sm";
const labelCls = "mb-1 block text-xs font-semibold text-encre-douce";

const BLANK: { [K in Tab]: () => Draft } = {
  texte: () => ({
    type: "texte",
    value: { id: "", name: "", description: "", tone: "", instructions: "", maxWords: 8, examples: [] },
  }),
  illustration: () => ({
    type: "illustration",
    value: { id: "", name: "", description: "", recraftBase: "vector_illustration", prompt: "", palette: [BRAND.jaune], stroke: "epais", format: "vector" },
  }),
  typo: () => ({
    type: "typo",
    value: {
      id: "",
      name: "",
      description: "",
      font: "anton",
      secondaryFont: "caveat",
      layout: "empile",
      uppercase: true,
      ink: BRAND.charbon,
      accent: BRAND.corail,
      background: "clair",
      comboPlacement: "dessous",
      ornament: "aucun",
    },
  }),
};

export default function StylesPage() {
  const s = useStore();
  const [tab, setTab] = useState<Tab>("typo");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [sample, setSample] = useState("Ce n'est pas ma faute. C'est mon horoscope.");

  const counts = { texte: s.textStyles.length, illustration: s.illustrationStyles.length, typo: s.typoStyles.length };

  function save(d: Draft) {
    const value = { ...d.value, id: d.value.id || newId(d.value.name) };
    if (d.type === "texte") s.saveTextStyle(value as TextStyle);
    if (d.type === "illustration") s.saveIllustrationStyle(value as IllustrationStyle);
    if (d.type === "typo") s.saveTypoStyle(value as TypoStyle);
    setDraft(null);
  }

  function remove(type: Tab, id: string, name: string) {
    if (counts[type] <= 1) return alert("Il faut garder au moins un style de ce type.");
    if (!confirm(`Supprimer le style « ${name} » ? Les designs existants gardent leur rendu actuel.`)) return;
    if (type === "texte") s.deleteTextStyle(id);
    if (type === "illustration") s.deleteIllustrationStyle(id);
    if (type === "typo") s.deleteTypoStyle(id);
  }

  const duplicate = (d: Draft): Draft => ({ ...d, value: { ...d.value, id: "", name: `${d.value.name} (copie)` } } as Draft);

  return (
    <>
      <PageHeader title="Styles" subtitle="Tes recettes prédéfinies, à choisir dans l'Atelier au lancement d'un lot.">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { value: "typo", label: "Typographie", count: counts.typo },
            { value: "texte", label: "Types de texte", count: counts.texte },
            { value: "illustration", label: "Illustration", count: counts.illustration },
          ]}
        />
        <Button variant="primary" onClick={() => setDraft(BLANK[tab]())}>
          <Icon name="plus" /> Nouveau style
        </Button>
      </PageHeader>

      {tab === "typo" && (
        <>
          <div className="mb-6 flex flex-wrap items-center gap-3">
            <label htmlFor="sample" className="text-sm font-semibold">
              Texte d&apos;essai
            </label>
            <input id="sample" value={sample} onChange={(e) => setSample(e.target.value)} className={`${inputCls} max-w-md`} />
          </div>
          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {s.typoStyles.map((t) => (
              <Card key={t.id} className="flex flex-col overflow-hidden">
                <TypoPreview style={t} text={sample} className="border-b-2 border-charbon" />
                <div className="flex flex-1 flex-col p-4">
                  <h3 className="font-display text-lg font-bold">{t.name}</h3>
                  <p className="mb-3 text-sm text-encre-douce">{t.description}</p>
                  <dl className="mb-4 grid grid-cols-[5.5rem_minmax(0,1fr)] gap-y-0.5 text-xs">
                    <dt className="text-encre-douce">Police</dt>
                    <dd className="truncate">{FONTS[t.font].label.split(" (")[0]}</dd>
                    <dt className="text-encre-douce">Mise en page</dt>
                    <dd>{LAYOUTS[t.layout]}</dd>
                    <dt className="text-encre-douce">Avec dessin</dt>
                    <dd>{COMBO_PLACEMENTS[t.comboPlacement]}</dd>
                    <dt className="text-encre-douce">Support</dt>
                    <dd>{t.background === "fonce" ? "T-shirt foncé" : "T-shirt clair"}</dd>
                  </dl>
                  <CardActions
                    onEdit={() => setDraft({ type: "typo", value: t })}
                    onCopy={() => setDraft(duplicate({ type: "typo", value: t }))}
                    onDelete={() => remove("typo", t.id, t.name)}
                  />
                </div>
              </Card>
            ))}
          </div>
        </>
      )}

      {tab === "texte" && (
        <div className="grid gap-6 lg:grid-cols-2">
          {s.textStyles.map((t) => (
            <Card key={t.id} className="flex flex-col p-5">
              <div className="mb-1 flex items-baseline justify-between gap-2">
                <h3 className="font-display text-lg font-bold">{t.name}</h3>
                <span className="shrink-0 rounded-md bg-creme px-1.5 py-0.5 text-[11px] font-semibold">{t.tone}</span>
              </div>
              <p className="mb-3 text-sm text-encre-douce">{t.description}</p>
              <p className="mb-1 text-xs font-semibold text-encre-douce">Consignes pour l&apos;IA · {t.maxWords} mots max</p>
              <p className="mb-3 line-clamp-3 rounded-lg bg-creme px-3 py-2 text-xs leading-relaxed">{t.instructions}</p>
              <ul className="mb-4 space-y-0.5 text-sm italic">
                {t.examples.map((e) => (
                  <li key={e}>« {e} »</li>
                ))}
              </ul>
              <CardActions
                onEdit={() => setDraft({ type: "texte", value: t })}
                onCopy={() => setDraft(duplicate({ type: "texte", value: t }))}
                onDelete={() => remove("texte", t.id, t.name)}
              />
            </Card>
          ))}
        </div>
      )}

      {tab === "illustration" && (
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {s.illustrationStyles.map((t) => (
            <Card key={t.id} className="flex flex-col overflow-hidden">
              <div className="grid grid-cols-3 border-b-2 border-charbon">
                {["cat", "frog", "dog"].map((icon, i) => (
                  <Composition key={icon} kind="illustration" icon={icon as "cat"} accent={t.palette[i % t.palette.length]} text="" illus={t} />
                ))}
              </div>
              <div className="flex flex-1 flex-col p-4">
                <h3 className="font-display text-lg font-bold">{t.name}</h3>
                <p className="mb-3 text-sm text-encre-douce">{t.description}</p>
                <p className="mb-1 text-xs font-semibold text-encre-douce">
                  Recraft : {t.recraftBase === "custom" ? "style personnalisé" : t.recraftBase} · trait {t.stroke} ·{" "}
                  {(t.format ?? "vector") === "vector" ? "SVG" : "PNG"}
                </p>
                <p className="mb-4 line-clamp-3 rounded-lg bg-creme px-3 py-2 text-xs leading-relaxed">{t.prompt}</p>
                <CardActions
                  onEdit={() => setDraft({ type: "illustration", value: t })}
                  onCopy={() => setDraft(duplicate({ type: "illustration", value: t }))}
                  onDelete={() => remove("illustration", t.id, t.name)}
                />
              </div>
            </Card>
          ))}
        </div>
      )}

      {draft && <Editor draft={draft} sample={sample} onChange={setDraft} onSave={save} onClose={() => setDraft(null)} />}
    </>
  );
}

function CardActions({ onEdit, onCopy, onDelete }: { onEdit: () => void; onCopy: () => void; onDelete: () => void }) {
  return (
    <div className="mt-auto flex gap-2">
      <Button size="sm" onClick={onEdit}>
        <Icon name="pen" /> Modifier
      </Button>
      <Button size="sm" onClick={onCopy} title="Dupliquer">
        <Icon name="copy" /> Dupliquer
      </Button>
      <Button size="sm" variant="ghost" className="ml-auto text-corail" onClick={onDelete} title="Supprimer">
        <Icon name="trash" label="Supprimer" />
      </Button>
    </div>
  );
}

function ColorPicker({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <div>
      <p className={labelCls}>{label}</p>
      <div className="flex gap-1.5">
        {BRAND_COLORS.map((c) => (
          <button
            key={c.hex}
            type="button"
            onClick={() => onChange(c.hex)}
            title={c.name}
            aria-label={c.name}
            aria-pressed={value.toLowerCase() === c.hex.toLowerCase()}
            className={`size-7 rounded-full border-2 ${value.toLowerCase() === c.hex.toLowerCase() ? "border-charbon ring-2 ring-charbon ring-offset-2" : "border-charbon/30"}`}
            style={{ background: c.hex }}
          />
        ))}
      </div>
    </div>
  );
}

function Editor({
  draft,
  sample,
  onChange,
  onSave,
  onClose,
}: {
  draft: Draft;
  sample: string;
  onChange: (d: Draft) => void;
  onSave: (d: Draft) => void;
  onClose: () => void;
}) {
  const set = (patch: object) => onChange({ ...draft, value: { ...draft.value, ...patch } } as Draft);
  const v = draft.value;
  const title = { texte: "type de texte", illustration: "style d'illustration", typo: "style typographique" }[draft.type];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-charbon/30" onClick={onClose}>
      <aside
        className="flex h-full w-full max-w-xl flex-col border-l-2 border-charbon bg-white"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={`Éditer le ${title}`}
      >
        <div className="flex items-center justify-between border-b-2 border-charbon px-6 py-4">
          <h2 className="font-display text-xl font-bold">
            {v.id ? "Modifier" : "Nouveau"} {title}
          </h2>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-creme" aria-label="Fermer">
            <Icon name="xmark" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {draft.type === "typo" && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className={labelCls}>Slogan seul</p>
                <TypoPreview style={draft.value} text={sample} className="rounded-xl border-2 border-charbon" />
              </div>
              <div>
                <p className={labelCls}>Avec un dessin</p>
                <Composition kind="combo" icon="paw" accent={BRAND.sauge} text={sample} typo={draft.value} className="rounded-xl border-2 border-charbon" />
              </div>
            </div>
          )}

          <div>
            <label className={labelCls} htmlFor="st-name">
              Nom
            </label>
            <input id="st-name" value={v.name} onChange={(e) => set({ name: e.target.value })} className={inputCls} autoFocus />
          </div>
          <div>
            <label className={labelCls} htmlFor="st-desc">
              Description
            </label>
            <input id="st-desc" value={v.description} onChange={(e) => set({ description: e.target.value })} className={inputCls} />
          </div>

          {draft.type === "texte" && (
            <>
              <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-3">
                <div>
                  <label className={labelCls} htmlFor="st-tone">
                    Ton
                  </label>
                  <input id="st-tone" value={draft.value.tone} onChange={(e) => set({ tone: e.target.value })} className={inputCls} placeholder="Pince-sans-rire, absurde…" />
                </div>
                <div>
                  <label className={labelCls} htmlFor="st-max">
                    Mots max
                  </label>
                  <input
                    id="st-max"
                    type="number"
                    min={1}
                    max={30}
                    value={draft.value.maxWords}
                    onChange={(e) => set({ maxWords: Number(e.target.value) || 1 })}
                    className={inputCls}
                  />
                </div>
              </div>
              <div>
                <label className={labelCls} htmlFor="st-instr">
                  Consignes pour l&apos;IA texte
                </label>
                <textarea id="st-instr" rows={5} value={draft.value.instructions} onChange={(e) => set({ instructions: e.target.value })} className={inputCls} />
              </div>
              <div>
                <label className={labelCls} htmlFor="st-ex">
                  Exemples (un par ligne) : ils donnent le ton à l&apos;IA
                </label>
                <textarea
                  id="st-ex"
                  rows={3}
                  value={draft.value.examples.join("\n")}
                  onChange={(e) => set({ examples: e.target.value.split("\n") })}
                  className={inputCls}
                />
              </div>
            </>
          )}

          {draft.type === "illustration" && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls} htmlFor="st-base">
                    Base Recraft
                  </label>
                  <select id="st-base" value={draft.value.recraftBase} onChange={(e) => set({ recraftBase: e.target.value })} className={inputCls}>
                    <option value="custom">Style personnalisé</option>
                    <option value="vector_illustration">vector_illustration</option>
                    <option value="digital_illustration">digital_illustration</option>
                    <option value="icon">icon</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls} htmlFor="st-stroke">
                    Épaisseur du trait
                  </label>
                  <select id="st-stroke" value={draft.value.stroke} onChange={(e) => set({ stroke: e.target.value })} className={inputCls}>
                    <option value="fin">Fin</option>
                    <option value="moyen">Moyen</option>
                    <option value="epais">Épais</option>
                  </select>
                </div>
                <div className="col-span-2">
                  <label className={labelCls} htmlFor="st-format">
                    Format
                  </label>
                  <select id="st-format" value={draft.value.format ?? "vector"} onChange={(e) => set({ format: e.target.value })} className={inputCls}>
                    <option value="vector">SVG vectoriel (recommandé) · {RECRAFT_MODEL_INFO.vector.label}, {RECRAFT_MODEL_INFO.vector.units} unités</option>
                    <option value="raster">PNG, pour les rendus artistiques · {RECRAFT_MODEL_INFO.raster.label}, {RECRAFT_MODEL_INFO.raster.units} unités</option>
                  </select>
                  <p className="mt-1 text-xs text-encre-douce">
                    Le SVG reste net à toute taille d&apos;impression. Le PNG convient au grain, à l&apos;aquarelle ou aux dégradés, mais sort en 1024 px.
                  </p>
                </div>
              </div>
              {draft.value.recraftBase === "custom" && (
                <div>
                  <label className={labelCls} htmlFor="st-rid">
                    Identifiant du style Recraft
                  </label>
                  <input id="st-rid" value={draft.value.recraftStyleId ?? ""} onChange={(e) => set({ recraftStyleId: e.target.value })} className={`${inputCls} font-mono`} />
                </div>
              )}
              <div>
                <label className={labelCls} htmlFor="st-prompt">
                  Consignes de style envoyées à Recraft
                </label>
                <textarea id="st-prompt" rows={4} value={draft.value.prompt} onChange={(e) => set({ prompt: e.target.value })} className={inputCls} />
              </div>
              <div>
                <p className={labelCls}>Palette (couleurs de fond des personnages)</p>
                <div className="flex flex-wrap gap-2">
                  {BRAND_COLORS.map((c) => {
                    const on = draft.value.palette.includes(c.hex);
                    return (
                      <button
                        key={c.hex}
                        type="button"
                        aria-pressed={on}
                        onClick={() =>
                          set({
                            palette: on
                              ? draft.value.palette.filter((x) => x !== c.hex).length
                                ? draft.value.palette.filter((x) => x !== c.hex)
                                : draft.value.palette
                              : [...draft.value.palette, c.hex],
                          })
                        }
                        className={`flex items-center gap-1.5 rounded-full border-2 py-0.5 pl-0.5 pr-2.5 text-xs font-semibold ${on ? "border-charbon bg-creme" : "border-charbon/20"}`}
                      >
                        <span className="size-5 rounded-full border border-charbon/30" style={{ background: c.hex }} />
                        {c.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {draft.type === "typo" && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls} htmlFor="st-font">
                    Police principale
                  </label>
                  <select id="st-font" value={draft.value.font} onChange={(e) => set({ font: e.target.value as TypoFont })} className={inputCls}>
                    {Object.entries(FONTS).map(([k, f]) => (
                      <option key={k} value={k}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls} htmlFor="st-font2">
                    Police de la chute
                  </label>
                  <select id="st-font2" value={draft.value.secondaryFont} onChange={(e) => set({ secondaryFont: e.target.value as TypoFont })} className={inputCls}>
                    {Object.entries(FONTS).map(([k, f]) => (
                      <option key={k} value={k}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls} htmlFor="st-layout">
                    Mise en page (slogan seul)
                  </label>
                  <select id="st-layout" value={draft.value.layout} onChange={(e) => set({ layout: e.target.value as TypoLayout })} className={inputCls}>
                    {Object.entries(LAYOUTS).map(([k, l]) => (
                      <option key={k} value={k}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls} htmlFor="st-place">
                    Placement avec un dessin
                  </label>
                  <select id="st-place" value={draft.value.comboPlacement} onChange={(e) => set({ comboPlacement: e.target.value })} className={inputCls}>
                    {Object.entries(COMBO_PLACEMENTS).map(([k, l]) => (
                      <option key={k} value={k}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls} htmlFor="st-orn">
                    Ornement
                  </label>
                  <select id="st-orn" value={draft.value.ornament} onChange={(e) => set({ ornament: e.target.value as TypoOrnament })} className={inputCls}>
                    {Object.entries(ORNAMENTS).map(([k, l]) => (
                      <option key={k} value={k}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <p className={labelCls}>Support prévu</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(["clair", "fonce"] as const).map((b) => (
                      <button
                        key={b}
                        type="button"
                        onClick={() =>
                          set({
                            background: b,
                            // Bascule l'encre pour rester lisible sur le nouveau support.
                            ink: b === "fonce" && draft.value.ink === BRAND.charbon ? BRAND.creme : b === "clair" && draft.value.ink === BRAND.creme ? BRAND.charbon : draft.value.ink,
                          })
                        }
                        className={`rounded-lg border-2 px-2 py-1.5 text-xs font-semibold ${draft.value.background === b ? "border-charbon bg-creme" : "border-charbon/20"}`}
                      >
                        {b === "clair" ? "Clair" : "Foncé"}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={draft.value.uppercase} onChange={(e) => set({ uppercase: e.target.checked })} className="size-4 accent-charbon" />
                Tout en capitales (sauf la chute)
              </label>
              <div className="grid grid-cols-2 gap-3">
                <ColorPicker label={`Texte : ${colorName(draft.value.ink)}`} value={draft.value.ink} onChange={(ink) => set({ ink })} />
                <ColorPicker label={`Mot fort et ornements : ${colorName(draft.value.accent)}`} value={draft.value.accent} onChange={(accent) => set({ accent })} />
              </div>
            </>
          )}
        </div>

        <div className="flex gap-2 border-t-2 border-charbon px-6 py-4">
          <Button
            variant="primary"
            onClick={() =>
              onSave(
                draft.type === "texte"
                  ? { ...draft, value: { ...draft.value, examples: draft.value.examples.map((e) => e.trim()).filter(Boolean) } }
                  : draft,
              )
            }
            disabled={!v.name.trim()}
          >
            Enregistrer
          </Button>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
        </div>
      </aside>
    </div>
  );
}
