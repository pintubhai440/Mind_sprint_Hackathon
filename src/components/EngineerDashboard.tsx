/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Nir-ikshan Action Worker Portal — Clean & Organized Field Operations Workspace
 * Matches the quiet, structured 2-column layout (Task Assigned | Calendar + Map)
 * harmonized with Nir-ikshan Deep Navy (#03045E) & Plus Jakarta Sans typography,
 * plus Zero-API-Key Web Speech Voice briefings, Voice Memo recording, and live
 * synchronization with Citizen Complaints, Nodal Officer, Field Inspector, and Supabase.
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { CitizenComplaint, GovtAuthSession, WaterBody } from '../types/nirikshan';
import { EngineerRealSatelliteMap, WorkerMapMarker } from './EngineerRealSatelliteMap';
import { ANDHRA_PRADESH_26_DISTRICTS } from '../data/andhraDistrictsData';
import {
  MapPin,
  Calendar,
  Camera,
  Check,
  Volume2,
  VolumeX,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Mic,
  Square,
  Play,
  Pause,
  Trash2,
  X,
  ExternalLink,
  Layers,
  LogOut,
  ShieldCheck,
  AlertTriangle,
  Navigation,
  CheckCircle2,
  XCircle,
  Bell,
  BellRing,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useLanguage } from '../context/LanguageContext';
import {
  COMPLETE_AP_ACTION_WORKERS,
  SupabaseActionWorkerRow,
} from '../data/allDistrictsTeamData';
import { isComplaintAssignedToWorker, isWorkerNameMatch } from '../utils/workerFilter';
import {
  fetchActionWorkersFromSupabase,
  subscribeToActionWorkers,
} from '../lib/supabase';
import {
  speakBrowserText,
  stopBrowserSpeech,
  startBrowserVoiceCapture,
  VoiceCaptureHandle,
} from '../utils/browserVoice';

export const DEFAULT_BEFORE_PHOTO = '/assets/evidence/sluice_gate_choked.jpg';
export const DEFAULT_AFTER_PHOTO = '/assets/evidence/sluice_gate_cleaned.jpg';

interface EngineerDashboardProps {
  district?: string;
  govtOfficer?: GovtAuthSession | null;
  onLogout?: () => void;
  complaints: CitizenComplaint[];
  waterBodies: WaterBody[];
  onAcceptTask: (complaintId: string, beforePhotoUrl: string) => void;
  onBlockTask: (complaintId: string, reason: string) => void;
  onCompleteTask: (
    complaintId: string,
    afterPhotoUrl: string,
    workSummary: string,
    beforePhotoUrl?: string
  ) => void;
  onViewChange?: (view: { isDirectory: boolean; worker: SupabaseActionWorkerRow | null }) => void;
}

export type WorkerTaskStatus =
  | 'Pending'
  | 'Accepted'
  | 'Due'
  | 'Under Verification'
  | 'Completed'
  | 'Declined';

type StatusFilterOption = 'All' | WorkerTaskStatus;

interface NormalizedWorkerTask {
  id: string;
  complaint: CitizenComplaint;
  title: string;
  category: string;
  status: WorkerTaskStatus;
  dueDateIso: string;
  dueDateDisplay: string;
  locationLabel: string;
  address: string;
  lat: number;
  lng: number;
  description: string;
  declineReason: string;
  beforePhoto: string | null;
  afterPhoto: string | null;
  beforeUploadedAt?: string;
  afterUploadedAt?: string;
  nodalOfficer: string;
  inspectorName: string;
}

interface DeclinedRecord {
  complaint: CitizenComplaint;
  reason: string;
}

const DECLINE_REASONS = [
  'Equipment / Tools Unavailable',
  'Unsafe Site Conditions',
  'Location Inaccessible / Blocked',
  'Schedule Conflict / Overloaded',
  'Incorrect Location or Details',
] as const;

function toLocalIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseIsoDateCandidate(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  const ymdMatch = trimmed.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (ymdMatch) return ymdMatch[1];

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime()) && parsed.getFullYear() >= 2020) {
    return toLocalIsoDate(parsed);
  }
  return null;
}

function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return isoDate;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function getStatusBadgeClass(status: WorkerTaskStatus): string {
  switch (status) {
    case 'Pending':
      return 'bg-amber-50 text-amber-800 border border-amber-200/90';
    case 'Accepted':
      return 'bg-emerald-50 text-emerald-800 border border-emerald-200/90';
    case 'Due':
      return 'bg-orange-50 text-orange-800 border border-orange-200/90';
    case 'Under Verification':
      return 'bg-sky-50 text-[#0077B6] border border-sky-200/90';
    case 'Completed':
      return 'bg-[#CAF0F8]/70 text-[#03045E] border border-[#00B4D8]/40';
    case 'Declined':
      return 'bg-rose-50 text-rose-700 border border-rose-200/90';
  }
}

export const EngineerDashboard: React.FC<EngineerDashboardProps> = ({
  district,
  govtOfficer,
  onLogout,
  complaints,
  waterBodies,
  onAcceptTask,
  onBlockTask,
  onCompleteTask,
  onViewChange,
}) => {
  const { language } = useLanguage();
  const currentLang: 'en' | 'hi' | 'te' =
    language === 'hi' || language === 'te' ? language : 'en';

  // ---------------------------------------------------------------------------
  // 1. Live Action Worker Sync
  // ---------------------------------------------------------------------------
  const [workersList, setWorkersList] = useState<SupabaseActionWorkerRow[]>(() => {
    const byId = new Map<string, SupabaseActionWorkerRow>();
    COMPLETE_AP_ACTION_WORKERS.forEach((w) => {
      if (w && w.worker_id && !byId.has(w.worker_id.toLowerCase())) {
        byId.set(w.worker_id.toLowerCase(), w);
      }
    });
    return Array.from(byId.values());
  });

  useEffect(() => {
    let isMounted = true;
    const loadLiveWorkers = async () => {
      try {
        const data = await fetchActionWorkersFromSupabase();
        if (isMounted && data && data.length > 0) {
          setWorkersList(data);
        }
      } catch {}
    };

    loadLiveWorkers();
    const unsubscribe = subscribeToActionWorkers(() => loadLiveWorkers());
    window.addEventListener('supabase-config-changed', loadLiveWorkers);
    return () => {
      isMounted = false;
      unsubscribe();
      window.removeEventListener('supabase-config-changed', loadLiveWorkers);
    };
  }, []);

  const selectedWorker = useMemo<SupabaseActionWorkerRow>(() => {
    if (govtOfficer?.role === 'engineer') {
      const byId = govtOfficer.workerId
        ? workersList.find((w) => w.worker_id.toLowerCase() === govtOfficer.workerId!.toLowerCase())
        : undefined;
      if (byId) return byId;

      const byUser = govtOfficer.username
        ? workersList.find(
            (w) => w.username && w.username.toLowerCase() === govtOfficer.username.toLowerCase()
          )
        : undefined;
      if (byUser) return byUser;

      return {
        worker_id: govtOfficer.workerId || 'MW-001',
        username: govtOfficer.username,
        name_or_crew: govtOfficer.fullName || 'Action Worker',
        name_or_crew_type: govtOfficer.fullName || 'Action Worker',
        type: (govtOfficer.workerType as SupabaseActionWorkerRow['type']) || 'Crew',
        contact_person: govtOfficer.fullName || 'Action Worker',
        phone: govtOfficer.phone || '+91 90000 20001',
        skills: 'desilting;remediation',
        service_areas: govtOfficer.mandal || govtOfficer.district || district || 'Andhra Pradesh',
        district: govtOfficer.district || district || 'Vizianagaram',
        availability: 'Available',
        languages: 'Telugu',
        status: 'Active',
        open_tasks: 0,
        tasks_declined: 0,
        no_response: 0,
        added_on: '2025-11-20',
      };
    }
    return workersList[0] || COMPLETE_AP_ACTION_WORKERS[0];
  }, [govtOfficer, workersList, district]);

  const workerName =
    selectedWorker.name_or_crew ||
    selectedWorker.name_or_crew_type ||
    selectedWorker.contact_person ||
    'Action Worker';

  const workerInitials = useMemo(() => {
    const clean = workerName.replace(/\b(Er|Dr|Sri|Smt)\.?\s+/gi, '').trim();
    const parts = clean.split(' ').filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return clean.slice(0, 2).toUpperCase() || 'AW';
  }, [workerName]);

  const lastReportedViewRef = useRef<{ isDirectory: boolean; workerId: string | null }>({
    isDirectory: true,
    workerId: null,
  });
  useEffect(() => {
    const currentId = selectedWorker?.worker_id || null;
    if (
      lastReportedViewRef.current.isDirectory !== false ||
      lastReportedViewRef.current.workerId !== currentId
    ) {
      lastReportedViewRef.current = { isDirectory: false, workerId: currentId };
      onViewChange?.({ isDirectory: false, worker: selectedWorker });
    }
  }, [selectedWorker, onViewChange]);

  // ---------------------------------------------------------------------------
  // 2. Real-time Task Aggregation (Strict 1-to-1 Isolation)
  // ---------------------------------------------------------------------------
  const [tasksSyncVersion, setTasksSyncVersion] = useState(0);
  useEffect(() => {
    const handleSync = () => setTasksSyncVersion((v) => v + 1);
    window.addEventListener('nir_tasks_updated', handleSync);
    window.addEventListener('nir_complaints_updated', handleSync);
    window.addEventListener('storage', handleSync);
    return () => {
      window.removeEventListener('nir_tasks_updated', handleSync);
      window.removeEventListener('nir_complaints_updated', handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, []);

  const [declinedRecords, setDeclinedRecords] = useState<Record<string, DeclinedRecord>>({});
  const [draftPhotos, setDraftPhotos] = useState<
    Record<
      string,
      {
        before?: { url: string; name: string; time: string } | null;
        after?: { url: string; name: string; time: string } | null;
      }
    >
  >({});

  const todayIso = useMemo(() => toLocalIsoDate(new Date()), []);

  const workerComplaints = useMemo<CitizenComplaint[]>(() => {
    const map = new Map<string, CitizenComplaint>();

    complaints.forEach((c) => {
      if (c && c.id) map.set(String(c.id), c);
    });

    try {
      const cachedStr = localStorage.getItem('nir_complaints');
      if (cachedStr) {
        const cached = JSON.parse(cachedStr);
        if (Array.isArray(cached)) {
          cached.forEach((c: CitizenComplaint) => {
            if (c && c.id) {
              const idStr = String(c.id);
              const existing = map.get(idStr);
              map.set(idStr, { ...existing, ...c });
            }
          });
        }
      }
    } catch {}

    try {
      const nodalTasksStr = localStorage.getItem('nir_nodal_tasks');
      if (nodalTasksStr) {
        const nodalTasks = JSON.parse(nodalTasksStr);
        if (Array.isArray(nodalTasks)) {
          nodalTasks.forEach((t: any) => {
            if (!t) return;
            const isAssigned =
              (t.assignedWorkerId &&
                (String(t.assignedWorkerId).toLowerCase() ===
                  selectedWorker.worker_id.toLowerCase() ||
                  String(t.assignedWorkerId).toLowerCase().replace('sup-wrk-', '') ===
                    selectedWorker.worker_id.toLowerCase().replace('sup-wrk-', ''))) ||
              isWorkerNameMatch(t.assignedWorkerName, selectedWorker);

            if (!isAssigned) return;

            const targetId = String(t.sourceRefId || t.id);
            const existing = map.get(targetId) || map.get(String(t.id));

            let mappedStatus: CitizenComplaint['status'] = 'ACTION_ASSIGNED';
            let execStatus: 'PENDING_ACCEPTANCE' | 'ACCEPTED' | 'COMPLETED' | 'BLOCKED' =
              'PENDING_ACCEPTANCE';

            if (t.stage === 'in_progress') {
              mappedStatus = 'WORKER_IN_PROGRESS';
              execStatus = 'ACCEPTED';
            } else if (t.stage === 'under_verification') {
              mappedStatus = 'VERIFICATION_PENDING';
              execStatus = 'COMPLETED';
            } else if (t.stage === 'verified_closed') {
              mappedStatus = 'RESOLVED';
              execStatus = 'COMPLETED';
            }

            const mergedItem: CitizenComplaint = {
              id: targetId,
              district: t.district || existing?.district || selectedWorker.district,
              mandal:
                t.mandal ||
                existing?.mandal ||
                (selectedWorker as any).mandal ||
                selectedWorker.service_areas ||
                'Headquarters',
              village: t.village || existing?.village || t.mandal || '',
              locationLandmark:
                t.title || existing?.locationLandmark || 'Assigned Waterbody Site',
              shortDescription:
                t.description ||
                existing?.shortDescription ||
                'Clear obstructions and restore water flow as directed.',
              coordinates: t.coordinates || existing?.coordinates || { lat: 18.1109, lng: 83.4268 },
              submittedAt:
                t.reportedDate || existing?.submittedAt || new Date().toISOString(),
              citizenName: t.citizenName || existing?.citizenName || 'Citizen Report',
              citizenAge: existing?.citizenAge || 38,
              citizenGender: existing?.citizenGender || 'Other',
              citizenPhone: t.citizenPhone || existing?.citizenPhone || '+91 94401 22334',
              assignedNodalOfficer:
                t.assignedNodalOfficer ||
                existing?.assignedNodalOfficer ||
                `${selectedWorker.district} Nodal Officer`,
              assignedInspector:
                t.verificationInspectorName || existing?.assignedInspector || 'Field Inspector',
              assignedInspectorPhone:
                t.verificationInspectorPhone || existing?.assignedInspectorPhone || '',
              assignedInspectorId:
                t.verificationInspectorId || existing?.assignedInspectorId,
              assignedEngineer:
                t.assignedWorkerName || existing?.assignedEngineer || workerName,
              assignedEngineerPhone:
                t.assignedWorkerPhone ||
                existing?.assignedEngineerPhone ||
                selectedWorker.phone,
              assignedEngineerId: selectedWorker.worker_id,
              wasteType: t.title || existing?.wasteType || 'Channel Desilting',
              photoUrl: t.beforePhotoUrl || existing?.photoUrl || DEFAULT_BEFORE_PHOTO,
              status:
                t.stage === 'assigned' || !t.stage
                  ? 'ACTION_ASSIGNED'
                  : existing?.status &&
                    existing.status !== 'INSPECTOR_ASSIGNED' &&
                    existing.status !== 'SUBMITTED'
                  ? existing.status
                  : mappedStatus,
              workExecution:
                t.stage === 'assigned' || !t.stage
                  ? {
                      ...(existing?.workExecution || {}),
                      id: existing?.workExecution?.id || `EXEC-${targetId}`,
                      workerId: selectedWorker.worker_id,
                      engineerName: t.assignedWorkerName || workerName,
                      engineerPhone: t.assignedWorkerPhone || selectedWorker.phone,
                      assignedAt: t.reportedDate || new Date().toISOString(),
                      deadline: t.targetDate || existing?.workExecution?.deadline || todayIso,
                      status: 'PENDING_ACCEPTANCE',
                      beforePhotoUrl: t.beforePhotoUrl || existing?.workExecution?.beforePhotoUrl,
                      workSummary: t.remedialNotes || existing?.workExecution?.workSummary,
                    }
                  : existing?.workExecution || {
                      id: `EXEC-${targetId}`,
                      workerId: selectedWorker.worker_id,
                      engineerName: t.assignedWorkerName || workerName,
                      engineerPhone: t.assignedWorkerPhone || selectedWorker.phone,
                      assignedAt: t.reportedDate || new Date().toISOString(),
                      deadline: t.targetDate || todayIso,
                      status: execStatus,
                      acceptedAt: new Date().toISOString(),
                      beforePhotoUrl: t.beforePhotoUrl || DEFAULT_BEFORE_PHOTO,
                      afterPhotoUrl:
                        t.afterPhotoUrl ||
                        (t.stage === 'under_verification' || t.stage === 'verified_closed'
                          ? DEFAULT_AFTER_PHOTO
                          : undefined),
                      workSummary: t.remedialNotes,
                    },
            };

            map.set(targetId, mergedItem);
          });
        }
      }
    } catch {}

    return Array.from(map.values()).filter((c) => {
      if (declinedRecords[c.id]) return false;
      if (c.workExecution?.status === 'BLOCKED') return false;
      return isComplaintAssignedToWorker(c, selectedWorker);
    });
  }, [complaints, selectedWorker, workerName, declinedRecords, tasksSyncVersion, todayIso]);

  const allTasks = useMemo<NormalizedWorkerTask[]>(() => {
    const buildTask = (
      c: CitizenComplaint,
      overrideDeclined?: DeclinedRecord
    ): NormalizedWorkerTask => {
      const id = String(c.id);
      const draft = draftPhotos[id];

      let status: WorkerTaskStatus = 'Pending';
      if (overrideDeclined) {
        status = 'Declined';
      } else if (c.status === 'RESOLVED') {
        status = 'Completed';
      } else if (
        c.status === 'VERIFICATION_PENDING' ||
        c.workExecution?.status === 'COMPLETED'
      ) {
        status = 'Under Verification';
      } else if (
        c.status === 'WORKER_IN_PROGRESS' ||
        c.workExecution?.status === 'ACCEPTED' ||
        (c.workExecution?.status as string) === 'IN_PROGRESS'
      ) {
        status = 'Accepted';
      } else {
        const rawDeadline = c.workExecution?.deadline || '';
        const parsedDeadline = parseIsoDateCandidate(rawDeadline);
        if (
          rawDeadline.toLowerCase().includes('today') ||
          rawDeadline.toLowerCase().includes('urgent') ||
          rawDeadline.toLowerCase().includes('24') ||
          (parsedDeadline && parsedDeadline <= todayIso)
        ) {
          status = 'Due';
        }
      }

      const dueDateIso =
        parseIsoDateCandidate(c.workExecution?.deadline) ||
        parseIsoDateCandidate(c.workExecution?.assignedAt) ||
        parseIsoDateCandidate(c.submittedAt) ||
        todayIso;

      const rawBefore =
        draft?.before !== undefined
          ? draft.before?.url || null
          : c.workExecution?.beforePhotoUrl ||
            c.inspectionReport?.sitePhotoUrl ||
            c.photoUrl ||
            null;

      const rawAfter =
        draft?.after !== undefined
          ? draft.after?.url || null
          : c.workExecution?.afterPhotoUrl || null;

      const lat = Number(c.coordinates?.lat ?? (c as any)?.lat ?? 18.1109);
      const lng = Number(c.coordinates?.lng ?? (c as any)?.lng ?? 83.4268);

      return {
        id,
        complaint: c,
        title: c.locationLandmark || c.wasteType || 'Waterbody Remediation Task',
        category: c.wasteType || 'Waterbody Maintenance',
        status,
        dueDateIso,
        dueDateDisplay: formatShortDate(dueDateIso),
        locationLabel: `${c.village ? `${c.village}, ` : ''}${c.mandal || selectedWorker.district}`,
        address: `${c.locationLandmark ? `${c.locationLandmark}, ` : ''}${c.village ? `${c.village}, ` : ''}${c.mandal || ''} Mandal, ${c.district || selectedWorker.district}, AP`,
        lat: Number.isFinite(lat) ? lat : 18.1109,
        lng: Number.isFinite(lng) ? lng : 83.4268,
        description:
          c.shortDescription ||
          c.inspectionReport?.validationRemarks ||
          'Inspect site, clear obstructions, and upload Before & After verification photos.',
        declineReason: overrideDeclined?.reason || c.workExecution?.blockReason || '',
        beforePhoto: rawBefore,
        afterPhoto: rawAfter,
        beforeUploadedAt: draft?.before?.time,
        afterUploadedAt: draft?.after?.time,
        nodalOfficer: c.assignedNodalOfficer || `${selectedWorker.district} Nodal Officer`,
        inspectorName: c.assignedInspector || c.inspectionReport?.inspectorName || 'Field Inspector',
      };
    };

    return [
      ...workerComplaints.map((c) => buildTask(c)),
      ...Object.values(declinedRecords).map((r) => buildTask(r.complaint, r)),
    ];
  }, [workerComplaints, declinedRecords, draftPhotos, selectedWorker.district, todayIso]);

  // ---------------------------------------------------------------------------
  // 3. UI State (Clean Filter, Calendar, Map Pin, 2-Tab Modal, Zero-API Voice)
  // ---------------------------------------------------------------------------
  const [statusFilter, setStatusFilter] = useState<StatusFilterOption>('All');
  const [calendarYear, setCalendarYear] = useState<number>(() => new Date().getFullYear());
  const [calendarMonth, setCalendarMonth] = useState<number>(() => new Date().getMonth());
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const hasAutoSyncedCalendarRef = useRef(false);

  useEffect(() => {
    if (!hasAutoSyncedCalendarRef.current && allTasks.length > 0) {
      hasAutoSyncedCalendarRef.current = true;
      const firstIso = allTasks[0].dueDateIso;
      const [y, m] = firstIso.split('-').map(Number);
      if (y && m) {
        setCalendarYear(y);
        setCalendarMonth(m - 1);
        setSelectedDate(firstIso);
      }
    }
  }, [allTasks]);

  const [pinnedTaskId, setPinnedTaskId] = useState<string | null>(null);
  const [showFullMapModal, setShowFullMapModal] = useState(false);

  const [activeModalTaskId, setActiveModalTaskId] = useState<string | null>(null);
  const [activeModalTab, setActiveModalTab] = useState<'details' | 'proof'>('details');
  const [locationExpanded, setLocationExpanded] = useState(false);
  const [enlargedPhoto, setEnlargedPhoto] = useState<{ url: string; title: string } | null>(null);

  // Built-in Decline Flow
  const [showDeclinePanel, setShowDeclinePanel] = useState(false);
  const [selectedDeclineOption, setSelectedDeclineOption] = useState('');
  const [declineValidationError, setDeclineValidationError] = useState(false);
  const [showOtherReasonDialog, setShowOtherReasonDialog] = useState(false);
  const [otherReasonText, setOtherReasonText] = useState('');
  const [otherReasonError, setOtherReasonError] = useState(false);

  // Zero-API-Key Voice States
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [declineVoiceState, setDeclineVoiceState] = useState<'idle' | 'recording' | 'recorded'>('idle');
  const [declineVoiceSeconds, setDeclineVoiceSeconds] = useState(0);
  const [declineAudioUrl, setDeclineAudioUrl] = useState<string | null>(null);
  const [isPlayingDeclineAudio, setIsPlayingDeclineAudio] = useState(false);
  const declineCaptureRef = useRef<VoiceCaptureHandle | null>(null);

  const [proofVoiceNote, setProofVoiceNote] = useState('');
  const [proofVoiceState, setProofVoiceState] = useState<'idle' | 'recording' | 'recorded'>('idle');
  const [proofVoiceSeconds, setProofVoiceSeconds] = useState(0);
  const [proofAudioUrl, setProofAudioUrl] = useState<string | null>(null);
  const [isPlayingProofAudio, setIsPlayingProofAudio] = useState(false);
  const proofCaptureRef = useRef<VoiceCaptureHandle | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

  // Subtle Toast
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'warning' | 'error' } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = (message: string, tone: 'success' | 'warning' | 'error' = 'success') => {
    setToast({ message, tone });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => {
    return () => {
      stopBrowserSpeech();
      declineCaptureRef.current?.stop();
      proofCaptureRef.current?.stop();
      audioPlayerRef.current?.pause();
    };
  }, []);

  const filteredTasks = useMemo(
    () => allTasks.filter((t) => statusFilter === 'All' || t.status === statusFilter),
    [allTasks, statusFilter]
  );

  const activeModalTask = useMemo(
    () => allTasks.find((t) => t.id === activeModalTaskId) || null,
    [allTasks, activeModalTaskId]
  );

  const pinnedTask = useMemo(
    () => allTasks.find((t) => t.id === pinnedTaskId) || null,
    [allTasks, pinnedTaskId]
  );

  // Worker's district coordinates fallback (used when worker has 0 active sites)
  const workerDistrictCenter = useMemo(() => {
    const dist = (selectedWorker.district || district || '').toLowerCase();
    const match = ANDHRA_PRADESH_26_DISTRICTS.find(
      (d) => d.name.toLowerCase() === dist || dist.includes(d.name.toLowerCase())
    );
    return match?.centerCoords || { lat: 18.1109, lng: 83.4268 };
  }, [selectedWorker.district, district]);

  // Strict worker-only map markers (never includes other workers' tasks or declined tasks)
  const workerMapMarkers = useMemo<WorkerMapMarker[]>(() => {
    return allTasks
      .filter((t) => t.status !== 'Declined')
      .map((t) => ({
        id: t.id,
        lat: t.lat,
        lng: t.lng,
        title: t.title,
        status: t.status,
        address: t.address,
        dueDateDisplay: t.dueDateDisplay,
        mandal: t.complaint.mandal || selectedWorker.district,
      }));
  }, [allTasks, selectedWorker.district]);

  // Accepted Work Reminders for Calendar View
  const acceptedReminders = useMemo(
    () =>
      allTasks
        .filter((t) => t.status === 'Accepted')
        .sort((a, b) => a.dueDateIso.localeCompare(b.dueDateIso)),
    [allTasks]
  );

  // ---------------------------------------------------------------------------
  // 4. Voice & Audio Controls (Zero API Key)
  // ---------------------------------------------------------------------------
  const handleToggleSpeech = (text: string) => {
    if (isSpeaking) {
      stopBrowserSpeech();
      setIsSpeaking(false);
      return;
    }
    const ok = speakBrowserText(text, currentLang, {
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
    if (!ok) {
      showToast('Browser speech readout is unavailable on this device.', 'warning');
    }
  };

  const togglePlayAudio = (
    url: string | null,
    fallbackText: string,
    isPlaying: boolean,
    setPlaying: (v: boolean) => void
  ) => {
    if (isPlaying) {
      audioPlayerRef.current?.pause();
      stopBrowserSpeech();
      setPlaying(false);
      return;
    }

    if (url && url !== 'VOICE_MEMO_CAPTURED') {
      try {
        if (!audioPlayerRef.current) audioPlayerRef.current = new Audio(url);
        else audioPlayerRef.current.src = url;
        audioPlayerRef.current.onended = () => setPlaying(false);
        audioPlayerRef.current.onerror = () => {
          setPlaying(false);
          speakBrowserText(fallbackText, currentLang, {
            onStart: () => setPlaying(true),
            onEnd: () => setPlaying(false),
            onError: () => setPlaying(false),
          });
        };
        setPlaying(true);
        audioPlayerRef.current.play().catch(() => {
          speakBrowserText(fallbackText, currentLang, {
            onStart: () => setPlaying(true),
            onEnd: () => setPlaying(false),
            onError: () => setPlaying(false),
          });
        });
        return;
      } catch {}
    }

    speakBrowserText(fallbackText || 'Voice memo recorded on site.', currentLang, {
      onStart: () => setPlaying(true),
      onEnd: () => setPlaying(false),
      onError: () => setPlaying(false),
    });
  };

  const startDeclineVoice = async () => {
    setDeclineVoiceState('recording');
    setDeclineVoiceSeconds(0);
    setDeclineAudioUrl(null);
    declineCaptureRef.current = await startBrowserVoiceCapture({
      lang: currentLang,
      onTick: (sec) => setDeclineVoiceSeconds(sec),
      onTranscript: (txt) => {
        setOtherReasonText(txt);
        setOtherReasonError(false);
      },
      onAudioReady: (url) => setDeclineAudioUrl(url),
    });
  };

  const stopDeclineVoice = () => {
    declineCaptureRef.current?.stop();
    declineCaptureRef.current = null;
    setDeclineVoiceState('recorded');
  };

  const resetDeclineVoice = () => {
    declineCaptureRef.current?.stop();
    declineCaptureRef.current = null;
    audioPlayerRef.current?.pause();
    stopBrowserSpeech();
    setIsPlayingDeclineAudio(false);
    setDeclineVoiceState('idle');
    setDeclineVoiceSeconds(0);
    setDeclineAudioUrl(null);
  };

  const startProofVoice = async () => {
    setProofVoiceState('recording');
    setProofVoiceSeconds(0);
    setProofAudioUrl(null);
    proofCaptureRef.current = await startBrowserVoiceCapture({
      lang: currentLang,
      onTick: (sec) => setProofVoiceSeconds(sec),
      onTranscript: (txt) => setProofVoiceNote(txt),
      onAudioReady: (url) => setProofAudioUrl(url),
    });
  };

  const stopProofVoice = () => {
    proofCaptureRef.current?.stop();
    proofCaptureRef.current = null;
    setProofVoiceState('recorded');
  };

  const resetProofVoice = () => {
    proofCaptureRef.current?.stop();
    proofCaptureRef.current = null;
    audioPlayerRef.current?.pause();
    stopBrowserSpeech();
    setIsPlayingProofAudio(false);
    setProofVoiceState('idle');
    setProofVoiceSeconds(0);
    setProofAudioUrl(null);
  };

  // ---------------------------------------------------------------------------
  // 5. Task Workflow Actions (Accept, Decline, Upload Photos, Submit Proof)
  // ---------------------------------------------------------------------------
  const syncNodalTasksStorage = (taskId: string, updater: (row: any) => any) => {
    try {
      const raw = localStorage.getItem('nir_nodal_tasks');
      if (!raw) return;
      const list = JSON.parse(raw);
      if (!Array.isArray(list)) return;
      const next = list.map((item: any) =>
        item && (String(item.id) === taskId || String(item.sourceRefId) === taskId)
          ? updater(item)
          : item
      );
      localStorage.setItem('nir_nodal_tasks', JSON.stringify(next));
      window.dispatchEvent(new CustomEvent('nir_tasks_updated'));
    } catch {}
  };

  const openTaskModal = (taskId: string, tab: 'details' | 'proof' = 'details') => {
    setActiveModalTaskId(taskId);
    setActiveModalTab(tab);
    setLocationExpanded(false);
    setShowDeclinePanel(false);
    setSelectedDeclineOption('');
    setDeclineValidationError(false);
  };

  const closeTaskModal = () => {
    setActiveModalTaskId(null);
    setShowDeclinePanel(false);
    setShowOtherReasonDialog(false);
  };

  const handleAcceptActiveTask = (stayOnDetails = true) => {
    if (!activeModalTask) return;
    const photoToUse = activeModalTask.beforePhoto || DEFAULT_BEFORE_PHOTO;
    onAcceptTask(activeModalTask.id, photoToUse);
    syncNodalTasksStorage(activeModalTask.id, (t) => ({
      ...t,
      stage: 'in_progress',
      beforePhotoUrl: photoToUse,
    }));

    // Persist Calendar Reminder for accepted task and sync calendar & map focus
    try {
      const remKey = `nir_worker_reminders_${selectedWorker.worker_id}`;
      const existingRaw = localStorage.getItem(remKey);
      const existingMap = existingRaw ? JSON.parse(existingRaw) : {};
      existingMap[activeModalTask.id] = {
        taskId: activeModalTask.id,
        title: activeModalTask.title,
        dueDateIso: activeModalTask.dueDateIso,
        acceptedAt: new Date().toISOString(),
      };
      localStorage.setItem(remKey, JSON.stringify(existingMap));
    } catch {}

    const [y, m] = activeModalTask.dueDateIso.split('-').map(Number);
    if (y && m) {
      setCalendarYear(y);
      setCalendarMonth(m - 1);
      setSelectedDate(activeModalTask.dueDateIso);
    }
    setPinnedTaskId(activeModalTask.id);

    if (!stayOnDetails) setActiveModalTab('proof');
    confetti({ particleCount: 70, spread: 65, origin: { y: 0.65 } });
    showToast(
      `"${activeModalTask.title}" accepted — Calendar reminder added for ${activeModalTask.dueDateDisplay}.`,
      'success'
    );
  };

  const applyDeclineReason = (reason: string) => {
    if (!activeModalTask) return;
    const taskId = activeModalTask.id;
    const taskTitle = activeModalTask.title;
    const fullReason =
      declineVoiceState === 'recorded'
        ? `Voice Memo (${declineVoiceSeconds || 5}s): ${reason}`
        : reason;

    setDeclinedRecords((prev) => ({
      ...prev,
      [taskId]: { complaint: activeModalTask.complaint, reason: fullReason },
    }));

    onBlockTask(taskId, fullReason);
    syncNodalTasksStorage(taskId, (t) => ({
      ...t,
      stage: 'unassigned',
      remedialNotes: `Declined by ${workerName}: ${fullReason}`,
    }));

    setShowDeclinePanel(false);
    setShowOtherReasonDialog(false);
    setOtherReasonText('');
    resetDeclineVoice();
    showToast(`"${taskTitle}" marked Declined & returned to Nodal Officer.`, 'warning');
  };

  const handleConfirmDecline = () => {
    if (!selectedDeclineOption) {
      setDeclineValidationError(true);
      return;
    }
    if (selectedDeclineOption === 'Other') {
      setOtherReasonError(false);
      setShowOtherReasonDialog(true);
      return;
    }
    applyDeclineReason(selectedDeclineOption);
  };

  const handleUndoDecline = () => {
    if (!activeModalTask) return;
    const taskId = activeModalTask.id;
    setDeclinedRecords((prev) => {
      const next = { ...prev };
      delete next[taskId];
      return next;
    });
    syncNodalTasksStorage(taskId, (t) => ({ ...t, stage: 'assigned' }));
    showToast(`"${activeModalTask.title}" restored to Pending.`, 'success');
  };

  const handlePhotoFileChange = (
    slot: 'before' | 'after',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || !activeModalTask) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result;
      if (typeof dataUrl !== 'string') return;
      const nowTime = new Date().toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      });
      setDraftPhotos((prev) => ({
        ...prev,
        [activeModalTask.id]: {
          ...(prev[activeModalTask.id] || {}),
          [slot]: { url: dataUrl, name: file.name, time: nowTime },
        },
      }));
      showToast(`${slot === 'before' ? 'Before' : 'After'} photo uploaded.`, 'success');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleUseFieldSample = (slot: 'before' | 'after') => {
    if (!activeModalTask) return;
    const nowTime = new Date().toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
    setDraftPhotos((prev) => ({
      ...prev,
      [activeModalTask.id]: {
        ...(prev[activeModalTask.id] || {}),
        [slot]: {
          url: slot === 'before' ? DEFAULT_BEFORE_PHOTO : DEFAULT_AFTER_PHOTO,
          name: slot === 'before' ? 'before_site.jpg' : 'after_restored.jpg',
          time: nowTime,
        },
      },
    }));
    showToast(`Loaded sample ${slot} photo.`, 'success');
  };

  const handleRemoveDraftPhoto = (slot: 'before' | 'after') => {
    if (!activeModalTask) return;
    setDraftPhotos((prev) => ({
      ...prev,
      [activeModalTask.id]: {
        ...(prev[activeModalTask.id] || {}),
        [slot]: null,
      },
    }));
  };

  const handleSubmitProof = () => {
    if (!activeModalTask || !activeModalTask.beforePhoto || !activeModalTask.afterPhoto) return;

    const finalBefore = activeModalTask.beforePhoto;
    const finalAfter = activeModalTask.afterPhoto;
    const summary = [
      `Remediation completed by ${workerName}.`,
      proofVoiceNote.trim()
        ? `Voice Memo: "${proofVoiceNote.trim()}"`
        : 'Before & After geotagged evidence uploaded for Field Inspector verification.',
    ].join(' ');

    if (activeModalTask.status === 'Pending' || activeModalTask.status === 'Due') {
      onAcceptTask(activeModalTask.id, finalBefore);
    }

    onCompleteTask(activeModalTask.id, finalAfter, summary, finalBefore);
    syncNodalTasksStorage(activeModalTask.id, (t) => ({
      ...t,
      stage: 'under_verification',
      beforePhotoUrl: finalBefore,
      afterPhotoUrl: finalAfter,
      remedialNotes: summary,
      isCompletedByWorker: true,
      workerCompletedAt: new Date().toISOString(),
    }));

    confetti({ particleCount: 95, spread: 75, origin: { y: 0.55 } });
    showToast(`Proof submitted! "${activeModalTask.title}" sent for verification.`, 'success');
  };

  // ---------------------------------------------------------------------------
  // 6. Calendar Data
  // ---------------------------------------------------------------------------
  const calendarData = useMemo(() => {
    const firstDay = new Date(calendarYear, calendarMonth, 1);
    const lastDay = new Date(calendarYear, calendarMonth + 1, 0);
    const startWeekday = firstDay.getDay();
    const daysInMonth = lastDay.getDate();

    const byDate: Record<string, NormalizedWorkerTask[]> = {};
    allTasks.forEach((t) => {
      if (!byDate[t.dueDateIso]) byDate[t.dueDateIso] = [];
      byDate[t.dueDateIso].push(t);
    });

    return {
      monthLabel: firstDay.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      startWeekday,
      daysInMonth,
      byDate,
    };
  }, [calendarYear, calendarMonth, allTasks]);

  const changeCalendarMonth = (delta: number) => {
    setCalendarMonth((prevM) => {
      const next = prevM + delta;
      if (next < 0) {
        setCalendarYear((y) => y - 1);
        return 11;
      }
      if (next > 11) {
        setCalendarYear((y) => y + 1);
        return 0;
      }
      return next;
    });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (enlargedPhoto) setEnlargedPhoto(null);
      else if (showOtherReasonDialog) setShowOtherReasonDialog(false);
      else if (showFullMapModal) setShowFullMapModal(false);
      else if (activeModalTaskId) closeTaskModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enlargedPhoto, showOtherReasonDialog, showFullMapModal, activeModalTaskId]);

  const tasksForSelectedDate = calendarData.byDate[selectedDate] || [];

  const summarySpeechText = useMemo(() => {
    if (allTasks.length === 0) {
      return `Worker Portal for ${workerName}. No active tasks are assigned right now in ${selectedWorker.district}.`;
    }
    const pendingCount = allTasks.filter((t) => t.status === 'Pending' || t.status === 'Due').length;
    const acceptedCount = allTasks.filter((t) => t.status === 'Accepted').length;
    const first = allTasks[0];
    return `Worker Portal for ${workerName}. Total ${allTasks.length} tasks: ${pendingCount} pending or due, ${acceptedCount} accepted. First task: ${first.title} at ${first.locationLabel}.`;
  }, [allTasks, selectedWorker.district, workerName]);

  // ---------------------------------------------------------------------------
  // RENDER — CLEAN, QUIET & ORGANIZED
  // ---------------------------------------------------------------------------
  return (
    <div className="w-full font-['Plus_Jakarta_Sans',sans-serif] text-slate-800 space-y-6 pb-10">
      {/* Executive Hydro-Marine Worker Header Banner (Matches Nir-ikshan Website Theme) */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#03045E] via-[#023E8A] to-[#0077B6] text-white px-5 sm:px-6 py-4 shadow-md shadow-blue-950/15">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 w-56 h-56 rounded-full bg-[#00B4D8]/20 blur-2xl"
        />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-white/15 border border-sky-200/35 text-white flex items-center justify-center text-sm font-bold shrink-0 shadow-xs backdrop-blur-xs">
              {workerInitials}
            </div>
            <div className="min-w-0">
              <div className="text-base sm:text-lg font-bold tracking-tight text-white truncate">
                {workerName}
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#CAF0F8] mt-0.5">
                <span>Action Worker Workspace</span>
                <span aria-hidden="true">&middot;</span>
                <span>{selectedWorker.district}</span>
                <span aria-hidden="true">&middot;</span>
                <span className="font-mono tabular-nums">{selectedWorker.worker_id}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => handleToggleSpeech(summarySpeechText)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                isSpeaking
                  ? 'bg-[#00B4D8] text-[#03045E] border-[#CAF0F8] shadow-sm'
                  : 'bg-white/12 hover:bg-white/22 text-white border-white/25 backdrop-blur-xs'
              }`}
            >
              {isSpeaking ? (
                <VolumeX className="w-3.5 h-3.5" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-[#CAF0F8]" />
              )}
              <span>{isSpeaking ? 'Stop Voice' : 'Listen to Tasks'}</span>
            </button>

            {onLogout && (
              <button
                type="button"
                onClick={() => {
                  stopBrowserSpeech();
                  onLogout();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-300/35 bg-rose-500/20 hover:bg-rose-500/35 text-rose-50 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main 2-Column Organized Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (7 cols): TASK ASSIGNED */}
        <section className="lg:col-span-7 bg-white border border-sky-200/80 rounded-2xl shadow-sm overflow-hidden flex flex-col">
          {/* Top Bar: Hydro Ice Header + Status Dropdown */}
          <div className="bg-gradient-to-r from-[#EEF7FF] via-[#F7FBFF] to-white border-b border-sky-100 px-4 sm:px-5 pt-3 pb-3 sm:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center">
              <div className="px-1 py-2.5 text-sm font-bold border-b-2 border-[#0077B6] text-[#03045E] inline-flex items-center gap-2">
                <span>Task Assigned</span>
                <span className="text-xs font-semibold font-mono tabular-nums text-[#0077B6]">
                  &middot; {filteredTasks.length}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:pb-2.5">
              <label
                htmlFor="worker-status-filter"
                className="text-xs font-semibold text-[#03045E]/75"
              >
                Status:
              </label>
              <div className="relative">
                <select
                  id="worker-status-filter"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as StatusFilterOption)}
                  className="appearance-none bg-white border border-sky-200 hover:border-[#0077B6] text-[#03045E] text-xs sm:text-sm font-medium rounded-xl pl-3 pr-8 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#0077B6]/20 focus:border-[#0077B6] cursor-pointer transition-colors shadow-2xs"
                >
                  <option value="All">All</option>
                  <option value="Pending">Pending</option>
                  <option value="Accepted">Accepted</option>
                  <option value="Due">Due</option>
                  <option value="Under Verification">Under Verification</option>
                  <option value="Completed">Completed</option>
                  <option value="Declined">Declined</option>
                </select>
                <ChevronDown className="w-4 h-4 text-[#0077B6] pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
              </div>
            </div>
          </div>

          {/* Task List */}
          <div className="divide-y divide-sky-100/80 min-h-[380px]">
            {filteredTasks.length === 0 ? (
              allTasks.length === 0 ? (
                <div className="py-16 px-6 text-center space-y-2.5">
                  <div className="w-11 h-11 rounded-2xl bg-[#E0F4FC] text-[#0077B6] flex items-center justify-center mx-auto border border-sky-200/70">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <p className="text-sm font-semibold text-[#03045E]">No tasks assigned yet</p>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                    Work orders assigned to {workerName} ({selectedWorker.worker_id}) in{' '}
                    {selectedWorker.district} will appear here automatically.
                  </p>
                </div>
              ) : (
                <div className="py-16 px-6 text-center space-y-2">
                  <p className="text-sm font-semibold text-[#03045E]">No tasks found</p>
                  <p className="text-xs text-slate-500">
                    Try selecting a different status from the filter above.
                  </p>
                </div>
              )
            ) : (
              filteredTasks.map((task) => {
                const isDeclined = task.status === 'Declined';
                const proofCount = (task.beforePhoto ? 1 : 0) + (task.afterPhoto ? 1 : 0);

                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => openTaskModal(task.id, 'details')}
                    className="w-full text-left px-4 sm:px-5 py-4 hover:bg-[#F0F9FF]/75 active:bg-[#E6F4FC]/80 transition-colors flex items-center justify-between gap-4 group cursor-pointer focus:outline-none focus-visible:bg-[#EEF7FF]"
                  >
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-sm font-semibold truncate transition-colors ${
                          isDeclined
                            ? 'text-slate-400 line-through'
                            : 'text-slate-900 group-hover:text-[#0077B6]'
                        }`}
                      >
                        {task.title}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1 tabular-nums text-[#03045E]/80 font-medium">
                          <Calendar className="w-3.5 h-3.5 text-[#0077B6]" />
                          <span>Due {task.dueDateDisplay}</span>
                        </span>
                        <span className="hidden sm:inline text-sky-300" aria-hidden="true">
                          &middot;
                        </span>
                        <span className="truncate max-w-[200px] sm:max-w-[240px] text-slate-500">
                          {task.locationLabel}
                        </span>
                        {proofCount > 0 && (
                          <span className="text-[11px] font-medium text-[#0077B6] tabular-nums">
                            &middot; {proofCount}/2 photos
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg whitespace-nowrap ${getStatusBadgeClass(
                          task.status
                        )}`}
                      >
                        {task.status}
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-[#0077B6] transition-colors" />
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Hydro-tinted List Footer */}
          <div className="bg-[#F4FAFF] border-t border-sky-100 px-5 py-2.5 flex items-center justify-between text-xs text-[#03045E]/75 font-medium">
            <span className="tabular-nums">
              Showing {filteredTasks.length} {filteredTasks.length === 1 ? 'task' : 'tasks'}
            </span>
            <span className="hidden sm:inline">
              Click any task to accept, decline, or upload proof
            </span>
          </div>
        </section>

        {/* RIGHT COLUMN (5 cols): CALENDAR VIEW + MY WORK MAP */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          {/* Top Card: Calendar View (Hydro-Marine Header Band) */}
          <section className="bg-white border border-sky-200/80 rounded-2xl shadow-sm overflow-hidden">
            <div className="bg-gradient-to-r from-[#03045E] to-[#0077B6] px-5 py-3.5 text-white flex items-center justify-between">
              <h2 className="text-sm font-bold tracking-tight text-white">Calendar View</h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => changeCalendarMonth(-1)}
                  aria-label="Previous month"
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs sm:text-sm font-semibold text-white min-w-[115px] text-center tabular-nums">
                  {calendarData.monthLabel}
                </span>
                <button
                  type="button"
                  onClick={() => changeCalendarMonth(1)}
                  aria-label="Next month"
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-5">
              {/* Day Headers */}
              <div className="grid grid-cols-7 gap-1 text-center mb-1.5">
                {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
                  <div key={d} className="text-[11px] font-semibold text-[#0077B6] py-1">
                    {d}
                  </div>
                ))}
              </div>

              {/* Calendar Grid */}
              <div className="grid grid-cols-7 gap-1">
                {Array.from({ length: calendarData.startWeekday }).map((_, i) => (
                  <div key={`empty-${i}`} className="h-9" />
                ))}

                {Array.from({ length: calendarData.daysInMonth }).map((_, idx) => {
                  const day = idx + 1;
                  const mm = String(calendarMonth + 1).padStart(2, '0');
                  const dd = String(day).padStart(2, '0');
                  const isoDate = `${calendarYear}-${mm}-${dd}`;
                  const dayTasks = (calendarData.byDate[isoDate] || []).filter(
                    (t) => t.status !== 'Declined'
                  );
                  const acceptedCountOnDay = dayTasks.filter(
                    (t) => t.status === 'Accepted'
                  ).length;
                  const hasAcceptedReminder = acceptedCountOnDay > 0;
                  const isSelected = selectedDate === isoDate;
                  const isToday = isoDate === todayIso;

                  return (
                    <button
                      key={isoDate}
                      type="button"
                      onClick={() => setSelectedDate(isoDate)}
                      title={
                        hasAcceptedReminder
                          ? `${acceptedCountOnDay} Accepted Work Reminder(s) on ${formatShortDate(isoDate)}`
                          : dayTasks.length > 0
                          ? `${dayTasks.length} task(s) on ${formatShortDate(isoDate)}`
                          : undefined
                      }
                      className={`relative h-9 w-full rounded-xl text-xs font-medium flex flex-col items-center justify-center transition-all cursor-pointer tabular-nums focus:outline-none ${
                        isSelected
                          ? 'bg-gradient-to-br from-[#03045E] to-[#0077B6] text-white shadow-sm font-semibold'
                          : hasAcceptedReminder
                          ? 'bg-emerald-50 text-emerald-900 border border-emerald-300 font-semibold hover:bg-emerald-100/75'
                          : dayTasks.length > 0
                          ? 'bg-[#EAF6FC] text-[#03045E] border border-sky-200 font-semibold hover:bg-[#DCF0FA]'
                          : isToday
                          ? 'bg-[#CAF0F8]/60 text-[#03045E] border border-[#00B4D8]/50 font-semibold'
                          : 'text-slate-700 hover:bg-[#F0F9FF]'
                      }`}
                    >
                      <span>{day}</span>
                      <span
                        className={`w-1.5 h-1.5 rounded-full mt-0.5 ${
                          hasAcceptedReminder
                            ? isSelected
                              ? 'bg-emerald-300'
                              : 'bg-emerald-600'
                            : dayTasks.length > 0
                            ? isSelected
                              ? 'bg-[#CAF0F8]'
                              : 'bg-[#0077B6]'
                            : 'opacity-0'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              {/* Compact Calendar Key */}
              <div className="mt-3 flex items-center justify-between text-[11px] font-medium text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600" />
                  <span>Accepted Reminder</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#0077B6]" />
                  <span>Assigned Work</span>
                </span>
              </div>

              {/* Selected Date Tasks Section */}
              <div className="mt-4 pt-4 border-t border-sky-100">
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="text-xs font-bold text-[#03045E]">
                    Tasks on {formatShortDate(selectedDate)}
                  </h3>
                  {tasksForSelectedDate.length > 0 && (
                    <span className="text-[11px] font-semibold text-[#0077B6] tabular-nums">
                      {tasksForSelectedDate.length}{' '}
                      {tasksForSelectedDate.length === 1 ? 'task' : 'tasks'}
                    </span>
                  )}
                </div>

              {tasksForSelectedDate.length > 0 ? (
                <div className="space-y-2">
                  {tasksForSelectedDate.map((t) => {
                    const isDeclined = t.status === 'Declined';
                    const isAccepted = t.status === 'Accepted';
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setPinnedTaskId(t.id);
                          openTaskModal(t.id, 'details');
                        }}
                        className={`w-full text-left p-2.5 rounded-xl border transition-colors flex items-center justify-between gap-2.5 group cursor-pointer focus:outline-none ${
                          isAccepted
                            ? 'border-emerald-200 bg-emerald-50/55 hover:bg-emerald-50 hover:border-emerald-300'
                            : 'border-sky-200/75 bg-[#F7FBFF] hover:bg-[#EDF7FE] hover:border-[#0077B6]/40'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div
                            className={`text-xs font-semibold truncate transition-colors ${
                              isDeclined
                                ? 'text-slate-400 line-through'
                                : 'text-slate-900 group-hover:text-[#0077B6]'
                            }`}
                          >
                            {t.title}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            {isAccepted && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800">
                                <Bell className="w-2.5 h-2.5" />
                                <span>Reminder</span>
                              </span>
                            )}
                            <span
                              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${getStatusBadgeClass(
                                t.status
                              )}`}
                            >
                              {t.status}
                            </span>
                            <span className="text-[11px] text-slate-500 truncate">
                              {t.locationLabel}
                            </span>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-[#0077B6] shrink-0 transition-colors" />
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="py-3.5 px-3 rounded-xl bg-[#F8FBFF] border border-dashed border-sky-200 text-center">
                  <p className="text-xs text-slate-400">No tasks scheduled for this date.</p>
                </div>
              )}
            </div>

            {/* Accepted Work Calendar Reminders Strip */}
            <div className="mt-4 pt-4 border-t border-sky-100">
              <div className="flex items-center justify-between mb-2">
                <div className="inline-flex items-center gap-1.5">
                  <BellRing className="w-3.5 h-3.5 text-emerald-600" />
                  <h3 className="text-xs font-bold text-[#03045E]">
                    Accepted Work Reminders
                  </h3>
                </div>
                <span className="text-xs font-semibold text-emerald-700 tabular-nums">
                  {acceptedReminders.length}
                </span>
              </div>

              {acceptedReminders.length > 0 ? (
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
                  {acceptedReminders.map((rem) => (
                    <div
                      key={rem.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-emerald-50/55 border border-emerald-200"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          const [y, m] = rem.dueDateIso.split('-').map(Number);
                          if (y && m) {
                            setCalendarYear(y);
                            setCalendarMonth(m - 1);
                            setSelectedDate(rem.dueDateIso);
                          }
                          setPinnedTaskId(rem.id);
                          openTaskModal(rem.id, 'details');
                        }}
                        className="min-w-0 flex-1 text-left cursor-pointer group"
                      >
                        <div className="text-xs font-semibold text-slate-900 truncate group-hover:text-[#0077B6]">
                          {rem.title}
                        </div>
                        <div className="text-[11px] text-emerald-700 font-medium tabular-nums">
                          Reminder &middot; Due {rem.dueDateDisplay}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPinnedTaskId(rem.id);
                          showToast(`Highlighted "${rem.title}" on your map.`, 'success');
                        }}
                        className="shrink-0 px-2.5 py-1 rounded-lg bg-white border border-emerald-300 hover:bg-emerald-600 hover:text-white text-[11px] font-semibold text-emerald-800 cursor-pointer transition-colors"
                      >
                        Highlight
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-slate-500">
                  Accept an assigned task to set an automatic Calendar reminder.
                </p>
              )}
            </div>
            </div>
          </section>

          {/* Bottom Card: Strict Worker-Only Highlighted Map */}
          <section className="bg-white border border-sky-200/80 rounded-2xl shadow-sm overflow-hidden">
            <div className="bg-gradient-to-r from-[#EEF7FF] to-[#E3F4FC] border-b border-sky-100 px-5 py-3.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-[#03045E]">My Work Map</h2>
                <p className="text-[11px] font-medium text-[#0077B6]">
                  Only your assigned &amp; accepted work sites
                </p>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                {pinnedTask && (
                  <button
                    type="button"
                    onClick={() => setPinnedTaskId(null)}
                    className="text-xs font-semibold text-[#0077B6] hover:text-[#03045E] transition-colors cursor-pointer"
                  >
                    Show All
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowFullMapModal(true)}
                  className="px-3 py-1.5 rounded-lg bg-[#03045E] hover:bg-[#0077B6] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  Expand Map
                </button>
              </div>
            </div>

            <div className="p-5 space-y-3.5">
              <EngineerRealSatelliteMap
                lat={pinnedTask ? pinnedTask.lat : workerDistrictCenter.lat}
                lng={pinnedTask ? pinnedTask.lng : workerDistrictCenter.lng}
                title={pinnedTask ? pinnedTask.title : `${workerName} Work Zone`}
                mandal={pinnedTask?.complaint.mandal || selectedWorker.district}
                markers={workerMapMarkers}
                selectedMarkerId={pinnedTaskId}
                onSelectMarker={(id) => {
                  setPinnedTaskId(id);
                }}
                onExpand={() => setShowFullMapModal(true)}
                heightClass="h-56"
              />

              {pinnedTask ? (
                <div className="bg-[#F6FAFF] border border-sky-200 rounded-xl p-3.5">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[11px] font-bold text-[#0077B6]">
                      Highlighted Work Location
                    </span>
                    <button
                      type="button"
                      onClick={() => openTaskModal(pinnedTask.id, 'details')}
                      className="text-xs font-semibold text-[#03045E] hover:text-[#0077B6] cursor-pointer"
                    >
                      Open Task &rarr;
                    </button>
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 truncate">
                    {pinnedTask.title}
                  </h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {pinnedTask.address}
                  </p>
                  <div className="mt-2 inline-flex items-center gap-1.5 bg-white border border-sky-200 rounded-lg px-2.5 py-1 text-[11px] font-mono text-[#03045E] tabular-nums">
                    {pinnedTask.lat.toFixed(4)}° N, {pinnedTask.lng.toFixed(4)}° E
                  </div>
                </div>
              ) : workerMapMarkers.length > 0 ? (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-[#03045E]/75">
                    Your highlighted work locations ({workerMapMarkers.length}):
                  </div>
                  <div className="max-h-36 overflow-y-auto space-y-1.5 pr-0.5">
                    {workerMapMarkers.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPinnedTaskId(m.id)}
                        className="w-full text-left px-3 py-2 rounded-xl border border-sky-200/80 bg-[#F7FBFF] hover:bg-[#EAF6FC] hover:border-[#0077B6]/40 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              m.status === 'Accepted'
                                ? 'bg-emerald-600'
                                : m.status === 'Pending' || m.status === 'Due'
                                ? 'bg-amber-500'
                                : 'bg-[#0077B6]'
                            }`}
                          />
                          <span className="text-xs font-medium text-slate-800 truncate">
                            {m.title}
                          </span>
                        </div>
                        <span className="text-[11px] font-semibold text-[#0077B6] shrink-0">
                          {m.status}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="py-2.5 px-3 rounded-xl bg-[#F7FBFF] border border-sky-200/75 text-center">
                  <p className="text-xs text-slate-600">
                    Showing {selectedWorker.district} grid. Your assigned &amp; accepted work sites
                    will highlight here automatically.
                  </p>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* =================================================================== */}
      {/* 2-TAB TASK MODAL (Task Details & Work Proof)                        */}
      {/* =================================================================== */}
      {activeModalTask && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-4 bg-slate-900/45 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={closeTaskModal}
        >
          <div
            className="bg-white border border-sky-200 rounded-2xl shadow-2xl w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Hydro-Marine Modal Header */}
            <div className="bg-gradient-to-r from-[#03045E] via-[#023E8A] to-[#0077B6] text-white px-5 py-3.5 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-semibold text-[#CAF0F8]">Task Assigned</span>
                <span className="text-white/40" aria-hidden="true">&middot;</span>
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-lg bg-white/15 border border-white/25 text-white">
                  {activeModalTask.status}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    handleToggleSpeech(
                      `Task ${activeModalTask.title}. Location: ${activeModalTask.locationLabel}. Due ${activeModalTask.dueDateDisplay}. ${activeModalTask.description}`
                    )
                  }
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                    isSpeaking
                      ? 'bg-[#00B4D8] text-[#03045E]'
                      : 'bg-white/15 hover:bg-white/25 text-white border border-white/20'
                  }`}
                  title="Listen to task briefing (No API key required)"
                >
                  {isSpeaking ? (
                    <VolumeX className="w-3.5 h-3.5" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 text-[#CAF0F8]" />
                  )}
                  <span>{isSpeaking ? 'Stop' : 'Listen'}</span>
                </button>

                <button
                  type="button"
                  onClick={closeTaskModal}
                  aria-label="Close modal"
                  className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Tabs Strip */}
            <div className="bg-[#F6FAFF] border-b border-sky-100 px-5 pt-2.5 shrink-0">
              <div className="flex items-center gap-5" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeModalTab === 'details'}
                  onClick={() => setActiveModalTab('details')}
                  className={`pb-2.5 text-sm border-b-2 transition-colors focus:outline-none cursor-pointer ${
                    activeModalTab === 'details'
                      ? 'font-bold border-[#0077B6] text-[#03045E]'
                      : 'font-medium border-transparent text-slate-500 hover:text-[#03045E]'
                  }`}
                >
                  Task Details
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeModalTab === 'proof'}
                  onClick={() => setActiveModalTab('proof')}
                  className={`pb-2.5 text-sm border-b-2 transition-colors focus:outline-none cursor-pointer inline-flex items-center gap-1.5 ${
                    activeModalTab === 'proof'
                      ? 'font-bold border-[#0077B6] text-[#03045E]'
                      : 'font-medium border-transparent text-slate-500 hover:text-[#03045E]'
                  }`}
                >
                  <span>Work Proof</span>
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md tabular-nums ${
                      activeModalTask.beforePhoto && activeModalTask.afterPhoto
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-sky-100 text-[#0077B6]'
                    }`}
                  >
                    {(activeModalTask.beforePhoto ? 1 : 0) +
                      (activeModalTask.afterPhoto ? 1 : 0)}
                    /2
                  </span>
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="overflow-y-auto flex-1">
              {/* TAB 1: TASK DETAILS */}
              {activeModalTab === 'details' && (
                <div>
                  {activeModalTask.status === 'Declined' && (
                    <div className="px-5 py-3 bg-rose-50 border-b border-rose-200 flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        <div className="text-xs">
                          <p className="font-semibold text-rose-800">Task Declined</p>
                          <p className="text-rose-700 mt-0.5">
                            Reason: {activeModalTask.declineReason || 'No reason provided.'}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleUndoDecline}
                        className="shrink-0 text-xs font-medium text-rose-700 hover:text-rose-900 underline underline-offset-2 cursor-pointer"
                      >
                        Undo
                      </button>
                    </div>
                  )}

                  {activeModalTask.status === 'Accepted' && (
                    <div className="px-5 py-3 bg-[#EEF0FF]/70 border-b border-[#C7CCF0] flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-xs text-[#03045E]">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span className="font-medium">
                          Task accepted. Upload before &amp; after photos when ready.
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveModalTab('proof')}
                        className="shrink-0 text-xs font-semibold text-[#03045E] hover:underline underline-offset-2 cursor-pointer"
                      >
                        Go to Work Proof &rarr;
                      </button>
                    </div>
                  )}

                  {activeModalTask.status === 'Under Verification' && (
                    <div className="px-5 py-3 bg-sky-50 border-b border-sky-200 text-xs text-[#0077B6] font-medium">
                      Submitted to Field Inspector ({activeModalTask.inspectorName}) for on-site
                      verification.
                    </div>
                  )}

                  {activeModalTask.status === 'Completed' && (
                    <div className="px-5 py-3 bg-emerald-50 border-b border-emerald-200 text-xs text-emerald-800 font-medium">
                      Statutorily verified and closed by District Nodal Officer.
                    </div>
                  )}

                  {/* 4 Clean Rows */}
                  <div className="divide-y divide-slate-100">
                    {/* Row 1: Task Name */}
                    <div className="px-5 py-3.5">
                      <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider mb-1">
                        Task Name
                      </div>
                      <div className="text-sm sm:text-base font-semibold text-slate-900">
                        {activeModalTask.title}
                      </div>
                    </div>

                    {/* Row 2: Location (Expandable) */}
                    <div className="px-5 py-3.5">
                      <button
                        type="button"
                        onClick={() => setLocationExpanded((v) => !v)}
                        aria-expanded={locationExpanded}
                        className="w-full text-left group focus:outline-none cursor-pointer"
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider mb-1">
                              Location
                            </div>
                            <div className="flex items-center gap-1.5 text-sm font-medium text-[#03045E] group-hover:underline">
                              <MapPin className="w-4 h-4 shrink-0" />
                              <span>{activeModalTask.locationLabel}</span>
                            </div>
                          </div>
                          <span className="text-xs text-slate-400 group-hover:text-slate-600 flex items-center gap-1 shrink-0 ml-2">
                            <span>Details</span>
                            <ChevronDown
                              className={`w-4 h-4 transition-transform duration-200 ${
                                locationExpanded ? 'rotate-180' : ''
                              }`}
                            />
                          </span>
                        </div>
                      </button>

                      {locationExpanded && (
                        <div className="mt-3 bg-[#F6FAFF] border border-sky-200 rounded-xl p-3.5">
                          <div className="space-y-1.5 text-xs">
                            <div>
                              <span className="text-[#0077B6] font-semibold">Address: </span>
                              <span className="text-slate-700">{activeModalTask.address}</span>
                            </div>
                            <div>
                              <span className="text-[#0077B6] font-semibold">Coordinates: </span>
                              <span className="font-mono text-[#03045E] tabular-nums">
                                {activeModalTask.lat.toFixed(4)}° N, {activeModalTask.lng.toFixed(4)}° E
                              </span>
                            </div>
                          </div>

                          <div className="mt-3.5 flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setPinnedTaskId(activeModalTask.id);
                                closeTaskModal();
                                showToast(`Pinned "${activeModalTask.title}" on map.`, 'success');
                              }}
                              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#03045E] to-[#0077B6] hover:from-[#020344] hover:to-[#005F94] text-white text-xs font-semibold shadow-xs transition-all cursor-pointer"
                            >
                              <Navigation className="w-3.5 h-3.5" />
                              <span>View in Map</span>
                            </button>
                            <a
                              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                                `${activeModalTask.lat},${activeModalTask.lng}`
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-sky-50 text-[#03045E] border border-sky-200 text-xs font-semibold transition-colors"
                            >
                              <ExternalLink className="w-3.5 h-3.5 text-[#0077B6]" />
                              <span>Open Google Maps</span>
                            </a>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Row 3: Due Date */}
                    <div className="px-5 py-3.5">
                      <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider mb-1">
                        Due Date
                      </div>
                      <div className="text-sm text-slate-700 font-medium tabular-nums">
                        {activeModalTask.dueDateDisplay}
                      </div>
                    </div>

                    {/* Row 4: Description */}
                    <div className="px-5 py-3.5">
                      <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider mb-1">
                        Description
                      </div>
                      <p className="text-sm text-slate-600 leading-relaxed">
                        {activeModalTask.description}
                      </p>
                    </div>
                  </div>

                  {/* Built-in Structured Decline Panel */}
                  {showDeclinePanel && (
                    <div className="px-5 py-4 bg-rose-50/60 border-t border-rose-200">
                      <div className="flex items-center justify-between mb-2.5">
                        <h3 className="text-xs font-semibold text-rose-900">
                          Select a reason for declining
                        </h3>
                        <button
                          type="button"
                          onClick={() => {
                            setShowDeclinePanel(false);
                            setDeclineValidationError(false);
                          }}
                          className="text-xs text-slate-500 hover:text-slate-700 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>

                      <div className="space-y-2">
                        {DECLINE_REASONS.map((reason) => (
                          <label
                            key={reason}
                            className="flex items-center gap-2.5 p-2.5 rounded-lg bg-white border border-slate-200 hover:border-rose-300 cursor-pointer text-xs text-slate-700 transition-colors"
                          >
                            <input
                              type="radio"
                              name="decline-reason"
                              value={reason}
                              checked={selectedDeclineOption === reason}
                              onChange={() => {
                                setSelectedDeclineOption(reason);
                                setDeclineValidationError(false);
                              }}
                              className="accent-rose-600"
                            />
                            <span>{reason}</span>
                          </label>
                        ))}

                        <label className="flex items-center justify-between gap-2.5 p-2.5 rounded-lg bg-white border border-slate-200 hover:border-rose-300 cursor-pointer text-xs text-slate-700 transition-colors">
                          <span className="flex items-center gap-2.5">
                            <input
                              type="radio"
                              name="decline-reason"
                              value="Other"
                              checked={selectedDeclineOption === 'Other'}
                              onChange={() => {
                                setSelectedDeclineOption('Other');
                                setDeclineValidationError(false);
                                setOtherReasonError(false);
                                setShowOtherReasonDialog(true);
                              }}
                              className="accent-rose-600"
                            />
                            <span className="font-medium">Other (speak voice note or type)</span>
                          </span>
                          <span className="text-[11px] text-rose-600 font-medium inline-flex items-center gap-1">
                            <Mic className="w-3 h-3" /> Opens dialog &rarr;
                          </span>
                        </label>
                      </div>

                      {declineValidationError && (
                        <p className="text-[11px] text-rose-700 mt-2">
                          Please select a reason before confirming.
                        </p>
                      )}

                      <div className="mt-3.5 flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowDeclinePanel(false)}
                          className="px-3.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={handleConfirmDecline}
                          className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium shadow-xs transition-colors cursor-pointer"
                        >
                          Confirm Decline
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: WORK PROOF (Photo Upload + Zero-API Voice Note) */}
              {activeModalTab === 'proof' && (
                <div className="p-5 space-y-4">
                  {(activeModalTask.status === 'Pending' ||
                    activeModalTask.status === 'Due') && (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-3">
                      <div className="text-xs text-amber-800">
                        <span className="font-semibold">Tip:</span> Accept this task first before
                        starting work.
                      </div>
                      <button
                        type="button"
                        onClick={() => handleAcceptActiveTask(false)}
                        className="shrink-0 px-3 py-1.5 rounded-lg bg-[#03045E] hover:bg-[#020344] text-white text-xs font-medium transition-colors cursor-pointer"
                      >
                        Accept Now
                      </button>
                    </div>
                  )}

                  {/* Slot 1: Before Photo */}
                  <div className="border border-sky-200/80 rounded-xl p-4 bg-[#F7FBFF]">
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <div>
                        <h3 className="text-xs font-bold text-[#03045E]">
                          1. Before: Start of Work
                        </h3>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Picture of the waterbody / site when first starting work.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleUseFieldSample('before')}
                        className="shrink-0 text-[11px] font-semibold text-[#0077B6] hover:text-[#03045E] hover:underline underline-offset-2 cursor-pointer"
                      >
                        Load Sample Image
                      </button>
                    </div>

                    <input
                      id="worker-before-input"
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={(e) => handlePhotoFileChange('before', e)}
                      className="hidden"
                    />

                    {activeModalTask.beforePhoto ? (
                      <div className="mt-2 bg-white border border-sky-200 rounded-xl p-2.5 flex items-center gap-3">
                        <img
                          src={activeModalTask.beforePhoto}
                          alt="Before work preview"
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).src = DEFAULT_BEFORE_PHOTO;
                          }}
                          onClick={() =>
                            setEnlargedPhoto({
                              url: activeModalTask.beforePhoto!,
                              title: 'Before Work Photo',
                            })
                          }
                          className="w-16 h-16 rounded-lg object-cover border border-sky-200 shrink-0 cursor-pointer"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-[#03045E] truncate">
                            Before Work Photo
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {activeModalTask.beforeUploadedAt
                              ? `Uploaded ${activeModalTask.beforeUploadedAt}`
                              : 'Site baseline photo attached'}
                          </p>
                          <div className="mt-1.5 flex items-center gap-3">
                            <label
                              htmlFor="worker-before-input"
                              className="text-[11px] font-semibold text-[#0077B6] hover:text-[#03045E] hover:underline cursor-pointer"
                            >
                              Change
                            </label>
                            <button
                              type="button"
                              onClick={() => handleRemoveDraftPhoto('before')}
                              className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <label
                        htmlFor="worker-before-input"
                        className="mt-2 flex flex-col items-center justify-center border border-dashed border-sky-300 bg-white hover:bg-[#EFF8FF] rounded-xl py-6 px-4 cursor-pointer transition-colors"
                      >
                        <div className="w-9 h-9 rounded-full bg-[#E0F4FC] text-[#0077B6] flex items-center justify-center mb-2">
                          <Camera className="w-4 h-4" />
                        </div>
                        <span className="text-xs font-semibold text-[#03045E]">
                          Click to upload &ldquo;Before&rdquo; photo
                        </span>
                        <span className="text-[11px] text-slate-500 mt-0.5">
                          JPG, PNG, or WEBP
                        </span>
                      </label>
                    )}
                  </div>

                  {/* Slot 2: After Photo */}
                  <div className="border border-sky-200/80 rounded-xl p-4 bg-[#F7FBFF]">
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <div>
                        <h3 className="text-xs font-bold text-[#03045E]">
                          2. After: Cleaned / Fixed Waterbody
                        </h3>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Picture of the cleaned or repaired waterbody after finishing.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleUseFieldSample('after')}
                        className="shrink-0 text-[11px] font-semibold text-[#0077B6] hover:text-[#03045E] hover:underline underline-offset-2 cursor-pointer"
                      >
                        Load Sample Image
                      </button>
                    </div>

                    <input
                      id="worker-after-input"
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={(e) => handlePhotoFileChange('after', e)}
                      className="hidden"
                    />

                    {activeModalTask.afterPhoto ? (
                      <div className="mt-2 bg-white border border-sky-200 rounded-xl p-2.5 flex items-center gap-3">
                        <img
                          src={activeModalTask.afterPhoto}
                          alt="After work preview"
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).src = DEFAULT_AFTER_PHOTO;
                          }}
                          onClick={() =>
                            setEnlargedPhoto({
                              url: activeModalTask.afterPhoto!,
                              title: 'After Work Photo',
                            })
                          }
                          className="w-16 h-16 rounded-lg object-cover border border-sky-200 shrink-0 cursor-pointer"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-[#03045E] truncate">
                            After Work Photo
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {activeModalTask.afterUploadedAt
                              ? `Uploaded ${activeModalTask.afterUploadedAt}`
                              : 'Cleaned waterbody photo attached'}
                          </p>
                          <div className="mt-1.5 flex items-center gap-3">
                            <label
                              htmlFor="worker-after-input"
                              className="text-[11px] font-semibold text-[#0077B6] hover:text-[#03045E] hover:underline cursor-pointer"
                            >
                              Change
                            </label>
                            <button
                              type="button"
                              onClick={() => handleRemoveDraftPhoto('after')}
                              className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <label
                        htmlFor="worker-after-input"
                        className="mt-2 flex flex-col items-center justify-center border border-dashed border-emerald-300 bg-white hover:bg-emerald-50/40 rounded-xl py-6 px-4 cursor-pointer transition-colors"
                      >
                        <div className="w-9 h-9 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center mb-2">
                          <Camera className="w-4 h-4" />
                        </div>
                        <span className="text-xs font-semibold text-[#03045E]">
                          Click to upload &ldquo;After&rdquo; photo
                        </span>
                        <span className="text-[11px] text-slate-500 mt-0.5">
                          JPG, PNG, or WEBP
                        </span>
                      </label>
                    )}
                  </div>

                  {/* Optional Voice Note (Zero API Key) */}
                  <div className="border border-sky-200/80 rounded-xl p-4 bg-[#F7FBFF] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#03045E] inline-flex items-center gap-1.5">
                        <Mic className="w-3.5 h-3.5 text-[#0077B6]" />
                        <span>Voice Note (Optional)</span>
                      </span>
                      <span className="text-[11px] font-mono text-[#0077B6] tabular-nums">
                        00:{String(proofVoiceSeconds).padStart(2, '0')}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {proofVoiceState !== 'recording' ? (
                        <button
                          type="button"
                          onClick={startProofVoice}
                          className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Mic className="w-3.5 h-3.5 text-[#03045E]" />
                          <span>
                            {proofVoiceState === 'recorded' ? 'Re-record' : 'Record Voice Note'}
                          </span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={stopProofVoice}
                          className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Square className="w-3 h-3 fill-white" />
                          <span>Stop</span>
                        </button>
                      )}

                      {proofVoiceState === 'recorded' && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              togglePlayAudio(
                                proofAudioUrl,
                                proofVoiceNote || `Work completed on ${activeModalTask.title}.`,
                                isPlayingProofAudio,
                                setIsPlayingProofAudio
                              )
                            }
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            {isPlayingProofAudio ? (
                              <>
                                <Pause className="w-3 h-3" />
                                <span>Pause</span>
                              </>
                            ) : (
                              <>
                                <Play className="w-3 h-3" />
                                <span>Play</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={resetProofVoice}
                            aria-label="Delete voice note"
                            className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>

                    {proofVoiceNote && (
                      <p className="text-xs text-slate-600 bg-white border border-slate-200 rounded-lg px-3 py-2">
                        &ldquo;{proofVoiceNote}&rdquo;
                      </p>
                    )}
                  </div>

                  {/* Submit Proof Button */}
                  <div className="pt-1">
                    <button
                      type="button"
                      disabled={
                        !activeModalTask.beforePhoto ||
                        !activeModalTask.afterPhoto ||
                        activeModalTask.status === 'Under Verification' ||
                        activeModalTask.status === 'Completed'
                      }
                      onClick={handleSubmitProof}
                      className="w-full py-2.5 px-4 rounded-xl text-xs sm:text-sm font-semibold transition-all disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed bg-gradient-to-r from-[#03045E] to-[#0077B6] hover:from-[#020344] hover:to-[#005F94] text-white shadow-sm cursor-pointer"
                    >
                      {activeModalTask.status === 'Under Verification'
                        ? 'Proof Submitted — Awaiting Verification'
                        : activeModalTask.status === 'Completed'
                        ? 'Proof Submitted — Task Completed'
                        : 'Submit Proof & Mark Completed'}
                    </button>
                    <p className="text-[11px] text-center text-slate-500 mt-1.5">
                      {activeModalTask.beforePhoto && activeModalTask.afterPhoto
                        ? 'Both photos uploaded. Ready to submit.'
                        : 'Upload both Before and After photos to enable completion.'}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3 bg-[#F6FAFF] border-t border-sky-100 flex flex-wrap items-center justify-between gap-2 shrink-0">
              {activeModalTab === 'details' &&
                (activeModalTask.status === 'Pending' ||
                  activeModalTask.status === 'Due') && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleAcceptActiveTask(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Accept Task</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowDeclinePanel(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Decline Task</span>
                    </button>
                  </div>
                )}

              <button
                type="button"
                onClick={closeTaskModal}
                className="ml-auto px-4 py-2 rounded-xl bg-white border border-sky-200 text-xs font-semibold text-[#03045E] hover:bg-sky-50 transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* CUSTOM "OTHER" DECLINE REASON + ZERO-API VOICE DIALOG               */}
      {/* =================================================================== */}
      {showOtherReasonDialog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowOtherReasonDialog(false)}
        >
          <div
            className="bg-white border border-sky-200 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-[#03045E] to-[#0077B6] text-white px-5 py-3.5 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Specify Decline Reason</h3>
              <button
                type="button"
                onClick={() => setShowOtherReasonDialog(false)}
                aria-label="Close dialog"
                className="p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              {/* Zero-API Voice Recorder Row */}
              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex items-center gap-2">
                  {declineVoiceState !== 'recording' ? (
                    <button
                      type="button"
                      onClick={startDeclineVoice}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-rose-50 hover:text-rose-700 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Mic className="w-3.5 h-3.5 text-rose-600" />
                      <span>
                        {declineVoiceState === 'recorded' ? 'Re-record Voice' : 'Record Voice Note'}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopDeclineVoice}
                      className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Square className="w-3 h-3 fill-white" />
                      <span>Stop</span>
                    </button>
                  )}

                  {declineVoiceState === 'recorded' && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          togglePlayAudio(
                            declineAudioUrl,
                            otherReasonText || 'Voice explanation recorded.',
                            isPlayingDeclineAudio,
                            setIsPlayingDeclineAudio
                          )
                        }
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        {isPlayingDeclineAudio ? (
                          <Pause className="w-3 h-3" />
                        ) : (
                          <Play className="w-3 h-3" />
                        )}
                        <span>{isPlayingDeclineAudio ? 'Pause' : 'Play'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={resetDeclineVoice}
                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>

                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                  00:{String(declineVoiceSeconds).padStart(2, '0')}
                </span>
              </div>

              <div>
                <label
                  htmlFor="other-reason-textarea"
                  className="block text-xs font-medium text-slate-600 mb-2"
                >
                  Please describe why you are unable to take this task:
                </label>
                <textarea
                  id="other-reason-textarea"
                  rows={4}
                  value={otherReasonText}
                  onChange={(e) => {
                    setOtherReasonText(e.target.value);
                    setOtherReasonError(false);
                  }}
                  placeholder="Speak using mic above or type reason..."
                  className="w-full px-3 py-2.5 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#03045E]/15 focus:border-[#03045E] resize-none"
                />
                {otherReasonError && (
                  <p className="text-[11px] text-rose-600 mt-1.5">
                    Please enter a reason or record a voice note before saving.
                  </p>
                )}
              </div>
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowOtherReasonDialog(false)}
                className="px-3.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const reason = otherReasonText.trim();
                  if (!reason && declineVoiceState !== 'recorded') {
                    setOtherReasonError(true);
                    return;
                  }
                  applyDeclineReason(reason || 'Voice note explanation attached.');
                }}
                className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium shadow-xs transition-colors cursor-pointer"
              >
                Save Reason &amp; Decline
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Photo Preview Lightbox */}
      {enlargedPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 cursor-pointer"
          onClick={() => setEnlargedPhoto(null)}
        >
          <div
            className="max-w-3xl w-full bg-slate-900 rounded-2xl overflow-hidden border border-white/20 p-2 space-y-2 cursor-default"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-3 py-1 text-white">
              <span className="text-xs font-semibold">{enlargedPhoto.title}</span>
              <button
                type="button"
                onClick={() => setEnlargedPhoto(null)}
                className="p-1 text-white/70 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <img
              src={enlargedPhoto.url}
              alt={enlargedPhoto.title}
              className="w-full max-h-[75vh] object-contain rounded-xl"
            />
          </div>
        </div>
      )}

      {/* Expanded Strict Worker-Only Satellite Map Modal */}
      {showFullMapModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          onClick={() => setShowFullMapModal(false)}
        >
          <div
            className="max-w-6xl w-full h-[86vh] bg-white rounded-2xl overflow-hidden border border-sky-200 flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-[#03045E] via-[#023E8A] to-[#0077B6] text-white px-5 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <Layers className="w-4 h-4 text-[#CAF0F8] shrink-0" />
                <span className="text-sm font-bold text-white truncate">
                  {workerName} &mdash; My Work Map
                </span>
                <span className="text-xs font-medium text-[#CAF0F8] hidden sm:inline">
                  &middot; Only Your Sites ({workerMapMarkers.length})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowFullMapModal(false)}
                className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-12 bg-[#F4F8FB]">
              <div className="lg:col-span-8 h-[52vh] lg:h-full p-3">
                <EngineerRealSatelliteMap
                  lat={pinnedTask ? pinnedTask.lat : workerDistrictCenter.lat}
                  lng={pinnedTask ? pinnedTask.lng : workerDistrictCenter.lng}
                  title={pinnedTask ? pinnedTask.title : `${workerName} Work Map`}
                  mandal={selectedWorker.district}
                  markers={workerMapMarkers}
                  selectedMarkerId={pinnedTaskId}
                  onSelectMarker={(id) => setPinnedTaskId(id)}
                  heightClass="h-full min-h-[320px]"
                />
              </div>

              <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-sky-200 bg-white flex flex-col overflow-hidden">
                <div className="px-4 py-3 bg-[#F6FAFF] border-b border-sky-100 flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-bold text-[#03045E]">
                      Your Work Sites Only
                    </h3>
                    <p className="text-[11px] text-[#0077B6]">
                      Private to {selectedWorker.worker_id} &middot; {selectedWorker.district}
                    </p>
                  </div>
                  {pinnedTask && (
                    <button
                      type="button"
                      onClick={() => setPinnedTaskId(null)}
                      className="text-[11px] font-semibold text-[#0077B6] hover:text-[#03045E] cursor-pointer"
                    >
                      Show All
                    </button>
                  )}
                </div>

                <div className="flex-1 overflow-y-auto p-3 space-y-2">
                  {workerMapMarkers.length === 0 ? (
                    <div className="py-12 px-4 text-center">
                      <p className="text-xs font-medium text-slate-600">
                        No active work locations assigned yet
                      </p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        Only tasks assigned to you appear on this map.
                      </p>
                    </div>
                  ) : (
                    workerMapMarkers.map((m) => {
                      const isFocused = pinnedTaskId === m.id;
                      const isAccepted = m.status === 'Accepted';
                      return (
                        <div
                          key={m.id}
                          className={`p-3 rounded-xl border transition-colors ${
                            isFocused
                              ? 'border-[#03045E] bg-[#EEF0FF]/45'
                              : isAccepted
                              ? 'border-emerald-200 bg-emerald-50/40'
                              : 'border-slate-200 bg-slate-50/60'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setPinnedTaskId(m.id)}
                              className="text-left flex-1 min-w-0 cursor-pointer"
                            >
                              <div className="flex items-center gap-1.5 mb-1">
                                <span
                                  className={`w-2 h-2 rounded-full shrink-0 ${
                                    isAccepted
                                      ? 'bg-emerald-600'
                                      : m.status === 'Pending' || m.status === 'Due'
                                      ? 'bg-amber-500'
                                      : 'bg-sky-600'
                                  }`}
                                />
                                <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                                  {isAccepted ? 'Accepted · Reminder' : m.status}
                                </span>
                              </div>
                              <div className="text-xs font-semibold text-slate-900">
                                {m.title}
                              </div>
                              {m.address && (
                                <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">
                                  {m.address}
                                </div>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setShowFullMapModal(false);
                                openTaskModal(m.id, 'details');
                              }}
                              className="shrink-0 px-2.5 py-1 rounded-lg bg-[#03045E] text-white text-[11px] font-medium hover:bg-[#020344] cursor-pointer"
                            >
                              Open
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Subtle Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 bg-slate-900 text-white text-xs font-medium px-4 py-2.5 rounded-xl shadow-lg"
        >
          <span
            className={`w-2 h-2 rounded-full ${
              toast.tone === 'success'
                ? 'bg-emerald-400'
                : toast.tone === 'warning'
                ? 'bg-amber-400'
                : 'bg-rose-400'
            }`}
          />
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
};
