import type { HtmlEscapedString } from "hono/utils/html";
import type { MeetingView } from "../models/Meeting";
import type { Role } from "../models/Role";
import type { Roster } from "../models/Roster";
import { CalendarDates } from "../services/CalendarDates";
import { Layout } from "./Layout";

interface RosterPageProps {
  roster: Roster;
  meetings: MeetingView[];
  roles: Role[];
  message?: string | null;
  error?: string | null;
}

/** Página imprimible del rol con columnas de roles y filas de fechas. */
export function RosterPage(props: RosterPageProps): HtmlEscapedString | Promise<HtmlEscapedString> {
  return (
    <Layout title="Rol del periodo" active="rosters" message={props.message} error={props.error}>
      <div class="roster-heading">
        <div>
          <h2>
            Rol del {props.roster.periodStart} al {props.roster.periodEnd}
          </h2>
          <p class="hint">
            Estado: {props.roster.status === "published" ? "publicado" : "borrador"} · Generado: {props.roster.createdAt}
            {props.roster.publishedAt === null ? "" : ` · Publicado: ${props.roster.publishedAt}`}
          </p>
        </div>
        <div class="roster-actions no-print">
          <button type="button" class="secondary" onclick="window.print()">
            Imprimir
          </button>
          {props.roster.status === "draft" ? (
            <form
              method="post"
              action={`/admin/rosters/${props.roster.id}/publish`}
              onsubmit="return confirm('¿Publicar este rol? La API dejará de servir el rol publicado anterior.');"
            >
              <button type="submit">Publicar</button>
            </form>
          ) : null}
          <form
            method="post"
            action={`/admin/rosters/${props.roster.id}/recalculate`}
            onsubmit="return confirm('Se reemplazarán todas las asignaciones y los ajustes manuales de este rol. ¿Continuar?');"
          >
            <button type="submit" class="link">
              Recalcular
            </button>
          </form>
          <a href="/admin/rosters">Volver</a>
        </div>
      </div>

      {props.meetings.length === 0 ? (
        <p class="empty">Este rol no tiene reuniones.</p>
      ) : (
        <div class="table-wrap">
          <table class="roster-table">
            <thead>
              <tr>
                <th>Fecha</th>
                {props.roles.map((role) => (
                  <th>{role.shortLabel || role.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {props.meetings.map((meeting) => {
                const assignmentsByRole = new Map(
                  meeting.assignments.map((assignment) => [assignment.roleId, assignment]),
                );

                return (
                  <tr>
                    <td>{CalendarDates.formatLong(meeting.date)}</td>
                    {props.roles.map((role) => {
                      const assignment = assignmentsByRole.get(role.id);
                      if (assignment === undefined) {
                        return <td class="muted">—</td>;
                      }
                      if (meeting.excludedRoleIds.includes(role.id)) {
                        return <td class="muted">—</td>;
                      }

                      const editHref = `/admin/rosters/${props.roster.id}/assignments/${assignment.id}/edit`;
                      return assignment.personId === null ? (
                        <td class="unassigned">
                          <a class="assignment-link" href={editHref}>
                            Sin asignar
                          </a>
                        </td>
                      ) : (
                        <td>
                          <a class="assignment-link" href={editHref}>
                            {assignment.personName}
                          </a>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <p class="hint no-print">
        Pulsa el nombre de una persona para cambiarla. Los huecos «Sin asignar» son roles requeridos sin candidato
        disponible. También puedes excluir un rol o quitar una reunión desde el{" "}
        <a href={`/admin/calendar?rosterId=${props.roster.id}`}>calendario</a>.
      </p>
    </Layout>
  );
}
