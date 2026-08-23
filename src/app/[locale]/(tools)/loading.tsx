"use client";

import { useTranslations } from "next-intl";

export default function ToolsLoading() {
  const t = useTranslations("Sidebar");

  return (
    <div role="status" className="flex flex-1 items-center justify-center">
      <div
        className="size-6 animate-spin rounded-full border-2 border-muted-foreground/30 border-t-foreground"
        aria-hidden="true"
      />
      <span className="sr-only">{t("loading")}</span>
    </div>
  );
}
