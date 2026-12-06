import type { HtmlEscapedString } from "hono/utils/html";
import type { MeetingView } from "../models/Meeting";
import type { Role } from "../models/Role";
import type { Roster } from "../models/Roster";
import { CalendarSection } from "./CalendarSection";
import { Layout } from "./Layout";

interface CalendarPageProps {
  rosters: Roster[];
  selectedRoster: Roster | null;
  meetings: MeetingView[];
  roles: Role[];
  message?: string | null;
  error?: string | null;
}

/** Página de calendario con el selector de rol y los ajustes manuales. */
export function CalendarPage(props: CalendarPageProps): HtmlEscapedString | Promise<HtmlEscapedString> {
  return (
    <Layout title="Calendario" active="calendar" message={props.message} error={props.error}>
      <h2>Calendario</h2>

      {props.rosters.length === 0 ? (
        <p class="empty">
          Todavía no hay ningún rol generado. <a href="/admin/rosters">Ve a «Rol del periodo» para generar uno.</a>
        </p>
      ) : (
        <form method="get" action="/admin/calendar" class="inline-form no-print">
          <label>
            Periodo
            <select name="rosterId">
              {props.rosters.map((roster) => (
                <option value={roster.id} selected={props.selectedRoster?.id === roster.id}>
                  {roster.periodStart} — {roster.periodEnd} ({roster.status === "published" ? "publicado" : "borrador"})
                </option>
              ))}
            </select>
          </label>
          <button type="submit">Ver calendario</button>
        </form>
      )}

      {props.selectedRoster === null ? null : (
        <CalendarSection roster={props.selectedRoster} meetings={props.meetings} roles={props.roles} />
      )}
    </Layout>
  );
}
