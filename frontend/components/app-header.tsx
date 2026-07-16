"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, Settings } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/turnos", label: "Turnos", icon: CalendarDays },
  { href: "/configuracion", label: "Configuración", icon: Settings },
] as const;

export function AppHeader() {
  const pathname = usePathname();
  return (
    <header className="border-b bg-background">
      <div className="container mx-auto flex h-14 items-center justify-between gap-4 px-4">
        <Link href="/turnos" className="flex items-center gap-2 font-semibold">
          <CalendarDays className="h-5 w-5" />
          <span>Turnos</span>
        </Link>
        <nav className="flex items-center gap-1">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname?.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-secondary text-secondary-foreground"
                    : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
