import type { HtmlEscapedString } from "hono/utils/html";
import type { PersonWithRoles } from "../models/Person";
import type { Role } from "../models/Role";

interface PersonFormProps {
  roles: Role[];
  editing: PersonWithRoles | null;
}

/** Formulario para crear o editar una persona con sus roles. */
export function PersonForm(props: PersonFormProps): HtmlEscapedString | Promise<HtmlEscapedString> {
  const editing = props.editing;
  const action = editing === null ? "/admin/people" : `/admin/people/${editing.id}`;

  return (
    <form method="post" action={action} class="panel-form">
      <h3>{editing === null ? "Nueva persona" : `Editar a ${editing.name}`}</h3>
      <label>
        Nombre
        <input type="text" name="name" value={editing?.name ?? ""} required maxLength={120} />
      </label>
      {editing === null ? null : (
        <label class="inline">
          <input type="checkbox" name="active" checked={editing.active} />
          Activa
        </label>
      )}
      <fieldset>
        <legend>Roles que puede cubrir</legend>
        {props.roles.map((role) => (
          <label class="inline">
            <input
              type="checkbox"
              name="roleIds"
              value={role.id}
              checked={editing?.roleIds.includes(role.id) ?? false}
            />
            {role.label}
          </label>
        ))}
      </fieldset>
      <div class="actions">
        <button type="submit">{editing === null ? "Crear persona" : "Guardar cambios"}</button>
        {editing === null ? null : <a href="/admin/people">Cancelar</a>}
      </div>
    </form>
  );
}
