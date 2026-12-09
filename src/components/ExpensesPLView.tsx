import React, { useState, useMemo } from 'react';
import { 
  TrendingUp, 
  TrendingDown, 
  DollarSign, 
  Plus, 
  Search, 
  Filter, 
  Calendar, 
  Printer, 
  Edit3, 
  Trash2, 
  X, 
  Check, 
  Receipt, 
  PieChart as PieIcon, 
  BarChart3, 
  Layers, 
  ArrowUpRight, 
  ArrowDownRight, 
  AlertCircle, 
  CheckCircle2, 
  FileText, 
  Building, 
  CreditCard, 
  ShoppingBag, 
  Percent,
  Download
} from 'lucide-react';
import { Expense, Invoice, ClinicSettings, PaymentMode, ActiveActorContext } from '../types';
import { saveExpenses } from '../services/storage';
import { canEditRecord, canDeleteRecord } from '../services/clinicApi';

interface ExpensesPLViewProps {
  expenses: Expense[];
  invoices: Invoice[];
  settings: ClinicSettings;
  actor?: ActiveActorContext | null;
  onExpensesUpdated: (updatedExpenses: Expense[]) => void;
}

type TimeframeFilterMode = 'this_month' | 'custom_month' | 'this_quarter' | 'this_year' | 'custom_range';

export const ExpensesPLView: React.FC<ExpensesPLViewProps> = ({
  expenses,
  invoices,
  settings,
  actor = null,
  onExpensesUpdated
}) => {
  const currency = settings.currencySymbol || '$';

  // Sub-tabs
  const [activeTab, setActiveTab] = useState<'expenses_ledger' | 'pl_statement'>('expenses_ledger');

  // Timeframe Filter States
  const [timeframeMode, setTimeframeMode] = useState<TimeframeFilterMode>('this_month');
  
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonthNum = now.getMonth(); // 0 to 11

  const [selectedCustomMonth, setSelectedCustomMonth] = useState<string>(
    `${currentYear}-${String(currentMonthNum + 1).padStart(2, '0')}`
  );
  const [customStartDate, setCustomStartDate] = useState<string>(
    new Date(currentYear, currentMonthNum, 1).toISOString().slice(0, 10)
  );
  const [customEndDate, setCustomEndDate] = useState<string>(
    new Date(currentYear, currentMonthNum + 1, 0).toISOString().slice(0, 10)
  );

  // Search and Category Filter for Expense List
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');

  // Modals state
  const [isAddExpenseModalOpen, setIsAddExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [deletingExpenseId, setDeletingExpenseId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Expense Form State
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState<Expense['category']>('Remedies/Bottles');
  const [formAmount, setFormAmount] = useState<number | string>(150);
  const [formDate, setFormDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [formVendor, setFormVendor] = useState('');
  const [formReceiptNo, setFormReceiptNo] = useState('');
  const [formPaymentMethod, setFormPaymentMethod] = useState<PaymentMode>('Online / Bank Transfer / UPI');

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Compute Active Date Range based on Timeframe Mode
  const { startDateStr, endDateStr, periodLabel } = useMemo(() => {
    if (timeframeMode === 'this_month') {
      const start = new Date(currentYear, currentMonthNum, 1).toISOString().slice(0, 10);
      const end = new Date(currentYear, currentMonthNum + 1, 0).toISOString().slice(0, 10);
      const monthName = now.toLocaleString('default', { month: 'long' });
      return {
        startDateStr: start,
        endDateStr: end,
        periodLabel: `${monthName} ${currentYear}`
      };
    }

    if (timeframeMode === 'custom_month') {
      const [yStr, mStr] = selectedCustomMonth.split('-');
      const y = parseInt(yStr, 10) || currentYear;
      const m = parseInt(mStr, 10) || 1;
      const start = new Date(y, m - 1, 1).toISOString().slice(0, 10);
      const end = new Date(y, m, 0).toISOString().slice(0, 10);
      const monthDate = new Date(y, m - 1, 1);
      const monthName = monthDate.toLocaleString('default', { month: 'long' });
      return {
        startDateStr: start,
        endDateStr: end,
        periodLabel: `${monthName} ${y}`
      };
    }

    if (timeframeMode === 'this_quarter') {
      const currentQuarter = Math.floor(currentMonthNum / 3); // 0, 1, 2, 3
      const quarterStartMonth = currentQuarter * 3;
      const start = new Date(currentYear, quarterStartMonth, 1).toISOString().slice(0, 10);
      const end = new Date(currentYear, quarterStartMonth + 3, 0).toISOString().slice(0, 10);
      return {
        startDateStr: start,
        endDateStr: end,
        periodLabel: `Q${currentQuarter + 1} ${currentYear} (${start} to ${end})`
      };
    }

    if (timeframeMode === 'this_year') {
      const start = `${currentYear}-01-01`;
      const end = `${currentYear}-12-31`;
      return {
        startDateStr: start,
        endDateStr: end,
        periodLabel: `Full Year ${currentYear}`
      };
    }

    // custom_range
    return {
      startDateStr: customStartDate || '1970-01-01',
      endDateStr: customEndDate || '2099-12-31',
      periodLabel: `${customStartDate || 'Start'} to ${customEndDate || 'End'}`
    };
  }, [timeframeMode, currentYear, currentMonthNum, selectedCustomMonth, customStartDate, customEndDate]);

  // Filtered Datasets based on timeframe
  const periodInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      if (!inv.date) return false;
      return inv.date >= startDateStr && inv.date <= endDateStr;
    });
  }, [invoices, startDateStr, endDateStr]);

  const periodExpenses = useMemo(() => {
    return expenses.filter((exp) => {
      if (!exp.date) return false;
      return exp.date >= startDateStr && exp.date <= endDateStr;
    });
  }, [expenses, startDateStr, endDateStr]);

  // Financial Aggregations for the Period
  const periodTotalInvoiced = useMemo(() => {
    return periodInvoices.reduce((sum, inv) => sum + (inv.totalAmount || 0), 0);
  }, [periodInvoices]);

  const periodTotalRevenue = useMemo(() => {
    return periodInvoices.reduce((sum, inv) => sum + (inv.paidAmount || 0), 0);
  }, [periodInvoices]);

  const periodOutstandingBalance = useMemo(() => {
    return periodInvoices.reduce((sum, inv) => sum + (inv.balanceDue || 0), 0);
  }, [periodInvoices]);

  const periodTotalExpenses = useMemo(() => {
    return periodExpenses.reduce((sum, exp) => sum + (exp.amount || 0), 0);
  }, [periodExpenses]);

  const periodNetProfit = periodTotalRevenue - periodTotalExpenses;
  const isProfitable = periodNetProfit >= 0;
  const profitMarginPercent = periodTotalRevenue > 0 
    ? Math.round((periodNetProfit / periodTotalRevenue) * 100) 
    : 0;

  // Breakdown of Revenue in the Period
  const revenueBreakdown = useMemo(() => {
    let consultationTotal = 0;
    let medicineTotal = 0;
    let otherTotal = 0;

    periodInvoices.forEach((inv) => {
      const invoicePaid = inv.paidAmount || 0;
      const invoiceSubtotal = inv.subtotal || 1;
      const ratio = invoicePaid / invoiceSubtotal;

      consultationTotal += (inv.consultationFee || 0) * ratio;
      medicineTotal += (inv.medicineFee || 0) * ratio;
      otherTotal += (inv.otherCharges || 0) * ratio;
    });

    if (consultationTotal === 0 && medicineTotal === 0 && periodTotalRevenue > 0) {
      consultationTotal = periodTotalRevenue * 0.7;
      medicineTotal = periodTotalRevenue * 0.3;
    }

    return {
      consultations: Math.round(consultationTotal),
      medicines: Math.round(medicineTotal),
      other: Math.round(otherTotal)
    };
  }, [periodInvoices, periodTotalRevenue]);

  // Breakdown of Expenses by Category in the Period
  const expenseCategoryBreakdown = useMemo(() => {
    const categories: Record<Expense['category'], number> = {
      'Remedies/Bottles': 0,
      'Rent': 0,
      'Staff Salary': 0,
      'Electricity/Wifi': 0,
      'Equipment/Clinic Supplies': 0,
      'Maintenance': 0,
      'Marketing': 0,
      'Misc': 0
    };

    periodExpenses.forEach((exp) => {
      const cat = exp.category || 'Misc';
      if (categories[cat] !== undefined) {
        categories[cat] += exp.amount || 0;
      } else {
        categories['Misc'] = (categories['Misc'] || 0) + (exp.amount || 0);
      }
    });

    return categories;
  }, [periodExpenses]);

  // Filtered Expense Records for Table Display
  const filteredExpenseRecords = useMemo(() => {
    return periodExpenses.filter((exp) => {
      const matchCategory = categoryFilter === 'All' || exp.category === categoryFilter;
      const q = searchTerm.toLowerCase().trim();
      const matchSearch = !q || 
        exp.description.toLowerCase().includes(q) ||
        (exp.vendor || '').toLowerCase().includes(q) ||
        (exp.receiptNumber || '').toLowerCase().includes(q);
      return matchCategory && matchSearch;
    }).sort((a, b) => b.date.localeCompare(a.date));
  }, [periodExpenses, categoryFilter, searchTerm]);

  // Open modal for new expense
  const handleOpenAddModal = () => {
    setEditingExpense(null);
    setFormTitle('');
    setFormCategory('Remedies/Bottles');
    setFormAmount(150);
    setFormDate(new Date().toISOString().slice(0, 10));
    setFormVendor('Schwabe / Reckeweg Importers');
    setFormReceiptNo(`VOUCH-${Date.now().toString().slice(-4)}`);
    setFormPaymentMethod('Online / Bank Transfer / UPI');
    setIsAddExpenseModalOpen(true);
  };

  // Open modal for editing expense
  const handleOpenEditModal = (exp: Expense) => {
    if (actor && !canEditRecord(actor, exp)) {
      showToast('Assistant Doctors can only edit expenses created by their profile.');
      return;
    }
    setEditingExpense(exp);
    setFormTitle(exp.description);
    setFormCategory(exp.category);
    setFormAmount(exp.amount);
    setFormDate(exp.date);
    setFormVendor(exp.vendor || '');
    setFormReceiptNo(exp.receiptNumber || '');
    setFormPaymentMethod(exp.paymentMethod);
    setIsAddExpenseModalOpen(true);
  };

  // Save Expense (Create / Edit)
  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || Number(formAmount) <= 0) {
      showToast('Please provide a valid description and amount.');
      return;
    }

    const payload: Expense = {
      ...(editingExpense || {}),
      id: editingExpense ? editingExpense.id : `exp-${Date.now()}`,
      description: formTitle.trim(),
      category: formCategory,
      amount: Number(formAmount),
      date: formDate,
      vendor: formVendor.trim() || undefined,
      receiptNumber: formReceiptNo.trim() || undefined,
      paymentMethod: formPaymentMethod,
      ...(!editingExpense && actor
        ? { createdBy: actor.uid, createdByName: actor.displayName, createdByRole: actor.effectiveRole }
        : {})
    };

    let updatedList: Expense[];
    if (editingExpense) {
      updatedList = expenses.map(e => e.id === editingExpense.id ? payload : e);
      showToast('Expense updated successfully');
    } else {
      updatedList = [payload, ...expenses];
      showToast(`Recorded expense of ${currency}${payload.amount} for ${payload.description}`);
    }

    await saveExpenses(updatedList);
    onExpensesUpdated(updatedList);
    setIsAddExpenseModalOpen(false);
    setEditingExpense(null);
  };

  // Delete Expense
  const handleConfirmDelete = async () => {
    if (!deletingExpenseId) return;
    const updated = expenses.filter(e => e.id !== deletingExpenseId);
    await saveExpenses(updated);
    onExpensesUpdated(updated);
    setDeletingExpenseId(null);
    showToast('Expense record deleted');
  };

  // Print P&L Statement
  const handlePrintPL = () => {
    window.print();
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-xl border border-slate-700 flex items-center gap-3 text-xs font-semibold animate-in slide-in-from-top-4 duration-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Banner & Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-emerald-50 text-emerald-700 border border-emerald-100">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <span>Expenses & Profit/Loss Management</span>
              <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                isProfitable 
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200' 
                  : 'bg-rose-50 text-rose-800 border-rose-200'
              }`}>
                {isProfitable ? `+${profitMarginPercent}% Margin` : 'Deficit'}
              </span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Operating cost accounting, expense vouchers, and comparative clinic profitability statements
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={handlePrintPL}
            className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 px-3.5 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer"
            title="Print Profit & Loss Report"
          >
            <Printer className="w-4 h-4 text-slate-500" />
            <span>Print Report</span>
          </button>

          <button
            id="btn-record-new-expense"
            onClick={handleOpenAddModal}
            className="inline-flex items-center gap-2 bg-rose-600 hover:bg-rose-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-xs transition active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Record New Expense</span>
          </button>
        </div>
      </div>

      {/* Timeframe Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-slate-500" />
          <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">Accounting Timeframe:</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Quick Period Buttons */}
          <button
            onClick={() => setTimeframeMode('this_month')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              timeframeMode === 'this_month'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            This Month
          </button>

          <button
            onClick={() => setTimeframeMode('this_quarter')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              timeframeMode === 'this_quarter'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            This Quarter
          </button>

          <button
            onClick={() => setTimeframeMode('this_year')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              timeframeMode === 'this_year'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            This Year
          </button>

          <button
            onClick={() => setTimeframeMode('custom_month')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              timeframeMode === 'custom_month'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Custom Month
          </button>

          <button
            onClick={() => setTimeframeMode('custom_range')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              timeframeMode === 'custom_range'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Custom Date Range
          </button>
        </div>

        {/* Dynamic Inputs for Custom Month / Date Range */}
        {timeframeMode === 'custom_month' && (
          <div className="flex items-center gap-2 bg-slate-50 p-1.5 rounded-xl border border-slate-200">
            <input
              type="month"
              value={selectedCustomMonth}
              onChange={(e) => setSelectedCustomMonth(e.target.value)}
              className="text-xs font-bold text-slate-800 bg-transparent border-none focus:outline-none cursor-pointer"
            />
          </div>
        )}

        {timeframeMode === 'custom_range' && (
          <div className="flex items-center gap-2 bg-slate-50 p-1.5 rounded-xl border border-slate-200 text-xs">
            <input
              type="date"
              value={customStartDate}
              onChange={(e) => setCustomStartDate(e.target.value)}
              className="font-bold text-slate-800 bg-transparent border-none focus:outline-none cursor-pointer"
            />
            <span className="text-slate-400 font-bold">to</span>
            <input
              type="date"
              value={customEndDate}
              onChange={(e) => setCustomEndDate(e.target.value)}
              className="font-bold text-slate-800 bg-transparent border-none focus:outline-none cursor-pointer"
            />
          </div>
        )}
      </div>

      {/* TOP FINANCIAL SUMMARY DASHBOARD */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase tracking-wider">
            <span>Summary Dashboard for:</span>
            <span className="text-slate-900 font-bold bg-slate-100 px-2 py-0.5 rounded-lg border border-slate-200">
              {periodLabel}
            </span>
          </div>
          <span className="text-[11px] text-slate-400">
            {periodInvoices.length} Invoices • {periodExpenses.length} Expense Records
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          {/* Card 1: Total Realized Revenue */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Realized Revenue</span>
              <span className="p-2 rounded-xl bg-emerald-50 text-emerald-700">
                <ArrowUpRight className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3">
              <h3 className="text-2xl font-black text-emerald-700">
                {currency}{periodTotalRevenue.toLocaleString()}
              </h3>
              <p className="text-[11px] text-slate-500 mt-1 flex items-center justify-between">
                <span>Total Invoiced: {currency}{periodTotalInvoiced.toLocaleString()}</span>
                {periodOutstandingBalance > 0 && (
                  <span className="text-rose-600 font-semibold">{currency}{periodOutstandingBalance.toLocaleString()} due</span>
                )}
              </p>
            </div>
          </div>

          {/* Card 2: Total Operating Expenses */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Operating Expenses</span>
              <span className="p-2 rounded-xl bg-rose-50 text-rose-700">
                <ArrowDownRight className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3">
              <h3 className="text-2xl font-black text-rose-600">
                {currency}{periodTotalExpenses.toLocaleString()}
              </h3>
              <p className="text-[11px] text-slate-500 mt-1">
                Across {periodExpenses.length} operational expenditure vouchers
              </p>
            </div>
          </div>

          {/* Card 3: Net Profit / Loss */}
          <div className={`p-5 rounded-2xl border shadow-xs flex flex-col justify-between ${
            isProfitable 
              ? 'bg-gradient-to-br from-emerald-50/60 to-white border-emerald-200' 
              : 'bg-gradient-to-br from-rose-50/60 to-white border-rose-200'
          }`}>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Net Profit / Loss</span>
              <span className={`p-2 rounded-xl ${isProfitable ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'}`}>
                {isProfitable ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
              </span>
            </div>
            <div className="mt-3">
              <h3 className={`text-2xl font-black ${isProfitable ? 'text-emerald-950' : 'text-rose-950'}`}>
                {currency}{periodNetProfit.toLocaleString()}
              </h3>
              <div className="flex items-center justify-between mt-1 text-[11px]">
                <span className={isProfitable ? 'text-emerald-700 font-bold' : 'text-rose-700 font-bold'}>
                  {isProfitable ? 'Profitable Practice' : 'Operating Deficit'}
                </span>
                <span className="font-bold text-slate-600">
                  Margin: {profitMarginPercent}%
                </span>
              </div>
            </div>
          </div>

          {/* Card 4: Operating Ratio & Health */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Cashflow Flow Indicator</span>
              <span className="p-2 rounded-xl bg-slate-100 text-slate-700">
                <Percent className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3 space-y-2">
              <div className="flex justify-between text-[11px] font-bold text-slate-700">
                <span>Revenue vs Expenses</span>
                <span>
                  {periodTotalRevenue > 0 
                    ? `${Math.min(100, Math.round((periodTotalExpenses / periodTotalRevenue) * 100))}% Expense Ratio` 
                    : 'N/A'}
                </span>
              </div>
              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden flex">
                <div 
                  className="bg-emerald-500 h-full transition-all duration-500" 
                  style={{ 
                    width: `${periodTotalRevenue + periodTotalExpenses > 0 ? (periodTotalRevenue / (periodTotalRevenue + periodTotalExpenses)) * 100 : 50}%` 
                  }}
                  title="Revenue Share"
                />
                <div 
                  className="bg-rose-500 h-full transition-all duration-500" 
                  style={{ 
                    width: `${periodTotalRevenue + periodTotalExpenses > 0 ? (periodTotalExpenses / (periodTotalRevenue + periodTotalExpenses)) * 100 : 50}%` 
                  }}
                  title="Expense Share"
                />
              </div>
              <div className="flex justify-between text-[10px] text-slate-400">
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500"></span> Inflow ({currency}{periodTotalRevenue.toLocaleString()})</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-500"></span> Outflow ({currency}{periodTotalExpenses.toLocaleString()})</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sub Navigation Tabs */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-2">
        <div className="flex items-center gap-2">
          <button
            id="tab-btn-expenses-ledger"
            onClick={() => setActiveTab('expenses_ledger')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
              activeTab === 'expenses_ledger'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Expense Records & Ledger ({periodExpenses.length})</span>
          </button>

          <button
            id="tab-btn-pl-statement"
            onClick={() => setActiveTab('pl_statement')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
              activeTab === 'pl_statement'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <PieIcon className="w-3.5 h-3.5" />
            <span>Comprehensive P&L Breakdown</span>
          </button>
        </div>
      </div>

      {/* TAB 1: EXPENSES LEDGER & RECORDS */}
      {activeTab === 'expenses_ledger' && (
        <div className="space-y-4">
          {/* Search & Category Filter */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search description, vendor, receipt..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-emerald-500 font-medium"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5 w-full md:w-auto">
              <span className="text-[11px] font-bold text-slate-400 mr-1 flex items-center gap-1">
                <Filter className="w-3 h-3" /> Category:
              </span>
              {[
                'All',
                'Remedies/Bottles',
                'Rent',
                'Staff Salary',
                'Electricity/Wifi',
                'Equipment/Clinic Supplies',
                'Misc'
              ].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    categoryFilter === cat
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cat === 'Remedies/Bottles' ? 'Remedies' : cat === 'Equipment/Clinic Supplies' ? 'Supplies' : cat}
                </button>
              ))}
            </div>
          </div>

          {/* Expense Records Table */}
          {filteredExpenseRecords.length === 0 ? (
            <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center space-y-3">
              <Receipt className="w-12 h-12 mx-auto text-slate-300" />
              <h3 className="text-base font-bold text-slate-800">No expense records found</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                There are no expense vouchers matching the selected timeframe ({periodLabel}) or search criteria.
              </p>
              <button
                onClick={handleOpenAddModal}
                className="inline-flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-xs transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Record New Expense</span>
              </button>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider text-[11px]">
                    <tr>
                      <th className="py-3.5 px-5">Date</th>
                      <th className="py-3.5 px-5">Expense Title & Description</th>
                      <th className="py-3.5 px-5">Category</th>
                      <th className="py-3.5 px-5">Vendor / Payee</th>
                      <th className="py-3.5 px-5">Receipt / Voucher #</th>
                      <th className="py-3.5 px-5">Payment Mode</th>
                      <th className="py-3.5 px-5 text-right">Amount</th>
                      <th className="py-3.5 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {filteredExpenseRecords.map((exp) => (
                      <tr key={exp.id} className="hover:bg-slate-50/80 transition">
                        <td className="py-3.5 px-5 font-mono text-slate-500 font-semibold">{exp.date}</td>
                        <td className="py-3.5 px-5">
                          <div className="font-bold text-slate-900">{exp.description}</div>
                        </td>
                        <td className="py-3.5 px-5">
                          <span className="bg-slate-100 text-slate-700 px-2.5 py-0.5 rounded-full font-bold text-[11px] inline-block">
                            {exp.category}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-slate-700 font-medium">{exp.vendor || '—'}</td>
                        <td className="py-3.5 px-5 font-mono text-slate-400 font-bold">{exp.receiptNumber || '—'}</td>
                        <td className="py-3.5 px-5 text-slate-500">{exp.paymentMethod}</td>
                        <td className="py-3.5 px-5 text-right font-black text-rose-600 text-sm">
                          {currency}{exp.amount.toLocaleString()}
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <div className="inline-flex items-center gap-1">
                            {(!actor || canEditRecord(actor, exp)) && (
                              <button
                                onClick={() => handleOpenEditModal(exp)}
                                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition cursor-pointer"
                                title="Edit Expense"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {(!actor || canDeleteRecord(actor)) && (
                              <button
                                onClick={() => setDeletingExpenseId(exp.id)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                                title="Delete Expense"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {actor && !canEditRecord(actor, exp) && !canDeleteRecord(actor) && (
                              <span className="text-[10px] text-slate-400 font-medium">Read-only</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: COMPREHENSIVE PROFIT & LOSS BREAKDOWN */}
      {activeTab === 'pl_statement' && (
        <div className="space-y-6">
          {/* Comparative 2-Column Statement */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
            {/* Column 1: Revenue Breakdown */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-emerald-50 text-emerald-700">
                    <ArrowUpRight className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">Operating Revenue Breakdown</h3>
                    <p className="text-[11px] text-slate-500">Realized patient fees collected in {periodLabel}</p>
                  </div>
                </div>
                <span className="font-black text-emerald-700 text-base">
                  {currency}{periodTotalRevenue.toLocaleString()}
                </span>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div>
                    <span className="font-bold text-slate-800 block">Consultations & Classical Case Taking</span>
                    <span className="text-[10px] text-slate-400">First-time consultations & follow-up assessments</span>
                  </div>
                  <span className="font-bold text-slate-900 text-sm">
                    {currency}{revenueBreakdown.consultations.toLocaleString()}
                  </span>
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div>
                    <span className="font-bold text-slate-800 block">Remedy Dispensing & Posology Refills</span>
                    <span className="text-[10px] text-slate-400">Prescribed homeopathic remedies, kits & dilutions</span>
                  </div>
                  <span className="font-bold text-slate-900 text-sm">
                    {currency}{revenueBreakdown.medicines.toLocaleString()}
                  </span>
                </div>

                {revenueBreakdown.other > 0 && (
                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <div>
                      <span className="font-bold text-slate-800 block">Other Clinic Receipts & Services</span>
                      <span className="text-[10px] text-slate-400">Diet charts, tests, adjustments</span>
                    </div>
                    <span className="font-bold text-slate-900 text-sm">
                      {currency}{revenueBreakdown.other.toLocaleString()}
                    </span>
                  </div>
                )}
              </div>

              <div className="p-4 bg-emerald-50/70 rounded-xl border border-emerald-200/80 flex items-center justify-between font-bold text-emerald-950">
                <span>Total Realized Clinic Inflow</span>
                <span className="text-base">{currency}{periodTotalRevenue.toLocaleString()}</span>
              </div>
            </div>

            {/* Column 2: Expense Breakdown by Category */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-rose-50 text-rose-700">
                    <ArrowDownRight className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">Operating Costs by Category</h3>
                    <p className="text-[11px] text-slate-500">Expenditures logged in {periodLabel}</p>
                  </div>
                </div>
                <span className="font-black text-rose-600 text-base">
                  {currency}{periodTotalExpenses.toLocaleString()}
                </span>
              </div>

              <div className="space-y-2.5">
                {Object.entries(expenseCategoryBreakdown).map(([cat, rawAmount]) => {
                  const amount = Number(rawAmount) || 0;
                  const share = periodTotalExpenses > 0 ? Math.round((amount / periodTotalExpenses) * 100) : 0;
                  return (
                    <div key={cat} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-800">{cat}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-semibold text-slate-400">{share}%</span>
                          <span className="font-bold text-slate-900">{currency}{amount.toLocaleString()}</span>
                        </div>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div 
                          className="bg-rose-500 h-full rounded-full transition-all duration-300"
                          style={{ width: `${share}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="p-4 bg-rose-50/70 rounded-xl border border-rose-200/80 flex items-center justify-between font-bold text-rose-950">
                <span>Total Operating Expenditures</span>
                <span className="text-base">{currency}{periodTotalExpenses.toLocaleString()}</span>
              </div>
            </div>
          </div>

          {/* Statement Final Summary Card */}
          <div className="p-6 bg-slate-900 text-white rounded-3xl shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Net Operating Result ({periodLabel})
              </span>
              <h2 className="text-3xl font-black flex items-center gap-3">
                <span className={isProfitable ? 'text-emerald-400' : 'text-rose-400'}>
                  {currency}{periodNetProfit.toLocaleString()}
                </span>
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-white/10 text-white">
                  {isProfitable ? `+${profitMarginPercent}% Net Margin` : 'Operating Deficit'}
                </span>
              </h2>
              <p className="text-xs text-slate-400 max-w-xl">
                {isProfitable 
                  ? 'Clinic operations are generating positive cashflow and healthy operating margins after factoring all vendor purchases, rent and facility costs.'
                  : 'Operating expenses exceeded realized fee inflow for this selected timeframe. Consider adjusting fee schedules or reviewing inventory expenditure.'}
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                onClick={handlePrintPL}
                className="bg-emerald-600 hover:bg-emerald-500 text-white px-5 py-3 rounded-2xl text-xs font-bold shadow-lg transition active:scale-95 cursor-pointer flex items-center gap-2"
              >
                <Printer className="w-4 h-4" />
                <span>Print Official Statement</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RECORD / EDIT EXPENSE MODAL */}
      {isAddExpenseModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden my-8 animate-in zoom-in-95 duration-150">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Receipt className="w-5 h-5 text-rose-400" />
                <h3 className="text-base font-bold">
                  {editingExpense ? 'Edit Expense Record' : 'Record New Clinic Expense'}
                </h3>
              </div>
              <button
                onClick={() => {
                  setIsAddExpenseModalOpen(false);
                  setEditingExpense(null);
                }}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveExpense} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Expense Description / Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. SBL & Schwabe Mother Tincture Bulk Refill"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-semibold text-slate-900 focus:outline-rose-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Category <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as any)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-semibold text-slate-900 focus:outline-rose-500"
                  >
                    <option value="Remedies/Bottles">Remedies / Bottles / Posology</option>
                    <option value="Rent">Clinic Facility Rent</option>
                    <option value="Staff Salary">Staff / Assistant Salaries</option>
                    <option value="Electricity/Wifi">Electricity & Wifi Utilities</option>
                    <option value="Equipment/Clinic Supplies">Equipment & Clinic Supplies</option>
                    <option value="Maintenance">Maintenance & Repairs</option>
                    <option value="Marketing">Marketing / Patient Outreach</option>
                    <option value="Misc">Miscellaneous Expenses</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Amount ({currency}) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="0.1"
                    step="any"
                    required
                    value={formAmount}
                    onChange={(e) => setFormAmount(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-black text-rose-700 text-sm focus:outline-rose-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Expense Date</label>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-semibold text-slate-900 focus:outline-rose-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Payment Method</label>
                  <select
                    value={formPaymentMethod}
                    onChange={(e) => setFormPaymentMethod(e.target.value as any)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-medium text-slate-900 focus:outline-rose-500"
                  >
                    <option value="Online / Bank Transfer / UPI">Online / Bank Transfer / UPI</option>
                    <option value="Cash Payment">Cash Payment</option>
                    <option value="Card (Debit/Credit)">Card (Debit/Credit)</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Vendor / Payee</label>
                  <input
                    type="text"
                    placeholder="e.g. Schwabe Homeopathic Depot"
                    value={formVendor}
                    onChange={(e) => setFormVendor(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-medium focus:outline-rose-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Receipt / Voucher #</label>
                  <input
                    type="text"
                    placeholder="e.g. VOUCH-8821"
                    value={formReceiptNo}
                    onChange={(e) => setFormReceiptNo(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-mono text-slate-600 focus:outline-rose-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddExpenseModalOpen(false);
                    setEditingExpense(null);
                  }}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="inline-flex items-center gap-2 bg-rose-600 hover:bg-rose-700 text-white px-5 py-2.5 rounded-xl text-xs font-bold shadow-md transition active:scale-95 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>{editingExpense ? 'Update Expense' : 'Save & Record Expense'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE MODAL */}
      {deletingExpenseId && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Delete Expense Record?</h3>
              <p className="text-xs text-slate-500 mt-1">
                Are you sure you want to permanently delete this expense voucher? This will update your accounting ledger and P&L totals.
              </p>
            </div>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                onClick={() => setDeletingExpenseId(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-sm transition"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
