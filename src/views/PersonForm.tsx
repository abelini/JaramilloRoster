import type { HtmlEscapedString } from "hono/utils/html";
import type { PersonWithRoles } from "../models/Person";
import type { Role } from "../models/Role";
import { Icon } from "./Icon";

interface PersonFormProps {
  roles: Role[];
  editing: PersonWithRoles | null;
}

/** Formulario para crear o editar una persona con sus roles. */
export function PersonForm(props: PersonFormProps): HtmlEscapedString | Promise<HtmlEscapedString> {
  const editing = props.editing;
  const action = editing === null ? "/admin/people" : `/admin/people/${editing.id}`;

  return (
    <form
      method="post"
      action={action}
      class="mt-8 flex w-full max-w-3xl flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm print:hidden"
    >
      <h3 class="flex items-center text-base font-semibold text-slate-900">
        <Icon name={editing === null ? "person-plus" : "pencil"} class="mr-2 text-brand-700" />
        {editing === null ? "Nueva persona" : `Editar a ${editing.name}`}
      </h3>

      <label class="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
        Nombre
        <input
          type="text"
          name="name"
          value={editing?.name ?? ""}
          required
          maxLength={120}
          class="block w-full max-w-md rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm transition focus:border-brand-600 focus:ring-2 focus:ring-brand-100 focus:outline-none"
        />
      </label>

      {editing === null ? null : (
        <label class="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
          <input type="checkbox" name="active" checked={editing.active} class="size-4 accent-brand-700" />
          Activa
        </label>
      )}

      <fieldset class="flex flex-wrap gap-x-5 gap-y-2 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
        <legend class="px-1 text-xs font-semibold tracking-wider text-slate-500 uppercase">
          Roles que puede cubrir
        </legend>
        {props.roles.map((role) => (
          <label class="inline-flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              name="roleIds"
              value={role.id}
              checked={editing?.roleIds.includes(role.id) ?? false}
              class="size-4 accent-brand-700"
            />
            {role.label}
          </label>
        ))}
      </fieldset>

      <div class="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          class="inline-flex items-center justify-center rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-800"
        >
          <Icon name={editing === null ? "person-plus" : "floppy-disk"} />
          {editing === null ? "Crear persona" : "Guardar cambios"}
        </button>
        {editing === null ? null : (
          <a
            href="/admin/people"
            class="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            <Icon name="x-circle" /> Cancelar
          </a>
        )}
      </div>
    </form>
  );
}
