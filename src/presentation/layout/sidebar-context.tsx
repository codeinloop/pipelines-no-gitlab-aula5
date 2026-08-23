"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

type SidebarContextValue = {
  open: boolean;
  setOpen: (open: boolean) => void;
  toggle: () => void;
};

const COOKIE_NAME = "codetools-sidebar";

function readInitialOpen(): boolean {
  if (typeof document === "undefined") return false;
  const cookie = document.cookie
    .split("; ")
    .find((c) => c.startsWith(`${COOKIE_NAME}=`));
  return cookie?.split("=")[1] === "open";
}

const SidebarContext = createContext<SidebarContextValue | null>(null);

export function SidebarProvider({ children }: { children: React.ReactNode }) {
  // Lazy init lê o cookie sem trigger de cascading render — evita o pattern
  // useEffect+setState que viola react-hooks/set-state-in-effect.
  const [open, setOpen] = useState(readInitialOpen);

  useEffect(() => {
    document.cookie = `${COOKIE_NAME}=${open ? "open" : "closed"}; Path=/; Max-Age=31536000; SameSite=Lax`;
  }, [open]);

  const toggle = useCallback(() => setOpen((prev) => !prev), []);

  const value = useMemo(() => ({ open, setOpen, toggle }), [open, toggle]);

  return <SidebarContext.Provider value={value}>{children}</SidebarContext.Provider>;
}

export function useSidebar(): SidebarContextValue {
  const ctx = useContext(SidebarContext);
  if (!ctx) {
    throw new Error("useSidebar must be used inside <SidebarProvider>");
  }
  return ctx;
}

/**
 * Versão "tolerante" — retorna null se não há provider, para que o Header
 * possa renderizar com ou sem sidebar (ex: rotas marketing futuras).
 */
export function useSidebarOptional(): SidebarContextValue | null {
  return useContext(SidebarContext);
}
