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

  it("duran un día las asambleas de circuito y la conmemoración", () => {
    expect(ImportantDateRules.isSingleDay("circuitAssemblyWithBranch")).toBe(true);
    expect(ImportantDateRules.isSingleDay("circuitAssemblyWithOverseer")).toBe(true);
    expect(ImportantDateRules.isSingleDay("memorial")).toBe(true);
    expect(ImportantDateRules.isSingleDay("regionalAssembly")).toBe(false);
    expect(ImportantDateRules.isSingleDay("overseerVisit")).toBe(false);
  });

  it("normaliza el rango de los tipos de un solo día al día de inicio", () => {
    expect(
      ImportantDateRules.normalizeRange("circuitAssemblyWithBranch", "2026-03-10", "2026-03-12"),
    ).toEqual({ startDate: "2026-03-10", endDate: "2026-03-10" });
    expect(ImportantDateRules.normalizeRange("memorial", "2026-04-02", "2026-04-05")).toEqual({
      startDate: "2026-04-02",
      endDate: "2026-04-02",
    });
    expect(ImportantDateRules.normalizeRange("regionalAssembly", "2026-03-10", "2026-03-12")).toEqual({
      startDate: "2026-03-10",
      endDate: "2026-03-12",
    });
  });
});
