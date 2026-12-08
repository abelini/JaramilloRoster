import type { HtmlEscapedString } from "hono/utils/html";
import type { PersonWithRoles } from "../models/Person";
import { Icon } from "./Icon";

interface PeopleTableProps {
  people: PersonWithRoles[];
  assignmentCounts: Map<number, number>;
}

/** Tabla de personas con sus permisos y acciones. */
export function PeopleTable(props: PeopleTableProps): HtmlEscapedString | Promise<HtmlEscapedString> {
  if (props.people.length === 0) {
    return (
      <p class="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-8 text-center text-sm text-slate-500">
        <Icon name="persons" /> Todavía no hay personas registradas.
      </p>
    );
  }

  return (
    <div class="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
      <table class="w-full border-collapse text-sm">
        <thead>
          <tr class="border-b border-brand-800 bg-brand-700 text-left text-xs font-semibold tracking-wider text-white uppercase">
            <th class="px-4 py-3 whitespace-nowrap">Nombre</th>
            <th class="px-4 py-3">Roles</th>
            <th class="px-4 py-3 whitespace-nowrap">Estado</th>
            <th class="px-4 py-3 text-right whitespace-nowrap print:hidden">Acciones</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          {props.people.map((person) => {
            const assignmentCount = props.assignmentCounts.get(person.id) ?? 0;
            return (
              <tr class="align-top transition-colors hover:bg-slate-50/70">
                <td class="px-4 py-3 font-medium whitespace-nowrap text-slate-900">{person.name}</td>
                <td class="px-4 py-3 text-slate-600">
                  {person.roles.length === 0 ? (
                    <span class="text-slate-400">—</span>
                  ) : (
                    person.roles.map((role) => role.label).join(", ")
                  )}
                </td>
                <td class="px-4 py-3 whitespace-nowrap">
                  <span
                    class={
                      person.active
                        ? "inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200"
                        : "inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 ring-1 ring-slate-200"
                    }
                  >
                    <Icon name={person.active ? "check-circle" : "pause-circle"} class="mr-1" />
                    {person.active ? "Activa" : "Inactiva"}
                  </span>
                </td>
                <td class="px-4 py-3 print:hidden">
                  <div class="flex items-center justify-end gap-1">
                    <a
                      href={`/admin/people/${person.id}/edit`}
                      class="inline-flex items-center rounded-lg px-2 py-1 text-sm font-medium text-brand-700 transition hover:bg-brand-50"
                    >
                      <Icon name="pencil" /> Editar
                    </a>
                    <form method="post" action={`/admin/people/${person.id}/toggle`} class="inline-flex">
                      <button
                        type="submit"
                        title={person.active ? "Desactivar" : "Activar"}
                        aria-label={person.active ? "Desactivar" : "Activar"}
                        class="inline-flex items-center rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                      >
                        <Icon name={person.active ? "x-circle" : "check-circle"} class="mr-0" />
                      </button>
                    </form>
                    {assignmentCount === 0 ? (
                      <form
                        method="post"
                        action={`/admin/people/${person.id}/delete`}
                        onsubmit="return confirm('¿Borrar esta persona?');"
                        class="inline-flex"
                      >
                        <button
                          type="submit"
                          title="Borrar"
                          aria-label="Borrar"
                          class="inline-flex items-center rounded-lg p-1.5 text-red-600 transition hover:bg-red-50"
                        >
                          <Icon name="trash" class="mr-0" />
                        </button>
                      </form>
                    ) : (
                      <span class="inline-flex items-center text-xs font-medium text-slate-400">
                        <Icon name="information-circle" class="mr-1" /> {assignmentCount} asignaciones
                      </span>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
