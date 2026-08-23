"use client";

import { useRef, useState, useSyncExternalStore } from "react";

import { CopyButton } from "@/presentation/components/copy-button";
import { cn } from "@/presentation/lib/utils";

import { CodeBlock } from "./code-block";

export interface CodeSnippetTab {
  readonly id: string;
  readonly label: string;
  readonly lang: string;
  readonly code: string;
}

const STORAGE_KEY = "docs.snippetLang";

function subscribeToStorage(callback: () => void): () => void {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

function readStoredLang(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    // localStorage indisponível (modo privado etc.) — segue com a primeira tab.
    return null;
  }
}

/**
 * Tabs de snippet (curl/JavaScript/Python) — tablist com a mesma receita das
 * pills do ToolboxShell. A linguagem escolhida persiste em localStorage para
 * "grudar" entre páginas de endpoint; tabs hand-rolled (roles + setas) para
 * não depender de API não verificada do Base UI.
 */
export function CodeSnippetTabs({
  tabs,
  copyLabel,
  copiedLabel,
  ariaLabel,
}: {
  tabs: ReadonlyArray<CodeSnippetTab>;
  copyLabel: string;
  copiedLabel: string;
  ariaLabel: string;
}) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // Preferência persistida lida via useSyncExternalStore: o snapshot do server
  // é null (hydration idêntica à primeira tab) e o do client vem do
  // localStorage — sem setState em effect e com sync entre abas de brinde.
  const stored = useSyncExternalStore(subscribeToStorage, readStoredLang, () => null);
  const [override, setOverride] = useState<string | null>(null);

  const activeId =
    override ?? (stored !== null && tabs.some((tab) => tab.id === stored) ? stored : (tabs[0]?.id ?? ""));

  function select(id: string) {
    setOverride(id);
    try {
      window.localStorage.setItem(STORAGE_KEY, id);
    } catch {
      // Persistência é best-effort.
    }
  }

  function onKeyDown(event: React.KeyboardEvent, index: number) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const delta = event.key === "ArrowRight" ? 1 : -1;
    const next = (index + delta + tabs.length) % tabs.length;
    select(tabs[next].id);
    tabRefs.current[next]?.focus();
  }

  const active = tabs.find((tab) => tab.id === activeId) ?? tabs[0];
  if (!active) return null;

  return (
    <div className="space-y-3">
      <div role="tablist" aria-label={ariaLabel} className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-lg bg-muted/60 p-1">
        {tabs.map((tab, index) => {
          const selected = tab.id === active.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              type="button"
              role="tab"
              id={`snippet-tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`snippet-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => select(tab.id)}
              onKeyDown={(event) => onKeyDown(event, index)}
              className={cn(
                "shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                selected ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id={`snippet-panel-${active.id}`} aria-labelledby={`snippet-tab-${active.id}`}>
        <CodeBlock
          code={active.code}
          lang={active.lang}
          actions={<CopyButton value={active.code} label={copyLabel} copiedLabel={copiedLabel} />}
        />
      </div>
    </div>
  );
}
