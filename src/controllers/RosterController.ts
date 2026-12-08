import type { Context } from "hono";
import type { Hono } from "hono";
import type { AssignmentEditData } from "../models/AssignmentEdit";
import type { MeetingRepository } from "../repositories/MeetingRepository";
import type { PersonRepository } from "../repositories/PersonRepository";
import type { RosterRepository } from "../repositories/RosterRepository";
import type { SettingsRepository } from "../repositories/SettingsRepository";
import type { RosterService } from "../services/RosterService";
import type { AssignmentEditor } from "../services/AssignmentEditor";
import type { Env } from "../types/Env";
import { AssignmentEditPage } from "../views/AssignmentEditPage";
import { CalendarPage } from "../views/CalendarPage";
import { CalendarSection } from "../views/CalendarSection";
import { RosterPage } from "../views/RosterPage";
import { RostersPage } from "../views/RostersPage";
import { readIds, readString } from "./FormReader";

/** Controlador del panel para generar, revisar, ajustar y publicar roles. */
export class RosterController {
  /** Recibe repositorios y el servicio de roles por inyección de dependencias. */
  public constructor(
    private readonly rosterService: RosterService,
    private readonly rosters: RosterRepository,
    private readonly meetings: MeetingRepository,
    private readonly people: PersonRepository,
    private readonly assignmentEditor: AssignmentEditor,
    private readonly settings: SettingsRepository,
  ) {}

  /** Registra las rutas de roles y calendario en la aplicación. */
  public register(app: Hono<{ Bindings: Env }>): void {
    app.get("/admin/rosters", (context) => this.renderRosters(context));
    app.post("/admin/rosters/generate", (context) => this.generateNow(context));
    app.get("/admin/rosters/:id", (context) => this.renderRoster(context));
    app.post("/admin/rosters/:id/publish", (context) => this.publish(context));
    app.post("/admin/rosters/:id/recalculate", (context) => this.recalculate(context));
    app.post("/admin/rosters/:id/rotate-chairman", (context) => this.rotateChairman(context));
    app.post("/admin/rosters/:id/delete", (context) => this.deleteRoster(context));
    app.get("/admin/rosters/:rosterId/assignments/:assignmentId/edit", (context) =>
      this.renderAssignmentEdit(context),
    );
    app.post("/admin/rosters/:rosterId/assignments/:assignmentId", (context) => this.changeAssignment(context));
    app.get("/admin/calendar", (context) => this.renderCalendar(context));
    app.post("/admin/calendar/meetings/:id/delete", (context) => this.deleteMeeting(context));
    app.post("/admin/calendar/meetings/:id/exclusions", (context) => this.excludeRole(context));
  }

  /** Muestra la lista de roles y el siguiente periodo a generar. */
  private async renderRosters(context: Context<{ Bindings: Env }>): Promise<Response> {
    const [rosters, nextPeriod] = await Promise.all([
      this.rosters.list(),
      this.rosterService.findNextPeriod(),
    ]);

    return context.html(
      RostersPage({
        rosters,
        nextPeriod,
        message: context.req.query("message") ?? null,
        error: null,
      }),
    );
  }

  /** Genera el siguiente periodo en borrador. */
  private async generateNow(context: Context<{ Bindings: Env }>): Promise<Response> {
    const result = await this.rosterService.generateNextPeriod();
    const message = result.created
      ? `Periodo ${result.period.startDate} al ${result.period.endDate} generado en borrador.`
      : "Ese periodo ya existía; no se ha duplicado.";

    return context.redirect(`/admin/rosters/${result.rosterId}?message=${encodeURIComponent(message)}`, 303);
  }

  /** Muestra el rol como tabla imprimible. */
  private async renderRoster(context: Context<{ Bindings: Env }>): Promise<Response> {
    const id = Number(context.req.param("id"));
    const roster = await this.rosters.findById(id);
    if (roster === null) {
      return context.text("Rol no encontrado.", 404);
    }

    const [rows, roles, settings] = await Promise.all([
      this.rosterService.listTableRows(roster),
      this.people.listRoles(),
      this.settings.get(),
    ]);

    return context.html(
      RosterPage({
        roster,
        rows,
        roles,
        congregationName: settings.congregationName,
        message: context.req.query("message") ?? null,
        error: null,
      }),
    );
  }

  /** Publica un rol para que lo sirva la API. */
  private async publish(context: Context<{ Bindings: Env }>): Promise<Response> {
    const id = Number(context.req.param("id"));
    const roster = await this.rosters.findById(id);
    if (roster === null) {
      return context.text("Rol no encontrado.", 404);
    }

    await this.rosterService.publish(id);
    return context.redirect(
      `/admin/rosters/${id}?message=${encodeURIComponent("Rol publicado.")}`,
      303,
    );
  }

  /** Recalcula un rol completo, conservando su estado. */
  private async recalculate(context: Context<{ Bindings: Env }>): Promise<Response> {
    const id = Number(context.req.param("id"));
    const roster = await this.rosters.findById(id);
    if (roster === null) {
      return context.text("Rol no encontrado.", 404);
    }

    await this.rosterService.recalculate(id);
    return context.redirect(
      `/admin/rosters/${id}?message=${encodeURIComponent("Rol recalculado.")}`,
      303,
    );
  }

  /** Rota el turno del presidente una reunión y reconstruye el rol. */
  private async rotateChairman(context: Context<{ Bindings: Env }>): Promise<Response> {
    const id = Number(context.req.param("id"));
    const roster = await this.rosters.findById(id);
    if (roster === null) {
      return context.text("Rol no encontrado.", 404);
    }

    await this.rosterService.rotateChairman(id);
    return context.redirect(
      `/admin/rosters/${id}?message=${encodeURIComponent("Turno del presidente rotado una reunión.")}`,
      303,
    );
  }

  /** Elimina un rol en cascada: asignaciones, exclusiones, reuniones y el propio rol. */
  private async deleteRoster(context: Context<{ Bindings: Env }>): Promise<Response> {
    const id = Number(context.req.param("id"));
    const roster = await this.rosters.findById(id);
    if (roster === null) {
      return context.text("Rol no encontrado.", 404);
    }

    await this.rosters.delete(id);
    return context.redirect("/admin/rosters?message=Rol%20eliminado.", 303);
  }

  /** Muestra la pantalla para cambiar la persona de una asignación. */
  private async renderAssignmentEdit(context: Context<{ Bindings: Env }>): Promise<Response> {
    const data = await this.loadAssignment(context);
    if (data === null) {
      return context.text("Asignación no encontrada.", 404);
    }

    return context.html(AssignmentEditPage({ data, message: null, error: null }));
  }

  /** Guarda el cambio manual de la persona que cubre una asignación. */
  private async changeAssignment(context: Context<{ Bindings: Env }>): Promise<Response> {
    const data = await this.loadAssignment(context);
    if (data === null) {
      return context.text("Asignación no encontrada.", 404);
    }

    const form = await context.req.parseBody();
    const rawPersonId = readString(form, "personId");
    const personId = rawPersonId === "" ? null : Number(rawPersonId);
    if (personId !== null && (!Number.isInteger(personId) || personId <= 0)) {
      return context.html(AssignmentEditPage({ data, error: "Persona no válida." }), 400);
    }

    const result = await this.assignmentEditor.change(data.detail.id, personId);
    if (!result.ok) {
      return context.html(AssignmentEditPage({ data, error: result.error }), 400);
    }

    const message =
      personId === null
        ? `«${data.detail.roleLabel}» del ${data.detail.date} queda sin asignar.`
        : `«${data.detail.roleLabel}» del ${data.detail.date} pasa a cubrirla ${this.findCandidateName(data, personId)}.`;

    return context.redirect(`/admin/rosters/${data.detail.rosterId}?message=${encodeURIComponent(message)}`, 303);
  }

  /** Carga la asignación comprobando que pertenece al rol indicado en la ruta. */
  private async loadAssignment(context: Context<{ Bindings: Env }>): Promise<AssignmentEditData | null> {
    const rosterId = Number(context.req.param("rosterId"));
    const assignmentId = Number(context.req.param("assignmentId"));
    const data = await this.assignmentEditor.load(assignmentId);
    if (data === null || data.detail.rosterId !== rosterId) {
      return null;
    }

    return data;
  }

  /** Devuelve el nombre del candidato elegido o un texto genérico. */
  private findCandidateName(data: AssignmentEditData, personId: number): string {
    return data.candidates.find((candidate) => candidate.id === personId)?.name ?? "la persona elegida";
  }

  /** Muestra el calendario de un rol con sus ajustes manuales. */
  private async renderCalendar(context: Context<{ Bindings: Env }>): Promise<Response> {    const rosters = await this.rosters.list();
    const requestedId = context.req.query("rosterId");
    const selected =
      requestedId === undefined
        ? (rosters[0] ?? null)
        : await this.rosters.findById(Number(requestedId));

    const [meetings, roles] = await Promise.all([
      selected === null ? Promise.resolve([]) : this.meetings.listByRoster(selected.id),
      this.people.listRoles(),
    ]);

    return context.html(
      CalendarPage({
        rosters,
        selectedRoster: selected,
        meetings,
        roles,
        message: context.req.query("message") ?? null,
        error: null,
      }),
    );
  }

  /** Quita una reunión del calendario. */
  private async deleteMeeting(context: Context<{ Bindings: Env }>): Promise<Response> {
    const id = Number(context.req.param("id"));
    const meeting = await this.meetings.findById(id);
    if (meeting === null) {
      return context.text("Reunión no encontrada.", 404);
    }

    await this.rosterService.removeMeeting(id);
    return this.respondCalendar(context, meeting.rosterId, "Reunión eliminada.");
  }

  /** Excluye un rol de una reunión concreta. */
  private async excludeRole(context: Context<{ Bindings: Env }>): Promise<Response> {
    const id = Number(context.req.param("id"));
    const meeting = await this.meetings.findById(id);
    if (meeting === null) {
      return context.text("Reunión no encontrada.", 404);
    }

    const form = await context.req.parseBody({ all: true });
    const roleId = readIds(form, "roleId")[0];
    if (roleId === undefined) {
      return context.text("Rol no válido.", 400);
    }

    await this.rosterService.excludeRole(id, roleId);
    return this.respondCalendar(context, meeting.rosterId, "Rol excluido de la reunión.");
  }

  /** Responde con la sección del calendario (htmx) o redirige a la página completa. */
  private async respondCalendar(
    context: Context<{ Bindings: Env }>,
    rosterId: number,
    message: string,
  ): Promise<Response> {
    if (context.req.header("HX-Request") === "true") {
      const roster = await this.rosters.findById(rosterId);
      if (roster === null) {
        return context.text("Rol no encontrado.", 404);
      }

      const [meetings, roles] = await Promise.all([
        this.meetings.listByRoster(rosterId),
        this.people.listRoles(),
      ]);

      return context.html(CalendarSection({ roster, meetings, roles }));
    }

    return context.redirect(
      `/admin/calendar?rosterId=${rosterId}&message=${encodeURIComponent(message)}`,
      303,
    );
  }
}
