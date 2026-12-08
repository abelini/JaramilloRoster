import { describe, expect, it } from "vitest";
import type { CalendarMeeting } from "../src/models/Calendar";
import type { ImportantDate } from "../src/models/ImportantDate";
import type { MeetingSchedule } from "../src/models/MeetingSchedule";
import type { MeetingType, MeetingTypeRole } from "../src/models/MeetingType";
import type { Role } from "../src/models/Role";
import { CalendarDates } from "../src/services/CalendarDates";
import { MeetingCalendarBuilder } from "../src/services/MeetingCalendarBuilder";

const roles: Role[] = [
  { id: 1, code: "entranceUsher", label: "Acomodador de entrada", shortLabel: "Entrada" },
  { id: 2, code: "hallUsher", label: "Acomodador de auditorio", shortLabel: "Auditorio" },
  { id: 3, code: "microphones", label: "Micrófonos", shortLabel: "Micrófonos" },
  { id: 4, code: "studyReader", label: "Lector del estudio bíblico", shortLabel: "Lector EBC" },
  { id: 5, code: "articleReader", label: "Lector de la Atalaya", shortLabel: "Lector Atalaya" },
  { id: 6, code: "chairman", label: "Presidente", shortLabel: "Presidente" },
];

const meetingTypes: MeetingType[] = [
  { id: 1, code: "midweek", label: "Entre semana" },
  { id: 2, code: "weekend", label: "Fin de semana" },
];

const meetingTypeRoles: MeetingTypeRole[] = [
  { meetingTypeId: 1, roleId: 1 },
  { meetingTypeId: 1, roleId: 2 },
  { meetingTypeId: 1, roleId: 3 },
  { meetingTypeId: 1, roleId: 4 },
  { meetingTypeId: 2, roleId: 1 },
  { meetingTypeId: 2, roleId: 2 },
  { meetingTypeId: 2, roleId: 3 },
  { meetingTypeId: 2, roleId: 5 },
  { meetingTypeId: 2, roleId: 6 },
];

const schedules: MeetingSchedule[] = [
  { meetingTypeId: 1, weekday: 4, effectiveFrom: "2020-01-01" },
  { meetingTypeId: 2, weekday: 6, effectiveFrom: "2020-01-01" },
  { meetingTypeId: 2, weekday: 7, effectiveFrom: "2027-01-01" },
];

/** Construye el calendario de un periodo con las fechas importantes indicadas. */
function build(
  periodStart: string,
  periodEnd: string,
  importantDates: ImportantDate[] = [],
  includeSuspended = false,
): CalendarMeeting[] {
  return new MeetingCalendarBuilder().build(
    {
      periodStart,
      periodEnd,
      roles,
      meetingTypes,
      meetingTypeRoles,
      schedules,
      importantDates,
    },
    includeSuspended,
  );
}

/** Crea una fecha importante con identificador incremental. */
function importantDate(
  id: number,
  type: ImportantDate["type"],
  startDate: string,
  endDate = startDate,
): ImportantDate {
  return { id, type, startDate, endDate, note: null };
}

/** Indica si hay alguna reunión en el rango indicado. */
function hasMeetingBetween(meetings: CalendarMeeting[], startDate: string, endDate: string): boolean {
  return meetings.some((meeting) => CalendarDates.isWithin(meeting.date, startDate, endDate));
}

describe("MeetingCalendarBuilder", () => {
  it("genera jueves y sábados antes de 2027", () => {
    const meetings = build("2026-03-01", "2026-03-31");

    expect(meetings.filter((meeting) => meeting.meetingTypeId === 1).map((meeting) => meeting.date)).toEqual([
      "2026-03-05",
      "2026-03-12",
      "2026-03-19",
      "2026-03-26",
    ]);
    expect(meetings.filter((meeting) => meeting.meetingTypeId === 2).map((meeting) => meeting.date)).toEqual([
      "2026-03-07",
      "2026-03-14",
      "2026-03-21",
      "2026-03-28",
    ]);
  });

  it("genera los domingos desde 2027", () => {
    const meetings = build("2027-01-01", "2027-01-31");
    const weekend = meetings.filter((meeting) => meeting.meetingTypeId === 2);

    expect(weekend.map((meeting) => meeting.date)).toEqual([
      "2027-01-03",
      "2027-01-10",
      "2027-01-17",
      "2027-01-24",
      "2027-01-31",
    ]);
    expect(weekend.every((meeting) => CalendarDates.weekday(meeting.date) === 7)).toBe(true);
  });

  it("una semana de asamblea no genera reuniones", () => {
    const meetings = build("2026-03-01", "2026-03-31", [
      importantDate(1, "regionalAssembly", "2026-03-10"),
    ]);

    expect(hasMeetingBetween(meetings, "2026-03-09", "2026-03-15")).toBe(false);
    expect(meetings).toHaveLength(6);
  });

  it("una asamblea prevalece sobre una visita en la misma semana", () => {
    const meetings = build("2026-03-01", "2026-03-31", [
      importantDate(1, "regionalAssembly", "2026-03-10"),
      importantDate(2, "overseerVisit", "2026-03-11"),
    ]);

    expect(hasMeetingBetween(meetings, "2026-03-09", "2026-03-15")).toBe(false);
  });

  it("las dos asambleas de circuito suspenden la semana completa", () => {
    const meetings = build("2026-03-01", "2026-03-31", [
      importantDate(1, "circuitAssemblyWithBranch", "2026-03-10"),
      importantDate(2, "circuitAssemblyWithOverseer", "2026-03-24"),
    ]);

    expect(hasMeetingBetween(meetings, "2026-03-09", "2026-03-15")).toBe(false);
    expect(hasMeetingBetween(meetings, "2026-03-23", "2026-03-29")).toBe(false);
    expect(meetings).toHaveLength(4);
  });

  it("la visita mueve la reunión de entre semana al martes y excluye lectores", () => {
    const meetings = build("2026-03-01", "2026-03-31", [
      importantDate(1, "overseerVisit", "2026-03-18"),
    ]);

    const midweek = meetings.find((meeting) => meeting.date === "2026-03-17");
    const weekend = meetings.find((meeting) => meeting.date === "2026-03-21");

    expect(midweek?.meetingTypeId).toBe(1);
    expect(midweek?.excludedRoleIds).toEqual([4]);
    expect(midweek?.requiredRoleIds).toEqual([1, 2, 3]);
    expect(meetings.some((meeting) => meeting.date === "2026-03-19")).toBe(false);

    expect(weekend?.excludedRoleIds).toEqual([5]);
    expect(weekend?.requiredRoleIds).toEqual([1, 2, 3, 6]);
  });

  it("la conmemoración entre semana suspende el jueves", () => {
    const meetings = build("2026-03-01", "2026-03-31", [importantDate(1, "memorial", "2026-03-19")]);

    expect(meetings.some((meeting) => meeting.date === "2026-03-19")).toBe(false);
    expect(meetings.some((meeting) => meeting.date === "2026-03-21")).toBe(true);
  });

  it("la conmemoración en fin de semana suspende el sábado", () => {
    const meetings = build("2026-03-01", "2026-03-31", [importantDate(1, "memorial", "2026-03-21")]);

    expect(meetings.some((meeting) => meeting.date === "2026-03-21")).toBe(false);
    expect(meetings.some((meeting) => meeting.date === "2026-03-19")).toBe(true);
  });

  it("la conmemoración de domingo suspende el domingo desde 2027", () => {
    const meetings = build("2027-01-01", "2027-01-31", [importantDate(1, "memorial", "2027-01-10")]);

    expect(meetings.some((meeting) => meeting.date === "2027-01-10")).toBe(false);
    expect(meetings.some((meeting) => meeting.date === "2027-01-07")).toBe(true);
  });

  it("combina visita y conmemoración en la misma semana", () => {
    const meetings = build("2026-03-01", "2026-03-31", [
      importantDate(1, "overseerVisit", "2026-03-18"),
      importantDate(2, "memorial", "2026-03-19"),
    ]);

    expect(meetings.some((meeting) => meeting.date === "2026-03-17")).toBe(false);

    const weekend = meetings.find((meeting) => meeting.date === "2026-03-21");
    expect(weekend?.excludedRoleIds).toEqual([5]);
  });

  it("incluye como suspendidas las reuniones de una semana de asamblea", () => {
    const meetings = build(
      "2026-03-01",
      "2026-03-31",
      [importantDate(1, "regionalAssembly", "2026-03-10")],
      true,
    );
    const week = meetings.filter((meeting) => CalendarDates.isWithin(meeting.date, "2026-03-09", "2026-03-15"));

    expect(week.map((meeting) => meeting.date)).toEqual(["2026-03-12", "2026-03-14"]);
    expect(week.every((meeting) => meeting.suspended === true)).toBe(true);
    expect(week.every((meeting) => meeting.suspension === "regionalAssembly")).toBe(true);
    expect(week.every((meeting) => meeting.requiredRoleIds.length === 0)).toBe(true);
  });

  it("distingue la asamblea de circuito y la conmemoración en las filas suspendidas", () => {
    const circuit = build(
      "2026-03-01",
      "2026-03-31",
      [importantDate(1, "circuitAssemblyWithOverseer", "2026-03-10")],
      true,
    );
    const circuitWeek = circuit.filter((meeting) =>
      CalendarDates.isWithin(meeting.date, "2026-03-09", "2026-03-15"),
    );
    expect(circuitWeek.every((meeting) => meeting.suspension === "circuitAssembly")).toBe(true);

    const memorial = build("2026-03-01", "2026-03-31", [importantDate(1, "memorial", "2026-03-19")], true);
    const suspended = memorial.find((meeting) => meeting.date === "2026-03-19");
    expect(suspended?.suspended).toBe(true);
    expect(suspended?.suspension).toBe("memorial");
  });

  it("la reunión suspendida de una visita conserva el martes", () => {
    const meetings = build(
      "2026-03-01",
      "2026-03-31",
      [importantDate(1, "overseerVisit", "2026-03-18"), importantDate(2, "memorial", "2026-03-19")],
      true,
    );
    const suspended = meetings.find((meeting) => meeting.date === "2026-03-17");

    expect(suspended?.meetingTypeId).toBe(1);
    expect(suspended?.suspended).toBe(true);
    expect(meetings.some((meeting) => meeting.date === "2026-03-19")).toBe(false);
  });

  it("sin reuniones suspendidas las filas vacías no aparecen por defecto", () => {
    const meetings = build("2026-03-01", "2026-03-31", [
      importantDate(1, "memorial", "2026-03-21"),
    ]);

    expect(meetings.some((meeting) => meeting.suspended === true)).toBe(false);
  });
});
