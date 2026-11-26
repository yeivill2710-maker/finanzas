import {
  ArrowRight,
  Bus,
  Clapperboard,
  Pencil,
  Plus,
  Receipt,
  ShoppingBag,
  Utensils,
  Zap,
} from 'lucide-react';
import {
  CURRENT_ISO_DATE,
  ExpenseCategory,
  ExpenseEntry,
  formatCOP,
  formatNumberCOP,
  MovementEntry,
} from '../data/budgetData';

interface RecentMovementsProps {
  movements: MovementEntry[];
  hasExpenses: boolean;
  onOpenDetail: (movementId: string) => void;
  onViewAll: () => void;
  onOpenRegisterExpense: () => void;
  onEditExpense?: (expense: ExpenseEntry) => void;
  searchQuery: string;
}

export function getCategoryIconMeta(category: ExpenseCategory) {
  switch (category) {
    case 'Alimentación':
      return {
        Icon: Utensils,
        iconBg: 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-300',
      };
    case 'Transporte':
      return {
        Icon: Bus,
        iconBg: 'bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-300',
      };
    case 'Servicios públicos':
      return {
        Icon: Zap,
        iconBg: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300',
      };
    case 'Ropa y compras personales':
      return {
        Icon: ShoppingBag,
        iconBg: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300',
      };
    case 'Entretenimiento y ocio':
      return {
        Icon: Clapperboard,
        iconBg: 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300',
      };
  }
}

export function RecentMovements({
  movements,
  hasExpenses,
  onOpenDetail,
  onViewAll,
  onOpenRegisterExpense,
  onEditExpense,
  searchQuery,
}: RecentMovementsProps) {
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredMovements = normalizedQuery
    ? movements.filter(
        (m) =>
          m.description.toLowerCase().includes(normalizedQuery) ||
          m.category.toLowerCase().includes(normalizedQuery) ||
          m.date.toLowerCase().includes(normalizedQuery) ||
          (m.type === 'income' && 'ingreso'.includes(normalizedQuery))
      )
    : movements;

  return (
    <section
      id="ultimos-movimientos"
      aria-labelledby="ultimos-movimientos-heading"
      className="bg-white dark:bg-[#1A241F] border border-slate-200/80 dark:border-slate-800 rounded-[22px] p-5 sm:p-6 flex flex-col justify-between"
    >
      <div>
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2
              id="ultimos-movimientos-heading"
              className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 tracking-tight"
            >
              Últimos movimientos
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {hasExpenses ? '5 movimientos más recientes' : 'Movimientos del mes'}
            </p>
          </div>
          <button
            type="button"
            onClick={onViewAll}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0E5231] dark:text-emerald-400 hover:text-[#15803D] dark:hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            <span>Ver todo</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {!hasExpenses && movements.length === 0 ? (
          <div className="py-8 px-2 text-center flex flex-col items-center">
            <div
              className="w-11 h-11 rounded-2xl bg-[#F3F1FF] dark:bg-[#261E47] text-[#5B3DF5] dark:text-indigo-300 flex items-center justify-center mb-3"
              aria-hidden="true"
            >
              <Receipt className="w-5 h-5" />
            </div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Tus gastos van a vivir aquí
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-[260px]">
              cada vez que pagues algo, lo registras y aparece en esta lista
            </p>
            <button
              type="button"
              onClick={onOpenRegisterExpense}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#5B3DF5] hover:bg-[#492CE0] text-white font-display text-xs font-semibold shadow-xs transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3DF5]"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Registrar gasto</span>
            </button>
          </div>
        ) : filteredMovements.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No hay movimientos recientes que coincidan con "{searchQuery}"
            </p>
            <button
              type="button"
              onClick={onViewAll}
              className="mt-2 text-xs font-semibold text-[#0E5231] dark:text-emerald-400 hover:underline cursor-pointer"
            >
              Buscar en todo el mes
            </button>
          </div>
        ) : (
          <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
            {filteredMovements.map((movement) => {
              if (movement.type === 'income') {
                const dateDisplay =
                  movement.isoDate === CURRENT_ISO_DATE ? 'Hoy' : movement.date;

                return (
                  <li key={movement.id}>
                    <button
                      type="button"
                      onClick={() => onOpenDetail(movement.id)}
                      className="w-full text-left py-2.5 px-2 -mx-2 rounded-xl flex items-center justify-between gap-3 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/30 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0 text-base"
                          aria-hidden="true"
                        >
                          💰
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate group-hover:text-emerald-800 dark:group-hover:text-emerald-300 transition-colors">
                            {movement.description}
                          </p>
                          <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium truncate">
                            {dateDisplay} • Ingreso
                          </p>
                        </div>
                      </div>

                      <span className="font-display text-xs sm:text-sm font-bold text-emerald-700 dark:text-emerald-400 tabular-nums whitespace-nowrap shrink-0">
                        +{formatNumberCOP(movement.amount)} COP
                      </span>
                    </button>
                  </li>
                );
              }

              const { Icon, iconBg } = getCategoryIconMeta(movement.category);

              return (
                <li
                  key={movement.id}
                  className="py-2.5 px-2 -mx-2 rounded-xl flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-[#222F28]/60 transition-colors group"
                >
                  <button
                    type="button"
                    onClick={() => onOpenDetail(movement.id)}
                    className="flex-1 min-w-0 text-left flex items-center justify-between gap-3 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 rounded-lg"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}
                        aria-hidden="true"
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate group-hover:text-[#0E5231] dark:group-hover:text-emerald-300 transition-colors">
                          {movement.description}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {movement.category} · {movement.date}
                        </p>
                      </div>
                    </div>

                    <span className="font-display text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap shrink-0">
                      {formatCOP(movement.amount)}
                    </span>
                  </button>

                  {onEditExpense && (
                    <button
                      type="button"
                      onClick={() => onEditExpense(movement)}
                      aria-label={`Editar ${movement.description}`}
                      title="Editar"
                      className="w-7 h-7 rounded-full text-slate-400 dark:text-slate-500 hover:text-[#0E5231] dark:hover:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span>
          {movements.length === 0
            ? 'Sin movimientos registrados'
            : `Mostrando últimos ${filteredMovements.length}`}
        </span>
        <button
          type="button"
          onClick={onViewAll}
          className="font-semibold text-[#0E5231] dark:text-emerald-400 hover:underline cursor-pointer"
        >
          Historial completo
        </button>
      </div>
    </section>
  );
}
