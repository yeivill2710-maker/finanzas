import { FormEvent, useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowLeft, Check } from 'lucide-react';
import {
  CURRENT_DAY_OF_MONTH,
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  ExpenseEntry,
  formatCOP,
  TOTAL_DAYS_IN_MONTH,
} from '../data/budgetData';
import { getCategoryIconMeta } from './RecentMovements';

export interface NewExpensePayload {
  amount: number;
  category: ExpenseCategory;
  description: string;
  day: number;
  note: string;
}

interface RegisterExpenseScreenProps {
  remainingBalance: number;
  editingExpense?: ExpenseEntry | null;
  onSaveExpense: (payload: NewExpensePayload) => void;
  onCancel: () => void;
}

interface FormErrors {
  amount?: string;
  category?: string;
  description?: string;
  day?: string;
}

const QUICK_AMOUNTS = [10_000, 20_000, 50_000, 100_000];

export function RegisterExpenseScreen({
  remainingBalance,
  editingExpense,
  onSaveExpense,
  onCancel,
}: RegisterExpenseScreenProps) {
  const isEditing = Boolean(editingExpense);

  const [amountInput, setAmountInput] = useState<string>(() =>
    editingExpense
      ? new Intl.NumberFormat('es-CO').format(editingExpense.amount)
      : ''
  );
  const [category, setCategory] = useState<ExpenseCategory>(
    editingExpense?.category ?? 'Alimentación'
  );
  const [description, setDescription] = useState<string>(
    editingExpense?.description ?? ''
  );
  const [day, setDay] = useState<number>(
    editingExpense?.day ?? CURRENT_DAY_OF_MONTH
  );
  const [note, setNote] = useState<string>(editingExpense?.note ?? '');
  const [errors, setErrors] = useState<FormErrors>({});

  useEffect(() => {
    if (editingExpense) {
      setAmountInput(
        new Intl.NumberFormat('es-CO').format(editingExpense.amount)
      );
      setCategory(editingExpense.category);
      setDescription(editingExpense.description);
      setDay(editingExpense.day);
      setNote(editingExpense.note ?? '');
      setErrors({});
    }
  }, [editingExpense]);

  const amountRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLInputElement>(null);

  // Parse numeric digits cleanly (handles user typing 25000 or 25.000)
  const parseNumericAmount = (raw: string): number => {
    const digitsOnly = raw.replace(/[^\d]/g, '');
    if (!digitsOnly) return 0;
    return Number.parseInt(digitsOnly, 10);
  };

  const parsedAmount = parseNumericAmount(amountInput);
  const baselineBalance = editingExpense
    ? remainingBalance + editingExpense.amount
    : remainingBalance;
  const projectedBalance = baselineBalance - parsedAmount;

  const handleAmountChange = (value: string) => {
    const digitsOnly = value.replace(/[^\d]/g, '').slice(0, 9);
    if (!digitsOnly) {
      setAmountInput('');
    } else {
      const num = Number.parseInt(digitsOnly, 10);
      setAmountInput(new Intl.NumberFormat('es-CO').format(num));
    }
    if (errors.amount) {
      setErrors((prev) => ({ ...prev, amount: undefined }));
    }
  };

  const handleQuickAddAmount = (increment: number) => {
    const nextAmount = parsedAmount + increment;
    setAmountInput(new Intl.NumberFormat('es-CO').format(nextAmount));
    if (errors.amount) {
      setErrors((prev) => ({ ...prev, amount: undefined }));
    }
  };

  const validate = (): FormErrors => {
    const nextErrors: FormErrors = {};

    if (!parsedAmount || Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      nextErrors.amount = 'Ingresa un monto válido mayor a $0 COP.';
    } else if (parsedAmount < 100) {
      nextErrors.amount = 'El monto mínimo permitido es de $100 COP.';
    } else if (parsedAmount > 50_000_000) {
      nextErrors.amount = 'El monto supera el límite máximo permitido.';
    }

    if (!EXPENSE_CATEGORIES.includes(category)) {
      nextErrors.category = 'Selecciona una categoría válida.';
    }

    const trimmedDesc = description.trim();
    if (trimmedDesc.length < 3) {
      nextErrors.description = 'Escribe una descripción corta (mínimo 3 caracteres).';
    } else if (trimmedDesc.length > 80) {
      nextErrors.description = 'La descripción no debe superar 80 caracteres.';
    }

    if (day < 1 || day > TOTAL_DAYS_IN_MONTH) {
      nextErrors.day = 'Selecciona un día válido de noviembre.';
    }

    return nextErrors;
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const validationErrors = validate();

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      if (validationErrors.amount) {
        amountRef.current?.focus();
      } else if (validationErrors.description) {
        descriptionRef.current?.focus();
      }
      return;
    }

    onSaveExpense({
      amount: parsedAmount,
      category,
      description: description.trim(),
      day,
      note: note.trim(),
    });
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onCancel}
            aria-label="Volver al Dashboard"
            className="mt-0.5 w-9 h-9 rounded-full bg-white dark:bg-[#1A241F] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 hover:bg-slate-50 dark:hover:bg-[#223029] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          </button>
          <div>
            <h1 className="font-display text-2xl sm:text-[1.8rem] font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {isEditing ? 'Editar gasto' : 'Registrar nuevo gasto'}
            </h1>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              {isEditing
                ? 'Modifica los datos de este gasto y actualiza automáticamente tu saldo disponible.'
                : 'Registra tu pago en menos de 30 segundos para actualizar tu saldo disponible.'}
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Fast 3-Step Form */}
        <div className="lg:col-span-8 bg-white dark:bg-[#1A241F] border border-slate-200/80 dark:border-slate-800 rounded-[22px] p-5 sm:p-7 space-y-6">
          {/* 1. Monto */}
          <div>
            <label
              htmlFor="expense-amount"
              className="block font-display text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              1. ¿Cuánto pagaste? (COP)
            </label>
            <div className="mt-2 relative flex items-center">
              <span className="absolute left-4 font-display text-xl font-bold text-slate-400 dark:text-slate-500 pointer-events-none">
                $
              </span>
              <input
                ref={amountRef}
                id="expense-amount"
                type="text"
                inputMode="numeric"
                autoFocus
                value={amountInput}
                onChange={(e) => handleAmountChange(e.target.value)}
                placeholder="0"
                aria-invalid={Boolean(errors.amount)}
                aria-describedby={errors.amount ? 'amount-error' : undefined}
                className={`w-full pl-9 pr-16 py-3.5 rounded-2xl border bg-white dark:bg-[#131C17] font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100 placeholder:text-slate-300 dark:placeholder:text-slate-600 focus:outline-none focus:ring-2 transition-shadow ${
                  errors.amount
                    ? 'border-rose-400 focus:ring-rose-500/20 focus:border-rose-500'
                    : 'border-slate-200 dark:border-slate-700 focus:ring-emerald-700/20 focus:border-emerald-700'
                }`}
              />
              <span className="absolute right-4 text-xs font-semibold text-slate-500 dark:text-slate-400 pointer-events-none">
                COP
              </span>
            </div>

            {errors.amount && (
              <p id="amount-error" className="mt-2 flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.amount}</span>
              </p>
            )}

            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              {QUICK_AMOUNTS.map((quick) => (
                <button
                  key={quick}
                  type="button"
                  onClick={() => handleQuickAddAmount(quick)}
                  className="px-3 py-1 rounded-full bg-[#F3F6F4] dark:bg-[#131C17] hover:bg-emerald-50 dark:hover:bg-emerald-950/60 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-[#0E5231] dark:hover:text-emerald-300 border border-slate-200/70 dark:border-slate-700 transition-colors tabular-nums cursor-pointer"
                >
                  +{new Intl.NumberFormat('es-CO').format(quick)}
                </button>
              ))}
            </div>
          </div>

          {/* 2. Categoría (1-tap visual selector) */}
          <div>
            <span className="block font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              2. Categoría
            </span>
            <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {EXPENSE_CATEGORIES.map((cat) => {
                const { Icon, iconBg } = getCategoryIconMeta(cat);
                const isSelected = category === cat;

                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    aria-pressed={isSelected}
                    className={`flex items-center justify-between gap-2.5 p-3 rounded-2xl border text-left transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                      isSelected
                        ? 'border-[#0E5231] dark:border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/45 ring-1 ring-[#0E5231]/20 dark:ring-emerald-500/20'
                        : 'border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-[#131C17] hover:bg-slate-50 dark:hover:bg-[#1F2B25]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}
                        aria-hidden="true"
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {cat}
                      </span>
                    </div>
                    {isSelected && (
                      <span className="w-5 h-5 rounded-full bg-[#0E5231] dark:bg-emerald-600 text-white flex items-center justify-center shrink-0">
                        <Check className="w-3 h-3" aria-hidden="true" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Descripción */}
          <div>
            <label
              htmlFor="expense-description"
              className="block font-display text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              3. Descripción breve
            </label>
            <input
              ref={descriptionRef}
              id="expense-description"
              type="text"
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (errors.description) {
                  setErrors((prev) => ({ ...prev, description: undefined }));
                }
              }}
              placeholder="Ej. Almuerzo ejecutivo, recarga transporte, mercado..."
              maxLength={80}
              aria-invalid={Boolean(errors.description)}
              aria-describedby={errors.description ? 'description-error' : undefined}
              className={`mt-2 w-full px-4 py-3 rounded-2xl border bg-white dark:bg-[#131C17] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 transition-shadow ${
                errors.description
                  ? 'border-rose-400 focus:ring-rose-500/20 focus:border-rose-500'
                  : 'border-slate-200 dark:border-slate-700 focus:ring-emerald-700/20 focus:border-emerald-700'
              }`}
            />
            {errors.description && (
              <p id="description-error" className="mt-2 flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.description}</span>
              </p>
            )}
          </div>

          {/* 4. Fecha (defaults to Hoy) & Nota opcional */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
              <label
                htmlFor="expense-day"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Día de noviembre
              </label>
              <select
                id="expense-day"
                value={day}
                onChange={(e) => setDay(Number.parseInt(e.target.value, 10))}
                className="mt-1.5 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C17] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
              >
                {Array.from({ length: TOTAL_DAYS_IN_MONTH }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    {d} de noviembre, 2026 {d === CURRENT_DAY_OF_MONTH ? '(Hoy)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="expense-note"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Nota adicional (opcional)
              </label>
              <input
                id="expense-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ej. Pago rápido después de almorzar"
                maxLength={120}
                className="mt-1.5 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C17] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
              />
            </div>
          </div>
        </div>

        {/* Right: Live Impact Card + Guardar gasto Action */}
        <div className="lg:col-span-4 space-y-4">
          <div className="relative overflow-hidden rounded-[22px] p-5 sm:p-6 text-white bg-gradient-to-br from-[#0A4026] via-[#11643B] to-[#1A8450]">
            <svg
              aria-hidden="true"
              viewBox="0 0 320 200"
              className="pointer-events-none absolute inset-0 w-full h-full opacity-25"
              preserveAspectRatio="none"
            >
              <path
                d="M-20,160 C60,110 130,190 220,120 C275,78 300,30 340,40 L340,210 L-20,210 Z"
                fill="#062817"
              />
            </svg>

            <div className="relative">
              <p className="text-xs font-medium text-emerald-100/90">
                Vista previa en tu presupuesto
              </p>
              <p className="mt-2 font-display text-2xl sm:text-[1.75rem] font-bold tracking-tight tabular-nums">
                {formatCOP(projectedBalance)}
              </p>
              <p className="mt-1 text-xs text-emerald-100/85">
                Nuevo saldo disponible estimado
              </p>

              <dl className="mt-5 pt-4 border-t border-white/15 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-emerald-100/80">
                    {isEditing ? 'Saldo sin este gasto' : 'Saldo actual'}
                  </dt>
                  <dd className="font-medium tabular-nums">{formatCOP(baselineBalance)}</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-emerald-100/80">Este gasto</dt>
                  <dd className="font-semibold text-emerald-200 tabular-nums">
                    − {formatCOP(parsedAmount)}
                  </dd>
                </div>
              </dl>

              {projectedBalance < 0 && (
                <p className="mt-3 text-xs font-medium text-amber-200">
                  Aviso: este gasto superaría tu presupuesto mensual asignado.
                </p>
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-[#1A241F] border border-slate-200/80 dark:border-slate-800 rounded-[22px] p-4 space-y-2.5">
            <button
              type="submit"
              className="w-full py-3 px-4 rounded-full bg-[#0E5231] hover:bg-[#0A3E24] text-white font-display text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              {isEditing ? 'Guardar cambios' : 'Guardar gasto'}
            </button>

            <button
              type="button"
              onClick={onCancel}
              className="w-full py-2.5 px-4 rounded-full bg-white dark:bg-[#131C17] border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-[#223029] text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              Cancelar
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
