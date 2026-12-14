import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeHourlyActivityBins,
  computeMapViewport,
  evaluateAppAccess,
  findMatchingGeofence,
  haversineDistanceMeters,
  isScheduleActiveAt,
  sanitizeDomainInput,
} from './safetyLogic';
import type { DowntimeSchedule, GeofenceZone } from '../types';
import { Timestamp } from 'firebase/firestore';

const mockTs = Timestamp.fromMillis(1700000000000);

const makeZone = (overrides: Partial<GeofenceZone>): GeofenceZone => ({
  id: 'z1',
  parentId: 'p1',
  childId: 'c1',
  name: 'Home',
  lat: 24.7136,
  lng: 46.6753,
  radiusMeters: 250,
  notifyEnter: true,
  notifyExit: true,
  zoneType: 'home',
  updatedAt: mockTs,
  ...overrides,
});

const makeSchedule = (overrides: Partial<DowntimeSchedule>): DowntimeSchedule => ({
  id: 's1',
  parentId: 'p1',
  childId: 'c1',
  title: 'Bedtime',
  startTime: '21:00',
  endTime: '07:00',
  days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  enabled: true,
  mode: 'bedtime',
  updatedAt: mockTs,
  ...overrides,
});

test('haversineDistanceMeters computes zero for identical points and accurate distance for nearby points', () => {
  assert.equal(haversineDistanceMeters(24.7136, 46.6753, 24.7136, 46.6753), 0);
  const dist = haversineDistanceMeters(24.7136, 46.6753, 24.7192, 46.6815);
  assert.ok(dist > 800 && dist < 950, `Expected ~885m, got ${dist}`);
});

test('findMatchingGeofence matches closest zone within radiusMeters', () => {
  const home = makeZone({ id: 'home', name: 'Home', lat: 24.7136, lng: 46.6753, radiusMeters: 250 });
  const school = makeZone({ id: 'school', name: 'School', lat: 24.7192, lng: 46.6815, radiusMeters: 300 });

  const atHome = findMatchingGeofence(24.7138, 46.6755, [home, school]);
  assert.equal(atHome?.name, 'Home');

  const outside = findMatchingGeofence(24.73, 46.66, [home, school]);
  assert.equal(outside, null);
});

test('isScheduleActiveAt handles overnight and daytime windows', () => {
  const bedtime = makeSchedule({ startTime: '21:00', endTime: '07:00', days: ['Mon', 'Tue'] });
  const monNight = new Date('2026-12-14T22:30:00'); // Monday
  const tueEarly = new Date('2026-12-15T06:15:00'); // Tuesday early morning (Monday night schedule)
  const tueMidday = new Date('2026-12-15T12:00:00');
  assert.equal(isScheduleActiveAt(bedtime, monNight), true);
  assert.equal(isScheduleActiveAt(bedtime, tueEarly), true);
  assert.equal(isScheduleActiveAt(bedtime, tueMidday), false);

  const disabled = makeSchedule({ enabled: false });
  assert.equal(isScheduleActiveAt(disabled, monNight), false);
});

test('evaluateAppAccess enforces lock, block, daily limit, app cap, and downtime rules', () => {
  const child = { isLocked: false, usedMinutesToday: 60, dailyLimitMinutes: 180 };
  const allowedEdu = { status: 'allowed' as const, usedMinutesToday: 10, dailyLimitMinutes: 120, category: 'education' as const };
  const blockedSocial = { status: 'blocked' as const, usedMinutesToday: 0, dailyLimitMinutes: 0, category: 'social' as const };
  const cappedGame = { status: 'limited' as const, usedMinutesToday: 30, dailyLimitMinutes: 30, category: 'games' as const };

  assert.equal(evaluateAppAccess({ child: { ...child, isLocked: true }, rule: allowedEdu }).reasonCode, 'device_locked');
  assert.equal(evaluateAppAccess({ child, rule: blockedSocial }).reasonCode, 'app_blocked');
  assert.equal(evaluateAppAccess({ child, rule: cappedGame }).reasonCode, 'app_limit');
  assert.equal(evaluateAppAccess({ child: { ...child, usedMinutesToday: 180 }, rule: allowedEdu }).reasonCode, 'daily_limit');

  const schoolSched = makeSchedule({ title: 'School Hours', startTime: '08:00', endTime: '14:00', mode: 'school', days: ['Mon'] });
  const monday10am = new Date('2026-12-14T10:00:00');
  assert.equal(evaluateAppAccess({ child, rule: allowedEdu, schedules: [schoolSched], now: monday10am }).allowed, true);
  assert.equal(
    evaluateAppAccess({
      child,
      rule: { status: 'allowed', usedMinutesToday: 5, dailyLimitMinutes: 60, category: 'games' },
      schedules: [schoolSched],
      now: monday10am,
    }).reasonCode,
    'downtime_schedule'
  );
});

test('computeHourlyActivityBins always sums accurately to usedMinutesToday', () => {
  const zeroBins = computeHourlyActivityBins(0);
  assert.equal(zeroBins.reduce((s, b) => s + b.minutes, 0), 0);

  for (const total of [1, 17, 64, 118, 245]) {
    const bins = computeHourlyActivityBins(total);
    assert.equal(bins.length, 7);
    assert.equal(bins.reduce((s, b) => s + b.minutes, 0), total);
  }
});

test('sanitizeDomainInput strips protocol and path and rejects invalid domains', () => {
  assert.equal(sanitizeDomainInput('https://www.Example.COM/watch?v=1'), 'example.com');
  assert.equal(sanitizeDomainInput('chat.random-site.org'), 'chat.random-site.org');
  assert.equal(sanitizeDomainInput('not a domain'), null);
  assert.equal(sanitizeDomainInput('localhost'), null);
  assert.equal(sanitizeDomainInput(''), null);
});

test('computeMapViewport encloses child and all geofences with minimum span', () => {
  const vp = computeMapViewport(24.7136, 46.6753, []);
  assert.ok(vp.maxLat > 24.7136 && vp.minLat < 24.7136);
  assert.ok(vp.maxLng > 46.6753 && vp.minLng < 46.6753);

  const vpWide = computeMapViewport(30.0, 31.0, [{ lat: 30.1, lng: 31.2 }]);
  assert.ok(vpWide.minLat < 30.0 && vpWide.maxLat > 30.1);
  assert.ok(vpWide.minLng < 31.0 && vpWide.maxLng > 31.2);
});
