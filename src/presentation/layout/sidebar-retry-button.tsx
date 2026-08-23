"use client";

import { useRouter } from "next/navigation";

import { Button } from "@/presentation/components/ui/button";

export function SidebarRetryButton({ label }: { label: string }) {
  const router = useRouter();
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      onClick={() => router.refresh()}
    >
      {label}
    </Button>
  );
}
