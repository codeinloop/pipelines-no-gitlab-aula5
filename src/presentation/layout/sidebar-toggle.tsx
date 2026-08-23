"use client";

import { Menu } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/presentation/components/ui/button";

import { useSidebarOptional } from "./sidebar-context";

/**
 * Hamburger no header. Renderiza apenas quando há SidebarProvider acima
 * (rotas (tools)). Em rotas sem sidebar, o componente fica oculto silenciosamente.
 */
export function SidebarToggle() {
  const sidebar = useSidebarOptional();
  const t = useTranslations("Layout");

  if (!sidebar) return null;

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label={sidebar.open ? t("closeMenu") : t("openMenu")}
      aria-expanded={sidebar.open}
      aria-controls="app-sidebar"
      onClick={sidebar.toggle}
    >
      <Menu aria-hidden="true" />
    </Button>
  );
}
