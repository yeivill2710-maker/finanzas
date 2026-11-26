import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { formatCOP } from '../data/budgetData';

interface BalanceFormulaCardProps {
  baseBudget: number;
  totalIncomes: number;
  totalSpent: number;
  remainingBalance: number;
}

export function BalanceFormulaCard({
  baseBudget,
  totalIncomes,
  totalSpent,
  remainingBalance,
}: BalanceFormulaCardProps) {
  const isPositiveBalance = remainingBalance >= 0;

  return (
    <section
      id="calculo-saldo"
      aria-labelledby="calculo-saldo-heading"
      className={`relative overflow-hidden rounded-[22px] p-5 sm:p-6 text-white flex flex-col justify-between min-h-[240px] transition-colors duration-200 ${
        isPositiveBalance
          ? 'bg-gradient-to-br from-[#072E1B] via-[#0D4A2C] to-[#156940]'
          : 'bg-gradient-to-br from-[#450A0A] via-[#7F1D1D] to-[#B91C1C]'
      }`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 360 260"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-30"
        preserveAspectRatio="none"
      >
        <path
          d="M-30,190 C70,130 160,245 270,155 C315,118 345,75 385,85 L385,270 L-30,270 Z"
          fill={isPositiveBalance ? '#041E11' : '#2C0606'}
        />
        <path
          d="M-20,60 C70,115 170,10 290,75 C330,96 360,40 385,20 L385,-10 L-20,-10 Z"
          fill={isPositiveBalance ? '#34D399' : '#FCA5A5'}
          fillOpacity="0.18"
        />
      </svg>

      <div className="relative">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="calculo-saldo-heading"
            className="font-display text-base sm:text-lg font-medium text-white/95"
          >
            Cálculo del saldo
          </h2>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-white">
            {isPositiveBalance ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-200" aria-hidden="true" />
                <span>Balance positivo</span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-3.5 h-3.5 text-amber-200" aria-hidden="true" />
                <span>Balance negativo</span>
              </>
            )}
          </span>
        </div>
        <p className="mt-1 text-xs text-white/80">
          Saldo = Presupuesto + Ingresos − Gastos
        </p>
      </div>

      <div className="relative my-4">
        <p className="font-display text-3xl sm:text-[2.2rem] font-bold tracking-tight text-white tabular-nums leading-none">
          {formatCOP(remainingBalance)}
        </p>
        <p className="mt-1.5 text-xs text-white/85">
          {isPositiveBalance
            ? 'Disponible para el resto del mes'
            : 'El gasto supera el presupuesto disponible'}
        </p>
      </div>

      <dl className="relative pt-3.5 border-t border-white/15 space-y-2 text-xs sm:text-sm">
        <div className="flex items-center justify-between gap-2">
          <dt className="text-white/85">Presupuesto inicial</dt>
          <dd className="font-medium text-white tabular-nums">{formatCOP(baseBudget)}</dd>
        </div>
        {totalIncomes > 0 && (
          <div className="flex items-center justify-between gap-2">
            <dt className="text-emerald-200">Ingresos registrados</dt>
            <dd className="font-semibold text-emerald-200 tabular-nums">
              + {formatCOP(totalIncomes)}
            </dd>
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          <dt className="text-white/85">Gastos registrados</dt>
          <dd className="font-medium text-white/90 tabular-nums">
            − {formatCOP(totalSpent)}
          </dd>
        </div>
      </dl>
    </section>
  );
}
