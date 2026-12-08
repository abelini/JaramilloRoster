import type { Child } from "hono/jsx";
import type { HtmlEscapedString } from "hono/utils/html";
import { Icon, type IconName } from "./Icon";

/** Secciones de navegación del panel. */
export type NavSection = "people" | "importantDates" | "calendar" | "rosters" | "settings";

/** Propiedades comunes de todas las páginas. */
interface LayoutProps {
  title: string;
  active: NavSection;
  message?: string | null;
  error?: string | null;
  children: Child;
}

const navItems: Array<{ key: NavSection; label: string; href: string; icon: IconName }> = [
  { key: "people", label: "Personas", href: "/admin/people", icon: "persons" },
  { key: "importantDates", label: "Fechas importantes", href: "/admin/important-dates", icon: "calendar-month" },
  { key: "calendar", label: "Calendario", href: "/admin/calendar", icon: "calendar-check" },
  { key: "rosters", label: "Rol del periodo", href: "/admin/rosters", icon: "checklist" },
  { key: "settings", label: "Configuración", href: "/admin/settings", icon: "list-bulleted" },
];

/** Estructura HTML común del panel de administración. */
export function Layout(props: LayoutProps): HtmlEscapedString | Promise<HtmlEscapedString> {
  return (
    <html lang="es">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#ffffff" />
        <title>{props.title} · Rol de asignaciones</title>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600&display=swap"
        />
        <link rel="stylesheet" href="/styles.css" />
        <script src="/htmx.min.js" defer></script>
      </head>
      <body class="min-h-dvh bg-slate-50 text-slate-900 antialiased">
        <header class="border-b border-slate-200 bg-white print:hidden">
          <div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
            <div class="flex items-center gap-3">
              <span class="flex size-10 items-center justify-center rounded-xl bg-brand-700 text-white shadow-sm">
                <Icon name="checklist" class="mr-0" />
              </span>
              <div>
                <h1 class="text-base font-semibold tracking-tight text-slate-900">Rol de asignaciones</h1>
                <p class="text-xs font-medium tracking-wider text-slate-500 uppercase">Panel de administración</p>
              </div>
            </div>
            <nav class="flex w-full flex-wrap gap-1 sm:w-auto">
              {navItems.map((item) => (
                <a
                  href={item.href}
                  class={
                    item.key === props.active
                      ? "inline-flex items-center rounded-lg bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-800"
                      : "inline-flex items-center rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                  }
                >
                  <Icon name={item.icon} /> {item.label}
                </a>
              ))}
            </nav>
          </div>
        </header>

        <main class="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          {props.message ? (
            <p class="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
              {props.message}
            </p>
          ) : null}
          {props.error ? (
            <p class="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
              {props.error}
            </p>
          ) : null}
          {props.children}
        </main>
      </body>
    </html>
  );
}
