import type { HtmlEscapedString } from "hono/utils/html";
import type { Role } from "../models/Role";
import type { Roster } from "../models/Roster";
import type { RosterTableRow } from "../models/RosterTable";
import { CalendarDates } from "../services/CalendarDates";
import { Icon } from "./Icon";
import { Layout } from "./Layout";
import { MeetingTypeCell } from "./MeetingTypeCell";

interface RosterPageProps {
  roster: Roster;
  rows: RosterTableRow[];
  roles: Role[];
  congregationName: string;
  message?: string | null;
  error?: string | null;
}

/** Agrupa las filas del rol por mes, conservando su orden. */
function groupRowsByMonth(rows: RosterTableRow[]): Array<{ key: string; label: string; rows: RosterTableRow[] }> {
  const groups: Array<{ key: string; label: string; rows: RosterTableRow[] }> = [];

  for (const row of rows) {
    const key = row.date.slice(0, 7);
    const current = groups[groups.length - 1];
    if (current !== undefined && current.key === key) {
      current.rows.push(row);
      continue;
    }

    groups.push({ key, label: CalendarDates.formatMonthName(row.date).toUpperCase(), rows: [row] });
  }

  return groups;
}

/** Página imprimible del rol con columnas de roles y filas de fechas. */
export function RosterPage(props: RosterPageProps): HtmlEscapedString | Promise<HtmlEscapedString> {
  const periodLabel = CalendarDates.formatPeriodLabel(props.roster.periodStart, props.roster.periodEnd);
  const monthGroups = groupRowsByMonth(props.rows);

  return (
    <Layout title="Rol del periodo" active="rosters" message={props.message} error={props.error}>
      <div class="print-header">
        <p class="print-header-title">Programa de acomodadores, lectores y presidentes</p>
        <p class="print-header-congregation">Congregación {props.congregationName}</p>
        <p class="print-header-period print:hidden">{periodLabel}</p>
      </div>

      <div class="mb-6 flex flex-wrap items-start justify-between gap-4 print:mb-1">
        <div>
          <h2 class="roster-heading flex items-center text-2xl font-semibold tracking-tight text-slate-900">
            <Icon name="checklist" class="mr-3 text-brand-700" /> Rol de{" "}
            <span class="ml-1">{periodLabel}</span>
          </h2>
          <p class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 print:hidden">
            <span
              class={
                props.roster.status === "published"
                  ? "inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200"
                  : "inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 ring-1 ring-slate-200"
              }
            >
              <Icon name={props.roster.status === "published" ? "check-circle" : "pause-circle"} class="mr-1" />
              {props.roster.status === "published" ? "Publicado" : "Borrador"}
            </span>
            <span class="font-mono">Generado: {CalendarDates.formatTimestamp(props.roster.createdAt)}</span>
            {props.roster.publishedAt === null ? null : (
              <span class="font-mono">Publicado: {CalendarDates.formatTimestamp(props.roster.publishedAt)}</span>
            )}
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2 print:hidden">
          <button
            type="button"
            onclick="window.print()"
            class="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            <Icon name="printer" /> Imprimir
          </button>
          {props.roster.status === "draft" ? (
            <form
              method="post"
              action={`/admin/rosters/${props.roster.id}/publish`}
              onsubmit="return confirm('¿Publicar este rol? La API dejará de servir el rol publicado anterior.');"
            >
              <button
                type="submit"
                class="inline-flex items-center justify-center rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-800"
              >
                <Icon name="megaphone" /> Publicar
              </button>
            </form>
          ) : null}
          <form method="post" action={`/admin/rosters/${props.roster.id}/rotate-chairman`}>
            <button
              type="submit"
              class="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              <Icon name="arrows-circular" /> Rotar presidente
            </button>
          </form>
          <form
            method="post"
            action={`/admin/rosters/${props.roster.id}/recalculate`}
            onsubmit="return confirm('Se reemplazarán todas las asignaciones y los ajustes manuales de este rol. ¿Continuar?');"
          >
            <button
              type="submit"
              class="inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100"
            >
              <Icon name="arrows-loop" /> Recalcular
            </button>
          </form>
          <a
            href="/admin/rosters"
            class="inline-flex items-center rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100"
          >
            <Icon name="arrow-curved-left" /> Volver
          </a>
        </div>
      </div>

      {props.rows.length === 0 ? (
        <p class="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-8 text-center text-sm text-slate-500">
          Este rol no tiene reuniones.
        </p>
      ) : (
        <div class="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm print:overflow-visible print:rounded-none print:border-0 print:shadow-none">
          <table class="roster-table w-full border-collapse text-sm">
            <thead>
              <tr class="border-b border-brand-800 bg-brand-700 text-left text-xs font-semibold tracking-wider text-white uppercase">
                <th class="print-group-header" colspan={3}>
                  Reunión
                </th>
                <th class="sticky left-0 z-10 bg-brand-700 px-3 py-3 text-center whitespace-nowrap print:hidden">
                  Día
                </th>
                <th class="px-4 py-3 whitespace-nowrap print:hidden">Fecha</th>
                {props.roles.map((role) => (
                  <th class="px-4 py-3 whitespace-nowrap">{role.shortLabel || role.label}</th>
                ))}
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              {monthGroups.map((group) =>
                group.rows.map((row, rowIndex) => {
                  const assignmentsByRole = new Map(
                    row.assignments.map((assignment) => [assignment.roleId, assignment]),
                  );

                  return (
                    <tr class="group transition-colors hover:bg-slate-50/70">
                      {rowIndex === 0 ? (
                        <td rowspan={group.rows.length} class="month-column">
                          <span>{group.label}</span>
                        </td>
                      ) : null}
                      <MeetingTypeCell
                        code={row.meetingTypeCode}
                        label={row.meetingTypeLabel}
                        muted={row.suspended}
                        suspension={row.suspension}
                      />
                      <td
                        class="bg-white px-4 py-3 font-medium whitespace-nowrap text-slate-700 group-hover:bg-slate-50 print:bg-white"
                        title={CalendarDates.formatLong(row.date)}
                      >
                        <span class="print:hidden">{CalendarDates.formatShort(row.date)}</span>
                        <span class="hidden print:inline">{CalendarDates.formatDayShort(row.date)}</span>
                      </td>
                      {props.roles.map((role) => {
                        if (row.suspended) {
                          return <td class="px-4 py-3 text-slate-300">—</td>;
                        }

                        const assignment = assignmentsByRole.get(role.id);
                        if (assignment === undefined || row.excludedRoleIds.includes(role.id)) {
                          return <td class="px-4 py-3 text-slate-300">—</td>;
                        }

                        const editHref = `/admin/rosters/${props.roster.id}/assignments/${assignment.id}/edit`;
                        return assignment.personId === null ? (
                          <td class="px-4 py-3">
                            <a
                              href={editHref}
                              class="font-semibold text-red-600 underline decoration-red-300 decoration-dotted underline-offset-2 transition hover:text-red-700 hover:decoration-red-600"
                            >
                              Sin asignar
                            </a>
                          </td>
                        ) : (
                          <td class="px-4 py-3">
                            <a
                              href={editHref}
                              class="text-slate-900 underline decoration-slate-300 decoration-dotted underline-offset-2 transition hover:text-brand-700 hover:decoration-brand-600"
                            >
                              {assignment.personName}
                            </a>
                          </td>
                        );
                      })}
                    </tr>
                  );
                }),
              )}
            </tbody>
          </table>
        </div>
      )}

      <p class="mt-4 flex items-start text-xs text-slate-500 print:hidden">
        <Icon name="information-circle" class="mt-0.5 mr-2" />
        <span>
          Pulsa el nombre de una persona para cambiarla. Los huecos «Sin asignar» son roles requeridos sin candidato
          disponible. Las semanas atenuadas no tienen reunión por una fecha importante o porque se quitaron desde el{" "}
          <a
            href={`/admin/calendar?rosterId=${props.roster.id}`}
            class="font-medium text-brand-700 underline decoration-brand-200 underline-offset-2 hover:decoration-brand-600"
          >
            calendario
          </a>
          .
        </span>
      </p>
    </Layout>
  );
}
