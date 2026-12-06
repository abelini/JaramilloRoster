import type { Context } from "hono";
import type { Hono } from "hono";
import type { MeetingRepository } from "../repositories/MeetingRepository";
import type { RosterRepository } from "../repositories/RosterRepository";
import type { Env } from "../types/Env";
import type { AssignmentsResponse, MeetingPayload } from "../types/AssignmentsResponse";

/** Controlador de la API JSON de asignaciones, protegida por token Bearer. */
export class AssignmentApiController {
  /** Recibe los repositorios de roles y reuniones por inyección de dependencias. */
  public constructor(
    private readonly rosters: RosterRepository,
    private readonly meetings: MeetingRepository,
  ) {}

  /** Registra la autenticación y la ruta de asignaciones. */
  public register(app: Hono<{ Bindings: Env }>): void {
    app.use("/api/*", async (context, next) => {
      const authorization = context.req.header("Authorization");
      const token = authorization?.startsWith("Bearer ") ? authorization.slice("Bearer ".length) : null;

      if (token === null || token !== context.env.API_TOKEN) {
        return context.json({ error: "No autorizado." }, 401);
      }

      await next();
    });

    app.get("/api/assignments", (context) => this.getAssignments(context));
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
