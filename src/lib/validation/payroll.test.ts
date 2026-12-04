import { describe, expect, it } from "vitest";
import { componentSchema, compensationSchema, payrollSettingsSchema } from "@/lib/validation/payroll";

describe("payroll input validation", () => {
  it("requires an explicit amount shape for each component method", () => {
    expect(componentSchema.safeParse({ name: "Allowance", type: "EARNING", method: "FIXED", amountMinor: 10_000, effectiveFrom: "2026-01-01" }).success).toBe(true);
    expect(componentSchema.safeParse({ name: "Tax", type: "DEDUCTION", method: "PERCENTAGE_OF_BASE", rateBasisPoints: 500, effectiveFrom: "2026-01-01" }).success).toBe(true);
    expect(componentSchema.safeParse({ name: "Tax", type: "DEDUCTION", method: "FIXED", rateBasisPoints: 500, effectiveFrom: "2026-01-01" }).success).toBe(false);
  });
  it("rejects unsafe money, reversed dates, duplicated components, and unknown keys", () => {
    expect(componentSchema.safeParse({ name: "Allowance", type: "EARNING", method: "FIXED", amountMinor: Number.MAX_SAFE_INTEGER + 2, effectiveFrom: "2026-01-01" }).success).toBe(false);
    expect(componentSchema.safeParse({ name: "Allowance", type: "EARNING", method: "FIXED", amountMinor: 10, effectiveFrom: "2026-02-01", effectiveTo: "2026-01-01" }).success).toBe(false);
    const compensation = { employeeId: "e1", baseSalaryMinor: 50, effectiveFrom: "2026-01-01", components: [{ componentId: "x" }, { componentId: "x" }] };
    expect(compensationSchema.safeParse(compensation).success).toBe(false);
    expect(payrollSettingsSchema.safeParse({ currency: "NGN", periodStartDay: 1, minorUnitDigits: 2, unexpected: true }).success).toBe(false);
  });
});
