import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CalendarDates } from "../src/services/CalendarDates";

describe("CalendarDates con la zona de los usuarios (UTC-7)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("usa el día local y no el día UTC al final del día", () => {
    vi.setSystemTime(new Date("2026-12-09T02:00:00.000Z"));

    expect(CalendarDates.today()).toBe("2026-12-08");
  });

  it("mantiene el mismo día cuando ya ha amanecido en la zona de los usuarios", () => {
    vi.setSystemTime(new Date("2026-12-09T10:00:00.000Z"));

    expect(CalendarDates.today()).toBe("2026-12-09");
  });

  it("formatea un timestamp en la zona de los usuarios", () => {
    expect(CalendarDates.formatTimestamp("2026-12-09T02:00:00.000Z")).toBe("2026-12-08 19:00");
  });

  it("devuelve el valor original si el timestamp no es válido", () => {
    expect(CalendarDates.formatTimestamp("no-es-fecha")).toBe("no-es-fecha");
  });

  it("describe un periodo de dos meses con «y»", () => {
    expect(CalendarDates.formatPeriodLabel("2027-05-01", "2027-06-30")).toBe("mayo y junio de 2027");
  });

  it("describe un periodo de cuatro meses con «a»", () => {
    expect(CalendarDates.formatPeriodLabel("2027-05-01", "2027-08-31")).toBe("mayo a agosto de 2027");
  });

  it("describe un periodo que cruza de año", () => {
    expect(CalendarDates.formatPeriodLabel("2026-12-01", "2027-01-31")).toBe(
      "diciembre de 2026 a enero de 2027",
    );
  });

  it("recorta la fecha a día de la semana y número", () => {
    expect(CalendarDates.formatDayShort("2027-05-06")).toBe("Jue 6");
  });

  it("devuelve el nombre del mes en español", () => {
    expect(CalendarDates.formatMonthName("2027-06-17")).toBe("junio");
  });
});
