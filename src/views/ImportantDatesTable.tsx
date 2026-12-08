import type { HtmlEscapedString } from "hono/utils/html";
import { importantDateTypeLabels, type ImportantDate, type ImportantDateType } from "../models/ImportantDate";
import { CalendarDates } from "../services/CalendarDates";
import { Icon, type IconName } from "./Icon";

interface ImportantDatesTableProps {
  dates: ImportantDate[];
  effects: Map<number, string>;
  publishedWarnings: Set<number>;
}

const typeIcons: Record<ImportantDateType, IconName> = {
  regionalAssembly: "assembly-hall",
  circuitAssemblyWithBranch: "brother-sister",
  circuitAssemblyWithOverseer: "speaker",
  overseerVisit: "person-speech-balloon",
  memorial: "wine-bread",
};

/** Tabla de fechas importantes con su efecto y acciones. */
export function ImportantDatesTable(props: ImportantDatesTableProps): HtmlEscapedString | Promise<HtmlEscapedString> {
  if (props.dates.length === 0) {
    return (
      <p class="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-8 text-center text-sm text-slate-500">
        <Icon name="calendar-month" /> Todavía no hay fechas importantes.
      </p>
    );
  }

  return (
    <div class="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
      <table class="w-full border-collapse text-sm">
        <thead>
          <tr class="border-b border-brand-800 bg-brand-700 text-left text-xs font-semibold tracking-wider text-white uppercase">
            <th class="px-4 py-3 whitespace-nowrap">Tipo</th>
            <th class="px-4 py-3 whitespace-nowrap">Fechas</th>
            <th class="px-4 py-3">Nota</th>
            <th class="px-4 py-3">Efecto</th>
            <th class="px-4 py-3 text-right whitespace-nowrap print:hidden">Acciones</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          {props.dates.map((date) => (
            <tr class="align-top transition-colors hover:bg-slate-50/70">
              <td class="px-4 py-3 font-medium text-slate-900">
                <span class="inline-flex items-start">
                  <Icon name={typeIcons[date.type]} class="mt-0.5 mr-2 text-brand-700" />
                  {importantDateTypeLabels[date.type]}
                </span>
              </td>
              <td class="px-4 py-3 font-mono text-xs whitespace-nowrap text-slate-700">
                {date.startDate === date.endDate
                  ? CalendarDates.formatLong(date.startDate)
                  : `${CalendarDates.formatLong(date.startDate)} — ${CalendarDates.formatLong(date.endDate)}`}
              </td>
              <td class="px-4 py-3 text-slate-600">{date.note ?? "—"}</td>
              <td class="px-4 py-3 text-slate-600">
                {props.effects.get(date.id) ?? "—"}
                {props.publishedWarnings.has(date.id) ? (
                  <p class="mt-2 flex items-start rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                    <Icon name="exclamation-circle" class="mt-0.5 mr-2" />
                    Afecta a un rol publicado; aplícalo con la casilla al guardar o recalcúlalo desde «Rol del periodo».
                  </p>
                ) : null}
              </td>
              <td class="px-4 py-3 print:hidden">
                <div class="flex items-center justify-end gap-1">
                  <a
                    href={`/admin/important-dates/${date.id}/edit`}
                    class="inline-flex items-center rounded-lg px-2 py-1 text-sm font-medium text-brand-700 transition hover:bg-brand-50"
                  >
                    <Icon name="pencil" /> Editar
                  </a>
                  <form
                    method="post"
                    action={`/admin/important-dates/${date.id}/delete`}
                    onsubmit="return confirm('¿Eliminar esta fecha importante?');"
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
  );
}
