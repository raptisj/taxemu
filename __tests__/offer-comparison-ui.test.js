import { ChakraProvider } from "@chakra-ui/react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useRouter } from "next/router";
import { OfferComparison } from "../features/offerComparison";
import { createDefaultOfferComparisonInput, serializeOfferComparisonInput } from "../utils/offerComparison";

jest.mock("next/router", () => ({ useRouter: jest.fn() }));

const renderComparison = () => render(<ChakraProvider><OfferComparison /></ChakraProvider>);
const salary = () => screen.getByRole("spinbutton", { name: "Μικτή πρόταση μισθωτού" });
const invoice = () => screen.getByRole("spinbutton", { name: "Αμοιβή με τιμολόγιο (χωρίς ΦΠΑ)" });
const enter = (field, value) => fireEvent.change(field, { target: { value: String(value) } });
const secondOffer = () => screen.getByRole("checkbox", { name: "Έχω διαφορετική πρόταση για την άλλη μορφή συνεργασίας" });

beforeEach(() => {
  useRouter.mockReturnValue({ isReady: true, query: {}, pathname: "/compare", replace: jest.fn().mockResolvedValue(true) });
});

test("two perspectives lead with take-home and keep tax settings collapsed", () => {
  renderComparison();
  expect(screen.getByRole("button", { name: /Για εμένα/ })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: /Για την εταιρεία/ })).toHaveAttribute("aria-pressed", "false");
  enter(salary(), 28000);
  expect(screen.getByRole("heading", { name: /η μισθωτή εργασία αποδίδει.*περισσότερα καθαρά \/ μήνα/i })).toBeInTheDocument();
  expect(screen.getAllByText("καθαρά / ημερολογιακό μήνα")).toHaveLength(2);
  expect(screen.getByText("Ίδιο ετήσιο ποσό προσφοράς")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Τι αποδίδει το ίδιο εταιρικό budget;" })).toBeInTheDocument();
  expect(screen.getByText("Διαθέσιμα μετά τους φορολογικούς συμψηφισμούς")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Φορολογικές παραδοχές/ })).toHaveAttribute("aria-expanded", "false");
  expect(screen.getByRole("button", { name: /Παραδοχές ατομικής επιχείρησης/ })).toHaveAttribute("aria-expanded", "false");
});

test("2027 is a selectable estimate without replacing the 2026 default", () => {
  renderComparison();
  const year = screen.getByRole("combobox", { name: "Φορολογικό έτος" });
  expect(year).toHaveValue("2026");
  expect(screen.getByRole("option", { name: "2027 (εκτίμηση)" })).toHaveValue("2027");
  expect(screen.queryByText(/Εκτίμηση για το 2027/)).not.toBeInTheDocument();

  enter(year, 2027);
  expect(year).toHaveValue("2027");
  expect(screen.getByText(/Εκτίμηση για το 2027:.*στοιχεία του 2026/)).toBeInTheDocument();
});

test("an assumed offer exposes the company-cost difference and prior-year credit", () => {
  renderComparison();
  enter(salary(), 700000);

  expect(screen.getByText("1 πραγματική πρόταση · 1 υπόθεση")).toBeInTheDocument();
  expect(screen.getByText(/Μισθωτή 723\.674\s*€ · ατομική 700\.000\s*€/)).toBeInTheDocument();
  expect(screen.getByText(/Υποθέτουμε μηδενική περσινή πίστωση/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "συμπλήρωσε την πραγματική προκαταβολή" })).toHaveAttribute("href", "#comparison-prior-advance");

  const headline = screen.getByRole("heading", { name: /η ατομική επιχείρηση αποδίδει.*περισσότερα καθαρά \/ μήνα/i }).textContent;
  enter(screen.getByRole("spinbutton", { name: "Περσινή προκαταβολή φόρου" }), 1000);
  expect(screen.getByRole("heading", { name: headline })).toBeInTheDocument();
  expect(screen.queryByText(/Υποθέτουμε μηδενική περσινή πίστωση/)).not.toBeInTheDocument();
  expect(screen.getByText(/236\.877\s*€ \/ έτος/)).toBeInTheDocument();
  expect(screen.getByText(/1\.000\s*€ περσινή προκαταβολή/)).toBeInTheDocument();
});

test("leave is described according to how the invoice offer is entered", () => {
  renderComparison();
  enter(salary(), 28000);
  expect(screen.getByText(/Οι χρεώσιμοι μήνες αλλάζουν μόνο το ποσό ανά τιμολόγιο, όχι τα ετήσια έσοδα/)).toBeInTheDocument();

  fireEvent.change(screen.getByRole("combobox", { name: "Η γνωστή πρόταση είναι" }), { target: { value: "freelancer" } });
  fireEvent.change(screen.getByRole("combobox", { name: /Περίοδος: Αμοιβή με τιμολόγιο/ }), { target: { value: "month" } });
  expect(screen.getByText(/Η μη τιμολογούμενη άδεια μειώνει τα ετήσια έσοδα/)).toBeInTheDocument();
});

test("changing the single offer type preserves the entered amount and period", () => {
  renderComparison();
  enter(salary(), 28000);
  fireEvent.change(screen.getByRole("combobox", { name: "Η γνωστή πρόταση είναι" }), { target: { value: "freelancer" } });
  expect(invoice()).toHaveValue("28000");
  expect(screen.getByRole("combobox", { name: /Περίοδος: Αμοιβή με τιμολόγιο/ })).toHaveValue("year");
  expect(screen.getByRole("heading", { name: /η μισθωτή εργασία αποδίδει.*περισσότερα καθαρά \/ μήνα/i })).toBeInTheDocument();
});

test("a second actual offer replaces the assumed alternative and can be removed", () => {
  renderComparison();
  enter(salary(), 28000);
  fireEvent.click(secondOffer());
  expect(screen.getByRole("heading", { name: "Συμπλήρωσε και τις δύο προτάσεις" })).toBeInTheDocument();
  enter(invoice(), 3500);
  expect(screen.getByText("Σύγκριση των δύο πραγματικών προτάσεων")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: /η ατομική επιχείρηση αποδίδει.*περισσότερα καθαρά \/ μήνα/i })).toBeInTheDocument();
  fireEvent.click(secondOffer());
  expect(screen.queryByRole("spinbutton", { name: /Αμοιβή με τιμολόγιο/ })).not.toBeInTheDocument();
  expect(screen.getByText("Ίδιο ετήσιο ποσό προσφοράς")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: /η μισθωτή εργασία αποδίδει.*περισσότερα καθαρά \/ μήνα/i })).toBeInTheDocument();
});

test("company budget changes the basis without losing the personal offer", () => {
  renderComparison();
  enter(salary(), 28000);
  fireEvent.click(screen.getByRole("button", { name: /Για την εταιρεία/ }));
  enter(screen.getByRole("spinbutton", { name: "Συνολικό ετήσιο εταιρικό budget" }), 34104);
  expect(screen.getByText("Ίδιο συνολικό ετήσιο κόστος εταιρείας")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: /η ατομική επιχείρηση αποδίδει.*περισσότερα καθαρά \/ μήνα/i })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Για εμένα/ }));
  expect(salary()).toHaveValue("28000");
  expect(screen.getByText("Ίδιο ετήσιο ποσό προσφοράς")).toBeInTheDocument();
});

test("shared links restore perspective, offers and assumptions", () => {
  const shared = { ...createDefaultOfferComparisonInput(), perspective: "company", companyBudget: 34104, taxationYear: 2026, unpaidLeaveDays: 0, businessExpensesAnnual: 0 };
  useRouter.mockReturnValue({ isReady: true, pathname: "/compare", query: { offer: serializeOfferComparisonInput(shared) } });
  renderComparison();
  expect(screen.getByRole("button", { name: /Για την εταιρεία/ })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("spinbutton", { name: "Συνολικό ετήσιο εταιρικό budget" })).toHaveValue("34104");
  expect(screen.getByText("Ίδιο συνολικό ετήσιο κόστος εταιρείας")).toBeInTheDocument();
});

test("sharing includes both actual offers and the selected perspective", async () => {
  const replace = jest.fn().mockResolvedValue(true);
  const writeText = jest.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
  useRouter.mockReturnValue({ isReady: true, pathname: "/compare", query: {}, replace });
  renderComparison();
  enter(salary(), 28000);
  fireEvent.click(secondOffer());
  enter(invoice(), 3500);
  fireEvent.click(screen.getByRole("button", { name: "Κοινοποίηση" }));
  await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
  const url = new URL(writeText.mock.calls[0][0]);
  expect(JSON.parse(url.searchParams.get("offer"))).toMatchObject({ version: 2, input: { perspective: "personal", hasSecondOffer: true, employeeOfferAmount: 28000, freelancerOfferAmount: 3500 } });
  expect(replace).toHaveBeenCalledWith(expect.objectContaining({ pathname: "/compare" }), undefined, { shallow: true });
});

test("engineer options and exact contributions work with the new personal perspective", async () => {
  renderComparison();
  enter(salary(), 28000);
  fireEvent.click(screen.getByRole("button", { name: /Φορολογικές παραδοχές/ }));
  fireEvent.change(screen.getByLabelText("Ασφαλιστικό προφίλ"), { target: { value: "engineer" } });
  expect(screen.getByLabelText("Κατηγορία επικουρικής ασφάλισης")).toHaveValue("1");
  expect(screen.getByText(/μέσα καθαρά ανά μισθό/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Ανάλυση ασφαλιστικών εισφορών μηχανικού" }));
  await waitFor(() => expect(screen.getByText(/3\.555,62\s€/)).toBeVisible());
  expect(screen.getByText(/5\.540,62\s€/)).toBeVisible();
});

test("engineer company budgets below the fixed contributions show a clear message", () => {
  const shared = { ...createDefaultOfferComparisonInput(), perspective: "company", insuranceProfile: "engineer", companyBudget: 100 };
  useRouter.mockReturnValue({ isReady: true, pathname: "/compare", query: { offer: serializeOfferComparisonInput(shared) } });
  renderComparison();
  expect(screen.getByRole("status")).toHaveTextContent("σταθερές εργοδοτικές εισφορές μηχανικού");
  expect(screen.queryByText("καθαρά / ημερολογιακό μήνα")).not.toBeInTheDocument();
});
