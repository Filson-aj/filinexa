import { describe, expect, it } from "vitest";
import { validatePayrollPeriod } from "@/services/payroll-rules";

const d = (value: string) => new Date(`${value}T00:00:00.000Z`);
describe("payroll period rules", () => {
  it("accepts the configured monthly window and rejects a mismatched range", () => {
    const good = { startDate: d("2026-02-01"), endDate: d("2026-02-28"), frequency: "MONTHLY" as const, periodStartDay: 1 };
    expect(validatePayrollPeriod(good)).toBeNull();
    expect(validatePayrollPeriod({ ...good, endDate: d("2026-02-27") })).toMatch(/Monthly period end/);
  });
  it("handles leap-year monthly periods", () => {
    expect(validatePayrollPeriod({ startDate: d("2028-02-01"), endDate: d("2028-02-29"), frequency: "MONTHLY", periodStartDay: 1 })).toBeNull();
  });
  it("checks weekly, biweekly, and semimonthly conventions", () => {
    expect(validatePayrollPeriod({ startDate: d("2026-12-07"), endDate: d("2026-12-13"), frequency: "WEEKLY", periodStartDay: 1 })).toBeNull();
    expect(validatePayrollPeriod({ startDate: d("2026-12-07"), endDate: d("2026-12-20"), frequency: "BIWEEKLY", periodStartDay: 1 })).toBeNull();
    expect(validatePayrollPeriod({ startDate: d("2026-02-16"), endDate: d("2026-02-28"), frequency: "SEMIMONTHLY", periodStartDay: 1 })).toBeNull();
    expect(validatePayrollPeriod({ startDate: d("2026-12-08"), endDate: d("2026-12-14"), frequency: "WEEKLY", periodStartDay: 1 })).toMatch(/Monday through Sunday/);
  });
});
