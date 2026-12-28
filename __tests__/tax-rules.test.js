import taxRulesByYear from "../rules/taxRules.json";
import {
  getBusinessRules,
  getEmployeeRules,
  getTaxRules,
  latestTaxYear,
  supportedTaxYears,
  validateTaxRules,
} from "../rules";
import { calculateTaxPrepayment } from "../utils/business";
import { calculateIncomeTaxFromPolicy } from "../utils/taxPolicy";

describe("annual tax rules", () => {
  it("loads every supported year as a complete, valid rules object", () => {
    expect(validateTaxRules()).toBe(true);
    expect(supportedTaxYears).toEqual([2027, 2026, 2025, 2024, 2023, 2022, 2021]);
    expect(latestTaxYear).toBe(2026);

    supportedTaxYears.forEach((year) => {
      const rules = getTaxRules(year);
      expect(rules.year).toBe(year);
      expect(rules.sources.length).toBeGreaterThan(0);
      rules.sources.forEach((source) => {
        expect(source.name).toEqual(expect.any(String));
        expect(source.url).toMatch(/^https:\/\//);
      });
      expect(rules.employee.insurance).toBeDefined();
      expect(rules.employee.incomeTax).toBeDefined();
      expect(rules.business.insurance.monthlyAmounts.length).toBeGreaterThan(0);
      expect(rules.business.incomeTax).toBeDefined();
      expect(rules.business.taxPrepayment.minimumAssessmentAmount).toBe(30);
      expect(rules.sources).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            url: expect.stringContaining("prokataboli-foroy-eisodimatos"),
          }),
        ]),
      );
      expect(rules.ui.employee).toBeDefined();
      expect(rules.ui.business).toBeDefined();
    });
  });

  it("makes 2027 opt-in and carries documented 2026 estimate inputs", () => {
    expect(getTaxRules(2027).estimateFromYear).toBe(2026);
    const insurance2027 = getEmployeeRules(2027).insurance;
    expect(insurance2027).toMatchObject({
      employeeRate: 0.1337, employeeRateChange: { fromMonth: 4, rate: 0.1287 },
      employerRate: 0.2179, monthlyContributionCap: 7761.94,
    });
    expect(insurance2027.engineer.components.find(({ id }) => id === "other")).toMatchObject({
      employeeRate: 0.0165, employeeRateAfterChange: 0.0115, employerRate: 0.0141,
    });
    expect(insurance2027.engineer.supplementaryMonthlyAmounts).toEqual(getEmployeeRules(2026).insurance.engineer.supplementaryMonthlyAmounts);
    expect(insurance2027.engineer.lumpSumMonthlyAmounts).toEqual(getEmployeeRules(2026).insurance.engineer.lumpSumMonthlyAmounts);
    expect(getBusinessRules(2027).insurance).toEqual(getBusinessRules(2026).insurance);
    expect(getBusinessRules(2027).minimumPresumedIncome.monthlyMinimumSalary).toBe(920);
  });

  it.each([
    [2026, 3, 20000, 1800],
    [2026, 3, 25000, 2800],
    [2027, 2, 20000, 2500],
    [2027, 3, 20000, 0],
    [2027, 3, 20001, 0.2],
    [2027, 3, 25000, 1000],
    [2027, 4, 25000, 900],
  ])("calculates %i bracket tax with %i children on €%i", (year, children, taxableIncome, tax) => {
    for (const getRules of [getEmployeeRules, getBusinessRules]) {
      expect(calculateIncomeTaxFromPolicy({
        taxableIncome,
        policy: getRules(year).incomeTax,
        ageGroup: "A30P",
        children,
      }).tax).toBeCloseTo(tax, 2);
    }
  });

  it("applies 50% advance tax only from the 2027 tax year", () => {
    const prepayment = (year) => calculateTaxPrepayment({
      incomeTax: 2000,
      withholdingTax: 0,
      prePaidTaxDiscount: false,
      ...getBusinessRules(year).taxPrepayment,
    });
    expect(prepayment(2026)).toBe(1100);
    expect(prepayment(2027)).toBe(1000);
  });

  it("contains the corrected 2025 and 2026 contribution values", () => {
    expect(getEmployeeRules(2025).insurance).toEqual({
      employeeRate: 0.1337,
      employerRate: 0.2179,
      monthlyContributionCap: 7572.62,
    });
    expect(getEmployeeRules(2026).insurance).toMatchObject({
      employeeRate: 0.1337,
      employerRate: 0.2179,
      monthlyContributionCap: 7761.94,
    });
    expect(getBusinessRules(2026).insurance.monthlyAmounts).toEqual([
      150.46, 250.77, 300.93, 360.63, 433.47, 519.45, 675.87,
    ]);
    expect(
      getBusinessRules(2026).insurance.monthlyUnemploymentContribution,
    ).toBe(10);
  });

  it("uses the completed 2026 employee age and children tables", () => {
    const policy = getEmployeeRules(2026).incomeTax;
    const result = calculateIncomeTaxFromPolicy({
      taxableIncome: 25000,
      policy,
      ageGroup: "A26_30",
      children: 2,
    });

    expect(result.tax).toBe(2900);
    expect(result.brackets[1].rate).toBe(0.09);
    expect(result.brackets[2].rate).toBe(0.22);
    expect(getTaxRules(2026).ui.employee.maximumChildren).toBeNull();
    expect(getTaxRules(2026).ui.business.maximumChildren).toBeNull();
  });

  it("requires formula-based rules when a child-count UI is uncapped", () => {
    const malformedRules = JSON.parse(JSON.stringify(taxRulesByYear));
    delete malformedRules[2026].employee.incomeTax.additionalChildren;

    expect(() => validateTaxRules(malformedRules)).toThrow(
      "requires formula-based tax and credit rules",
    );
  });

  it("keeps the first-three-years business relief enabled for 2026", () => {
    expect(getBusinessRules(2026).firstYearsDiscount).toEqual({
      enabled: true,
      maximumGrossIncome: 10000,
      taxMultiplier: 0.5,
    });
  });

  it("configures nationwide and island VAT rates", () => {
    expect(getBusinessRules(2026).invoice).toEqual(
      expect.objectContaining({
        vatRates: [0.24, 0.13, 0.06, 0.04],
        islandVatRates: {
          "0.24": 0.17,
          "0.13": 0.09,
          "0.06": 0.04,
          "0.04": 0.03,
        },
      }),
    );
  });

  it("rejects an incomplete island VAT mapping", () => {
    const malformedRules = JSON.parse(JSON.stringify(taxRulesByYear));
    delete malformedRules[2026].business.invoice.islandVatRates["0.24"];

    expect(() => validateTaxRules(malformedRules)).toThrow(
      "2026.business.invoice.islandVatRates.0.24",
    );
  });

  it("rejects malformed yearly data before calculations run", () => {
    const malformedRules = JSON.parse(JSON.stringify(taxRulesByYear));
    malformedRules[2026].employee.insurance.employeeRate = 1.1;

    expect(() => validateTaxRules(malformedRules)).toThrow(
      "2026.employee.insurance.employeeRate",
    );
  });

  it("rejects a negative monthly unemployment contribution", () => {
    const malformedRules = JSON.parse(JSON.stringify(taxRulesByYear));
    malformedRules[2026].business.insurance.monthlyUnemploymentContribution =
      -1;

    expect(() => validateTaxRules(malformedRules)).toThrow(
      "2026.business.insurance.monthlyUnemploymentContribution",
    );
  });

  it("rejects a malformed advance-tax minimum", () => {
    const malformedRules = JSON.parse(JSON.stringify(taxRulesByYear));
    malformedRules[2026].business.taxPrepayment.minimumAssessmentAmount = -1;

    expect(() => validateTaxRules(malformedRules)).toThrow(
      "2026.business.taxPrepayment.minimumAssessmentAmount",
    );
  });

  it("rejects a year without traceable official sources", () => {
    const malformedRules = JSON.parse(JSON.stringify(taxRulesByYear));
    malformedRules[2026].sources = [];

    expect(() => validateTaxRules(malformedRules)).toThrow("2026.sources");
  });

  it("rejects unsupported years with a useful error", () => {
    expect(() => getTaxRules(2028)).toThrow("Unsupported taxation year: 2028");
  });
});
