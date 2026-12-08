import type { HtmlEscapedString } from "hono/utils/html";
import {
  importantDateTypeLabels,
  importantDateTypes,
  type ImportantDate,
  type ImportantDateType,
} from "../models/ImportantDate";
import { ImportantDateRules } from "../services/ImportantDateRules";
import { Icon } from "./Icon";

interface ImportantDateFormProps {
  editing: ImportantDate | null;
}

/** Alterna la fecha de fin según el tipo elegido. */
const singleDayTypes = importantDateTypes.filter((type) => ImportantDateRules.isSingleDay(type));
const toggleEndDateScript =
  `var singleDay = ${JSON.stringify(singleDayTypes)}.indexOf(this.value) !== -1;` +
  "document.getElementById('importantDateEndDate').hidden = singleDay;" +
  "document.getElementById('importantDateEndDateInput').disabled = singleDay;";

/** Formulario para crear o editar una fecha importante. */
export function ImportantDateForm(props: ImportantDateFormProps): HtmlEscapedString | Promise<HtmlEscapedString> {
  const editing = props.editing;
  const action = editing === null ? "/admin/important-dates" : `/admin/important-dates/${editing.id}`;
  const selectedType: ImportantDateType = editing?.type ?? "regionalAssembly";
  const singleDay = ImportantDateRules.isSingleDay(selectedType);

  const fieldClass =
    "block w-full max-w-md rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm transition focus:border-brand-600 focus:ring-2 focus:ring-brand-100 focus:outline-none";

  return (
    <form
      method="post"
      action={action}
      class="mt-8 flex w-full max-w-3xl flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm print:hidden"
    >
      <h3 class="flex items-center text-base font-semibold text-slate-900">
        <Icon name={editing === null ? "calendar-plus" : "calendar-day"} class="mr-2 text-brand-700" />
        {editing === null ? "Nueva fecha importante" : "Editar fecha importante"}
      </h3>

      <label class="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
        Tipo
        <select name="type" onchange={toggleEndDateScript} class={fieldClass}>
          {importantDateTypes.map((type) => (
            <option value={type} selected={selectedType === type}>
              {importantDateTypeLabels[type]}
            </option>
          ))}
        </select>
      </label>

      <label class="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
        Fecha
        <input type="date" name="startDate" value={editing?.startDate ?? ""} required class={fieldClass} />
      </label>

      <label
        id="importantDateEndDate"
        hidden={singleDay}
        class="flex flex-col gap-1.5 text-sm font-medium text-slate-700"
      >
        Fecha de fin
        <input
          type="date"
          name="endDate"
          id="importantDateEndDateInput"
          value={singleDay ? "" : (editing?.endDate ?? "")}
          disabled={singleDay}
          class={fieldClass}
        />
      </label>

      <label class="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
        Nota
        <textarea name="note" rows={3} maxLength={300} class={fieldClass}>
          {editing?.note ?? ""}
        </textarea>
      </label>

      <label class="inline-flex items-start gap-2 text-sm text-slate-600">
        <input type="checkbox" name="recalculatePublished" class="mt-0.5 size-4 accent-brand-700" />
        Recalcular también los roles publicados afectados (reemplaza sus asignaciones)
      </label>

      <div class="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          class="inline-flex items-center justify-center rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-800"
        >
          <Icon name={editing === null ? "calendar-plus" : "floppy-disk"} />
          {editing === null ? "Añadir fecha" : "Guardar cambios"}
        </button>
        {editing === null ? null : (
          <a
            href="/admin/important-dates"
            class="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            <Icon name="xmark" /> Cancelar
          </a>
        )}
      </div>
    </form>
  );
}
