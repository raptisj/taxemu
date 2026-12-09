import { calcProgressiveTax, toFixedNumber } from "./employee";

export const buildTaxBreakdown = (taxableIncome, brackets) => {
  let previousLimit = 0;

  return brackets.flatMap((bracket) => {
    if (taxableIncome <= previousLimit) return [];

    const upperLimit = bracket.upTo ?? Infinity;
    const amount = Math.max(
      0,
      Math.min(taxableIncome, upperLimit) - previousLimit,
    );
    const from = previousLimit;
    previousLimit = upperLimit;

    return amount
      ? [
          {
            from,
            to: bracket.upTo,
            amount: toFixedNumber(amount, 2),
            rate: bracket.rate,
            tax: toFixedNumber(amount * bracket.rate, 2),
          },
        ]
      : [];
  });
};

const assertTaxContext = (taxableIncome, ageGroup, children) => {
  if (!Number.isFinite(taxableIncome) || taxableIncome < 0) {
    throw new Error("taxableIncome must be non-negative");
  }
  if (!Number.isInteger(children) || children < 0) {
    throw new Error("children must be a non-negative integer");
  }
  if (!ageGroup) {
    throw new Error("invalid ageGroup");
  }
};

const selectDemographicBrackets = (policy, ageGroup, children) => {
  const group = policy.bracketsByAgeAndChildren[ageGroup];
  if (!group) {
    throw new Error("invalid ageGroup");
  }

  const exact = group[String(children)];
  if (exact) return exact;

  const additionalChildren = policy.additionalChildren;
  if (additionalChildren && children > additionalChildren.baseChildren) {
    const baseBrackets = group[String(additionalChildren.baseChildren)];
    if (!baseBrackets) {
      throw new Error(
        `No base tax brackets configured for ${additionalChildren.baseChildren} children`,
      );
    }

    const brackets = baseBrackets.map((bracket) => ({ ...bracket }));
    const targetBracket = brackets.find(
      (bracket) => bracket.upTo === additionalChildren.bracketUpTo,
    );
    if (!targetBracket) {
      throw new Error(
        `No tax bracket ending at ${additionalChildren.bracketUpTo}`,
      );
    }
    targetBracket.rate = toFixedNumber(
      Math.max(
        additionalChildren.minimumRate,
        additionalChildren.baseRate -
          additionalChildren.decrementPerAdditionalChild *
            (children - additionalChildren.baseChildren),
      ),
      10,
    );
    return brackets;
  }

  const configuredCounts = Object.keys(group).map(Number);
  const highestCount = Math.max(...configuredCounts);
  if (children > highestCount) return group[String(highestCount)];

  throw new Error(`No tax brackets configured for ${children} children`);
};

const resolveBusinessModifierBrackets = (
  policy,
  ageGroup,
  children,
) => {
  const brackets = policy.brackets.map((bracket) => ({ ...bracket }));
  const childRules = policy.children;

  if (children >= 4) {
    brackets[2].rate = toFixedNumber(
      Math.max(
        childRules.fourOrMore.minimumRate,
        childRules.fourOrMore.thirdBracketBaseRate -
          childRules.fourOrMore.decrementPerAdditionalChild * (children - 4),
      ),
      10,
    );
  } else {
    brackets[1].rate = Math.min(
      brackets[1].rate,
      childRules.secondBracketRates[String(children)] ?? brackets[1].rate,
    );
    brackets[2].rate = Math.min(
      brackets[2].rate,
      childRules.thirdBracketRates[String(children)] ?? brackets[2].rate,
    );
  }

  const { minimumChildren, through } = childRules.zeroRate;
  if (children >= minimumChildren) {
    brackets.forEach((bracket) => {
      if (bracket.upTo !== null && bracket.upTo <= through) bracket.rate = 0;
    });
  }

  // Youth rates apply to the first two brackets, even when total income
  // reaches a higher bracket. Keep any more favorable family rate.
  const ageRates = policy.ageRelief.ratesByAgeGroup[ageGroup];
  if (ageRates) {
    brackets[0].rate = Math.min(brackets[0].rate, ageRates[0]);
    brackets[1].rate = Math.min(brackets[1].rate, ageRates[1]);
  }

  return brackets;
};

export const calculateIncomeTaxFromPolicy = ({
  taxableIncome,
  policy,
  ageGroup = "A30P",
  children = 0,
}) => {
  if (policy.kind === "progressive") {
    return {
      tax: calcProgressiveTax(taxableIncome, policy.brackets),
      brackets: policy.brackets,
    };
  }

  assertTaxContext(taxableIncome, ageGroup, children);

  if (policy.kind === "progressiveByAgeAndChildren") {
    const brackets = selectDemographicBrackets(policy, ageGroup, children);
    return {
      tax: toFixedNumber(calcProgressiveTax(taxableIncome, brackets), 2),
      brackets,
    };
  }

  if (policy.kind === "progressiveWithAgeAndChildren") {
    const brackets = resolveBusinessModifierBrackets(
      policy,
      ageGroup,
      children,
    );
    return {
      tax: toFixedNumber(calcProgressiveTax(taxableIncome, brackets), 2),
      brackets,
    };
  }

  throw new Error(`Unknown income-tax policy: ${policy.kind}`);
};
