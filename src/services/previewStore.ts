import { Timestamp } from 'firebase/firestore';
import type {
  AlertSeverity,
  AlertType,
  AppRule,
  AppRuleStatus,
  ChildDevice,
  DowntimeSchedule,
  GeofenceType,
  GeofenceZone,
  PlatformType,
  RemoteCommand,
  RemoteCommandType,
  SafetyAlert,
  ScheduleMode,
} from '../types';

export interface PreviewFamilyState {
  children: ChildDevice[];
  appRules: Record<string, AppRule[]>;
  schedules: Record<string, DowntimeSchedule[]>;
  geofences: Record<string, GeofenceZone[]>;
  alerts: Record<string, SafetyAlert[]>;
  commands: Record<string, RemoteCommand[]>;
}

const STORAGE_KEY = 'safenest_preview_state_v2';

function nowTs(offsetSeconds = 0): Timestamp {
  return Timestamp.fromMillis(Date.now() + offsetSeconds * 1000);
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createDefaultPreviewState(): PreviewFamilyState {
  const laylaId = 'child_layla';
  const omarId = 'child_omar';
  const pid = 'preview_parent';

  const children: ChildDevice[] = [
    {
      id: laylaId,
      parentId: pid,
      name: 'Layla',
      age: 11,
      deviceName: 'Pixel 8a',
      platform: 'android',
      avatarUrl: '/src/assets/images/avatar_child_layla_1797276440299.jpg',
      pairingCode: '482910',
      isLocked: false,
      dailyLimitMinutes: 180,
      usedMinutesToday: 118,
      batteryPercent: 82,
      activeApp: 'Khan Academy',
      activeScreenTitle: 'Geometry Practice · Unit 4',
      locationLat: 24.7192,
      locationLng: 46.6815,
      locationLabel: 'Al-Noor Academy · North Wing',
      currentZone: 'Al-Noor Academy',
      webFilterCategories: ['adult', 'gambling', 'violence', 'social_unverified'],
      blockedDomains: ['random-chat.example', 'clickbait-games.example'],
      createdAt: nowTs(-86400),
      updatedAt: nowTs(-120),
    },
    {
      id: omarId,
      parentId: pid,
      name: 'Omar',
      age: 9,
      deviceName: 'Galaxy Tab A9',
      platform: 'android',
      avatarUrl: '/src/assets/images/avatar_child_omar_1797276442164.jpg',
      pairingCode: '739204',
      isLocked: false,
      dailyLimitMinutes: 120,
      usedMinutesToday: 64,
      batteryPercent: 91,
      activeApp: 'Minecraft',
      activeScreenTitle: 'Creative World · Offline',
      locationLat: 24.7136,
      locationLng: 46.6753,
      locationLabel: 'Home · Study Desk',
      currentZone: 'Home',
      webFilterCategories: ['adult', 'gambling', 'violence', 'social_unverified'],
      blockedDomains: ['random-chat.example'],
      createdAt: nowTs(-86400),
      updatedAt: nowTs(-90),
    },
  ];

  const appRules: Record<string, AppRule[]> = {
    [laylaId]: [
      { id: 'app_khan', parentId: pid, childId: laylaId, appName: 'Khan Academy', packageId: 'org.khanacademy.android', category: 'education', status: 'allowed', dailyLimitMinutes: 240, usedMinutesToday: 40, updatedAt: nowTs(-300) },
      { id: 'app_youtube', parentId: pid, childId: laylaId, appName: 'YouTube', packageId: 'com.google.android.youtube', category: 'video', status: 'limited', dailyLimitMinutes: 45, usedMinutesToday: 38, updatedAt: nowTs(-300) },
      { id: 'app_whatsapp', parentId: pid, childId: laylaId, appName: 'WhatsApp', packageId: 'com.whatsapp', category: 'messaging', status: 'allowed', dailyLimitMinutes: 60, usedMinutesToday: 22, updatedAt: nowTs(-300) },
      { id: 'app_roblox', parentId: pid, childId: laylaId, appName: 'Roblox', packageId: 'com.roblox.client', category: 'games', status: 'limited', dailyLimitMinutes: 30, usedMinutesToday: 18, updatedAt: nowTs(-300) },
      { id: 'app_chrome', parentId: pid, childId: laylaId, appName: 'Chrome Browser', packageId: 'com.android.chrome', category: 'browser', status: 'allowed', dailyLimitMinutes: 90, usedMinutesToday: 15, updatedAt: nowTs(-300) },
      { id: 'app_tiktok', parentId: pid, childId: laylaId, appName: 'TikTok', packageId: 'com.zhiliaoapp.musically', category: 'social', status: 'blocked', dailyLimitMinutes: 0, usedMinutesToday: 0, updatedAt: nowTs(-300) },
    ],
    [omarId]: [
      { id: 'app_minecraft', parentId: pid, childId: omarId, appName: 'Minecraft', packageId: 'com.mojang.minecraftpe', category: 'games', status: 'limited', dailyLimitMinutes: 45, usedMinutesToday: 32, updatedAt: nowTs(-300) },
      { id: 'app_youtube_kids', parentId: pid, childId: omarId, appName: 'YouTube Kids', packageId: 'com.google.android.apps.youtube.kids', category: 'video', status: 'allowed', dailyLimitMinutes: 60, usedMinutesToday: 22, updatedAt: nowTs(-300) },
      { id: 'app_duolingo', parentId: pid, childId: omarId, appName: 'Duolingo', packageId: 'com.duolingo', category: 'education', status: 'allowed', dailyLimitMinutes: 120, usedMinutesToday: 10, updatedAt: nowTs(-300) },
      { id: 'app_tiktok', parentId: pid, childId: omarId, appName: 'TikTok', packageId: 'com.zhiliaoapp.musically', category: 'social', status: 'blocked', dailyLimitMinutes: 0, usedMinutesToday: 0, updatedAt: nowTs(-300) },
    ],
  };

  const schedules: Record<string, DowntimeSchedule[]> = {
    [laylaId]: [
      { id: 'sched_school', parentId: pid, childId: laylaId, title: 'School Focus Hours', startTime: '07:30', endTime: '14:30', days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu'], enabled: true, mode: 'school', updatedAt: nowTs(-3600) },
      { id: 'sched_bedtime', parentId: pid, childId: laylaId, title: 'Bedtime Lock', startTime: '21:00', endTime: '06:30', days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], enabled: true, mode: 'bedtime', updatedAt: nowTs(-3600) },
    ],
    [omarId]: [
      { id: 'sched_bedtime', parentId: pid, childId: omarId, title: 'Early Bedtime', startTime: '20:30', endTime: '06:30', days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], enabled: true, mode: 'bedtime', updatedAt: nowTs(-3600) },
    ],
  };

  const geofences: Record<string, GeofenceZone[]> = {
    [laylaId]: [
      { id: 'zone_home', parentId: pid, childId: laylaId, name: 'Home', lat: 24.7136, lng: 46.6753, radiusMeters: 250, notifyEnter: true, notifyExit: true, zoneType: 'home', updatedAt: nowTs(-7200) },
      { id: 'zone_school', parentId: pid, childId: laylaId, name: 'Al-Noor Academy', lat: 24.7192, lng: 46.6815, radiusMeters: 300, notifyEnter: true, notifyExit: true, zoneType: 'school', updatedAt: nowTs(-7200) },
      { id: 'zone_park', parentId: pid, childId: laylaId, name: 'Neighborhood Park', lat: 24.7105, lng: 46.6838, radiusMeters: 220, notifyEnter: true, notifyExit: true, zoneType: 'park', updatedAt: nowTs(-7200) },
    ],
    [omarId]: [
      { id: 'zone_home', parentId: pid, childId: omarId, name: 'Home', lat: 24.7136, lng: 46.6753, radiusMeters: 250, notifyEnter: true, notifyExit: true, zoneType: 'home', updatedAt: nowTs(-7200) },
    ],
  };

  const alerts: Record<string, SafetyAlert[]> = {
    [laylaId]: [
      {
        id: 'alert_3',
        parentId: pid,
        childId: laylaId,
        type: 'social_flag',
        severity: 'critical',
        title: 'Synced WhatsApp message from unknown contact',
        detail: 'Notification preview flagged unfamiliar number in group invite.',
        appName: 'WhatsApp',
        resolved: false,
        createdAt: nowTs(-420),
      },
      {
        id: 'alert_1',
        parentId: pid,
        childId: laylaId,
        type: 'app_blocked',
        severity: 'warning',
        title: 'Blocked launch attempt: TikTok',
        detail: 'Child attempted to open TikTok during School Focus Hours.',
        appName: 'TikTok',
        resolved: false,
        createdAt: nowTs(-1200),
      },
      {
        id: 'alert_2',
        parentId: pid,
        childId: laylaId,
        type: 'geofence_enter',
        severity: 'info',
        title: 'Arrived at Al-Noor Academy',
        detail: 'Entered Safe Zone "Al-Noor Academy" (300m radius).',
        appName: '',
        resolved: false,
        createdAt: nowTs(-3600),
      },
    ],
    [omarId]: [],
  };

  const commands: Record<string, RemoteCommand[]> = {
    [laylaId]: [
      {
        id: 'cmd_init_1',
        parentId: pid,
        childId: laylaId,
        command: 'sync_location',
        status: 'completed',
        resultSummary: 'GPS coordinates refreshed at Al-Noor Academy · North Wing.',
        createdAt: nowTs(-900),
        updatedAt: nowTs(-895),
      },
    ],
    [omarId]: [],
  };

  return { children, appRules, schedules, geofences, alerts, commands };
}

export function loadPreviewState(): PreviewFamilyState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultPreviewState();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.children)) return createDefaultPreviewState();
    // Rehydrate Timestamp objects
    const rehydrateTs = (ts: { seconds?: number; nanoseconds?: number } | undefined) =>
      ts && typeof ts.seconds === 'number'
        ? new Timestamp(ts.seconds, ts.nanoseconds ?? 0)
        : nowTs();

    parsed.children = parsed.children.map((c: ChildDevice) => ({
      ...c,
      createdAt: rehydrateTs(c.createdAt),
      updatedAt: rehydrateTs(c.updatedAt),
    }));
    for (const cid of Object.keys(parsed.alerts || {})) {
      parsed.alerts[cid] = (parsed.alerts[cid] || []).map((a: SafetyAlert) => ({
        ...a,
        createdAt: rehydrateTs(a.createdAt),
      }));
    }
    for (const cid of Object.keys(parsed.commands || {})) {
      parsed.commands[cid] = (parsed.commands[cid] || []).map((cmd: RemoteCommand) => ({
        ...cmd,
        createdAt: rehydrateTs(cmd.createdAt),
        updatedAt: rehydrateTs(cmd.updatedAt),
      }));
    }
    return parsed as PreviewFamilyState;
  } catch {
    return createDefaultPreviewState();
  }
}

export function savePreviewState(state: PreviewFamilyState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function previewPairChild(
  state: PreviewFamilyState,
  input: {
    name: string;
    age: number;
    deviceName: string;
    platform: PlatformType;
    avatarUrl: string;
    pairingCode: string;
  }
): { nextState: PreviewFamilyState; newChildId: string } {
  const newChildId = makeId('child');
  const pid = 'preview_parent';
  const newChild: ChildDevice = {
    id: newChildId,
    parentId: pid,
    name: input.name.trim().slice(0, 50),
    age: Math.min(18, Math.max(3, input.age)),
    deviceName: input.deviceName.trim().slice(0, 60),
    platform: input.platform,
    avatarUrl: input.avatarUrl,
    pairingCode: input.pairingCode,
    isLocked: false,
    dailyLimitMinutes: 180,
    usedMinutesToday: 42,
    batteryPercent: 88,
    activeApp: 'Khan Academy',
    activeScreenTitle: 'Algebra Foundations · Practice',
    locationLat: 24.7136,
    locationLng: 46.6753,
    locationLabel: 'Home · Al-Olaya District',
    currentZone: 'Home',
    webFilterCategories: ['adult', 'gambling', 'violence'],
    blockedDomains: ['unverified-stream.example'],
    createdAt: nowTs(),
    updatedAt: nowTs(),
  };

  const starterApps: AppRule[] = [
    { id: 'app_youtube', parentId: pid, childId: newChildId, appName: 'YouTube', packageId: 'com.google.android.youtube', category: 'video', status: 'limited', dailyLimitMinutes: 45, usedMinutesToday: 24, updatedAt: nowTs() },
    { id: 'app_tiktok', parentId: pid, childId: newChildId, appName: 'TikTok', packageId: 'com.zhiliaoapp.musically', category: 'social', status: 'blocked', dailyLimitMinutes: 0, usedMinutesToday: 0, updatedAt: nowTs() },
    { id: 'app_whatsapp', parentId: pid, childId: newChildId, appName: 'WhatsApp', packageId: 'com.whatsapp', category: 'messaging', status: 'allowed', dailyLimitMinutes: 90, usedMinutesToday: 12, updatedAt: nowTs() },
    { id: 'app_khan', parentId: pid, childId: newChildId, appName: 'Khan Academy', packageId: 'org.khanacademy.android', category: 'education', status: 'allowed', dailyLimitMinutes: 180, usedMinutesToday: 34, updatedAt: nowTs() },
    { id: 'app_roblox', parentId: pid, childId: newChildId, appName: 'Roblox', packageId: 'com.roblox.client', category: 'games', status: 'limited', dailyLimitMinutes: 30, usedMinutesToday: 18, updatedAt: nowTs() },
  ];

  const nextState: PreviewFamilyState = {
    children: [...state.children, newChild].sort((a, b) => a.name.localeCompare(b.name)),
    appRules: { ...state.appRules, [newChildId]: starterApps },
    schedules: {
      ...state.schedules,
      [newChildId]: [
        {
          id: 'sched_bedtime',
          parentId: pid,
          childId: newChildId,
          title: 'Bedtime Rest',
          startTime: '21:00',
          endTime: '07:00',
          days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
          enabled: true,
          mode: 'bedtime',
          updatedAt: nowTs(),
        },
      ],
    },
    geofences: {
      ...state.geofences,
      [newChildId]: [
        {
          id: 'zone_home',
          parentId: pid,
          childId: newChildId,
          name: 'Home',
          lat: 24.7136,
          lng: 46.6753,
          radiusMeters: 250,
          notifyEnter: true,
          notifyExit: true,
          zoneType: 'home',
          updatedAt: nowTs(),
        },
      ],
    },
    alerts: { ...state.alerts, [newChildId]: [] },
    commands: { ...state.commands, [newChildId]: [] },
  };
  return { nextState, newChildId };
}

export function previewCreateAlert(
  state: PreviewFamilyState,
  childId: string,
  input: { type: AlertType; severity: AlertSeverity; title: string; detail: string; appName?: string }
): PreviewFamilyState {
  const newAlert: SafetyAlert = {
    id: makeId('alert'),
    parentId: 'preview_parent',
    childId,
    type: input.type,
    severity: input.severity,
    title: input.title.slice(0, 100),
    detail: input.detail.slice(0, 300),
    appName: input.appName || '',
    resolved: false,
    createdAt: nowTs(),
  };
  return {
    ...state,
    alerts: {
      ...state.alerts,
      [childId]: [newAlert, ...(state.alerts[childId] || [])],
    },
  };
}

export function previewSendCommand(
  state: PreviewFamilyState,
  childId: string,
  command: RemoteCommandType,
  summary: string
): PreviewFamilyState {
  const cmd: RemoteCommand = {
    id: makeId('cmd'),
    parentId: 'preview_parent',
    childId,
    command,
    status: 'completed',
    resultSummary: summary,
    createdAt: nowTs(),
    updatedAt: nowTs(),
  };
  return {
    ...state,
    commands: {
      ...state.commands,
      [childId]: [cmd, ...(state.commands[childId] || [])],
    },
  };
}

export function previewUpdateAppRule(
  state: PreviewFamilyState,
  childId: string,
  ruleId: string,
  status: AppRuleStatus,
  dailyLimitMinutes: number
): PreviewFamilyState {
  return {
    ...state,
    appRules: {
      ...state.appRules,
      [childId]: (state.appRules[childId] || []).map((r) =>
        r.id === ruleId ? { ...r, status, dailyLimitMinutes, updatedAt: nowTs() } : r
      ),
    },
  };
}

export function previewCreateSchedule(
  state: PreviewFamilyState,
  childId: string,
  input: { title: string; startTime: string; endTime: string; days: string[]; mode: ScheduleMode }
): PreviewFamilyState {
  const sched: DowntimeSchedule = {
    id: makeId('sched'),
    parentId: 'preview_parent',
    childId,
    title: input.title,
    startTime: input.startTime,
    endTime: input.endTime,
    days: input.days,
    enabled: true,
    mode: input.mode,
    updatedAt: nowTs(),
  };
  return {
    ...state,
    schedules: {
      ...state.schedules,
      [childId]: [...(state.schedules[childId] || []), sched],
    },
  };
}

export function previewCreateGeofence(
  state: PreviewFamilyState,
  childId: string,
  input: {
    name: string;
    lat: number;
    lng: number;
    radiusMeters: number;
    notifyEnter: boolean;
    notifyExit: boolean;
    zoneType: GeofenceType;
  }
): PreviewFamilyState {
  const zone: GeofenceZone = {
    id: makeId('zone'),
    parentId: 'preview_parent',
    childId,
    name: input.name,
    lat: input.lat,
    lng: input.lng,
    radiusMeters: input.radiusMeters,
    notifyEnter: input.notifyEnter,
    notifyExit: input.notifyExit,
    zoneType: input.zoneType,
    updatedAt: nowTs(),
  };
  return {
    ...state,
    geofences: {
      ...state.geofences,
      [childId]: [...(state.geofences[childId] || []), zone],
    },
  };
}
