import type { HtmlEscapedString } from "hono/utils/html";
import type { PersonWithRoles } from "../models/Person";

interface PeopleTableProps {
  people: PersonWithRoles[];
  assignmentCounts: Map<number, number>;
}

/** Tabla de personas con sus permisos y acciones. */
export function PeopleTable(props: PeopleTableProps): HtmlEscapedString | Promise<HtmlEscapedString> {
  if (props.people.length === 0) {
    return <p class="empty">Todavía no hay personas registradas.</p>;
  }

  return (
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Nombre</th>
            <th>Roles</th>
            <th>Estado</th>
            <th class="no-print">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {props.people.map((person) => {
            const assignmentCount = props.assignmentCounts.get(person.id) ?? 0;
            return (
              <tr>
                <td>{person.name}</td>
                <td>{person.roles.length === 0 ? "—" : person.roles.map((role) => role.label).join(", ")}</td>
                <td>
                  <span class={person.active ? "badge published" : "badge draft"}>
                    {person.active ? "Activa" : "Inactiva"}
                  </span>
                </td>
                <td class="actions no-print">
                  <a href={`/admin/people/${person.id}/edit`}>Editar</a>
                  <form method="post" action={`/admin/people/${person.id}/toggle`}>
                    <button type="submit" class="link">{person.active ? "Desactivar" : "Activar"}</button>
                  </form>
                  {assignmentCount === 0 ? (
                    <form
                      method="post"
                      action={`/admin/people/${person.id}/delete`}
                      onsubmit="return confirm('¿Borrar esta persona?');"
                    >
                      <button type="submit" class="link danger">
                        Borrar
                      </button>
                    </form>
                  ) : (
                    <span class="hint">Tiene {assignmentCount} asignaciones</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
