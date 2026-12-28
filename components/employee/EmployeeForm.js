import {
  Box,
  Text,
  Grid,
  Flex,
  Divider,
  GridItem,
  Checkbox,
  FormControl,
  FormErrorMessage,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
} from "@chakra-ui/react";
import Link from "next/link";
import { useState } from "react";
import { useStore } from "store";
import { useCalculatorSwitch } from "../../hooks/useCalculatorSwitch";
import CalculatorSwitchDialog from "../navigation/CalculatorSwitchDialog";
import FormElements from "components/input";
import { ChevronDownIcon } from "@chakra-ui/icons";
import { useEmployeeActions, useCalculateEmployee } from "hooks";
import { getTaxRules, supportedTaxYears } from "../../rules";
import EmployeeInsuranceFields from "./EmployeeInsuranceFields";
import { isEngineer, rateChangeEstimateNote } from "../../utils/employeeContributions";
import { inlineLinkStyles } from "../../styles/inlineLink";
import { CALCULATOR_LABELS } from "../../constants/calculators";

const EmployeeForm = ({ showCalculatorType = true }) => {
  const userDetails = useStore((state) => state.userDetails.employee);
  const updateEmployee = useStore((state) => state.updateEmployee);
  const { requestCalculatorSwitch, dialogProps } =
    useCalculatorSwitch("employee");
  const [showSection, setShowSection] = useState(false);
  const { hasError } = useCalculateEmployee();

  const {
    onSelectSalaryMonthCount,
    onChangeInsuranceOptions,
    onChangeGrossIncome,
    onSelectGrossMonthOrYear,
    onChangeFinalIncome,
    onSelectFinalIncomeMonthOfYear,
    onSelectTaxationYear,
    onChangeNumberOfChildren,
    onSelectAgeGroup,
  } = useEmployeeActions();

  const {
    grossIncomeYearly,
    grossIncomeMonthly,
    grossMonthOrYear,
    salaryMonthCount,
    discountOptions,
    taxationYear,
    numberOfChildren,
    finalIncomeYearly,
    finalIncomeMonthly,
    finalMonthOrYear,
    ageGroup,
  } = userDetails;
  const rules = getTaxRules(taxationYear);

  const taxationYearOptions = supportedTaxYears.map((year) => ({
    value: String(year),
    text: String(year),
  }));

  return (
    <>
      <CalculatorSwitchDialog {...dialogProps} />
      <Box>
        {showCalculatorType && (
          <FormElements.RadioGroup
            label="Κατηγορία"
            onChange={requestCalculatorSwitch}
            value="employee"
            options={[
              { title: CALCULATOR_LABELS.business, key: "business" },
              { title: CALCULATOR_LABELS.employee, key: "employee" },
            ]}
          />
        )}

        <Box mt={4}>
          <FormElements.Select
            label="Ετήσιοι μισθοί"
            onChange={onSelectSalaryMonthCount}
            defaultValue={salaryMonthCount}
            options={rules.ui.employee.salaryMonthOptions.map((months) => ({
              value: String(months),
              text: String(months),
            }))}
          />
        </Box>
      </Box>

      <EmployeeInsuranceFields details={userDetails} onChange={onChangeInsuranceOptions} />

      <Divider pt={6} />

      <Box mt={6}>
        <Text fontWeight="500" color="gray.500" fontSize="18px">
          Έσοδα
        </Text>
        <Grid gridTemplateColumns="2fr 1fr" gap="0 16px">
          <GridItem>
            <Text fontWeight="500" color="gray.700" mt={4}>
              Μικτό εισόδημα
            </Text>

            <FormControl isInvalid={hasError}>
              <NumberInput
                mt={2}
                precision={isEngineer(userDetails) ? 2 : undefined}
                onChange={(value) =>
                  onChangeGrossIncome(value, salaryMonthCount)
                }
                value={
                  grossMonthOrYear === "month"
                    ? grossIncomeMonthly || ""
                    : grossIncomeYearly || ""
                }
              >
                <NumberInputField placeholder="π.χ. €10000" />
              </NumberInput>
              <FormErrorMessage>
                Απαιτείται η προσθήκη αυτού του πεδίου
              </FormErrorMessage>
            </FormControl>
          </GridItem>
          <GridItem mt={4}>
            <FormElements.Select
              label="Ανά"
              onChange={onSelectGrossMonthOrYear}
              options={[
                { value: "year", text: "Έτος" },
                { value: "month", text: "Μήνα" },
              ]}
              defaultValue={grossMonthOrYear}
            />
          </GridItem>
        </Grid>

        {isEngineer(userDetails) && !rules.employee.insurance.employeeRateChange && <Text fontSize="xs" color="gray.500" mt={3}>Το μηνιαίο καθαρό ποσό είναι μέσος όρος ανά μισθολογική ισοδυναμία, όχι η καθαρή αμοιβή κανονικού μήνα.</Text>}

        {rules.employee.insurance.employeeRateChange && (
          <Box mt={3} p={3} bg="purple.50" borderRadius="md">
            <Text fontSize="xs" fontWeight="600" color="purple.800">
              {isEngineer(userDetails) ? "Μείωση εισφοράς εργαζομένου από 1/4/2027" : "Εισφορές εργαζομένου: 13,37% έως 31/3 · 12,87% από 1/4"}
            </Text>
            <Text fontSize="xs" color="gray.600" mt={1}>{rateChangeEstimateNote}</Text>
          </Box>
        )}

        <Text my={4} textAlign="center" color="blackAlpha.300">
          Ή
        </Text>

        <Grid gridTemplateColumns="2fr 1fr" gap="0 16px">
          <GridItem>
            <Text fontWeight="500" color="gray.700">
              Καθαρό εισόδημα
            </Text>
            <NumberInput
              mt={2}
              precision={isEngineer(userDetails) ? 2 : undefined}
              onChange={(value) => onChangeFinalIncome(value, salaryMonthCount)}
              value={
                finalMonthOrYear === "month"
                  ? finalIncomeMonthly > 0
                    ? finalIncomeMonthly
                    : ""
                  : finalIncomeYearly > 0
                    ? finalIncomeYearly
                    : ""
              }
            >
              <NumberInputField placeholder="π.χ. €10000" />
            </NumberInput>
          </GridItem>
          <GridItem>
            <FormElements.Select
              label="Ανά"
              onChange={onSelectFinalIncomeMonthOfYear}
              options={[
                { value: "year", text: "Έτος" },
                { value: "month", text: "Μήνα" },
              ]}
              defaultValue={finalMonthOrYear}
            />
          </GridItem>
        </Grid>
      </Box>

      <Box mt={3}>
        <Link href="/blog/forologia-misthoton-2026">
          <Text fontSize="sm" {...inlineLinkStyles}>
            Δες τι έχει αλλάξει για το 2026
          </Text>
        </Link>
      </Box>

      <Divider pt={6} />

      <Box mt={6}>
        <Flex
          onClick={() => setShowSection(!showSection)}
          justifyContent="space-between"
          alignItems="center"
          cursor="pointer"
        >
          <Text fontWeight="500" color="gray.500" fontSize="18px">
            Επιπλέον παράμετροι
          </Text>
          <ChevronDownIcon
            fontSize={22}
            style={{
              transform: `rotate(${showSection ? "180deg" : "0"})`,
            }}
          />
        </Flex>

        {showSection && (
          <Box>
            <Box mt={4}>
              <FormElements.Select
                label="Φορολογικό έτος"
                onChange={onSelectTaxationYear}
                defaultValue={taxationYear}
                options={taxationYearOptions}
              />
            </Box>

            <Box mt={4}>
              <Text fontWeight="500" color="gray.700">
                Αριθμός τέκνων
              </Text>
              <NumberInput
                mt={2}
                defaultValue={0}
                max={rules.ui.employee.maximumChildren ?? undefined}
                min={0}
                clampValueOnBlur={false}
                onChange={onChangeNumberOfChildren}
                value={numberOfChildren}
              >
                <NumberInputField readOnly />
                <NumberInputStepper>
                  <NumberIncrementStepper />
                  <NumberDecrementStepper />
                </NumberInputStepper>
              </NumberInput>
            </Box>

            {rules.ui.employee.showAgeGroup && (
              <Box mt={4}>
                <FormElements.Select
                  label="Ηλικιακή ομάδα"
                  onChange={onSelectAgeGroup}
                  defaultValue={ageGroup}
                  options={rules.ui.ageGroups}
                />
              </Box>
            )}

            <Box mt={4}>
              <Text fontWeight="500" color="gray.700">
                Επιστροφή στην Ελλάδα
              </Text>

              <Checkbox
                mt={2}
                colorScheme="purple"
                isChecked={discountOptions.returnBaseInland}
                onChange={() =>
                  updateEmployee({
                    discountOptions: {
                      ...discountOptions,
                      returnBaseInland: !discountOptions.returnBaseInland,
                    },
                  })
                }
              >
                <Text fontSize="sm" color="gray.500">
                  Μεταφορά φορολογικής κατοικίας
                </Text>
              </Checkbox>
            </Box>
          </Box>
        )}
      </Box>
    </>
  );
};

export default EmployeeForm;
