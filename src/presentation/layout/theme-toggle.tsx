"use client";

"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

import { Button } from "@/presentation/components/ui/button";
import { cn } from "@/presentation/lib/utils";

const OPTIONS = [
  { value: "light", icon: Sun, key: "light" as const },
  { value: "dark", icon: Moon, key: "dark" as const },
  { value: "system", icon: Monitor, key: "system" as const },
];

// useSyncExternalStore returns false on the server / before hydration, true after.
// Used to defer rendering the active state until next-themes has resolved the
// stored preference, avoiding hydration mismatches without the legacy
// useEffect+setState pattern (which trips react-hooks/set-state-in-effect).
const subscribe = () => () => {};
const getSnapshot = () => true;
const getServerSnapshot = () => false;

export function ThemeToggle() {
  const t = useTranslations("Header.themeToggle");
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  return (
    <div
      role="group"
      aria-label={t("label")}
      className="inline-flex items-center gap-0.5 rounded-lg border border-border bg-muted/30 p-0.5"
    >
      {OPTIONS.map(({ value, icon: Icon, key }) => {
        const active = mounted && theme === value;
        return (
          <Button
            key={value}
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-pressed={active}
            aria-label={t(key)}
            onClick={() => setTheme(value)}
            className={cn(
              "rounded-md transition-colors",
              active && "bg-background text-foreground shadow-sm",
              !active && "text-muted-foreground hover:text-foreground"
            )}
          >
            <Icon aria-hidden="true" />
          </Button>
        );
      })}
    </div>
  );
}
