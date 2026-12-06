import type { Child } from "hono/jsx";
import type { HtmlEscapedString } from "hono/utils/html";

/** Secciones de navegación del panel. */
export type NavSection = "people" | "importantDates" | "calendar" | "rosters";

/** Propiedades comunes de todas las páginas. */
interface LayoutProps {
  title: string;
  active: NavSection;
  message?: string | null;
  error?: string | null;
  children: Child;
}

const navItems: Array<{ key: NavSection; label: string; href: string }> = [
  { key: "people", label: "Personas", href: "/admin/people" },
  { key: "importantDates", label: "Fechas importantes", href: "/admin/important-dates" },
  { key: "calendar", label: "Calendario", href: "/admin/calendar" },
  { key: "rosters", label: "Rol del periodo", href: "/admin/rosters" },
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
        <link rel="stylesheet" href="/styles.css" />
        <script src="/htmx.min.js" defer></script>
      </head>
      <body>
        <div class="app-shell">
          <header class="app-header no-print">
            <div class="app-title">
              <h1>Rol de asignaciones</h1>
              <span class="subtitle">Panel de administración</span>
            </div>
            <nav class="app-nav">
              {navItems.map((item) => (
                <a href={item.href} class={item.key === props.active ? "active" : undefined}>
                  {item.label}
                </a>
              ))}
            </nav>
          </header>
          {props.message ? <p class="message">{props.message}</p> : null}
          {props.error ? <p class="error">{props.error}</p> : null}
          <main>{props.children}</main>
        </div>
      </body>
    </html>
  );
}
