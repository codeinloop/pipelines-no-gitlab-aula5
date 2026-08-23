import { Building2, CalendarClock, FileSearch, Globe, ShieldCheck } from "lucide-react";

import type { ToolIconName } from "../domain/registry";

const ICONS: Record<ToolIconName, React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" }>> = {
  globe: Globe,
  "file-search": FileSearch,
  building: Building2,
  "calendar-clock": CalendarClock,
  "shield-check": ShieldCheck,
};

/** Mapeia o nome lógico de ícone do registry para o componente lucide. */
export function ToolIcon({ name, className }: { name: ToolIconName; className?: string }) {
  const Icon = ICONS[name];
  return <Icon aria-hidden="true" className={className} />;
}
