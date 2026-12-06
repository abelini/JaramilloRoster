import { Application } from "./Application";
import type { Env } from "./types/Env";

export default {
  /** Atiende las peticiones HTTP creando la aplicación por petición. */
  fetch(request: Request, env: Env, context: ExecutionContext): Response | Promise<Response> {
    return new Application(env).fetch(request, env, context);
  },
  /** Ejecuta el Cron Trigger mensual. */
  async scheduled(_controller: ScheduledController, env: Env, _context: ExecutionContext): Promise<void> {
    await new Application(env).scheduled();
  },
} satisfies ExportedHandler<Env>;
