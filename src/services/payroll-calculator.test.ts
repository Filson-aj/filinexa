import { describe, expect, it } from "vitest";
import { calculateEmployeePayroll, calculatePayroll } from "@/services/payroll-calculator";

describe("deterministic payroll calculation", () => {
  const employee = { employeeId: "e1", employeeNumber: "E-1", employeeName: "Test Person", baseSalaryMinor: 100_000, lines: [
    { componentId: "fixed", name: "Transport", type: "EARNING" as const, method: "FIXED" as const, amountMinor: 5_000 },
    { componentId: "percent", name: "Housing", type: "EARNING" as const, method: "PERCENTAGE_OF_BASE" as const, rateBasisPoints: 1_500 },
    { componentId: "manual", name: "Other deduction", type: "DEDUCTION" as const, method: "MANUAL" as const, manualAmountMinor: 2_500 },
  ] };

  it("calculates fixed, percentage and manual components and reconciles totals", () => {
    const result = calculatePayroll([employee]);
    expect(result.employees[0]).toMatchObject({ basePayMinor: 100_000, earningsMinor: 20_000, grossPayMinor: 120_000, deductionsMinor: 2_500, netPayMinor: 117_500 });
    expect(result.totals.netPayMinor).toBe(result.totals.grossPayMinor - result.totals.deductionsMinor);
  });

  it("uses integer half-up rounding for percentage amounts", () => {
    const base = { ...employee, baseSalaryMinor: 1, lines: [{ componentId: "p", name: "Percent", type: "EARNING" as const, method: "PERCENTAGE_OF_BASE" as const, rateBasisPoints: 5_000 }] };
    expect(calculateEmployeePayroll(base).earningsMinor).toBe(1);
  });

  it("rejects negative, unsafe, and non-integer money", () => {
    for (const baseSalaryMinor of [-1, Number.MAX_SAFE_INTEGER + 1, 2.5]) {
      expect(() => calculateEmployeePayroll({ ...employee, baseSalaryMinor })).toThrow(/safe integer/);
    }
  });

  it("rejects deductions that exceed gross pay", () => {
    const input = { ...employee, lines: [{ componentId: "deduct", name: "Manual deduction", type: "DEDUCTION" as const, method: "MANUAL" as const, manualAmountMinor: 100_001 }] };
    expect(() => calculateEmployeePayroll(input)).toThrow(/Deductions exceed gross pay/);
  });

  it("rejects missing manual values and invalid rates", () => {
    expect(() => calculateEmployeePayroll({ ...employee, lines: [{ componentId: "m", name: "Manual", type: "EARNING", method: "MANUAL" }] })).toThrow(/Manual amount is missing/);
    expect(() => calculateEmployeePayroll({ ...employee, lines: [{ componentId: "p", name: "Percent", type: "EARNING", method: "PERCENTAGE_OF_BASE", rateBasisPoints: 100_001 }] })).toThrow(/Percentage rate/);
  });
});
