import { calculateEmployeeForGrossMonth } from "../hooks/useCalculateEmployee";

const createEmployeeInput = (overrides = {}) => ({
  salaryMonthCount: 14,
  taxationYear: 2025,
  numberOfChildren: 0,
  ageGroup: "A30P",
  discountOptions: { returnBaseInland: false },
  ...overrides,
});

describe("calculateEmployeeForGrossMonth", () => {
  it("uses the selected year's insurance, brackets, and credit", () => {
    const result = calculateEmployeeForGrossMonth(createEmployeeInput(), 2000);

    expect(result.calculatedState.insurance).toEqual({
      month: 267,
      year: 3738,
    });
    expect(result.calculatedState.initialTax.year).toBe(4294);
    expect(result.calculatedState.taxAfterDiscount).toBe(3762);
    expect(result.calculatedState.childrenDiscountAmount.month).toBeCloseTo(
      result.calculatedState.childrenDiscountAmount.year / 14,
      8,
    );
    expect(result.finalIncomeMonthly).toBe(1464);
    expect(result.finalIncomeYearly).toBe(20500);
  });

  it("uses the 2026 age and children policy from JSON", () => {
    const result = calculateEmployeeForGrossMonth(
      createEmployeeInput({
        taxationYear: 2026,
        numberOfChildren: 2,
        ageGroup: "A26_30",
      }),
      2000,
    );

    expect(result.calculatedState.initialTax.year).toBe(2738);
    expect(result.calculatedState.taxAfterDiscount).toBe(1863);
    expect(result.finalIncomeMonthly).toBe(1600);
    expect(result.finalIncomeYearly).toBe(22399);
  });

  it("supports six or more children in the 2026 brackets and tax credit", () => {
    const result = calculateEmployeeForGrossMonth(
      createEmployeeInput({
        taxationYear: 2026,
        numberOfChildren: 6,
        ageGroup: "A30P",
      }),
      2000,
    );

    expect(result.calculatedState.initialTax.year).toBe(597);
    expect(result.calculatedState.childrenDiscountAmount.year).toBe(597);
    expect(result.calculatedState.finalTax.year).toBe(0);
  });

  it.each([
    [18000, 0, 0, 0],
    [25000, 298, 298, 0],
    [32500, 1469, 1257, 212],
  ])("reports only the applied credit on €%i annual gross", (gross, initial, applied, final) => {
    const { calculatedState: state } = calculateEmployeeForGrossMonth(
      createEmployeeInput({ taxationYear: 2026, numberOfChildren: 4 }),
      gross / 14,
    );

    expect(state.initialTax.year).toBe(initial);
    expect(state.childrenDiscountAmount.year).toBe(applied);
    expect(state.currentInsuranceDiscount).toBe(applied);
    expect(state.finalTax.year).toBe(final);
    expect(state.childrenDiscountAmount.month).toBeCloseTo(applied / 14, 8);
  });

  it("reports the applied credit for the salaried engineer profile", () => {
    const { calculatedState: state } = calculateEmployeeForGrossMonth(
      createEmployeeInput({ taxationYear: 2026, numberOfChildren: 4, insuranceProfile: "engineer" }),
      25000 / 14,
    );

    expect(state.initialTax.year).toBeGreaterThan(0);
    expect(state.finalTax.year).toBe(0);
    expect(state.childrenDiscountAmount.year).toBe(state.initialTax.year);
  });

  it("never reports a negative tax reduction after it phases out", () => {
    const result = calculateEmployeeForGrossMonth(createEmployeeInput(), 6000);

    expect(result.calculatedState.childrenDiscountAmount).toEqual({
      month: 0,
      year: 0,
    });
  });

  test.each([12, 14, 14.5])(
    "calculates employer cost and tax wedge for %s salaries",
    (salaryMonthCount) => {
      const result = calculateEmployeeForGrossMonth(
        createEmployeeInput({ salaryMonthCount }),
        2000,
      );
      const { calculatedState } = result;

      expect(calculatedState.employerObligations.month).toBe(436);
      expect(calculatedState.employerObligations.year).toBe(
        436 * salaryMonthCount,
      );
      expect(calculatedState.totalEmployerCost).toEqual({
        month: 2436,
        year: 2436 * salaryMonthCount,
      });
      expect(calculatedState.taxWedge.month).toBe(
        2436 - result.finalIncomeMonthly,
      );
      expect(calculatedState.taxWedge.year).toBe(
        2436 * salaryMonthCount - result.finalIncomeYearly,
      );
      expect(calculatedState.taxWedgePercentage.month).toBeCloseTo(
        (calculatedState.taxWedge.month / 2436) * 100,
        2,
      );
      expect(calculatedState.taxWedgePercentage.year).toBeCloseTo(
        (calculatedState.taxWedge.year / (2436 * salaryMonthCount)) * 100,
        2,
      );
    },
  );
});

describe("2027 mid-year employee contribution rate", () => {
  test.each([12, 14, 14.5])("applies both rates with %s annual salaries", (salaryMonthCount) => {
    const result = calculateEmployeeForGrossMonth(createEmployeeInput({ taxationYear: 2027, salaryMonthCount }), 2000);
    const state = result.calculatedState;
    const expected = 3 * 267.4 + (salaryMonthCount - 3) * 257.4;
    expect(state.insurance.year).toBeCloseTo(expected, 2);
    expect(state.insurance.month * salaryMonthCount).toBeCloseTo(expected, 6);
    expect(state.taxableIncome.year).toBeCloseTo(2000 * salaryMonthCount - expected, 2);
    expect(state.employerObligations.year).toBe(436 * salaryMonthCount);
    expect(state.monthlyAmountsAreAverages).toBe(true);
    expect(result.finalIncomeYearly).toBeCloseTo(2000 * salaryMonthCount - expected - state.finalTax.year, 0);
  });
  test("keeps the existing contribution ceiling in the split calculation", () => {
    const state = calculateEmployeeForGrossMonth(createEmployeeInput({ taxationYear: 2027 }), 10000).calculatedState;
    expect(state.insurance.year).toBeCloseTo(7761.94 * (3 * .1337 + 11 * .1287), 2);
  });
  test("reduces only the engineer's other contributions, not fixed categories or employer rates", () => {
    const input = createEmployeeInput({ taxationYear: 2027, insuranceProfile: "engineer" });
    const newResult = calculateEmployeeForGrossMonth(input, 2000).calculatedState;
    const previous = calculateEmployeeForGrossMonth({ ...input, taxationYear: 2026 }, 2000).calculatedState;
    expect(newResult.insurance.year).toBeCloseTo(previous.insurance.year - 110, 2);
    expect(newResult.employerObligations.year).toBe(previous.employerObligations.year);
    expect(newResult.contributionBreakdown.rows.find(({ id }) => id === "other").employee).toEqual({
      ordinaryMonth: 33, ordinaryMonthAfterChange: 23, year: 352,
    });
  });
});
