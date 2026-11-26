import {
  CategorySummaryItem,
  formatCOP,
  formatPercent,
} from '../data/budgetData';
import { getCategoryIconMeta } from './RecentMovements';

interface CategoryBreakdownProps {
  categories: CategorySummaryItem[];
  searchQuery: string;
}

export function CategoryBreakdown({
  categories,
  searchQuery,
}: CategoryBreakdownProps) {
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleCategories = normalizedQuery
    ? categories.filter((c) => c.category.toLowerCase().includes(normalizedQuery))
    : categories;

  return (
    <section
      aria-labelledby="gastos-categoria-heading"
      className="bg-white dark:bg-[#1A241F] border border-slate-200/80 dark:border-slate-800 rounded-[22px] p-5 sm:p-6 flex flex-col justify-between"
    >
      <div>
        <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <h2
            id="gastos-categoria-heading"
            className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 tracking-tight"
          >
            Distribución por categoría
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">Acumulado del mes</span>
        </div>

        {visibleCategories.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Ninguna categoría coincide con "{searchQuery}"
            </p>
          </div>
        ) : (
          <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
            {visibleCategories.map((item) => {
              const { Icon, iconBg } = getCategoryIconMeta(item.category);

              return (
                <li
                  key={item.category}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0 sm:w-[46%]">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}
                      aria-hidden="true"
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {item.category}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {item.count} {item.count === 1 ? 'registro' : 'registros'} ·{' '}
                        <span className="tabular-nums">
                          {formatPercent(item.percentageOfSpent)}%
                        </span>{' '}
                        del gasto
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 sm:flex-1 justify-end">
                    <div className="flex-1 max-w-[180px] h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        style={{ width: `${item.percentageOfSpent}%` }}
                        className="h-full rounded-full bg-[#15803D] dark:bg-emerald-500"
                      />
                    </div>
                    <span className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap min-w-[116px] text-right">
                      {formatCOP(item.total)}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
