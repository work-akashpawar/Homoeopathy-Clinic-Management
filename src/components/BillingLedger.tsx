import React, { useState, useMemo } from 'react';
import { 
  Receipt, 
  DollarSign, 
  Plus, 
  Search, 
  Printer, 
  CheckCircle, 
  Clock, 
  AlertCircle, 
  TrendingDown, 
  Trash2, 
  Edit3, 
  X, 
  ArrowDownLeft, 
  FileSpreadsheet,
  Layers,
  ChevronRight,
  User,
  Check
} from 'lucide-react';
import { Invoice, Patient, ClinicSettings, InvoiceItem, PaymentStatus, PaymentMode, ActiveActorContext } from '../types';
import { saveInvoices } from '../services/storage';
import { canEditRecord } from '../services/clinicApi';
import { PatientSearchLookup } from './PatientSearchLookup';

interface BillingLedgerProps {
  invoices: Invoice[];
  patients: Patient[];
  settings: ClinicSettings;
  actor?: ActiveActorContext | null;
  onInvoicesUpdated: (invoices: Invoice[]) => void;
  onPrintInvoice: (invoice: Invoice) => void;
  defaultPatient?: Patient | null;
}

export const BillingLedger: React.FC<BillingLedgerProps> = ({
  invoices,
  patients,
  settings,
  actor = null,
  onInvoicesUpdated,
  onPrintInvoice,
  defaultPatient
}) => {
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [isNewInvoiceModalOpen, setIsNewInvoiceModalOpen] = useState(Boolean(defaultPatient));
  const [collectDueInvoice, setCollectDueInvoice] = useState<Invoice | null>(null);
  const [collectDueAmount, setCollectDueAmount] = useState<string>('');

  const currency = settings.currencySymbol || '$';

  // Invoice Form State
  const [selectedPatientId, setSelectedPatientId] = useState<string>(defaultPatient?.id || patients[0]?.id || '');
  const [visitType, setVisitType] = useState<'New Patient' | 'Follow-up Patient'>('New Patient');
  const [invoiceDate, setInvoiceDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState<PaymentMode>('Cash Payment');
  
  const getInitialFee = (type: 'New Patient' | 'Follow-up Patient') => {
    if (type === 'New Patient') {
      return settings.newPatientFee ?? settings.defaultConsultationFee ?? 120;
    }
    return settings.followUpPatientFee ?? settings.defaultFollowupFee ?? 65;
  };

  const [items, setItems] = useState<InvoiceItem[]>([
    { 
      description: 'New Patient Classical Case Taking & Consultation', 
      quantity: 1, 
      unitPrice: settings.newPatientFee ?? settings.defaultConsultationFee ?? 120, 
      total: settings.newPatientFee ?? settings.defaultConsultationFee ?? 120 
    },
    { 
      description: 'Prescribed Remedy Dispensing & Posology Kit (1 Month)', 
      quantity: 1, 
      unitPrice: 25.0, 
      total: 25.0 
    }
  ]);
  const [discount, setDiscount] = useState<number>(0);
  const [tax, setTax] = useState<number>(0);
  const [paidAmount, setPaidAmount] = useState<number>(
    (settings.newPatientFee ?? settings.defaultConsultationFee ?? 120) + 25
  );
  const [invoiceNotes, setInvoiceNotes] = useState<string>('Thank you for trusting Hahnemann Classical Clinic.');

  // Handle visit type change with auto-population of fee
  const handleVisitTypeChange = (newType: 'New Patient' | 'Follow-up Patient') => {
    setVisitType(newType);
    const consultationRate = getInitialFee(newType);
    const desc = newType === 'New Patient' 
      ? 'New Patient Classical Case Taking & Consultation' 
      : 'Follow-up Review Consultation & Remedy Repetition';
    
    // Update first item or add consultation item
    const updatedItems = items.map((it, idx) => {
      if (idx === 0) {
        return {
          ...it,
          description: desc,
          unitPrice: consultationRate,
          total: it.quantity * consultationRate
        };
      }
      return it;
    });

    setItems(updatedItems);
    const newSubtotal = updatedItems.reduce((acc, item) => acc + (item.quantity * item.unitPrice), 0);
    const newGrandTotal = Math.max(0, newSubtotal - discount + tax);
    setPaidAmount(newGrandTotal);
  };

  // Computations for Invoice Totals
  const subtotal = useMemo(() => {
    return items.reduce((acc, item) => acc + (item.quantity * item.unitPrice), 0);
  }, [items]);

  const grandTotal = Math.max(0, subtotal - discount + tax);
  const balanceDue = Math.max(0, grandTotal - paidAmount);
  const paymentStatus: PaymentStatus = 
    balanceDue <= 0 ? 'Paid' : paidAmount > 0 ? 'Partial' : 'Pending';

  // Filtered Invoices
  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      const matchSearch =
        inv.invoiceNo.toLowerCase().includes(invoiceSearch.toLowerCase()) ||
        inv.patientName.toLowerCase().includes(invoiceSearch.toLowerCase());
      const matchStatus = statusFilter === 'All' ? true : inv.paymentStatus === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [invoices, invoiceSearch, statusFilter]);

  // Overall Financial Aggregates for Invoices
  const totalInvoiced = useMemo(() => invoices.reduce((s, i) => s + (i.totalAmount || 0), 0), [invoices]);
  const totalCollected = useMemo(() => invoices.reduce((s, i) => s + (i.paidAmount || 0), 0), [invoices]);
  const totalOutstanding = useMemo(() => invoices.reduce((s, i) => s + (i.balanceDue || 0), 0), [invoices]);
  const fullyPaidCount = useMemo(() => invoices.filter(i => i.paymentStatus === 'Paid').length, [invoices]);

  // Add Item to Invoice
  const handleAddInvoiceItem = () => {
    setItems([
      ...items,
      {
        description: 'Follow-up Consultation & Refill',
        quantity: 1,
        unitPrice: 40.0,
        total: 40.0
      }
    ]);
  };

  // Remove Item from Invoice
  const handleRemoveInvoiceItem = (index: number) => {
    setItems(items.filter((_, idx) => idx !== index));
  };

  // Save New Invoice
  const handleSaveInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    const pat = patients.find((p) => p.id === selectedPatientId) || patients[0];
    if (!pat) {
      alert('Please select a patient.');
      return;
    }

    const nextNum = invoices.length + 1;
    const invoiceNo = `INV-2026-${String(nextNum).padStart(4, '0')}`;

    const newInvoice: Invoice = {
      id: `inv-${Date.now()}`,
      invoiceNo,
      patientId: pat.id,
      patientName: pat.name,
      date: invoiceDate,
      items,
      consultationFee: subtotal * 0.7,
      medicineFee: subtotal * 0.3,
      otherCharges: 0,
      subtotal,
      discount,
      totalAmount: grandTotal,
      paidAmount,
      balanceDue,
      paymentMode: paymentMethod,
      paymentStatus,
      notes: invoiceNotes,
      ...(actor ? { createdBy: actor.uid, createdByName: actor.displayName, createdByRole: actor.effectiveRole } : {})
    };

    const updated = [newInvoice, ...invoices];
    await saveInvoices(updated);
    onInvoicesUpdated(updated);
    setIsNewInvoiceModalOpen(false);
  };

  // Quick Collect Due Action (in-app modal)
  const handleOpenCollectDue = (inv: Invoice) => {
    if (actor && !canEditRecord(actor, inv)) return;
    setCollectDueInvoice(inv);
    setCollectDueAmount(String(inv.balanceDue));
  };

  const handleConfirmCollectDue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectDueInvoice) return;
    const additionalPaid = Number(collectDueAmount);
    if (isNaN(additionalPaid) || additionalPaid <= 0) return;

    const newPaid = collectDueInvoice.paidAmount + additionalPaid;
    const newBalance = Math.max(0, collectDueInvoice.totalAmount - newPaid);
    const newStatus: PaymentStatus = newBalance <= 0 ? 'Paid' : 'Partial';

    const updated = invoices.map((i) =>
      i.id === collectDueInvoice.id
        ? { ...i, paidAmount: newPaid, balanceDue: newBalance, paymentStatus: newStatus }
        : i
    );
    await saveInvoices(updated);
    onInvoicesUpdated(updated);
    setCollectDueInvoice(null);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-emerald-50 text-emerald-700 border border-emerald-100">
            <Receipt className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Financials & Patient Invoicing</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Generate consultation bills, collect outstanding fee balances, and issue official patient receipts
            </p>
          </div>
        </div>

        <button
          id="btn-create-invoice-header"
          onClick={() => setIsNewInvoiceModalOpen(true)}
          className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-xs transition active:scale-95 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Create New Invoice</span>
        </button>
      </div>

      {/* Financial Invoicing Summary Badges */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-slate-400 font-bold uppercase text-[10px] block tracking-wider">Total Invoiced</span>
          <span className="text-2xl font-black text-slate-900 mt-1 block">{currency}{totalInvoiced.toLocaleString()}</span>
          <span className="text-[11px] text-slate-500 font-medium">{invoices.length} Bills Generated</span>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-slate-400 font-bold uppercase text-[10px] block tracking-wider">Total Realized Inflow</span>
          <span className="text-2xl font-black text-emerald-700 mt-1 block">{currency}{totalCollected.toLocaleString()}</span>
          <span className="text-[11px] text-emerald-600 font-bold">Collected Patient Fees</span>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-slate-400 font-bold uppercase text-[10px] block tracking-wider">Pending Fee Dues</span>
          <span className="text-2xl font-black text-rose-600 mt-1 block">{currency}{totalOutstanding.toLocaleString()}</span>
          <span className="text-[11px] text-rose-500 font-medium">Outstanding Balances</span>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-slate-400 font-bold uppercase text-[10px] block tracking-wider">Settlement Rate</span>
          <span className="text-2xl font-black text-slate-900 mt-1 block">
            {invoices.length > 0 ? `${Math.round((fullyPaidCount / invoices.length) * 100)}%` : '100%'}
          </span>
          <span className="text-[11px] text-slate-500">{fullyPaidCount} / {invoices.length} Fully Paid</span>
        </div>
      </div>

      {/* Invoices Workspace */}
      <div className="space-y-4">
        {/* Search & Status Filters */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search by invoice # or patient name..."
              value={invoiceSearch}
              onChange={(e) => setInvoiceSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-emerald-500 font-medium"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
            {['All', 'Paid', 'Partial', 'Unpaid'].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                  statusFilter === st
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {st}
              </button>
            ))}

            <button
              id="btn-create-invoice-modal"
              onClick={() => setIsNewInvoiceModalOpen(true)}
              className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-1.5 rounded-lg font-bold shadow-xs ml-auto sm:ml-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create Invoice</span>
            </button>
          </div>
        </div>

        {/* Invoices List Table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="py-3.5 px-4">Invoice #</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Patient Name</th>
                  <th className="py-3.5 px-4">Total Amount</th>
                  <th className="py-3.5 px-4">Paid / Balance Due</th>
                  <th className="py-3.5 px-4">Payment Mode</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-400">
                      <Receipt className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                      <p className="font-bold text-slate-700">No invoices found matching your criteria</p>
                      <p className="text-xs text-slate-400 mt-0.5">Click "Create Invoice" above to generate a new patient bill</p>
                    </td>
                  </tr>
                ) : (
                  filteredInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-3.5 px-4 font-mono font-bold text-emerald-900">{inv.invoiceNo}</td>
                      <td className="py-3.5 px-4">{inv.date}</td>
                      <td className="py-3.5 px-4 font-bold text-slate-900">{inv.patientName}</td>
                      <td className="py-3.5 px-4 font-bold text-slate-900">
                        {currency}{inv.totalAmount.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="text-emerald-700 font-bold">{currency}{inv.paidAmount.toLocaleString()}</span>
                        {inv.balanceDue > 0 ? (
                          <span className="text-rose-600 font-bold ml-1.5">({currency}{inv.balanceDue.toLocaleString()} Due)</span>
                        ) : (
                          <span className="text-slate-400 ml-1.5">(Settled)</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 font-medium">{inv.paymentMode}</td>
                      <td className="py-3.5 px-4">
                        <span className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] uppercase tracking-wide border ${
                          inv.paymentStatus === 'Paid' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' :
                          inv.paymentStatus === 'Partial' ? 'bg-amber-50 text-amber-800 border-amber-200' : 'bg-rose-50 text-rose-800 border-rose-200'
                        }`}>
                          {inv.paymentStatus}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center space-x-2">
                          {inv.balanceDue > 0 && (!actor || canEditRecord(actor, inv)) && (
                            <button
                              onClick={() => handleOpenCollectDue(inv)}
                              className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 rounded-lg font-bold transition border border-amber-200 cursor-pointer"
                              title="Collect Due Payment"
                            >
                              Collect Due
                            </button>
                          )}
                          <button
                            onClick={() => onPrintInvoice(inv)}
                            className="inline-flex items-center space-x-1 bg-slate-100 hover:bg-slate-200 text-slate-800 px-2.5 py-1 rounded-lg font-medium transition cursor-pointer"
                            title="Print Official Invoice Receipt"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>Receipt</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Add New Invoice Modal */}
      {isNewInvoiceModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden my-8 animate-in zoom-in-95 duration-150">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Receipt className="w-5 h-5 text-emerald-400" />
                <h3 className="text-base font-bold">Generate Clinic Invoice</h3>
              </div>
              <button
                onClick={() => setIsNewInvoiceModalOpen(false)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveInvoice} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto text-xs">
              {/* Patient Search Lookup */}
              <div>
                <PatientSearchLookup
                  id="invoice-patient-select"
                  patients={patients}
                  selectedPatientId={selectedPatientId}
                  onSelectPatient={(p) => setSelectedPatientId(p.id)}
                  label="Patient Name *"
                  compact={false}
                />
              </div>

              {/* Visit Type Selector & Auto Fee Populator */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Visit Type & Consultation Fee</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleVisitTypeChange('New Patient')}
                    className={`p-3 rounded-2xl border text-left transition flex flex-col justify-between cursor-pointer ${
                      visitType === 'New Patient'
                        ? 'border-emerald-600 bg-emerald-50/80 text-emerald-950 ring-1 ring-emerald-500 shadow-xs font-bold'
                        : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="font-bold text-xs">New Patient</span>
                      {visitType === 'New Patient' && (
                        <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-500 mt-1 font-normal">Full Classical Case Taking</span>
                    <span className="font-bold text-emerald-700 text-xs mt-1">
                      {currency}{settings.newPatientFee ?? settings.defaultConsultationFee ?? 120} (Configured)
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleVisitTypeChange('Follow-up Patient')}
                    className={`p-3 rounded-2xl border text-left transition flex flex-col justify-between cursor-pointer ${
                      visitType === 'Follow-up Patient'
                        ? 'border-emerald-600 bg-emerald-50/80 text-emerald-950 ring-1 ring-emerald-500 shadow-xs font-bold'
                        : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="font-bold text-xs">Follow-up Patient</span>
                      {visitType === 'Follow-up Patient' && (
                        <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-500 mt-1 font-normal">Review & Repetition</span>
                    <span className="font-bold text-emerald-700 text-xs mt-1">
                      {currency}{settings.followUpPatientFee ?? settings.defaultFollowupFee ?? 65} (Configured)
                    </span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Invoice Date</label>
                  <input
                    type="date"
                    value={invoiceDate}
                    onChange={(e) => setInvoiceDate(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl font-medium"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Payment Method</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMode)}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl font-medium"
                  >
                    <option value="Cash Payment">Cash Payment</option>
                    <option value="Online / Bank Transfer / UPI">Online / Bank Transfer / UPI</option>
                    <option value="Card (Debit/Credit)">Card (Debit/Credit)</option>
                    <option value="Insurance Claim">Insurance Claim</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>
              </div>

              {/* Multi-item table */}
              <div className="border border-slate-200 rounded-2xl p-3 bg-slate-50/50 space-y-2">
                <div className="flex justify-between items-center mb-1">
                  <span className="font-bold text-slate-800">Billed Services & Remedies</span>
                  <button
                    type="button"
                    onClick={handleAddInvoiceItem}
                    className="text-emerald-700 hover:text-emerald-800 font-bold flex items-center space-x-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Item</span>
                  </button>
                </div>

                {items.map((item, idx) => (
                  <div key={idx} className="flex gap-2 items-center bg-white p-2 rounded-xl border border-slate-200">
                    <input
                      type="text"
                      placeholder="Item description"
                      value={item.description}
                      onChange={(e) => {
                        const next = [...items];
                        next[idx].description = e.target.value;
                        setItems(next);
                      }}
                      className="flex-1 p-1.5 border border-slate-200 rounded-lg"
                    />
                    <input
                      type="number"
                      min="1"
                      placeholder="Qty"
                      value={item.quantity}
                      onChange={(e) => {
                        const next = [...items];
                        next[idx].quantity = Number(e.target.value);
                        next[idx].total = next[idx].quantity * next[idx].unitPrice;
                        setItems(next);
                      }}
                      className="w-14 p-1.5 border border-slate-200 rounded-lg text-center"
                    />
                    <input
                      type="number"
                      min="0"
                      step="any"
                      placeholder="Rate"
                      value={item.unitPrice}
                      onChange={(e) => {
                        const next = [...items];
                        next[idx].unitPrice = Number(e.target.value);
                        next[idx].total = next[idx].quantity * next[idx].unitPrice;
                        setItems(next);
                      }}
                      className="w-20 p-1.5 border border-slate-200 rounded-lg text-right"
                    />
                    <span className="w-20 text-right font-bold text-slate-800">
                      {currency}{item.total.toFixed(2)}
                    </span>
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveInvoiceItem(idx)}
                        className="text-slate-400 hover:text-rose-600 p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* Subtotals, Discounts, Taxes & Paid amount */}
              <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                <div className="space-y-2">
                  <div>
                    <label className="block text-slate-600 mb-1">Discount ({currency})</label>
                    <input
                      type="number"
                      min="0"
                      value={discount}
                      onChange={(e) => setDiscount(Number(e.target.value))}
                      className="w-full p-1.5 bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">Tax ({currency})</label>
                    <input
                      type="number"
                      min="0"
                      value={tax}
                      onChange={(e) => setTax(Number(e.target.value))}
                      className="w-full p-1.5 bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <div className="space-y-2 text-right">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Subtotal:</span>
                    <span className="font-bold">{currency}{subtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Grand Total:</span>
                    <span className="font-black text-emerald-900 text-sm">{currency}{grandTotal.toFixed(2)}</span>
                  </div>
                  <div className="pt-2 border-t border-slate-200">
                    <label className="block text-slate-700 font-bold mb-1">Amount Paid Now</label>
                    <input
                      type="number"
                      min="0"
                      max={grandTotal}
                      step="any"
                      value={paidAmount}
                      onChange={(e) => setPaidAmount(Number(e.target.value))}
                      className="w-full p-1.5 bg-white border border-emerald-500 rounded-lg text-right font-black text-emerald-800"
                    />
                  </div>
                  <div className="flex justify-between text-[11px] pt-1">
                    <span className="text-slate-500">Balance Due:</span>
                    <span className={`font-bold ${balanceDue > 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                      {currency}{balanceDue.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Invoice Notes / Instructions</label>
                <textarea
                  rows={2}
                  value={invoiceNotes}
                  onChange={(e) => setInvoiceNotes(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl"
                />
              </div>

              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsNewInvoiceModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center space-x-2 bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 rounded-xl font-bold shadow-md transition"
                >
                  <Check className="w-4 h-4" />
                  <span>Generate Invoice</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Collect Due Modal */}
      {collectDueInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-sm overflow-hidden">
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">Collect Balance Due</h3>
              <button
                type="button"
                onClick={() => setCollectDueInvoice(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmCollectDue} className="p-5 space-y-4 text-xs">
              <p className="text-slate-600">
                Collect payment for <strong className="text-slate-900">{collectDueInvoice.patientName}</strong> ({collectDueInvoice.invoiceNo}).
                Remaining balance: <strong className="text-rose-600">{currency}{collectDueInvoice.balanceDue}</strong>.
              </p>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Amount Collected ({currency})</label>
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  required
                  value={collectDueAmount}
                  onChange={(e) => setCollectDueAmount(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-900"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setCollectDueInvoice(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold cursor-pointer"
                >
                  Record Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
