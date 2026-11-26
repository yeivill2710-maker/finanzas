import { useState } from 'react';
import { BarChart3, TrendingUp } from 'lucide-react';
import { DailyExpense, formatCOP, formatShortCOP } from '../data/budgetData';

interface DailyExpensesChartProps {
  expenses: DailyExpense[];
  selectedDay: number;
  onSelectDay: (day: number) => void;
}

type RangeMode = 'month' | 'week';
type ChartType = 'bars' | 'line';

export function DailyExpensesChart({
  expenses,
  selectedDay,
  onSelectDay,
}: DailyExpensesChartProps) {
  const [rangeMode, setRangeMode] = useState<RangeMode>('month');
  const [chartType, setChartType] = useState<ChartType>('bars');
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);

  const recordedDays = expenses.filter((d) => !d.isFuture);
  const totalRecorded = recordedDays.reduce((acc, d) => acc + d.amount, 0);
  const averageDaily = recordedDays.length > 0 ? totalRecorded / recordedDays.length : 0;

  const visibleExpenses =
    rangeMode === 'month' ? expenses : expenses.slice(18, 25);

  const activeDay = hoveredDay ?? selectedDay;
  const activeExpense =
    expenses.find((d) => d.day === activeDay) ?? recordedDays[recordedDays.length - 1];

  const peakVisible = visibleExpenses.reduce(
    (max, d) => (d.amount > max ? d.amount : max),
    0
  );
  const yMax = Math.max(200_000, Math.ceil(peakVisible / 50_000) * 50_000);
  const yTicks = [0, Math.round(yMax / 2), yMax];

  // Tuned viewBox so axis labels stay crisp and legible at desktop & mobile sizes
  const svgWidth = 500;
  const svgHeight = 252;
  const paddingLeft = 54;
  const paddingRight = 14;
  const paddingTop = 22;
  const paddingBottom = 46;
  const plotWidth = svgWidth - paddingLeft - paddingRight;
  const plotHeight = svgHeight - paddingTop - paddingBottom;

  const stepX = plotWidth / visibleExpenses.length;
  const barWidth =
    rangeMode === 'month' ? Math.min(11, stepX * 0.68) : Math.min(38, stepX * 0.6);

  const getY = (amount: number) =>
    paddingTop + plotHeight - (Math.min(amount, yMax) / yMax) * plotHeight;

  const getBarTone = (amount: number, isActive: boolean) => {
    if (isActive) return '#093B22';
    if (amount >= yMax * 0.6) return '#0E5231';
    if (amount >= yMax * 0.2) return '#15803D';
    return '#64CE9E';
  };

  // Line/point coordinates for recorded items within visibleExpenses
  const visibleRecordedPoints = visibleExpenses
    .map((item, idx) => {
      if (item.isFuture) return null;
      const x = paddingLeft + idx * stepX + stepX / 2;
      const y = getY(item.amount);
      return { x, y, item, idx };
    })
    .filter((pt): pt is NonNullable<typeof pt> => pt !== null);

  const linePath = visibleRecordedPoints
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    visibleRecordedPoints.length > 1
      ? `${linePath} L ${visibleRecordedPoints[visibleRecordedPoints.length - 1].x.toFixed(1)} ${(
          paddingTop + plotHeight
        ).toFixed(1)} L ${visibleRecordedPoints[0].x.toFixed(1)} ${(paddingTop + plotHeight).toFixed(1)} Z`
      : '';

  // Compute hovered tooltip geometry
  const hoveredIdx =
    hoveredDay !== null ? visibleExpenses.findIndex((d) => d.day === hoveredDay) : -1;
  const hoveredItem = hoveredIdx >= 0 ? visibleExpenses[hoveredIdx] : null;
  const hoveredCenterX =
    hoveredIdx >= 0 ? paddingLeft + hoveredIdx * stepX + stepX / 2 : 0;
  const hoveredTopY = hoveredItem
    ? hoveredItem.isFuture
      ? paddingTop + plotHeight * 0.42
      : getY(hoveredItem.amount)
    : 0;
  const tooltipLeftPct = (hoveredCenterX / svgWidth) * 100;
  const tooltipTopPct = (hoveredTopY / svgHeight) * 100;

  return (
    <section
      id="gastos-diarios"
      aria-labelledby="gastos-diarios-heading"
      className="bg-white dark:bg-[#1A241F] border border-slate-200/80 dark:border-slate-800 rounded-[22px] p-5 sm:p-6 flex flex-col justify-between"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h2
              id="gastos-diarios-heading"
              className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 tracking-tight"
            >
              Actividad diaria del mes
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Promedio:{' '}
              <span className="font-medium text-slate-700 dark:text-slate-200 tabular-nums">
                {formatCOP(averageDaily)}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Bars / Points Line Toggle */}
            <div
              role="group"
              aria-label="Tipo de visualización"
              className="inline-flex items-center gap-0.5 p-1 bg-[#F1F5F2] dark:bg-[#111814] rounded-full shrink-0"
            >
              <button
                type="button"
                onClick={() => setChartType('bars')}
                aria-pressed={chartType === 'bars'}
                aria-label="Vista de barras"
                title="Barras"
                className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                  chartType === 'bars'
                    ? 'bg-white dark:bg-[#23312A] text-[#0E5231] dark:text-emerald-300 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setChartType('line')}
                aria-pressed={chartType === 'line'}
                aria-label="Vista de puntos y línea"
                title="Línea y puntos"
                className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                  chartType === 'line'
                    ? 'bg-white dark:bg-[#23312A] text-[#0E5231] dark:text-emerald-300 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {/* Range Toggle */}
            <div
              role="group"
              aria-label="Rango del gráfico"
              className="inline-flex items-center gap-1 p-1 bg-[#F1F5F2] dark:bg-[#111814] rounded-full shrink-0"
            >
              <button
                type="button"
                onClick={() => setRangeMode('month')}
                aria-pressed={rangeMode === 'month'}
                className={`px-2.5 py-1 text-xs font-medium rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                  rangeMode === 'month'
                    ? 'bg-white dark:bg-[#23312A] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                Mes
              </button>
              <button
                type="button"
                onClick={() => setRangeMode('week')}
                aria-pressed={rangeMode === 'week'}
                className={`px-2.5 py-1 text-xs font-medium rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                  rangeMode === 'week'
                    ? 'bg-white dark:bg-[#23312A] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                7 días
              </button>
            </div>
          </div>
        </div>

        {/* Selected / hovered day readout bar */}
        <div className="mt-3.5 px-3.5 py-2.5 rounded-2xl bg-[#F6F8F6] dark:bg-[#121A16] border border-slate-200/60 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {activeExpense.dateLabel}
              {activeExpense.mainCategory ? ` · ${activeExpense.mainCategory}` : ''}
            </p>
            <p className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
              {activeExpense.isFuture
                ? 'Día pendiente del mes'
                : activeExpense.note || 'Gasto registrado'}
            </p>
          </div>
          <span className="font-display text-sm sm:text-base font-bold text-[#0E5231] dark:text-emerald-400 tabular-nums shrink-0">
            {activeExpense.isFuture ? 'Sin registros' : formatCOP(activeExpense.amount)}
          </span>
        </div>

        {/* Interactive SVG Chart + Floating Hover Tooltip */}
        <div
          className="mt-4 relative w-full"
          onMouseLeave={() => setHoveredDay(null)}
        >
          {/* Floating Tooltip showing exact Fecha and Monto on hover */}
          {hoveredItem && (
            <div
              role="tooltip"
              style={{
                left: `${Math.min(84, Math.max(16, tooltipLeftPct))}%`,
                top: `${Math.max(4, tooltipTopPct)}%`,
              }}
              className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-[115%] bg-slate-900 text-white rounded-xl px-3 py-2 shadow-lg border border-white/10 whitespace-nowrap"
            >
              <p className="text-[11px] font-medium text-emerald-200 leading-tight">
                {hoveredItem.dateLabel}
              </p>
              <p className="mt-0.5 font-display text-xs sm:text-sm font-bold tabular-nums leading-tight">
                {hoveredItem.isFuture ? 'Sin registros' : formatCOP(hoveredItem.amount)}
              </p>
            </div>
          )}

          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="w-full h-auto overflow-visible select-none"
            role="img"
            aria-label="Gráfico de actividad diaria en pesos colombianos"
          >
            <defs>
              <pattern
                id="domezaHatch"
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
                  stroke="#15803D"
                  strokeOpacity="0.45"
                  strokeWidth="2.5"
                />
              </pattern>
              <linearGradient id="dailyLineArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#15803D" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#15803D" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {/* Y-axis gridlines & labels */}
            {yTicks.map((tick) => {
              const y = getY(tick);
              return (
                <g key={tick}>
                  <line
                    x1={paddingLeft}
                    y1={y}
                    x2={svgWidth - paddingRight}
                    y2={y}
                    className={
                      tick === 0
                        ? 'stroke-slate-300 dark:stroke-slate-600'
                        : 'stroke-[#E5EBE7] dark:stroke-slate-800'
                    }
                    strokeWidth={tick === 0 ? 1.25 : 1}
                    strokeDasharray={tick === 0 ? undefined : '3 4'}
                  />
                  <text
                    x={paddingLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-slate-500 dark:fill-slate-400 text-[11px] font-mono tabular-nums"
                  >
                    {formatShortCOP(tick)}
                  </text>
                </g>
              );
            })}

            {/* Bars mode */}
            {chartType === 'bars' &&
              visibleExpenses.map((item, idx) => {
                const centerX = paddingLeft + idx * stepX + stepX / 2;
                const x = centerX - barWidth / 2;
                const isActive = item.day === activeDay;

                if (item.isFuture) {
                  const futureHeight = plotHeight * 0.56;
                  const futureY = paddingTop + plotHeight - futureHeight;
                  return (
                    <g
                      key={item.day}
                      onMouseEnter={() => {
                        setHoveredDay(item.day);
                        onSelectDay(item.day);
                      }}
                      onClick={() => {
                        setHoveredDay(item.day);
                        onSelectDay(item.day);
                      }}
                      className="cursor-pointer"
                    >
                      <rect
                        x={paddingLeft + idx * stepX}
                        y={paddingTop}
                        width={stepX}
                        height={plotHeight + 22}
                        fill="transparent"
                      />
                      <rect
                        x={x}
                        y={futureY}
                        width={barWidth}
                        height={futureHeight}
                        rx={barWidth / 2}
                        fill="url(#domezaHatch)"
                        stroke={isActive ? '#0E5231' : '#CBD5CE'}
                        strokeWidth={isActive ? 1.75 : 0.75}
                      />
                    </g>
                  );
                }

                const y = getY(item.amount);
                const height = Math.max(barWidth, paddingTop + plotHeight - y);
                const barY = paddingTop + plotHeight - height;

                return (
                  <g
                    key={item.day}
                    onMouseEnter={() => {
                      setHoveredDay(item.day);
                      onSelectDay(item.day);
                    }}
                    onClick={() => {
                      setHoveredDay(item.day);
                      onSelectDay(item.day);
                    }}
                    className="cursor-pointer"
                  >
                    <rect
                      x={paddingLeft + idx * stepX}
                      y={paddingTop}
                      width={stepX}
                      height={plotHeight + 22}
                      fill="transparent"
                    />
                    <rect
                      x={x}
                      y={barY}
                      width={barWidth}
                      height={height}
                      rx={barWidth / 2}
                      fill={getBarTone(item.amount, isActive)}
                      className="transition-all duration-150"
                    />
                  </g>
                );
              })}

            {/* Line + Points mode */}
            {chartType === 'line' && (
              <>
                {areaPath && <path d={areaPath} fill="url(#dailyLineArea)" />}
                {linePath && (
                  <path
                    d={linePath}
                    fill="none"
                    stroke="#15803D"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
                {visibleExpenses.map((item, idx) => {
                  const centerX = paddingLeft + idx * stepX + stepX / 2;
                  const y = getY(item.amount);
                  const isActive = item.day === activeDay;

                  return (
                    <g
                      key={item.day}
                      onMouseEnter={() => {
                        setHoveredDay(item.day);
                        onSelectDay(item.day);
                      }}
                      onClick={() => {
                        setHoveredDay(item.day);
                        onSelectDay(item.day);
                      }}
                      className="cursor-pointer"
                    >
                      <rect
                        x={paddingLeft + idx * stepX}
                        y={paddingTop}
                        width={stepX}
                        height={plotHeight + 22}
                        fill="transparent"
                      />
                      {isActive && (
                        <line
                          x1={centerX}
                          y1={paddingTop}
                          x2={centerX}
                          y2={paddingTop + plotHeight}
                          stroke="#0E5231"
                          strokeWidth={1}
                          strokeOpacity={0.28}
                          strokeDasharray="3 3"
                        />
                      )}
                      {!item.isFuture && (
                        <circle
                          cx={centerX}
                          cy={y}
                          r={isActive ? 5.5 : 3.5}
                          className={`transition-all duration-150 ${
                            isActive
                              ? 'fill-[#093B22] stroke-white stroke-2'
                              : 'fill-white stroke-[#15803D] stroke-2'
                          }`}
                        />
                      )}
                    </g>
                  );
                })}
              </>
            )}

            {/* Visible X-axis tick marks & crisp day labels */}
            {visibleExpenses.map((item, idx) => {
              const showLabel =
                rangeMode === 'week' ||
                item.day === 1 ||
                item.day === 5 ||
                item.day === 10 ||
                item.day === 15 ||
                item.day === 20 ||
                item.day === 23 ||
                item.day === 26 ||
                item.day === 30;

              const centerX = paddingLeft + idx * stepX + stepX / 2;
              const isActive = item.day === activeDay;

              if (!showLabel) return null;

              return (
                <g key={`x-${item.day}`}>
                  <line
                    x1={centerX}
                    y1={paddingTop + plotHeight}
                    x2={centerX}
                    y2={paddingTop + plotHeight + 4}
                    stroke={isActive ? '#0E5231' : '#94A3B8'}
                    strokeWidth={1.25}
                  />
                  <text
                    x={centerX}
                    y={paddingTop + plotHeight + 17}
                    textAnchor="middle"
                    className={`text-[12px] tabular-nums ${
                      isActive
                        ? 'fill-[#0E5231] dark:fill-emerald-400 font-bold'
                        : item.isFuture
                        ? 'fill-slate-500 dark:fill-slate-500 font-medium'
                        : 'fill-slate-700 dark:fill-slate-300 font-semibold'
                    }`}
                  >
                    {rangeMode === 'week' ? item.shortDate : item.day}
                  </text>
                </g>
              );
            })}

            {/* Explicit visible X-axis title */}
            <text
              x={paddingLeft + plotWidth / 2}
              y={svgHeight - 4}
              textAnchor="middle"
              className="fill-slate-600 dark:fill-slate-400 text-[11.5px] font-medium"
            >
              Día del mes · Noviembre 2026
            </text>
          </svg>
        </div>
      </div>

      {/* Legend */}
      <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#0E5231]" aria-hidden="true" />
          <span>Gasto alto</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#15803D]" aria-hidden="true" />
          <span>Gasto medio</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#64CE9E]" aria-hidden="true" />
          <span>Gasto bajo</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="w-2.5 h-2.5 rounded-full border border-emerald-700/40 hatched-green-pattern"
            aria-hidden="true"
          />
          <span>Días restantes</span>
        </span>
      </div>
    </section>
  );
}
