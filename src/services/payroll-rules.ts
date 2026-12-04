export type PeriodRuleInput = { startDate: Date; endDate: Date; frequency: "WEEKLY" | "BIWEEKLY" | "SEMIMONTHLY" | "MONTHLY"; periodStartDay: number };

export function validatePayrollPeriod(input: PeriodRuleInput): string | null {
  const start = new Date(Date.UTC(input.startDate.getUTCFullYear(), input.startDate.getUTCMonth(), input.startDate.getUTCDate()));
  const end = new Date(Date.UTC(input.endDate.getUTCFullYear(), input.endDate.getUTCMonth(), input.endDate.getUTCDate()));
  const days = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
  if (days < 1) return "End date must be on or after the start date.";
  switch (input.frequency) {
    case "MONTHLY": {
      if (start.getUTCDate() !== input.periodStartDay) return `Monthly periods must start on day ${input.periodStartDay}.`;
      const next = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, input.periodStartDay));
      next.setUTCDate(next.getUTCDate() - 1);
      if (end.getTime() !== next.getTime()) return "Monthly period end must be the day before the next period start.";
      return null;
    }
    case "WEEKLY":
      if (start.getUTCDay() !== 1 || days !== 7) return "Weekly periods must run Monday through Sunday.";
      return null;
    case "BIWEEKLY":
      if (start.getUTCDay() !== 1 || days !== 14) return "Biweekly periods must run for 14 days from a Monday.";
      return null;
    case "SEMIMONTHLY": {
      const lastDay = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate();
      if (start.getUTCDate() === 1 && end.getUTCDate() === 15 && end.getUTCMonth() === start.getUTCMonth() && days === 15) return null;
      if (start.getUTCDate() === 16 && end.getUTCDate() === lastDay && end.getUTCMonth() === start.getUTCMonth() && days === lastDay - 15) return null;
      return "Semimonthly periods must cover days 1–15 or 16 through month end.";
    }
  }
}
