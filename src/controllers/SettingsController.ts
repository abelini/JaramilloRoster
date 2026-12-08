import type { Context } from "hono";
import type { Hono } from "hono";
import type { AppSettings } from "../models/AppSettings";
import type { SettingsRepository } from "../repositories/SettingsRepository";
import type { Env } from "../types/Env";
import { SettingsPage } from "../views/SettingsPage";
import { readString } from "./FormReader";

/** Opciones internas para renderizar la página de configuración. */
interface SettingsRenderOptions {
  settings?: AppSettings;
  message?: string | null;
  error?: string | null;
}

/** Controlador del panel para los ajustes de la aplicación. */
export class SettingsController {
  /** Recibe el repositorio de ajustes por inyección de dependencias. */
  public constructor(private readonly settings: SettingsRepository) {}

  /** Registra las rutas de configuración en la aplicación. */
  public register(app: Hono<{ Bindings: Env }>): void {
    app.get("/admin/settings", (context) => this.renderPage(context));
    app.post("/admin/settings", (context) => this.updateSettings(context));
  }

  /** Muestra la página de configuración con los valores indicados o los guardados. */
  private async renderPage(
    context: Context<{ Bindings: Env }>,
    options: SettingsRenderOptions = {},
  ): Promise<Response> {
    const settings = options.settings ?? (await this.settings.get());

    return context.html(
      SettingsPage({
        settings,
        message: options.message ?? context.req.query("message") ?? null,
        error: options.error ?? null,
      }),
    );
  }

  /** Valida y guarda la duración del periodo y los días de antelación. */
  private async updateSettings(context: Context<{ Bindings: Env }>): Promise<Response> {
    const form = await context.req.parseBody();
    const current = await this.settings.get();
    const periodMonths = readString(form, "periodMonths");
    const leadDays = readString(form, "generateLeadDays");
    const congregationName = readString(form, "congregationName");

    if (periodMonths !== "2" && periodMonths !== "3" && periodMonths !== "4") {
      return this.renderPage(context, { settings: current, error: "Elige una duración de 2, 3 o 4 meses." });
    }

    const generateLeadDays = Number(leadDays);
    if (!Number.isInteger(generateLeadDays) || generateLeadDays < 0) {
      return this.renderPage(context, {
        settings: current,
        error: "Los días de antelación deben ser un número entero igual o mayor que cero.",
      });
    }

    if (congregationName === "") {
      return this.renderPage(context, {
        settings: current,
        error: "El nombre de la congregación es obligatorio.",
      });
    }

    await this.settings.setPeriodMonths(periodMonths === "2" ? 2 : periodMonths === "3" ? 3 : 4);
    await this.settings.setGenerateLeadDays(generateLeadDays);
    await this.settings.setCongregationName(congregationName);

    return context.redirect("/admin/settings?message=Configuraci%C3%B3n%20guardada.", 303);
  }
}
