import { useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { Timestamp } from 'firebase/firestore';
import {
  AlertTriangle,
  AppWindow,
  Bell,
  Download,
  Eye,
  Globe,
  Lock,
  LogOut,
  MapPin,
  MonitorSmartphone,
  Plus,
  Shield,
  Smartphone,
  Users,
  X,
} from 'lucide-react';
import { auth } from './firebase';
import { getCopy } from './i18n';
import {
  createGeofence,
  createSafetyAlert,
  createSchedule,
  deleteChildDevice,
  deleteGeofence,
  deleteSchedule,
  ensureParentProfile,
  extractReadableError,
  pairNewChildDevice,
  resolveSafetyAlert,
  seedSampleFamily,
  sendRemoteCommand,
  simulateChildAction,
  subscribeChildren,
  subscribeChildSubcollections,
  toggleChildLock,
  toggleScheduleEnabled,
  updateAppRuleStatus,
  updateChildDailyLimit,
  updateChildProfile,
  updateParentLanguage,
  updateWebFilters,
} from './services/familyService';
import {
  loadPreviewState,
  previewCreateAlert,
  previewCreateGeofence,
  previewCreateSchedule,
  previewPairChild,
  previewSendCommand,
  previewUpdateAppRule,
  savePreviewState,
  type PreviewFamilyState,
} from './services/previewStore';
import type {
  AlertSeverity,
  AlertType,
  AppRule,
  AppRuleStatus,
  ChildDevice,
  DowntimeSchedule,
  GeofenceType,
  GeofenceZone,
  LanguageCode,
  PlatformType,
  RemoteCommand,
  RemoteCommandType,
  SafetyAlert,
  ScheduleMode,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthGate } from './components/AuthGate';
import { AvatarImage } from './components/AvatarImage';
import { OverviewPanel } from './components/OverviewPanel';
import { LiveMonitorPanel } from './components/LiveMonitorPanel';
import { LocationPanel } from './components/LocationPanel';
import { AppsAndTimePanel } from './components/AppsAndTimePanel';
import { AlertsPanel } from './components/AlertsPanel';
import { PairDeviceModal } from './components/PairDeviceModal';
import { ChildSimulatorDrawer } from './components/ChildSimulatorDrawer';
import { AndroidApkGuideModal } from './components/AndroidApkGuideModal';
import { PhoneEmulatorView } from './components/PhoneEmulatorView';

type TabKey = 'overview' | 'live' | 'location' | 'apps' | 'alerts';

function SafeNestWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [previewMode, setPreviewMode] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1';
  });
  const [previewState, setPreviewState] = useState<PreviewFamilyState>(() => loadPreviewState());

  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [lang, setLang] = useState<LanguageCode>('en');

  const [cloudChildren, setCloudChildren] = useState<ChildDevice[]>([]);
  const [loadingChildren, setLoadingChildren] = useState(true);
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);

  const [cloudAppRules, setCloudAppRules] = useState<AppRule[]>([]);
  const [cloudSchedules, setCloudSchedules] = useState<DowntimeSchedule[]>([]);
  const [cloudGeofences, setCloudGeofences] = useState<GeofenceZone[]>([]);
  const [cloudAlerts, setCloudAlerts] = useState<SafetyAlert[]>([]);
  const [cloudCommands, setCloudCommands] = useState<RemoteCommand[]>([]);

  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [pairOpen, setPairOpen] = useState(false);
  const [editingChild, setEditingChild] = useState<ChildDevice | null>(null);
  const [simOpen, setSimOpen] = useState(false);
  const [emulatorMode, setEmulatorMode] = useState(false);
  const [apkModalOpen, setApkModalOpen] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const t = getCopy(lang);
  const uid = user?.uid ?? null;
  const isPreviewActive = !uid && previewMode;

  useEffect(() => {
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    if (isPreviewActive) {
      savePreviewState(previewState);
    }
  }, [isPreviewActive, previewState]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        setPreviewMode(false);
        try {
          const profile = await ensureParentProfile(
            nextUser.uid,
            nextUser.displayName || 'Parent',
            nextUser.email || 'parent@example.com'
          );
          if (profile?.preferredLang) {
            setLang(profile.preferredLang);
          }
        } catch (err) {
          setActionError(extractReadableError(err));
        }
      } else {
        setCloudChildren([]);
        setLoadingChildren(false);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !uid) return;
    setLoadingChildren(true);
    const unsub = subscribeChildren(
      uid,
      (items) => {
        setCloudChildren(items);
        setLoadingChildren(false);
        setSelectedChildId((prev) => {
          if (prev && items.some((c) => c.id === prev)) return prev;
          return items[0]?.id ?? null;
        });
      },
      (err) => {
        setLoadingChildren(false);
        setActionError(extractReadableError(err));
      }
    );
    return unsub;
  }, [authReady, uid]);

  useEffect(() => {
    if (!authReady || !uid || !selectedChildId) {
      setCloudAppRules([]);
      setCloudSchedules([]);
      setCloudGeofences([]);
      setCloudAlerts([]);
      setCloudCommands([]);
      return;
    }
    return subscribeChildSubcollections(uid, selectedChildId, {
      onAppRules: setCloudAppRules,
      onSchedules: setCloudSchedules,
      onGeofences: setCloudGeofences,
      onAlerts: setCloudAlerts,
      onCommands: setCloudCommands,
      onError: (err) => setActionError(extractReadableError(err)),
    });
  }, [authReady, uid, selectedChildId]);

  useEffect(() => {
    if (isPreviewActive) {
      setLoadingChildren(false);
      setSelectedChildId((prev) => {
        if (prev && previewState.children.some((c) => c.id === prev)) return prev;
        return previewState.children[0]?.id ?? null;
      });
    }
  }, [isPreviewActive, previewState.children]);

  const children = isPreviewActive ? previewState.children : cloudChildren;
  const activeChild = children.find((c) => c.id === selectedChildId) || children[0] || null;
  const activeChildId = activeChild?.id ?? null;

  const appRules = isPreviewActive
    ? activeChildId
      ? previewState.appRules[activeChildId] || []
      : []
    : cloudAppRules;
  const schedules = isPreviewActive
    ? activeChildId
      ? previewState.schedules[activeChildId] || []
      : []
    : cloudSchedules;
  const geofences = isPreviewActive
    ? activeChildId
      ? previewState.geofences[activeChildId] || []
      : []
    : cloudGeofences;
  const alerts = isPreviewActive
    ? activeChildId
      ? previewState.alerts[activeChildId] || []
      : []
    : cloudAlerts;
  const commands = isPreviewActive
    ? activeChildId
      ? previewState.commands[activeChildId] || []
      : []
    : cloudCommands;

  const runAction = async (fn: () => Promise<void>) => {
    setActionError(null);
    try {
      await fn();
    } catch (err) {
      setActionError(extractReadableError(err));
    }
  };

  const handleGoogleAuth = async () => {
    setSigningIn(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Google sign-in failed';
      setAuthError(msg);
    } finally {
      setSigningIn(false);
    }
  };

  const handleEmailAuth = async ({
    mode,
    email,
    password,
    fullName,
  }: {
    mode: 'signin' | 'signup';
    email: string;
    password: string;
    fullName: string;
  }) => {
    setSigningIn(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      if (mode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        if (fullName) {
          await updateProfile(cred.user, { displayName: fullName });
        }
        await ensureParentProfile(cred.user.uid, fullName || 'Parent', email);
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Sign-in failed';
      if (msg.includes('operation-not-allowed')) {
        setAuthError(
          'Email/Password sign-in is not enabled yet in Firebase Console. Use Google Sign-In or Interactive Preview.'
        );
      } else {
        setAuthError(msg);
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleResetPassword = async (email: string) => {
    if (!email) return;
    setSigningIn(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      await sendPasswordResetEmail(auth, email);
      setAuthNotice(t.authResetSent);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Failed to send reset email');
    } finally {
      setSigningIn(false);
    }
  };

  const handleToggleLang = async () => {
    const next: LanguageCode = lang === 'en' ? 'ar' : 'en';
    setLang(next);
    if (uid) {
      await runAction(() => updateParentLanguage(uid, next));
    }
  };

  const handleLoadSampleFamily = async () => {
    if (isPreviewActive) {
      setPreviewState(loadPreviewState());
      return;
    }
    if (!uid) return;
    setSeeding(true);
    await runAction(() => seedSampleFamily(uid));
    setSeeding(false);
  };

  // Unified data mutations supporting both Cloud Firestore & Interactive Preview
  const mutateToggleLock = async () => {
    if (!activeChild) return;
    if (isPreviewActive) {
      setPreviewState((s) => ({
        ...s,
        children: s.children.map((c) =>
          c.id === activeChild.id ? { ...c, isLocked: !c.isLocked, updatedAt: Timestamp.now() } : c
        ),
      }));
      return;
    }
    if (uid) {
      await runAction(() => toggleChildLock(uid, activeChild.id, !activeChild.isLocked));
    }
  };

  const mutateDailyLimit = async (mins: number) => {
    if (!activeChild) return;
    const clamped = Math.min(720, Math.max(15, mins));
    if (isPreviewActive) {
      setPreviewState((s) => ({
        ...s,
        children: s.children.map((c) =>
          c.id === activeChild.id ? { ...c, dailyLimitMinutes: clamped, updatedAt: Timestamp.now() } : c
        ),
      }));
      return;
    }
    if (uid) {
      await runAction(() => updateChildDailyLimit(uid, activeChild.id, clamped));
    }
  };

  const mutateAppRule = async (ruleId: string, status: AppRuleStatus, limitMins: number) => {
    if (!activeChild) return;
    if (isPreviewActive) {
      setPreviewState((s) => previewUpdateAppRule(s, activeChild.id, ruleId, status, limitMins));
      return;
    }
    if (uid) {
      await runAction(() => updateAppRuleStatus(uid, activeChild.id, ruleId, status, limitMins));
    }
  };

  const mutateCreateSchedule = async (input: {
    title: string;
    startTime: string;
    endTime: string;
    days: string[];
    mode: ScheduleMode;
  }) => {
    if (!activeChild) return;
    if (isPreviewActive) {
      setPreviewState((s) => previewCreateSchedule(s, activeChild.id, input));
      return;
    }
    if (uid) {
      await runAction(() => createSchedule(uid, activeChild.id, input));
    }
  };

  const mutateToggleSchedule = async (schedId: string, enabled: boolean) => {
    if (!activeChild) return;
    if (isPreviewActive) {
      setPreviewState((s) => ({
        ...s,
        schedules: {
          ...s.schedules,
          [activeChild.id]: (s.schedules[activeChild.id] || []).map((sc) =>
            sc.id === schedId ? { ...sc, enabled } : sc
          ),
        },
      }));
      return;
    }
    if (uid) {
      await runAction(() => toggleScheduleEnabled(uid, activeChild.id, schedId, enabled));
    }
  };

  const mutateDeleteSchedule = async (schedId: string) => {
    if (!activeChild) return;
    if (isPreviewActive) {
      setPreviewState((s) => ({
        ...s,
        schedules: {
          ...s.schedules,
          [activeChild.id]: (s.schedules[activeChild.id] || []).filter((sc) => sc.id !== schedId),
        },
      }));
      return;
    }
    if (uid) {
      await runAction(() => deleteSchedule(uid, activeChild.id, schedId));
    }
  };

  const mutateWebFilters = async (cats: string[], domains: string[]) => {
    if (!activeChild) return;
    if (isPreviewActive) {
      setPreviewState((s) => ({
        ...s,
        children: s.children.map((c) =>
          c.id === activeChild.id ? { ...c, webFilterCategories: cats, blockedDomains: domains } : c
        ),
      }));
      return;
    }
    if (uid) {
      await runAction(() => updateWebFilters(uid, activeChild.id, cats, domains));
    }
  };

  const mutateCreateZone = async (input: {
    name: string;
    lat: number;
    lng: number;
    radiusMeters: number;
    notifyEnter: boolean;
    notifyExit: boolean;
    zoneType: GeofenceType;
  }) => {
    if (!activeChild) return;
    if (isPreviewActive) {
      setPreviewState((s) => previewCreateGeofence(s, activeChild.id, input));
      return;
    }
    if (uid) {
      await runAction(() => createGeofence(uid, activeChild.id, input));
    }
  };

  const mutateDeleteZone = async (zoneId: string) => {
    if (!activeChild) return;
    if (isPreviewActive) {
      setPreviewState((s) => ({
        ...s,
        geofences: {
          ...s.geofences,
          [activeChild.id]: (s.geofences[activeChild.id] || []).filter((z) => z.id !== zoneId),
        },
      }));
      return;
    }
    if (uid) {
      await runAction(() => deleteGeofence(uid, activeChild.id, zoneId));
    }
  };

  const mutateCreateAlert = async (input: {
    type: AlertType;
    severity: AlertSeverity;
    title: string;
    detail: string;
    appName?: string;
  }) => {
    if (!activeChild) return;
    if (isPreviewActive) {
      setPreviewState((s) => previewCreateAlert(s, activeChild.id, input));
      return;
    }
    if (uid) {
      await runAction(() => createSafetyAlert(uid, activeChild.id, input));
    }
  };

  const mutateResolveAlert = async (alertId: string) => {
    if (!activeChild) return;
    if (isPreviewActive) {
      setPreviewState((s) => ({
        ...s,
        alerts: {
          ...s.alerts,
          [activeChild.id]: (s.alerts[activeChild.id] || []).map((a) =>
            a.id === alertId ? { ...a, resolved: true } : a
          ),
        },
      }));
      return;
    }
    if (uid) {
      await runAction(() => resolveSafetyAlert(uid, activeChild.id, alertId));
    }
  };

  const mutateSendCommand = async (
    command: RemoteCommandType,
    alertType: 'snapshot' | 'audio_monitor',
    title: string,
    detail: string
  ) => {
    if (!activeChild) return;
    if (isPreviewActive) {
      setPreviewState((s) => {
        const withCmd = previewSendCommand(s, activeChild.id, command, detail);
        return previewCreateAlert(withCmd, activeChild.id, {
          type: alertType,
          severity: 'info',
          title,
          detail,
        });
      });
      return;
    }
    if (uid) {
      await runAction(async () => {
        await sendRemoteCommand(uid, activeChild.id, command);
        await createSafetyAlert(uid, activeChild.id, {
          type: alertType,
          severity: 'info',
          title,
          detail,
        });
      });
    }
  };

  const mutateSimulate = async (
    updates: Partial<{
      usedMinutesToday: number;
      batteryPercent: number;
      activeApp: string;
      activeScreenTitle: string;
      locationLat: number;
      locationLng: number;
      locationLabel: string;
      currentZone: string;
    }>,
    ruleUsageUpdate?: { ruleId: string; usedMinutesToday: number }
  ) => {
    if (!activeChild) return;
    if (isPreviewActive) {
      setPreviewState((s) => ({
        ...s,
        children: s.children.map((c) =>
          c.id === activeChild.id ? { ...c, ...updates, updatedAt: Timestamp.now() } : c
        ),
        appRules: ruleUsageUpdate
          ? {
              ...s.appRules,
              [activeChild.id]: (s.appRules[activeChild.id] || []).map((r) =>
                r.id === ruleUsageUpdate.ruleId
                  ? { ...r, usedMinutesToday: ruleUsageUpdate.usedMinutesToday }
                  : r
              ),
            }
          : s.appRules,
      }));
      return;
    }
    if (uid) {
      await runAction(() => simulateChildAction(uid, activeChild.id, updates, ruleUsageUpdate));
    }
  };

  const mutatePairOrEditChild = async (input: {
    name: string;
    age: number;
    deviceName: string;
    platform: PlatformType;
    avatarUrl: string;
    pairingCode: string;
  }) => {
    if (editingChild) {
      if (isPreviewActive) {
        setPreviewState((s) => ({
          ...s,
          children: s.children.map((c) =>
            c.id === editingChild.id
              ? {
                  ...c,
                  name: input.name,
                  age: input.age,
                  deviceName: input.deviceName,
                  platform: input.platform,
                  avatarUrl: input.avatarUrl,
                }
              : c
          ),
        }));
        return;
      }
      if (uid) {
        await runAction(() =>
          updateChildProfile(uid, editingChild.id, {
            name: input.name,
            age: input.age,
            deviceName: input.deviceName,
            platform: input.platform,
            avatarUrl: input.avatarUrl,
          })
        );
      }
      return;
    }

    if (isPreviewActive) {
      const { nextState, newChildId } = previewPairChild(previewState, input);
      setPreviewState(nextState);
      setSelectedChildId(newChildId);
      return;
    }
    if (uid) {
      await runAction(async () => {
        const newId = await pairNewChildDevice(uid, input);
        setSelectedChildId(newId);
      });
    }
  };

  const mutateDeleteChild = async (childId: string) => {
    if (isPreviewActive) {
      setPreviewState((s) => {
        const nextChildren = s.children.filter((c) => c.id !== childId);
        return { ...s, children: nextChildren };
      });
      setSelectedChildId(null);
      return;
    }
    if (uid) {
      await runAction(async () => {
        await deleteChildDevice(uid, childId);
        setSelectedChildId(null);
      });
    }
  };

  if (!authReady && !previewMode) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <p className="text-sm text-slate-500">{t.loadingFamily}</p>
      </div>
    );
  }

  if (!user && !previewMode) {
    return (
      <AuthGate
        lang={lang}
        onToggleLang={handleToggleLang}
        onGoogleAuth={handleGoogleAuth}
        onEmailAuth={handleEmailAuth}
        onResetPassword={handleResetPassword}
        onEnterPreview={() => setPreviewMode(true)}
        signingIn={signingIn}
        authError={authError}
        authNotice={authNotice}
      />
    );
  }

  const openAlertCount = alerts.filter((a) => !a.resolved).length;

  const navItems: { key: TabKey; label: string; icon: typeof Shield }[] = [
    { key: 'overview', label: t.navOverview, icon: Shield },
    { key: 'live', label: t.navLive, icon: Eye },
    { key: 'location', label: t.navLocation, icon: MapPin },
    { key: 'apps', label: t.navAppsTime, icon: AppWindow },
    { key: 'alerts', label: t.navAlerts, icon: Bell },
  ];

  const activeNavLabel = navItems.find((n) => n.key === activeTab)?.label ?? t.navOverview;

  return (
    <div dir={lang === 'ar' ? 'rtl' : 'ltr'} className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar (260px) */}
      <aside className="hidden lg:flex w-[260px] shrink-0 bg-white border-e border-slate-200 flex-col justify-between max-h-screen sticky top-0 overflow-y-auto">
        <div className="p-4 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <a
              href="#overview"
              onClick={(e) => {
                e.preventDefault();
                setEmulatorMode(false);
                setActiveTab('overview');
              }}
              className="font-display text-xl font-bold tracking-tight text-slate-900"
            >
              {t.brand}
            </a>
            {isPreviewActive && (
              <span className="text-[11px] font-medium text-teal-800">{t.previewModeLabel}</span>
            )}
          </div>

          {/* Family Children Selector */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-500">{t.familyChildren}</div>
            {children.length > 0 ? (
              <div className="space-y-1.5">
                {children.map((child) => {
                  const selected = child.id === activeChild?.id;
                  return (
                    <button
                      key={child.id}
                      type="button"
                      onClick={() => setSelectedChildId(child.id)}
                      className={`w-full p-2.5 rounded-lg border text-start flex items-center gap-3 transition-colors ${
                        selected
                          ? 'bg-teal-50/70 border-teal-700 text-slate-900'
                          : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <AvatarImage src={child.avatarUrl} name={child.name} className="w-9 h-9" />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold truncate">{child.name}</div>
                        <div className="text-[11px] text-slate-500 truncate tabular-nums">
                          {child.deviceName} · {child.batteryPercent}%
                        </div>
                      </div>
                      {child.isLocked && <Lock className="w-3.5 h-3.5 text-rose-600 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-500">{t.noChildrenTitle}</p>
            )}
          </div>

          {/* Primary Navigation */}
          <nav aria-label="Main navigation" className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = !emulatorMode && activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setEmulatorMode(false);
                    setActiveTab(item.key);
                  }}
                  className={`w-full px-3 py-2.5 rounded-lg text-sm font-medium flex items-center justify-between gap-2 transition-colors ${
                    active
                      ? 'bg-teal-700 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-2.5 whitespace-nowrap">
                    <Icon className="w-4 h-4 shrink-0" />
                    {item.label}
                  </span>
                  {item.key === 'alerts' && openAlertCount > 0 && (
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        active ? 'text-white/90' : 'text-rose-700 font-semibold'
                      }`}
                    >
                      {openAlertCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Workspace Tools */}
        <div className="p-4 border-t border-slate-200 space-y-1.5">
          {activeChild && (
            <button
              type="button"
              onClick={() => setEmulatorMode((m) => !m)}
              className={`w-full px-3 py-2 text-xs font-medium rounded-lg flex items-center gap-2.5 transition-colors ${
                emulatorMode
                  ? 'bg-teal-50 text-teal-800 border border-teal-200'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <MonitorSmartphone className="w-4 h-4 text-teal-700 shrink-0" />
              <span className="truncate">{emulatorMode ? t.desktopView : t.phoneEmulator}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setApkModalOpen(true)}
            className="w-full px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg flex items-center gap-2.5 transition-colors"
          >
            <Download className="w-4 h-4 text-teal-700 shrink-0" />
            <span className="truncate">{t.androidApks}</span>
          </button>

          {isPreviewActive ? (
            <button
              type="button"
              onClick={() => setPreviewMode(false)}
              className="w-full px-3 py-2 text-xs font-medium text-teal-800 hover:bg-teal-50 rounded-lg flex items-center gap-2.5 transition-colors"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span className="truncate">{t.exitPreviewSignIn}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="w-full px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 rounded-lg flex items-center gap-2.5 transition-colors"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span className="truncate">{t.signOut}</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract */}
        <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="lg:hidden font-display text-base font-bold text-slate-900 shrink-0">
                {t.brand}
              </span>
              <span className="hidden sm:inline lg:hidden text-slate-300 shrink-0">/</span>
              <div className="hidden sm:block text-xs sm:text-sm text-slate-500 truncate">
                <span className="hidden lg:inline">{t.brand} / </span>
                {activeChild ? (
                  <>
                    <span className="font-medium text-slate-800">{activeChild.name}</span>
                    <span> · {emulatorMode ? t.phoneEmulator : activeNavLabel}</span>
                  </>
                ) : (
                  <span>{t.familyChildren}</span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              {activeChild && (
                <button
                  type="button"
                  onClick={() => setSimOpen((s) => !s)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    simOpen
                      ? 'bg-teal-50 border-teal-300 text-teal-800'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">
                    {simOpen ? t.hideSimulator : t.childSimulator}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={handleToggleLang}
                aria-label={lang === 'en' ? 'Switch to Arabic' : 'Switch to English'}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
              >
                <Globe className="w-3.5 h-3.5 text-teal-700" />
                {lang === 'en' ? 'العربية' : 'English'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setEditingChild(null);
                  setPairOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                {t.pairDevice}
              </button>
            </div>
          </div>
        </header>

        {/* Mobile Compact Child & Section Bar (<15% height) */}
        <div className="lg:hidden bg-white border-b border-slate-200 px-3 py-2 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 overflow-x-auto">
              {children.map((child) => (
                <button
                  key={child.id}
                  type="button"
                  onClick={() => setSelectedChildId(child.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                    child.id === activeChild?.id
                      ? 'bg-teal-700 text-white'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {child.name}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setApkModalOpen(true)}
                aria-label={t.androidApks}
                className="p-1.5 text-teal-700 bg-slate-100 hover:bg-slate-200 rounded-md"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
              {activeChild && (
                <button
                  type="button"
                  onClick={() => setEmulatorMode((m) => !m)}
                  className="px-2 py-1 text-[11px] font-medium text-teal-800 bg-teal-50 rounded-md whitespace-nowrap shrink-0"
                >
                  {emulatorMode ? t.desktopView : t.phoneEmulator}
                </button>
              )}
              <button
                type="button"
                onClick={() => (isPreviewActive ? setPreviewMode(false) : signOut(auth))}
                aria-label={isPreviewActive ? t.exitPreviewSignIn : t.signOut}
                className="p-1.5 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 overflow-x-auto pb-0.5">
            {navItems.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setEmulatorMode(false);
                  setActiveTab(item.key);
                }}
                className={`text-[11px] font-medium py-1 border-b-2 whitespace-nowrap shrink-0 ${
                  !emulatorMode && activeTab === item.key
                    ? 'border-teal-700 text-slate-900 font-semibold'
                    : 'border-transparent text-slate-600'
                }`}
              >
                {item.key === 'alerts' && openAlertCount > 0
                  ? `${item.label} (${openAlertCount})`
                  : item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Main Content Viewport */}
        <main className="flex-1 px-4 sm:px-6 py-6 sm:py-8">
          <div className="max-w-6xl mx-auto space-y-5">
            {actionError && (
              <div
                role="alert"
                className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between gap-4 text-xs text-rose-800"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span className="truncate">{actionError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setActionError(null)}
                  aria-label={t.dismissError}
                  className="p-1 text-rose-600 hover:text-rose-800 shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {loadingChildren ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="h-32 bg-white border border-slate-200 rounded-xl animate-pulse"
                  />
                ))}
              </div>
            ) : !activeChild ? (
              <div className="max-w-xl mx-auto my-12 bg-white border border-slate-200 rounded-xl p-8 text-center space-y-5">
                <Smartphone className="w-10 h-10 text-teal-700 mx-auto" />
                <div className="space-y-2">
                  <h1 className="font-display text-xl font-semibold text-slate-900">
                    {t.noChildrenTitle}
                  </h1>
                  <p className="text-sm text-slate-600 leading-relaxed">{t.noChildrenDesc}</p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleLoadSampleFamily}
                    disabled={seeding}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg whitespace-nowrap"
                  >
                    <Users className="w-3.5 h-3.5" />
                    {seeding ? '...' : t.loadSampleFamily}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingChild(null);
                      setPairOpen(true);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {t.pairFirstDevice}
                  </button>
                </div>
              </div>
            ) : emulatorMode ? (
              <PhoneEmulatorView
                lang={lang}
                childrenList={children}
                activeChild={activeChild}
                onSelectChild={setSelectedChildId}
                appRules={appRules}
                schedules={schedules}
                geofences={geofences}
                alerts={alerts}
                onToggleLock={mutateToggleLock}
                onAddBonusTime={() => mutateDailyLimit(activeChild.dailyLimitMinutes + 30)}
                onUpdateDailyLimit={mutateDailyLimit}
                onUpdateAppRule={mutateAppRule}
                onToggleSchedule={mutateToggleSchedule}
                onCreateZone={mutateCreateZone}
                onResolveAlert={mutateResolveAlert}
                onSimulateUpdate={mutateSimulate}
                onCreateAlert={mutateCreateAlert}
                onSendCommand={mutateSendCommand}
                onExitEmulator={() => setEmulatorMode(false)}
              />
            ) : (
              <>
                {activeTab === 'overview' && (
                  <OverviewPanel
                    lang={lang}
                    child={activeChild}
                    appRules={appRules}
                    geofences={geofences}
                    alerts={alerts}
                    onToggleLock={mutateToggleLock}
                    onAddBonusTime={() => mutateDailyLimit(activeChild.dailyLimitMinutes + 30)}
                    onEditChild={() => {
                      setEditingChild(activeChild);
                      setPairOpen(true);
                    }}
                    onNavigateTab={setActiveTab}
                  />
                )}

                {activeTab === 'live' && (
                  <LiveMonitorPanel
                    lang={lang}
                    child={activeChild}
                    alerts={alerts}
                    commands={commands}
                    onSendCommand={mutateSendCommand}
                  />
                )}

                {activeTab === 'location' && (
                  <LocationPanel
                    lang={lang}
                    child={activeChild}
                    geofences={geofences}
                    onCreateZone={mutateCreateZone}
                    onDeleteZone={mutateDeleteZone}
                  />
                )}

                {activeTab === 'apps' && (
                  <AppsAndTimePanel
                    lang={lang}
                    child={activeChild}
                    appRules={appRules}
                    schedules={schedules}
                    onUpdateDailyLimit={mutateDailyLimit}
                    onToggleLock={mutateToggleLock}
                    onUpdateAppRule={mutateAppRule}
                    onCreateSchedule={mutateCreateSchedule}
                    onToggleSchedule={mutateToggleSchedule}
                    onDeleteSchedule={mutateDeleteSchedule}
                    onUpdateWebFilters={mutateWebFilters}
                  />
                )}

                {activeTab === 'alerts' && (
                  <AlertsPanel
                    lang={lang}
                    alerts={alerts}
                    onResolveAlert={mutateResolveAlert}
                  />
                )}
              </>
            )}
          </div>
        </main>
      </div>

      <PairDeviceModal
        lang={lang}
        open={pairOpen}
        editingChild={editingChild}
        onClose={() => {
          setPairOpen(false);
          setEditingChild(null);
        }}
        onSubmit={mutatePairOrEditChild}
        onDeleteChild={mutateDeleteChild}
      />

      {activeChild && (
        <ChildSimulatorDrawer
          lang={lang}
          open={simOpen}
          onClose={() => setSimOpen(false)}
          child={activeChild}
          appRules={appRules}
          schedules={schedules}
          geofences={geofences}
          onSimulateUpdate={mutateSimulate}
          onCreateAlert={mutateCreateAlert}
        />
      )}

      <AndroidApkGuideModal
        lang={lang}
        open={apkModalOpen}
        onClose={() => setApkModalOpen(false)}
        activeChild={activeChild}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SafeNestWorkspace />
    </ErrorBoundary>
  );
}
