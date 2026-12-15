import { ICONS } from "@/lib/icons";
import type { Design } from "@/lib/types";

const STEP_LABEL = { concept: "Concept & prompt…", image: "Génération Recraft…", detourage: "Détourage…" } as const;

/**
 * Aperçu fictif d'une illustration (remplacé par le vrai fichier Recraft plus tard).
 * Le damier rappelle que le fichier maître est sur fond transparent.
 */
export function DesignArt({ design, className = "" }: { design: Design; className?: string }) {
  if (design.status === "generation") {
    const steps = ["concept", "image", "detourage"] as const;
    const current = steps.indexOf(design.step ?? "concept");
    return (
      <div className={`damier relative grid aspect-square place-items-center ${className}`}>
        <div className="flex flex-col items-center gap-3 px-4 text-center">
          <div className="pulse-doux size-20 rounded-full border-4 border-dashed border-charbon/40" />
          <p className="text-sm font-semibold">{STEP_LABEL[design.step ?? "concept"]}</p>
          {design.generationNote && (
            <p className="max-w-56 rounded-md bg-jaune/70 px-2 py-0.5 text-[11px] font-semibold leading-snug">
              {design.generationNote}
            </p>
          )}
          <div className="flex gap-1.5" aria-label={`Étape ${current + 1} sur 3`}>
            {steps.map((s, i) => (
              <span
                key={s}
                className={`h-1.5 w-8 rounded-full ${i <= current ? "bg-charbon" : "bg-charbon/15"}`}
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  const [w, h, , , path] = (ICONS[design.icon] ?? ICONS.paw).icon;
  const scale = 66 / Math.max(w, h);
  const d = Array.isArray(path) ? path.join(" ") : path;

  return (
    <div className={`damier relative aspect-square ${className}`}>
      <svg viewBox="0 0 200 200" className="block size-full" role="img" aria-label={`Illustration : ${design.character}`}>
        <ellipse cx="100" cy="176" rx="46" ry="7" fill="#202020" opacity="0.12" />
        <circle cx="100" cy="98" r="62" fill={design.accent} stroke="#202020" strokeWidth="5" />
        <g transform={`translate(${100 - (w * scale) / 2} ${98 - (h * scale) / 2}) scale(${scale})`}>
          <path d={d} fill="#202020" />
        </g>
      </svg>
      {design.version > 1 && (
        <span className="absolute right-2 top-2 rounded-md border-2 border-charbon bg-white px-1.5 text-[11px] font-bold">
          v{design.version}
        </span>
      )}
    </div>
  );
}
