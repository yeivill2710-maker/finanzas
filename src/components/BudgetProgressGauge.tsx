import { formatCOP, formatPercent } from '../data/budgetData';

interface BudgetProgressGaugeProps {
  monthlyBudget: number;
  totalSpent: number;
  remainingBalance: number;
}

export function BudgetProgressGauge({
  monthlyBudget,
  totalSpent,
  remainingBalance,
}: BudgetProgressGaugeProps) {
  const isPositiveBalance = remainingBalance >= 0;
  const rawSpentPct = monthlyBudget > 0 ? (totalSpent / monthlyBudget) * 100 : 0;
  const clampedSpentPct = Math.min(100, Math.max(0, rawSpentPct));
  const remainingPct = Math.max(0, 100 - rawSpentPct);

  const radius = 92;
  const cx = 120;
  const cy = 114;
  const circumference = Math.PI * radius;
  const spentArcLength = (clampedSpentPct / 100) * circumference;
  const capArcLength = Math.min(spentArcLength * 0.35, 60);

  const primaryStroke = isPositiveBalance ? '#15803D' : '#DC2626';
  const capStroke = isPositiveBalance ? '#0B462C' : '#991B1B';

  return (
    <section
      id="progreso-mes"
      aria-labelledby="progreso-mes-heading"
      className="bg-white dark:bg-[#1A241F] border border-slate-200/80 dark:border-slate-800 rounded-[22px] p-5 sm:p-6 flex flex-col justify-between"
    >
      <div>
        <h2
          id="progreso-mes-heading"
          className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 tracking-tight"
        >
          Progreso del mes
        </h2>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Porcentaje gastado vs. disponible
        </p>
      </div>

      {/* Semi-circular gauge */}
      <div className="my-3 flex flex-col items-center justify-center">
        <div className="relative w-full max-w-[240px]">
          <svg
            viewBox="0 0 240 134"
            className="w-full h-auto overflow-visible"
            role="progressbar"
            aria-label="Porcentaje del presupuesto mensual gastado"
            aria-valuenow={Math.round(rawSpentPct)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <defs>
              <pattern
                id="gaugeHatch"
                width="8"
                height="8"
                patternTransform="rotate(42 0 0)"
                patternUnits="userSpaceOnUse"
              >
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="8"
                  stroke={isPositiveBalance ? '#15803D' : '#DC2626'}
                  strokeOpacity="0.42"
                  strokeWidth="2.5"
                />
              </pattern>
            </defs>

            {/* Remaining available budget background arc (hatched) */}
            <path
              d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
              fill="none"
              stroke="url(#gaugeHatch)"
              strokeWidth="26"
              strokeLinecap="round"
            />

            {/* Primary spent arc */}
            <path
              d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
              fill="none"
              stroke={primaryStroke}
              strokeWidth="26"
              strokeLinecap="round"
              strokeDasharray={`${spentArcLength} ${circumference}`}
            />

            {/* Leading cap accent */}
            {spentArcLength > 4 && (
              <path
                d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
                fill="none"
                stroke={capStroke}
                strokeWidth="26"
                strokeLinecap="round"
                strokeDasharray={`${capArcLength} ${circumference}`}
                strokeDashoffset={-(spentArcLength - capArcLength)}
              />
            )}
          </svg>

          {/* Center percentage readout */}
          <div className="absolute inset-x-0 bottom-2 flex flex-col items-center text-center pointer-events-none">
            <span
              className={`font-display text-3xl sm:text-[2.1rem] font-bold tracking-tight tabular-nums leading-none ${
                isPositiveBalance
                  ? 'text-slate-900 dark:text-slate-50'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {formatPercent(rawSpentPct)}%
            </span>
            <span
              className={`mt-1 text-xs font-medium ${
                isPositiveBalance
                  ? 'text-[#15803D] dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {isPositiveBalance ? 'Presupuesto gastado' : 'Presupuesto excedido'}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Legend */}
      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-3 text-xs">
        <div className="flex items-start gap-2">
          <span
            className={`mt-1 w-2.5 h-2.5 rounded-full shrink-0 ${
              isPositiveBalance ? 'bg-[#15803D]' : 'bg-rose-600'
            }`}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="font-medium text-slate-800 dark:text-slate-200">
              Gastado ({formatPercent(rawSpentPct)}%)
            </p>
            <p className="text-slate-500 dark:text-slate-400 tabular-nums truncate">{formatCOP(totalSpent)}</p>
          </div>
        </div>

        <div className="flex items-start gap-2">
          <span
            className={`mt-1 w-2.5 h-2.5 rounded-full shrink-0 ${
              isPositiveBalance
                ? 'border border-emerald-700/45 hatched-green-pattern'
                : 'bg-rose-200 dark:bg-rose-900/60 border border-rose-500'
            }`}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p
              className={`font-medium ${
                isPositiveBalance
                  ? 'text-slate-800 dark:text-slate-200'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {isPositiveBalance
                ? `Disponible (${formatPercent(remainingPct)}%)`
                : 'Balance negativo'}
            </p>
            <p
              className={`tabular-nums truncate ${
                isPositiveBalance
                  ? 'text-slate-500 dark:text-slate-400'
                  : 'text-rose-600 dark:text-rose-400 font-semibold'
              }`}
            >
              {formatCOP(remainingBalance)}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
