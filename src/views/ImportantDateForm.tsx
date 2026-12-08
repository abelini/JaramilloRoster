import type { HtmlEscapedString } from "hono/utils/html";
import {
  importantDateTypeLabels,
  importantDateTypes,
  type ImportantDate,
  type ImportantDateType,
} from "../models/ImportantDate";
import { ImportantDateRules } from "../services/ImportantDateRules";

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

  return (
    <form method="post" action={action} class="panel-form">
      <h3>{editing === null ? "Nueva fecha importante" : "Editar fecha importante"}</h3>
      <label>
        Tipo
        <select name="type" onchange={toggleEndDateScript}>
          {importantDateTypes.map((type) => (
            <option value={type} selected={selectedType === type}>
              {importantDateTypeLabels[type]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Fecha
        <input type="date" name="startDate" value={editing?.startDate ?? ""} required />
      </label>
      <label id="importantDateEndDate" hidden={singleDay}>
        Fecha de fin
        <input
          type="date"
          name="endDate"
          id="importantDateEndDateInput"
          value={singleDay ? "" : (editing?.endDate ?? "")}
          disabled={singleDay}
        />
      </label>
      <label>
        Nota
        <textarea name="note" rows={2} maxLength={300}>
          {editing?.note ?? ""}
        </textarea>
      </label>
      <label class="inline">
        <input type="checkbox" name="recalculatePublished" />
        Recalcular también los roles publicados afectados (reemplaza sus asignaciones)
      </label>
      <div class="actions">
        <button type="submit">{editing === null ? "Añadir fecha" : "Guardar cambios"}</button>
        {editing === null ? null : <a href="/admin/important-dates">Cancelar</a>}
      </div>
    </form>
  );
}
