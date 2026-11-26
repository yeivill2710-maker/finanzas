export type ExpenseCategory =
  | 'Alimentación'
  | 'Transporte'
  | 'Servicios públicos'
  | 'Ropa y compras personales'
  | 'Entretenimiento y ocio';

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Alimentación',
  'Transporte',
  'Servicios públicos',
  'Ropa y compras personales',
  'Entretenimiento y ocio',
];

export type IncomeCategory =
  | 'Salario'
  | 'Trabajo independiente'
  | 'Negocio'
  | 'Inversiones'
  | 'Regalo'
  | 'Bonificación'
  | 'Reembolso'
  | 'Otro';

export const INCOME_CATEGORIES: IncomeCategory[] = [
  'Salario',
  'Trabajo independiente',
  'Negocio',
  'Inversiones',
  'Regalo',
  'Bonificación',
  'Reembolso',
  'Otro',
];

export type PaymentMethod =
  | 'Efectivo'
  | 'Cuenta bancaria'
  | 'Nequi'
  | 'Daviplata'
  | 'Tarjeta'
  | 'Otro';

export const PAYMENT_METHODS: PaymentMethod[] = [
  'Efectivo',
  'Cuenta bancaria',
  'Nequi',
  'Daviplata',
  'Tarjeta',
  'Otro',
];

export interface ExpenseEntry {
  id: string;
  type: 'expense';
  day: number;
  isoDate: string;
  date: string;
  shortDate: string;
  fullDateLabel: string;
  time: string;
  description: string;
  category: ExpenseCategory;
  amount: number;
  note?: string;
}

export interface IncomeEntry {
  id: string;
  type: 'income';
  day: number;
  isoDate: string;
  date: string;
  shortDate: string;
  fullDateLabel: string;
  time: string;
  description: string;
  category: IncomeCategory;
  paymentMethod: PaymentMethod;
  amount: number;
  note?: string;
}

export type MovementEntry = ExpenseEntry | IncomeEntry;

export interface DailyExpense {
  day: number;
  dateLabel: string;
  shortDate: string;
  shortWeekday: string;
  amount: number;
  mainCategory?: ExpenseCategory;
  note?: string;
  isFuture?: boolean;
}

export interface CategorySummaryItem {
  category: ExpenseCategory;
  total: number;
  count: number;
  percentageOfSpent: number;
}

export const MONTHLY_BUDGET_COP = 3_200_000;
export const CURRENT_DAY_OF_MONTH = 23;
export const CURRENT_ISO_DATE = '2026-11-23';
export const TOTAL_DAYS_IN_MONTH = 30;
export const MONTH_LABEL = 'Noviembre 2026';

// November 1, 2026 is a Sunday
const WEEKDAY_LETTERS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];

const SPANISH_MONTHS_SHORT = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

const SPANISH_MONTHS_LONG = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

export function formatIsoDateLabels(isoDate: string): {
  day: number;
  date: string;
  shortDate: string;
  fullDateLabel: string;
} {
  const [yearStr, monthStr, dayStr] = isoDate.split('-');
  const year = Number.parseInt(yearStr, 10);
  const monthIdx = Math.max(0, Math.min(11, Number.parseInt(monthStr, 10) - 1));
  const day = Number.parseInt(dayStr, 10);

  return {
    day,
    date: `${day} ${SPANISH_MONTHS_SHORT[monthIdx]} ${year}`,
    shortDate: `${day} ${SPANISH_MONTHS_SHORT[monthIdx]}`,
    fullDateLabel: `${day} de ${SPANISH_MONTHS_LONG[monthIdx]}, ${year}`,
  };
}

export const INITIAL_EXPENSES: ExpenseEntry[] = [];

export const INITIAL_INCOMES: IncomeEntry[] = [];

export function buildDailyExpenses(expenses: ExpenseEntry[]): DailyExpense[] {
  return Array.from({ length: TOTAL_DAYS_IN_MONTH }, (_, index) => {
    const day = index + 1;
    const entries = expenses.filter((e) => e.day === day);
    const isFuture = day > CURRENT_DAY_OF_MONTH && entries.length === 0;
    const amount = entries.reduce((sum, e) => sum + e.amount, 0);
    const weekday = WEEKDAY_LETTERS[index % 7];

    return {
      day,
      dateLabel: `${day} de noviembre, 2026`,
      shortDate: `${day} nov`,
      shortWeekday: weekday,
      amount,
      mainCategory: entries[0]?.category,
      note:
        entries.length > 1
          ? entries.map((e) => e.description).join(' + ')
          : entries[0]?.description,
      isFuture,
    };
  });
}

export function getCategorySummary(expenses: ExpenseEntry[]): CategorySummaryItem[] {
  const totalSpent = expenses.reduce((sum, item) => sum + item.amount, 0);

  return EXPENSE_CATEGORIES.map((category) => {
    const matching = expenses.filter((e) => e.category === category);
    const total = matching.reduce((sum, e) => sum + e.amount, 0);
    return {
      category,
      total,
      count: matching.length,
      percentageOfSpent: totalSpent > 0 ? (total / totalSpent) * 100 : 0,
    };
  }).sort((a, b) => b.total - a.total);
}

export function formatNumberCOP(amount: number): string {
  const rounded = Math.round(amount);
  const absFormatted = new Intl.NumberFormat('es-CO', {
    maximumFractionDigits: 0,
  }).format(Math.abs(rounded));
  return rounded < 0 ? `-$${absFormatted}` : `$${absFormatted}`;
}

export function formatCOP(amount: number): string {
  return `${formatNumberCOP(amount)} COP`;
}

export function formatShortCOP(amount: number): string {
  if (amount === 0) return '$0';
  if (amount >= 1_000) {
    const formatted = new Intl.NumberFormat('es-CO', {
      maximumFractionDigits: 0,
    }).format(Math.round(amount / 1_000));
    return `$${formatted} mil`;
  }
  return `$${amount}`;
}

export function formatPercent(value: number): string {
  return new Intl.NumberFormat('es-CO', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);
}
