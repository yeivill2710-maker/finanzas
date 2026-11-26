/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Plus, Receipt, Search, Sparkles, Wallet, X } from 'lucide-react';
import {
  AssistantChatMessage,
  AssistantDrawer,
  AssistantExpenseRegistration,
  AssistantExpenseUpdate,
} from './components/AssistantDrawer';
import { BalanceFormulaCard } from './components/BalanceFormulaCard';
import { BudgetProgressGauge } from './components/BudgetProgressGauge';
import { CategoryBreakdown } from './components/CategoryBreakdown';
import { DailyExpensesChart } from './components/DailyExpensesChart';
import { EditExpenseModal, EditExpensePayload } from './components/EditExpenseModal';
import { MovementDetailScreen } from './components/MovementDetailScreen';
import { MovementsScreen } from './components/MovementsScreen';
import { MonthlySummary } from './components/MonthlySummary';
import { RecentMovements } from './components/RecentMovements';
import {
  NewExpensePayload,
  RegisterExpenseScreen,
} from './components/RegisterExpenseScreen';
import {
  NewIncomePayload,
  RegisterIncomeScreen,
} from './components/RegisterIncomeScreen';
import {
  buildDailyExpenses,
  CURRENT_DAY_OF_MONTH,
  EXPENSE_CATEGORIES,
  ExpenseEntry,
  formatCOP,
  formatIsoDateLabels,
  getCategorySummary,
  INCOME_CATEGORIES,
  IncomeEntry,
  INITIAL_EXPENSES,
  INITIAL_INCOMES,
  MONTH_LABEL,
  MONTHLY_BUDGET_COP,
  MovementEntry,
  PAYMENT_METHODS,
  TOTAL_DAYS_IN_MONTH,
} from './data/budgetData';

type ActiveScreen = 'dashboard' | 'detail' | 'register-expense' | 'register-income';
type AppTheme = 'light' | 'dark';

const THEME_STORAGE_KEY = 'mi_presupuesto_theme';
const BUDGET_STORAGE_KEY = 'mi_presupuesto_monthly_budget';
const EXPENSES_STORAGE_KEY = 'mi_presupuesto_expenses';
const INCOMES_STORAGE_KEY = 'mi_presupuesto_incomes';

function loadStoredMonthlyBudget(): number {
  try {
    const raw = window.localStorage.getItem(BUDGET_STORAGE_KEY);
    if (!raw) return MONTHLY_BUDGET_COP;
    const parsed = Number.parseFloat(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : MONTHLY_BUDGET_COP;
  } catch {
    return MONTHLY_BUDGET_COP;
  }
}

function loadStoredExpenses(): ExpenseEntry[] {
  try {
    const raw = window.localStorage.getItem(EXPENSES_STORAGE_KEY);
    if (!raw) return INITIAL_EXPENSES;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return INITIAL_EXPENSES;

    return parsed.filter(
      (item): item is ExpenseEntry =>
        Boolean(item) &&
        typeof item === 'object' &&
        item.type === 'expense' &&
        typeof item.id === 'string' &&
        typeof item.description === 'string' &&
        typeof item.amount === 'number' &&
        Number.isFinite(item.amount) &&
        item.amount > 0 &&
        typeof item.isoDate === 'string' &&
        EXPENSE_CATEGORIES.includes(item.category)
    );
  } catch {
    return INITIAL_EXPENSES;
  }
}

function loadStoredIncomes(): IncomeEntry[] {
  try {
    const raw = window.localStorage.getItem(INCOMES_STORAGE_KEY);
    if (!raw) return INITIAL_INCOMES;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return INITIAL_INCOMES;

    return parsed.filter(
      (item): item is IncomeEntry =>
        Boolean(item) &&
        typeof item === 'object' &&
        item.type === 'income' &&
        typeof item.id === 'string' &&
        typeof item.description === 'string' &&
        typeof item.amount === 'number' &&
        Number.isFinite(item.amount) &&
        item.amount > 0 &&
        typeof item.isoDate === 'string' &&
        INCOME_CATEGORIES.includes(item.category) &&
        PAYMENT_METHODS.includes(item.paymentMethod)
    );
  } catch {
    return INITIAL_INCOMES;
  }
}

export default function App() {
  const [theme, setTheme] = useState<AppTheme>(() => {
    try {
      return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [monthlyBudget, setMonthlyBudget] = useState<number>(loadStoredMonthlyBudget);
  const [expenses, setExpenses] = useState<ExpenseEntry[]>(loadStoredExpenses);
  const [incomes, setIncomes] = useState<IncomeEntry[]>(loadStoredIncomes);
  const [activeScreen, setActiveScreen] = useState<ActiveScreen>('dashboard');
  const [isMovementsModalOpen, setIsMovementsModalOpen] = useState<boolean>(false);
  const [returnToMovementsModal, setReturnToMovementsModal] = useState<boolean>(false);
  const [selectedMovementId, setSelectedMovementId] = useState<string | null>(null);
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<number>(CURRENT_DAY_OF_MONTH);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [recentSavedNotice, setRecentSavedNotice] = useState<string | null>(null);
  const [userName, setUserName] = useState<string>('Carlos');
  const [isAssistantOpen, setIsAssistantOpen] = useState<boolean>(false);
  const [assistantMessages, setAssistantMessages] = useState<AssistantChatMessage[]>([
    {
      id: 'welcome-1',
      role: 'assistant',
      text: '¡Hola! Soy tu asistente financiero. Envíame un gasto en texto, sube la foto de un recibo o graba una nota de voz para registrarlo en tu presupuesto.',
    },
  ]);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const hasExpenses = expenses.length > 0;

  const allMovements = useMemo<MovementEntry[]>(() => {
    return [...incomes, ...expenses].sort((a, b) => {
      if (b.isoDate !== a.isoDate) return b.isoDate.localeCompare(a.isoDate);
      return b.time.localeCompare(a.time);
    });
  }, [incomes, expenses]);

  const dailyExpenses = useMemo(() => buildDailyExpenses(expenses), [expenses]);
  const categorySummary = useMemo(() => getCategorySummary(expenses), [expenses]);
  const recentMovements = useMemo(() => allMovements.slice(0, 5), [allMovements]);

  const totalSpent = useMemo(
    () => expenses.reduce((sum, item) => sum + item.amount, 0),
    [expenses]
  );
  const totalIncomes = useMemo(
    () => incomes.reduce((sum, item) => sum + item.amount, 0),
    [incomes]
  );

  const effectiveBudget = monthlyBudget + totalIncomes;
  const remainingBalance = effectiveBudget - totalSpent;
  const remainingDays = TOTAL_DAYS_IN_MONTH - CURRENT_DAY_OF_MONTH;

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage access errors in restricted iframes
    }
  }, [theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(BUDGET_STORAGE_KEY, String(monthlyBudget));
    } catch {
      // Ignore storage access errors
    }
  }, [monthlyBudget]);

  useEffect(() => {
    try {
      window.localStorage.setItem(EXPENSES_STORAGE_KEY, JSON.stringify(expenses));
    } catch {
      // Ignore storage access errors
    }
  }, [expenses]);

  useEffect(() => {
    try {
      window.localStorage.setItem(INCOMES_STORAGE_KEY, JSON.stringify(incomes));
    } catch {
      // Ignore storage access errors
    }
  }, [incomes]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleFocusSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleOpenDetail = (movementId: string, fromModal: boolean) => {
    setSelectedMovementId(movementId);
    setReturnToMovementsModal(fromModal);
    setIsMovementsModalOpen(false);
    setActiveScreen('detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenRegisterExpense = (fromModal: boolean) => {
    setEditingExpenseId(null);
    setReturnToMovementsModal(fromModal);
    setIsMovementsModalOpen(false);
    setActiveScreen('register-expense');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartEditExpense = (expense: ExpenseEntry) => {
    setEditingExpenseId(expense.id);
  };

  const handleSaveEditedExpense = (payload: EditExpensePayload) => {
    const labels = formatIsoDateLabels(payload.isoDate);
    const chartDay = payload.isoDate.startsWith('2026-11-') ? labels.day : 0;

    setExpenses((prev) =>
      prev.map((item) =>
        item.id === payload.id
          ? {
              ...item,
              day: chartDay,
              isoDate: payload.isoDate,
              date: labels.date,
              shortDate: labels.shortDate,
              fullDateLabel: labels.fullDateLabel,
              time: payload.time || item.time,
              description: payload.description,
              category: payload.category,
              amount: payload.amount,
              note: payload.note || undefined,
            }
          : item
      )
    );

    if (chartDay >= 1 && chartDay <= TOTAL_DAYS_IN_MONTH) {
      setSelectedDay(chartDay);
    }
    setEditingExpenseId(null);
    setRecentSavedNotice(
      `Gasto actualizado correctamente: ${payload.description} (${formatCOP(payload.amount)})`
    );
  };

  const handleOpenRegisterIncome = () => {
    setEditingExpenseId(null);
    setReturnToMovementsModal(false);
    setIsMovementsModalOpen(false);
    setActiveScreen('register-income');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackFromSubscreen = () => {
    setEditingExpenseId(null);
    setActiveScreen('dashboard');
    if (returnToMovementsModal) {
      setIsMovementsModalOpen(true);
      setReturnToMovementsModal(false);
    }
  };

  const handleSaveExpense = (payload: NewExpensePayload) => {
    const dayStr = String(payload.day).padStart(2, '0');
    const isoDate = `2026-11-${dayStr}`;

    if (editingExpenseId) {
      setExpenses((prev) =>
        prev.map((item) =>
          item.id === editingExpenseId
            ? {
                ...item,
                day: payload.day,
                isoDate,
                date: `${payload.day} nov 2026`,
                shortDate: `${payload.day} nov`,
                fullDateLabel: `${payload.day} de noviembre, 2026`,
                description: payload.description,
                category: payload.category,
                amount: payload.amount,
                note: payload.note || undefined,
              }
            : item
        )
      );
      setEditingExpenseId(null);
      setSelectedDay(payload.day);
      setRecentSavedNotice(
        `Gasto actualizado: ${formatCOP(payload.amount)} en ${payload.category}`
      );
      setReturnToMovementsModal(false);
      setActiveScreen('dashboard');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const now = new Date();
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');

    const newEntry: ExpenseEntry = {
      id: `exp-${Date.now().toString().slice(-4)}`,
      type: 'expense',
      day: payload.day,
      isoDate,
      date: `${payload.day} nov 2026`,
      shortDate: `${payload.day} nov`,
      fullDateLabel: `${payload.day} de noviembre, 2026`,
      time: `${hours}:${minutes}`,
      description: payload.description,
      category: payload.category,
      amount: payload.amount,
      note: payload.note || undefined,
    };

    setExpenses((prev) => [newEntry, ...prev]);
    setSelectedDay(payload.day);
    setRecentSavedNotice(
      `Gasto guardado: ${formatCOP(payload.amount)} en ${payload.category}`
    );
    setReturnToMovementsModal(false);
    setActiveScreen('dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteExpense = (expenseId: string) => {
    const target = expenses.find((item) => item.id === expenseId);
    setExpenses((prev) => prev.filter((item) => item.id !== expenseId));

    if (editingExpenseId === expenseId) {
      setEditingExpenseId(null);
    }

    if (selectedMovementId === expenseId) {
      setSelectedMovementId(null);
      if (activeScreen === 'detail') {
        setActiveScreen('dashboard');
        if (returnToMovementsModal) {
          setIsMovementsModalOpen(true);
          setReturnToMovementsModal(false);
        }
      }
    }

    setRecentSavedNotice(
      target
        ? `Gasto eliminado: ${target.description} (${formatCOP(target.amount)})`
        : 'Gasto eliminado correctamente.'
    );
  };

  const handleAssistantRegisterExpense = (payload: AssistantExpenseRegistration) => {
    const now = new Date();
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const safeIsoDate = /^\d{4}-\d{2}-\d{2}$/.test(payload.date)
      ? payload.date
      : `2026-11-${String(CURRENT_DAY_OF_MONTH).padStart(2, '0')}`;
    const labels = formatIsoDateLabels(safeIsoDate);
    const clampedDay = Math.max(
      1,
      Math.min(TOTAL_DAYS_IN_MONTH, labels.day || CURRENT_DAY_OF_MONTH)
    );
    const chartDay = safeIsoDate.startsWith('2026-11-')
      ? clampedDay
      : CURRENT_DAY_OF_MONTH;

    const newEntry: ExpenseEntry = {
      id: `exp-${Date.now().toString().slice(-4)}-${Math.floor(Math.random() * 90 + 10)}`,
      type: 'expense',
      day: chartDay,
      isoDate: safeIsoDate,
      date: labels.date,
      shortDate: labels.shortDate,
      fullDateLabel: labels.fullDateLabel,
      time: `${hours}:${minutes}`,
      description: payload.description,
      category: payload.category,
      amount: payload.amount,
      note: 'Registrado con el asistente inteligente',
    };

    setExpenses((prev) => [newEntry, ...prev]);
    setSelectedDay(chartDay);
    setRecentSavedNotice(
      `¡Listo, ${userName}! Gasto guardado: ${formatCOP(payload.amount)} en ${payload.category}`
    );
  };

  const handleAssistantUpdateExpense = (update: AssistantExpenseUpdate) => {
    let nextChartDay: number | null = null;

    setExpenses((prev) =>
      prev.map((item) => {
        if (item.id !== update.expenseId) return item;

        let datePatch: Partial<ExpenseEntry> = {};
        if (update.date && /^\d{4}-\d{2}-\d{2}$/.test(update.date)) {
          const labels = formatIsoDateLabels(update.date);
          const clampedDay = Math.max(
            1,
            Math.min(TOTAL_DAYS_IN_MONTH, labels.day || item.day)
          );
          const chartDay = update.date.startsWith('2026-11-')
            ? clampedDay
            : item.day;
          nextChartDay = chartDay;
          datePatch = {
            day: chartDay,
            isoDate: update.date,
            date: labels.date,
            shortDate: labels.shortDate,
            fullDateLabel: labels.fullDateLabel,
          };
        }

        return {
          ...item,
          ...datePatch,
          amount: update.amount ?? item.amount,
          description: update.description ?? item.description,
          category: update.category ?? item.category,
        };
      })
    );

    if (nextChartDay !== null) {
      setSelectedDay(nextChartDay);
    }
    setRecentSavedNotice(`¡Listo, ${userName}! Gasto actualizado correctamente.`);
  };

  const handleAssistantDeleteExpense = (expenseId: string) => {
    setExpenses((prev) => prev.filter((item) => item.id !== expenseId));

    if (editingExpenseId === expenseId) {
      setEditingExpenseId(null);
    }

    if (selectedMovementId === expenseId) {
      setSelectedMovementId(null);
      if (activeScreen === 'detail') {
        setActiveScreen('dashboard');
      }
    }

    setRecentSavedNotice(`¡Listo, ${userName}! Gasto eliminado correctamente.`);
  };

  const handleSaveIncome = (payload: NewIncomePayload) => {
    const now = new Date();
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const dateLabels = formatIsoDateLabels(payload.isoDate);

    const newIncome: IncomeEntry = {
      id: `inc-${Date.now().toString().slice(-4)}`,
      type: 'income',
      day: dateLabels.day,
      isoDate: payload.isoDate,
      date: dateLabels.date,
      shortDate: dateLabels.shortDate,
      fullDateLabel: dateLabels.fullDateLabel,
      time: `${hours}:${minutes}`,
      description: payload.description,
      category: payload.category,
      paymentMethod: payload.paymentMethod,
      amount: payload.amount,
      note: payload.note || undefined,
    };

    setIncomes((prev) => [newIncome, ...prev]);
    setRecentSavedNotice('✅ Ingreso registrado correctamente.');
    setActiveScreen('dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const editingExpense = editingExpenseId
    ? expenses.find((e) => e.id === editingExpenseId) ?? null
    : null;

  const selectedMovement =
    selectedMovementId
      ? allMovements.find((m) => m.id === selectedMovementId) ?? null
      : null;

  const selectedCategoryTotal =
    selectedMovement?.type === 'expense'
      ? categorySummary.find((c) => c.category === selectedMovement.category)?.total ??
        selectedMovement.amount
      : totalIncomes;

  return (
    <div className="min-h-screen bg-[#E9EFEA] dark:bg-[#0B110E] p-3 sm:p-5 lg:p-6 text-slate-900 dark:text-slate-100 transition-colors duration-200">
      <div className="max-w-[1380px] mx-auto space-y-4">
        {/* Top Bar matching Domeza rounded header */}
        <header className="bg-[#F7F9F7] dark:bg-[#131C17] border border-white dark:border-slate-800 rounded-[22px] px-4 sm:px-6 py-3.5 shadow-[0_2px_10px_rgba(15,23,42,0.03)] flex flex-wrap items-center justify-between gap-4 transition-colors duration-200">
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setEditingExpenseId(null);
                setIsMovementsModalOpen(false);
                setReturnToMovementsModal(false);
                setActiveScreen('dashboard');
              }}
              className="flex items-center gap-3 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 rounded-xl"
            >
              <div
                className="w-9 h-9 rounded-full bg-[#0E5231] text-white flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                <Wallet className="w-4.5 h-4.5" />
              </div>
              <span className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
                Mi Presupuesto Mensual
              </span>
            </button>
          </div>

          {/* Search bar */}
          <div className="flex-1 max-w-md min-w-[200px] order-3 lg:order-2">
            <label htmlFor="dashboard-search" className="sr-only">
              Buscar movimiento o categoría
            </label>
            <div className="relative flex items-center">
              <Search
                className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                id="dashboard-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar movimiento o categoría..."
                className="w-full bg-white dark:bg-[#1A241F] border border-slate-200/80 dark:border-slate-700 rounded-full pl-10 pr-16 py-2 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-700/25 focus:border-emerald-700 transition-shadow"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-3 p-1 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              ) : (
                <kbd className="hidden sm:inline-flex items-center gap-0.5 absolute right-3 px-2 py-0.5 text-[11px] font-mono text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 rounded-md border border-slate-200/70 dark:border-slate-700">
                  ⌘K
                </kbd>
              )}
            </div>
          </div>

          {/* Period context + Theme toggle + Assistant trigger */}
          <div className="shrink-0 order-2 lg:order-3 flex items-center gap-2.5 sm:gap-3.5">
            <div className="text-right">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                {MONTH_LABEL}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                Día {CURRENT_DAY_OF_MONTH} de {TOTAL_DAYS_IN_MONTH}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              title={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              className="w-10 h-10 rounded-full bg-white dark:bg-[#1E2B24] border border-slate-200/90 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-[#273830] flex items-center justify-center text-base shadow-xs transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3DF5]"
            >
              <span aria-hidden="true">{theme === 'dark' ? '🌙' : '☀️'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsAssistantOpen(true)}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-full bg-[#5B3DF5] hover:bg-[#492CE0] text-white font-display text-xs sm:text-sm font-semibold shadow-xs hover:shadow-md transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3DF5]"
            >
              <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Asistente</span>
            </button>
          </div>
        </header>

        {/* Main Rounded Bento Canvas with smooth screen transitions */}
        <main className="bg-[#F7F9F7] dark:bg-[#131C17] border border-white dark:border-slate-800 rounded-[26px] p-4 sm:p-6 lg:p-7 shadow-[0_2px_14px_rgba(15,23,42,0.03)] transition-colors duration-200">
          <AnimatePresence mode="wait">
            {activeScreen === 'dashboard' && (
              <motion.div
                key="dashboard"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-5"
              >
                {recentSavedNotice && (
                  <div
                    role="status"
                    className="bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/80 rounded-2xl px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 text-sm font-medium text-[#0E5231] dark:text-emerald-300">
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{recentSavedNotice}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRecentSavedNotice(null)}
                      aria-label="Cerrar aviso"
                      className="p-1 rounded-full text-[#0E5231]/70 dark:text-emerald-300/70 hover:text-[#0E5231] dark:hover:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 cursor-pointer"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                )}

                {/* Page Title Header — clean editorial hierarchy */}
                <div className="pb-1">
                  <h1 className="font-display text-2xl sm:text-[1.95rem] font-bold tracking-tight text-slate-900 dark:text-slate-100">
                    Dashboard
                  </h1>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-2xl">
                    Controla tus gastos e ingresos en pesos colombianos y visualiza cuánto dinero te queda disponible.
                  </p>
                </div>

                {/* Row 1: Top Metric Cards */}
                <MonthlySummary
                  baseBudget={monthlyBudget}
                  totalIncomes={totalIncomes}
                  effectiveBudget={effectiveBudget}
                  totalSpent={totalSpent}
                  remainingBalance={remainingBalance}
                  remainingDays={remainingDays}
                  onUpdateBudget={(newBudget) => {
                    setMonthlyBudget(newBudget);
                    setRecentSavedNotice(
                      `Presupuesto mensual actualizado a ${formatCOP(newBudget)}`
                    );
                  }}
                  onFocusSection={handleFocusSection}
                />

                {/* Quick Actions Block — centered below top metric cards with 28px spacing */}
                <section
                  aria-labelledby="acciones-rapidas-heading"
                  className="pt-2 pb-2"
                >
                  <div className="mx-auto w-full max-w-[660px] bg-white dark:bg-[#1A241F] border border-slate-200/80 dark:border-slate-800 rounded-[22px] px-5 py-4 sm:px-6 sm:py-5 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
                    <div className="flex items-center justify-center mb-3">
                      <h2
                        id="acciones-rapidas-heading"
                        className="font-display text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400"
                      >
                        Acciones rápidas
                      </h2>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={handleOpenRegisterIncome}
                        className="w-full h-11 px-5 rounded-full bg-[#0E5231] hover:bg-[#0A3E24] text-white font-display text-sm font-semibold shadow-xs hover:shadow-md transition-all duration-150 inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E5231]"
                      >
                        <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Registrar nuevo ingreso</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOpenRegisterExpense(false)}
                        className="w-full h-11 px-5 rounded-full bg-[#5B3DF5] hover:bg-[#492CE0] text-white font-display text-sm font-semibold shadow-xs hover:shadow-md transition-all duration-150 inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3DF5]"
                      >
                        <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Registrar nuevo gasto</span>
                      </button>
                    </div>
                  </div>
                </section>

                {hasExpenses ? (
                  <>
                    {/* Row 2: Daily Chart + Semi-Circular Progress Gauge + Short List of Recent Movements */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                      <div className="lg:col-span-5 flex">
                        <div className="w-full flex flex-col [&>section]:flex-1">
                          <DailyExpensesChart
                            expenses={dailyExpenses}
                            selectedDay={selectedDay}
                            onSelectDay={setSelectedDay}
                          />
                        </div>
                      </div>

                      <div className="lg:col-span-3 flex">
                        <div className="w-full flex flex-col [&>section]:flex-1">
                          <BudgetProgressGauge
                            monthlyBudget={effectiveBudget}
                            totalSpent={totalSpent}
                            remainingBalance={remainingBalance}
                          />
                        </div>
                      </div>

                      <div className="lg:col-span-4 flex">
                        <div className="w-full flex flex-col [&>section]:flex-1">
                          <RecentMovements
                            movements={recentMovements}
                            hasExpenses={hasExpenses}
                            onOpenDetail={(id) => handleOpenDetail(id, false)}
                            onViewAll={() => setIsMovementsModalOpen(true)}
                            onOpenRegisterExpense={() => handleOpenRegisterExpense(false)}
                            onEditExpense={handleStartEditExpense}
                            searchQuery={searchQuery}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Row 3: Category Breakdown + Balance Formula Card */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                      <div className="lg:col-span-8 flex">
                        <div className="w-full flex flex-col [&>section]:flex-1">
                          <CategoryBreakdown
                            categories={categorySummary}
                            searchQuery={searchQuery}
                          />
                        </div>
                      </div>

                      <div className="lg:col-span-4 flex">
                        <div className="w-full flex flex-col [&>section]:flex-1">
                          <BalanceFormulaCard
                            baseBudget={monthlyBudget}
                            totalIncomes={totalIncomes}
                            totalSpent={totalSpent}
                            remainingBalance={remainingBalance}
                          />
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    {/* Versión vacía dentro del Dashboard principal */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                      {/* Dashboard vacío */}
                      <section
                        aria-labelledby="dashboard-vacio-heading"
                        className="lg:col-span-8 bg-white dark:bg-[#1A241F] border border-slate-200/80 dark:border-slate-800 rounded-[22px] p-7 sm:p-10 flex flex-col items-center justify-center text-center"
                      >
                        <div
                          className="w-14 h-14 rounded-2xl bg-[#F3F1FF] dark:bg-[#261E47] text-[#5B3DF5] dark:text-indigo-300 flex items-center justify-center mb-4"
                          aria-hidden="true"
                        >
                          <Receipt className="w-7 h-7" />
                        </div>
                        <h2
                          id="dashboard-vacio-heading"
                          className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
                        >
                          Aún no hay gastos este mes
                        </h2>
                        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 max-w-md">
                          Registra el primero y empieza a ver en qué se va la plata
                        </p>
                        <button
                          type="button"
                          onClick={() => handleOpenRegisterExpense(false)}
                          className="mt-6 inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#5B3DF5] hover:bg-[#492CE0] text-white font-display text-sm font-semibold shadow-xs hover:shadow-md transition-all duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3DF5]"
                        >
                          <Plus className="w-4 h-4" aria-hidden="true" />
                          <span>Registrar tu primer gasto</span>
                        </button>
                      </section>

                      {/* Movimientos vacío dentro del Dashboard */}
                      <div className="lg:col-span-4 flex">
                        <div className="w-full flex flex-col [&>section]:flex-1">
                          <RecentMovements
                            movements={recentMovements}
                            hasExpenses={hasExpenses}
                            onOpenDetail={(id) => handleOpenDetail(id, false)}
                            onViewAll={() => setIsMovementsModalOpen(true)}
                            onOpenRegisterExpense={() => handleOpenRegisterExpense(false)}
                            onEditExpense={handleStartEditExpense}
                            searchQuery={searchQuery}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Detalle vacío (sin botón) + Cálculo del saldo */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                      <section
                        aria-labelledby="detalle-vacio-heading"
                        className="lg:col-span-8 bg-white dark:bg-[#1A241F] border border-slate-200/80 dark:border-slate-800 rounded-[22px] p-5 sm:p-6 flex flex-col justify-between"
                      >
                        <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
                          <h2
                            id="detalle-vacio-heading"
                            className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 tracking-tight"
                          >
                            Detalle
                          </h2>
                        </div>
                        <div className="py-10 flex items-center justify-center text-center">
                          <p className="text-sm text-slate-500 dark:text-slate-400">
                            Selecciona un gasto en Movimientos para ver el detalle
                          </p>
                        </div>
                      </section>

                      <div className="lg:col-span-4 flex">
                        <div className="w-full flex flex-col [&>section]:flex-1">
                          <BalanceFormulaCard
                            baseBudget={monthlyBudget}
                            totalIncomes={totalIncomes}
                            totalSpent={totalSpent}
                            remainingBalance={remainingBalance}
                          />
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </motion.div>
            )}

            {activeScreen === 'detail' && (
              <motion.div
                key="detail"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              >
                <div className="space-y-4">
                  {recentSavedNotice && (
                    <div
                      role="status"
                      className="max-w-4xl mx-auto bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/80 rounded-2xl px-4 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 text-sm font-medium text-[#0E5231] dark:text-emerald-300">
                        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{recentSavedNotice}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRecentSavedNotice(null)}
                        aria-label="Cerrar aviso"
                        className="p-1 rounded-full text-[#0E5231]/70 dark:text-emerald-300/70 hover:text-[#0E5231] dark:hover:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 cursor-pointer"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}

                  <MovementDetailScreen
                    movement={selectedMovement}
                    effectiveBudget={effectiveBudget}
                    categoryTotal={selectedCategoryTotal}
                    totalSpent={totalSpent}
                    totalIncomes={totalIncomes}
                    onBack={handleBackFromSubscreen}
                    onEditExpense={handleStartEditExpense}
                    onDeleteExpense={handleDeleteExpense}
                  />
                </div>
              </motion.div>
            )}

            {activeScreen === 'register-expense' && (
              <motion.div
                key="register-expense"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              >
                <RegisterExpenseScreen
                  key="new-expense"
                  remainingBalance={remainingBalance}
                  onSaveExpense={handleSaveExpense}
                  onCancel={handleBackFromSubscreen}
                />
              </motion.div>
            )}

            {activeScreen === 'register-income' && (
              <RegisterIncomeScreen
                key="register-income"
                currentAvailableBudget={effectiveBudget}
                remainingBalance={remainingBalance}
                onSaveIncome={handleSaveIncome}
                onCancel={handleBackFromSubscreen}
              />
            )}
          </AnimatePresence>
        </main>
      </div>

      {/* Modal de Historial completo al pulsar "Ver todo" */}
      <MovementsScreen
        isOpen={isMovementsModalOpen}
        movements={allMovements}
        hasExpenses={hasExpenses}
        searchQuery={searchQuery}
        onOpenDetail={(id) => handleOpenDetail(id, true)}
        onClose={() => setIsMovementsModalOpen(false)}
        onOpenRegister={() => handleOpenRegisterExpense(true)}
        onEditExpense={handleStartEditExpense}
        onDeleteExpense={handleDeleteExpense}
        isEditModalOpen={Boolean(editingExpense)}
        feedbackNotice={recentSavedNotice}
        onDismissFeedback={() => setRecentSavedNotice(null)}
      />

      {/* Modal de edición directa desde cualquier card */}
      <EditExpenseModal
        expense={editingExpense}
        remainingBalance={remainingBalance}
        onSave={handleSaveEditedExpense}
        onCancel={() => setEditingExpenseId(null)}
      />

      {/* Cajón lateral del Asistente Inteligente */}
      <AssistantDrawer
        isOpen={isAssistantOpen}
        onClose={() => setIsAssistantOpen(false)}
        userName={userName}
        onUserNameChange={setUserName}
        messages={assistantMessages}
        onMessagesChange={setAssistantMessages}
        onRegisterExpense={handleAssistantRegisterExpense}
        onUpdateExpense={handleAssistantUpdateExpense}
        onDeleteExpense={handleAssistantDeleteExpense}
        expenses={expenses}
        monthlyBudget={monthlyBudget}
        totalIncomes={totalIncomes}
        effectiveBudget={effectiveBudget}
        totalSpent={totalSpent}
        remainingBalance={remainingBalance}
        categorySummary={categorySummary}
      />
    </div>
  );
}
