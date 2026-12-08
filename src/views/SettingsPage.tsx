import type { HtmlEscapedString } from "hono/utils/html";
import type { AppSettings } from "../models/AppSettings";
import { Icon } from "./Icon";
import { Layout } from "./Layout";

interface SettingsPageProps {
  settings: AppSettings;
  message?: string | null;
  error?: string | null;
}

/** Página de configuración con la duración del periodo y la antelación del cron. */
export function SettingsPage(props: SettingsPageProps): HtmlEscapedString | Promise<HtmlEscapedString> {
  return (
    <Layout title="Configuración" active="settings" message={props.message} error={props.error}>
      <h2 class="mb-6 flex items-center text-2xl font-semibold tracking-tight text-slate-900">
        <Icon name="list-bulleted" class="mr-3 text-brand-700" /> Configuración
      </h2>

      <form
        method="post"
        action="/admin/settings"
        class="flex w-full max-w-3xl flex-col gap-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <label class="flex max-w-md flex-col gap-1.5 text-sm font-medium text-slate-700">
          Nombre de la congregación
          <input
            type="text"
            name="congregationName"
            value={props.settings.congregationName}
            required
            maxLength={120}
            class="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm transition focus:border-brand-600 focus:ring-2 focus:ring-brand-100 focus:outline-none"
          />
          <span class="text-xs font-normal text-slate-500">Aparece en el encabezado del rol impreso.</span>
        </label>

        <fieldset class="flex flex-col gap-3">
          <legend class="mb-1 text-sm font-semibold text-slate-900">Duración de cada periodo</legend>
          <p class="text-sm text-slate-600">
            Decide cada cuántos meses se genera un rol. Solo afecta a los periodos futuros: los roles ya creados
            conservan sus fechas.
          </p>

          <label class="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4 transition hover:bg-slate-50/70">
            <input
              type="radio"
              name="periodMonths"
              value="2"
              checked={props.settings.periodMonths === 2}
              class="mt-0.5 size-4 accent-brand-700"
            />
            <span class="text-sm text-slate-700">
              <span class="block font-semibold text-slate-900">2 meses</span>
              Periodos de enero-febrero, marzo-abril, mayo-junio, julio-agosto, septiembre-octubre y
              noviembre-diciembre.
            </span>
          </label>

          <label class="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4 transition hover:bg-slate-50/70">
            <input
              type="radio"
              name="periodMonths"
              value="3"
              checked={props.settings.periodMonths === 3}
              class="mt-0.5 size-4 accent-brand-700"
            />
            <span class="text-sm text-slate-700">
              <span class="block font-semibold text-slate-900">3 meses</span>
              Periodos de enero-marzo, abril-junio, julio-septiembre y octubre-diciembre.
            </span>
          </label>

          <label class="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4 transition hover:bg-slate-50/70">
            <input
              type="radio"
              name="periodMonths"
              value="4"
              checked={props.settings.periodMonths === 4}
              class="mt-0.5 size-4 accent-brand-700"
            />
            <span class="text-sm text-slate-700">
              <span class="block font-semibold text-slate-900">4 meses</span>
              Periodos de enero-abril, mayo-agosto y septiembre-diciembre.
            </span>
          </label>
        </fieldset>

        <label class="flex max-w-xs flex-col gap-1.5 text-sm font-medium text-slate-700">
          Días de antelación del cron
          <input
            type="number"
            name="generateLeadDays"
            value={props.settings.generateLeadDays}
            min={0}
            step={1}
            required
            class="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm transition focus:border-brand-600 focus:ring-2 focus:ring-brand-100 focus:outline-none"
          />
          <span class="text-xs font-normal text-slate-500">
            El cron genera el siguiente periodo cuando faltan estos días o menos para su inicio.
          </span>
        </label>

        <div class="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            class="inline-flex items-center justify-center rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-800"
          >
            <Icon name="floppy-disk" /> Guardar configuración
          </button>
        </div>
      </form>
    </Layout>
  );
}
