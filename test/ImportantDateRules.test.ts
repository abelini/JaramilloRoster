import { describe, expect, it } from "vitest";
import { ImportantDateRules } from "../src/services/ImportantDateRules";

describe("ImportantDateRules", () => {
  it("trata como asamblea los tres tipos que suspenden la semana", () => {
    expect(ImportantDateRules.isAssembly("regionalAssembly")).toBe(true);
    expect(ImportantDateRules.isAssembly("circuitAssemblyWithBranch")).toBe(true);
    expect(ImportantDateRules.isAssembly("circuitAssemblyWithOverseer")).toBe(true);
    expect(ImportantDateRules.isAssembly("overseerVisit")).toBe(false);
    expect(ImportantDateRules.isAssembly("memorial")).toBe(false);
  });

  it("solo las asambleas de circuito duran un día", () => {
    expect(ImportantDateRules.isSingleDay("circuitAssemblyWithBranch")).toBe(true);
    expect(ImportantDateRules.isSingleDay("circuitAssemblyWithOverseer")).toBe(true);
    expect(ImportantDateRules.isSingleDay("regionalAssembly")).toBe(false);
    expect(ImportantDateRules.isSingleDay("overseerVisit")).toBe(false);
    expect(ImportantDateRules.isSingleDay("memorial")).toBe(false);
  });

  it("normaliza el rango de las asambleas de circuito al día de inicio", () => {
    expect(
      ImportantDateRules.normalizeRange("circuitAssemblyWithBranch", "2026-03-10", "2026-03-12"),
    ).toEqual({ startDate: "2026-03-10", endDate: "2026-03-10" });
    expect(ImportantDateRules.normalizeRange("regionalAssembly", "2026-03-10", "2026-03-12")).toEqual({
      startDate: "2026-03-10",
      endDate: "2026-03-12",
    });
  });
});
