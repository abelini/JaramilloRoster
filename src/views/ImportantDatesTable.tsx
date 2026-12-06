import type { HtmlEscapedString } from "hono/utils/html";
import { importantDateTypeLabels, type ImportantDate } from "../models/ImportantDate";
import { CalendarDates } from "../services/CalendarDates";

interface ImportantDatesTableProps {
  dates: ImportantDate[];
  effects: Map<number, string>;
  publishedWarnings: Set<number>;
}

/** Tabla de fechas importantes con su efecto y acciones. */
export function ImportantDatesTable(props: ImportantDatesTableProps): HtmlEscapedString | Promise<HtmlEscapedString> {
  if (props.dates.length === 0) {
    return <p class="empty">Todavía no hay fechas importantes.</p>;
  }

  return (
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Tipo</th>
            <th>Fechas</th>
            <th>Nota</th>
            <th>Efecto</th>
            <th class="no-print">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {props.dates.map((date) => (
            <tr>
              <td>{importantDateTypeLabels[date.type]}</td>
              <td>
                {date.startDate === date.endDate
                  ? CalendarDates.formatLong(date.startDate)
                  : `${CalendarDates.formatLong(date.startDate)} — ${CalendarDates.formatLong(date.endDate)}`}
              </td>
              <td>{date.note ?? "—"}</td>
              <td>
                {props.effects.get(date.id) ?? "—"}
                {props.publishedWarnings.has(date.id) ? (
                  <p class="hint">
                    Afecta a un rol publicado; aplícalo con la casilla al guardar o recalcúlalo desde «Rol del periodo».
                  </p>
                ) : null}
              </td>
              <td class="actions no-print">
                <a href={`/admin/important-dates/${date.id}/edit`}>Editar</a>
                <form
                  method="post"
                  action={`/admin/important-dates/${date.id}/delete`}
                  onsubmit="return confirm('¿Eliminar esta fecha importante?');"
                >
                  <button type="submit" class="link danger">
                    Eliminar
                  </button>
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
