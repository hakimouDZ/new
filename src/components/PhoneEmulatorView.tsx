import { useState } from 'react';
import {
  AlertTriangle,
  AppWindow,
  Camera,
  CheckCircle2,
  Eye,
  Lock,
  MapPin,
  Mic,
  Phone,
  Shield,
  Smartphone,
  Unlock,
} from 'lucide-react';
import { formatMinutes, formatSeverityLabel, getCopy } from '../i18n';
import { evaluateAppAccess, findMatchingGeofence } from '../utils/safetyLogic';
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
  RemoteCommandType,
  SafetyAlert,
} from '../types';

interface PhoneEmulatorViewProps {
  lang: LanguageCode;
  childrenList: ChildDevice[];
  activeChild: ChildDevice;
  onSelectChild: (childId: string) => void;
  appRules: AppRule[];
  schedules: DowntimeSchedule[];
  geofences: GeofenceZone[];
  alerts: SafetyAlert[];
  onToggleLock: () => Promise<void>;
  onAddBonusTime: () => Promise<void>;
  onUpdateDailyLimit: (mins: number) => Promise<void>;
  onUpdateAppRule: (ruleId: string, status: AppRuleStatus, limitMins: number) => Promise<void>;
  onToggleSchedule: (scheduleId: string, enabled: boolean) => Promise<void>;
  onCreateZone: (input: {
    name: string;
    lat: number;
    lng: number;
    radiusMeters: number;
    notifyEnter: boolean;
    notifyExit: boolean;
    zoneType: GeofenceType;
  }) => Promise<void>;
  onResolveAlert: (alertId: string) => Promise<void>;
  onSimulateUpdate: (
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
  ) => Promise<void>;
  onCreateAlert: (input: {
    type: AlertType;
    severity: AlertSeverity;
    title: string;
    detail: string;
    appName?: string;
  }) => Promise<void>;
  onSendCommand: (
    command: RemoteCommandType,
    alertType: 'snapshot' | 'audio_monitor',
    title: string,
    detail: string
  ) => Promise<void>;
  onExitEmulator: () => void;
}

type ParentPhoneTab = 'overview' | 'live' | 'location' | 'apps' | 'alerts';

const SIM_LOCATIONS = [
  { label: 'Home', lat: 24.7136, lng: 46.6753 },
  { label: 'Al-Noor Academy', lat: 24.7192, lng: 46.6815 },
  { label: 'Neighborhood Park', lat: 24.7105, lng: 46.6838 },
  { label: 'City Boulevard', lat: 24.7228, lng: 46.6712 },
];

export function PhoneEmulatorView({
  lang,
  childrenList,
  activeChild,
  onSelectChild,
  appRules,
  schedules,
  geofences,
  alerts,
  onToggleLock,
  onAddBonusTime,
  onUpdateDailyLimit,
  onUpdateAppRule,
  onToggleSchedule,
  onCreateZone,
  onResolveAlert,
  onSimulateUpdate,
  onCreateAlert,
  onSendCommand,
  onExitEmulator,
}: PhoneEmulatorViewProps) {
  const t = getCopy(lang);
  const [parentTab, setParentTab] = useState<ParentPhoneTab>('overview');
  const [newZoneName, setNewZoneName] = useState('');
  const [blockedScreen, setBlockedScreen] = useState<{ app: string; reason: string } | null>(null);
  const [childToast, setChildToast] = useState<string | null>(null);
  const [snapshotErr, setSnapshotErr] = useState(false);
  const [busy, setBusy] = useState(false);

  const remainingMins = Math.max(0, activeChild.dailyLimitMinutes - activeChild.usedMinutesToday);
  const openAlertsCount = alerts.filter((a) => !a.resolved).length;

  const handleKidOpenApp = async (rule: AppRule) => {
    const decision = evaluateAppAccess({ child: activeChild, rule, schedules });
    if (!decision.allowed) {
      const reasonMap: Record<typeof decision.reasonCode, string> = {
        allowed: '',
        device_locked: t.simLockedOverlay,
        app_blocked: 'Blocked by SafeNest app rule',
        daily_limit: 'Daily screen time allowance reached',
        app_limit: `${rule.appName} daily cap reached`,
        downtime_schedule: `Blocked during ${decision.scheduleTitle || 'Downtime'}`,
      };
      const reason = reasonMap[decision.reasonCode];
      setBlockedScreen({ app: rule.appName, reason });
      if (decision.reasonCode !== 'device_locked') {
        await onCreateAlert({
          type: 'app_blocked',
          severity: 'warning',
          title: `Blocked launch attempt: ${rule.appName}`,
          detail: `${activeChild.name} tried to open ${rule.appName} (${reason}).`,
          appName: rule.appName,
        });
      }
      return;
    }

    setBusy(true);
    try {
      setBlockedScreen(null);
      setChildToast(`Opened ${rule.appName} (+5m synced)`);
      await onSimulateUpdate(
        {
          activeApp: rule.appName,
          activeScreenTitle: `${rule.appName} · Active on device`,
          usedMinutesToday: activeChild.usedMinutesToday + 5,
          batteryPercent: Math.max(5, activeChild.batteryPercent - 1),
        },
        {
          ruleId: rule.id,
          usedMinutesToday: rule.usedMinutesToday + 5,
        }
      );
    } finally {
      setBusy(false);
    }
  };

  const handleKidMove = async (loc: (typeof SIM_LOCATIONS)[number]) => {
    setBusy(true);
    try {
      const matchedZone = findMatchingGeofence(loc.lat, loc.lng, geofences);
      const prevZone = activeChild.currentZone;
      await onSimulateUpdate({
        locationLat: loc.lat,
        locationLng: loc.lng,
        locationLabel: loc.label,
        currentZone: matchedZone ? matchedZone.name : '',
      });
      if (prevZone && (!matchedZone || matchedZone.name !== prevZone)) {
        const exitedZone = geofences.find((z) => z.name === prevZone);
        if (!exitedZone || exitedZone.notifyExit) {
          await onCreateAlert({
            type: 'geofence_exit',
            severity: 'warning',
            title: `Left Safe Zone: ${prevZone}`,
            detail: `${activeChild.name} exited ${prevZone} and moved to ${loc.label}.`,
          });
        }
      }
      if (matchedZone && matchedZone.name !== prevZone && matchedZone.notifyEnter) {
        await onCreateAlert({
          type: 'geofence_enter',
          severity: 'info',
          title: `Arrived at ${matchedZone.name}`,
          detail: `${activeChild.name} entered Safe Zone ${matchedZone.name}.`,
        });
      }
      setChildToast(`GPS updated to ${loc.label}`);
    } finally {
      setBusy(false);
    }
  };

  const handleKidSos = async () => {
    setBusy(true);
    try {
      await onCreateAlert({
        type: 'sos',
        severity: 'critical',
        title: `SOS Emergency Alert from ${activeChild.name}`,
        detail: `Child pressed SOS at ${activeChild.locationLabel}.`,
      });
      setChildToast('SOS alert sent to Parent phone!');
    } finally {
      setBusy(false);
    }
  };

  const handleParentCommand = async (
    command: RemoteCommandType,
    type: 'snapshot' | 'audio_monitor',
    title: string,
    detail: string
  ) => {
    setBusy(true);
    try {
      await onSendCommand(command, type, title, detail);
      setChildToast(`Parent requested: ${title}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-0.5">
          <h2 className="font-display text-base font-semibold text-slate-900">
            {t.emulatorTitle}
          </h2>
          <p className="text-xs text-slate-500">{t.emulatorSubtitle}</p>
        </div>
        <button
          type="button"
          onClick={onExitEmulator}
          className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
        >
          {t.desktopView}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 justify-items-center items-start">
        {/* LEFT PHONE: PARENT PHONE */}
        <div className="w-full max-w-[360px] space-y-2">
          <div className="text-xs font-semibold text-slate-600 text-center">
            {t.parentPhoneHeader} (com.safenest.parent)
          </div>
          <div className="rounded-[32px] border-[6px] border-slate-900 bg-slate-50 overflow-hidden shadow-lg flex flex-col h-[670px]">
            <div className="bg-teal-700 text-white px-4 pt-3 pb-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4" />
                <span className="font-display text-sm font-bold">SafeNest Parent</span>
              </div>
              <span className="text-[11px] font-mono tabular-nums opacity-90">
                {activeChild.name}
              </span>
            </div>

            {childrenList.length > 1 && (
              <div className="bg-white border-b border-slate-200 px-3 py-1.5 flex items-center gap-1.5 overflow-x-auto">
                {childrenList.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onSelectChild(c.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                      c.id === activeChild.id
                        ? 'bg-teal-700 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
              {parentTab === 'overview' && (
                <>
                  <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          {activeChild.name} · {activeChild.deviceName}
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {t.codeLabel} {activeChild.pairingCode} · {activeChild.batteryPercent}% {t.battery}
                        </div>
                      </div>
                      <span
                        className={`text-xs font-semibold ${
                          activeChild.isLocked ? 'text-rose-700' : 'text-emerald-700'
                        }`}
                      >
                        {activeChild.isLocked ? t.locked : t.active}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={onToggleLock}
                        className={`py-2 px-3 rounded-lg text-xs font-semibold text-white flex items-center justify-center gap-1.5 ${
                          activeChild.isLocked ? 'bg-emerald-700' : 'bg-rose-700'
                        }`}
                      >
                        {activeChild.isLocked ? (
                          <Unlock className="w-3.5 h-3.5" />
                        ) : (
                          <Lock className="w-3.5 h-3.5" />
                        )}
                        {activeChild.isLocked ? t.unlockDevice : t.lockDevice}
                      </button>
                      <button
                        type="button"
                        onClick={onAddBonusTime}
                        className="py-2 px-3 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200"
                      >
                        {t.addBonusTime}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="bg-white border border-slate-200 rounded-xl p-3">
                      <div className="text-[11px] text-slate-500">{t.usedToday}</div>
                      <div className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                        {formatMinutes(activeChild.usedMinutesToday, lang)}
                      </div>
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        {t.remaining}: {formatMinutes(remainingMins, lang)}
                      </div>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-3">
                      <div className="text-[11px] text-slate-500">{t.alertsOpen}</div>
                      <div className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                        {openAlertsCount}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {activeChild.currentZone || t.outsideZones}
                      </div>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2">
                    <div className="text-xs font-semibold text-slate-900">{t.activeAppLabel}</div>
                    <div className="text-sm font-medium text-teal-700">
                      {activeChild.activeApp || 'Home Screen'}
                    </div>
                    <div className="text-xs text-slate-500">{activeChild.activeScreenTitle}</div>
                  </div>
                </>
              )}

              {parentTab === 'live' && (
                <div className="space-y-3">
                  <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2.5">
                    <div className="text-xs font-semibold text-slate-900">
                      {t.liveScreenMirror}
                    </div>
                    <div className="text-xs text-slate-600">
                      {t.activeAppLabel}: <span className="font-medium">{activeChild.activeApp}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleParentCommand(
                            'capture_screen',
                            'snapshot',
                            `Screen capture (${activeChild.activeApp})`,
                            `Captured active screen on ${activeChild.deviceName}.`
                          )
                        }
                        className="py-2 px-2 bg-teal-700 text-white rounded-lg text-[11px] font-medium flex flex-col items-center gap-1"
                      >
                        <Smartphone className="w-4 h-4" />
                        Screen
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleParentCommand(
                            'capture_rear_camera',
                            'snapshot',
                            'Rear camera photo requested',
                            `Snapshot taken near ${activeChild.locationLabel}.`
                          )
                        }
                        className="py-2 px-2 bg-teal-700 text-white rounded-lg text-[11px] font-medium flex flex-col items-center gap-1"
                      >
                        <Camera className="w-4 h-4" />
                        Camera
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleParentCommand(
                            'start_audio',
                            'audio_monitor',
                            'One-way surround audio started',
                            `Listening to ambient sound on ${activeChild.deviceName}.`
                          )
                        }
                        className="py-2 px-2 bg-teal-700 text-white rounded-lg text-[11px] font-medium flex flex-col items-center gap-1"
                      >
                        <Mic className="w-4 h-4" />
                        Audio
                      </button>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2">
                    <div className="text-xs font-semibold text-slate-900">{t.remoteCamera}</div>
                    {!snapshotErr ? (
                      <img
                        src="/src/assets/images/snapshot_study_desk_1797276442440.jpg"
                        alt="Remote camera preview"
                        referrerPolicy="no-referrer"
                        onError={() => setSnapshotErr(true)}
                        className="w-full h-36 object-cover rounded-lg border border-slate-200"
                      />
                    ) : (
                      <div className="w-full h-36 rounded-lg border border-slate-200 bg-slate-100 flex items-center justify-center text-xs text-slate-500">
                        {activeChild.locationLabel}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {parentTab === 'location' && (
                <div className="space-y-3">
                  <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-1.5">
                    <div className="text-xs font-semibold text-slate-900">{t.gpsTracker}</div>
                    <div className="text-sm font-medium text-teal-800">
                      {activeChild.locationLabel}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 tabular-nums" dir="ltr">
                      {activeChild.locationLat.toFixed(4)}, {activeChild.locationLng.toFixed(4)}
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2">
                    <div className="text-xs font-semibold text-slate-900">{t.createSafeZone}</div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newZoneName}
                        onChange={(e) => setNewZoneName(e.target.value)}
                        placeholder={t.zoneName}
                        className="flex-1 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          if (!newZoneName.trim()) return;
                          const name = newZoneName.trim();
                          setNewZoneName('');
                          await onCreateZone({
                            name,
                            lat: activeChild.locationLat,
                            lng: activeChild.locationLng,
                            radiusMeters: 250,
                            notifyEnter: true,
                            notifyExit: true,
                            zoneType: 'custom',
                          });
                        }}
                        className="px-3 py-1.5 text-xs font-semibold bg-teal-700 text-white rounded-lg"
                      >
                        {t.saveZone}
                      </button>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
                    {geofences.map((z) => (
                      <div key={z.id} className="p-3 flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-900">{z.name}</span>
                        <span className="font-mono text-slate-500 tabular-nums">{z.radiusMeters}m</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {parentTab === 'apps' && (
                <div className="space-y-3">
                  <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-slate-900">{t.dailyAllowance}</span>
                      <span className="font-mono tabular-nums">
                        {formatMinutes(activeChild.dailyLimitMinutes, lang)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={30}
                      max={480}
                      step={15}
                      value={activeChild.dailyLimitMinutes}
                      onChange={(e) => onUpdateDailyLimit(Number(e.target.value))}
                      className="w-full accent-teal-700"
                    />
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
                    {appRules.map((rule) => (
                      <div key={rule.id} className="p-3 space-y-2">
                        <div className="flex justify-between items-center text-xs">
                          <span className="font-semibold text-slate-900">{rule.appName}</span>
                          <span className="text-slate-500 tabular-nums">
                            {rule.usedMinutesToday}{t.minutesShort}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-1 bg-slate-100 p-0.5 rounded-lg">
                          {(['allowed', 'limited', 'blocked'] as const).map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() =>
                                onUpdateAppRule(
                                  rule.id,
                                  st,
                                  st === 'blocked' ? 0 : rule.dailyLimitMinutes || 45
                                )
                              }
                              className={`py-1 text-[11px] font-medium rounded-md ${
                                rule.status === st
                                  ? st === 'blocked'
                                    ? 'bg-rose-700 text-white'
                                    : st === 'limited'
                                      ? 'bg-amber-600 text-white'
                                      : 'bg-teal-700 text-white'
                                  : 'text-slate-600'
                              }`}
                            >
                              {st === 'allowed'
                                ? t.statusAllowed
                                : st === 'limited'
                                  ? t.statusLimited
                                  : t.statusBlocked}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
                    {schedules.map((s) => (
                      <div key={s.id} className="p-3 flex items-center justify-between text-xs">
                        <div>
                          <div className="font-medium text-slate-900">{s.title}</div>
                          <div className="font-mono text-[11px] text-slate-500">
                            {s.startTime} - {s.endTime}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onToggleSchedule(s.id, !s.enabled)}
                          className={`px-2.5 py-1 rounded-md font-medium ${
                            s.enabled
                              ? 'bg-teal-100 text-teal-800'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {s.enabled ? t.scheduleOn : t.scheduleOff}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {parentTab === 'alerts' && (
                <div className="space-y-2">
                  {alerts.map((a) => (
                    <div
                      key={a.id}
                      className="bg-white border border-slate-200 rounded-xl p-3 space-y-1.5"
                    >
                      <div className="text-xs font-semibold text-slate-900">{a.title}</div>
                      <div className="text-[11px] text-slate-600">{a.detail}</div>
                      <div className="flex items-center justify-between pt-1">
                        <span
                          className={`text-[10px] font-semibold ${
                            a.severity === 'critical'
                              ? 'text-rose-700'
                              : a.severity === 'warning'
                                ? 'text-amber-700'
                                : 'text-slate-500'
                          }`}
                        >
                          {formatSeverityLabel(a.severity, lang)}
                        </span>
                        {a.resolved ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700">
                            <CheckCircle2 className="w-3 h-3" />
                            {t.resolved}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onResolveAlert(a.id)}
                            className="text-[11px] font-medium text-teal-700 hover:underline"
                          >
                            {t.markResolved}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border-t border-slate-200 px-2 py-1.5 grid grid-cols-5 gap-1">
              {(
                [
                  { id: 'overview', label: t.navOverview, icon: Shield },
                  { id: 'live', label: t.emulatorTabMonitor, icon: Eye },
                  { id: 'location', label: t.navLocation, icon: MapPin },
                  { id: 'apps', label: t.emulatorTabApps, icon: AppWindow },
                  {
                    id: 'alerts',
                    label: openAlertsCount > 0 ? `${t.navAlerts} (${openAlertsCount})` : t.navAlerts,
                    icon: AlertTriangle,
                  },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = parentTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setParentTab(tab.id)}
                    className={`py-1 flex flex-col items-center gap-0.5 text-[10px] font-medium rounded-lg ${
                      active ? 'text-teal-700' : 'text-slate-500'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="truncate max-w-full px-0.5">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT PHONE: CHILD PHONE */}
        <div className="w-full max-w-[360px] space-y-2">
          <div className="text-xs font-semibold text-slate-600 text-center">
            {t.childPhoneHeader} (com.safenest.child)
          </div>
          <div className="rounded-[32px] border-[6px] border-slate-900 bg-slate-50 overflow-hidden shadow-lg flex flex-col h-[670px]">
            <div className="bg-sky-700 text-white px-4 pt-3 pb-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4" />
                <span className="font-display text-sm font-bold">SafeNest Kids</span>
              </div>
              <span className="text-[11px] font-mono tabular-nums">
                {activeChild.batteryPercent}%
              </span>
            </div>

            {activeChild.isLocked || blockedScreen ? (
              <div className="flex-1 bg-slate-900 text-white p-6 flex flex-col items-center justify-center text-center space-y-4">
                <Lock className="w-14 h-14 text-rose-400" />
                <div className="font-display text-xl font-bold">
                  {activeChild.isLocked
                    ? t.simLockedOverlay
                    : `${blockedScreen?.app} · ${t.simBlockedNotice}`}
                </div>
                <p className="text-xs text-slate-300 leading-relaxed max-w-xs">
                  {activeChild.isLocked
                    ? t.screenPausedNote
                    : blockedScreen?.reason}
                </p>
                {!activeChild.isLocked && blockedScreen && (
                  <button
                    type="button"
                    onClick={() => setBlockedScreen(null)}
                    className="px-4 py-2 text-xs font-semibold bg-teal-700 hover:bg-teal-600 text-white rounded-lg"
                  >
                    {t.goToHomeScreen}
                  </button>
                )}
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
                <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-1">
                  <div className="text-xs text-slate-500">{activeChild.name} · {activeChild.deviceName}</div>
                  <div className="font-mono text-base font-bold text-sky-700 tabular-nums">
                    {t.remaining}: {formatMinutes(remainingMins, lang)}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {activeChild.locationLabel}
                  </div>
                </div>

                {childToast && (
                  <div className="p-2.5 bg-sky-50 border border-sky-200 rounded-lg text-xs text-sky-900">
                    {childToast}
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-700">
                    {t.tapAppPrompt}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {appRules.map((rule) => (
                      <button
                        key={rule.id}
                        type="button"
                        disabled={busy}
                        onClick={() => handleKidOpenApp(rule)}
                        className="p-2.5 bg-white border border-slate-200 hover:border-sky-600 rounded-xl text-start transition-colors"
                      >
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {rule.appName}
                        </div>
                        <div
                          className={`text-[11px] ${
                            rule.status === 'blocked'
                              ? 'text-rose-700'
                              : rule.status === 'limited'
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                          }`}
                        >
                          {rule.status === 'blocked'
                            ? t.statusBlocked
                            : rule.status === 'limited'
                              ? t.statusLimited
                              : t.statusAllowed}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-700">
                    {t.moveLocationPrompt}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {SIM_LOCATIONS.map((loc) => (
                      <button
                        key={loc.label}
                        type="button"
                        disabled={busy}
                        onClick={() => handleKidMove(loc)}
                        className="p-2 bg-white border border-slate-200 hover:border-sky-600 rounded-lg text-[11px] text-slate-700 flex items-center gap-1.5 truncate"
                      >
                        <MapPin className="w-3 h-3 text-sky-700 shrink-0" />
                        <span className="truncate">{loc.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleKidSos}
                  className="w-full py-3 bg-rose-700 hover:bg-rose-800 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2"
                >
                  <AlertTriangle className="w-4 h-4" />
                  {t.sendSosBtn}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
