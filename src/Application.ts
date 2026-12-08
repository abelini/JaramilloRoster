import { Hono } from "hono";
import { AssignmentApiController } from "./controllers/AssignmentApiController";
import { ImportantDateController } from "./controllers/ImportantDateController";
import { PersonController } from "./controllers/PersonController";
import { RosterController } from "./controllers/RosterController";
import { SettingsController } from "./controllers/SettingsController";
import { ImportantDateRepository } from "./repositories/ImportantDateRepository";
import { MeetingRepository } from "./repositories/MeetingRepository";
import { PersonRepository } from "./repositories/PersonRepository";
import { RosterRepository } from "./repositories/RosterRepository";
import { SettingsRepository } from "./repositories/SettingsRepository";
import { MeetingCalendarBuilder } from "./services/MeetingCalendarBuilder";
import { AssignmentEditor } from "./services/AssignmentEditor";
import { RosterGenerator } from "./services/RosterGenerator";
import { RosterScheduler } from "./services/RosterScheduler";
import { RosterService } from "./services/RosterService";
import type { Env } from "./types/Env";

/** Compone las dependencias y registra las rutas del panel, la API y el cron. */
export class Application {
  private readonly app: Hono<{ Bindings: Env }>;
  private readonly rosterService: RosterService;

  /** Crea repositorios, servicios y controladores a partir de los bindings. */
  public constructor(env: Env) {
    const personRepository = new PersonRepository(env.DB);
    const importantDateRepository = new ImportantDateRepository(env.DB);
    const meetingRepository = new MeetingRepository(env.DB);
    const rosterRepository = new RosterRepository(env.DB);
    const settingsRepository = new SettingsRepository(env.DB);
    const calendarBuilder = new MeetingCalendarBuilder();

    this.rosterService = new RosterService(
      personRepository,
      importantDateRepository,
      meetingRepository,
      rosterRepository,
      settingsRepository,
      calendarBuilder,
      new RosterGenerator(),
    );

    // Sin modo estricto: la barra final no cambia la ruta.
    this.app = new Hono<{ Bindings: Env }>({ strict: false });
    this.app.get("/", (context) => context.json({ name: "roster-app", status: "ok" }));
    this.app.get("/admin", (context) => context.redirect("/admin/people"));

    new PersonController(personRepository).register(this.app);
    new ImportantDateController(
      importantDateRepository,
      rosterRepository,
      calendarBuilder,
      this.rosterService,
    ).register(this.app);
    new RosterController(
      this.rosterService,
      rosterRepository,
      meetingRepository,
      personRepository,
      new AssignmentEditor(personRepository, meetingRepository),
      settingsRepository,
    ).register(this.app);
    new AssignmentApiController(personRepository, rosterRepository, meetingRepository).register(this.app);
    new SettingsController(settingsRepository).register(this.app);

    this.app.notFound((context) => context.text("No encontrado.", 404));
    this.app.onError((error, context) => {
      console.error(error);
      if (context.req.path.startsWith("/api/")) {
        return context.json({ error: "Error interno del servidor." }, 500);
      }
      return context.text("Error interno del servidor.", 500);
    });
  }

  /** Entrega una petición HTTP a Hono. */
  public fetch(request: Request, env: Env, context: ExecutionContext): Response | Promise<Response> {
    return this.app.fetch(request, env, context);
  }

  /** Ejecuta la comprobación del Cron Trigger. */
  public async scheduled(): Promise<void> {
    await new RosterScheduler(this.rosterService).run();
  }
}
