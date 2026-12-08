import type { HtmlEscapedString } from "hono/utils/html";
import type { MeetingView } from "../models/Meeting";
import type { Role } from "../models/Role";
import type { Roster } from "../models/Roster";
import { CalendarDates } from "../services/CalendarDates";
import { Icon } from "./Icon";

interface CalendarSectionProps {
  roster: Roster;
  meetings: MeetingView[];
  roles: Role[];
}

/** Sección recargable del calendario con las reuniones y sus ajustes manuales. */
export function CalendarSection(props: CalendarSectionProps): HtmlEscapedString | Promise<HtmlEscapedString> {
  const rolesById = new Map(props.roles.map((role) => [role.id, role]));
  const confirmMessage =
    props.roster.status === "published"
      ? "Este rol está publicado. El cambio afectará al rol que consulta la API. ¿Continuar?"
      : undefined;

  return (
    <div id="calendar">
      <p class="mb-5 inline-flex items-center rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm">
        <Icon name="calendar-month" class="mr-2 text-brand-700" />
        Periodo del <span class="mx-1 font-mono">{CalendarDates.formatLong(props.roster.periodStart)}</span> al{" "}
        <span class="ml-1 font-mono">{CalendarDates.formatLong(props.roster.periodEnd)}</span>
      </p>

      {props.meetings.length === 0 ? (
        <p class="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-8 text-center text-sm text-slate-500">
          Este rol no tiene reuniones.
        </p>
      ) : (
        <div class="flex flex-col gap-4">
          {props.meetings.map((meeting) => {
            const availableRoles = meeting.assignments.filter(
              (assignment) => !meeting.excludedRoleIds.includes(assignment.roleId),
            );

            return (
              <article class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <header class="flex flex-wrap items-center justify-between gap-3">
                  <div class="flex flex-wrap items-center gap-2">
                    <strong class="font-mono text-sm font-semibold text-slate-900">
                      {CalendarDates.formatLong(meeting.date)}
                    </strong>
                    <span class="inline-flex items-center rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-800">
                      <Icon name="clock" class="mr-1" />
                      {meeting.meetingTypeLabel}
                    </span>
                  </div>
                  <form
                    method="post"
                    action={`/admin/calendar/meetings/${meeting.id}/delete`}
                    hx-post={`/admin/calendar/meetings/${meeting.id}/delete`}
                    hx-target="#calendar"
                    hx-swap="outerHTML"
                    hx-confirm={confirmMessage}
                  >
                    <button
                      type="submit"
                      class="inline-flex items-center rounded-lg px-2.5 py-1.5 text-sm font-medium text-red-600 transition hover:bg-red-50"
                    >
                      <Icon name="calendar-x" /> Quitar reunión
                    </button>
                  </form>
                </header>

                <ul class="mt-4 flex flex-wrap gap-2">
                  {meeting.assignments.map((assignment) => (
                    <li class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs">
                      <span class="font-medium text-slate-500">{assignment.roleLabel}:</span>
                      {assignment.personName === null ? (
                        <span class="font-semibold text-red-600">Sin asignar</span>
                      ) : (
                        <span class="font-medium text-slate-800">{assignment.personName}</span>
                      )}
                    </li>
                  ))}
                  {meeting.excludedRoleIds.map((roleId) => (
                    <li class="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-2.5 py-1 text-xs">
                      <span class="font-medium text-slate-400 line-through">{rolesById.get(roleId)?.label ?? "Rol"}:</span>
                      <span class="font-medium text-slate-400">excluido</span>
                    </li>
                  ))}
                </ul>

                {availableRoles.length === 0 ? null : (
                  <form
                    method="post"
                    action={`/admin/calendar/meetings/${meeting.id}/exclusions`}
                    hx-post={`/admin/calendar/meetings/${meeting.id}/exclusions`}
                    hx-target="#calendar"
                    hx-swap="outerHTML"
                    hx-confirm={confirmMessage}
                    class="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4"
                  >
                    <select
                      name="roleId"
                      class="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 shadow-sm transition focus:border-brand-600 focus:ring-2 focus:ring-brand-100 focus:outline-none"
                    >
                      {availableRoles.map((assignment) => (
                        <option value={assignment.roleId}>{assignment.roleLabel}</option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      class="inline-flex items-center rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100"
                    >
                      <Icon name="x-circle" /> Excluir rol
                    </button>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
