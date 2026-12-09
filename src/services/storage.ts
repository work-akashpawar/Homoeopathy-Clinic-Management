import { AppDatabaseSchema, Patient, CaseRecord, InventoryItem, Invoice, Expense, ClinicSettings, Appointment } from '../types';
import { INITIAL_DATABASE, INITIAL_APPOINTMENTS } from '../data/mockData';

const DB_NAME = 'HomeoClinicDatabase_v1';
const DB_STORE = 'clinic_state';
const DB_KEY = 'root_schema';
const LOCAL_STORAGE_FALLBACK_KEY = 'homeo_clinic_state_backup';

// Custom event for reactive state synchronization
export const DATA_CHANGED_EVENT = 'homeo_clinic_data_changed';

export function notifyDataChanged() {
  window.dispatchEvent(new CustomEvent(DATA_CHANGED_EVENT));
}

// Open IndexedDB connection
function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error('IndexedDB not supported in this browser'));
      return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(DB_STORE)) {
        db.createObjectStore(DB_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Load entire database schema from IndexedDB (or fallback to localStorage, or initial mock)
export async function getDatabase(): Promise<AppDatabaseSchema> {
  try {
    const db = await openDB();
    const result = await new Promise<AppDatabaseSchema | undefined>((resolve, reject) => {
      const tx = db.transaction(DB_STORE, 'readonly');
      const store = tx.objectStore(DB_STORE);
      const req = store.get(DB_KEY);
      req.onsuccess = () => resolve(req.result as AppDatabaseSchema | undefined);
      req.onerror = () => reject(req.error);
    });

    if (result && result.patients && result.clinicSettings) {
      if (!Array.isArray(result.appointments)) {
        result.appointments = INITIAL_APPOINTMENTS || [];
      }
      return result;
    }
  } catch (err) {
    console.warn('IndexedDB read failed, trying localStorage fallback:', err);
  }

  // Fallback to localStorage
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_FALLBACK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.patients) {
        if (!Array.isArray(parsed.appointments)) {
          parsed.appointments = INITIAL_APPOINTMENTS || [];
        }
        return parsed as AppDatabaseSchema;
      }
    }
  } catch (err) {
    console.warn('localStorage read failed:', err);
  }

  // First time launch: save and return INITIAL_DATABASE
  await saveDatabase(INITIAL_DATABASE);
  return INITIAL_DATABASE;
}

export const loadDatabase = getDatabase;

// Save complete database schema to IndexedDB and localStorage
export async function saveDatabase(data: AppDatabaseSchema): Promise<void> {
  const payload: AppDatabaseSchema = {
    ...data,
    timestamp: new Date().toISOString()
  };

  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(DB_STORE, 'readwrite');
      const store = tx.objectStore(DB_STORE);
      const req = store.put(payload, DB_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn('IndexedDB write failed:', err);
  }

  try {
    localStorage.setItem(LOCAL_STORAGE_FALLBACK_KEY, JSON.stringify(payload));
  } catch (err) {
    console.warn('localStorage write failed:', err);
  }
}

// Specific entity updates
export async function savePatients(patients: Patient[]): Promise<void> {
  const db = await getDatabase();
  db.patients = patients;
  await saveDatabase(db);
}

export async function saveCases(cases: CaseRecord[]): Promise<void> {
  const db = await getDatabase();
  db.cases = cases;
  await saveDatabase(db);
}

export async function saveAppointments(appointments: Appointment[]): Promise<void> {
  const db = await getDatabase();
  db.appointments = appointments;
  await saveDatabase(db);
}

export async function saveInventory(inventory: InventoryItem[]): Promise<void> {
  const db = await getDatabase();
  db.inventory = inventory;
  await saveDatabase(db);
}

export async function saveInvoices(invoices: Invoice[]): Promise<void> {
  const db = await getDatabase();
  db.invoices = invoices;
  await saveDatabase(db);
}

export async function saveExpenses(expenses: Expense[]): Promise<void> {
  const db = await getDatabase();
  db.expenses = expenses;
  await saveDatabase(db);
}

export async function saveClinicSettings(settings: ClinicSettings): Promise<void> {
  const db = await getDatabase();
  db.clinicSettings = settings;
  await saveDatabase(db);
}

export const saveSettings = saveClinicSettings;

// Export database as downloadable JSON file
export function exportDatabaseAsJsonFile(db: AppDatabaseSchema): void {
  const dateStr = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const fileName = `HomeoClinic_Backup_${dateStr}.json`;
  const jsonStr = JSON.stringify(db, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const exportDatabaseJson = exportDatabaseAsJsonFile;

// Validate and parse imported JSON schema
export function validateAndParseBackupJson(jsonString: string): AppDatabaseSchema {
  let parsed: any;
  try {
    parsed = JSON.parse(jsonString);
  } catch (e) {
    throw new Error('Invalid JSON format. Please upload a valid JSON backup file.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Backup file is empty or corrupted.');
  }

  if (!Array.isArray(parsed.patients)) {
    throw new Error('Invalid backup file: Missing patients records.');
  }

  return {
    version: parsed.version || '1.0.0',
    timestamp: parsed.timestamp || new Date().toISOString(),
    clinicSettings: parsed.clinicSettings || INITIAL_DATABASE.clinicSettings,
    patients: parsed.patients || [],
    cases: Array.isArray(parsed.cases) ? parsed.cases : [],
    appointments: Array.isArray(parsed.appointments) ? parsed.appointments : [],
    inventory: Array.isArray(parsed.inventory) ? parsed.inventory : [],
    invoices: Array.isArray(parsed.invoices) ? parsed.invoices : [],
    expenses: Array.isArray(parsed.expenses) ? parsed.expenses : []
  };
}

export async function importDatabaseJson(jsonString: string): Promise<AppDatabaseSchema> {
  const validated = validateAndParseBackupJson(jsonString);
  await saveDatabase(validated);
  return validated;
}

// Reset database to initial state with confirmation
export async function resetDatabaseToDefaults(): Promise<AppDatabaseSchema> {
  await saveDatabase(INITIAL_DATABASE);
  return INITIAL_DATABASE;
}

export const clearAndResetDatabase = resetDatabaseToDefaults;
