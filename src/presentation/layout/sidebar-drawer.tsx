"use client";

import { useTranslations } from "next-intl";

import { Sheet, SheetContent, SheetTitle } from "@/presentation/components/ui/sheet";

import { useSidebar } from "./sidebar-context";

/**
 * Drawer único pra mobile + desktop, controlado pelo SidebarContext.
 * Conteúdo (Server Component) injetado como children.
 */
export function SidebarDrawer({ children }: { children: React.ReactNode }) {
  const { open, setOpen } = useSidebar();
  const t = useTranslations();

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent side="left" className="w-72 p-0" id="app-sidebar" closeLabel={t("Layout.closeMenu")}>
        <SheetTitle className="sr-only">{t("Sidebar.title")}</SheetTitle>
        {children}
      </SheetContent>
    </Sheet>
  );
}
