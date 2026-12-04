export type PayrollLineInput = {
  componentId: string;
  name: string;
  type: "EARNING" | "DEDUCTION";
  method: "FIXED" | "PERCENTAGE_OF_BASE" | "MANUAL";
  amountMinor?: number;
  rateBasisPoints?: number;
  manualAmountMinor?: number;
};

export type PayrollEmployeeInput = {
  employeeId: string;
  employeeNumber: string;
  employeeName: string;
  baseSalaryMinor: number;
  lines: PayrollLineInput[];
};

export type PayrollEmployeeCalculation = {
  employeeId: string;
  employeeNumber: string;
  employeeName: string;
  basePayMinor: number;
  earningsMinor: number;
  grossPayMinor: number;
  deductionsMinor: number;
  netPayMinor: number;
  breakdown: Array<{ componentId: string; name: string; type: "EARNING" | "DEDUCTION"; method: string; amountMinor: number }>;
};

function assertMoney(value: number, label: string) {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error(`${label} must be a non-negative safe integer in minor units.`);
}

function safeSum(values: number[], label: string) {
  const sum = values.reduce((total, value) => total + value, 0);
  if (!Number.isSafeInteger(sum)) throw new Error(`${label} exceeds the supported integer range.`);
  return sum;
}

function roundBasisPoints(base: number, rate: number) {
  if (!Number.isSafeInteger(rate) || rate < 0 || rate > 100_000) throw new Error("Percentage rate must be between 0 and 1000 percent.");
  // Exact integer arithmetic, rounded to the nearest minor unit with ties upward.
  const numerator = BigInt(base) * BigInt(rate);
  const result = (numerator + BigInt(5_000)) / BigInt(10_000);
  if (result > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("Calculated component exceeds the supported integer range.");
  return Number(result);
}

export function calculateEmployeePayroll(input: PayrollEmployeeInput): PayrollEmployeeCalculation {
  assertMoney(input.baseSalaryMinor, "Base salary");
  const breakdown = input.lines.map((line) => {
    let amount: number;
    if (line.method === "MANUAL") {
      if (line.manualAmountMinor === undefined) throw new Error(`Manual amount is missing for ${line.name}.`);
      amount = line.manualAmountMinor;
    } else if (line.method === "FIXED") {
      if (line.amountMinor === undefined) throw new Error(`Fixed amount is missing for ${line.name}.`);
      amount = line.amountMinor;
    } else {
      if (line.rateBasisPoints === undefined) throw new Error(`Percentage rate is missing for ${line.name}.`);
      amount = roundBasisPoints(input.baseSalaryMinor, line.rateBasisPoints);
    }
    assertMoney(amount, line.name);
    return { componentId: line.componentId, name: line.name, type: line.type, method: line.method, amountMinor: amount };
  });
  const earningsMinor = safeSum(breakdown.filter((line) => line.type === "EARNING").map((line) => line.amountMinor), "Earnings");
  const deductionsMinor = safeSum(breakdown.filter((line) => line.type === "DEDUCTION").map((line) => line.amountMinor), "Deductions");
  const grossPayMinor = safeSum([input.baseSalaryMinor, earningsMinor], "Gross pay");
  if (deductionsMinor > grossPayMinor) throw new Error(`Deductions exceed gross pay for ${input.employeeName}.`);
  return { employeeId: input.employeeId, employeeNumber: input.employeeNumber, employeeName: input.employeeName, basePayMinor: input.baseSalaryMinor, earningsMinor, grossPayMinor, deductionsMinor, netPayMinor: grossPayMinor - deductionsMinor, breakdown };
}

export function calculatePayroll(inputs: PayrollEmployeeInput[]) {
  const employees = inputs.map(calculateEmployeePayroll);
  return {
    employees,
    totals: {
      basePayMinor: safeSum(employees.map((employee) => employee.basePayMinor), "Base pay total"),
      earningsMinor: safeSum(employees.map((employee) => employee.earningsMinor), "Earnings total"),
      grossPayMinor: safeSum(employees.map((employee) => employee.grossPayMinor), "Gross pay total"),
      deductionsMinor: safeSum(employees.map((employee) => employee.deductionsMinor), "Deductions total"),
      netPayMinor: safeSum(employees.map((employee) => employee.netPayMinor), "Net pay total"),
    },
  };
}
