import { getLocale } from "next-intl/server";

import { CATEGORIES, categoryHref, listToolsByCategory, toolHref } from "@/modules/catalog/domain/registry";
import { getCategoryContent, getToolCardContent } from "@/modules/catalog/ui/catalog-content";
import { ToolIcon } from "@/modules/catalog/ui/tool-icon";
import { SidebarDrawer } from "@/presentation/layout/sidebar-drawer";
import { SidebarBody, type SidebarState } from "@/presentation/layout/sidebar";
import { isLocale } from "@/shared/types/locale";

export default async function ToolsLayout({ children }: { children: React.ReactNode }) {
  const localeStr = await getLocale();
  const locale = isLocale(localeStr) ? localeStr : "pt";

  // Navegação 100% derivada do registry — uma seção por categoria.
  const state: SidebarState = {
    kind: "ready",
    sections: CATEGORIES.map((category) => ({
      title: getCategoryContent(locale, category.slug).title,
      href: categoryHref(category.slug),
      items: listToolsByCategory(category.slug).map((tool) => ({
        href: toolHref(tool.slug),
        label: getToolCardContent(locale, tool.slug).title,
        icon: <ToolIcon name={tool.icon} />,
      })),
    })),
  };

  return (
    <>
      <SidebarDrawer>
        <SidebarBody state={state} />
      </SidebarDrawer>
      <div className="flex flex-1 flex-col">{children}</div>
    </>
  );
}
