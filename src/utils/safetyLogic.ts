import type {
  AppRule,
  ChildDevice,
  DowntimeSchedule,
  GeofenceZone,
} from '../types';

const EARTH_RADIUS_METERS = 6_371_000;

export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

export function findMatchingGeofence(
  lat: number,
  lng: number,
  geofences: GeofenceZone[]
): GeofenceZone | null {
  let closest: { zone: GeofenceZone; dist: number } | null = null;
  for (const zone of geofences) {
    const dist = haversineDistanceMeters(lat, lng, zone.lat, zone.lng);
    if (dist <= zone.radiusMeters) {
      if (!closest || dist < closest.dist) {
        closest = { zone, dist };
      }
    }
  }
  return closest?.zone ?? null;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function parseTimeToMinutes(hhmm: string): number | null {
  const match = /^([01][0-9]|2[0-3]):([0-5][0-9])$/.exec(hhmm.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function isScheduleActiveAt(
  schedule: DowntimeSchedule,
  date: Date = new Date()
): boolean {
  if (!schedule.enabled) return false;
  const startMins = parseTimeToMinutes(schedule.startTime);
  const endMins = parseTimeToMinutes(schedule.endTime);
  if (startMins === null || endMins === null) return false;

  const dayIdx = date.getDay();
  const prevDayIdx = (dayIdx + 6) % 7;
  const todayName = WEEKDAYS[dayIdx];
  const prevDayName = WEEKDAYS[prevDayIdx];
  const nowMins = date.getHours() * 60 + date.getMinutes();

  if (startMins === endMins) {
    return schedule.days.includes(todayName);
  }

  if (startMins < endMins) {
    return (
      schedule.days.includes(todayName) &&
      nowMins >= startMins &&
      nowMins < endMins
    );
  }

  // Overnight window (e.g. 21:00 -> 07:00)
  if (nowMins >= startMins) {
    return schedule.days.includes(todayName);
  }
  if (nowMins < endMins) {
    return schedule.days.includes(prevDayName);
  }
  return false;
}

export interface AppAccessDecision {
  allowed: boolean;
  reasonCode:
    | 'allowed'
    | 'device_locked'
    | 'daily_limit'
    | 'app_blocked'
    | 'app_limit'
    | 'downtime_schedule';
  scheduleTitle?: string;
}

export function evaluateAppAccess(params: {
  child: Pick<ChildDevice, 'isLocked' | 'usedMinutesToday' | 'dailyLimitMinutes'>;
  rule: Pick<AppRule, 'status' | 'usedMinutesToday' | 'dailyLimitMinutes' | 'category'>;
  schedules?: DowntimeSchedule[];
  now?: Date;
}): AppAccessDecision {
  const { child, rule, schedules = [], now = new Date() } = params;

  if (child.isLocked) {
    return { allowed: false, reasonCode: 'device_locked' };
  }

  if (rule.status === 'blocked') {
    return { allowed: false, reasonCode: 'app_blocked' };
  }

  if (child.usedMinutesToday >= child.dailyLimitMinutes) {
    return { allowed: false, reasonCode: 'daily_limit' };
  }

  if (rule.status === 'limited' && rule.usedMinutesToday >= rule.dailyLimitMinutes) {
    return { allowed: false, reasonCode: 'app_limit' };
  }

  // Educational apps remain accessible during school/homework schedules unless device is locked
  const activeDowntime = schedules.find((s) => {
    if (!isScheduleActiveAt(s, now)) return false;
    if (rule.category === 'education' && (s.mode === 'school' || s.mode === 'homework')) {
      return false;
    }
    return true;
  });

  if (activeDowntime) {
    return {
      allowed: false,
      reasonCode: 'downtime_schedule',
      scheduleTitle: activeDowntime.title,
    };
  }

  return { allowed: true, reasonCode: 'allowed' };
}

const BIN_WEIGHTS = [
  { hour: '08:00', shortHour: '08h', weight: 0.08 },
  { hour: '10:00', shortHour: '10h', weight: 0.12 },
  { hour: '12:00', shortHour: '12h', weight: 0.18 },
  { hour: '14:00', shortHour: '14h', weight: 0.16 },
  { hour: '16:00', shortHour: '16h', weight: 0.25 },
  { hour: '18:00', shortHour: '18h', weight: 0.14 },
  { hour: '20:00', shortHour: '20h', weight: 0.07 },
] as const;

export interface HourlyActivityBin {
  hour: string;
  shortHour: string;
  minutes: number;
}

export function computeHourlyActivityBins(usedMinutesToday: number): HourlyActivityBin[] {
  const total = Math.max(0, Math.round(usedMinutesToday));
  if (total === 0) {
    return BIN_WEIGHTS.map((b) => ({
      hour: b.hour,
      shortHour: b.shortHour,
      minutes: 0,
    }));
  }

  const raw = BIN_WEIGHTS.map((b) => ({
    hour: b.hour,
    shortHour: b.shortHour,
    minutes: Math.floor(total * b.weight),
    rem: (total * b.weight) % 1,
  }));

  let assigned = raw.reduce((acc, r) => acc + r.minutes, 0);
  const byRemainder = [...raw].sort((a, b) => b.rem - a.rem);
  let i = 0;
  while (assigned < total && i < byRemainder.length) {
    byRemainder[i].minutes += 1;
    assigned += 1;
    i += 1;
  }

  return raw.map(({ hour, shortHour, minutes }) => ({ hour, shortHour, minutes }));
}

export function sanitizeDomainInput(raw: string): string | null {
  const stripped = raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split('/')[0]
    .split('?')[0]
    .split('#')[0]
    .trim();

  if (!stripped || stripped.length > 80) return null;
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(stripped)) {
    return null;
  }
  return stripped;
}

export function computeMapViewport(
  childLat: number,
  childLng: number,
  geofences: Pick<GeofenceZone, 'lat' | 'lng'>[]
): { minLat: number; maxLat: number; minLng: number; maxLng: number } {
  const lats = [childLat, ...geofences.map((z) => z.lat)].filter(Number.isFinite);
  const lngs = [childLng, ...geofences.map((z) => z.lng)].filter(Number.isFinite);

  const rawMinLat = Math.min(...lats);
  const rawMaxLat = Math.max(...lats);
  const rawMinLng = Math.min(...lngs);
  const rawMaxLng = Math.max(...lngs);

  const centerLat = (rawMinLat + rawMaxLat) / 2;
  const centerLng = (rawMinLng + rawMaxLng) / 2;

  const latSpan = Math.max(0.018, (rawMaxLat - rawMinLat) * 1.45);
  const lngSpan = Math.max(0.024, (rawMaxLng - rawMinLng) * 1.45);

  return {
    minLat: centerLat - latSpan / 2,
    maxLat: centerLat + latSpan / 2,
    minLng: centerLng - lngSpan / 2,
    maxLng: centerLng + lngSpan / 2,
  };
}
