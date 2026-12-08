import type { Context } from "hono";
import type { Hono } from "hono";
import { importantDateTypes, type ImportantDate, type ImportantDateType } from "../models/ImportantDate";
import type { RecalculationResult } from "../models/RosterOutcome";
import type { ImportantDateRepository } from "../repositories/ImportantDateRepository";
import type { RosterRepository } from "../repositories/RosterRepository";
import { CalendarDates } from "../services/CalendarDates";
import { ImportantDateRules } from "../services/ImportantDateRules";
import type { MeetingCalendarBuilder } from "../services/MeetingCalendarBuilder";
import type { RosterService } from "../services/RosterService";
import type { Env } from "../types/Env";
import { ImportantDatesPage } from "../views/ImportantDatesPage";
import { readChecked, readNullableString, readString } from "./FormReader";

/** Opciones internas para renderizar la página de fechas importantes. */
interface ImportantDatesRenderOptions {
  editing?: ImportantDate | null;
  message?: string | null;
  error?: string | null;
}

/** Controlador del panel para las fechas importantes y su recálculo. */
export class ImportantDateController {
  /** Recibe repositorios y servicios por inyección de dependencias. */
  public constructor(
    private readonly importantDates: ImportantDateRepository,
    private readonly rosters: RosterRepository,
    private readonly calendarBuilder: MeetingCalendarBuilder,
    private readonly rosterService: RosterService,
  ) {}

  /** Registra las rutas de fechas importantes en la aplicación. */
  public register(app: Hono<{ Bindings: Env }>): void {
    app.get("/admin/important-dates", (context) => this.renderList(context));
    app.post("/admin/important-dates", (context) => this.createDate(context));
    app.get("/admin/important-dates/:id/edit", (context) => this.renderEdit(context));
    app.post("/admin/important-dates/:id", (context) => this.updateDate(context));
    app.post("/admin/important-dates/:id/delete", (context) => this.deleteDate(context));
  }

  /** Renderiza el listado con el formulario de alta o edición. */
  private async renderList(
    context: Context<{ Bindings: Env }>,
    options: ImportantDatesRenderOptions = {},
  ): Promise<Response> {
    const dates = await this.importantDates.list();
    const effects = new Map<number, string>();
    const publishedWarnings = new Set<number>();

    for (const date of dates) {
      effects.set(date.id, this.calendarBuilder.describeEffect(date, dates));
      const overlapping = await this.rosters.listOverlapping(
        CalendarDates.startOfWeek(date.startDate),
        CalendarDates.endOfWeek(date.endDate),
      );
      if (overlapping.some((roster) => roster.status === "published")) {
        publishedWarnings.add(date.id);
      }
    }

    return context.html(
      ImportantDatesPage({
        dates,
        effects,
        publishedWarnings,
        editing: options.editing ?? null,
        message: options.message ?? context.req.query("message") ?? null,
        error: options.error ?? null,
      }),
    );
  }

  /** Crea una fecha importante y recalcula los roles afectados. */
  private async createDate(context: Context<{ Bindings: Env }>): Promise<Response> {
    const form = await context.req.parseBody({ all: true });
    const parsed = this.parseForm(form);
    if ("error" in parsed) {
      return this.renderList(context, { error: parsed.error });
    }

    const includePublished = readChecked(form, "recalculatePublished");
    await this.importantDates.create(parsed.type, parsed.startDate, parsed.endDate, parsed.note);

    const result = await this.rosterService.recalculateAffected(
      CalendarDates.startOfWeek(parsed.startDate),
      CalendarDates.endOfWeek(parsed.endDate),
      includePublished,
    );

    return context.redirect(
      `/admin/important-dates?message=${encodeURIComponent(this.buildMessage(result, includePublished))}`,
      303,
    );
  }

  /** Muestra el formulario de edición de una fecha importante. */
  private async renderEdit(context: Context<{ Bindings: Env }>): Promise<Response> {
    const id = Number(context.req.param("id"));
    const date = await this.importantDates.findById(id);
    if (date === null) {
      return context.text("Fecha importante no encontrada.", 404);
    }

    return this.renderList(context, { editing: date });
  }

  /** Guarda los cambios y recalcula el rango antiguo y el nuevo. */
  private async updateDate(context: Context<{ Bindings: Env }>): Promise<Response> {
    const id = Number(context.req.param("id"));
    const current = await this.importantDates.findById(id);
    if (current === null) {
      return context.text("Fecha importante no encontrada.", 404);
    }

    const form = await context.req.parseBody({ all: true });
    const parsed = this.parseForm(form);
    if ("error" in parsed) {
      return this.renderList(context, { editing: current, error: parsed.error });
    }

    const includePublished = readChecked(form, "recalculatePublished");
    await this.importantDates.update(id, parsed.type, parsed.startDate, parsed.endDate, parsed.note);

    const affectedStart =
      CalendarDates.startOfWeek(current.startDate) < CalendarDates.startOfWeek(parsed.startDate)
        ? CalendarDates.startOfWeek(current.startDate)
        : CalendarDates.startOfWeek(parsed.startDate);
    const affectedEnd =
      CalendarDates.endOfWeek(current.endDate) > CalendarDates.endOfWeek(parsed.endDate)
        ? CalendarDates.endOfWeek(current.endDate)
        : CalendarDates.endOfWeek(parsed.endDate);

    const result = await this.rosterService.recalculateAffected(affectedStart, affectedEnd, includePublished);
    return context.redirect(
      `/admin/important-dates?message=${encodeURIComponent(this.buildMessage(result, includePublished))}`,
      303,
    );
  }

  /** Elimina una fecha importante y recalcula los borradores de su semana. */
  private async deleteDate(context: Context<{ Bindings: Env }>): Promise<Response> {
    const id = Number(context.req.param("id"));
    const date = await this.importantDates.findById(id);
    if (date === null) {
      return context.text("Fecha importante no encontrada.", 404);
    }

    await this.importantDates.delete(id);
    const result = await this.rosterService.recalculateAffected(
      CalendarDates.startOfWeek(date.startDate),
      CalendarDates.endOfWeek(date.endDate),
      false,
    );

    return context.redirect(
      `/admin/important-dates?message=${encodeURIComponent(this.buildMessage(result, false))}`,
      303,
    );
  }

  /** Valida el tipo, las fechas y la nota enviados por el formulario. */
  private parseForm(
    form: Record<string, unknown>,
  ):
    | { type: ImportantDateType; startDate: string; endDate: string; note: string | null }
    | { error: string } {
    const type = importantDateTypes.find((candidate) => candidate === readString(form, "type"));
    if (type === undefined) {
      return { error: "El tipo de fecha no es válido." };
    }

    const startDate = readString(form, "startDate");
    if (!this.isIsoDate(startDate)) {
      return { error: "La fecha debe tener el formato AAAA-MM-DD." };
    }

    // Los tipos de un solo día (asambleas de circuito y conmemoración) ignoran la fecha de fin enviada.
    const rawEndDate = readString(form, "endDate");
    const endDate = ImportantDateRules.isSingleDay(type) ? startDate : rawEndDate;
    if (endDate === "") {
      return { error: "Indica la fecha de fin." };
    }
    if (!this.isIsoDate(endDate)) {
      return { error: "La fecha de fin debe tener el formato AAAA-MM-DD." };
    }

    if (endDate < startDate) {
      return { error: "La fecha de fin no puede ser anterior a la de inicio." };
    }

    return { type, startDate, endDate, note: readNullableString(form, "note") };
  }

  /** Comprueba que la fecha exista realmente y esté en formato ISO. */
  private isIsoDate(value: string): boolean {
    return /^\d{4}-\d{2}-\d{2}$/.test(value) && CalendarDates.format(CalendarDates.parse(value)) === value;
  }

  /** Redacta el mensaje de resultado del recálculo. */
  private buildMessage(result: RecalculationResult, includePublished: boolean): string {
    let message = `Se recalcularon ${result.draftRosterIds.length} borrador(es).`;
    if (result.publishedRosterIds.length > 0) {
      message += includePublished
        ? ` También se recalcularon ${result.publishedRosterIds.length} rol(es) publicado(s).`
        : ` Hay ${result.publishedRosterIds.length} rol(es) publicado(s) afectados; recalcúlalos desde «Rol del periodo».`;
    }

    return message;
  }
}
