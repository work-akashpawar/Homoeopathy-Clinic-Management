import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Search, User, Check, X, ChevronDown, Phone, FileText, UserPlus, Hash } from 'lucide-react';
import { Patient } from '../types';

interface PatientSearchLookupProps {
  id?: string;
  patients: Patient[];
  selectedPatientId: string;
  onSelectPatient: (patient: Patient) => void;
  label?: string;
  placeholder?: string;
  required?: boolean;
  onAddNewPatient?: () => void;
  className?: string;
  compact?: boolean;
}

export const PatientSearchLookup: React.FC<PatientSearchLookupProps> = ({
  id = 'patient-search-lookup',
  patients,
  selectedPatientId,
  onSelectPatient,
  label = 'Patient Name',
  placeholder = 'Search by Patient Name, Reg No, or Phone...',
  required = false,
  onAddNewPatient,
  className = '',
  compact = false
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Selected patient object
  const selectedPatient = useMemo(() => {
    return patients.find((p) => p.id === selectedPatientId) || null;
  }, [patients, selectedPatientId]);

  // Filtered patients based on query
  const filteredPatients = useMemo(() => {
    if (!searchQuery.trim()) return patients;
    const q = searchQuery.toLowerCase().trim();
    return patients.filter((p) => {
      const matchName = p.name.toLowerCase().includes(q);
      const matchReg = p.regNo.toLowerCase().includes(q);
      const matchPhone = p.contact.toLowerCase().includes(q);
      const matchEmail = (p.email || '').toLowerCase().includes(q);
      const matchComplaint = (p.chiefComplaints || '').toLowerCase().includes(q);
      return matchName || matchReg || matchPhone || matchEmail || matchComplaint;
    });
  }, [patients, searchQuery]);

  // Click outside to close
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (patient: Patient) => {
    onSelectPatient(patient);
    setIsOpen(false);
    setSearchQuery('');
  };

  const handleOpenDropdown = () => {
    setIsOpen(true);
    setTimeout(() => {
      inputRef.current?.focus();
    }, 50);
  };

  // Get initials for avatar
  const getInitials = (name: string) => {
    if (!name) return 'PT';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
  };

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      {label && (
        <label className="block text-xs font-bold text-slate-700 mb-1">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}

      {/* Trigger Box / Display */}
      {!isOpen && selectedPatient ? (
        <div
          id={`${id}-trigger`}
          onClick={handleOpenDropdown}
          className={`flex items-center justify-between bg-white border border-slate-300 hover:border-emerald-500 rounded-xl cursor-pointer transition shadow-xs group ${
            compact ? 'px-3 py-2 text-xs' : 'px-3.5 py-2.5 text-sm'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-800 font-bold text-xs flex items-center justify-center shrink-0">
              {getInitials(selectedPatient.name)}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-bold text-slate-900 group-hover:text-emerald-700 transition truncate">
                  {selectedPatient.name}
                </span>
                <span className="bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold shrink-0">
                  {selectedPatient.regNo}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 truncate">
                {selectedPatient.age}y &bull; {selectedPatient.gender} &bull; {selectedPatient.contact}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 text-slate-400 group-hover:text-slate-600 pl-2 shrink-0">
            <ChevronDown className="w-4 h-4" />
          </div>
        </div>
      ) : (
        <div className="relative">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 absolute left-3 text-slate-400 pointer-events-none" />
            <input
              ref={inputRef}
              id={id}
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (!isOpen) setIsOpen(true);
              }}
              onFocus={() => setIsOpen(true)}
              placeholder={selectedPatient ? `Selected: ${selectedPatient.name} (Type to switch)...` : placeholder}
              className={`w-full pl-9 pr-8 bg-white border border-emerald-500 ring-2 ring-emerald-100 rounded-xl font-medium text-slate-900 text-xs sm:text-sm focus:outline-hidden ${
                compact ? 'py-2' : 'py-2.5'
              }`}
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 text-slate-400 hover:text-slate-600 p-0.5 rounded-full"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <ChevronDown className="w-4 h-4 absolute right-2.5 text-slate-400 pointer-events-none" />
            )}
          </div>
        </div>
      )}

      {/* Floating Dropdown Results */}
      {isOpen && (
        <div className="absolute left-0 right-0 top-full mt-1.5 bg-white rounded-2xl shadow-xl border border-slate-200 z-50 overflow-hidden max-h-72 flex flex-col animate-in fade-in-50 zoom-in-95">
          {/* Header count info */}
          <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-100 flex items-center justify-between text-[11px] font-semibold text-slate-500">
            <span>
              {filteredPatients.length} patient{filteredPatients.length === 1 ? '' : 's'} found
            </span>
            {onAddNewPatient && (
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onAddNewPatient();
                }}
                className="text-emerald-600 hover:text-emerald-700 font-bold flex items-center gap-1"
              >
                <UserPlus className="w-3 h-3" />
                <span>New Patient</span>
              </button>
            )}
          </div>

          {/* List Items */}
          <div className="overflow-y-auto divide-y divide-slate-100 p-1">
            {filteredPatients.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-500">
                <p className="font-semibold text-slate-700">No matching patients found</p>
                <p className="text-[11px] mt-0.5 text-slate-400">Try searching by name, Reg ID, or mobile number</p>
              </div>
            ) : (
              filteredPatients.map((p) => {
                const isSelected = p.id === selectedPatientId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelect(p)}
                    className={`w-full text-left px-3 py-2.5 rounded-xl transition flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'bg-emerald-50 text-emerald-950 font-semibold'
                        : 'hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                          isSelected
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {getInitials(p.name)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                            {p.name}
                          </span>
                          <span className="bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold">
                            {p.regNo}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {p.age}y/{p.gender}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-[11px] text-slate-500 mt-0.5 truncate">
                          <span className="flex items-center gap-1">
                            <Phone className="w-2.5 h-2.5 text-slate-400" />
                            {p.contact}
                          </span>
                          {p.chiefComplaints && (
                            <span className="text-slate-400 truncate">
                              &bull; {p.chiefComplaints}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {isSelected && (
                      <div className="shrink-0 text-emerald-600">
                        <Check className="w-4 h-4" />
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
