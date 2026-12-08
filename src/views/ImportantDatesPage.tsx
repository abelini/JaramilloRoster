import type { HtmlEscapedString } from "hono/utils/html";
import type { ImportantDate } from "../models/ImportantDate";
import { Icon } from "./Icon";
import { ImportantDateForm } from "./ImportantDateForm";
import { ImportantDatesTable } from "./ImportantDatesTable";
import { Layout } from "./Layout";

interface ImportantDatesPageProps {
  dates: ImportantDate[];
  effects: Map<number, string>;
  publishedWarnings: Set<number>;
  editing: ImportantDate | null;
  message?: string | null;
  error?: string | null;
}

/** Página de fechas importantes: listado y formulario. */
export function ImportantDatesPage(props: ImportantDatesPageProps): HtmlEscapedString | Promise<HtmlEscapedString> {
  return (
    <Layout title="Fechas importantes" active="importantDates" message={props.message} error={props.error}>
      <h2 class="mb-6 flex items-center text-2xl font-semibold tracking-tight text-slate-900">
        <Icon name="calendar-month" class="mr-3 text-brand-700" /> Fechas importantes
      </h2>
      <ImportantDatesTable
        dates={props.dates}
        effects={props.effects}
        publishedWarnings={props.publishedWarnings}
      />
      <ImportantDateForm editing={props.editing} />
    </Layout>
  );
}
