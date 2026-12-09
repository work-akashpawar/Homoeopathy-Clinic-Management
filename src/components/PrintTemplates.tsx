import React from 'react';
import { 
  Printer, 
  X, 
  Pill, 
  Receipt, 
  CheckCircle, 
  MapPin, 
  Phone, 
  Mail, 
  Calendar, 
  User, 
  FileText 
} from 'lucide-react';
import { ClinicSettings, Patient, PrescriptionItem, Invoice } from '../types';

interface RxPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  patient: Patient;
  rxItems: PrescriptionItem[];
  settings: ClinicSettings;
}

export const RxPrintModal: React.FC<RxPrintModalProps> = ({
  isOpen,
  onClose,
  patient,
  rxItems,
  settings
}) => {
  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-300 w-full max-w-3xl overflow-hidden my-6">
        {/* Modal Top Bar (Hidden during print) */}
        <div className="px-6 py-3 bg-slate-900 text-white flex items-center justify-between print:hidden">
          <div className="flex items-center space-x-2">
            <Printer className="w-4 h-4 text-emerald-400" />
            <span className="font-bold text-xs">Official Prescription Letterhead Preview</span>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={handlePrint}
              className="inline-flex items-center space-x-1.5 bg-emerald-600 hover:bg-emerald-500 text-white px-3.5 py-1.5 rounded-xl text-xs font-bold shadow-xs transition"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Rx Slip</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Prescription Body */}
        <div id="printable-rx-content" className="p-8 space-y-6 text-slate-900 font-sans">
          {/* Clinic Header */}
          <div className="border-b-2 border-emerald-800 pb-4 flex items-start justify-between">
            <div className="flex items-start space-x-3.5">
              {settings.customLogoUrl && (
                <img 
                  src={settings.customLogoUrl} 
                  alt="Clinic Logo" 
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 object-contain rounded-xl border border-slate-200 p-0.5 bg-white" 
                />
              )}
              <div className="space-y-1">
                <h1 className="text-xl font-extrabold text-emerald-950 tracking-tight">{settings.clinicName}</h1>
                <p className="text-xs font-semibold text-emerald-800 uppercase tracking-wider">{settings.tagline}</p>
                <p className="text-xs text-slate-600 flex items-center space-x-1">
                  <MapPin className="w-3 h-3 text-emerald-700" />
                  <span>{settings.address}</span>
                </p>
                <p className="text-xs text-slate-600 flex items-center space-x-3">
                  <span className="flex items-center space-x-1">
                    <Phone className="w-3 h-3 text-emerald-700" />
                    <span>{settings.phone}</span>
                  </span>
                  <span className="flex items-center space-x-1">
                    <Mail className="w-3 h-3 text-emerald-700" />
                    <span>{settings.email}</span>
                  </span>
                </p>
              </div>
            </div>

            <div className="text-right space-y-0.5">
              <h2 className="text-base font-bold text-slate-900">{settings.doctorName}</h2>
              <p className="text-xs font-semibold text-emerald-800">{settings.qualification}</p>
              <p className="text-[11px] text-slate-500 font-mono">Reg: {settings.registrationNumber}</p>
            </div>
          </div>

          {/* Patient Details Bar */}
          <div className="grid grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs">
            <div>
              <span className="text-slate-400 font-semibold uppercase text-[10px] block">Patient Name</span>
              <span className="font-bold text-slate-900">{patient.name}</span>
            </div>
            <div>
              <span className="text-slate-400 font-semibold uppercase text-[10px] block">Reg ID / Date</span>
              <span className="font-mono font-bold text-emerald-900">{patient.regNo}</span>
              <span className="text-[10px] text-slate-500 block">{new Date().toLocaleDateString()}</span>
            </div>
            <div>
              <span className="text-slate-400 font-semibold uppercase text-[10px] block">Age / Gender</span>
              <span className="font-semibold text-slate-800">{patient.age} Yrs &bull; {patient.gender}</span>
            </div>
            <div>
              <span className="text-slate-400 font-semibold uppercase text-[10px] block">Blood Group / Phone</span>
              <span className="font-semibold text-slate-800">{patient.bloodGroup} &bull; {patient.contact}</span>
            </div>
          </div>

          {/* Rx Symbol & Prescriptions */}
          <div className="space-y-4 pt-2">
            <div className="flex items-center space-x-2">
              <span className="text-2xl font-serif font-black text-emerald-900 italic">℞</span>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Prescribed Constitutional & Acute Medicine
              </span>
            </div>

            <div className="space-y-3">
              {rxItems.map((rx, idx) => (
                <div key={rx.id} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-emerald-950">
                      {idx + 1}. {rx.remedyName} <span className="text-emerald-800 font-extrabold">[{rx.potency}]</span>
                    </span>
                    <span className="font-semibold text-slate-700 bg-white px-2.5 py-0.5 rounded border border-slate-200">
                      Duration: {rx.durationDays} Days
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-slate-700">
                    <div>
                      <span className="text-slate-400 font-medium">Dosage: </span>
                      <span className="font-bold">{rx.dosage}</span> ({rx.frequency})
                    </div>
                    <div>
                      <span className="text-slate-400 font-medium">Vehicle: </span>
                      <span>{rx.vehicle}</span>
                    </div>
                  </div>
                  {rx.instructions && (
                    <p className="text-slate-600 italic bg-white/80 p-1.5 rounded border border-slate-100">
                      Note: {rx.instructions}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Classical Dietary Restrictions Box */}
          <div className="p-4 bg-emerald-50/60 rounded-xl border border-emerald-200 text-xs space-y-1">
            <span className="font-bold text-emerald-950 uppercase tracking-wider text-[11px] block">
              Classical Homeopathic Dietary Instructions:
            </span>
            <p className="text-emerald-900 leading-relaxed">
              1. Avoid raw onions, raw garlic, strong coffee, menthol, mint toothpastes, or camphor 30 minutes before and after medicine.
              <br />
              2. Do not touch homeopathic pills with bare hands; take directly in cap or clean tongue.
              <br />
              3. Keep medicines away from strong aromatic substances, direct sunlight, and electronic devices.
            </p>
          </div>

          {/* Doctor Signature Block */}
          <div className="pt-8 flex justify-between items-end">
            <div className="text-xs text-slate-500">
              <p>Next Follow-up: As advised by physician</p>
              <p>For emergencies: Call {settings.phone}</p>
            </div>

            <div className="text-right border-t border-slate-400 pt-2 w-48">
              <p className="font-bold text-xs text-slate-900">{settings.doctorName}</p>
              <p className="text-[10px] text-slate-500">Authorized Physician Signature</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface InvoicePrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoice: Invoice;
  settings: ClinicSettings;
}

export const InvoicePrintModal: React.FC<InvoicePrintModalProps> = ({
  isOpen,
  onClose,
  invoice,
  settings
}) => {
  if (!isOpen) return null;

  const currency = settings.currencySymbol || '$';

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-300 w-full max-w-2xl overflow-hidden my-6">
        {/* Modal Top Bar (Hidden in Print) */}
        <div className="px-6 py-3 bg-slate-900 text-white flex items-center justify-between print:hidden">
          <div className="flex items-center space-x-2">
            <Receipt className="w-4 h-4 text-emerald-400" />
            <span className="font-bold text-xs">Official Fee Receipt Preview</span>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={handlePrint}
              className="inline-flex items-center space-x-1.5 bg-emerald-600 hover:bg-emerald-500 text-white px-3.5 py-1.5 rounded-xl text-xs font-bold shadow-xs transition"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Receipt</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Invoice Body */}
        <div className="p-8 space-y-6 text-slate-900 text-xs">
          {/* Header */}
          <div className="border-b-2 border-emerald-800 pb-4 flex items-start justify-between">
            <div className="flex items-start space-x-3.5">
              {settings.customLogoUrl && (
                <img 
                  src={settings.customLogoUrl} 
                  alt="Clinic Logo" 
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 object-contain rounded-xl border border-slate-200 p-0.5 bg-white" 
                />
              )}
              <div>
                <h1 className="text-xl font-extrabold text-emerald-950">{settings.clinicName}</h1>
                <p className="text-xs text-slate-500">{settings.address}</p>
                <p className="text-xs text-slate-500">Phone: {settings.phone} &bull; Tax ID: {settings.taxId || 'N/A'}</p>
              </div>
            </div>
            <div className="text-right">
              <span className="text-xl font-bold uppercase tracking-wider text-slate-900">Fee Receipt</span>
              <p className="font-mono font-bold text-emerald-800 text-sm mt-0.5">{invoice.invoiceNo}</p>
              <p className="text-slate-500">Date: {invoice.date}</p>
            </div>
          </div>

          {/* Billed To */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex justify-between items-center">
            <div>
              <span className="text-slate-400 font-semibold uppercase text-[10px] block">Billed To (Patient)</span>
              <span className="font-bold text-slate-900 text-sm">{invoice.patientName}</span>
              <span className="text-slate-500 block text-xs">Patient ID: {invoice.patientId}</span>
            </div>
            <div className="text-right">
              <span className="text-slate-400 font-semibold uppercase text-[10px] block">Payment Method & Status</span>
              <span className="font-bold text-slate-800">{invoice.paymentMode || invoice.paymentMethod || 'Cash Payment'}</span>
              <span className={`block font-bold uppercase text-[10px] mt-0.5 ${
                invoice.paymentStatus === 'Paid' ? 'text-emerald-700' : 'text-rose-600'
              }`}>
                {invoice.paymentStatus}
              </span>
            </div>
          </div>

          {/* Items Table */}
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-300 text-slate-500 font-semibold">
                <th className="py-2">Item Description</th>
                <th className="py-2 text-center">Qty</th>
                <th className="py-2 text-right">Rate</th>
                <th className="py-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-800">
              {invoice.items.map((item, idx) => (
                <tr key={idx}>
                  <td className="py-2.5 font-medium">{item.description}</td>
                  <td className="py-2.5 text-center">{item.quantity}</td>
                  <td className="py-2.5 text-right">{currency}{item.unitPrice.toFixed(2)}</td>
                  <td className="py-2.5 text-right font-bold">{currency}{item.total.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Totals Breakdown */}
          <div className="pt-3 border-t border-slate-200 flex justify-end">
            <div className="w-64 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal:</span>
                <span className="font-bold text-slate-900">{currency}{invoice.subtotal.toFixed(2)}</span>
              </div>
              {invoice.discount > 0 && (
                <div className="flex justify-between text-rose-600">
                  <span>Discount:</span>
                  <span>-{currency}{invoice.discount.toFixed(2)}</span>
                </div>
              )}
              {invoice.tax > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Tax:</span>
                  <span>+{currency}{invoice.tax.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-slate-900 text-sm pt-2 border-t border-slate-300">
                <span>Grand Total:</span>
                <span>{currency}{invoice.totalAmount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-emerald-800 font-bold">
                <span>Amount Paid:</span>
                <span>{currency}{invoice.paidAmount.toFixed(2)}</span>
              </div>
              {invoice.balanceDue > 0 && (
                <div className="flex justify-between text-rose-600 font-bold">
                  <span>Balance Due:</span>
                  <span>{currency}{invoice.balanceDue.toFixed(2)}</span>
                </div>
              )}
            </div>
          </div>

          {/* Footer & Receipt Stamp */}
          <div className="pt-6 border-t border-slate-200 flex justify-between items-end">
            <div className="text-[11px] text-slate-500 max-w-xs">
              <p className="italic">"{invoice.notes || 'Thank you for choosing classical homeopathic healing.'}"</p>
              <p className="mt-2 text-[10px] text-slate-400">Computer generated clinical receipt. No physical signature required.</p>
            </div>

            <div className="text-right">
              <div className="inline-block p-2 rounded-xl border-2 border-emerald-600 text-emerald-800 text-[10px] font-black uppercase tracking-widest text-center">
                <CheckCircle className="w-4 h-4 mx-auto mb-0.5 text-emerald-600" />
                <span>Hahnemann Clinic Validated</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
