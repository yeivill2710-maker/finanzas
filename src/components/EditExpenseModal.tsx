import { FormEvent, useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, X } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  ExpenseEntry,
  formatCOP,
} from '../data/budgetData';
import { getCategoryIconMeta } from './RecentMovements';

export interface EditExpensePayload {
  id: string;
  description: string;
  category: ExpenseCategory;
  amount: number;
  isoDate: string;
  time: string;
  note: string;
}

interface EditExpenseModalProps {
  expense: ExpenseEntry | null;
  remainingBalance: number;
  onSave: (payload: EditExpensePayload) => void;
  onCancel: () => void;
}

interface FormErrors {
  description?: string;
  category?: string;
  amount?: string;
  isoDate?: string;
  time?: string;
}

export function EditExpenseModal({
  expense,
  remainingBalance,
  onSave,
  onCancel,
}: EditExpenseModalProps) {
  const [description, setDescription] = useState<string>('');
  const [category, setCategory] = useState<ExpenseCategory>('Alimentación');
  const [amountInput, setAmountInput] = useState<string>('');
  const [isoDate, setIsoDate] = useState<string>('');
  const [time, setTime] = useState<string>('12:00');
  const [note, setNote] = useState<string>('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const descriptionRef = useRef<HTMLInputElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!expense) return;

    setDescription(expense.description);
    setCategory(expense.category);
    setAmountInput(new Intl.NumberFormat('es-CO').format(expense.amount));
    setIsoDate(expense.isoDate);
    setTime(expense.time || '12:00');
    setNote(expense.note ?? '');
    setErrors({});
    setFormError(null);

    const focusTimer = window.setTimeout(() => {
      descriptionRef.current?.focus();
    }, 40);

    return () => window.clearTimeout(focusTimer);
  }, [expense]);

  useEffect(() => {
    if (!expense) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onCancel();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [expense, onCancel]);

  if (!expense) return null;

  const parseNumericAmount = (raw: string): number => {
    const digitsOnly = raw.replace(/[^\d]/g, '');
    if (!digitsOnly) return 0;
    return Number.parseInt(digitsOnly, 10);
  };

  const parsedAmount = parseNumericAmount(amountInput);
  const baselineBalance = remainingBalance + expense.amount;
  const projectedBalance = baselineBalance - parsedAmount;

  const handleAmountChange = (raw: string) => {
    const digitsOnly = raw.replace(/[^\d]/g, '').slice(0, 10);
    if (!digitsOnly) {
      setAmountInput('');
    } else {
      const parsed = Number.parseInt(digitsOnly, 10);
      setAmountInput(new Intl.NumberFormat('es-CO').format(parsed));
    }
    if (errors.amount) {
      setErrors((prev) => ({ ...prev, amount: undefined }));
    }
    if (formError) setFormError(null);
  };

  const validate = (): FormErrors => {
    const nextErrors: FormErrors = {};

    const trimmedDescription = description.trim();
    if (!trimmedDescription) {
      nextErrors.description = 'La descripción del gasto es obligatoria.';
    } else if (trimmedDescription.length > 80) {
      nextErrors.description = 'La descripción no debe superar los 80 caracteres.';
    }

    if (!EXPENSE_CATEGORIES.includes(category)) {
      nextErrors.category = 'Selecciona una categoría válida.';
    }

    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      nextErrors.amount = 'Ingresa un valor numérico mayor a $0 COP.';
    } else if (parsedAmount > 500_000_000) {
      nextErrors.amount = 'El valor supera el límite máximo permitido.';
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
      nextErrors.isoDate = 'Selecciona una fecha válida para el movimiento.';
    } else {
      const [yearStr, monthStr, dayStr] = isoDate.split('-');
      const testDate = new Date(
        Number.parseInt(yearStr, 10),
        Number.parseInt(monthStr, 10) - 1,
        Number.parseInt(dayStr, 10)
      );
      if (
        Number.isNaN(testDate.getTime()) ||
        testDate.getMonth() !== Number.parseInt(monthStr, 10) - 1 ||
        testDate.getDate() !== Number.parseInt(dayStr, 10)
      ) {
        nextErrors.isoDate = 'La fecha ingresada no es válida.';
      }
    }

    if (time && !/^\d{2}:\d{2}$/.test(time)) {
      nextErrors.time = 'Ingresa una hora válida (HH:MM).';
    }

    return nextErrors;
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const validationErrors = validate();

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setFormError('No se pudieron guardar los cambios. Revisa los campos marcados.');
      if (validationErrors.description) {
        descriptionRef.current?.focus();
      } else if (validationErrors.amount) {
        amountRef.current?.focus();
      } else if (validationErrors.isoDate) {
        dateRef.current?.focus();
      }
      return;
    }

    onSave({
      id: expense.id,
      description: description.trim(),
      category,
      amount: parsedAmount,
      isoDate,
      time: time || expense.time,
      note: note.trim(),
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-editar-gasto-title"
      className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-6 bg-slate-950/50 dark:bg-black/70 backdrop-blur-[2px]"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-2xl max-h-[92vh] bg-[#F7F9F7] dark:bg-[#131C17] border border-white dark:border-slate-800 rounded-[26px] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 sm:px-6 bg-white dark:bg-[#1A241F] border-b border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2
              id="modal-editar-gasto-title"
              className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
            >
              Editar gasto
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Modifica los datos del movimiento seleccionado · Registro #{expense.id}
            </p>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="Cerrar edición de gasto"
            className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} noValidate className="p-5 sm:p-6 overflow-y-auto space-y-5">
          {formError && (
            <div
              role="alert"
              className="rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/80 px-4 py-3 flex items-center gap-2.5 text-xs sm:text-sm font-medium text-rose-800 dark:text-rose-200"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          {/* Descripción & Valor */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="edit-expense-description"
                className="block font-display text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100"
              >
                Nombre o descripción *
              </label>
              <input
                ref={descriptionRef}
                id="edit-expense-description"
                type="text"
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  if (errors.description) {
                    setErrors((prev) => ({ ...prev, description: undefined }));
                  }
                  if (formError) setFormError(null);
                }}
                maxLength={80}
                placeholder="Ej. Almuerzo, transporte..."
                aria-invalid={Boolean(errors.description)}
                aria-describedby={errors.description ? 'edit-description-error' : undefined}
                className={`mt-1.5 w-full px-3.5 py-2.5 rounded-xl border bg-white dark:bg-[#1A241F] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 transition-shadow ${
                  errors.description
                    ? 'border-rose-400 focus:ring-rose-500/20 focus:border-rose-500'
                    : 'border-slate-200 dark:border-slate-700 focus:ring-emerald-700/20 focus:border-emerald-700'
                }`}
              />
              {errors.description && (
                <p
                  id="edit-description-error"
                  className="mt-1.5 flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400"
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{errors.description}</span>
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="edit-expense-amount"
                className="block font-display text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100"
              >
                Valor del gasto (COP) *
              </label>
              <div className="mt-1.5 relative flex items-center">
                <span className="absolute left-3.5 font-display text-base font-bold text-slate-400 dark:text-slate-500 pointer-events-none">
                  $
                </span>
                <input
                  ref={amountRef}
                  id="edit-expense-amount"
                  type="text"
                  inputMode="numeric"
                  value={amountInput}
                  onChange={(e) => handleAmountChange(e.target.value)}
                  placeholder="0"
                  aria-invalid={Boolean(errors.amount)}
                  aria-describedby={errors.amount ? 'edit-amount-error' : undefined}
                  className={`w-full pl-8 pr-12 py-2.5 rounded-xl border bg-white dark:bg-[#1A241F] font-display text-base font-bold tabular-nums text-slate-900 dark:text-slate-100 placeholder:text-slate-300 dark:placeholder:text-slate-600 focus:outline-none focus:ring-2 transition-shadow ${
                    errors.amount
                      ? 'border-rose-400 focus:ring-rose-500/20 focus:border-rose-500'
                      : 'border-slate-200 dark:border-slate-700 focus:ring-emerald-700/20 focus:border-emerald-700'
                  }`}
                />
                <span className="absolute right-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400 pointer-events-none">
                  COP
                </span>
              </div>
              {errors.amount && (
                <p
                  id="edit-amount-error"
                  className="mt-1.5 flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400"
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{errors.amount}</span>
                </p>
              )}
            </div>
          </div>

          {/* Categoría */}
          <div>
            <span className="block font-display text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
              Categoría *
            </span>
            <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
              {EXPENSE_CATEGORIES.map((cat) => {
                const { Icon, iconBg } = getCategoryIconMeta(cat);
                const isSelected = category === cat;

                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setCategory(cat);
                      if (errors.category) {
                        setErrors((prev) => ({ ...prev, category: undefined }));
                      }
                      if (formError) setFormError(null);
                    }}
                    aria-pressed={isSelected}
                    className={`flex items-center justify-between gap-2.5 p-2.5 rounded-2xl border text-left transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                      isSelected
                        ? 'border-[#0E5231] dark:border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/45 ring-1 ring-[#0E5231]/20 dark:ring-emerald-500/20'
                        : 'border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-[#1A241F] hover:bg-slate-50 dark:hover:bg-[#223029]'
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
            {errors.category && (
              <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.category}</span>
              </p>
            )}
          </div>

          {/* Fecha y Hora */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="edit-expense-date"
                className="block font-display text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100"
              >
                Fecha del movimiento *
              </label>
              <input
                ref={dateRef}
                id="edit-expense-date"
                type="date"
                value={isoDate}
                onChange={(e) => {
                  setIsoDate(e.target.value);
                  if (errors.isoDate) {
                    setErrors((prev) => ({ ...prev, isoDate: undefined }));
                  }
                  if (formError) setFormError(null);
                }}
                aria-invalid={Boolean(errors.isoDate)}
                aria-describedby={errors.isoDate ? 'edit-date-error' : undefined}
                className={`mt-1.5 w-full px-3.5 py-2.5 rounded-xl border bg-white dark:bg-[#1A241F] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 transition-shadow ${
                  errors.isoDate
                    ? 'border-rose-400 focus:ring-rose-500/20 focus:border-rose-500'
                    : 'border-slate-200 dark:border-slate-700 focus:ring-emerald-700/20 focus:border-emerald-700'
                }`}
              />
              {errors.isoDate && (
                <p
                  id="edit-date-error"
                  className="mt-1.5 flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400"
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{errors.isoDate}</span>
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="edit-expense-time"
                className="block font-display text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100"
              >
                Hora de registro
              </label>
              <input
                id="edit-expense-time"
                type="time"
                value={time}
                onChange={(e) => {
                  setTime(e.target.value);
                  if (errors.time) {
                    setErrors((prev) => ({ ...prev, time: undefined }));
                  }
                }}
                className="mt-1.5 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1A241F] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
              />
              {errors.time && (
                <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{errors.time}</span>
                </p>
              )}
            </div>
          </div>

          {/* Nota adicional */}
          <div>
            <label
              htmlFor="edit-expense-note"
              className="block font-display text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              Nota o detalle adicional (opcional)
            </label>
            <input
              id="edit-expense-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={120}
              placeholder="Ej. Pago rápido después de almorzar"
              className="mt-1.5 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1A241F] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
            />
          </div>

          {/* Vista previa rápida del impacto en saldo */}
          <div className="rounded-2xl bg-white dark:bg-[#1A241F] border border-slate-200/80 dark:border-slate-800 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-500 dark:text-slate-400">
              Saldo disponible estimado tras guardar:
            </span>
            <span
              className={`font-display text-sm font-bold tabular-nums ${
                projectedBalance >= 0
                  ? 'text-[#0E5231] dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {formatCOP(projectedBalance)}
            </span>
          </div>

          {/* Actions */}
          <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              className="w-full sm:w-auto px-5 py-2.5 rounded-full bg-white dark:bg-[#1A241F] border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-[#223029] text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="w-full sm:w-auto px-6 py-2.5 rounded-full bg-[#0E5231] hover:bg-[#0A3E24] text-white font-display text-sm font-semibold shadow-xs transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              Guardar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
