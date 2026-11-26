import { FormEvent, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  CreditCard,
  FileText,
  FolderOpen,
} from 'lucide-react';
import {
  CURRENT_ISO_DATE,
  formatCOP,
  INCOME_CATEGORIES,
  IncomeCategory,
  PAYMENT_METHODS,
  PaymentMethod,
} from '../data/budgetData';

export interface NewIncomePayload {
  amount: number;
  description: string;
  category: IncomeCategory;
  isoDate: string;
  paymentMethod: PaymentMethod;
  note: string;
}

interface RegisterIncomeScreenProps {
  currentAvailableBudget: number;
  remainingBalance: number;
  onSaveIncome: (payload: NewIncomePayload) => void;
  onCancel: () => void;
}

interface FormErrors {
  amount?: string;
  description?: string;
  category?: string;
  isoDate?: string;
  paymentMethod?: string;
}

const QUICK_INCOME_CHIPS = [100_000, 500_000, 1_000_000];

export function RegisterIncomeScreen({
  currentAvailableBudget,
  remainingBalance,
  onSaveIncome,
  onCancel,
}: RegisterIncomeScreenProps) {
  const [amountInput, setAmountInput] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [category, setCategory] = useState<IncomeCategory>('Salario');
  const [isoDate, setIsoDate] = useState<string>(CURRENT_ISO_DATE);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cuenta bancaria');
  const [note, setNote] = useState<string>('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSavingSuccess, setIsSavingSuccess] = useState<boolean>(false);

  const amountRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLInputElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);

  const parseNumericAmount = (raw: string): number => {
    const digitsOnly = raw.replace(/[^\d]/g, '');
    if (!digitsOnly) return 0;
    return Number.parseInt(digitsOnly, 10);
  };

  const parsedAmount = parseNumericAmount(amountInput);
  const projectedAvailableBudget = currentAvailableBudget + parsedAmount;
  const projectedBalance = remainingBalance + parsedAmount;

  const handleAmountChange = (value: string) => {
    if (value.includes('-')) {
      setErrors((prev) => ({
        ...prev,
        amount: 'No se permiten valores negativos en el ingreso.',
      }));
    }

    const digitsOnly = value.replace(/[^\d]/g, '').slice(0, 10);
    if (!digitsOnly) {
      setAmountInput('');
    } else {
      const num = Number.parseInt(digitsOnly, 10);
      setAmountInput(new Intl.NumberFormat('es-CO').format(num));
    }

    if (errors.amount && !value.includes('-')) {
      setErrors((prev) => ({ ...prev, amount: undefined }));
    }
  };

  const handleQuickAdd = (increment: number) => {
    const next = parsedAmount + increment;
    setAmountInput(new Intl.NumberFormat('es-CO').format(next));
    if (errors.amount) {
      setErrors((prev) => ({ ...prev, amount: undefined }));
    }
  };

  const validate = (): FormErrors => {
    const nextErrors: FormErrors = {};

    if (!amountInput.trim() || Number.isNaN(parsedAmount)) {
      nextErrors.amount = 'Por favor ingresa el valor del ingreso.';
    } else if (parsedAmount <= 0) {
      nextErrors.amount = 'El valor del ingreso debe ser mayor que $0 COP.';
    }

    if (description.trim().length < 2) {
      nextErrors.description = 'Escribe una descripción para identificar el ingreso.';
    }

    if (!INCOME_CATEGORIES.includes(category)) {
      nextErrors.category = 'Selecciona una categoría válida.';
    }

    if (!isoDate) {
      nextErrors.isoDate = 'Selecciona la fecha del ingreso.';
    }

    if (!PAYMENT_METHODS.includes(paymentMethod)) {
      nextErrors.paymentMethod = 'Selecciona un medio de pago.';
    }

    return nextErrors;
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (isSavingSuccess) return;

    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      if (validationErrors.amount) {
        amountRef.current?.focus();
      } else if (validationErrors.description) {
        descriptionRef.current?.focus();
      } else if (validationErrors.isoDate) {
        dateRef.current?.focus();
      }
      return;
    }

    setIsSavingSuccess(true);
    window.setTimeout(() => {
      onSaveIncome({
        amount: parsedAmount,
        description: description.trim(),
        category,
        isoDate,
        paymentMethod,
        note: note.trim(),
      });
    }, 450);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-5 max-w-4xl mx-auto"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onCancel}
            aria-label="Volver al Dashboard"
            className="mt-0.5 w-9 h-9 rounded-full bg-white dark:bg-[#1A241F] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 hover:bg-slate-50 dark:hover:bg-[#223029] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3DF5]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          </button>
          <div>
            <h1 className="font-display text-2xl sm:text-[1.8rem] font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Registrar Nuevo Ingreso
            </h1>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              Registra cualquier ingreso recibido durante el mes para aumentar automáticamente tu presupuesto disponible.
            </p>
          </div>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
      >
        {/* Left: Form Fields */}
        <div className="lg:col-span-8 bg-white dark:bg-[#1A241F] border border-slate-200/80 dark:border-slate-800 rounded-[22px] p-5 sm:p-7 shadow-[0_2px_12px_rgba(15,23,42,0.03)] space-y-5">
          {/* Valor del ingreso (obligatorio) */}
          <div>
            <label
              htmlFor="income-amount"
              className="block font-display text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              Valor del ingreso <span className="text-[#5B3DF5] dark:text-indigo-400">*</span>
            </label>
            <div className="mt-2 relative flex items-center">
              <span className="absolute left-4 font-display text-xl font-bold text-slate-400 dark:text-slate-500 pointer-events-none">
                $
              </span>
              <input
                ref={amountRef}
                id="income-amount"
                type="text"
                inputMode="numeric"
                autoFocus
                value={amountInput}
                onChange={(e) => handleAmountChange(e.target.value)}
                placeholder="850.000"
                aria-invalid={Boolean(errors.amount)}
                aria-describedby={errors.amount ? 'income-amount-error' : undefined}
                className={`w-full pl-9 pr-16 py-3.5 rounded-2xl border bg-white dark:bg-[#131C17] font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100 placeholder:text-slate-300 dark:placeholder:text-slate-600 focus:outline-none focus:ring-2 transition-shadow ${
                  errors.amount
                    ? 'border-rose-400 focus:ring-rose-500/20 focus:border-rose-500'
                    : 'border-slate-200 dark:border-slate-700 focus:ring-[#5B3DF5]/20 focus:border-[#5B3DF5]'
                }`}
              />
              <span className="absolute right-4 text-xs font-semibold text-slate-500 dark:text-slate-400 pointer-events-none">
                COP
              </span>
            </div>

            {errors.amount && (
              <p
                id="income-amount-error"
                className="mt-2 flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
              >
                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.amount}</span>
              </p>
            )}

            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              {QUICK_INCOME_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => handleQuickAdd(chip)}
                  className="px-3 py-1 rounded-full bg-[#F4F2FF] dark:bg-[#261E47] hover:bg-[#EAE5FF] dark:hover:bg-[#31265C] text-xs font-medium text-[#4A2EE0] dark:text-indigo-300 border border-[#5B3DF5]/15 dark:border-indigo-500/25 transition-colors tabular-nums cursor-pointer"
                >
                  +{new Intl.NumberFormat('es-CO').format(chip)}
                </button>
              ))}
            </div>
          </div>

          {/* Descripción */}
          <div>
            <label
              htmlFor="income-description"
              className="block font-display text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              Descripción <span className="text-[#5B3DF5] dark:text-indigo-400">*</span>
            </label>
            <input
              ref={descriptionRef}
              id="income-description"
              type="text"
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (errors.description) {
                  setErrors((prev) => ({ ...prev, description: undefined }));
                }
              }}
              placeholder="Ej. Salario, Freelance, Venta de computador, Bonificación, Reembolso"
              maxLength={80}
              aria-invalid={Boolean(errors.description)}
              aria-describedby={errors.description ? 'income-description-error' : undefined}
              className={`mt-2 w-full px-4 py-3 rounded-2xl border bg-white dark:bg-[#131C17] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 transition-shadow ${
                errors.description
                  ? 'border-rose-400 focus:ring-rose-500/20 focus:border-rose-500'
                  : 'border-slate-200 dark:border-slate-700 focus:ring-[#5B3DF5]/20 focus:border-[#5B3DF5]'
              }`}
            />
            {errors.description && (
              <p
                id="income-description-error"
                className="mt-2 flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
              >
                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.description}</span>
              </p>
            )}
          </div>

          {/* Categoría & Fecha */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="income-category"
                className="flex items-center gap-1.5 font-display text-sm font-semibold text-slate-900 dark:text-slate-100"
              >
                <FolderOpen className="w-4 h-4 text-[#5B3DF5] dark:text-indigo-400" aria-hidden="true" />
                <span>Categoría</span>
              </label>
              <select
                id="income-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as IncomeCategory)}
                className="mt-2 w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C17] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#5B3DF5]/20 focus:border-[#5B3DF5]"
              >
                {INCOME_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="income-date"
                className="flex items-center gap-1.5 font-display text-sm font-semibold text-slate-900 dark:text-slate-100"
              >
                <Calendar className="w-4 h-4 text-[#5B3DF5] dark:text-indigo-400" aria-hidden="true" />
                <span>Fecha del ingreso</span>
              </label>
              <input
                ref={dateRef}
                id="income-date"
                type="date"
                value={isoDate}
                onChange={(e) => {
                  setIsoDate(e.target.value);
                  if (errors.isoDate) {
                    setErrors((prev) => ({ ...prev, isoDate: undefined }));
                  }
                }}
                aria-invalid={Boolean(errors.isoDate)}
                className={`mt-2 w-full px-3.5 py-2.5 rounded-2xl border bg-white dark:bg-[#131C17] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 ${
                  errors.isoDate
                    ? 'border-rose-400 focus:ring-rose-500/20 focus:border-rose-500'
                    : 'border-slate-200 dark:border-slate-700 focus:ring-[#5B3DF5]/20 focus:border-[#5B3DF5]'
                }`}
              />
              {errors.isoDate && (
                <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">{errors.isoDate}</p>
              )}
            </div>
          </div>

          {/* Medio de pago */}
          <div>
            <label
              htmlFor="income-payment-method"
              className="flex items-center gap-1.5 font-display text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              <CreditCard className="w-4 h-4 text-[#5B3DF5] dark:text-indigo-400" aria-hidden="true" />
              <span>Medio de pago</span>
            </label>
            <select
              id="income-payment-method"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              className="mt-2 w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C17] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#5B3DF5]/20 focus:border-[#5B3DF5]"
            >
              {PAYMENT_METHODS.map((method) => (
                <option key={method} value={method}>
                  {method}
                </option>
              ))}
            </select>
          </div>

          {/* Observaciones (opcional multilínea) */}
          <div>
            <label
              htmlFor="income-observations"
              className="flex items-center gap-1.5 font-display text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              <FileText className="w-4 h-4 text-slate-400 dark:text-slate-500" aria-hidden="true" />
              <span>Observaciones (opcional)</span>
            </label>
            <textarea
              id="income-observations"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Agrega detalles adicionales sobre este ingreso..."
              maxLength={240}
              className="mt-2 w-full px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C17] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 resize-y focus:outline-none focus:ring-2 focus:ring-[#5B3DF5]/20 focus:border-[#5B3DF5]"
            />
          </div>
        </div>

        {/* Right: Impact Preview + Guardar ingreso / Cancelar */}
        <div className="lg:col-span-4 space-y-4">
          <div className="relative overflow-hidden rounded-[22px] p-5 sm:p-6 text-white bg-gradient-to-br from-[#3A22B8] via-[#4C31DB] to-[#5B3DF5] shadow-sm">
            <svg
              aria-hidden="true"
              viewBox="0 0 320 200"
              className="pointer-events-none absolute inset-0 w-full h-full opacity-25"
              preserveAspectRatio="none"
            >
              <path
                d="M-20,160 C60,110 130,190 220,120 C275,78 300,30 340,40 L340,210 L-20,210 Z"
                fill="#1E106B"
              />
            </svg>

            <div className="relative">
              <p className="text-xs font-medium text-indigo-100/90">
                Impacto en tu saldo disponible
              </p>
              <p className="mt-2 font-display text-2xl sm:text-[1.8rem] font-bold tracking-tight tabular-nums">
                {formatCOP(projectedBalance)}
              </p>
              <p className="mt-1 text-xs text-indigo-100/85">
                Nuevo saldo disponible tras registrar
              </p>

              <dl className="mt-5 pt-4 border-t border-white/15 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-indigo-100/80">Saldo actual</dt>
                  <dd className="font-medium tabular-nums">{formatCOP(remainingBalance)}</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-indigo-100/80">Este ingreso</dt>
                  <dd className="font-semibold text-emerald-200 tabular-nums">
                    + {formatCOP(parsedAmount)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/10">
                  <dt className="text-indigo-100/80">Presupuesto disponible</dt>
                  <dd className="font-semibold tabular-nums">
                    {formatCOP(projectedAvailableBudget)}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          <div className="bg-white dark:bg-[#1A241F] border border-slate-200/80 dark:border-slate-800 rounded-[22px] p-4 space-y-2.5 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
            {isSavingSuccess ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                className="py-3 px-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-sm font-semibold flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <span>✅ Ingreso registrado correctamente.</span>
              </motion.div>
            ) : (
              <motion.button
                type="submit"
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
                className="w-full py-3 px-4 rounded-full bg-[#5B3DF5] hover:bg-[#492CE0] text-white font-display text-sm font-semibold shadow-sm transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3DF5]"
              >
                Guardar ingreso
              </motion.button>
            )}

            <button
              type="button"
              onClick={onCancel}
              disabled={isSavingSuccess}
              className="w-full py-2.5 px-4 rounded-full bg-slate-200/85 dark:bg-slate-800 hover:bg-slate-300/85 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400"
            >
              Cancelar
            </button>
          </div>
        </div>
      </form>
    </motion.div>
  );
}
