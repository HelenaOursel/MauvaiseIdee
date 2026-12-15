import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { ICONS, type IconName } from "@/lib/icons";

export function Icon({
  name,
  className = "",
  spin = false,
  label,
}: {
  name: IconName;
  className?: string;
  spin?: boolean;
  /** Texte lu par les lecteurs d'écran ; sans label, l'icône est décorative. */
  label?: string;
}) {
  return (
    <FontAwesomeIcon
      icon={ICONS[name] ?? ICONS.paw}
      className={className}
      spin={spin}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      title={label}
    />
  );
}
