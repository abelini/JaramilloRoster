import type { HtmlEscapedString } from "hono/utils/html";
import type { PeriodRange } from "../models/Period";
import type { Roster } from "../models/Roster";
import { CalendarDates } from "../services/CalendarDates";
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
      <h2>Rol del periodo</h2>

      <div class="panel-form no-print">
        <p>
          Siguiente periodo a generar: <strong>{CalendarDates.formatLong(props.nextPeriod.startDate)}</strong> al{" "}
          <strong>{CalendarDates.formatLong(props.nextPeriod.endDate)}</strong>.
        </p>
        <form method="post" action="/admin/rosters/generate">
          <button type="submit">Generar ahora</button>
        </form>
      </div>

      {props.rosters.length === 0 ? (
        <p class="empty">Todavía no hay roles generados.</p>
      ) : (
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Periodo</th>
                <th>Estado</th>
                <th>Creado</th>
                <th>Publicado</th>
                <th class="no-print">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {props.rosters.map((roster) => (
                <tr>
                  <td>
                    {roster.periodStart} — {roster.periodEnd}
                  </td>
                  <td>
                    <span class={roster.status === "published" ? "badge published" : "badge draft"}>
                      {roster.status === "published" ? "Publicado" : "Borrador"}
                    </span>
                  </td>
                  <td>{roster.createdAt}</td>
                  <td>{roster.publishedAt ?? "—"}</td>
                  <td class="actions no-print">
                    <a href={`/admin/rosters/${roster.id}`}>Ver rol</a>
                    <a href={`/admin/calendar?rosterId=${roster.id}`}>Calendario</a>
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
