import type { Context } from "hono";
import type { Hono } from "hono";
import { cors } from "hono/cors";
import type { MeetingRepository } from "../repositories/MeetingRepository";
import type { PersonRepository } from "../repositories/PersonRepository";
import type { RosterRepository } from "../repositories/RosterRepository";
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

  /** Devuelve el rol publicado más reciente, opcionalmente filtrado por persona. */
  private async getAssignments(context: Context<{ Bindings: Env }>): Promise<Response> {
    const roster = await this.rosters.findLatestPublished();
    if (roster === null) {
      return context.json({ error: "No hay ningún rol publicado." }, 404);
    }

    const rawPersonId = context.req.query("personId");
    const personId = rawPersonId === undefined ? null : Number(rawPersonId);
    if (personId !== null && (!Number.isInteger(personId) || personId <= 0)) {
      return context.json({ error: "El parámetro personId no es válido." }, 400);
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

    const payload: AssignmentsResponse = {
      period: { startDate: roster.periodStart, endDate: roster.periodEnd },
      generatedAt: roster.createdAt,
      meetings: payloadMeetings,
    };

    return context.json(payload);
  }
}
