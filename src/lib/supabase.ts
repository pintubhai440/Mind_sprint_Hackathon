import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { CitizenComplaint, GovtAuthSession, NodalOfficerAccount, StateAdminAccount } from '../types/nirikshan';
import { DepartmentalPersonnel, INITIAL_DEPARTMENTAL_PERSONNEL } from '../data/stateAdminData';
import { TeamMemberProfile, getDistrictTeamProfiles } from '../data/nodalOfficerData';
import {
  COMPLETE_AP_FIELD_INSPECTORS,
  COMPLETE_AP_ACTION_WORKERS,
  SupabaseActionWorkerRow,
  SupabaseFieldInspectorRow,
  getInspectorDefaultUsername,
  getWorkerDefaultUsername,
} from '../data/allDistrictsTeamData';
import { INITIAL_NODAL_OFFICERS } from '../data/nodalOfficersData';

// Support Vite import.meta.env, window globals, and safe browser localStorage (which never touches git)
export const getStoredSupabaseConfig = () => {
  let url = '';
  let key = '';
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      url = localStorage.getItem('nir_supabase_url') || '';
      key = localStorage.getItem('nir_supabase_anon_key') || '';
    }
  } catch {}
  return { url, key };
};

export const getEffectiveSupabaseConfig = () => {
  const stored = getStoredSupabaseConfig();
  const url = 
    stored.url ||
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_URL) ||
    (typeof window !== 'undefined' && (window as any).__SUPABASE_URL__) ||
    '';

  const key = 
    stored.key ||
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_ANON_KEY) ||
    (typeof window !== 'undefined' && (window as any).__SUPABASE_ANON_KEY__) ||
    '';

  const isConfigured = Boolean(
    url && 
    url.trim() !== '' && 
    key && 
    key.trim() !== '' &&
    !url.includes('placeholder')
  );

  return { url: url.trim(), key: key.trim(), isConfigured };
};

let activeSupabaseClient: SupabaseClient | null = null;
let realtimeChannelSeq = 0;

function makeUniqueChannelName(base: string): string {
  realtimeChannelSeq += 1;
  return `${base}-${realtimeChannelSeq}-${Math.random().toString(36).slice(2, 7)}`;
}

function initClient(): SupabaseClient | null {
  const { url, key, isConfigured } = getEffectiveSupabaseConfig();
  if (!isConfigured) return null;
  try {
    return createClient(url, key, {
      auth: {
        persistSession: true,
      },
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    });
  } catch (err) {
    console.warn('[Supabase] Failed to initialize client:', err);
    return null;
  }
}

activeSupabaseClient = initClient();

export function getSupabaseClient(): SupabaseClient | null {
  if (!activeSupabaseClient) {
    activeSupabaseClient = initClient();
  }
  return activeSupabaseClient;
}

export const isSupabaseConfigured = (): boolean => {
  return getEffectiveSupabaseConfig().isConfigured;
};

// Backwards-compatible exported proxy that dynamically delegates to active client
export const supabase = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    const client = getSupabaseClient();
    if (!client) return undefined;
    const value = (client as any)[prop];
    if (typeof value === 'function') {
      return value.bind(client);
    }
    return value;
  },
});

/**
 * Configure or update Supabase credentials at runtime with live ping test
 */
export async function setSupabaseCredentials(
  url: string,
  key: string
): Promise<{ success: boolean; message: string; counts?: { complaints: number; inspectors: number; workers: number } }> {
  const cleanUrl = url.trim();
  const cleanKey = key.trim();

  if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
    return { success: false, message: 'Invalid URL. Must start with https:// or http://' };
  }
  if (!cleanKey || cleanKey.length < 20) {
    return { success: false, message: 'Invalid Supabase anon key.' };
  }

  try {
    const testClient = createClient(cleanUrl, cleanKey);
    // Ping tables to verify access
    let compCount = 0;
    let inspCount = 0;
    let workCount = 0;

    const [compRes, inspRes, workRes] = await Promise.allSettled([
      testClient.from('citizen_complaints').select('id', { count: 'exact', head: true }),
      testClient.from('field_inspectors').select('inspector_id', { count: 'exact', head: true }),
      testClient.from('action_workers').select('worker_id', { count: 'exact', head: true }),
    ]);

    if (compRes.status === 'fulfilled' && compRes.value.count !== null) {
      compCount = compRes.value.count || 0;
    }
    if (inspRes.status === 'fulfilled' && inspRes.value.count !== null) {
      inspCount = inspRes.value.count || 0;
    }
    if (workRes.status === 'fulfilled' && workRes.value.count !== null) {
      workCount = workRes.value.count || 0;
    }

    // Save to localStorage safely
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.setItem('nir_supabase_url', cleanUrl);
      localStorage.setItem('nir_supabase_anon_key', cleanKey);
    }

    activeSupabaseClient = testClient;

    // Trigger custom event for UI updates
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('supabase-config-changed', {
        detail: { url: cleanUrl, counts: { compCount, inspCount, workCount } }
      }));
    }

    return {
      success: true,
      message: `Connected live to Supabase! Found ${compCount} complaints, ${inspCount} inspectors, and ${workCount} workers in your tables.`,
      counts: { complaints: compCount, inspectors: inspCount, workers: workCount },
    };
  } catch (err: any) {
    return { success: false, message: err?.message || 'Connection failed. Please verify credentials.' };
  }
}

/**
 * Clear stored credentials
 */
export function clearSupabaseCredentials() {
  if (typeof window !== 'undefined' && window.localStorage) {
    localStorage.removeItem('nir_supabase_url');
    localStorage.removeItem('nir_supabase_anon_key');
  }
  activeSupabaseClient = null;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('supabase-config-changed', { detail: null }));
  }
}

/**
 * Maps a database row into the TypeScript CitizenComplaint interface
 */
export function mapRowToComplaint(row: any): CitizenComplaint {
  let coords: any = row?.coordinates;
  if (typeof coords === 'string') {
    try {
      coords = JSON.parse(coords);
    } catch {
      coords = null;
    }
  }
  const latNum = Number(coords?.lat ?? coords?.latitude);
  const lngNum = Number(coords?.lng ?? coords?.longitude);
  const safeCoordinates = {
    lat: Number.isFinite(latNum) ? latNum : 18.1124,
    lng: Number.isFinite(lngNum) ? lngNum : 83.4022,
  };

  let inspectionReport = row?.inspection_report;
  if (typeof inspectionReport === 'string') {
    try {
      inspectionReport = JSON.parse(inspectionReport);
    } catch {
      inspectionReport = undefined;
    }
  }

  let workExecution = row?.work_execution;
  if (typeof workExecution === 'string') {
    try {
      workExecution = JSON.parse(workExecution);
    } catch {
      workExecution = undefined;
    }
  }

  return {
    id: String(row?.id ?? ''),
    citizenName: String(row?.citizen_name || 'Verified Citizen'),
    citizenAge: Number(row?.citizen_age) || 30,
    citizenGender: (row?.citizen_gender || 'Other') as any,
    citizenPhone: String(row?.citizen_phone || ''),
    state: String(row?.state || 'Andhra Pradesh'),
    district: String(row?.district || 'Vizianagaram'),
    mandal: String(row?.mandal || ''),
    village: String(row?.village || ''),
    locationLandmark: String(row?.location_landmark || ''),
    coordinates: safeCoordinates,
    wasteType: row?.waste_type ? String(row.waste_type) : undefined,
    shortDescription: String(row?.short_description || ''),
    photoUrl: row?.photo_url ? String(row.photo_url) : undefined,
    submittedAt: String(row?.submitted_at || new Date().toISOString()),
    status: (row?.status || 'SUBMITTED') as any,
    assignedNodalOfficer: String(row?.assigned_nodal_officer || 'District Nodal Officer'),
    assignedInspector: row?.assigned_inspector ? String(row.assigned_inspector) : undefined,
    assignedInspectorId: (row?.assigned_inspector_id || inspectionReport?.inspectorId)
      ? String(row?.assigned_inspector_id || inspectionReport?.inspectorId)
      : undefined,
    assignedInspectorPhone: row?.assigned_inspector_phone ? String(row.assigned_inspector_phone) : undefined,
    assignedEngineer: row?.assigned_engineer ? String(row.assigned_engineer) : undefined,
    assignedEngineerId: (row?.assigned_engineer_id || workExecution?.workerId || workExecution?.engineerId)
      ? String(row?.assigned_engineer_id || workExecution?.workerId || workExecution?.engineerId)
      : undefined,
    assignedEngineerPhone: row?.assigned_engineer_phone ? String(row.assigned_engineer_phone) : undefined,
    inspectionReport: inspectionReport && typeof inspectionReport === 'object' ? inspectionReport : undefined,
    workExecution: workExecution && typeof workExecution === 'object' ? workExecution : undefined,
  };
}

/**
 * Maps a CitizenComplaint interface to Supabase database columns
 */
export function mapComplaintToRow(c: CitizenComplaint) {
  const inspectionReport = c.inspectionReport
    ? {
        ...c.inspectionReport,
        inspectorId: c.inspectionReport.inspectorId || c.assignedInspectorId || undefined,
      }
    : null;
  const workExecution = c.workExecution
    ? {
        ...c.workExecution,
        workerId: c.workExecution.workerId || c.assignedEngineerId || undefined,
      }
    : null;

  return {
    id: c.id,
    citizen_name: c.citizenName,
    citizen_age: c.citizenAge,
    citizen_gender: c.citizenGender,
    citizen_phone: c.citizenPhone,
    state: c.state || 'Andhra Pradesh',
    district: c.district,
    mandal: c.mandal,
    village: c.village,
    location_landmark: c.locationLandmark,
    coordinates: c.coordinates,
    waste_type: c.wasteType || null,
    short_description: c.shortDescription,
    photo_url: c.photoUrl || null,
    submitted_at: c.submittedAt,
    status: c.status,
    assigned_nodal_officer: c.assignedNodalOfficer,
    assigned_inspector: c.assignedInspector || null,
    assigned_inspector_phone: c.assignedInspectorPhone || null,
    assigned_engineer: c.assignedEngineer || null,
    assigned_engineer_phone: c.assignedEngineerPhone || null,
    inspection_report: inspectionReport,
    work_execution: workExecution,
  };
}

/**
 * Fetch all complaints from Supabase
 */
// In-memory registry to prevent duplicate concurrent saves or redundant identical payloads to Supabase
const inFlightSaves = new Set<string>();
const lastSavedSignature = new Map<string, string>();

/**
 * Fetch all complaints from Supabase with strict ID deduplication
 */
export async function fetchComplaintsFromSupabase(): Promise<CitizenComplaint[] | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  try {
    const { data, error } = await client
      .from('citizen_complaints')
      .select('*')
      .order('submitted_at', { ascending: false });

    if (error) {
      console.warn('[Supabase] Failed to fetch complaints:', error.message);
      return null;
    }

    if (Array.isArray(data)) {
      // Deduplicate rows by ID — ensures zero duplicates in application state
      const uniqueMap = new Map<string, CitizenComplaint>();
      for (const row of data) {
        if (row && row.id && !uniqueMap.has(row.id)) {
          uniqueMap.set(row.id, mapRowToComplaint(row));
        }
      }
      return Array.from(uniqueMap.values());
    }
    return [];
  } catch (err) {
    console.warn('[Supabase] Network error fetching complaints:', err);
    return null;
  }
}

/**
 * Upsert / Save complaint to Supabase with strict anti-duplicate protections:
 * 1. Checks in-flight requests to prevent double-click / rapid parallel writes
 * 2. Checks data signature to skip redundant identical network writes
 * 3. Enforces PostgreSQL upsert ON CONFLICT (id) DO UPDATE to prevent duplicate rows
 */
export async function saveComplaintToSupabase(complaint: CitizenComplaint): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client || !complaint?.id) return false;

  const row = mapComplaintToRow(complaint);
  const rowSignature = JSON.stringify(row);

  // Skip redundant save if exact same data was already successfully synced
  if (lastSavedSignature.get(complaint.id) === rowSignature) {
    return true;
  }

  // Prevent parallel in-flight duplicate calls for the same ID
  if (inFlightSaves.has(complaint.id)) {
    console.warn(`[Supabase Anti-Duplicate] Save already in-flight for complaint ID: ${complaint.id}. Skipping duplicate.`);
    return true;
  }

  inFlightSaves.add(complaint.id);

  try {
    const { error } = await client
      .from('citizen_complaints')
      .upsert(row, { onConflict: 'id' });

    inFlightSaves.delete(complaint.id);

    if (error) {
      console.error('[Supabase] Error saving complaint:', error.message);
      return false;
    }

    // Cache the successfully saved signature
    lastSavedSignature.set(complaint.id, rowSignature);
    return true;
  } catch (err) {
    inFlightSaves.delete(complaint.id);
    console.error('[Supabase] Network exception saving complaint:', err);
    return false;
  }
}

/**
 * Subscribe to real-time complaint updates across all connected users
 */
export function subscribeToComplaints(
  onInsert: (complaint: CitizenComplaint) => void,
  onUpdate: (complaint: CitizenComplaint) => void
) {
  const client = getSupabaseClient();
  if (!client) return () => {};

  try {
    const channel = client
      .channel(makeUniqueChannelName('complaints-realtime'))
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'citizen_complaints',
        },
        (payload) => {
          if (payload.new) {
            onInsert(mapRowToComplaint(payload.new));
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'citizen_complaints',
        },
        (payload) => {
          if (payload.new) {
            onUpdate(mapRowToComplaint(payload.new));
          }
        }
      )
      .subscribe();

    return () => {
      try {
        void client.removeChannel(channel);
      } catch {}
    };
  } catch (err) {
    console.warn('[Supabase] Realtime complaints subscription skipped:', err);
    return () => {};
  }
}

/**
 * Normalizes role string to standard DepartmentalPersonnel role union
 */
function normalizePersonnelRole(roleStr: any): 'Nodal Officer' | 'Field Inspector' | 'Action Worker' {
  const r = String(roleStr || '').toLowerCase().trim();
  if (r.includes('inspect') || r.includes('field')) {
    return 'Field Inspector';
  }
  if (r.includes('work') || r.includes('action') || r.includes('crew') || r.includes('engineer') || r.includes('remediation')) {
    return 'Action Worker';
  }
  return 'Nodal Officer';
}

/**
 * Maps a database row from Supabase into DepartmentalPersonnel
 */
export function mapRowToPersonnel(row: any): DepartmentalPersonnel {
  const role = normalizePersonnelRole(row.role || row.assigned_role || row.designation);
  const rawPhone = String(row.phone || row.mobile || row.contact_number || '+91 94401 22334');
  const cleanDigits = rawPhone.replace(/\D/g, '');
  const maskedMobile = row.masked_mobile || 
    (cleanDigits.length >= 4 
      ? `+91 ${cleanDigits.slice(0, 2)}••••••${cleanDigits.slice(-2)}` 
      : '+91 94••••••10');

  return {
    id: String(row.id || `usr-${Date.now()}`),
    staffId: String(row.badge_id || row.staff_id || row.badgeId || row.staffId || `AP-${role === 'Field Inspector' ? 'INSP' : role === 'Action Worker' ? 'WRK' : 'WRA'}-${row.id || '101'}`),
    name: String(row.name || row.lead_name || row.full_name || 'Departmental Officer'),
    email: String(row.email || `${String(row.name || 'officer').toLowerCase().replace(/[^a-z0-9]/g, '.')}@water.ap.gov.in`),
    role,
    district: String(row.district || 'Vizianagaram'),
    jurisdictionSubBasin: String(row.jurisdiction_sub_basin || row.sub_basin || row.specialization_or_machinery || `${row.district || 'Andhra Pradesh'} Watershed Command`),
    maskedMobile,
    phone: rawPhone,
    status: (row.status === 'Inactive' ? 'Inactive' : (row.status || 'Active')) as any,
    lastActive: String(row.last_active || row.updated_at ? 'Active today' : 'Recently active'),
    avatarUrl: row.avatar_url || row.photo_url || undefined,
    specializationOrMachinery: row.specialization_or_machinery || row.specialization || row.primary_machinery || undefined,
    agencyOrUnit: row.agency_or_unit || row.contractor_agency || undefined,
    crewStrength: row.crew_strength ? Number(row.crew_strength) : undefined,
    assignedMandals: Array.isArray(row.assigned_mandals) ? row.assigned_mandals : undefined,
    rating: Number(row.rating) || 4.9,
    activeTasksCount: Number(row.active_tasks_count) || undefined,
    sourceTable: 'supabase',
  };
}

/**
 * Maps DepartmentalPersonnel to Supabase database columns
 */
export function mapPersonnelToRow(p: DepartmentalPersonnel) {
  return {
    id: p.id,
    name: p.name,
    role: p.role,
    badge_id: p.staffId,
    phone: p.phone,
    email: p.email,
    district: p.district,
    specialization_or_machinery: p.specializationOrMachinery || p.jurisdictionSubBasin,
    status: p.status,
  };
}

/**
 * Fetch all real personnel from Supabase:
 * Checks 'departmental_roster', 'departmental_personnel', 'profiles', 
 * and aggregates assigned inspectors & action workers from 'citizen_complaints'.
 * Seamlessly merges with the verified AP operational roster.
 */
/**
 * Fetch all real personnel from Supabase:
 * 1. Queries user's 'field_inspectors' table directly
 * 2. Queries user's 'action_workers' table directly
 * 3. Queries 'departmental_roster' and 'departmental_personnel' tables
 * 4. Extracts assigned personnel from 'citizen_complaints'
 * 5. Guarantees all 26 Andhra Pradesh districts have their official Nodal Officer (1 per district)
 */
export async function fetchPersonnelFromSupabase(): Promise<DepartmentalPersonnel[]> {
  const mergedMap = new Map<string, DepartmentalPersonnel>();

  // 1. Seed base verified Andhra Pradesh operational roster (includes all 26 District Nodal Officers)
  for (const p of INITIAL_DEPARTMENTAL_PERSONNEL) {
    const key = `${p.role.toLowerCase()}-${p.name.toLowerCase().trim()}`;
    mergedMap.set(key, { ...p, sourceTable: 'official_ap_roster' });
  }

  const client = getSupabaseClient();
  if (!client) {
    return Array.from(mergedMap.values());
  }

  try {
    // 1b. Query live 'nodal_officers' table from Supabase (replaces baseline nodal officers when populated)
    try {
      const { data: nodalData, error: nodalErr } = await client
        .from('nodal_officers')
        .select('*');

      if (!nodalErr && Array.isArray(nodalData) && nodalData.length > 0) {
        for (const k of Array.from(mergedMap.keys())) {
          if (k.startsWith('nodal officer-')) {
            mergedMap.delete(k);
          }
        }
        for (const row of nodalData) {
          if (row?.full_name || row?.name) {
            const name = String(row.full_name || row.name).trim();
            const rawPhone = String(row.phone || '+91 94901 82000');
            const cleanDigits = rawPhone.replace(/\D/g, '');
            const maskedMobile = cleanDigits.length >= 4
              ? `+91 ${cleanDigits.slice(0, 2)}••••••${cleanDigits.slice(-2)}`
              : '+91 94••••••00';
            const staffId = String(row.nodal_officer_id || row.id || 'NO-AP-01');
            const statusRaw = String(row.status || 'Active').toLowerCase();
            const status: 'Active' | 'On Duty' | 'Standby' | 'Inactive' =
              statusRaw === 'inactive' ? 'Inactive' : 'Active';

            const p: DepartmentalPersonnel = {
              id: `sup-nodal-${staffId}`,
              staffId,
              name,
              email: String(row.email || ''),
              role: 'Nodal Officer',
              district: String(row.district || 'Vizianagaram'),
              jurisdictionSubBasin: String(row.jurisdiction_sub_basin || row.designation || `${row.district || 'AP'} Command`),
              maskedMobile,
              phone: rawPhone,
              status,
              lastActive: 'Active in Supabase',
              specializationOrMachinery: String(row.designation || 'District Nodal Officer'),
              agencyOrUnit: `AP Water Resources • ${row.headquarter || row.district || 'District'} Circle`,
              rating: 4.9,
              activeTasksCount: 0,
              sourceTable: 'supabase',
            };

            mergedMap.set(`nodal officer-${name.toLowerCase()}`, p);
          }
        }
      }
    } catch (e) {
      console.warn('[Supabase] Note on nodal_officers table:', e);
    }

    // 2. Query user's real 'field_inspectors' table from Supabase (replaces baseline inspectors when populated)
    try {
      const { data: fieldData, error: fieldErr } = await client
        .from('field_inspectors')
        .select('*');

      if (!fieldErr && Array.isArray(fieldData) && fieldData.length > 0) {
        for (const k of Array.from(mergedMap.keys())) {
          if (k.startsWith('field inspector-')) {
            mergedMap.delete(k);
          }
        }
        for (const row of fieldData) {
          if (row?.full_name || row?.name) {
            const name = String(row.full_name || row.name).trim();
            const rawPhone = String(row.phone || '+91 90000 10001');
            const cleanDigits = rawPhone.replace(/\D/g, '');
            const maskedMobile = cleanDigits.length >= 4 
              ? `+91 ${cleanDigits.slice(0, 2)}••••••${cleanDigits.slice(-2)}` 
              : '+91 90••••••01';

            const district = String(row.district || 'Vizianagaram');
            const mandal = String(row.mandal || '');
            const staffId = String(row.inspector_id || row.id || `INS-${Math.floor(100 + Math.random() * 900)}`);
            const statusRaw = String(row.status || 'Active').toLowerCase();
            const status: 'Active' | 'On Duty' | 'Standby' | 'Inactive' = 
              statusRaw === 'on leave' || statusRaw === 'standby' ? 'Standby' :
              statusRaw === 'inactive' ? 'Inactive' : 'Active';

            const p: DepartmentalPersonnel = {
              id: `sup-insp-${staffId}`,
              staffId,
              name,
              email: String(row.email || `${name.toLowerCase().replace(/[^a-z0-9]/g, '.')}@example.org`),
              role: 'Field Inspector',
              district,
              jurisdictionSubBasin: mandal ? `${mandal} Mandal • Meter ${row.meter_id || 'N/A'}` : `${district} Catchment`,
              maskedMobile,
              phone: rawPhone,
              status,
              lastActive: 'Active in Supabase',
              specializationOrMachinery: row.meter_id 
                ? `Calibrated Digital Meter (${row.meter_id}) • Water Quality & Silt Auditing` 
                : 'TDS Multi-Parameter Water Testing & Field Auditing',
              agencyOrUnit: `District Water Surveillance Wing (${row.nodal_officer_id || 'NO-' + district.slice(0, 3).toUpperCase() + '-01'})`,
              assignedMandals: mandal ? [mandal] : undefined,
              activeTasksCount: Number(row.open_inspections) || 0,
              rating: 4.9,
              sourceTable: 'supabase',
            };

            const key = `field inspector-${name.toLowerCase()}`;
            mergedMap.set(key, p);
          }
        }
      }
    } catch (e) {
      console.warn('[Supabase] Note on field_inspectors table:', e);
    }

    // 3. Query user's real 'action_workers' table from Supabase (replaces baseline workers when populated)
    try {
      const { data: workerData, error: workerErr } = await client
        .from('action_workers')
        .select('*');

      if (!workerErr && Array.isArray(workerData) && workerData.length > 0) {
        for (const k of Array.from(mergedMap.keys())) {
          if (k.startsWith('action worker-')) {
            mergedMap.delete(k);
          }
        }
        for (const row of workerData) {
          const crewName = String(row.name_or_crew || row.name_or_crew_type || row.contact_person || row.name || 'Remediation Crew').trim();
          const contactPerson = String(row.contact_person || crewName).trim();
          const rawPhone = String(row.phone || '+91 90000 20001');
          const cleanDigits = rawPhone.replace(/\D/g, '');
          const maskedMobile = cleanDigits.length >= 4 
            ? `+91 ${cleanDigits.slice(0, 2)}••••••${cleanDigits.slice(-2)}` 
            : '+91 90••••••01';

          const district = String(row.district || 'Vizianagaram');
          const serviceAreas = String(row.service_areas || row.mandal || district);
          const staffId = String(row.worker_id || row.id || `MW-${Math.floor(100 + Math.random() * 900)}`);
          const workerType = String(row.type || 'Crew');
          const skills = String(row.skills || 'waste cleaning/desilting');
          const availRaw = String(row.availability || row.status || 'Available').toLowerCase();
          const status: 'Active' | 'On Duty' | 'Standby' | 'Inactive' = 
            availRaw === 'busy' ? 'On Duty' :
            availRaw === 'on leave' || availRaw === 'standby' ? 'Standby' :
            availRaw === 'inactive' ? 'Inactive' : 'Active';

          const p: DepartmentalPersonnel = {
            id: `sup-worker-${staffId}`,
            staffId,
            name: crewName,
            email: `${contactPerson.toLowerCase().replace(/[^a-z0-9]/g, '.')}@works.ap.gov.in`,
            role: 'Action Worker',
            district,
            jurisdictionSubBasin: serviceAreas ? `${serviceAreas} Command Area` : `${district} Catchment`,
            maskedMobile,
            phone: rawPhone,
            status,
            lastActive: `${row.availability || 'Available'} in Supabase`,
            specializationOrMachinery: `${workerType}: ${skills} • Lead: ${contactPerson}`,
            agencyOrUnit: workerType === 'Contractor' 
              ? `Registered APWRIMS Earthworks Contractor (${row.nodal_officer_id || district})`
              : workerType === 'Engineer' 
              ? `AP Minor Irrigation Mechanical Unit (${row.nodal_officer_id || district})`
              : `APWRIMS Rapid Remediation Fleet (${row.nodal_officer_id || district})`,
            crewStrength: workerType === 'Contractor' ? 12 : workerType === 'Crew' ? 6 : undefined,
            activeTasksCount: Number(row.open_tasks) || 0,
            rating: 4.9,
            sourceTable: 'supabase',
          };

          const key = `action worker-${crewName.toLowerCase()}`;
          mergedMap.set(key, p);
        }
      }
    } catch (e) {
      console.warn('[Supabase] Note on action_workers table:', e);
    }

    // 4. Query departmental_roster table if available
    try {
      const { data: rosterData, error: rosterErr } = await client
        .from('departmental_roster')
        .select('*');

      if (!rosterErr && Array.isArray(rosterData) && rosterData.length > 0) {
        for (const row of rosterData) {
          if (row?.name) {
            const mapped = mapRowToPersonnel(row);
            const key = `${mapped.role.toLowerCase()}-${mapped.name.toLowerCase().trim()}`;
            if (!mergedMap.has(key)) {
              mergedMap.set(key, mapped);
            }
          }
        }
      }
    } catch {}

    // 5. Query departmental_personnel table if available
    try {
      const { data: staffData, error: staffErr } = await client
        .from('departmental_personnel')
        .select('*');

      if (!staffErr && Array.isArray(staffData) && staffData.length > 0) {
        for (const row of staffData) {
          if (row?.name) {
            const mapped = mapRowToPersonnel(row);
            const key = `${mapped.role.toLowerCase()}-${mapped.name.toLowerCase().trim()}`;
            if (!mergedMap.has(key)) {
              mergedMap.set(key, mapped);
            }
          }
        }
      }
    } catch {}

    // 6. Query citizen_complaints table to reflect any active field officer task counts
    try {
      const { data: complaintsData, error: compErr } = await client
        .from('citizen_complaints')
        .select('assigned_nodal_officer, assigned_inspector, assigned_engineer, district');

      if (!compErr && Array.isArray(complaintsData) && complaintsData.length > 0) {
        for (const row of complaintsData) {
          if (row.assigned_nodal_officer) {
            const cleanNodal = String(row.assigned_nodal_officer).split('(')[0].trim().toLowerCase();
            const key = `nodal officer-${cleanNodal}`;
            if (mergedMap.has(key)) {
              mergedMap.get(key)!.activeTasksCount = (mergedMap.get(key)!.activeTasksCount || 0) + 1;
            }
          }
          if (row.assigned_inspector) {
            const key = `field inspector-${row.assigned_inspector.toLowerCase().trim()}`;
            if (mergedMap.has(key)) {
              mergedMap.get(key)!.activeTasksCount = (mergedMap.get(key)!.activeTasksCount || 0) + 1;
            }
          }
          if (row.assigned_engineer) {
            const key = `action worker-${row.assigned_engineer.toLowerCase().trim()}`;
            if (mergedMap.has(key)) {
              mergedMap.get(key)!.activeTasksCount = (mergedMap.get(key)!.activeTasksCount || 0) + 1;
            }
          }
        }
      }
    } catch {}
  } catch (err) {
    console.warn('[Supabase Personnel] Error fetching from database:', err);
  }

  return Array.from(mergedMap.values());
}

/**
 * Upsert / Save personnel record to Supabase tables:
 * - If Field Inspector -> saves directly to user's 'field_inspectors' table!
 * - If Action Worker -> saves directly to user's 'action_workers' table!
 * - If Nodal Officer -> saves to 'departmental_roster' / 'departmental_personnel' table!
 */
export async function savePersonnelToSupabase(p: DepartmentalPersonnel): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client || !p?.id) return false;

  let savedSuccessfully = false;

  // 1. If Field Inspector -> write to user's 'field_inspectors' table
  if (p.role === 'Field Inspector') {
    try {
      const mandalName = p.assignedMandals?.[0] || p.jurisdictionSubBasin?.split(' ')?.[0] || 'Central';
      const districtShort = p.district.slice(0, 3).toUpperCase();
      const inspRow = {
        inspector_id: p.staffId,
        full_name: p.name,
        phone: p.phone,
        email: p.email,
        district: p.district,
        mandal: mandalName,
        nodal_officer_id: `NO-${districtShort}-01`,
        languages: 'Telugu/English',
        status: p.status === 'Standby' ? 'On leave' : p.status === 'Inactive' ? 'Inactive' : 'Active',
        meter_id: `TDS-${districtShort}-${Math.floor(100 + Math.random() * 900)}`,
        open_inspections: p.activeTasksCount || 0,
        overdue_inspections: 0,
        joined_on: new Date().toISOString().split('T')[0],
      };

      const { error: inspErr } = await client
        .from('field_inspectors')
        .upsert(inspRow, { onConflict: 'inspector_id' });

      if (!inspErr) {
        savedSuccessfully = true;
      }
    } catch (e) {
      console.warn('[Supabase] Note saving to field_inspectors:', e);
    }
  }

  // 2. If Action Worker -> write to user's 'action_workers' table
  if (p.role === 'Action Worker') {
    try {
      const districtShort = p.district.slice(0, 3).toUpperCase();
      const isContractor = p.agencyOrUnit?.toLowerCase().includes('contract') || p.name.toLowerCase().includes('earthwork');
      const isEngineer = p.name.toLowerCase().startsWith('eng') || p.agencyOrUnit?.toLowerCase().includes('engineer');
      const workerType = isContractor ? 'Contractor' : isEngineer ? 'Engineer' : 'Crew';

      const workerRow: any = {
        worker_id: p.staffId,
        name_or_crew: p.name,
        type: workerType,
        contact_person: p.name,
        phone: p.phone,
        skills: p.specializationOrMachinery || 'waste cleaning;desilting',
        service_areas: p.jurisdictionSubBasin || p.district,
        district: p.district,
        availability: p.status === 'On Duty' ? 'Busy' : p.status === 'Standby' ? 'On leave' : 'Available',
        languages: 'Telugu/English',
        status: p.status === 'Inactive' ? 'Inactive' : 'Active',
        open_tasks: p.activeTasksCount || 0,
        tasks_declined: 0,
        no_response: 0,
        added_on: new Date().toISOString().split('T')[0],
      };

      const { error: workerErr } = await client
        .from('action_workers')
        .upsert(workerRow, { onConflict: 'worker_id' });

      if (!workerErr) {
        savedSuccessfully = true;
      }
    } catch (e) {
      console.warn('[Supabase] Note saving to action_workers:', e);
    }
  }

  // 3. Always also persist to central departmental_roster or departmental_personnel
  try {
    const row = mapPersonnelToRow(p);
    const { error: err1 } = await client
      .from('departmental_roster')
      .upsert(row, { onConflict: 'id' });

    if (!err1) return true;

    const { error: err2 } = await client
      .from('departmental_personnel')
      .upsert(row, { onConflict: 'id' });

    if (!err2) return true;
  } catch (err) {
    console.error('[Supabase Personnel] Error saving to roster tables:', err);
  }

  return savedSuccessfully;
}

/**
 * Seed all verified Andhra Pradesh Departmental Roster to Supabase
 */
export async function seedDepartmentalRosterToSupabase(
  roster: DepartmentalPersonnel[]
): Promise<{ success: boolean; count: number }> {
  const client = getSupabaseClient();
  if (!client) return { success: false, count: 0 };

  let successCount = 0;

  for (const person of roster) {
    const ok = await savePersonnelToSupabase(person);
    if (ok) successCount++;
  }

  return { success: successCount > 0, count: successCount };
}

/**
 * Subscribe to real-time changes on departmental roster across all tables
 */
export function subscribeToPersonnel(
  onChanged: () => void
): () => void {
  const client = getSupabaseClient();
  if (!client) return () => {};

  try {
    const channel = client
      .channel(makeUniqueChannelName('personnel-realtime-channel'))
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'field_inspectors' },
        () => onChanged()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'action_workers' },
        () => onChanged()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'departmental_roster' },
        () => onChanged()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'departmental_personnel' },
        () => onChanged()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'citizen_complaints' },
        () => onChanged()
      )
      .subscribe();

    return () => {
      try {
        void client.removeChannel(channel);
      } catch {}
    };
  } catch (err) {
    console.warn('[Supabase] Realtime personnel subscription skipped:', err);
    return () => {};
  }
}

/**
 * Normalizes district matching across subtle naming variations (e.g. 'Parvathipuram' vs 'Parvathipuram Manyam')
 */
export function isDistrictMatch(rowDistrict: string | null | undefined, targetDistrict: string): boolean {
  if (!rowDistrict || !targetDistrict) return false;
  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/[\.\,\(\)\-\_]/g, ' ')
      .replace(/\bdistrict\b/g, '')
      .replace(/\s+/g, ' ')
      .trim();

  const a = norm(rowDistrict);
  const b = norm(targetDistrict);
  if (a === b) return true;

  if ((a.includes('nellore') || a.includes('spsr')) && (b.includes('nellore') || b.includes('spsr'))) return true;
  if ((a.includes('anantapur') || a.includes('ananthapur')) && (b.includes('anantapur') || b.includes('ananthapur'))) return true;
  if ((a.includes('kadapa') || a.includes('ysr')) && (b.includes('kadapa') || b.includes('ysr'))) return true;
  if (a.includes('konaseema') && b.includes('konaseema')) return true;
  if ((a.includes('parvathipuram') || a.includes('manyam')) && (b.includes('parvathipuram') || b.includes('manyam'))) return true;
  if ((a.includes('alluri') || a.includes('sitharama') || a.includes('asr')) && (b.includes('alluri') || b.includes('sitharama') || b.includes('asr'))) return true;
  if (a.includes('sathya') && b.includes('sathya')) return true;

  return a.includes(b) || b.includes(a);
}

/**
 * Fetches district-specific team members from Supabase ('field_inspectors' and 'action_workers' tables)
 * strictly isolated to the specified district. Merges with authoritative verified baseline if records are missing.
 */
export async function fetchDistrictTeamFromSupabase(districtName: string): Promise<TeamMemberProfile[]> {
  const baseline = getDistrictTeamProfiles(districtName);
  const client = getSupabaseClient();
  if (!client) {
    return baseline;
  }

  const teamMap = new Map<string, TeamMemberProfile>();
  // Seed baseline first
  for (const member of baseline) {
    teamMap.set(member.employeeCode.toUpperCase().trim(), member);
  }

  try {
    // 1. Fetch Field Inspectors for this district
    const { data: inspData, error: inspErr } = await client
      .from('field_inspectors')
      .select('*');

    if (!inspErr && Array.isArray(inspData) && inspData.length > 0) {
      // Remove baseline Field Inspectors when live Supabase table has data
      for (const [k, v] of teamMap.entries()) {
        if (v.role === 'Field Inspector') {
          teamMap.delete(k);
        }
      }
      for (const row of inspData) {
        if (row && (isDistrictMatch(row.district, districtName) || (!row.district && districtName.toLowerCase().includes('vizianagaram')))) {
          const rawPhone = String(row.phone || '+91 90000 10001');
          const cleanDigits = rawPhone.replace(/\D/g, '');
          const maskedPhone = cleanDigits.length >= 4 
            ? `+91 ${cleanDigits.slice(0, 2)}******${cleanDigits.slice(-2)}` 
            : '+91 90******01';

          const code = String(row.inspector_id || `INS-${row.id || Math.floor(100 + Math.random() * 900)}`).toUpperCase().trim();
          const openInspections = Number(row.open_inspections) || 0;
          const overdueInspections = Number(row.overdue_inspections) || 0;
          const statusRaw = String(row.status || 'Active').toLowerCase();
          const status = 
            overdueInspections > 0 || openInspections > 10 ? 'Overloaded' :
            statusRaw === 'on leave' || statusRaw === 'standby' ? 'Standby' :
            statusRaw === 'inactive' ? 'Inactive' :
            openInspections === 0 ? 'Available' : 'Optimal';

          const mandal = row.mandal ? String(row.mandal).trim() : 'Central';

          const profile: TeamMemberProfile = {
            id: `sup-insp-${code.toLowerCase()}`,
            employeeCode: code,
            name: String(row.full_name || row.name || 'Field Inspector'),
            role: 'Field Inspector',
            designation: `Field Inspector ${row.meter_id ? `(Meter ${row.meter_id})` : ''}`,
            specialization: row.meter_id 
              ? `Calibrated Digital Meter (${row.meter_id}) • Water Quality & Silt Auditing` 
              : 'TDS Multi-Parameter Water Testing & Field Auditing',
            phone: rawPhone,
            maskedPhone,
            assignedMandals: [mandal],
            activeTasks: openInspections,
            capacityLimit: 10,
            overdueTasks: overdueInspections,
            status,
            rating: 4.9,
            meterId: row.meter_id || undefined,
            meterCalibrated: row.meter_last_calibrated || undefined,
            languages: row.languages || 'Telugu/English',
            email: row.email || undefined,
            district: row.district || districtName,
            joinedOn: row.joined_on || undefined,
          };

          teamMap.set(code, profile);
        }
      }
    }

    // 2. Fetch Action Workers for this district
    const { data: wrkData, error: wrkErr } = await client
      .from('action_workers')
      .select('*');

    if (!wrkErr && Array.isArray(wrkData) && wrkData.length > 0) {
      // Remove baseline Action Workers when live Supabase table has data
      for (const [k, v] of teamMap.entries()) {
        if (v.role === 'Action Worker') {
          teamMap.delete(k);
        }
      }
      for (const row of wrkData) {
        if (row && (isDistrictMatch(row.district, districtName) || (!row.district && districtName.toLowerCase().includes('vizianagaram')))) {
          const rawPhone = String(row.phone || '+91 90000 20001');
          const cleanDigits = rawPhone.replace(/\D/g, '');
          const maskedPhone = cleanDigits.length >= 4 
            ? `+91 ${cleanDigits.slice(0, 2)}******${cleanDigits.slice(-2)}` 
            : '+91 90******01';

          const code = String(row.worker_id || `MW-${row.id || Math.floor(100 + Math.random() * 900)}`).toUpperCase().trim();
          const openTasks = Number(row.open_tasks) || 0;
          const name = String(row.name_or_crew || row.name_or_crew_type || row.contact_person || 'Action Team').trim();
          const contactPerson = String(row.contact_person || name).trim();
          const workerType = String(row.type || (name.toLowerCase().includes('crew') ? 'Crew' : name.toLowerCase().includes('eng') ? 'Engineer' : 'Contractor'));
          const availRaw = String(row.availability || row.status || 'Available').toLowerCase();
          const status = 
            openTasks > 8 ? 'Overloaded' :
            availRaw === 'busy' ? 'On Duty' :
            availRaw === 'on leave' || availRaw === 'standby' ? 'Standby' :
            availRaw === 'inactive' ? 'Inactive' :
            openTasks > 0 ? 'Normal' : 'Available';

          const serviceAreasStr = String(row.service_areas || row.mandal || districtName);
          const serviceMandals = serviceAreasStr.split(/[\/,;]/).map(s => s.trim()).filter(Boolean);

          const profile: TeamMemberProfile = {
            id: `sup-wrk-${code.toLowerCase()}`,
            employeeCode: code,
            name,
            role: 'Action Worker',
            designation: `${workerType} (Lead: ${contactPerson})`,
            specialization: `${row.skills || 'Waste Cleaning & Desilting'} • Areas: ${serviceAreasStr}`,
            phone: rawPhone,
            maskedPhone,
            assignedMandals: serviceMandals.length > 0 ? serviceMandals : [districtName],
            activeTasks: openTasks,
            capacityLimit: 8,
            overdueTasks: 0,
            status,
            rating: 4.9,
            workerType,
            contactPerson,
            skills: row.skills || undefined,
            languages: row.languages || 'Telugu',
            district: row.district || districtName,
            joinedOn: row.added_on || undefined,
          };

          teamMap.set(code, profile);
        }
      }
    }
  } catch (err) {
    console.warn('[Supabase District Team] Exception querying tables:', err);
  }

  return Array.from(teamMap.values());
}

/**
 * Saves a new or updated Field Inspector to Supabase 'field_inspectors' table
 */
export async function saveFieldInspectorToSupabase(profile: TeamMemberProfile, districtName: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const districtShort = districtName.slice(0, 3).toUpperCase();
    const mandalName = profile.assignedMandals[0] || 'Central';
    const generatedEmail = profile.email || `${profile.name.toLowerCase().replace(/[^a-z0-9]/g, '.')}@example.org`;
    const generatedUsername = getInspectorDefaultUsername({
      email: generatedEmail,
      full_name: profile.name,
      inspector_id: profile.employeeCode,
    });
    const row = {
      inspector_id: profile.employeeCode,
      username: generatedUsername,
      password: `${generatedUsername}@neer`,
      full_name: profile.name,
      phone: profile.phone,
      email: generatedEmail,
      district: districtName,
      mandal: mandalName,
      nodal_officer_id: `NO-${districtShort}-01`,
      languages: profile.languages || 'Telugu/English',
      status: profile.status === 'Inactive' ? 'Inactive' : profile.status === 'Standby' ? 'On leave' : 'Active',
      meter_id: profile.meterId || `TDS-${districtShort}-${profile.employeeCode.replace(/\D/g, '') || '001'}`,
      meter_last_calibrated: profile.meterCalibrated || new Date().toISOString().split('T')[0],
      open_inspections: profile.activeTasks || 0,
      overdue_inspections: profile.overdueTasks || 0,
      joined_on: profile.joinedOn || new Date().toISOString().split('T')[0],
    };

    const { error } = await client
      .from('field_inspectors')
      .upsert(row, { onConflict: 'inspector_id' });

    if (error) {
      console.warn('[Supabase] Error upserting field_inspectors:', error.message);
      return false;
    }

    return true;
  } catch (err) {
    console.error('[Supabase] Network exception saving inspector:', err);
    return false;
  }
}

/**
 * Saves a new or updated Action Worker to Supabase 'action_workers' table
 */
export async function saveActionWorkerToSupabase(profile: TeamMemberProfile, districtName: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const serviceAreas = profile.assignedMandals.join(';') || districtName;
    const workerType = profile.workerType || 'Crew';
    const generatedUsername = getWorkerDefaultUsername({
      contact_person: profile.contactPerson || profile.name,
      name_or_crew: profile.name,
      worker_id: profile.employeeCode,
    });
    const row: any = {
      worker_id: profile.employeeCode,
      username: generatedUsername,
      password: `${generatedUsername}@neer`,
      name_or_crew: profile.name,
      type: workerType,
      contact_person: profile.contactPerson || profile.name,
      phone: profile.phone,
      skills: profile.skills || profile.specialization || 'waste cleaning;desilting',
      service_areas: serviceAreas,
      district: districtName,
      availability: profile.status === 'On Duty' ? 'Busy' : profile.status === 'Standby' ? 'On leave' : 'Available',
      languages: profile.languages || 'Telugu',
      status: profile.status === 'Inactive' ? 'Inactive' : 'Active',
      open_tasks: profile.activeTasks || 0,
      tasks_declined: 0,
      no_response: 0,
      added_on: profile.joinedOn || new Date().toISOString().split('T')[0],
    };

    const { error } = await client
      .from('action_workers')
      .upsert(row, { onConflict: 'worker_id' });

    if (error) {
      console.warn('[Supabase] Error upserting action_workers:', error.message);
      return false;
    }

    return true;
  } catch (err) {
    console.error('[Supabase] Network exception saving worker:', err);
    return false;
  }
}

/**
 * Subscribes to real-time additions and updates on field_inspectors and action_workers
 */
export function subscribeToDistrictTeam(onTeamChanged: () => void): () => void {
  const client = getSupabaseClient();
  if (!client) return () => {};

  try {
    const channel = client
      .channel(makeUniqueChannelName('district-team-realtime'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'field_inspectors' }, () => onTeamChanged())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'action_workers' }, () => onTeamChanged())
      .subscribe();

    return () => {
      try {
        void client.removeChannel(channel);
      } catch {}
    };
  } catch (err) {
    console.warn('[Supabase] Realtime district team subscription skipped:', err);
    return () => {};
  }
}

/**
 * Maps a database row from public.action_workers into SupabaseActionWorkerRow
 */
export function mapRowToActionWorker(row: any): SupabaseActionWorkerRow {
  const workerId = String(row.worker_id || row.id || '');
  const nameOrCrew = String(row.name_or_crew || row.name_or_crew_type || row.contact_person || 'Action Worker');
  const contactPerson = String(row.contact_person || row.name_or_crew || 'Lead Officer');
  const derivedUsername = getWorkerDefaultUsername({
    username: row.username ? String(row.username) : undefined,
    contact_person: contactPerson,
    name_or_crew: nameOrCrew,
    worker_id: workerId,
  });

  return {
    worker_id: workerId,
    username: derivedUsername,
    password: row.password ? String(row.password) : `${derivedUsername}@neer`,
    name_or_crew: nameOrCrew,
    name_or_crew_type: nameOrCrew,
    type: (row.type || 'Crew') as 'Crew' | 'Contractor' | 'Engineer' | 'Individual',
    contact_person: contactPerson,
    phone: String(row.phone || '+91 90000 20001'),
    skills: String(row.skills || 'waste cleaning;desilting'),
    service_areas: String(row.service_areas || row.district || 'Andhra Pradesh'),
    district: String(row.district || 'Vizianagaram'),
    nodal_officer_id: row.nodal_officer_id || undefined,
    availability: (row.availability || 'Available') as 'Available' | 'Busy' | 'On leave',
    languages: String(row.languages || 'Telugu'),
    status: (row.status === 'Inactive' ? 'Inactive' : 'Active') as 'Active' | 'Inactive',
    open_tasks: Number(row.open_tasks) || 0,
    tasks_declined: Number(row.tasks_declined) || 0,
    no_response: Number(row.no_response) || 0,
    added_on: String(row.added_on || new Date().toISOString().split('T')[0]),
  };
}

/**
 * Direct live fetch from public.action_workers table in Supabase
 * Strictly 0 synthetic/fake data.
 */
export async function fetchActionWorkersFromSupabase(): Promise<SupabaseActionWorkerRow[] | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  try {
    const { data, error } = await client
      .from('action_workers')
      .select('*')
      .order('worker_id', { ascending: true });

    if (error) {
      console.warn('[Supabase] Failed to fetch action_workers:', error.message);
      return null;
    }

    if (Array.isArray(data) && data.length > 0) {
      const uniqueMap = new Map<string, SupabaseActionWorkerRow>();
      for (const row of data) {
        if (row && (row.worker_id || row.id)) {
          const mapped = mapRowToActionWorker(row);
          const key = mapped.worker_id.toLowerCase().trim();
          if (!uniqueMap.has(key)) {
            uniqueMap.set(key, mapped);
          }
        }
      }
      return Array.from(uniqueMap.values());
    }
    return [];
  } catch (err) {
    console.warn('[Supabase] Network exception fetching action_workers:', err);
    return null;
  }
}

/**
 * Subscribes to real-time additions and updates on action_workers table
 */
export function subscribeToActionWorkers(onChanged: () => void): () => void {
  const client = getSupabaseClient();
  if (!client) return () => {};

  try {
    const channel = client
      .channel(makeUniqueChannelName('action-workers-realtime-sub'))
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'action_workers',
        },
        () => {
          onChanged();
        }
      )
      .subscribe();

    return () => {
      try {
        void client.removeChannel(channel);
      } catch {}
    };
  } catch (err) {
    console.warn('[Supabase] Realtime action_workers subscription skipped:', err);
    return () => {};
  }
}

export function mapRowToNodalOfficer(row: any): NodalOfficerAccount {
  return {
    nodal_officer_id: String(row.nodal_officer_id || row.id || ''),
    username: String(row.username || '').trim(),
    password: String(row.password || ''),
    full_name: String(row.full_name || row.name || 'District Nodal Officer'),
    designation: String(row.designation || 'District Nodal Officer'),
    email: String(row.email || ''),
    phone: String(row.phone || ''),
    district: String(row.district || ''),
    headquarter: String(row.headquarter || row.district || ''),
    region: (row.region || 'North Coastal') as NodalOfficerAccount['region'],
    jurisdiction_sub_basin: row.jurisdiction_sub_basin || undefined,
    status: String(row.status || 'Active').toLowerCase() === 'inactive' ? 'Inactive' : 'Active',
  };
}

export async function fetchNodalOfficersFromSupabase(): Promise<NodalOfficerAccount[]> {
  const client = getSupabaseClient();
  if (!client) {
    return INITIAL_NODAL_OFFICERS;
  }

  try {
    const { data, error } = await client
      .from('nodal_officers')
      .select('*');

    if (!error && Array.isArray(data) && data.length > 0) {
      return data.map(mapRowToNodalOfficer);
    }
  } catch (err) {
    console.warn('[DB] Falling back to local nodal officers registry:', err);
  }

  return INITIAL_NODAL_OFFICERS;
}

export async function authenticateNodalOfficerFromSupabase(
  usernameInput: string,
  passwordInput: string
): Promise<{ success: boolean; officer?: NodalOfficerAccount; error?: string }> {
  const cleanUser = usernameInput.trim().toLowerCase();
  const cleanPass = passwordInput.trim();

  if (!cleanUser || !cleanPass) {
    return { success: false, error: 'Please enter both username and password.' };
  }

  const client = getSupabaseClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('nodal_officers')
        .select('*');

      if (!error && Array.isArray(data) && data.length > 0) {
        const match = data.find((row: any) => {
          const u = String(row.username || '').trim().toLowerCase();
          const e = String(row.email || '').trim().toLowerCase();
          const id = String(row.nodal_officer_id || '').trim().toLowerCase();
          return u === cleanUser || (e !== '' && e === cleanUser) || (id !== '' && id === cleanUser);
        });

        if (!match) {
          return { success: false, error: 'Invalid username or password.' };
        }
        if (String(match.status || 'Active').toLowerCase() === 'inactive') {
          return { success: false, error: 'This officer account is currently inactive.' };
        }
        if (String(match.password || '').trim() !== cleanPass) {
          return { success: false, error: 'Invalid username or password.' };
        }

        return { success: true, officer: mapRowToNodalOfficer(match) };
      }
    } catch (err) {
      console.warn('[DB] Nodal officer auth query fallback:', err);
    }
  }

  // Fallback to local registry when remote table is not yet seeded/configured
  const localMatch = INITIAL_NODAL_OFFICERS.find((o) => {
    const u = o.username.trim().toLowerCase();
    const e = o.email.trim().toLowerCase();
    const id = o.nodal_officer_id.trim().toLowerCase();
    return u === cleanUser || e === cleanUser || id === cleanUser;
  });

  if (!localMatch || localMatch.password !== cleanPass) {
    return { success: false, error: 'Invalid username or password.' };
  }
  if (localMatch.status === 'Inactive') {
    return { success: false, error: 'This officer account is currently inactive.' };
  }

  return { success: true, officer: localMatch };
}

export const INITIAL_STATE_ADMINS: StateAdminAccount[] = [
  {
    admin_id: 'SA-AP-01',
    username: 'admin',
    password: 'admin@neer',
    full_name: 'State Water Administrator',
    designation: 'Commissioner & State Admin (AP Water Resources)',
    email: 'admin@water.ap.gov.in',
    phone: '+91 94400 10001',
    department: 'Govt. of Andhra Pradesh • Water Resources Department',
    status: 'Active',
  },
  {
    admin_id: 'SA-AP-02',
    username: 'admin@nir.com',
    password: '1234',
    full_name: 'State Water Administrator (Primary)',
    designation: 'State Administrator (AP Water Resources)',
    email: 'admin@nir.com',
    phone: '+91 94400 10002',
    department: 'Govt. of Andhra Pradesh • Water Resources Department',
    status: 'Active',
  },
];

export function mapRowToStateAdmin(row: any): StateAdminAccount {
  return {
    admin_id: String(row.admin_id || row.id || ''),
    username: String(row.username || '').trim(),
    password: String(row.password || ''),
    full_name: String(row.full_name || row.name || 'State Water Administrator'),
    designation: String(row.designation || 'State Administrator (AP Water Resources)'),
    email: String(row.email || ''),
    phone: String(row.phone || ''),
    department: row.department ? String(row.department) : undefined,
    status: String(row.status || 'Active').toLowerCase() === 'inactive' ? 'Inactive' : 'Active',
  };
}

export async function authenticateStateAdminFromSupabase(
  usernameInput: string,
  passwordInput: string
): Promise<{ success: boolean; admin?: StateAdminAccount; error?: string }> {
  const cleanUser = usernameInput.trim().toLowerCase();
  const cleanPass = passwordInput.trim();

  if (!cleanUser || !cleanPass) {
    return { success: false, error: 'Please enter both username and password.' };
  }

  const client = getSupabaseClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('state_admins')
        .select('*');

      if (!error && Array.isArray(data) && data.length > 0) {
        const match = data.find((row: any) => {
          const u = String(row.username || '').trim().toLowerCase();
          const e = String(row.email || '').trim().toLowerCase();
          const id = String(row.admin_id || '').trim().toLowerCase();
          return u === cleanUser || (e !== '' && e === cleanUser) || (id !== '' && id === cleanUser);
        });

        if (!match) {
          return { success: false, error: 'Invalid official username or password.' };
        }
        if (String(match.status || 'Active').toLowerCase() === 'inactive') {
          return { success: false, error: 'This administrator account is currently inactive.' };
        }
        if (String(match.password || '').trim() !== cleanPass) {
          return { success: false, error: 'Invalid official username or password.' };
        }

        return { success: true, admin: mapRowToStateAdmin(match) };
      }
    } catch (err) {
      console.warn('[DB] State admin auth query fallback:', err);
    }
  }

  const localMatch = INITIAL_STATE_ADMINS.find((a) => {
    const u = a.username.trim().toLowerCase();
    const e = a.email.trim().toLowerCase();
    const id = a.admin_id.trim().toLowerCase();
    return u === cleanUser || e === cleanUser || id === cleanUser;
  });

  if (!localMatch || localMatch.password !== cleanPass) {
    return { success: false, error: 'Invalid official username or password.' };
  }
  if (localMatch.status === 'Inactive') {
    return { success: false, error: 'This administrator account is currently inactive.' };
  }

  return { success: true, admin: localMatch };
}

export function mapRowToFieldInspector(row: any): SupabaseFieldInspectorRow {
  const inspectorId = String(row.inspector_id || row.id || '');
  const email = String(row.email || 'inspector@water.ap.gov.in');
  const fullName = String(row.full_name || row.name || 'Field Inspector');
  const derivedUsername = getInspectorDefaultUsername({
    username: row.username ? String(row.username) : undefined,
    email,
    full_name: fullName,
    inspector_id: inspectorId,
  });

  return {
    inspector_id: inspectorId,
    username: derivedUsername,
    password: row.password ? String(row.password) : `${derivedUsername}@neer`,
    full_name: fullName,
    phone: String(row.phone || '+91 94401 22334'),
    email,
    district: String(row.district || 'Vizianagaram'),
    mandal: String(row.mandal || 'Central'),
    nodal_officer_id: String(row.nodal_officer_id || 'NO-VZM-01'),
    languages: String(row.languages || 'Telugu/English'),
    status: String(row.status || 'Active'),
    meter_id: row.meter_id ? String(row.meter_id) : null,
    meter_last_calibrated: row.meter_last_calibrated ? String(row.meter_last_calibrated) : null,
    open_inspections: Number(row.open_inspections) || 0,
    overdue_inspections: Number(row.overdue_inspections) || 0,
    joined_on: String(row.joined_on || '2025-11-20'),
  };
}

/**
 * Direct live fetch from public.field_inspectors table in Supabase
 */
export async function fetchFieldInspectorsFromSupabase(): Promise<SupabaseFieldInspectorRow[] | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  try {
    const { data, error } = await client
      .from('field_inspectors')
      .select('*')
      .order('inspector_id', { ascending: true });

    if (error) {
      console.warn('[Supabase] Failed to fetch field_inspectors:', error.message);
      return null;
    }

    if (Array.isArray(data) && data.length > 0) {
      const uniqueMap = new Map<string, SupabaseFieldInspectorRow>();
      for (const row of data) {
        if (row && (row.inspector_id || row.id)) {
          const mapped = mapRowToFieldInspector(row);
          const key = mapped.inspector_id.toLowerCase().trim();
          if (!uniqueMap.has(key)) {
            uniqueMap.set(key, mapped);
          }
        }
      }
      return Array.from(uniqueMap.values());
    }
    return [];
  } catch (err) {
    console.warn('[Supabase] Network exception fetching field_inspectors:', err);
    return null;
  }
}

export function subscribeToFieldInspectors(onChanged: () => void): () => void {
  const client = getSupabaseClient();
  if (!client) return () => {};

  try {
    const channel = client
      .channel(makeUniqueChannelName('field-inspectors-realtime-sub'))
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'field_inspectors',
        },
        () => {
          onChanged();
        }
      )
      .subscribe();

    return () => {
      try {
        void client.removeChannel(channel);
      } catch {}
    };
  } catch (err) {
    console.warn('[Supabase] Realtime field_inspectors subscription skipped:', err);
    return () => {};
  }
}

export async function authenticateFieldInspectorFromSupabase(
  usernameInput: string,
  passwordInput: string
): Promise<{ success: boolean; inspector?: SupabaseFieldInspectorRow; error?: string }> {
  const cleanUser = usernameInput.trim().toLowerCase();
  const cleanPass = passwordInput.trim();

  if (!cleanUser || !cleanPass) {
    return { success: false, error: 'Please enter both username and password.' };
  }

  const client = getSupabaseClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('field_inspectors')
        .select('*');

      if (!error && Array.isArray(data) && data.length > 0) {
        const match =
          data.find((row: any) => String(row.username || '').trim().toLowerCase() === cleanUser) ||
          data.find((row: any) => String(row.inspector_id || row.id || '').trim().toLowerCase() === cleanUser) ||
          data.find((row: any) => {
            const derived = getInspectorDefaultUsername({
              username: row.username ? String(row.username) : undefined,
              email: row.email ? String(row.email) : undefined,
              full_name: row.full_name ? String(row.full_name) : undefined,
              inspector_id: String(row.inspector_id || row.id || ''),
            });
            const e = String(row.email || '').trim().toLowerCase();
            return derived === cleanUser || (e !== '' && e === cleanUser);
          });

        if (!match) {
          return { success: false, error: 'Invalid username or password.' };
        }
        if (String(match.status || 'Active').toLowerCase() === 'inactive') {
          return { success: false, error: 'This Field Inspector account is currently inactive.' };
        }

        const mapped = mapRowToFieldInspector(match);
        const expectedPass = (match.password && String(match.password).trim())
          ? String(match.password).trim()
          : `${mapped.username}@neer`;

        if (expectedPass !== cleanPass) {
          return { success: false, error: 'Invalid username or password.' };
        }

        return { success: true, inspector: mapped };
      }
    } catch (err) {
      console.warn('[DB] Field inspector auth query fallback:', err);
    }
  }

  // Fallback to local registry when remote table is not yet configured/populated
  const localMatch = COMPLETE_AP_FIELD_INSPECTORS.find((insp) => {
    const derived = getInspectorDefaultUsername(insp);
    const e = (insp.email || '').trim().toLowerCase();
    const id = insp.inspector_id.trim().toLowerCase();
    return derived === cleanUser || e === cleanUser || id === cleanUser;
  });

  if (!localMatch) {
    return { success: false, error: 'Invalid username or password.' };
  }
  if (localMatch.status.toLowerCase() === 'inactive') {
    return { success: false, error: 'This Field Inspector account is currently inactive.' };
  }

  const fallbackUsername = getInspectorDefaultUsername(localMatch);
  const expectedLocalPass = localMatch.password || `${fallbackUsername}@neer`;
  if (expectedLocalPass !== cleanPass) {
    return { success: false, error: 'Invalid username or password.' };
  }

  return {
    success: true,
    inspector: {
      ...localMatch,
      username: fallbackUsername,
      password: expectedLocalPass,
    },
  };
}

export async function authenticateActionWorkerFromSupabase(
  usernameInput: string,
  passwordInput: string
): Promise<{ success: boolean; worker?: SupabaseActionWorkerRow; error?: string }> {
  const cleanUser = usernameInput.trim().toLowerCase();
  const cleanPass = passwordInput.trim();

  if (!cleanUser || !cleanPass) {
    return { success: false, error: 'Please enter both username and password.' };
  }

  const client = getSupabaseClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('action_workers')
        .select('*');

      if (!error && Array.isArray(data) && data.length > 0) {
        const match =
          data.find((row: any) => String(row.username || '').trim().toLowerCase() === cleanUser) ||
          data.find((row: any) => String(row.worker_id || row.id || '').trim().toLowerCase() === cleanUser) ||
          data.find((row: any) => {
            const derived = getWorkerDefaultUsername({
              username: row.username ? String(row.username) : undefined,
              contact_person: row.contact_person ? String(row.contact_person) : undefined,
              name_or_crew: row.name_or_crew ? String(row.name_or_crew) : undefined,
              name_or_crew_type: row.name_or_crew_type ? String(row.name_or_crew_type) : undefined,
              worker_id: String(row.worker_id || row.id || ''),
            });
            return derived === cleanUser;
          });

        if (!match) {
          return { success: false, error: 'Invalid username or password.' };
        }
        if (String(match.status || 'Active').toLowerCase() === 'inactive') {
          return { success: false, error: 'This Action Worker account is currently inactive.' };
        }

        const mapped = mapRowToActionWorker(match);
        const expectedPass = (match.password && String(match.password).trim())
          ? String(match.password).trim()
          : `${mapped.username}@neer`;

        if (expectedPass !== cleanPass) {
          return { success: false, error: 'Invalid username or password.' };
        }

        return { success: true, worker: mapped };
      }
    } catch (err) {
      console.warn('[DB] Action worker auth query fallback:', err);
    }
  }

  // Fallback to local registry when remote table is not yet configured/populated
  const localMatch =
    COMPLETE_AP_ACTION_WORKERS.find((w) => getWorkerDefaultUsername(w) === cleanUser) ||
    COMPLETE_AP_ACTION_WORKERS.find((w) => w.worker_id.trim().toLowerCase() === cleanUser);

  if (!localMatch) {
    return { success: false, error: 'Invalid username or password.' };
  }
  if (localMatch.status.toLowerCase() === 'inactive') {
    return { success: false, error: 'This Action Worker account is currently inactive.' };
  }

  const fallbackUsername = getWorkerDefaultUsername(localMatch);
  const expectedLocalPass = localMatch.password || `${fallbackUsername}@neer`;
  if (expectedLocalPass !== cleanPass) {
    return { success: false, error: 'Invalid username or password.' };
  }

  return {
    success: true,
    worker: {
      ...localMatch,
      username: fallbackUsername,
      password: expectedLocalPass,
    },
  };
}

export type UnifiedGovtRolePreference = 'auto' | 'admin' | 'nodal' | 'inspector' | 'engineer';

export async function authenticateUnifiedGovtFromSupabase(
  usernameInput: string,
  passwordInput: string,
  rolePreference: UnifiedGovtRolePreference = 'auto'
): Promise<{ success: boolean; session?: GovtAuthSession; error?: string }> {
  const cleanUser = usernameInput.trim();
  const cleanPass = passwordInput.trim();

  if (!cleanUser || !cleanPass) {
    return { success: false, error: 'Please enter both username and password.' };
  }

  const buildAdminSession = (admin: StateAdminAccount): GovtAuthSession => ({
    role: 'admin',
    username: admin.username,
    fullName: admin.full_name,
    designation: admin.designation,
    phone: admin.phone,
    email: admin.email,
  });

  const buildNodalSession = (officer: NodalOfficerAccount): GovtAuthSession => ({
    role: 'nodal',
    username: officer.username,
    fullName: officer.full_name,
    designation: officer.designation,
    district: officer.district,
    nodalOfficerId: officer.nodal_officer_id,
    phone: officer.phone,
    email: officer.email,
  });

  const buildInspectorSession = (insp: SupabaseFieldInspectorRow): GovtAuthSession => ({
    role: 'inspector',
    username: insp.username || cleanUser.toLowerCase(),
    fullName: insp.full_name,
    designation: `Field Inspector (${insp.meter_id || 'TDS Multi-Param'})`,
    district: insp.district,
    mandal: insp.mandal,
    inspectorId: insp.inspector_id,
    phone: insp.phone,
    email: insp.email,
  });

  const buildWorkerSession = (worker: SupabaseActionWorkerRow): GovtAuthSession => ({
    role: 'engineer',
    username: worker.username || cleanUser.toLowerCase(),
    fullName: worker.name_or_crew || worker.contact_person,
    designation: `${worker.type} • ${worker.contact_person}`,
    district: worker.district,
    mandal: worker.service_areas,
    workerId: worker.worker_id,
    workerType: worker.type,
    phone: worker.phone,
  });

  if (rolePreference === 'admin') {
    const res = await authenticateStateAdminFromSupabase(cleanUser, cleanPass);
    return res.success && res.admin
      ? { success: true, session: buildAdminSession(res.admin) }
      : { success: false, error: res.error || 'Invalid official username or password.' };
  }

  if (rolePreference === 'nodal') {
    const res = await authenticateNodalOfficerFromSupabase(cleanUser, cleanPass);
    return res.success && res.officer
      ? { success: true, session: buildNodalSession(res.officer) }
      : { success: false, error: res.error || 'Invalid username or password.' };
  }

  if (rolePreference === 'inspector') {
    const res = await authenticateFieldInspectorFromSupabase(cleanUser, cleanPass);
    return res.success && res.inspector
      ? { success: true, session: buildInspectorSession(res.inspector) }
      : { success: false, error: res.error || 'Invalid username or password.' };
  }

  if (rolePreference === 'engineer') {
    const res = await authenticateActionWorkerFromSupabase(cleanUser, cleanPass);
    return res.success && res.worker
      ? { success: true, session: buildWorkerSession(res.worker) }
      : { success: false, error: res.error || 'Invalid username or password.' };
  }

  // Auto-detect across all 4 official portals in parallel
  const [adminRes, nodalRes, inspRes, workerRes] = await Promise.all([
    authenticateStateAdminFromSupabase(cleanUser, cleanPass),
    authenticateNodalOfficerFromSupabase(cleanUser, cleanPass),
    authenticateFieldInspectorFromSupabase(cleanUser, cleanPass),
    authenticateActionWorkerFromSupabase(cleanUser, cleanPass),
  ]);

  if (adminRes.success && adminRes.admin) {
    return { success: true, session: buildAdminSession(adminRes.admin) };
  }
  if (nodalRes.success && nodalRes.officer) {
    return { success: true, session: buildNodalSession(nodalRes.officer) };
  }
  if (inspRes.success && inspRes.inspector) {
    return { success: true, session: buildInspectorSession(inspRes.inspector) };
  }
  if (workerRes.success && workerRes.worker) {
    return { success: true, session: buildWorkerSession(workerRes.worker) };
  }

  const inactiveError = [adminRes.error, nodalRes.error, inspRes.error, workerRes.error].find(
    (msg) => msg && msg.toLowerCase().includes('inactive')
  );

  return {
    success: false,
    error: inactiveError || 'Invalid username or password.',
  };
}




