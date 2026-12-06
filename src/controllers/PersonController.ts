import type { Context } from "hono";
import type { Hono } from "hono";
import type { PersonWithRoles } from "../models/Person";
import type { PersonRepository } from "../repositories/PersonRepository";
import type { Env } from "../types/Env";
import { PeoplePage } from "../views/PeoplePage";
import { readChecked, readIds, readString } from "./FormReader";

/** Opciones internas para renderizar la página de personas. */
interface PeopleRenderOptions {
  editing?: PersonWithRoles | null;
  message?: string | null;
  error?: string | null;
}

/** Controlador del panel para las personas y sus permisos. */
export class PersonController {
  /** Recibe el repositorio de personas por inyección de dependencias. */
  public constructor(private readonly people: PersonRepository) {}

  /** Registra las rutas de personas en la aplicación. */
  public register(app: Hono<{ Bindings: Env }>): void {
    app.get("/admin/people", (context) => this.renderList(context));
    app.post("/admin/people", (context) => this.createPerson(context));
    app.get("/admin/people/:id/edit", (context) => this.renderEdit(context));
    app.post("/admin/people/:id", (context) => this.updatePerson(context));
    app.post("/admin/people/:id/toggle", (context) => this.togglePerson(context));
    app.post("/admin/people/:id/delete", (context) => this.deletePerson(context));
  }

  /** Renderiza el listado con el formulario de alta o edición. */
  private async renderList(
    context: Context<{ Bindings: Env }>,
    options: PeopleRenderOptions = {},
  ): Promise<Response> {
    const [people, roles, assignmentCounts] = await Promise.all([
      this.people.list(),
      this.people.listRoles(),
      this.people.listAssignmentCounts(),
    ]);

    return context.html(
      PeoplePage({
        people,
        roles,
        assignmentCounts,
        editing: options.editing ?? null,
        message: options.message ?? context.req.query("message") ?? null,
        error: options.error ?? null,
      }),
    );
  }

  /** Crea una persona a partir del formulario del panel. */
  private async createPerson(context: Context<{ Bindings: Env }>): Promise<Response> {
    const form = await context.req.parseBody({ all: true });
    const name = readString(form, "name");
    const roleIds = readIds(form, "roleIds");

    if (name === "") {
      return this.renderList(context, { error: "El nombre es obligatorio." });
    }

    if ((await this.people.findByName(name)) !== null) {
      return this.renderList(context, { error: "Ya existe una persona con ese nombre." });
    }

    await this.people.create(name, roleIds);
    return context.redirect("/admin/people?message=Persona%20creada.", 303);
  }

  /** Muestra el formulario de edición de una persona. */
  private async renderEdit(context: Context<{ Bindings: Env }>): Promise<Response> {
    const id = Number(context.req.param("id"));
    const people = await this.people.list();
    const person = people.find((candidate) => candidate.id === id) ?? null;

    if (person === null) {
      return context.text("Persona no encontrada.", 404);
    }

    return this.renderList(context, { editing: person });
  }

  /** Guarda los cambios de una persona existente. */
  private async updatePerson(context: Context<{ Bindings: Env }>): Promise<Response> {
    const id = Number(context.req.param("id"));
    const person = await this.people.findById(id);

    if (person === null) {
      return context.text("Persona no encontrada.", 404);
    }

    const form = await context.req.parseBody({ all: true });
    const name = readString(form, "name");
    const roleIds = readIds(form, "roleIds");
    const active = readChecked(form, "active");

    if (name === "") {
      const editing = (await this.people.list()).find((candidate) => candidate.id === id) ?? null;
      return this.renderList(context, { editing, error: "El nombre es obligatorio." });
    }

    const sameName = await this.people.findByName(name);
    if (sameName !== null && sameName.id !== id) {
      const editing = (await this.people.list()).find((candidate) => candidate.id === id) ?? null;
      return this.renderList(context, { editing, error: "Ya existe otra persona con ese nombre." });
    }

    await this.people.update(id, name, active, roleIds);
    return context.redirect("/admin/people?message=Persona%20actualizada.", 303);
  }

  /** Activa o desactiva una persona sin borrar su historial. */
  private async togglePerson(context: Context<{ Bindings: Env }>): Promise<Response> {
    const id = Number(context.req.param("id"));
    const person = await this.people.findById(id);

    if (person === null) {
      return context.text("Persona no encontrada.", 404);
    }

    await this.people.setActive(id, !person.active);
    const message = person.active ? "Persona%20desactivada." : "Persona%20activada.";
    return context.redirect(`/admin/people?message=${message}`, 303);
  }

  /** Borra una persona si no tiene asignaciones; si las tiene, sugiere desactivarla. */
  private async deletePerson(context: Context<{ Bindings: Env }>): Promise<Response> {
    const id = Number(context.req.param("id"));
    const person = await this.people.findById(id);

    if (person === null) {
      return context.text("Persona no encontrada.", 404);
    }

    const assignmentCount = await this.people.countAssignments(id);
    if (assignmentCount > 0) {
      return this.renderList(context, {
        error: "No se puede borrar: la persona tiene asignaciones. Desactívala en su lugar.",
      });
    }

    await this.people.delete(id);
    return context.redirect("/admin/people?message=Persona%20borrada.", 303);
  }
}
