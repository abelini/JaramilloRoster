import type { Context } from "hono";
import type { Hono } from "hono";
import { cors } from "hono/cors";
import type { Roster } from "../models/Roster";
import type { MeetingRepository } from "../repositories/MeetingRepository";
import type { PersonRepository } from "../repositories/PersonRepository";
import type { RosterRepository } from "../repositories/RosterRepository";
import { CalendarDates } from "../services/CalendarDates";
import type { Env } from "../types/Env";
import type { AssignmentsResponse, MeetingPayload } from "../types/AssignmentsResponse";

/** Controlador de la API JSON pública de asignaciones. */
export class AssignmentApiController {
  /** Recibe los repositorios de personas, roles y reuniones por inyección de dependencias. */
  public constructor(
    private readonly people: PersonRepository,
    private readonly rosters: RosterRepository,
    private readonly meetings: MeetingRepository,
  ) {}

  /** Registra la API abierta, sin autenticación y con CORS para cualquier origen. */
  public register(app: Hono<{ Bindings: Env }>): void {
    app.use("/api/*", cors());
    app.get("/api/assignments", (context) => this.getAssignments(context));
    app.get("/api/people", (context) => this.getPeople(context));
  }

  /** Devuelve la lista de personas con solo su identificador y nombre. */
  private async getPeople(context: Context<{ Bindings: Env }>): Promise<Response> {
    const people = await this.people.listSummaries();
    return context.json(people);
  }

  /** Devuelve un rol publicado, opcionalmente filtrado por persona. */
  private async getAssignments(context: Context<{ Bindings: Env }>): Promise<Response> {
    const personId = this.parsePersonId(context);
    if (personId instanceof Response) {
      return personId;
    }

    const roster = await this.resolveRoster(context);
    if (roster instanceof Response) {
      return roster;
    }

    const meetings = await this.meetings.listByRoster(roster.id);
    const payloadMeetings: MeetingPayload[] = meetings
      .map((meeting) => ({
        date: meeting.date,
        type: meeting.meetingTypeCode,
        assignments: meeting.assignments
          .filter((assignment) => personId === null || assignment.personId === personId)
          .map((assignment) => ({
            role: assignment.roleCode,
            person:
              assignment.personId === null
                ? null
                : { id: assignment.personId, name: assignment.personName ?? "" },
          })),
      }))
      .filter((meeting) => personId === null || meeting.assignments.length > 0);

    const next = await this.rosters.findNextPublishedAfter(roster.periodStart);
    const payload: AssignmentsResponse = {
      id: roster.id,
      period: { startDate: roster.periodStart, endDate: roster.periodEnd },
      generatedAt: roster.createdAt,
      next: next === null ? null : { id: next.id, url: `/api/assignments?id=${next.id}` },
      meetings: payloadMeetings,
    };

    return context.json(payload);
  }

  /** Lee y valida el filtro por persona; devuelve una respuesta de error si no es válido. */
  private parsePersonId(context: Context<{ Bindings: Env }>): number | null | Response {
    const rawPersonId = context.req.query("personId");
    if (rawPersonId === undefined) {
      return null;
    }

    const personId = Number(rawPersonId);
    if (!Number.isInteger(personId) || personId <= 0) {
      return context.json({ error: "El parámetro personId no es válido." }, 400);
    }

    return personId;
  }

  /**
   * Elige el rol publicado según `id`, `startDate` o, por defecto, el que cubre hoy.
   * Devuelve una respuesta de error si el parámetro no es válido o no hay rol.
   */
  private async resolveRoster(context: Context<{ Bindings: Env }>): Promise<Roster | Response> {
    const rawId = context.req.query("id");
    if (rawId !== undefined) {
      const id = Number(rawId);
      if (!Number.isInteger(id) || id <= 0) {
        return context.json({ error: "El parámetro id no es válido." }, 400);
      }

      const roster = await this.rosters.findPublishedById(id);
      return roster ?? context.json({ error: "No existe un rol publicado con ese identificador." }, 404);
    }

    const rawStartDate = context.req.query("startDate");
    if (rawStartDate !== undefined) {
      if (!this.isValidDate(rawStartDate)) {
        return context.json({ error: "El parámetro startDate no es válido." }, 400);
      }

      const roster = await this.rosters.findPublishedByPeriodStart(rawStartDate);
      return roster ?? context.json({ error: "No hay ningún rol publicado que empiece en esa fecha." }, 404);
    }

    const covering = await this.rosters.findPublishedCovering(CalendarDates.today());
    const roster = covering ?? (await this.rosters.findLatestPublished());
    return roster ?? context.json({ error: "No hay ningún rol publicado." }, 404);
  }

  /** Indica si el texto es una fecha ISO válida de solo fecha. */
  private isValidDate(value: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return false;
    }

    const parsed = CalendarDates.parse(value);
    return !Number.isNaN(parsed.getTime()) && CalendarDates.format(parsed) === value;
  }
}
