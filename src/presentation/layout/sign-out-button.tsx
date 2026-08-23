"use client";

import { LogOut } from "lucide-react";
import { useState } from "react";

import { Button } from "@/presentation/components/ui/button";

/** Logout global do header — encerra a sessão e recarrega a página atual. */
export function HeaderSignOutButton({ label }: { label: string }) {
  const [isPending, setIsPending] = useState(false);

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={isPending}
      onClick={async () => {
        setIsPending(true);
        await fetch("/api/auth/logout", { method: "POST" });
        window.location.reload();
      }}
    >
      <LogOut aria-hidden="true" className="size-3.5" />
      <span className="hidden sm:inline">{label}</span>
      <span className="sr-only sm:hidden">{label}</span>
    </Button>
  );
}
