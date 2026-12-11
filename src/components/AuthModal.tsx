import React, { useState, useEffect } from 'react';
import { ShieldCheck, Lock, User, AlertCircle, X, KeyRound, Eye, EyeOff, Loader2, LogOut } from 'lucide-react';
import { GovtAuthSession, UserRoleType } from '../types/nirikshan';
import {
  authenticateNodalOfficerFromSupabase,
  authenticateStateAdminFromSupabase,
  authenticateFieldInspectorFromSupabase,
  authenticateActionWorkerFromSupabase,
} from '../lib/supabase';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetRole: UserRoleType;
  isCitizenSessionActive?: boolean;
  currentUserName?: string;
  onCitizenLogout?: () => void;
  onGovtLoginSuccess: (session: GovtAuthSession) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  targetRole,
  isCitizenSessionActive = false,
  currentUserName,
  onCitizenLogout,
  onGovtLoginSuccess,
}) => {
  const isNodalTarget = targetRole === 'nodal' || targetRole.startsWith('nodal_');
  const isInspectorTarget = targetRole === 'inspector';
  const isEngineerTarget = targetRole === 'engineer';

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setUsername('');
      setPassword('');
      setShowPassword(false);
      setError('');
      setIsSubmitting(false);
    }
  }, [isOpen, targetRole]);

  if (!isOpen) return null;

  const getRoleTitle = (role: UserRoleType) => {
    if (role === 'nodal' || role.startsWith('nodal_')) {
      return 'District Nodal Officer (Assigned District Command)';
    }
    switch (role) {
      case 'admin':
        return 'State Administrator (AP Water Resources)';
      case 'inspector':
        return 'Field Water Inspector';
      case 'engineer':
        return 'Action Engineer / Worker';
      default:
        return 'Government Official Access';
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (isCitizenSessionActive) {
      setError('Normal User session is active. Please logout first before signing in as a Government Official.');
      return;
    }

    const cleanUser = username.trim();
    const cleanPass = password.trim();

    if (!cleanUser || !cleanPass) {
      setError('Please enter both username and password.');
      return;
    }

    setIsSubmitting(true);

    try {
      if (isNodalTarget) {
        const result = await authenticateNodalOfficerFromSupabase(cleanUser, cleanPass);
        if (!result.success || !result.officer) {
          setError(result.error || 'Invalid username or password.');
          setIsSubmitting(false);
          return;
        }

        const officer = result.officer;
        onGovtLoginSuccess({
          role: 'nodal',
          username: officer.username,
          fullName: officer.full_name,
          designation: officer.designation,
          district: officer.district,
          nodalOfficerId: officer.nodal_officer_id,
          phone: officer.phone,
          email: officer.email,
        });
        onClose();
        return;
      }

      if (targetRole === 'admin') {
        const result = await authenticateStateAdminFromSupabase(cleanUser, cleanPass);
        if (!result.success || !result.admin) {
          setError(result.error || 'Invalid official username or password.');
          setIsSubmitting(false);
          return;
        }

        const admin = result.admin;
        onGovtLoginSuccess({
          role: 'admin',
          username: admin.username,
          fullName: admin.full_name,
          designation: admin.designation,
          phone: admin.phone,
          email: admin.email,
        });
        onClose();
        return;
      }

      if (targetRole === 'inspector') {
        const result = await authenticateFieldInspectorFromSupabase(cleanUser, cleanPass);
        if (!result.success || !result.inspector) {
          setError(result.error || 'Invalid username or password.');
          setIsSubmitting(false);
          return;
        }

        const insp = result.inspector;
        onGovtLoginSuccess({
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
        onClose();
        return;
      }

      // Action Worker Govt Gate
      const result = await authenticateActionWorkerFromSupabase(cleanUser, cleanPass);
      if (!result.success || !result.worker) {
        setError(result.error || 'Invalid username or password.');
        setIsSubmitting(false);
        return;
      }

      const worker = result.worker;
      onGovtLoginSuccess({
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
      onClose();
    } catch {
      setError('Unable to verify credentials right now. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs">
      <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#03045E] via-[#0077B6] to-sky-900 text-white p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-white/15 border border-white/20 text-sky-200">
                <ShieldCheck className="w-5 h-5 text-emerald-300" />
              </div>
              <div>
                <h3 className="font-extrabold text-base sm:text-lg text-white leading-tight">
                  {isNodalTarget
                    ? 'Nodal Officer Official Login'
                    : isInspectorTarget
                    ? 'Field Inspector Official Login'
                    : isEngineerTarget
                    ? 'Action Worker Official Login'
                    : 'Government Employee Login'}
                </h3>
                <p className="text-[11px] text-sky-200 mt-0.5">
                  Govt. of Andhra Pradesh • Water Resources Department
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleLogin} className="p-6 space-y-4">
          <div className="bg-sky-50/80 border border-sky-200/80 rounded-2xl p-3.5 text-xs text-slate-700 space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#0077B6] block">
              Authorized Portal Access
            </span>
            <span className="font-bold text-[#03045E] block">
              {getRoleTitle(targetRole)}
            </span>
            {isNodalTarget && (
              <p className="text-[11px] text-slate-600 pt-0.5">
                Sign in with your assigned officer credentials to open your district command station directly.
              </p>
            )}
            {isInspectorTarget && (
              <p className="text-[11px] text-slate-600 pt-0.5">
                Sign in with your assigned officer credentials to open your field tablet workstation directly.
              </p>
            )}
            {isEngineerTarget && (
              <p className="text-[11px] text-slate-600 pt-0.5">
                Sign in with your assigned worker credentials to open your field remediation terminal directly.
              </p>
            )}
          </div>

          {isCitizenSessionActive ? (
            <div className="bg-amber-50 border-2 border-amber-200 rounded-2xl p-4 sm:p-5 space-y-3.5">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <Lock className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-sm font-extrabold text-amber-950">
                    Normal User Session Active
                  </h4>
                  <p className="text-xs text-amber-900 leading-relaxed">
                    You are currently logged in as <strong>{currentUserName || 'Normal User'}</strong>. Public citizen login cannot access Government Use portals.
                  </p>
                  <p className="text-[11px] font-semibold text-amber-800">
                    Please logout from your Normal User account first to authenticate with official Government credentials.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-amber-100/70 rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                {onCitizenLogout && (
                  <button
                    type="button"
                    onClick={() => {
                      onCitizenLogout();
                      setError('');
                    }}
                    className="px-4 py-2 bg-[#E63946] hover:bg-rose-700 text-white text-xs font-extrabold rounded-xl shadow-sm flex items-center gap-1.5 transition-all cursor-pointer active:scale-98"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Logout Citizen Account</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              {error && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs p-3 rounded-xl flex items-center gap-2 font-medium">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">
                  Username
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    autoFocus
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={
                      isNodalTarget
                        ? 'Enter officer username'
                        : isInspectorTarget
                        ? 'Enter inspector username'
                        : isEngineerTarget
                        ? 'Enter worker username'
                        : 'Enter official username'
                    }
                    className="w-full pl-10 pr-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0077B6]/30 focus:border-[#0077B6] font-medium text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full pl-10 pr-10 py-2.5 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0077B6]/30 focus:border-[#0077B6] font-mono text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2.5 text-xs font-extrabold text-white bg-gradient-to-r from-[#0077B6] to-[#03045E] hover:from-[#023e8a] hover:to-[#03045E] rounded-xl shadow-md flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <KeyRound className="w-4 h-4 text-[#CAF0F8]" />
                  )}
                  <span>{isSubmitting ? 'Verifying...' : 'Secure Login'}</span>
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
};
