/** Utilidades de fechas ISO (YYYY-MM-DD) interpretadas siempre en UTC. */
export class CalendarDates {
  /** Desfase fijo de la zona horaria de los usuarios respecto a UTC (UTC-7). */
  private static readonly userOffsetMinutes = -420;

  /** Devuelve la fecha de hoy en la zona de los usuarios, en formato ISO de solo fecha. */
  public static today(): string {
    return CalendarDates.shiftToUserZone(new Date()).slice(0, 10);
  }

  /** Formatea un timestamp ISO en la zona de los usuarios, por ejemplo "2026-12-08 12:40". */
  public static formatTimestamp(value: string): string {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return value;
    }

    const local = CalendarDates.shiftToUserZone(date);
    return `${local.slice(0, 10)} ${local.slice(11, 16)}`;
  }

  /** Desplaza un instante al desfase de los usuarios y lo devuelve como ISO. */
  private static shiftToUserZone(date: Date): string {
    return new Date(date.getTime() + CalendarDates.userOffsetMinutes * 60_000).toISOString();
  }

  /** Convierte un Date a una fecha ISO de solo fecha. */
  public static format(date: Date): string {
    return date.toISOString().slice(0, 10);
  }

  /** Convierte una fecha ISO de solo fecha a Date en UTC. */
  public static parse(value: string): Date {
    return new Date(`${value}T00:00:00.000Z`);
  }

  /** Suma (o resta) días a una fecha ISO. */
  public static addDays(value: string, days: number): string {
    const date = CalendarDates.parse(value);
    date.setUTCDate(date.getUTCDate() + days);
    return CalendarDates.format(date);
  }

  /** Devuelve el día de la semana (1 = lunes ... 7 = domingo). */
  public static weekday(value: string): number {
    const day = CalendarDates.parse(value).getUTCDay();
    return day === 0 ? 7 : day;
  }

  /** Devuelve el lunes de la semana que contiene la fecha. */
  public static startOfWeek(value: string): string {
    return CalendarDates.addDays(value, 1 - CalendarDates.weekday(value));
  }

  /** Devuelve el domingo de la semana que contiene la fecha. */
  public static endOfWeek(value: string): string {
    return CalendarDates.addDays(value, 7 - CalendarDates.weekday(value));
  }

  /** Calcula los días entre dos fechas (destino menos origen). */
  public static daysBetween(from: string, to: string): number {
    const milliseconds = CalendarDates.parse(to).getTime() - CalendarDates.parse(from).getTime();
    return Math.round(milliseconds / 86_400_000);
  }

  /** Indica si la fecha está dentro del rango, extremos incluidos. */
  public static isWithin(value: string, startDate: string, endDate: string): boolean {
    return value >= startDate && value <= endDate;
  }

  /** Indica si dos rangos se solapan, extremos incluidos. */
  public static rangesOverlap(
    firstStart: string,
    firstEnd: string,
    secondStart: string,
    secondEnd: string,
  ): boolean {
    return firstStart <= secondEnd && secondStart <= firstEnd;
  }

  /** Primer día del mes que empieza `months` meses después del mes de la fecha. */
  public static firstDayOfMonthAfter(value: string, months: number): string {
    const date = CalendarDates.parse(value);
    return CalendarDates.format(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1)));
  }

  /**
   * Primer día alineado al inicio de periodo (enero, abril, julio y octubre con 3 meses;
   * enero, mayo y septiembre con 4). Si la fecha ya cae en un mes alineado, devuelve el día 1 de ese mismo mes.
   */
  public static alignedMonthStart(value: string, periodMonths: 2 | 3 | 4): string {
    const date = CalendarDates.parse(value);
    const remainder = date.getUTCMonth() % periodMonths;
    const offset = remainder === 0 ? 0 : periodMonths - remainder;
    return CalendarDates.format(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1)));
  }

  /** Último día de un periodo que empieza en `startDate` y dura `months` meses. */
  public static lastDayOfPeriod(startDate: string, months: number): string {
    return CalendarDates.addDays(CalendarDates.firstDayOfMonthAfter(startDate, months), -1);
  }

  /** Formatea una fecha larga en español, por ejemplo "jueves, 7 de enero de 2027". */
  public static formatLong(value: string): string {
    return new Intl.DateTimeFormat("es-ES", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(CalendarDates.parse(value));
  }

  /** Formatea una fecha corta en español, por ejemplo "Jue 7 ene". */
  public static formatShort(value: string): string {
    const formatted = new Intl.DateTimeFormat("es-ES", {
      weekday: "short",
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }).format(CalendarDates.parse(value));
    const compact = formatted.replace(",", "");
    return compact.charAt(0).toUpperCase() + compact.slice(1);
  }

  /** Formatea el día de la semana y el número, por ejemplo "Jue 7". */
  public static formatDayShort(value: string): string {
    const formatted = new Intl.DateTimeFormat("es-ES", {
      weekday: "short",
      day: "numeric",
      timeZone: "UTC",
    }).format(CalendarDates.parse(value));
    const compact = formatted.replace(",", "");
    return compact.charAt(0).toUpperCase() + compact.slice(1);
  }

  /** Devuelve el nombre del mes de una fecha, por ejemplo "mayo". */
  public static formatMonthName(value: string): string {
    return new Intl.DateTimeFormat("es-ES", { month: "long", timeZone: "UTC" }).format(
      CalendarDates.parse(value),
    );
  }

  /**
   * Describe un periodo en palabras, por ejemplo "mayo y junio de 2027",
   * "mayo a agosto de 2027" o "diciembre de 2026 a enero de 2027".
   */
  public static formatPeriodLabel(startDate: string, endDate: string): string {
    const start = CalendarDates.parse(startDate);
    const end = CalendarDates.parse(endDate);
    const startMonth = CalendarDates.formatMonthName(startDate);
    const endMonth = CalendarDates.formatMonthName(endDate);
    const startYear = start.getUTCFullYear();
    const endYear = end.getUTCFullYear();

    if (startYear !== endYear) {
      return `${startMonth} de ${startYear} a ${endMonth} de ${endYear}`;
    }

    if (startMonth === endMonth) {
      return `${startMonth} de ${startYear}`;
    }

    const monthCount = end.getUTCMonth() - start.getUTCMonth() + 1;
    const separator = monthCount === 2 ? " y " : " a ";
    return `${startMonth}${separator}${endMonth} de ${startYear}`;
  }

  /** Formatea la semana de una fecha, por ejemplo "Semana del 23 al 29 de nov". */
  public static formatWeekLabel(value: string): string {
    const monday = CalendarDates.startOfWeek(value);
    const sunday = CalendarDates.endOfWeek(monday);
    const mondayDate = CalendarDates.parse(monday);
    const sundayDate = CalendarDates.parse(sunday);
    const shortMonth = new Intl.DateTimeFormat("es-ES", { month: "short", timeZone: "UTC" });
    const startMonth = shortMonth.format(mondayDate);
    const endMonth = shortMonth.format(sundayDate);
    const sameYear = mondayDate.getUTCFullYear() === sundayDate.getUTCFullYear();
    const sameMonth = sameYear && mondayDate.getUTCMonth() === sundayDate.getUTCMonth();

    if (sameMonth) {
      return `Semana del ${mondayDate.getUTCDate()} al ${sundayDate.getUTCDate()} de ${startMonth}`;
    }

    if (sameYear) {
      return `Semana del ${mondayDate.getUTCDate()} de ${startMonth} al ${sundayDate.getUTCDate()} de ${endMonth}`;
    }

    return `Semana del ${mondayDate.getUTCDate()} de ${startMonth} de ${mondayDate.getUTCFullYear()} al ${sundayDate.getUTCDate()} de ${endMonth} de ${sundayDate.getUTCFullYear()}`;
  }
}
