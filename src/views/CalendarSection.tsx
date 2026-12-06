import type { HtmlEscapedString } from "hono/utils/html";
import type { MeetingView } from "../models/Meeting";
import type { Role } from "../models/Role";
import type { Roster } from "../models/Roster";
import { CalendarDates } from "../services/CalendarDates";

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
      <p class="period-info">
        Periodo del {CalendarDates.formatLong(props.roster.periodStart)} al{" "}
        {CalendarDates.formatLong(props.roster.periodEnd)}
      </p>

      {props.meetings.length === 0 ? (
        <p class="empty">Este rol no tiene reuniones.</p>
      ) : (
        <div class="meeting-list">
          {props.meetings.map((meeting) => {
            const availableRoles = meeting.assignments.filter(
              (assignment) => !meeting.excludedRoleIds.includes(assignment.roleId),
            );

            return (
              <article class="meeting">
                <header>
                  <div>
                    <strong>{CalendarDates.formatLong(meeting.date)}</strong>
                    <span class="hint"> · {meeting.meetingTypeLabel}</span>
                  </div>
                  <form
                    method="post"
                    action={`/admin/calendar/meetings/${meeting.id}/delete`}
                    hx-post={`/admin/calendar/meetings/${meeting.id}/delete`}
                    hx-target="#calendar"
                    hx-swap="outerHTML"
                    hx-confirm={confirmMessage}
                  >
                    <button type="submit" class="link danger">
                      Quitar reunión
                    </button>
                  </form>
                </header>

                <ul class="roles">
                  {meeting.assignments.map((assignment) => (
                    <li>
                      <span class="role-label">{assignment.roleLabel}:</span>{" "}
                      {assignment.personName === null ? (
                        <span class="unassigned">Sin asignar</span>
                      ) : (
                        assignment.personName
                      )}
                    </li>
                  ))}
                  {meeting.excludedRoleIds.map((roleId) => (
                    <li class="excluded">
                      <span class="role-label">{rolesById.get(roleId)?.label ?? "Rol"}:</span> excluido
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
                    class="inline-form"
                  >
                    <select name="roleId">
                      {availableRoles.map((assignment) => (
                        <option value={assignment.roleId}>{assignment.roleLabel}</option>
                      ))}
                    </select>
                    <button type="submit">Excluir rol</button>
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
