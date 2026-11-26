import { useEffect, useState } from 'react';
import { CheckCircle2, ChevronRight, Pencil, Plus, Receipt, Trash2, X } from 'lucide-react';
import {
  CURRENT_ISO_DATE,
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  ExpenseEntry,
  formatCOP,
  formatNumberCOP,
  MONTH_LABEL,
  MovementEntry,
} from '../data/budgetData';
import { getCategoryIconMeta } from './RecentMovements';

interface MovementsModalProps {
  isOpen: boolean;
  movements: MovementEntry[];
  hasExpenses: boolean;
  searchQuery: string;
  onOpenDetail: (movementId: string) => void;
  onClose: () => void;
  onOpenRegister: () => void;
  onEditExpense?: (expense: ExpenseEntry) => void;
  onDeleteExpense?: (expenseId: string) => void;
  isEditModalOpen?: boolean;
  feedbackNotice?: string | null;
  onDismissFeedback?: () => void;
}

type MovementFilter = 'Todos' | 'Ingresos' | ExpenseCategory;

export function MovementsScreen({
  isOpen,
  movements,
  hasExpenses,
  searchQuery,
  onOpenDetail,
  onClose,
  onOpenRegister,
  onEditExpense,
  onDeleteExpense,
  isEditModalOpen = false,
  feedbackNotice,
  onDismissFeedback,
}: MovementsModalProps) {
  const [selectedFilter, setSelectedFilter] = useState<MovementFilter>('Todos');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setPendingDeleteId(null);
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isEditModalOpen) {
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, isEditModalOpen, onClose]);

  if (!isOpen) return null;

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredMovements = movements.filter((item) => {
    const matchesFilter =
      selectedFilter === 'Todos' ||
      (selectedFilter === 'Ingresos' && item.type === 'income') ||
      (item.type === 'expense' && item.category === selectedFilter);

    const matchesSearch =
      !normalizedQuery ||
      item.description.toLowerCase().includes(normalizedQuery) ||
      item.category.toLowerCase().includes(normalizedQuery) ||
      item.date.toLowerCase().includes(normalizedQuery) ||
      (item.type === 'income' && 'ingreso'.includes(normalizedQuery)) ||
      (item.note && item.note.toLowerCase().includes(normalizedQuery));

    return matchesFilter && matchesSearch;
  });

  const groupedByDate = filteredMovements.reduce<
    Array<{ dateLabel: string; items: MovementEntry[]; netTotal: number }>
  >((groups, entry) => {
    const existing = groups.find((g) => g.dateLabel === entry.fullDateLabel);
    const delta = entry.type === 'income' ? entry.amount : -entry.amount;
    if (existing) {
      existing.items.push(entry);
      existing.netTotal += delta;
    } else {
      groups.push({
        dateLabel: entry.fullDateLabel,
        items: [entry],
        netTotal: delta,
      });
    }
    return groups;
  }, []);

  const totalSpentFiltered = filteredMovements
    .filter((m) => m.type === 'expense')
    .reduce((sum, item) => sum + item.amount, 0);
  const totalIncomeFiltered = filteredMovements
    .filter((m) => m.type === 'income')
    .reduce((sum, item) => sum + item.amount, 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-movimientos-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/45 dark:bg-black/65 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] bg-[#F7F9F7] dark:bg-[#131C17] border border-white dark:border-slate-800 rounded-[26px] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-4 sm:px-7 sm:py-5 bg-white dark:bg-[#1A241F] border-b border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div>
            <h2
              id="modal-movimientos-title"
              className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
            >
              Movimientos
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Lista cronológica de {MONTH_LABEL} ·{' '}
              <span className="tabular-nums font-medium text-slate-700 dark:text-slate-200">
                {filteredMovements.length}{' '}
                {filteredMovements.length === 1 ? 'registro' : 'registros'}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {hasExpenses && (
              <button
                type="button"
                onClick={onOpenRegister}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#5B3DF5] hover:bg-[#492CE0] text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3DF5]"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Registrar gasto</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar historial de movimientos"
              className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Category Filter Strip (only shown when there are movements) */}
        {movements.length > 0 && (
          <div className="px-5 py-3.5 sm:px-7 bg-white/80 dark:bg-[#18211C] border-b border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div
              role="group"
              aria-label="Filtrar movimientos por tipo o categoría"
              className="flex flex-wrap items-center gap-1.5"
            >
              <button
                type="button"
                onClick={() => setSelectedFilter('Todos')}
                aria-pressed={selectedFilter === 'Todos'}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedFilter === 'Todos'
                    ? 'bg-[#0E5231] text-white'
                    : 'bg-[#EEF2EF] dark:bg-[#222F28] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Todos
              </button>
              <button
                type="button"
                onClick={() => setSelectedFilter('Ingresos')}
                aria-pressed={selectedFilter === 'Ingresos'}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedFilter === 'Ingresos'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60'
                }`}
              >
                Ingresos
              </button>
              {EXPENSE_CATEGORIES.map((category) => (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedFilter(category)}
                  aria-pressed={selectedFilter === category}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedFilter === category
                      ? 'bg-[#0E5231] text-white'
                      : 'bg-[#EEF2EF] dark:bg-[#222F28] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {category}
                </button>
              ))}
            </div>

            <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 tabular-nums flex items-center gap-3">
              {totalIncomeFiltered > 0 && (
                <span>
                  Ingresos:{' '}
                  <strong className="font-display font-bold text-emerald-700 dark:text-emerald-400">
                    +{formatCOP(totalIncomeFiltered)}
                  </strong>
                </span>
              )}
              {selectedFilter !== 'Ingresos' && (
                <span>
                  Gastos:{' '}
                  <strong className="font-display font-bold text-slate-900 dark:text-slate-100">
                    {formatCOP(totalSpentFiltered)}
                  </strong>
                </span>
              )}
            </div>
          </div>
        )}

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
          {feedbackNotice && (
            <div
              role="status"
              className="bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/80 rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[#0E5231] dark:text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{feedbackNotice}</span>
              </div>
              {onDismissFeedback && (
                <button
                  type="button"
                  onClick={onDismissFeedback}
                  aria-label="Cerrar aviso"
                  className="p-1 rounded-full text-[#0E5231]/70 dark:text-emerald-300/70 hover:text-[#0E5231] dark:hover:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {!hasExpenses && movements.length === 0 ? (
            <div className="space-y-4">
              {/* Movimientos vacío */}
              <div className="bg-white dark:bg-[#1A241F] border border-slate-200/80 dark:border-slate-800 rounded-[22px] p-8 sm:p-10 text-center flex flex-col items-center">
                <div
                  className="w-12 h-12 rounded-2xl bg-[#F3F1FF] dark:bg-[#261E47] text-[#5B3DF5] dark:text-indigo-300 flex items-center justify-center mb-4"
                  aria-hidden="true"
                >
                  <Receipt className="w-6 h-6" />
                </div>
                <h3 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
                  Tus gastos van a vivir aquí
                </h3>
                <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 max-w-md">
                  cada vez que pagues algo, lo registras y aparece en esta lista
                </p>
                <button
                  type="button"
                  onClick={onOpenRegister}
                  className="mt-6 inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#5B3DF5] hover:bg-[#492CE0] text-white font-display text-sm font-semibold shadow-xs transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3DF5]"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Registrar gasto</span>
                </button>
              </div>

              {/* Detalle vacío (sin botón) */}
              <div className="bg-white/70 dark:bg-[#1A241F]/70 border border-slate-200/70 dark:border-slate-800 rounded-[20px] px-5 py-6 text-center">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Selecciona un gasto en Movimientos para ver el detalle
                </p>
              </div>
            </div>
          ) : groupedByDate.length === 0 ? (
            <div className="bg-white dark:bg-[#1A241F] border border-slate-200/80 dark:border-slate-800 rounded-[22px] p-10 text-center">
              <p className="font-display text-base font-semibold text-slate-800 dark:text-slate-200">
                No se encontraron movimientos con los filtros actuales
              </p>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Ajusta el filtro o limpia la búsqueda para ver todos los movimientos del mes.
              </p>
            </div>
          ) : (
            groupedByDate.map((group) => (
              <section
                key={group.dateLabel}
                className="bg-white dark:bg-[#1A241F] border border-slate-200/80 dark:border-slate-800 rounded-[20px] overflow-hidden"
              >
                <div className="px-4 sm:px-5 py-2.5 bg-[#F8FAF8] dark:bg-[#151E19] border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <h3 className="font-display text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200">
                    {group.dateLabel}
                  </h3>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                    Balance del día:{' '}
                    <strong
                      className={
                        group.netTotal >= 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-800 dark:text-slate-200'
                      }
                    >
                      {group.netTotal > 0 ? '+' : ''}
                      {formatCOP(group.netTotal)}
                    </strong>
                  </span>
                </div>

                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {group.items.map((item) => {
                    if (item.type === 'income') {
                      const dateTag =
                        item.isoDate === CURRENT_ISO_DATE ? 'Hoy' : item.date;

                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => onOpenDetail(item.id)}
                            className="w-full text-left px-4 sm:px-5 py-3 flex items-center justify-between gap-4 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/30 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 group"
                          >
                            <div className="flex items-center gap-3.5 min-w-0">
                              <div
                                className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0 text-base"
                                aria-hidden="true"
                              >
                                💰
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate group-hover:text-emerald-800 dark:group-hover:text-emerald-300 transition-colors">
                                  {item.description}
                                </p>
                                <p className="mt-0.5 text-xs text-emerald-700 dark:text-emerald-400 font-medium truncate">
                                  {dateTag} • Ingreso · {item.category}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2.5 shrink-0">
                              <span className="font-display text-sm sm:text-base font-bold text-emerald-700 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                                +{formatNumberCOP(item.amount)} COP
                              </span>
                              <ChevronRight
                                className="w-4 h-4 text-emerald-600 dark:text-emerald-400"
                                aria-hidden="true"
                              />
                            </div>
                          </button>
                        </li>
                      );
                    }

                    const { Icon, iconBg } = getCategoryIconMeta(item.category);
                    const isConfirming = pendingDeleteId === item.id;

                    return (
                      <li
                        key={item.id}
                        className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/90 dark:hover:bg-[#222F28]/60 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => onOpenDetail(item.id)}
                          className="flex-1 min-w-0 text-left flex items-center justify-between gap-3 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 group"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div
                              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}
                              aria-hidden="true"
                            >
                              <Icon className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate group-hover:text-[#0E5231] dark:group-hover:text-emerald-300 transition-colors">
                                {item.description}
                              </p>
                              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                                {item.category} · {item.time} h
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                              {formatCOP(item.amount)}
                            </span>
                            <ChevronRight
                              className="w-4 h-4 text-slate-400 dark:text-slate-500 group-hover:text-[#0E5231] dark:group-hover:text-emerald-300 transition-colors"
                              aria-hidden="true"
                            />
                          </div>
                        </button>

                        {(onEditExpense || onDeleteExpense) && (
                          <div className="flex items-center gap-1 shrink-0 pl-1 border-l border-slate-100 dark:border-slate-800">
                            {isConfirming ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteExpense?.(item.id);
                                    setPendingDeleteId(null);
                                  }}
                                  className="px-2.5 py-1 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold cursor-pointer"
                                >
                                  Borrar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPendingDeleteId(null)}
                                  className="px-2 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] cursor-pointer"
                                >
                                  No
                                </button>
                              </div>
                            ) : (
                              <>
                                {onEditExpense && (
                                  <button
                                    type="button"
                                    onClick={() => onEditExpense(item)}
                                    aria-label={`Editar ${item.description}`}
                                    title="Editar gasto"
                                    className="w-8 h-8 rounded-full text-slate-500 dark:text-slate-400 hover:text-[#0E5231] dark:hover:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 flex items-center justify-center transition-colors cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                )}
                                {onDeleteExpense && (
                                  <button
                                    type="button"
                                    onClick={() => setPendingDeleteId(item.id)}
                                    aria-label={`Borrar ${item.description}`}
                                    title="Borrar gasto"
                                    className="w-8 h-8 rounded-full text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 flex items-center justify-center transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
