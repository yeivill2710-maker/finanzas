import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Pencil,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { formatCOP, formatNumberCOP, formatPercent } from '../data/budgetData';

interface MonthlySummaryProps {
  baseBudget: number;
  totalIncomes: number;
  effectiveBudget: number;
  totalSpent: number;
  remainingBalance: number;
  remainingDays: number;
  onUpdateBudget: (newBudget: number) => void;
  onFocusSection: (sectionId: string) => void;
}

export function MonthlySummary({
  baseBudget,
  totalIncomes,
  effectiveBudget,
  totalSpent,
  remainingBalance,
  remainingDays,
  onUpdateBudget,
  onFocusSection,
}: MonthlySummaryProps) {
  const [isEditingBudget, setIsEditingBudget] = useState<boolean>(false);
  const [budgetDraft, setBudgetDraft] = useState<string>(
    new Intl.NumberFormat('es-CO').format(baseBudget)
  );
  const [budgetError, setBudgetError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditingBudget) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isEditingBudget]);

  const isPositiveBalance = remainingBalance >= 0;
  const spentPct = effectiveBudget > 0 ? (totalSpent / effectiveBudget) * 100 : 0;
  const remainingPct = Math.max(0, 100 - spentPct);
  const dailyAvailableAverage =
    isPositiveBalance && remainingDays > 0
      ? remainingBalance / remainingDays
      : isPositiveBalance
      ? remainingBalance
      : 0;

  const startEditing = () => {
    setBudgetDraft(new Intl.NumberFormat('es-CO').format(baseBudget));
    setBudgetError(null);
    setIsEditingBudget(true);
  };

  const cancelEditing = () => {
    setIsEditingBudget(false);
    setBudgetError(null);
  };

  const handleBudgetInputChange = (raw: string) => {
    const digitsOnly = raw.replace(/[^\d]/g, '').slice(0, 10);
    if (!digitsOnly) {
      setBudgetDraft('');
    } else {
      const parsed = Number.parseInt(digitsOnly, 10);
      setBudgetDraft(new Intl.NumberFormat('es-CO').format(parsed));
    }
    if (budgetError) setBudgetError(null);
  };

  const handleBudgetSubmit = (event: FormEvent) => {
    event.preventDefault();
    const digitsOnly = budgetDraft.replace(/[^\d]/g, '');
    const parsed = digitsOnly ? Number.parseInt(digitsOnly, 10) : 0;

    if (!parsed || Number.isNaN(parsed) || parsed <= 0) {
      setBudgetError('Ingresa un presupuesto mayor a $0 COP.');
      return;
    }

    onUpdateBudget(parsed);
    setIsEditingBudget(false);
    setBudgetError(null);
  };

  return (
    <section
      aria-label="Resumen financiero del mes"
      className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
    >
      {/* Card 1: Disponible para gastar + Balance positivo / negativo */}
      <article
        className={`relative overflow-hidden rounded-[22px] p-5 sm:p-6 text-white shadow-xs flex flex-col justify-between min-h-[172px] transition-colors duration-200 ${
          isPositiveBalance
            ? 'bg-gradient-to-br from-[#0A4026] via-[#11643B] to-[#1A8450]'
            : 'bg-gradient-to-br from-[#7F1D1D] via-[#B91C1C] to-[#DC2626]'
        }`}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 320 200"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-25"
          preserveAspectRatio="none"
        >
          <path
            d="M-20,160 C60,110 130,190 220,120 C275,78 300,30 340,40 L340,210 L-20,210 Z"
            fill={isPositiveBalance ? '#062817' : '#450A0A'}
          />
          <path
            d="M120,-10 C165,65 235,45 335,105 L335,-10 Z"
            fill={isPositiveBalance ? '#34D399' : '#FCA5A5'}
            fillOpacity="0.22"
          />
        </svg>

        <div className="relative flex items-start justify-between gap-3">
          <h2 className="font-display text-sm sm:text-[15px] font-medium text-white/95">
            Disponible para gastar
          </h2>
          <button
            type="button"
            onClick={() => onFocusSection('calculo-saldo')}
            aria-label="Ver detalle del cálculo de saldo disponible"
            className="w-8 h-8 rounded-full bg-white text-slate-900 flex items-center justify-center shrink-0 hover:bg-slate-100 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="relative mt-3">
          <div className="flex items-baseline gap-1.5 flex-wrap">
            <span className="font-display text-[1.85rem] sm:text-[2.1rem] font-bold tracking-tight tabular-nums leading-none">
              {formatNumberCOP(remainingBalance)}
            </span>
            <span className="text-xs font-semibold text-white/85 tracking-wide">COP</span>
          </div>

          <p
            role="status"
            className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-white"
          >
            {isPositiveBalance ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-200" aria-hidden="true" />
                <span>
                  Balance positivo · {formatPercent(remainingPct)}% disponible
                </span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-200" aria-hidden="true" />
                <span>
                  Balance negativo · Excedido en {formatCOP(Math.abs(remainingBalance))}
                </span>
              </>
            )}
          </p>
        </div>
      </article>

      {/* Card 2: Presupuesto mensual (Base editable + ingresos acumulados) */}
      <article className="rounded-[22px] p-5 sm:p-6 bg-white dark:bg-[#1A241F] border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between min-h-[172px]">
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-display text-sm sm:text-[15px] font-medium text-slate-800 dark:text-slate-200">
            Presupuesto disponible
          </h2>
          {!isEditingBudget && (
            <button
              type="button"
              onClick={startEditing}
              aria-label="Editar presupuesto base mensual"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#223029] hover:text-[#0E5231] dark:hover:text-emerald-300 hover:border-emerald-700/40 transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              <Pencil className="w-3 h-3" aria-hidden="true" />
              <span>Editar</span>
            </button>
          )}
        </div>

        {isEditingBudget ? (
          <form onSubmit={handleBudgetSubmit} className="mt-2.5 space-y-2">
            <label htmlFor="edit-monthly-budget" className="sr-only">
              Nuevo presupuesto base mensual en COP
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-3 font-display text-base font-bold text-slate-400 dark:text-slate-500 pointer-events-none">
                $
              </span>
              <input
                ref={inputRef}
                id="edit-monthly-budget"
                type="text"
                inputMode="numeric"
                value={budgetDraft}
                onChange={(e) => handleBudgetInputChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    cancelEditing();
                  }
                }}
                aria-invalid={Boolean(budgetError)}
                className={`w-full pl-7 pr-11 py-2 rounded-xl border bg-white dark:bg-[#131C17] font-display text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 ${
                  budgetError
                    ? 'border-rose-400 focus:ring-rose-500/20 focus:border-rose-500'
                    : 'border-emerald-700/50 dark:border-emerald-600/60 focus:ring-emerald-700/20 focus:border-[#0E5231]'
                }`}
              />
              <span className="absolute right-3 text-[11px] font-semibold text-slate-400 dark:text-slate-500 pointer-events-none">
                COP
              </span>
            </div>

            {budgetError && (
              <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">{budgetError}</p>
            )}

            <div className="flex items-center gap-2 pt-0.5">
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#0E5231] hover:bg-[#0A3E24] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Guardar</span>
              </button>
              <button
                type="button"
                onClick={cancelEditing}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cancelar</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-3">
            <button
              type="button"
              onClick={startEditing}
              title="Haz clic para modificar el presupuesto base mensual"
              className="group text-left flex items-baseline gap-1.5 flex-wrap cursor-pointer rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              <span className="font-display text-[1.85rem] sm:text-[2.1rem] font-bold tracking-tight text-slate-900 dark:text-slate-50 group-hover:text-[#0E5231] dark:group-hover:text-emerald-400 transition-colors tabular-nums leading-none">
                {formatNumberCOP(effectiveBudget)}
              </span>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tracking-wide">COP</span>
            </button>
            <p className="mt-3 flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400 font-medium tabular-nums">
              <TrendingUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {totalIncomes > 0
                  ? `Base ${formatNumberCOP(baseBudget)} + ${formatNumberCOP(totalIncomes)} ingresos`
                  : 'Tope editable para noviembre'}
              </span>
            </p>
          </div>
        )}
      </article>

      {/* Card 3: Total gastado */}
      <article className="rounded-[22px] p-5 sm:p-6 bg-white dark:bg-[#1A241F] border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between min-h-[172px]">
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-display text-sm sm:text-[15px] font-medium text-slate-800 dark:text-slate-200">
            Total gastado
          </h2>
          <button
            type="button"
            onClick={() => onFocusSection('gastos-diarios')}
            aria-label="Ver detalle de gastos diarios"
            className="w-8 h-8 rounded-full border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0 hover:bg-slate-50 dark:hover:bg-[#223029] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-3">
          <div className="flex items-baseline gap-1.5 flex-wrap">
            <span className="font-display text-[1.85rem] sm:text-[2.1rem] font-bold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums leading-none">
              {formatNumberCOP(totalSpent)}
            </span>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tracking-wide">COP</span>
          </div>
          <p
            className={`mt-3 flex items-center gap-1.5 text-xs font-medium ${
              isPositiveBalance
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            <TrendingDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{formatPercent(spentPct)}% del presupuesto gastado</span>
          </p>
        </div>
      </article>

      {/* Card 4: Estado de cuenta */}
      <article className="rounded-[22px] p-5 sm:p-6 bg-white dark:bg-[#1A241F] border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between min-h-[172px]">
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-display text-sm sm:text-[15px] font-medium text-slate-800 dark:text-slate-200">
            Estado de cuenta
          </h2>
          <button
            type="button"
            onClick={() => onFocusSection('progreso-mes')}
            aria-label="Ver indicador de progreso del mes"
            className="w-8 h-8 rounded-full border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0 hover:bg-slate-50 dark:hover:bg-[#223029] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-3">
          <div className="flex items-center gap-2">
            {isPositiveBalance ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" aria-hidden="true" />
            )}
            <span
              className={`font-display text-xl sm:text-2xl font-bold tracking-tight ${
                isPositiveBalance
                  ? 'text-[#0E5231] dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {isPositiveBalance ? 'Balance positivo' : 'Balance negativo'}
            </span>
          </div>
          <p className="mt-3 text-xs text-slate-600 dark:text-slate-400 font-medium tabular-nums">
            {isPositiveBalance
              ? `Margen de ${formatCOP(dailyAvailableAverage)}/día (${remainingDays} días)`
              : 'Has superado tu presupuesto disponible'}
          </p>
        </div>
      </article>
    </section>
  );
}
