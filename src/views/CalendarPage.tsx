import type { HtmlEscapedString } from "hono/utils/html";
import type { MeetingView } from "../models/Meeting";
import type { Role } from "../models/Role";
import type { Roster } from "../models/Roster";
import { CalendarSection } from "./CalendarSection";
import { Icon } from "./Icon";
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
      <h2 class="mb-6 flex items-center text-2xl font-semibold tracking-tight text-slate-900">
        <Icon name="calendar-check" class="mr-3 text-brand-700" /> Calendario
      </h2>

      {props.rosters.length === 0 ? (
        <p class="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-8 text-center text-sm text-slate-500">
          <Icon name="information-circle" /> Todavía no hay ningún rol generado.{" "}
          <a
            href="/admin/rosters"
            class="font-medium text-brand-700 underline decoration-brand-200 underline-offset-2 hover:decoration-brand-600"
          >
            Ve a «Rol del periodo» para generar uno.
          </a>
        </p>
      ) : (
        <form
          method="get"
          action="/admin/calendar"
          class="mb-6 flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <label class="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
            Periodo
            <select
              name="rosterId"
              class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm transition focus:border-brand-600 focus:ring-2 focus:ring-brand-100 focus:outline-none"
            >
              {props.rosters.map((roster) => (
                <option value={roster.id} selected={props.selectedRoster?.id === roster.id}>
                  {roster.periodStart} — {roster.periodEnd} ({roster.status === "published" ? "publicado" : "borrador"})
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            class="inline-flex items-center justify-center rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-800"
          >
            <Icon name="calendar-month" /> Ver calendario
          </button>
        </form>
      )}

      {props.selectedRoster === null ? null : (
        <CalendarSection roster={props.selectedRoster} meetings={props.meetings} roles={props.roles} />
      )}
    </Layout>
  );
}
