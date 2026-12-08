import type { HtmlEscapedString } from "hono/utils/html";
import type { PeriodRange } from "../models/Period";
import type { Roster } from "../models/Roster";
import { CalendarDates } from "../services/CalendarDates";
import { Icon } from "./Icon";
import { Layout } from "./Layout";

interface RostersPageProps {
  rosters: Roster[];
  nextPeriod: PeriodRange;
  message?: string | null;
  error?: string | null;
}

/** Página con la lista de roles de periodo y el botón de generación. */
export function RostersPage(props: RostersPageProps): HtmlEscapedString | Promise<HtmlEscapedString> {
  return (
    <Layout title="Rol del periodo" active="rosters" message={props.message} error={props.error}>
      <h2 class="mb-6 flex items-center text-2xl font-semibold tracking-tight text-slate-900">
        <Icon name="checklist" class="mr-3 text-brand-700" /> Rol del periodo
      </h2>

      <div class="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <p class="text-sm text-slate-600">
          Siguiente periodo:{" "}
          <strong class="font-mono text-sm font-semibold text-slate-900">
            {CalendarDates.formatLong(props.nextPeriod.startDate)}
          </strong>{" "}
          al{" "}
          <strong class="font-mono text-sm font-semibold text-slate-900">
            {CalendarDates.formatLong(props.nextPeriod.endDate)}
          </strong>
        </p>
        <form method="post" action="/admin/rosters/generate">
          <button
            type="submit"
            class="inline-flex items-center justify-center rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-800"
          >
            <Icon name="rocket" /> Generar ahora
          </button>
        </form>
      </div>

      {props.rosters.length === 0 ? (
        <p class="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-8 text-center text-sm text-slate-500">
          <Icon name="checklist" /> Todavía no hay roles generados.
        </p>
      ) : (
        <div class="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table class="w-full border-collapse text-sm">
            <thead>
              <tr class="border-b border-brand-800 bg-brand-700 text-left text-xs font-semibold tracking-wider text-white uppercase">
                <th class="px-4 py-3 whitespace-nowrap">Periodo</th>
                <th class="px-4 py-3 whitespace-nowrap">Estado</th>
                <th class="px-4 py-3 whitespace-nowrap">Creado</th>
                <th class="px-4 py-3 whitespace-nowrap">Publicado</th>
                <th class="px-4 py-3 text-right whitespace-nowrap print:hidden">Acciones</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              {props.rosters.map((roster) => (
                <tr class="transition-colors hover:bg-slate-50/70">
                  <td class="px-4 py-3 font-mono text-xs font-medium whitespace-nowrap text-slate-900">
                    {roster.periodStart} — {roster.periodEnd}
                  </td>
                  <td class="px-4 py-3 whitespace-nowrap">
                    <span
                      class={
                        roster.status === "published"
                          ? "inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200"
                          : "inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 ring-1 ring-slate-200"
                      }
                    >
                      <Icon name={roster.status === "published" ? "check-circle" : "pause-circle"} class="mr-1" />
                      {roster.status === "published" ? "Publicado" : "Borrador"}
                    </span>
                  </td>
                  <td class="px-4 py-3 font-mono text-xs text-slate-500">{CalendarDates.formatTimestamp(roster.createdAt)}</td>
                  <td class="px-4 py-3 font-mono text-xs text-slate-500">
                    {roster.publishedAt === null ? "—" : CalendarDates.formatTimestamp(roster.publishedAt)}
                  </td>
                  <td class="px-4 py-3 print:hidden">
                    <div class="flex items-center justify-end gap-1">
                      <a
                        href={`/admin/rosters/${roster.id}`}
                        class="inline-flex items-center rounded-lg px-2 py-1 text-sm font-medium text-brand-700 transition hover:bg-brand-50"
                      >
                        <Icon name="list-bulleted" /> Ver rol
                      </a>
                      <a
                        href={`/admin/calendar?rosterId=${roster.id}`}
                        class="inline-flex items-center rounded-lg px-2 py-1 text-sm font-medium text-slate-600 transition hover:bg-slate-100"
                      >
                        <Icon name="calendar-month" /> Calendario
                      </a>
                      <form
                        method="post"
                        action={`/admin/rosters/${roster.id}/delete`}
                        onsubmit="return confirm('¿Eliminar este rol? Se borrarán también sus reuniones y asignaciones.');"
                        class="inline-flex"
                      >
                        <button
                          type="submit"
                          title="Eliminar"
                          aria-label="Eliminar"
                          class="inline-flex items-center rounded-lg p-1.5 text-red-600 transition hover:bg-red-50"
                        >
                          <Icon name="trash" class="mr-0" />
                        </button>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Layout>
  );
}
