import type { HtmlEscapedString } from "hono/utils/html";
import type { AssignmentEditData } from "../models/AssignmentEdit";
import { CalendarDates } from "../services/CalendarDates";
import { Layout } from "./Layout";

interface AssignmentEditPageProps {
  data: AssignmentEditData;
  message?: string | null;
  error?: string | null;
}

/** Página para cambiar manualmente la persona que cubre una asignación. */
export function AssignmentEditPage(props: AssignmentEditPageProps): HtmlEscapedString | Promise<HtmlEscapedString> {
  const detail = props.data.detail;
  const rosterHref = `/admin/rosters/${detail.rosterId}`;
  const confirmScript =
    detail.rosterStatus === "published"
      ? "return confirm('Este rol está publicado: el cambio se sirve de inmediato en la API. ¿Continuar?');"
      : undefined;

  return (
    <Layout title="Cambiar asignación" active="rosters" message={props.message} error={props.error}>
      <div class="roster-heading">
        <div>
          <h2>Cambiar asignación</h2>
          <p class="hint">
            {CalendarDates.formatLong(detail.date)} · {detail.meetingTypeLabel} · {detail.roleLabel}
          </p>
        </div>
        <div class="roster-actions no-print">
          <a href={rosterHref}>Volver al rol</a>
        </div>
      </div>

      <p class="period-info">
        Asignada actualmente: <strong>{detail.personName ?? "sin asignar"}</strong> · Rol{" "}
        {detail.rosterStatus === "published" ? "publicado" : "en borrador"}
      </p>

      <form
        method="post"
        action={`${rosterHref}/assignments/${detail.id}`}
        class="panel-form"
        onsubmit={confirmScript}
      >
        <h3>Persona que cubre el puesto</h3>
        <label>
          Persona
          <select name="personId">
            <option value="" selected={detail.personId === null}>
              Sin asignar (dejar el hueco)
            </option>
            {props.data.candidates.map((candidate) => {
              const current = candidate.id === detail.personId;
              const available = candidate.canTakeRole && !candidate.busyOnDate;
              const reason = !candidate.canTakeRole
                ? "sin permiso para el rol"
                : candidate.busyOnDate
                  ? "ya tiene asignación ese día"
                  : `${candidate.assignmentCount} asignaciones`;

              return (
                <option value={candidate.id} selected={current} disabled={!available && !current}>
                  {candidate.name} — {reason}
                </option>
              );
            })}
          </select>
        </label>
        <p class="hint">
          Solo se ofrecen personas activas, habilitadas para el rol y sin otra asignación ese día.
        </p>
        <div class="actions">
          <button type="submit">Guardar cambio</button>
          <a href={rosterHref}>Cancelar</a>
        </div>
      </form>

      <h3>Personas activas</h3>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Persona</th>
              <th>Permiso para el rol</th>
              <th>Ese día</th>
              <th>Asignaciones registradas</th>
            </tr>
          </thead>
          <tbody>
            {props.data.candidates.map((candidate) => (
              <tr class={candidate.id === detail.personId ? "is-current" : undefined}>
                <td>{candidate.name}</td>
                <td>{candidate.canTakeRole ? "Sí" : <span class="muted">No</span>}</td>
                <td>
                  {candidate.busyOnDate ? <span class="unassigned">Ocupada</span> : <span class="muted">Libre</span>}
                </td>
                <td>{candidate.assignmentCount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Layout>
  );
}
