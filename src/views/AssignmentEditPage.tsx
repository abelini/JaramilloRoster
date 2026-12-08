import type { HtmlEscapedString } from "hono/utils/html";
import type { AssignmentEditData } from "../models/AssignmentEdit";
import { CalendarDates } from "../services/CalendarDates";
import { Icon } from "./Icon";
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
      <div class="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 class="flex items-center text-2xl font-semibold tracking-tight text-slate-900">
            <Icon name="pencil" class="mr-3 text-brand-700" /> Cambiar asignación
          </h2>
          <p class="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
            <span class="font-mono">{CalendarDates.formatLong(detail.date)}</span>
            <span class="text-slate-300">·</span>
            <span>{detail.meetingTypeLabel}</span>
            <span class="text-slate-300">·</span>
            <span class="font-medium text-slate-700">{detail.roleLabel}</span>
          </p>
        </div>
        <a
          href={rosterHref}
          class="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50"
        >
          <Icon name="arrow-curved-left" /> Volver al rol
        </a>
      </div>

      <p class="mb-6 inline-flex flex-wrap items-center gap-x-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-600 shadow-sm">
        <Icon name="check-circle" class="text-brand-700" />
        Asignada actualmente:
        <strong class="font-semibold text-slate-900">{detail.personName ?? "sin asignar"}</strong>
        <span class="text-slate-300">·</span>
        <span
          class={
            detail.rosterStatus === "published"
              ? "inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200"
              : "inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 ring-1 ring-slate-200"
          }
        >
          Rol {detail.rosterStatus === "published" ? "publicado" : "en borrador"}
        </span>
      </p>

      <form
        method="post"
        action={`${rosterHref}/assignments/${detail.id}`}
        onsubmit={confirmScript}
        class="flex w-full max-w-3xl flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <h3 class="flex items-center text-base font-semibold text-slate-900">
          <Icon name="check-circle" class="mr-2 text-brand-700" /> Persona que cubre el puesto
        </h3>

        <label class="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
          Persona
          <select
            name="personId"
            class="block w-full max-w-md rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm transition focus:border-brand-600 focus:ring-2 focus:ring-brand-100 focus:outline-none"
          >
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

        <p class="flex items-start rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
          <Icon name="information-circle" class="mt-0.5 mr-2" />
          Solo se ofrecen personas activas, habilitadas para el rol y sin otra asignación ese día.
        </p>

        <div class="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            class="inline-flex items-center justify-center rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-800"
          >
            <Icon name="floppy-disk" /> Guardar cambio
          </button>
          <a
            href={rosterHref}
            class="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            <Icon name="x-circle" /> Cancelar
          </a>
        </div>
      </form>

      <h3 class="mt-8 mb-3 flex items-center text-base font-semibold text-slate-900">
        <Icon name="persons" class="mr-2 text-brand-700" /> Personas activas
      </h3>

      <div class="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table class="w-full border-collapse text-sm">
          <thead>
            <tr class="border-b border-brand-800 bg-brand-700 text-left text-xs font-semibold tracking-wider text-white uppercase">
              <th class="px-4 py-3 whitespace-nowrap">Persona</th>
              <th class="px-4 py-3 whitespace-nowrap">Permiso para el rol</th>
              <th class="px-4 py-3 whitespace-nowrap">Ese día</th>
              <th class="px-4 py-3 whitespace-nowrap">Asignaciones registradas</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            {props.data.candidates.map((candidate) => (
              <tr
                class={
                  candidate.id === detail.personId
                    ? "bg-brand-50/60 transition-colors"
                    : "transition-colors hover:bg-slate-50/70"
                }
              >
                <td class="px-4 py-3 font-medium text-slate-900">{candidate.name}</td>
                <td class="px-4 py-3">
                  {candidate.canTakeRole ? (
                    <span class="inline-flex items-center font-medium text-emerald-700">
                      <Icon name="check-circle" class="mr-1.5" /> Sí
                    </span>
                  ) : (
                    <span class="inline-flex items-center text-slate-400">
                      <Icon name="x-circle" class="mr-1.5" /> No
                    </span>
                  )}
                </td>
                <td class="px-4 py-3">
                  {candidate.busyOnDate ? (
                    <span class="inline-flex items-center font-semibold text-red-600">
                      <Icon name="lock" class="mr-1.5" /> Ocupada
                    </span>
                  ) : (
                    <span class="inline-flex items-center text-slate-500">
                      <Icon name="check-circle" class="mr-1.5" /> Libre
                    </span>
                  )}
                </td>
                <td class="px-4 py-3 font-mono text-xs text-slate-600">{candidate.assignmentCount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Layout>
  );
}
