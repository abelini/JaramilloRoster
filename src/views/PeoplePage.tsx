import type { HtmlEscapedString } from "hono/utils/html";
import type { PersonWithRoles } from "../models/Person";
import type { Role } from "../models/Role";
import { Icon } from "./Icon";
import { Layout } from "./Layout";
import { PeopleTable } from "./PeopleTable";
import { PersonForm } from "./PersonForm";

interface PeoplePageProps {
  people: PersonWithRoles[];
  roles: Role[];
  assignmentCounts: Map<number, number>;
  editing: PersonWithRoles | null;
  message?: string | null;
  error?: string | null;
}

/** Página de personas: listado, formulario y acciones. */
export function PeoplePage(props: PeoplePageProps): HtmlEscapedString | Promise<HtmlEscapedString> {
  return (
    <Layout title="Personas" active="people" message={props.message} error={props.error}>
      <h2 class="mb-6 flex items-center text-2xl font-semibold tracking-tight text-slate-900">
        <Icon name="persons" class="mr-3 text-brand-700" /> Personas
      </h2>
      <PeopleTable people={props.people} assignmentCounts={props.assignmentCounts} />
      <PersonForm roles={props.roles} editing={props.editing} />
    </Layout>
  );
}
