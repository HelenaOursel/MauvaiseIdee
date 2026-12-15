import type { ButtonHTMLAttributes, ReactNode } from "react";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border-2 border-charbon bg-white shadow-dur ${className}`}>{children}</div>
  );
}

type Variant = "primary" | "secondary" | "ghost" | "danger" | "success";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-jaune hover:bg-[#f0b830]",
  secondary: "bg-white hover:bg-creme",
  ghost: "border-transparent shadow-none bg-transparent hover:bg-charbon/5",
  danger: "bg-corail hover:bg-[#e8604a]",
  success: "bg-sauge hover:bg-[#749a7e]",
};

export function Button({
  variant = "secondary",
  size = "md",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" | "lg" }) {
  const sizes = { sm: "px-2.5 py-1 text-xs", md: "px-3.5 py-2 text-sm", lg: "px-5 py-3 text-base" };
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-charbon font-semibold text-charbon shadow-dur-sm transition active:translate-x-px active:translate-y-px active:shadow-none disabled:cursor-not-allowed disabled:opacity-40 disabled:active:translate-0 ${sizes[size]} ${VARIANTS[variant]} ${className}`}
    />
  );
}

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-4xl font-extrabold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-encre-douce">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

export function Tabs<T extends string>({
  value,
  onChange,
  items,
}: {
  value: T;
  onChange: (v: T) => void;
  items: { value: T; label: string; count?: number }[];
}) {
  return (
    <div className="inline-flex rounded-xl border-2 border-charbon bg-white p-1 shadow-dur-sm" role="tablist">
      {items.map((it) => (
        <button
          key={it.value}
          role="tab"
          aria-selected={value === it.value}
          onClick={() => onChange(it.value)}
          className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
            value === it.value ? "bg-charbon text-creme" : "hover:bg-creme"
          }`}
        >
          {it.label}
          {it.count !== undefined && (
            <span className={`ml-1.5 tabular-nums ${value === it.value ? "text-jaune" : "text-encre-douce"}`}>
              {it.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

export const euros = (n: number, digits = 0) =>
  n.toLocaleString("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: digits, minimumFractionDigits: digits });

export const dateCourte = (iso: string) =>
  new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

/** Interrupteur accessible (rôle switch). */
export function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border-2 border-charbon transition disabled:opacity-40 ${
        checked ? "bg-sauge" : "bg-charbon/15"
      }`}
    >
      <span
        className={`inline-block h-5 w-5 rounded-full border-2 border-charbon bg-white shadow-dur-sm transition-transform ${
          checked ? "translate-x-[1.35rem]" : "translate-x-0.5"
        }`}
      />
    </button>
  );
}
