import React, { useState, useMemo } from 'react';
import { 
  Pill, 
  Search, 
  Plus, 
  AlertTriangle, 
  Package, 
  Printer, 
  CheckCircle, 
  Edit3, 
  Trash2, 
  X, 
  RotateCcw,
  Sparkles,
  Droplet,
  Layers
} from 'lucide-react';
import { InventoryItem, Patient, PrescriptionItem, ClinicSettings, ActiveActorContext } from '../types';
import { COMMON_REMEDIES, POTENCY_OPTIONS, VEHICLE_OPTIONS, FREQUENCY_OPTIONS } from '../data/homeopathicMateria';
import { saveInventory } from '../services/storage';
import { canEditRecord } from '../services/clinicApi';

interface PrescriptionDispensaryProps {
  inventory: InventoryItem[];
  patients: Patient[];
  settings: ClinicSettings;
  actor?: ActiveActorContext | null;
  onInventoryUpdated: (items: InventoryItem[]) => void;
  onPrintRx: (rxItems: PrescriptionItem[], patient: Patient) => void;
}

export const PrescriptionDispensary: React.FC<PrescriptionDispensaryProps> = ({
  inventory,
  patients,
  settings,
  actor = null,
  onInventoryUpdated,
  onPrintRx
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'inventory' | 'builder'>('inventory');
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [isAddStockModalOpen, setIsAddStockModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);

  // Quick Prescription Builder State
  const [rxPatientId, setRxPatientId] = useState<string>(patients[0]?.id || '');
  const [rxList, setRxList] = useState<PrescriptionItem[]>([
    {
      id: 'rx-quick-1',
      remedyName: 'Arsenicum Album',
      potency: '200C',
      vehicle: 'Sugar Globules / Pills #30',
      dosage: '4 pills',
      frequency: 'Twice daily (Morning & Night)',
      durationDays: 14,
      instructions: 'Take 30 mins before food on clean tongue.'
    }
  ]);

  // Inventory Add/Edit form
  const [stockForm, setStockForm] = useState<Partial<InventoryItem>>({
    remedyName: '',
    potency: '200C',
    form: 'Dilution',
    currentStock: 10,
    unit: 'Bottles (100ml)',
    minStockAlert: 3,
    batchNo: `BATCH-${Date.now().toString().slice(-4)}`,
    expiryDate: '2030-12-31',
    costPrice: 5.0,
    sellingPrice: 15.0,
    manufacturer: 'Schwabe Germany'
  });

  // Filtered inventory
  const filteredInventory = useMemo(() => {
    return inventory.filter((item) => {
      const matchesSearch =
        item.remedyName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.potency.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.batchNo.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesCat =
        categoryFilter === 'All'
          ? true
          : categoryFilter === 'LowStock'
          ? item.currentStock <= item.minStockAlert
          : item.form === categoryFilter;

      return matchesSearch && matchesCat;
    });
  }, [inventory, searchTerm, categoryFilter]);

  const lowStockCount = useMemo(() => {
    return inventory.filter((i) => i.currentStock <= i.minStockAlert).length;
  }, [inventory]);

  // Selected Patient for Rx
  const selectedRxPatient = useMemo(() => {
    return patients.find((p) => p.id === rxPatientId) || patients[0];
  }, [patients, rxPatientId]);

  // Handle Add Rx Item
  const handleAddRxItem = () => {
    const item: PrescriptionItem = {
      id: `rx-${Date.now()}`,
      remedyName: 'Nux Vomica',
      potency: '200C',
      vehicle: 'Sugar Globules / Pills #30',
      dosage: '4 pills',
      frequency: 'Once daily (Morning empty stomach)',
      durationDays: 7,
      instructions: 'Take empty stomach, avoid strong stimulants.'
    };
    setRxList([...rxList, item]);
  };

  // Handle Save Stock Item
  const handleSaveStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockForm.remedyName) {
      alert('Please provide a remedy name.');
      return;
    }

    let updated: InventoryItem[];
    if (editingItem) {
      updated = inventory.map((i) => (i.id === editingItem.id ? ({ ...i, ...stockForm } as InventoryItem) : i));
    } else {
      const newItem: InventoryItem = {
        id: `inv-${Date.now()}`,
        remedyName: stockForm.remedyName || '',
        potency: (stockForm.potency as any) || '30C',
        form: (stockForm.form as any) || 'Dilution',
        currentStock: Number(stockForm.currentStock) || 1,
        unit: (stockForm.unit as any) || 'Bottles (100ml)',
        minStockAlert: Number(stockForm.minStockAlert) || 2,
        batchNo: stockForm.batchNo || `BT-${Date.now().toString().slice(-4)}`,
        expiryDate: stockForm.expiryDate || '2030-12-31',
        costPrice: Number(stockForm.costPrice) || 0,
        sellingPrice: Number(stockForm.sellingPrice) || 0,
        manufacturer: stockForm.manufacturer || 'Dr. Reckeweg / Schwabe',
        ...(actor ? { createdBy: actor.uid, createdByName: actor.displayName, createdByRole: actor.effectiveRole } : {})
      };
      updated = [newItem, ...inventory];
    }

    await saveInventory(updated);
    onInventoryUpdated(updated);
    setIsAddStockModalOpen(false);
  };

  // Adjust stock count
  const handleQuickAdjustStock = async (itemId: string, delta: number) => {
    const target = inventory.find((i) => i.id === itemId);
    if (actor && target && !canEditRecord(actor, target)) return;
    const updated = inventory.map((i) => {
      if (i.id === itemId) {
        const newStock = Math.max(0, i.currentStock + delta);
        return { ...i, currentStock: newStock };
      }
      return i;
    });
    await saveInventory(updated);
    onInventoryUpdated(updated);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header Bar */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Dispensary Stock & Prescription Hub</h1>
          <p className="text-xs text-slate-500">
            Manage dilutions, mother tinctures, excipients, and generate printable clinic prescriptions
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <div className="bg-slate-100 p-1 rounded-xl flex space-x-1">
            <button
              onClick={() => setActiveSubTab('inventory')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                activeSubTab === 'inventory' ? 'bg-white text-emerald-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Stock Inventory ({inventory.length})
            </button>
            <button
              onClick={() => setActiveSubTab('builder')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                activeSubTab === 'builder' ? 'bg-white text-emerald-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Rx Builder & Print
            </button>
          </div>
        </div>
      </div>

      {/* SubTab 1: Stock Inventory View */}
      {activeSubTab === 'inventory' && (
        <div className="space-y-4">
          {/* Filter Bar & Quick Add */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-3 text-xs">
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search remedy, potency, batch..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5 w-full md:w-auto">
              {['All', 'LowStock', 'Dilution', 'Mother Tincture', 'Blank Globules', 'Dispensing Alcohol'].map((c) => (
                <button
                  key={c}
                  onClick={() => setCategoryFilter(c)}
                  className={`px-2.5 py-1.5 rounded-lg font-semibold transition ${
                    categoryFilter === c
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {c === 'LowStock' ? `⚠️ Low Stock (${lowStockCount})` : c}
                </button>
              ))}

              <button
                id="btn-add-stock-item"
                onClick={() => {
                  setEditingItem(null);
                  setIsAddStockModalOpen(true);
                }}
                className="inline-flex items-center space-x-1 bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg font-bold shadow-xs ml-auto md:ml-2"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add New Stock</span>
              </button>
            </div>
          </div>

          {/* Inventory Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="py-3 px-4">Remedy / Item Name</th>
                    <th className="py-3 px-4">Potency & Form</th>
                    <th className="py-3 px-4">Current Stock</th>
                    <th className="py-3 px-4">Batch No & Expiry</th>
                    <th className="py-3 px-4">Cost / Selling</th>
                    <th className="py-3 px-4 text-right">Stock Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredInventory.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        No inventory stock found matching criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredInventory.map((item) => {
                      const isLow = item.currentStock <= item.minStockAlert;
                      return (
                        <tr key={item.id} className="hover:bg-slate-50/80 transition">
                          <td className="py-3.5 px-4">
                            <span className="font-bold text-slate-900 block">{item.remedyName}</span>
                            <span className="text-[10px] text-slate-500">{item.manufacturer}</span>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="font-semibold text-emerald-900 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                              {item.potency}
                            </span>
                            <span className="text-[10px] text-slate-500 block mt-0.5">{item.form}</span>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center space-x-2">
                              <span className={`font-bold px-2 py-0.5 rounded text-xs ${
                                isLow ? 'bg-rose-100 text-rose-800 border border-rose-200' : 'bg-slate-100 text-slate-800'
                              }`}>
                                {item.currentStock} {item.unit}
                              </span>
                              {isLow && (
                                <span className="text-[10px] font-bold text-rose-600 uppercase tracking-tight">
                                  Low Stock!
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="font-mono text-slate-600 block">{item.batchNo}</span>
                            <span className="text-[10px] text-slate-400">Exp: {item.expiryDate}</span>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="font-bold text-slate-900">
                              {settings.currencySymbol}{item.sellingPrice}
                            </span>
                            <span className="text-[10px] text-slate-400 block">Cost: {settings.currencySymbol}{item.costPrice}</span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            {!actor || canEditRecord(actor, item) ? (
                              <div className="inline-flex items-center space-x-1.5">
                                <button
                                  onClick={() => handleQuickAdjustStock(item.id, -1)}
                                  className="w-7 h-7 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg transition cursor-pointer"
                                  title="Dispense 1 Unit (-1)"
                                >
                                  -
                                </button>
                                <button
                                  onClick={() => handleQuickAdjustStock(item.id, 1)}
                                  className="w-7 h-7 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg transition cursor-pointer"
                                  title="Add Stock (+1)"
                                >
                                  +
                                </button>
                                <button
                                  onClick={() => {
                                    setEditingItem(item);
                                    setStockForm(item);
                                    setIsAddStockModalOpen(true);
                                  }}
                                  className="p-1.5 text-slate-400 hover:text-emerald-700 hover:bg-slate-100 rounded-lg transition cursor-pointer"
                                  title="Edit Stock Details"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <span className="text-[10px] text-slate-400 font-medium">Read-only</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SubTab 2: Standalone Rx Builder & Print Slip */}
      {activeSubTab === 'builder' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-bold text-slate-900">Prescription Slip Generator</h2>
              <p className="text-xs text-slate-500">Prepare and print official prescription letterhead for patient</p>
            </div>

            <div className="flex items-center space-x-3">
              <select
                value={rxPatientId}
                onChange={(e) => setRxPatientId(e.target.value)}
                className="p-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-800"
              >
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    Patient: {p.name} ({p.regNo})
                  </option>
                ))}
              </select>

              <button
                id="btn-print-rx-slip"
                onClick={() => {
                  if (selectedRxPatient) {
                    onPrintRx(rxList, selectedRxPatient);
                  }
                }}
                className="inline-flex items-center space-x-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-md transition active:scale-95"
              >
                <Printer className="w-4 h-4" />
                <span>Print Official Rx Slip</span>
              </button>
            </div>
          </div>

          {/* Rx Items Editor */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">Prescribed Remedies & Dosages</span>
              <button
                onClick={handleAddRxItem}
                className="text-xs font-bold text-emerald-700 hover:underline flex items-center space-x-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Another Remedy</span>
              </button>
            </div>

            {rxList.map((rx, idx) => (
              <div key={rx.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-xs space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-700">Rx Item #{idx + 1}</span>
                  {rxList.length > 1 && (
                    <button
                      onClick={() => setRxList(rxList.filter((x) => x.id !== rx.id))}
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Remedy Name</label>
                    <input
                      type="text"
                      list="remedies-list-builder"
                      value={rx.remedyName}
                      onChange={(e) => {
                        const updated = rxList.map((r) => (r.id === rx.id ? { ...r, remedyName: e.target.value } : r));
                        setRxList(updated);
                      }}
                      className="w-full p-2 bg-white border border-slate-300 rounded-lg font-bold text-emerald-950"
                    />
                    <datalist id="remedies-list-builder">
                      {COMMON_REMEDIES.map((rem) => (
                        <option key={rem.name} value={rem.name} />
                      ))}
                      <option value="Placebo (Sac Lac)" />
                    </datalist>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Potency Scale</label>
                    <select
                      value={rx.potency}
                      onChange={(e) => {
                        const updated = rxList.map((r) => (r.id === rx.id ? { ...r, potency: e.target.value as any } : r));
                        setRxList(updated);
                      }}
                      className="w-full p-2 bg-white border border-slate-300 rounded-lg"
                    >
                      {POTENCY_OPTIONS.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Dispensing Vehicle</label>
                    <select
                      value={rx.vehicle}
                      onChange={(e) => {
                        const updated = rxList.map((r) => (r.id === rx.id ? { ...r, vehicle: e.target.value as any } : r));
                        setRxList(updated);
                      }}
                      className="w-full p-2 bg-white border border-slate-300 rounded-lg"
                    >
                      {VEHICLE_OPTIONS.map((v) => (
                        <option key={v} value={v}>{v}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Dosage & Frequency</label>
                    <input
                      type="text"
                      value={rx.dosage}
                      onChange={(e) => {
                        const updated = rxList.map((r) => (r.id === rx.id ? { ...r, dosage: e.target.value } : r));
                        setRxList(updated);
                      }}
                      className="w-full p-2 bg-white border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Frequency</label>
                    <select
                      value={rx.frequency}
                      onChange={(e) => {
                        const updated = rxList.map((r) => (r.id === rx.id ? { ...r, frequency: e.target.value } : r));
                        setRxList(updated);
                      }}
                      className="w-full p-2 bg-white border border-slate-300 rounded-lg"
                    >
                      {FREQUENCY_OPTIONS.map((f) => (
                        <option key={f} value={f}>{f}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Duration (Days)</label>
                    <input
                      type="number"
                      min="1"
                      value={rx.durationDays}
                      onChange={(e) => {
                        const updated = rxList.map((r) => (r.id === rx.id ? { ...r, durationDays: Number(e.target.value) } : r));
                        setRxList(updated);
                      }}
                      className="w-full p-2 bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Instructions for Patient</label>
                  <input
                    type="text"
                    value={rx.instructions}
                    onChange={(e) => {
                      const updated = rxList.map((r) => (r.id === rx.id ? { ...r, instructions: e.target.value } : r));
                      setRxList(updated);
                    }}
                    className="w-full p-2 bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add / Edit Stock Modal */}
      {isAddStockModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Package className="w-5 h-5 text-emerald-400" />
                <h3 className="text-base font-bold">
                  {editingItem ? 'Edit Stock Details' : 'Add New Dispensary Stock'}
                </h3>
              </div>
              <button
                onClick={() => setIsAddStockModalOpen(false)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveStock} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Remedy / Item Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Arsenicum Album, #30 Blank Globules"
                  value={stockForm.remedyName || ''}
                  onChange={(e) => setStockForm({ ...stockForm, remedyName: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg font-bold text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Potency</label>
                  <select
                    value={stockForm.potency || '200C'}
                    onChange={(e) => setStockForm({ ...stockForm, potency: e.target.value as any })}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  >
                    {POTENCY_OPTIONS.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Form Category</label>
                  <select
                    value={stockForm.form || 'Dilution'}
                    onChange={(e) => setStockForm({ ...stockForm, form: e.target.value as any })}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  >
                    <option value="Dilution">Liquid Dilution</option>
                    <option value="Mother Tincture">Mother Tincture (Q)</option>
                    <option value="Blank Globules">Blank Globules</option>
                    <option value="Dispensing Alcohol">Dispensing Alcohol</option>
                    <option value="Bio-Chemic">Bio-Chemic Tablets</option>
                    <option value="Trituration">Trituration Powder</option>
                    <option value="Bottles & Droppers">Bottles & Droppers</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Current Quantity</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={stockForm.currentStock ?? 10}
                    onChange={(e) => setStockForm({ ...stockForm, currentStock: Number(e.target.value) })}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Min Alert Level</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={stockForm.minStockAlert ?? 3}
                    onChange={(e) => setStockForm({ ...stockForm, minStockAlert: Number(e.target.value) })}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Unit</label>
                  <select
                    value={stockForm.unit || 'Bottles (100ml)'}
                    onChange={(e) => setStockForm({ ...stockForm, unit: e.target.value as any })}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  >
                    <option value="Bottles (100ml)">Bottles (100ml)</option>
                    <option value="Bottles (30ml)">Bottles (30ml)</option>
                    <option value="Bottles (450ml)">Bottles (450ml)</option>
                    <option value="Kg">Kg</option>
                    <option value="Packs">Packs</option>
                    <option value="Vials">Vials</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Cost Price ({settings.currencySymbol})</label>
                  <input
                    type="number"
                    step="0.1"
                    value={stockForm.costPrice ?? 0}
                    onChange={(e) => setStockForm({ ...stockForm, costPrice: Number(e.target.value) })}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Selling Price ({settings.currencySymbol})</label>
                  <input
                    type="number"
                    step="0.1"
                    value={stockForm.sellingPrice ?? 0}
                    onChange={(e) => setStockForm({ ...stockForm, sellingPrice: Number(e.target.value) })}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setIsAddStockModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-semibold transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold transition shadow-sm"
                >
                  Save Stock Item
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
