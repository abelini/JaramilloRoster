import { RosterService } from "./RosterService";

/** Decide si el cron debe generar el siguiente periodo y lo deja en borrador. */
export class RosterScheduler {
  /** Recibe el servicio de roles por inyección de dependencias. */
  public constructor(private readonly rosterService: RosterService) {}

  /** Ejecuta la comprobación del cron de forma idempotente. */
  public async run(): Promise<void> {
    const result = await this.rosterService.generateIfDue();

    if (result === null) {
      console.log("RosterScheduler: no hay ningún periodo que generar todavía.");
      return;
    }

    console.log(
      `RosterScheduler: periodo ${result.period.startDate} al ${result.period.endDate} generado en borrador (rol ${result.rosterId}).`,
    );
  }
}
