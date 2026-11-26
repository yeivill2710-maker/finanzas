import { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Clock,
  CreditCard,
  FileText,
  Pencil,
  Tag,
  Trash2,
} from 'lucide-react';
import {
  ExpenseEntry,
  formatCOP,
  formatNumberCOP,
  formatPercent,
  MovementEntry,
} from '../data/budgetData';
import { getCategoryIconMeta } from './RecentMovements';

interface MovementDetailScreenProps {
  movement?: MovementEntry | null;
  effectiveBudget: number;
  categoryTotal: number;
  totalSpent: number;
  totalIncomes: number;
  onBack: () => void;
  onEditExpense?: (expense: ExpenseEntry) => void;
  onDeleteExpense?: (expenseId: string) => void;
}

export function MovementDetailScreen({
  movement,
  effectiveBudget,
  categoryTotal,
  totalSpent,
  totalIncomes,
  onBack,
  onEditExpense,
  onDeleteExpense,
}: MovementDetailScreenProps) {
  const [confirmingDelete, setConfirmingDelete] = useState<boolean>(false);

  if (!movement) {
    return (
      <div className="max-w-4xl mx-auto">
        <div className="bg-white dark:bg-[#1A241F] border border-slate-200/80 dark:border-slate-800 rounded-[22px] px-6 py-14 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Selecciona un gasto en Movimientos para ver el detalle
          </p>
        </div>
      </div>
    );
  }

  const isIncome = movement.type === 'income';
  const pctOfBudget = effectiveBudget > 0 ? (movement.amount / effectiveBudget) * 100 : 0;

  if (isIncome) {
    const pctOfIncomes = totalIncomes > 0 ? (movement.amount / totalIncomes) * 100 : 100;

    return (
      <div className="space-y-5 max-w-4xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white dark:bg-[#1A241F] border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#223029] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Volver</span>
          </button>

          <button
            type="button"
            onClick={(e) => e.preventDefault()}
            aria-disabled="true"
            title="Edición deshabilitada para ingresos"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white dark:bg-[#1A241F] border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-[#223029] transition-colors whitespace-nowrap shrink-0 cursor-default"
          >
            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Editar</span>
          </button>
        </div>

        <section className="relative overflow-hidden rounded-[24px] p-6 sm:p-8 text-white bg-gradient-to-br from-[#0A4026] via-[#11643B] to-[#1A8450]">
          <svg
            aria-hidden="true"
            viewBox="0 0 400 200"
            className="pointer-events-none absolute inset-0 w-full h-full opacity-25"
            preserveAspectRatio="none"
          >
            <path
              d="M-20,165 C80,110 175,190 290,120 C340,85 375,35 420,45 L420,210 L-20,210 Z"
              fill="#062817"
            />
          </svg>

          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div
                className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0 text-2xl"
                aria-hidden="true"
              >
                💰
              </div>
              <div>
                <p className="text-xs font-medium text-emerald-100/90">Detalle del ingreso</p>
                <h1 className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight">
                  {movement.description}
                </h1>
              </div>
            </div>

            <span className="text-xs font-mono text-emerald-100/80">
              Registro #{movement.id}
            </span>
          </div>

          <div className="relative mt-6 pt-5 border-t border-white/15 flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <p className="text-xs text-emerald-100/85">Valor del ingreso</p>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-display text-3xl sm:text-[2.6rem] font-bold tracking-tight tabular-nums leading-none">
                  +{formatNumberCOP(movement.amount)}
                </span>
                <span className="text-sm font-semibold text-emerald-100/90">COP</span>
              </div>
            </div>

            <div className="text-left sm:text-right">
              <p className="text-xs text-emerald-100/85">Aporte al presupuesto disponible</p>
              <p className="mt-1 font-display text-base sm:text-lg font-semibold tabular-nums">
                {formatPercent(pctOfBudget)}% del presupuesto
              </p>
            </div>
          </div>
        </section>

        <section className="bg-white dark:bg-[#1A241F] border border-slate-200/80 dark:border-slate-800 rounded-[22px] p-5 sm:p-7 space-y-6">
          <h2 className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 pb-3 border-b border-slate-100 dark:border-slate-800">
            Información completa del ingreso
          </h2>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="flex items-start gap-3">
              <div
                className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                <Tag className="w-4 h-4" />
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Categoría</dt>
                <dd className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {movement.category}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div
                className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Fecha del ingreso</dt>
                <dd className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {movement.fullDateLabel}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div
                className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                <CreditCard className="w-4 h-4" />
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Medio de pago</dt>
                <dd className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {movement.paymentMethod}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div
                className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Hora de registro</dt>
                <dd className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {movement.time} h
                </dd>
              </div>
            </div>

            <div className="sm:col-span-2 flex items-start gap-3">
              <div
                className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Observaciones</dt>
                <dd className="mt-0.5 text-sm font-medium text-slate-800 dark:text-slate-200">
                  {movement.note?.trim() ? movement.note : 'Sin observaciones adicionales'}
                </dd>
              </div>
            </div>
          </dl>

          <div className="pt-5 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm">
            <div className="p-3.5 rounded-2xl bg-[#F7F9F7] dark:bg-[#131C17] border border-slate-100 dark:border-slate-800">
              <p className="text-slate-500 dark:text-slate-400">Sobre presupuesto disponible</p>
              <p className="mt-1 font-display font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {formatPercent(pctOfBudget)}% de {formatCOP(effectiveBudget)}
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#F7F9F7] dark:bg-[#131C17] border border-slate-100 dark:border-slate-800">
              <p className="text-slate-500 dark:text-slate-400">Participación en ingresos del mes</p>
              <p className="mt-1 font-display font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {formatPercent(pctOfIncomes)}% de {formatCOP(totalIncomes)}
              </p>
            </div>
          </div>
        </section>
      </div>
    );
  }

  const { Icon, iconBg } = getCategoryIconMeta(movement.category);
  const pctOfCategory = categoryTotal > 0 ? (movement.amount / categoryTotal) * 100 : 100;
  const pctOfSpent = totalSpent > 0 ? (movement.amount / totalSpent) * 100 : 100;

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      {/* Top action bar: Volver + Editar + Eliminar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white dark:bg-[#1A241F] border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#223029] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Volver</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {onEditExpense && (
            <button
              type="button"
              onClick={() => onEditExpense(movement)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white dark:bg-[#1A241F] border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#223029] hover:text-[#0E5231] dark:hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Editar</span>
            </button>
          )}

          {onDeleteExpense && !confirmingDelete && (
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-sm font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Borrar</span>
            </button>
          )}

          {onDeleteExpense && confirmingDelete && (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-rose-50 dark:bg-rose-950/70 border border-rose-300 dark:border-rose-700">
              <span className="text-xs font-semibold text-rose-800 dark:text-rose-200">
                ¿Eliminar gasto?
              </span>
              <button
                type="button"
                onClick={() => onDeleteExpense(movement.id)}
                className="px-3 py-1 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
              >
                Confirmar
              </button>
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                className="px-2.5 py-1 rounded-full bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Hero Dark Forest Green Amount Card */}
      <section className="relative overflow-hidden rounded-[24px] p-6 sm:p-8 text-white bg-gradient-to-br from-[#0A4026] via-[#11643B] to-[#1A8450]">
        <svg
          aria-hidden="true"
          viewBox="0 0 400 200"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-25"
          preserveAspectRatio="none"
        >
          <path
            d="M-20,165 C80,110 175,190 290,120 C340,85 375,35 420,45 L420,210 L-20,210 Z"
            fill="#062817"
          />
          <path
            d="M160,-10 C210,70 295,45 415,110 L415,-10 Z"
            fill="#34D399"
            fillOpacity="0.2"
          />
        </svg>

        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${iconBg}`}
              aria-hidden="true"
            >
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-emerald-100/90">Detalle del gasto</p>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight">
                {movement.description}
              </h1>
            </div>
          </div>

          <span className="text-xs font-mono text-emerald-100/80">
            Registro #{movement.id}
          </span>
        </div>

        <div className="relative mt-6 pt-5 border-t border-white/15 flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <p className="text-xs text-emerald-100/85">Monto registrado</p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-display text-3xl sm:text-[2.6rem] font-bold tracking-tight tabular-nums leading-none">
                {formatNumberCOP(movement.amount)}
              </span>
              <span className="text-sm font-semibold text-emerald-100/90">COP</span>
            </div>
          </div>

          <div className="text-left sm:text-right">
            <p className="text-xs text-emerald-100/85">Impacto en tu presupuesto</p>
            <p className="mt-1 font-display text-base sm:text-lg font-semibold tabular-nums">
              {formatPercent(pctOfBudget)}% del mes
            </p>
          </div>
        </div>
      </section>

      {/* Complete Expense Data Card */}
      <section className="bg-white dark:bg-[#1A241F] border border-slate-200/80 dark:border-slate-800 rounded-[22px] p-5 sm:p-7 space-y-6">
        <h2 className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 pb-3 border-b border-slate-100 dark:border-slate-800">
          Información completa del movimiento
        </h2>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="flex items-start gap-3">
            <div
              className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <Tag className="w-4 h-4" />
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Categoría</dt>
              <dd className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                {movement.category}
              </dd>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div
              className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Fecha del gasto</dt>
              <dd className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                {movement.fullDateLabel}
              </dd>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div
              className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Hora de registro</dt>
              <dd className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {movement.time} h
              </dd>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div
              className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Nota o detalle</dt>
              <dd className="mt-0.5 text-sm font-medium text-slate-800 dark:text-slate-200">
                {movement.note?.trim() ? movement.note : 'Sin nota adicional registrada'}
              </dd>
            </div>
          </div>
        </dl>

        {/* Contextual Proportional Breakdown */}
        <div className="pt-5 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs sm:text-sm">
          <div className="p-3.5 rounded-2xl bg-[#F7F9F7] dark:bg-[#131C17] border border-slate-100 dark:border-slate-800">
            <p className="text-slate-500 dark:text-slate-400">Sobre presupuesto disponible</p>
            <p className="mt-1 font-display font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {formatPercent(pctOfBudget)}% de {formatCOP(effectiveBudget)}
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#F7F9F7] dark:bg-[#131C17] border border-slate-100 dark:border-slate-800">
            <p className="text-slate-500 dark:text-slate-400">Sobre total gastado del mes</p>
            <p className="mt-1 font-display font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {formatPercent(pctOfSpent)}% de {formatCOP(totalSpent)}
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#F7F9F7] dark:bg-[#131C17] border border-slate-100 dark:border-slate-800">
            <p className="text-slate-500 dark:text-slate-400">Sobre su categoría</p>
            <p className="mt-1 font-display font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {formatPercent(pctOfCategory)}% de {formatCOP(categoryTotal)}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
