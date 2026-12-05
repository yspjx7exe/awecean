'use strict';

const http = require('node:http');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const UPLOAD_DIR = path.join(PUBLIC_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || '127.0.0.1';
const TZ = 'Asia/Shanghai';
const SESSION_DAYS = 30;
const INVITE_HOURS = 48;
const MAX_BODY = 32 * 1024 * 1024;
const CREATE_COST = 10;
const DAILY_NORMAL = 1;
const DAILY_MEMBER = 5;
const MAX_PENDANTS = 2;
const OWNER_PASSWORD_PREFIX = '咕咕嘎嘎';
const PASSWORD_PATTERN = /^[\x21-\x7E]+$/;

const MEMBERSHIP_TIERS = {
  none: { label: '普通成员', days: 0, rank: 0 },
  small: { label: '列兵', days: 7, rank: 1 },
  medium: { label: '下士', days: 30, rank: 2 },
  large: { label: '上尉', days: 90, rank: 3 },
  sea: { label: '少校', days: 180, rank: 4 },
  wang: { label: '上校', days: 365, rank: 5 },
  permanent: { label: '元帅', days: null, rank: 6, permanent: true },
};
const DEFAULT_AVATAR = '/assets/default-avatar.jpg';

const DEFAULT_OBJECT_TAGS = ['人物', '作品', '自然', '思想', '日常', '虚构', '历史', '音乐', '电影', '书籍'];

const loginAttempts = new Map();
const inviteApplyAttempts = new Map();

function throttleLogin(req) {
  const ip = req.socket?.remoteAddress || 'unknown';
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt < now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return;
  }
  entry.count += 1;
  if (entry.count > 12) throw new ApiError(429, '登录尝试过于频繁，请稍后再试', 'RATE_LIMITED');
}

const DATE_FMT = new Intl.DateTimeFormat('en-CA', {
  timeZone: TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function nowIso() {
  return new Date().toISOString();
}

function dayKey(date = new Date()) {
  return DATE_FMT.format(date);
}

function dayOffset(n) {
  return dayKey(new Date(Date.now() - n * 86400000));
}

function keyToUtc(key) {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function dayDiff(a, b) {
  return Math.round((keyToUtc(b) - keyToUtc(a)) / 86400000);
}

function keyAdd(key, n) {
  return new Date(keyToUtc(key) + n * 86400000).toISOString().slice(0, 10);
}

function atLocal(key, hour = 10) {
  return new Date(`${key}T${String(hour).padStart(2, '0')}:00:00+08:00`);
}

function id(prefix = '') {
  return prefix + crypto.randomBytes(9).toString('hex');
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password, salt, expected) {
  if (!salt || !expected) return false;
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(expected, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function cleanText(value, max = 500) {
  return String(value == null ? '' : value).replace(/\u0000/g, '').trim().slice(0, max);
}

function randomCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(8);
  let out = '';
  for (let i = 0; i < 8; i += 1) out += alphabet[bytes[i] % alphabet.length];
  return `AW-${out.slice(0, 4)}-${out.slice(4)}`;
}

function sendJson(res, status, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    ...extraHeaders,
  });
  res.end(body);
}

function ok(res, data, status = 200) {
  sendJson(res, status, { ok: true, data });
}

function fail(res, status, message, code = 'ERROR', details = null) {
  sendJson(res, status, { ok: false, error: { code, message, details } });
}

class ApiError extends Error {
  constructor(status, message, code = 'ERROR', details = null) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let db = null;
let saveTimer = null;

function createEmptyDb() {
  return {
    meta: { version: 1, createdAt: nowIso(), seededAt: null },
    users: [],
    objects: [],
    respects: [],
    sessions: [],
    invites: [],
    reports: [],
    mails: [],
    help: [],
  };
}

async function loadDb() {
  await fsp.mkdir(DATA_DIR, { recursive: true });
  await fsp.mkdir(UPLOAD_DIR, { recursive: true });
  try {
    const raw = await fsp.readFile(DB_FILE, 'utf8');
    db = JSON.parse(raw);
    for (const key of ['users', 'objects', 'respects', 'sessions', 'invites', 'reports', 'mails', 'help', 'coverQuotes', 'authMascots', 'afdianOrders', 'customizationAssets']) {
      if (!Array.isArray(db[key])) db[key] = [];
    }
    if (!db.meta) db.meta = {};
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.error('Could not read database, starting fresh:', error);
    }
    db = createEmptyDb();
    seedDb();
    await saveDbNow();
  }
  if (!db.meta.seededAt) {
    seedDb();
    await saveDbNow();
  }
  if (!db.coverQuotes.length) {
    db.coverQuotes = [
      { id: id('q_'), text: '敬畏是一片没有尽头的海', source: 'Awecean', createdAt: nowIso() },
      { id: id('q_'), text: '我唯一知道的，就是我一无所知', source: '苏格拉底', createdAt: nowIso() },
      { id: id('q_'), text: '无穷的远方，无数的人们，都和我有关', source: '鲁迅', createdAt: nowIso() },
    ];
  }
  if (!db.authMascots.length) {
    db.authMascots = [
      { id: id('a_'), url: '/assets/auth-1.png', x: 54, y: 72, scale: 1, createdAt: nowIso() },
      { id: id('a_'), url: '/assets/auth-2.png', x: 52, y: 72, scale: 1, createdAt: nowIso() },
      { id: id('a_'), url: '/assets/login-mascot.png', x: 54, y: 74, scale: 1, createdAt: nowIso() },
      { id: id('a_'), url: '/assets/mascot-bird.png', x: 56, y: 72, scale: 1, createdAt: nowIso() },
    ];
  }
  cleanupInvites();
  cleanupObjects();
  recalcAll();
}

function saveDb() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    saveDbNow().catch((error) => console.error('Save failed:', error));
  }, 120);
}

async function saveDbNow() {
  const tmp = `${DB_FILE}.tmp`;
  await fsp.writeFile(tmp, JSON.stringify(db, null, 2), 'utf8');
  await fsp.rename(tmp, DB_FILE);
}

function findUserByUsername(username) {
  const needle = String(username || '').toLowerCase();
  return db.users.find((u) => u.usernameLower === needle);
}

function findUserById(userId) {
  return db.users.find((u) => u.id === userId);
}

function userName(userId) {
  return findUserById(userId)?.username || '已注销';
}

function tierForDays(days) {
  if (days <= 0) return 'none';
  if (days <= 7) return 'small';
  if (days <= 30) return 'medium';
  if (days <= 90) return 'large';
  if (days <= 180) return 'sea';
  return 'wang';
}

function membershipInfo(user) {
  const owner = user?.role === 'owner';
  const permanent = Boolean(owner || user?.membershipPermanent || user?.membershipTier === 'permanent');
  const everMember = Boolean(permanent || user?.everMember || user?.membershipTier !== 'none');
  const expiresAt = permanent ? null : user?.membershipExpiresAt || null;
  const msLeft = expiresAt ? new Date(expiresAt).getTime() - Date.now() : 0;
  const daysLeft = permanent ? null : Math.max(0, Math.ceil(msLeft / 86400000));
  const expired = !permanent && Boolean(expiresAt) && msLeft <= 0;
  const tier = permanent
    ? 'permanent'
    : expired
      ? user?.membershipLastTier || user?.membershipTier || 'small'
      : tierForDays(daysLeft);
  const def = MEMBERSHIP_TIERS[tier] || MEMBERSHIP_TIERS.none;
  return {
    tier,
    label: def.label,
    expiresAt: permanent ? null : expiresAt,
    permanent,
    active: Boolean(owner || permanent || everMember),
    current: Boolean(owner || permanent || (!expired && expiresAt)),
    expired,
    daysLeft,
    everMember,
    isOwner: owner,
  };
}

function isMember(user) {
  return membershipInfo(user).active;
}

function canSign(user) {
  if (isMember(user) || ['owner', 'pelican', 'sparrow'].includes(user?.role)) return true;
  return !user?.starSignature;
}

function memberDaily(user) {
  return isMember(user) ? DAILY_MEMBER : DAILY_NORMAL;
}

function grantDaily(user) {
  const today = dayKey();
  if (user.lastDailyReward === today) return 0;
  const amount = memberDaily(user);
  user.lastDailyReward = today;
  user.rootPoints = (user.rootPoints || 0) + amount;
  saveDb();
  return amount;
}

function setMembership(user, tier, grantedBy = null) {
  if (!MEMBERSHIP_TIERS[tier] || tier === 'none') {
    user.membershipTier = 'none';
    user.membershipExpiresAt = null;
    user.membershipPermanent = false;
    user.membershipGrantedBy = null;
    user.membershipGrantedAt = null;
    return;
  }
  const def = MEMBERSHIP_TIERS[tier];
  const currentEnd = user.membershipExpiresAt ? new Date(user.membershipExpiresAt).getTime() : 0;
  const base = Math.max(Date.now(), Number.isFinite(currentEnd) ? currentEnd : 0);
  user.membershipTier = tier;
  user.membershipLastTier = tier;
  user.everMember = true;
  user.membershipPermanent = Boolean(def.permanent || user.membershipPermanent);
  user.membershipExpiresAt = user.membershipPermanent || def.permanent
    ? null
    : new Date(base + def.days * 86400000).toISOString();
  user.membershipGrantedBy = grantedBy;
  user.membershipGrantedAt = nowIso();
}

function extendMembershipDays(user, days, grantedBy = null) {
  const amount = Math.max(1, Math.min(3650, Number(days) || 0));
  const currentEnd = user.membershipExpiresAt ? new Date(user.membershipExpiresAt).getTime() : 0;
  const base = Math.max(Date.now(), Number.isFinite(currentEnd) ? currentEnd : 0);
  const tier = tierForDays(amount);
  user.membershipTier = tier;
  user.membershipLastTier = tier;
  user.everMember = true;
  user.membershipPermanent = false;
  user.membershipExpiresAt = new Date(base + amount * 86400000).toISOString();
  user.membershipGrantedBy = grantedBy;
  user.membershipGrantedAt = nowIso();
  return amount;
}

function afdianDaysForAmount(value) {
  let left = Math.max(0, Number(value) || 0);
  let days = 0;
  for (const [amount, duration] of [[53, 365], [28, 180], [16, 90], [7, 30]]) {
    while (left + 0.000001 >= amount) { days += duration; left -= amount; }
  }
  if (left > 0) days += Math.floor(left * 30 / 7);
  return Math.min(36500, Math.max(0, days));
}

function normalizeTag(value) {
  const tag = cleanText(String(value || '').replace(/^#+/, ''), 16).replace(/\s+/g, '');
  if (!tag) return '';
  if (!/^[\p{Script=Han}A-Za-z0-9_]+$/u.test(tag)) return '';
  return tag;
}

function normalizeTags(input, limit = 8) {
  const list = [];
  const seen = new Set();
  for (const item of Array.isArray(input) ? input : []) {
    const tag = normalizeTag(item);
    const key = tag.toLowerCase();
    if (tag && !seen.has(key) && !['fun', 'real'].includes(key)) {
      seen.add(key);
      list.push(tag);
    }
    if (list.length >= limit) break;
  }
  return list;
}

function normalizeAliases(input, limit = 4) {
  const list = [];
  const seen = new Set();
  for (const item of Array.isArray(input) ? input : []) {
    const name = cleanText(item, 40);
    const key = name.toLowerCase();
    if (name && !seen.has(key)) {
      seen.add(key);
      list.push(name);
    }
    if (list.length >= limit) break;
  }
  return list;
}

function objectNameTaken(name, kind, exceptId = null) {
  const key = String(name || '').trim().toLowerCase();
  if (!key) return false;
  return db.objects.some((object) => {
    if (object.id === exceptId) return false;
    if (object.kind !== kind) return false;
    return String(object.name || '').trim().toLowerCase() === key;
  });
}

function validateObjectNames(name, aliases, kind, exceptId = null) {
  const keys = new Set();
  for (const value of [name, ...aliases]) {
    const key = String(value || '').trim().toLowerCase();
    if (!key) continue;
    if (keys.has(key)) throw new ApiError(409, `名称「${value}」重复了`, 'NAME_TAKEN');
    keys.add(key);
    if (objectNameTaken(value, kind, exceptId)) throw new ApiError(409, `名称「${value}」已经被使用`, 'NAME_TAKEN');
  }
}

const BLOCKED_FREE_LIMIT = 10;
const BLOCKED_MEMBER_LIMIT = 200;

function blockedLimit(user) {
  return isMember(user) ? BLOCKED_MEMBER_LIMIT : BLOCKED_FREE_LIMIT;
}

function normalizeBlockedKeywords(input, limit) {
  const list = [];
  const seen = new Set();
  for (const item of Array.isArray(input) ? input : []) {
    const value = cleanText(item, 24).toLowerCase();
    if (value && !seen.has(value)) {
      seen.add(value);
      list.push(value);
    }
    if (list.length >= limit) break;
  }
  return list;
}

function isObjectBlocked(object, viewer) {
  const words = viewer?.blockedKeywords || [];
  if (!words.length) return false;
  const text = [
    object.name,
    ...(object.aliases || []),
    ...(object.tags || []),
    object.intro,
    object.quote,
    object.quoteSource,
  ].join(' ').toLowerCase();
  return words.some((word) => text.includes(word));
}

function normalizeKind(value) {
  const kind = String(value || '').toLowerCase();
  if (!['fun', 'real'].includes(kind)) {
    throw new ApiError(400, '请选择 fun 或 real 标签', 'BAD_KIND');
  }
  return kind;
}

function sanitizePendants(value) {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, MAX_PENDANTS)
    .map((item) => ({
      url: sanitizeMediaUrl(item?.url, 'image'),
      scale: Math.min(1.6, Math.max(0.5, Number(item?.scale) || 1)),
    }))
    .filter((item) => item.url);
}

function publicUserBase(user) {
  const stats = userStats(user);
  return {
    id: user.id,
    username: user.username,
    avatar: user.avatar || DEFAULT_AVATAR,
    signature: user.signature || '',
    role: user.role,
    level: stats.level,
    rootPoints: user.rootPoints || 0,
    totalRespects: stats.total,
    currentStreak: stats.current,
    longestStreak: stats.longest,
    forgetDays: stats.gap,
    longestForgetDays: stats.longestGap,
    followerCount: user.followers?.length || 0,
    followingCount: user.following?.length || 0,
    createdAt: user.createdAt,
    invitedBy: user.invitedBy ? userName(user.invitedBy) : null,
    publicRecords: user.publicRecords !== false,
    banned: Boolean(user.bannedUntil && new Date(user.bannedUntil) > new Date()),
    bannedUntil: user.bannedUntil || null,
    membership: membershipInfo(user),
    profileCover: user.profileCover || null,
    profileCoverBackup: user.profileCoverBackup || null,
    avatarFrame: user.avatarFrame || null,
    avatarFrameBehind: Boolean(user.avatarFrameBehind),
    avatarFrameX: Number(user.avatarFrameX) || 0,
    avatarFrameY: Number(user.avatarFrameY) || 0,
    pendants: Array.isArray(user.pendants) ? user.pendants.slice(0, MAX_PENDANTS) : [],
    fxTags: fxTagsFor(user),
    showFxTags: user.showFxTags !== false,
    hasStarSignature: Boolean(user.starSignature?.image || user.starSignature?.signature || user.starSignature?.text),
  };
}

function serializeUser(user, viewer = null) {
  const base = publicUserBase(user);
  return {
    ...base,
    isSelf: viewer?.id === user.id,
    isFollowing: Boolean(viewer && viewer.following?.includes(user.id)),
    followsYou: Boolean(viewer && user.following?.includes(viewer.id)),
    objectsCount: db.objects.filter((o) => o.ownerId === user.id && !o.removedAt).length,
  };
}

function objectLikeCount(objectId) {
  return db.respects.filter((r) => r.objectId === objectId).length;
}

function weekStartTime() {
  const today = dayKey();
  const [year, month, date] = today.split('-').map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, date)).getUTCDay();
  const mondayOffset = (weekday + 6) % 7;
  return atLocal(keyAdd(today, -mondayOffset), 0).getTime();
}

function objectWeekCount(objectId) {
  const since = weekStartTime();
  return db.respects.filter(
    (r) => r.objectId === objectId && new Date(r.createdAt).getTime() >= since
  ).length;
}

function serializeObject(object, viewer = null) {
  const owner = findUserById(object.ownerId);
  const lastEditor = object.lastEditedBy ? findUserById(object.lastEditedBy) : null;
  const today = dayKey();
  const isOwner = Boolean(viewer && viewer.id === object.ownerId);
  return {
    id: object.id,
    name: object.name,
    aliases: Array.isArray(object.aliases) ? object.aliases : [],
    mainImage: object.mainImage || null,
    gallery: Array.isArray(object.gallery) ? object.gallery : [],
    intro: object.intro || '',
    quote: object.quote || '',
    quoteSource: object.quoteSource || '',
    kind: object.kind || 'real',
    tags: Array.isArray(object.tags) ? object.tags : [],
    tagLocked: Boolean(object.tagLocked),
    tagLockedByOwner: Boolean(object.tagLockedByOwner),
    canEditTags: Boolean(viewer && (viewer.role === 'owner' || (!object.tagLocked && viewer.id === object.ownerId))),
    visibility: object.visibility || 'public',
    owner: owner
      ? {
          id: owner.id,
          username: owner.username,
          avatar: owner.avatar || null,
          level: userStats(owner).level,
        }
      : null,
    ownerId: object.ownerId,
    createdAt: object.createdAt,
    updatedAt: object.updatedAt || null,
    lastEditor: lastEditor ? lastEditor.username : null,
    lastEditedAt: object.lastEditedAt || null,
    removedAt: object.removedAt || null,
    respects: objectLikeCount(object.id),
    weekRespects: objectWeekCount(object.id),
    isOwner,
    canEdit: Boolean(viewer && (isOwner || ['owner', 'pelican'].includes(viewer.role))),
    canChangeVisibility: false,
    canChangeKind: Boolean(viewer && ['owner', 'pelican', 'sparrow'].includes(viewer.role) && !(object.tagLockedByOwner && viewer.role !== 'owner')),
    respectedToday: Boolean(
      viewer &&
        db.respects.some(
          (r) => r.userId === viewer.id && r.objectId === object.id && r.date === today
        )
    ),
    reportCount: db.reports.filter((r) => r.objectId === object.id && r.status === 'open').length,
  };
}

function respectDates(userId) {
  return [...new Set(db.respects.filter((r) => r.userId === userId).map((r) => r.date))].sort();
}

function computeStreaks(user) {
  const dates = respectDates(user.id);
  const set = new Set(dates);
  const today = dayKey();
  const yesterday = keyAdd(today, -1);
  let current = 0;
  let longest = 0;
  let gap = 0;
  let longestGap = 0;

  if (dates.length) {
    let cursor = set.has(today) ? today : yesterday;
    if (set.has(cursor)) {
      while (set.has(cursor)) {
        current += 1;
        cursor = keyAdd(cursor, -1);
      }
    }
    let run = 0;
    let prev = null;
    for (const d of dates) {
      if (prev && dayDiff(prev, d) === 1) run += 1;
      else run = 1;
      longest = Math.max(longest, run);
      prev = d;
    }
    const last = dates[dates.length - 1];
    gap = Math.max(0, dayDiff(last, today) - 1);
  } else {
    const start = dayKey(new Date(user.createdAt));
    gap = Math.max(0, dayDiff(start, today) - 1);
  }

  const createdKey = dayKey(new Date(user.createdAt));
  const firstActive = dates[0] || null;
  let cursor = keyAdd(firstActive || createdKey, 1);
  let missing = 0;
  const lastCompleted = keyAdd(today, -1);
  while (dayDiff(cursor, lastCompleted) >= 0) {
    if (set.has(cursor)) missing = 0;
    else {
      missing += 1;
      longestGap = Math.max(longestGap, missing);
    }
    cursor = keyAdd(cursor, 1);
  }

  return { dates, current, longest, gap, longestGap, last: dates[dates.length - 1] || null };
}

function levelFrom(stats) {
  if (stats.longest >= 240 || stats.total >= 2000) return 6;
  if (stats.longest >= 120 || stats.total >= 800) return 5;
  if (stats.longest >= 45 || stats.total >= 200) return 4;
  if (stats.longest >= 7 || stats.total >= 20) return 3;
  if (stats.longest >= 3 || stats.total >= 7) return 2;
  return 1;
}

function userStats(user) {
  const total = db.respects.filter((r) => r.userId === user.id).length;
  const streaks = computeStreaks(user);
  const level = Math.max(user.level || 1, levelFrom({ ...streaks, total }));
  return {
    total,
    current: streaks.current,
    longest: streaks.longest,
    gap: streaks.gap,
    longestGap: streaks.longestGap,
    last: streaks.last,
    level,
    dates: streaks.dates,
  };
}

function recalcAll() {
  for (const user of db.users) {
    const total = db.respects.filter((r) => r.userId === user.id).length;
    const streaks = computeStreaks(user);
    user.level = Math.max(user.level || 1, levelFrom({ ...streaks, total }));
    user.totalRespects = total;
  }
}

function cleanupInvites() {
  return;
}

function cleanupObjects() {
  const now = Date.now();
  let changed = false;
  for (const object of db.objects) {
    if (object.removedAt) continue;
    const creator = findUserById(object.ownerId);
    if (object.memberCreated || (creator && isMember(creator))) continue;
    const age = now - new Date(object.createdAt).getTime();
    if (age > 5 * 86400000) {
      const count = db.respects.filter((r) => r.objectId === object.id).length;
      if (count < 5) {
        object.removedAt = nowIso();
        object.removedBy = 'system';
        object.removeReason = '创建 10 天内累计被敬畏少于 3 次，已自动下架';
        changed = true;
      }
    }
  }
  if (changed) {
    const removedIds = new Set(db.objects.filter((o) => o.removedBy === 'system').map((o) => o.id));
    db.reports = db.reports.filter((r) => !removedIds.has(r.objectId));
    saveDb();
  }
}

function purgeExpiredSessions() {
  const now = Date.now();
  const before = db.sessions.length;
  db.sessions = db.sessions.filter((s) => new Date(s.expiresAt).getTime() > now);
  if (db.sessions.length !== before) saveDb();
}

function createSession(user) {
  const session = {
    id: crypto.randomBytes(28).toString('hex'),
    userId: user.id,
    createdAt: nowIso(),
    expiresAt: new Date(Date.now() + SESSION_DAYS * 86400000).toISOString(),
  };
  db.sessions.push(session);
  saveDb();
  return session;
}

function makeUser({ username, password, role = 'user', signature = '', daysAgo = 30, rootPoints = 0 }) {
  const { salt, hash } = hashPassword(password);
  return {
    id: id('u_'),
    username,
    usernameLower: username.toLowerCase(),
    passwordSalt: salt,
    passwordHash: hash,
    signature,
    avatar: DEFAULT_AVATAR,
    role,
    level: 1,
    totalRespects: 0,
    rootPoints,
    createdAt: atLocal(dayOffset(daysAgo), 9).toISOString(),
    invitedBy: null,
    registrationCode: null,
    following: [],
    followers: [],
    publicRecords: true,
    blockedKeywords: [],
    bannedUntil: null,
    banReason: '',
    membershipTier: role === 'owner' ? 'permanent' : 'none',
    membershipLastTier: role === 'owner' ? 'permanent' : 'none',
    membershipPermanent: role === 'owner',
    everMember: role === 'owner',
    membershipExpiresAt: null,
    membershipGrantedBy: role === 'owner' ? 'system' : null,
    membershipGrantedAt: nowIso(),
    lastDailyReward: null,
    profileCover: null,
    avatarFrame: null,
    pendants: [],
    starSignature: null,
  };
}

function seedDb() {
  const owner = makeUser({
    username: '根号12',
    password: process.env.OWNER_PASSWORD || crypto.randomBytes(24).toString('base64url'),
    role: 'owner',
    signature: '',
    daysAgo: 0,
    rootPoints: 60,
  });

  db.users = [owner];
  db.objects = [];
  db.respects = [];
  db.invites = [
    {
      id: id('i_'),
      code: 'AW-2026',
      createdBy: owner.id,
      createdAt: nowIso(),
      expiresAt: new Date(Date.now() + INVITE_HOURS * 3600000).toISOString(),
      usedBy: null,
      usedAt: null,
    },
  ];
  db.reports = [];
  db.sessions = [];
  db.mails = [];
  db.help = [
    {
      id: id('h_'),
      question: '怎样开始使用 Awecean？',
      answer: '在「发现」浏览对象，在「创建」记录你想敬畏的人、事、物。创建会消耗 10 个根号数。',
      createdAt: nowIso(),
    },
    {
      id: id('h_'),
      question: 'fun / real 怎么选？',
      answer: 'fun 是好玩、虚构、梗与想象；real 是真实的人、事、物。每个对象必须二选一，另可添加自定义标签，搜索会匹配标签。',
      createdAt: nowIso(),
    },
    {
      id: id('h_'),
      question: '根号数怎么获得？',
      answer: '每天首次登录获得根号数，完成一次敬畏也会 +1。普通成员每日 +1，军衔每日 +5；创建对象消耗 10，购买天体第一颗 100、第二颗 120、第三颗起 150，1 根号数可在 A 币中兑换 1,000 A 币。',
      createdAt: nowIso(),
    },
    {
      id: id('h_'),
      question: '军衔等级有哪些？',
      answer: '列兵 7 天、下士 1 个月、上尉 3 个月、少校 6 个月、上校 1 年、元帅终身。军衔由站长在站内信箱发送认领信，收件人认领后生效，时长可以叠加。',
      createdAt: nowIso(),
    },
    {
      id: id('h_'),
      question: '根号12星系怎么签名？',
      answer: '进入「根号12星系」，点击自己的星即可登记。军衔和管理员可以签名，签名支持图片、图上书写、手写和文字；再次提交会更新自己的星。',
      createdAt: nowIso(),
    },
    {
      id: id('h_'),
      question: '站内信箱怎么用？',
      answer: '桌面端右上角的信封图标进入站内信箱。帝企鹅可以按全部成员、角色、军衔等级或指定成员发信。',
      createdAt: nowIso(),
    },
    {
      id: id('h_'),
      question: '上传图片和视频有什么限制？',
      answer: '图片和视频会先在浏览器内压缩，最长边不超过 1080p；主页封面视频最长 10 秒。图片、动图和头像框上传前可以裁剪或等比压缩。',
      createdAt: nowIso(),
    },
    {
      id: id('h_'),
      question: '游客模式能做什么？',
      answer: '游客只能浏览首页、发现、寻人、排行、帮助与根号12星系，不能创建、敬畏、关注、发信、签名或进入管理台。退出游客模式后可以正常登录。',
      createdAt: nowIso(),
    },
    {
      id: id('h_'),
      question: '如何认领军衔？',
      answer: '帝企鹅在站内信箱发信时可以附带军衔时长。收件人打开信件，点击「认领军衔」后才会生效；有效期会从当前剩余的终点继续叠加。',
      createdAt: nowIso(),
    },
    {
      id: id('h_'),
      question: '别名有什么用？',
      answer: '每个敬畏对象最多可以再添加四个别名。别名可以被搜索到，但列表和卡片只显示主名；主名与别名都不能被另一个对象重复使用。',
      createdAt: nowIso(),
    },
    {
      id: id('h_'),
      question: 'A 币排行榜怎么计算？',
      answer: '简单模式与标准模式分开统计。收益率最高的前十名进入「天才交易员」，回撤最大的前十名进入「最佳久留美」；进入榜单会获得对应标签，可在设置里选择是否展示。',
      createdAt: nowIso(),
    },
  ];
  db.coverQuotes = [
    { id: id('q_'), text: '敬畏是一片没有尽头的海', source: 'Awecean', createdAt: nowIso() },
    { id: id('q_'), text: '我唯一知道的，就是我一无所知', source: '苏格拉底', createdAt: nowIso() },
    { id: id('q_'), text: '无穷的远方，无数的人们，都和我有关', source: '鲁迅', createdAt: nowIso() },
  ];
  db.authMascots = [
    { id: id('a_'), url: '/assets/auth-1.png', x: 54, y: 72, scale: 1, createdAt: nowIso() },
    { id: id('a_'), url: '/assets/auth-2.png', x: 52, y: 72, scale: 1, createdAt: nowIso() },
    { id: id('a_'), url: '/assets/login-mascot.png', x: 54, y: 74, scale: 1, createdAt: nowIso() },
    { id: id('a_'), url: '/assets/mascot-bird.png', x: 56, y: 72, scale: 1, createdAt: nowIso() },
  ];
  db.meta.seededAt = nowIso();
  recalcAll();
}

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (key) out[key] = decodeURIComponent(value);
  }
  return out;
}

function guestUser() {
  return {
    id: 'guest',
    username: '游客',
    usernameLower: 'guest',
    role: 'guest',
    avatar: '/assets/guest-avatar.jpg',
    signature: '只读访客',
    level: 1,
    rootPoints: 0,
    totalRespects: 0,
    currentStreak: 0,
    longestStreak: 0,
    forgetDays: 0,
    longestForgetDays: 0,
    createdAt: nowIso(),
    following: [],
    followers: [],
    publicRecords: false,
    blockedKeywords: [],
    membershipTier: 'none',
    membershipExpiresAt: null,
    starSignature: null,
  };
}

function currentUser(req) {
  purgeExpiredSessions();
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies.awecean_session;
  if (token) {
    const session = db.sessions.find((s) => s.id === token);
    if (session && new Date(session.expiresAt) > new Date()) {
      const user = findUserById(session.userId);
      if (user) return user;
    }
  }
  return cookies.awecean_guest === '1' ? guestUser() : null;
}

function sessionCookie(session) {
  const maxAge = SESSION_DAYS * 86400;
  return `awecean_session=${session.id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`;
}

function clearCookie() {
  return 'awecean_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0';
}

function guestCookie() {
  return 'awecean_guest=1; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000';
}

function clearGuestCookie() {
  return 'awecean_guest=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0';
}

function assertActive(user) {
  if (!user) return;
  if (user.bannedUntil && new Date(user.bannedUntil) > new Date()) {
    throw new ApiError(
      403,
      `该账号已被封禁至 ${new Date(user.bannedUntil).toLocaleString('zh-CN', { timeZone: TZ })}`,
      'BANNED',
      { bannedUntil: user.bannedUntil, reason: user.banReason || '' }
    );
  }
}

function authUser(req) {
  const user = currentUser(req);
  if (!user) throw new ApiError(401, '请先登录', 'UNAUTHORIZED');
  assertActive(user);
  return user;
}

function permissions(user) {
  const stats = userStats(user);
  const isGuest = user.role === 'guest';
  const isOwner = user.role === 'owner';
  const isPelican = user.role === 'pelican';
  const isSparrow = user.role === 'sparrow';
  const canInvite = !isGuest && (isOwner || isPelican || isSparrow || stats.level >= 3);
  const inviteCost = isOwner || isPelican ? 0 : isSparrow || stats.level >= 5 ? 2 : 4;
  return {
    isOwner,
    isPelican,
    isSparrow,
    isAdmin: isOwner || isPelican || isSparrow,
    canInvite,
    inviteCost,
    canUnpublish: isOwner || isPelican,
    canReport: !isGuest,
    isGuest,
    canManageRoles: isOwner,
    canBan: isOwner,
    canManageMembership: isOwner,
    canSendMail: isOwner,
    canEditHelp: isOwner,
    canManageObjectTags: isOwner || isPelican || isSparrow,
    isMember: isMember(user),
    dailyLimit: stats.level,
  };
}

function mailRecipients(audience = {}) {
  const users = db.users.filter((u) => !(u.bannedUntil && new Date(u.bannedUntil) > new Date()));
  const type = audience.type || 'all';
  if (type === 'users') {
    const ids = Array.isArray(audience.userIds) ? audience.userIds : [];
    return users.filter((u) => ids.includes(u.id)).map((u) => u.id);
  }
  if (type === 'roles') {
    const roles = Array.isArray(audience.roles) ? audience.roles : [];
    return users.filter((u) => roles.includes(u.role)).map((u) => u.id);
  }
  if (type === 'tiers') {
    const tiers = Array.isArray(audience.tiers) ? audience.tiers : [];
    return users.filter((u) => tiers.includes(membershipInfo(u).tier)).map((u) => u.id);
  }
  return users.map((u) => u.id);
}

function ensureMemberMail(user) {
  if (!isMember(user) || user.memberRootMailSent) return false;
  user.memberRootMailSent = true;
  const owner = db.users.find((item) => item.role === 'owner');
  db.mails.unshift({
    id: id('m_'),
    subject: '会员见面礼',
    body: '你的会员军衔已经生效。这里有一份 30 根号数的见面礼，点下面的认领按钮后到账。',
    attachments: [],
    grant: null,
    grantClaimedBy: [],
    rootGrant: 30,
    rootClaimedBy: [],
    senderId: owner ? owner.id : null,
    audience: { type: 'users' },
    recipientIds: [user.id],
    readBy: [],
    createdAt: nowIso(),
  });
  return true;
}

function serializeMail(mail, user) {
  const sender = findUserById(mail.senderId);
  return {
    id: mail.id,
    subject: mail.subject,
    preview: cleanText(mail.body, 90),
    sender: sender ? sender.username : 'Awecean',
    createdAt: mail.createdAt,
    attachments: Array.isArray(mail.attachments) ? mail.attachments : [],
    read: Boolean(mail.readBy?.includes(user.id)),
    recipientCount: mail.recipientIds?.length || 0,
    grant: mail.grant || null,
    rootGrant: Number(mail.rootGrant) || 0,
    claimed: Boolean(mail.grantClaimedBy?.includes(user.id)),
    canClaim: Boolean(mail.grant && mail.recipientIds?.includes(user.id) && !mail.grantClaimedBy?.includes(user.id)),
    rootClaimed: Boolean(mail.rootClaimedBy?.includes(user.id)),
    canClaimRoot: Boolean(mail.rootGrant > 0 && mail.recipientIds?.includes(user.id) && !mail.rootClaimedBy?.includes(user.id)),
    starred: Boolean(mail.starredBy?.includes(user.id)),
    allowReply: mail.allowReply !== false,
    canReply: mail.allowReply !== false && Boolean(mail.senderId) && mail.senderId !== user.id,
  };
}

function fxBoard(mode, direction) {
  return db.users
    .filter((user) => {
      const value = user.fxScores?.[mode]?.return;
      return Number.isFinite(value) && (direction === 'loss' ? value < 0 : value > 0);
    })
    .sort((a, b) => {
      const av = Number(a.fxScores[mode].return) || 0;
      const bv = Number(b.fxScores[mode].return) || 0;
      return direction === 'loss' ? av - bv : bv - av;
    })
    .slice(0, 10)
    .map((user, index) => ({
      rank: index + 1,
      user,
      score: Number(user.fxScores[mode].return) || 0,
      mode,
    }));
}

function fxBoards() {
  return {
    easyGenius: fxBoard('easy', 'gain'),
    easyKurumi: fxBoard('easy', 'loss'),
    stdGenius: fxBoard('std', 'gain'),
    stdKurumi: fxBoard('std', 'loss'),
  };
}

function fxRankFor(user, mode, direction) {
  const value = user.fxScores?.[mode]?.return;
  if (!Number.isFinite(value) || (direction === 'loss' ? value >= 0 : value <= 0)) return null;
  const rows = db.users.filter((item) => {
    const score = item.fxScores?.[mode]?.return;
    return Number.isFinite(score) && (direction === 'loss' ? score < 0 : score > 0);
  }).sort((a, b) => direction === 'loss' ? a.fxScores[mode].return - b.fxScores[mode].return : b.fxScores[mode].return - a.fxScores[mode].return);
  const index = rows.findIndex((item) => item.id === user.id);
  return index >= 0 ? index + 1 : null;
}

function fxTagsFor(user) {
  const boards = fxBoards();
  const inBoard = (rows) => rows.some((row) => row.user.id === user.id);
  const tags = [];
  if (inBoard(boards.stdGenius)) tags.push({ key: 'genius', level: 'std', label: '天才交易员' });
  else if (inBoard(boards.easyGenius)) tags.push({ key: 'genius', level: 'easy', label: '天才交易员' });
  if (inBoard(boards.stdKurumi)) tags.push({ key: 'kurumi', level: 'std', label: '天台久留美' });
  else if (inBoard(boards.easyKurumi)) tags.push({ key: 'kurumi', level: 'easy', label: '天台久留美' });
  return tags;
}

function viewerPayload(user, extras = {}) {
  const stats = userStats(user);
  const today = dayKey();
  const todayRespects = db.respects.filter((r) => r.userId === user.id && r.date === today);
  const todayObjects = [...new Set(todayRespects.map((r) => r.objectId))];
  const perm = permissions(user);
  const openReports = db.reports.filter((r) => r.status === 'open');
  const inboxCount = perm.isOwner || perm.isPelican
    ? openReports.length
    : perm.isSparrow
      ? openReports.filter((r) => r.reporterId === user.id).length
      : 0;
  const mailUnread = db.mails.filter(
    (mail) => mail.recipientIds?.includes(user.id) && !mail.readBy?.includes(user.id)
  ).length;
  return {
    user: serializeUser(user, user),
    stats: {
      ...stats,
      level: stats.level,
      todayCount: todayObjects.length,
      todayLimit: stats.level,
      remaining: Math.max(0, stats.level - todayObjects.length),
      respectedToday: todayObjects.length > 0,
      todayObjectIds: todayObjects,
    },
    permissions: perm,
    cover: {
      hasRespectedToday: todayObjects.length > 0,
      date: today,
    },
    inboxCount,
    mailUnread,
    dailyReward: Number(extras.dailyReward) || 0,
    activeInvites: db.invites.filter(
      (i) => i.createdBy === user.id && !i.usedBy && new Date(i.expiresAt) > new Date()
    ).length,
  };
}

const RESERVED_NAMES = [
  '总管理员',
  '管理员',
  '官方',
  '系统',
  '帝企鹅',
  '鹈鹕',
  '麻雀',
  '敬畏官方',
  'admin',
  'root',
  'system',
  'official',
  'administrator',
];

const SENSITIVE_WORDS = [
  '色情',
  '裸聊',
  '约炮',
  '赌博',
  '毒品',
  '诈骗',
  '代开发票',
  '傻逼',
  '操你',
];

function validateUsername(username) {
  const value = String(username || '').trim();
  const chars = Array.from(value);
  if (chars.length < 2 || chars.length > 20) {
    throw new ApiError(400, '用户名长度需为 2–20 个字符', 'BAD_USERNAME');
  }
  if (!/^[\p{Script=Han}A-Za-z0-9_]+$/u.test(value)) {
    throw new ApiError(400, '用户名只能包含中文、英文字母、数字或下划线', 'BAD_USERNAME');
  }
  if (/^\d+$/.test(value)) {
    throw new ApiError(400, '用户名不能是纯数字', 'BAD_USERNAME');
  }
  const lower = value.toLowerCase();
  if (RESERVED_NAMES.some((item) => lower.includes(item.toLowerCase()))) {
    throw new ApiError(400, '该用户名包含保留词，请换一个', 'BAD_USERNAME');
  }
  if (SENSITIVE_WORDS.some((item) => lower.includes(item.toLowerCase()))) {
    throw new ApiError(400, '该用户名包含不适合的词语，请换一个', 'BAD_USERNAME');
  }
  return value;
}

function validatePassword(password) {
  const value = String(password || '');
  if (value.length < 8) throw new ApiError(400, '密码至少需要 8 位', 'BAD_PASSWORD');
  if (value.length > 128) throw new ApiError(400, '密码过长', 'BAD_PASSWORD');
  if (!PASSWORD_PATTERN.test(value)) {
    throw new ApiError(400, '密码只能使用英文字母、数字和标准符号，不能包含空格或中文', 'BAD_PASSWORD');
  }
  return value;
}

function validateInvite(code) {
  const value = String(code || '').trim().toUpperCase();
  if (!value) throw new ApiError(400, '请填写邀请码', 'BAD_INVITE');
  const invite = db.invites.find((i) => i.code.toUpperCase() === value && !i.usedBy);
  if (!invite) throw new ApiError(400, '邀请码无效或已被使用', 'BAD_INVITE');
  if (new Date(invite.expiresAt) <= new Date()) {
    throw new ApiError(400, '邀请码已过期', 'BAD_INVITE');
  }
  return invite;
}

function consumeInvite(invite, user) {
  invite.usedBy = user.id;
  invite.usedAt = nowIso();
}

async function saveMediaDataUrl(dataUrl, kind = 'image') {
  if (typeof dataUrl !== 'string') throw new ApiError(400, '文件格式不正确', 'BAD_MEDIA');
  const imageMatch = /^data:image\/(jpeg|png|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl);
  const videoMatch = /^data:video\/(webm|mp4);base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl);
  const pdfMatch = /^data:application\/pdf;base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl);
  let buffer;
  let ext;
  let max;
  if (kind === 'video' || videoMatch) {
    if (!videoMatch) throw new ApiError(400, '仅支持 WebM 或 MP4 视频', 'BAD_VIDEO');
    buffer = Buffer.from(videoMatch[2].replace(/\s/g, ''), 'base64');
    ext = videoMatch[1] === 'mp4' ? 'mp4' : 'webm';
    max = 30 * 1024 * 1024;
  } else if (kind === 'pdf' || pdfMatch) {
    if (!pdfMatch) throw new ApiError(400, '仅支持 PDF 文件', 'BAD_PDF');
    buffer = Buffer.from(pdfMatch[1].replace(/\s/g, ''), 'base64');
    ext = 'pdf';
    max = 12 * 1024 * 1024;
  } else {
    if (!imageMatch) throw new ApiError(400, '仅支持 JPG、PNG、WebP 或 GIF 图片', 'BAD_IMAGE');
    buffer = Buffer.from(imageMatch[2].replace(/\s/g, ''), 'base64');
    ext = imageMatch[1] === 'jpeg' ? 'jpg' : imageMatch[1];
    max = 8 * 1024 * 1024;
  }
  if (buffer.length > max) {
    throw new ApiError(413, '文件过大，请压缩后再上传', 'MEDIA_TOO_LARGE');
  }
  if (buffer.length < 32) throw new ApiError(400, '文件内容为空', 'BAD_MEDIA');
  if (ext === 'pdf' && buffer.subarray(0, 4).toString() !== '%PDF') {
    throw new ApiError(400, 'PDF 文件内容不正确', 'BAD_PDF');
  }
  const folder = ext === 'pdf' ? 'mail' : 'media';
  const dir = path.join(UPLOAD_DIR, folder);
  const filename = `${Date.now().toString(36)}-${crypto.randomBytes(5).toString('hex')}.${ext}`;
  await fsp.mkdir(dir, { recursive: true });
  await fsp.writeFile(path.join(dir, filename), buffer);
  return `/uploads/${folder}/${filename}`;
}

function isUploadedUrl(url) {
  return typeof url === 'string' && /^(\/uploads\/|\/api\/media\/s3\/|\/api\/media\/)[A-Za-z0-9._/-]+$/.test(url) && !url.includes('..');
}

function isSafeAssetUrl(url) {
  return typeof url === 'string' && /^\/assets\/[A-Za-z0-9._/-]+$/.test(url) && !url.includes('..');
}

function sanitizeMediaUrl(url, type = 'image') {
  if (!url) return null;
  if (!isUploadedUrl(url) && !isSafeAssetUrl(url)) {
    throw new ApiError(400, '文件地址不合法', 'BAD_MEDIA');
  }
  if (type === 'video' && !/\.(webm|mp4)$/i.test(url)) {
    throw new ApiError(400, '视频地址不合法', 'BAD_VIDEO');
  }
  if (type === 'image' && !/\.(jpe?g|png|webp|gif)$/i.test(url)) {
    throw new ApiError(400, '图片地址不合法', 'BAD_IMAGE');
  }
  return url;
}

function sanitizeImageUrl(url) {
  return sanitizeMediaUrl(url, 'image');
}

async function handleLogin(req, res, body) {
  throttleLogin(req);
  const username = cleanText(body.username, 40);
  let password = String(body.password || '');
  const user = findUserByUsername(username);
  if (!user) throw new ApiError(400, '用户名或密码不正确', 'BAD_CREDENTIALS');
  password = password.trim();
  if (user.role === 'owner') {
    if (!password.startsWith(OWNER_PASSWORD_PREFIX)) {
      throw new ApiError(400, '用户名或密码不正确', 'BAD_CREDENTIALS');
    }
    password = password.slice(OWNER_PASSWORD_PREFIX.length);
  }
  const actual = password;
  if (!verifyPassword(actual, user.passwordSalt, user.passwordHash)) {
    throw new ApiError(400, '用户名或密码不正确', 'BAD_CREDENTIALS');
  }
  assertActive(user);
  ensureMemberMail(user);
  loginAttempts.delete(req.socket?.remoteAddress || 'unknown');
  const dailyReward = grantDaily(user);
  const session = createSession(user);
  return sendJson(
    res,
    200,
    { ok: true, data: viewerPayload(user, { dailyReward }) },
    { 'Set-Cookie': [sessionCookie(session), clearGuestCookie()] }
  );
}

async function handleRegister(req, res, body) {
  cleanupInvites();
  const username = validateUsername(body.username);
  if (findUserByUsername(username)) {
    throw new ApiError(409, '这个用户名已经被使用了', 'USERNAME_TAKEN');
  }
  const password = validatePassword(body.password);
  const invite = validateInvite(body.inviteCode);
  const signature = cleanText(body.signature, 80);
  const { salt, hash } = hashPassword(password);
  const inviter = findUserById(invite.createdBy);
  const user = {
    id: id('u_'),
    username,
    usernameLower: username.toLowerCase(),
    passwordSalt: salt,
    passwordHash: hash,
    signature,
    avatar: DEFAULT_AVATAR,
    role: 'user',
    level: 1,
    totalRespects: 0,
    rootPoints: 20,
    createdAt: nowIso(),
    invitedBy: inviter?.id || null,
    registrationCode: invite.code.toUpperCase(),
    following: [],
    followers: [],
    publicRecords: true,
    blockedKeywords: [],
    bannedUntil: null,
    banReason: '',
    membershipTier: 'none',
    membershipLastTier: 'none',
    membershipPermanent: false,
    everMember: false,
    membershipExpiresAt: null,
    membershipGrantedBy: null,
    membershipGrantedAt: null,
    lastDailyReward: dayKey(),
    profileCover: null,
    avatarFrame: null,
    pendants: [],
    starSignature: null,
  };
  db.users.push(user);
  consumeInvite(invite, user);
  const session = createSession(user);
  saveDb();
  return sendJson(
    res,
    201,
    { ok: true, data: viewerPayload(user, { dailyReward: DAILY_NORMAL }) },
    { 'Set-Cookie': [sessionCookie(session), clearGuestCookie()] }
  );
}

async function handleReset(req, res, body) {
  cleanupInvites();
  const username = cleanText(body.username, 40);
  const user = findUserByUsername(username);
  if (!user) throw new ApiError(400, '账号不存在', 'NOT_FOUND');
  if (!user.registrationCode) {
    throw new ApiError(400, '该账号没有可验证的注册邀请记录，请联系管理员', 'NO_RESET');
  }
  const original = String(body.originalInvite || '').trim().toUpperCase();
  if (original !== user.registrationCode.toUpperCase()) {
    throw new ApiError(400, '原注册邀请码不正确', 'BAD_INVITE');
  }
  const freshInvite = validateInvite(body.newInviteCode);
  const password = validatePassword(body.password);
  const { salt, hash } = hashPassword(password);
  user.passwordSalt = salt;
  user.passwordHash = hash;
  consumeInvite(freshInvite, user);
  db.sessions = db.sessions.filter((s) => s.userId !== user.id);
  saveDb();
  return ok(res, { message: '密码已重置，请重新登录' });
}

function objectPayload(object, viewer) {
  const payload = serializeObject(object, viewer);
  const owner = findUserById(object.ownerId);
  payload.ownerUser = owner ? serializeUser(owner, viewer) : null;
  return payload;
}

async function handleObjectCreate(req, res, body, user) {
  const name = cleanText(body.name, 40);
  if (!name) throw new ApiError(400, '请填写敬畏对象的名称', 'BAD_NAME');
  const quote = cleanText(body.quote, 160);
  if (!quote) throw new ApiError(400, '名言名句是必填的', 'BAD_QUOTE');
  const quoteSource = cleanText(body.quoteSource, 80);
  const intro = cleanText(body.intro, 1200);
  const mainImage = body.mainImage ? sanitizeImageUrl(body.mainImage) : null;
  const gallery = Array.isArray(body.gallery)
    ? body.gallery.slice(0, isMember(user) ? 5 : 2).map(sanitizeImageUrl).filter(Boolean)
    : [];
  const visibility = body.visibility === 'private' ? 'private' : 'public';
  const kind = normalizeKind(body.kind);
  const tags = normalizeTags(body.tags);
  const aliases = normalizeAliases(body.aliases);
  validateObjectNames(name, aliases, kind);
  if ((user.rootPoints || 0) < CREATE_COST) {
    throw new ApiError(400, `创建敬畏对象需要 ${CREATE_COST} 个根号数`, 'NOT_ENOUGH_ROOTS');
  }
  user.rootPoints -= CREATE_COST;
  const object = {
    id: id('o_'),
    name,
    aliases,
    mainImage,
    gallery,
    intro,
    quote,
    quoteSource,
    kind,
    tags,
    tagLocked: false,
    tagLockedBy: null,
    tagLockedByOwner: false,
    memberCreated: isMember(user),
    visibility,
    ownerId: user.id,
    createdAt: nowIso(),
    removedAt: null,
    removedBy: null,
    removeReason: '',
  };
  db.objects.unshift(object);
  saveDb();
  return ok(res, { ...objectPayload(object, user), message: `创建成功，消耗 ${CREATE_COST} 个根号数` }, 201);
}

async function handleObjectUpdate(req, res, object, user, body) {
  const isOwner = object.ownerId === user.id;
  if (!isOwner && object.visibility !== 'public') {
    throw new ApiError(403, '该敬畏对象是私有的，只有创建者可以修改', 'FORBIDDEN');
  }
  if (body.visibility && body.visibility !== object.visibility) {
    if (!isOwner) throw new ApiError(403, '只有创建者可以更改编辑权限', 'FORBIDDEN');
    if (!['public', 'private'].includes(body.visibility)) {
      throw new ApiError(400, '权限值不合法', 'BAD_VISIBILITY');
    }
    object.visibility = body.visibility;
  }
  if (body.name !== undefined || body.aliases !== undefined) {
    const nextName = body.name !== undefined ? cleanText(body.name, 40) : object.name;
    if (!nextName) throw new ApiError(400, '名称不能为空', 'BAD_NAME');
    const nextAliases = body.aliases !== undefined ? normalizeAliases(body.aliases) : object.aliases || [];
    const nextKind = body.kind !== undefined ? normalizeKind(body.kind) : object.kind;
    validateObjectNames(nextName, nextAliases, nextKind, object.id);
    object.name = nextName;
    object.aliases = nextAliases;
  }
  if (body.quote !== undefined) {
    const quote = cleanText(body.quote, 160);
    if (!quote) throw new ApiError(400, '名言名句不能为空', 'BAD_QUOTE');
    object.quote = quote;
  }
  if (body.quoteSource !== undefined) object.quoteSource = cleanText(body.quoteSource, 80);
  if (body.intro !== undefined) object.intro = cleanText(body.intro, 1200);
  if (body.kind !== undefined || body.tags !== undefined) {
    if (!isOwner) throw new ApiError(403, '只有创建者可以修改标签', 'FORBIDDEN');
    if (object.tagLocked) {
      throw new ApiError(403, '管理员已锁定这个对象的标签，不能再修改', 'TAG_LOCKED');
    }
    if (body.kind !== undefined) object.kind = normalizeKind(body.kind);
    if (body.tags !== undefined) object.tags = normalizeTags(body.tags);
  }
  if (body.mainImage !== undefined) {
    object.mainImage = body.mainImage ? sanitizeImageUrl(body.mainImage) : null;
  }
  if (body.gallery !== undefined) {
    object.gallery = Array.isArray(body.gallery)
      ? body.gallery.slice(0, isMember(user) ? 5 : 2).map(sanitizeImageUrl).filter(Boolean)
      : [];
  }
  object.updatedAt = nowIso();
  saveDb();
  return ok(res, objectPayload(object, user));
}

async function handleRespect(req, res, object, user) {
  if (object.removedAt) throw new ApiError(410, '这个敬畏对象已经下架', 'REMOVED');
  const stats = userStats(user);
  const today = dayKey();
  const already = db.respects.find(
    (r) => r.userId === user.id && r.objectId === object.id && r.date === today
  );
  if (already) throw new ApiError(409, '今天已经敬畏过 TA 了，明天再来吧', 'ALREADY_RESPECTED');
  const todayObjects = [
    ...new Set(
      db.respects.filter((r) => r.userId === user.id && r.date === today).map((r) => r.objectId)
    ),
  ];
  if (todayObjects.length >= stats.level) {
    throw new ApiError(
      429,
      `今天已敬畏 ${todayObjects.length} 位，达到 L${stats.level} 的每日限额`,
      'DAILY_LIMIT',
      { level: stats.level, limit: stats.level }
    );
  }
  const event = {
    id: id('r_'),
    userId: user.id,
    objectId: object.id,
    date: today,
    createdAt: nowIso(),
  };
  db.respects.push(event);
  user.rootPoints = (user.rootPoints || 0) + 1;
  user.totalRespects = (user.totalRespects || 0) + 1;
  const after = userStats(user);
  user.level = Math.max(user.level || 1, after.level);
  saveDb();
  return ok(res, {
    object: objectPayload(object, user),
    me: viewerPayload(user),
    gained: 1,
    message: `已向「${object.name}」表达敬畏`,
  });
}

function sortUsers(users, sort) {
  const list = [...users];
  switch (sort) {
    case 'newest':
      list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      break;
    case 'level':
      list.sort((a, b) => userStats(b).level - userStats(a).level || userStats(b).total - userStats(a).total);
      break;
    case 'followers':
      list.sort((a, b) => (b.followers?.length || 0) - (a.followers?.length || 0));
      break;
    case 'respects':
      list.sort((a, b) => userStats(b).total - userStats(a).total);
      break;
    case 'forget':
      list.sort((a, b) => userStats(b).longestGap - userStats(a).longestGap || userStats(b).gap - userStats(a).gap);
      break;
    default:
      list.sort((a, b) => userStats(b).total - userStats(a).total);
  }
  return list;
}

function sortObjects(objects, sort) {
  const list = [...objects];
  switch (sort) {
    case 'newest':
      list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      break;
    case 'week':
      list.sort((a, b) => objectWeekCount(b.id) - objectWeekCount(a.id));
      break;
    case 'name':
      list.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN'));
      break;
    default:
      list.sort((a, b) => objectLikeCount(b.id) - objectLikeCount(a.id));
  }
  return list;
}

function leaderboardPayload(viewer = null) {
  const activeUsers = db.users.filter(
    (u) => !(u.bannedUntil && new Date(u.bannedUntil) > new Date())
  );
  const byLevel = {};
  for (let level = 5; level >= 1; level -= 1) {
    const group = activeUsers
      .filter((u) => userStats(u).level === level)
      .sort((a, b) => {
        const sa = userStats(a);
        const sb = userStats(b);
        return sb.total - sa.total || sb.current - sa.current;
      })
      .slice(0, 10)
      .map((u) => serializeUser(u, null));
    byLevel[level] = group;
  }
  const topObjects = sortObjects(db.objects.filter((o) => !o.removedAt && !isObjectBlocked(o, viewer)), 'hot')
    .slice(0, 10)
    .map((o) => serializeObject(o, viewer));
  const forgotten = activeUsers
    .filter((u) => {
      const s = userStats(u);
      return s.total > 0 && s.longestGap > 0;
    })
    .sort((a, b) => {
      const sa = userStats(a);
      const sb = userStats(b);
      return sb.longestGap - sa.longestGap || sb.gap - sa.gap;
    })
    .slice(0, 12)
    .map((u) => ({ ...serializeUser(u, null), forget: userStats(u) }));
  return { byLevel, topObjects, forgotten };
}

function serializeInvite(invite, viewer) {
  const creator = findUserById(invite.createdBy);
  const used = invite.usedBy ? findUserById(invite.usedBy) : null;
  const active = !invite.usedBy && new Date(invite.expiresAt) > new Date();
  return {
    id: invite.id,
    code: invite.code,
    createdBy: creator ? creator.username : '未知',
    createdAt: invite.createdAt,
    expiresAt: invite.expiresAt,
    usedBy: used ? used.username : null,
    usedAt: invite.usedAt,
    status: invite.usedBy ? 'used' : active ? 'active' : 'expired',
    canSee: viewer.id === invite.createdBy || viewer.role === 'owner',
  };
}

async function handleAdminUserUpdate(req, res, target, admin, body) {
  if (target.role === 'owner' && target.id !== admin.id) {
    throw new ApiError(403, '不能修改站长账号', 'FORBIDDEN');
  }
  if (target.id === admin.id) {
    throw new ApiError(400, '不能对自己执行此操作', 'SELF');
  }
  if (body.role !== undefined) {
    if (!['pelican', 'sparrow', 'user'].includes(body.role)) {
      throw new ApiError(400, '角色值不合法', 'BAD_ROLE');
    }
    target.role = body.role;
  }
  if (body.membershipTier !== undefined) {
    if (!Object.prototype.hasOwnProperty.call(MEMBERSHIP_TIERS, body.membershipTier)) {
      throw new ApiError(400, '军衔等级不合法', 'BAD_MEMBERSHIP');
    }
    setMembership(target, body.membershipTier, admin.id);
    ensureMemberMail(target);
  }
  if (body.pendants !== undefined) {
    target.pendants = sanitizePendants(body.pendants);
  }
  if (body.avatarFrame !== undefined) {
    target.avatarFrame = body.avatarFrame ? sanitizeImageUrl(body.avatarFrame) : null;
  }
  if (body.ban === false) {
    target.bannedUntil = null;
    target.banReason = '';
  } else if (body.days !== undefined) {
    const days = Number(body.days);
    if (!Number.isFinite(days) || days < 1 || days > 3650) {
      throw new ApiError(400, '封禁天数需在 1–3650 之间', 'BAD_BAN');
    }
    target.bannedUntil = new Date(Date.now() + days * 86400000).toISOString();
    target.banReason = cleanText(body.reason, 120);
    db.sessions = db.sessions.filter((s) => s.userId !== target.id);
  } else if (body.until !== undefined) {
    const until = new Date(body.until);
    if (Number.isNaN(until.getTime()) || until <= new Date()) {
      throw new ApiError(400, '封禁截止时间不合法', 'BAD_BAN');
    }
    target.bannedUntil = until.toISOString();
    target.banReason = cleanText(body.reason, 120);
    db.sessions = db.sessions.filter((s) => s.userId !== target.id);
  }
  saveDb();
  return ok(res, { user: serializeUser(target, admin), message: '成员状态已更新' });
}

async function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new ApiError(413, '请求内容过大', 'TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new ApiError(400, '请求格式不正确', 'BAD_JSON'));
      }
    });
    req.on('error', reject);
  });
}

async function handleAfdianWebhook(req, res, url) {
  const secret = String(process.env.AFDIAN_WEBHOOK_SECRET || '');
  const token = String(url.searchParams.get('token') || req.headers['x-afdian-token'] || '');
  if (!secret) return sendJson(res, 503, { ec: 503, em: 'webhook not configured' });
  const a = Buffer.from(secret);
  const b = Buffer.from(token);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return sendJson(res, 403, { ec: 403, em: 'forbidden' });
  }
  const body = await readBody(req);
  const order = body?.data?.order || body?.order || body;
  if (!order || String(order.status) !== '2') return sendJson(res, 200, { ec: 200, em: '' });
  const tradeNo = cleanText(order.out_trade_no, 80);
  if (!tradeNo) return sendJson(res, 200, { ec: 200, em: '' });
  db.afdianOrders = Array.isArray(db.afdianOrders) ? db.afdianOrders : [];
  if (db.afdianOrders.some((item) => item.outTradeNo === tradeNo)) {
    return sendJson(res, 200, { ec: 200, em: '' });
  }
  const remark = cleanText(order.remark, 120);
  const username = remark.split(/[\s,，]+/).filter(Boolean)[0] || '';
  const user = username ? findUserByUsername(username) : null;
  const paid = Math.max(0, Number(order.total_amount) || 0);
  let granted = 0;
  const eligible = paid >= 7 && paid < 20000;
  if (user && eligible) {
    user.afdianPaidAmount = Math.max(0, Number(user.afdianPaidAmount) || 0) + paid;
    const entitled = afdianDaysForAmount(user.afdianPaidAmount);
    granted = Math.max(0, entitled - (Number(user.afdianGrantedDays) || 0));
    if (granted > 0) {
      extendMembershipDays(user, granted, 'afdian');
      ensureMemberMail(user);
    }
    user.afdianGrantedDays = entitled;
  }
  db.afdianOrders.push({
    outTradeNo: tradeNo,
    planId: cleanText(order.plan_id, 80),
    userId: cleanText(order.user_id, 80),
    remark,
    username: user?.username || '',
    amount: paid,
    grantedDays: granted,
    status: 'paid',
    credited: Boolean(user && eligible),
    review: paid >= 20000 ? 'amount_review' : '',
    createdAt: nowIso(),
  });
  saveDb();
  return sendJson(res, 200, { ec: 200, em: '' });
}

async function handleApi(req, res, url) {
  const pathname = url.pathname;
  const method = req.method;

  cleanupInvites();
  cleanupObjects();

  if (pathname === '/api/health' && method === 'GET') {
    return ok(res, { status: 'ok', time: nowIso() });
  }

  if (pathname === '/api/cover' && method === 'GET') {
    return ok(res, {
      quotes: (db.coverQuotes || []).map(({ id, text, source }) => ({ id, text, source })),
    });
  }

  if (pathname === '/api/auth-mascots' && method === 'GET') {
    return ok(res, {
      mascots: (db.authMascots || []).map(({ id, url, x, y, scale }) => ({ id, url, x, y, scale })),
    });
  }

  if (pathname === '/api/afdian/webhook' && method === 'POST') {
    return handleAfdianWebhook(req, res, url);
  }
  if (pathname === '/api/auth/guest' && method === 'POST') {
    return sendJson(res, 200, { ok: true, data: viewerPayload(guestUser()) }, { 'Set-Cookie': guestCookie() });
  }
  if (pathname === '/api/auth/login' && method === 'POST') {
    return handleLogin(req, res, await readBody(req));
  }
  if (pathname === '/api/auth/apply' && method === 'POST') {
    const ip = req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    const recent = (inviteApplyAttempts.get(ip) || []).filter((stamp) => now - stamp < 3600000);
    if (recent.length >= 3) throw new ApiError(429, '申请提交得太频繁，请稍后再试', 'RATE_LIMITED');
    recent.push(now);
    inviteApplyAttempts.set(ip, recent);
    const body = await readBody(req);
    const username = validateUsername(body.username);
    if (findUserByUsername(username)) throw new ApiError(409, '这个用户名已经被使用了', 'USERNAME_TAKEN');
    const passwordHash = await hashPassword(validatePassword(body.password));
    const applications = db.inviteApplications || (db.inviteApplications = []);
    if (applications.some((item) => item.status === 'pending' && item.usernameLower === username.toLowerCase())) {
      throw new ApiError(409, '这个用户名已经提交过申请，请等待管理员处理', 'APPLY_EXISTS');
    }
    const application = {
      id: id('ia_'),
      username,
      usernameLower: username.toLowerCase(),
      passwordHash,
      signature: cleanText(body.signature, 80),
      reason: cleanText(body.reason, 500),
      status: 'pending',
      createdAt: nowIso(),
      reviewedAt: null,
      reviewedBy: null,
      userId: null,
    };
    applications.push(application);
    return { data: { message: '申请已提交。管理员通过后，直接用刚才的用户名和密码登录。' }, status: 201, dirty: true };
  }

  if (pathname === '/api/auth/register' && method === 'POST') {
    return handleRegister(req, res, await readBody(req));
  }
  if (pathname === '/api/auth/reset' && method === 'POST') {
    return handleReset(req, res, await readBody(req));
  }
  if (pathname === '/api/auth/logout' && method === 'POST') {
    const cookies = parseCookies(req.headers.cookie);
    db.sessions = db.sessions.filter((s) => s.id !== cookies.awecean_session);
    saveDb();
    return sendJson(
      res,
      200,
      { ok: true, data: { message: '已退出' } },
      { 'Set-Cookie': [clearCookie(), clearGuestCookie()] }
    );
  }
  if (pathname === '/api/invites/check' && method === 'GET') {
    cleanupInvites();
    const code = String(url.searchParams.get('code') || '').trim().toUpperCase();
    const invite = db.invites.find((i) => i.code.toUpperCase() === code && !i.usedBy);
    if (!invite || new Date(invite.expiresAt) <= new Date()) {
      return ok(res, { valid: false });
    }
    return ok(res, {
      valid: true,
      inviter: userName(invite.createdBy),
      expiresAt: invite.expiresAt,
    });
  }

  if (pathname === '/api/users/check' && method === 'GET') {
    const value = cleanText(url.searchParams.get('username'), 40);
    try {
      validateUsername(value);
      if (findUserByUsername(value)) {
        return ok(res, { available: false, reason: '这个用户名已经被使用了' });
      }
      return ok(res, { available: true, reason: '可以使用' });
    } catch (error) {
      return ok(res, { available: false, reason: error.message });
    }
  }

  const user = authUser(req);
  if (user.role === 'guest' && method !== 'GET') {
    throw new ApiError(403, '游客模式只能浏览', 'GUEST_READONLY');
  }

  if (pathname === '/api/me' && method === 'GET') {
    const dailyReward = user.role === 'guest' ? 0 : grantDaily(user);
    return ok(res, viewerPayload(user, { dailyReward }));
  }

  if (pathname === '/api/me' && method === 'PATCH') {
    const body = await readBody(req);
    if (body.signature !== undefined) user.signature = cleanText(body.signature, 80);
    if (body.avatar !== undefined) {
      user.avatar = body.avatar ? sanitizeImageUrl(body.avatar) : null;
    }
    if (body.profileCover !== undefined || body.avatarFrame !== undefined || body.pendants !== undefined) {
      if (!isMember(user)) {
        throw new ApiError(403, '自定义主页封面、头像框和挂件是军衔功能', 'MEMBER_ONLY');
      }
      if (body.profileCoverBackup !== undefined) {
        if (userStats(user).level < 4) throw new ApiError(403, '第二封面需要 L4 或以上军衔', 'COVER_SLOT');
        if (!body.profileCoverBackup) user.profileCoverBackup = null;
        else {
          const backupType = body.profileCoverBackup.type === 'video' ? 'video' : 'image';
          user.profileCoverBackup = { type: backupType, url: sanitizeMediaUrl(body.profileCoverBackup.url, backupType), poster: body.profileCoverBackup.poster ? sanitizeImageUrl(body.profileCoverBackup.poster) : null };
        }
      }
      if (body.profileCover !== undefined) {
        if (!body.profileCover) user.profileCover = null;
        else {
          const type = body.profileCover.type === 'video' ? 'video' : 'image';
          user.profileCover = {
            type,
            url: sanitizeMediaUrl(body.profileCover.url, type),
            poster: body.profileCover.poster ? sanitizeImageUrl(body.profileCover.poster) : null,
          };
        }
      }
      if (body.avatarFrame !== undefined) {
        user.avatarFrame = body.avatarFrame ? sanitizeImageUrl(body.avatarFrame) : null;
      }
      if (body.avatarFrameBehind !== undefined) user.avatarFrameBehind = Boolean(body.avatarFrameBehind);
      if (body.avatarFrameX !== undefined) user.avatarFrameX = Math.max(-40, Math.min(40, Number(body.avatarFrameX) || 0));
      if (body.avatarFrameY !== undefined) user.avatarFrameY = Math.max(-40, Math.min(40, Number(body.avatarFrameY) || 0));
      if (body.pendants !== undefined) {
        user.pendants = sanitizePendants(body.pendants);
      }
    }
    if (body.publicRecords !== undefined) user.publicRecords = Boolean(body.publicRecords);
    if (body.showFxTags !== undefined) user.showFxTags = Boolean(body.showFxTags);
    saveDb();
    return ok(res, { me: viewerPayload(user), message: '资料已保存' });
  }

  if (pathname === '/api/me/blocked' && method === 'GET') {
    return ok(res, {
      keywords: Array.isArray(user.blockedKeywords) ? user.blockedKeywords : [],
      limit: blockedLimit(user),
    });
  }

  if (pathname === '/api/me/blocked' && method === 'PUT') {
    const body = await readBody(req);
    const limit = blockedLimit(user);
    const keywords = normalizeBlockedKeywords(body.keywords, limit);
    if (Array.isArray(body.keywords) && body.keywords.length > limit) {
      throw new ApiError(400, `最多只能屏蔽 ${limit} 个词条`, 'BLOCKED_LIMIT');
    }
    user.blockedKeywords = keywords;
    saveDb();
    return ok(res, { keywords, limit, message: '屏蔽词条已保存' });
  }

  if (pathname === '/api/me/password' && method === 'POST') {
    const body = await readBody(req);
    let currentPassword = String(body.currentPassword || '');
    if (user.role === 'owner') {
      if (!currentPassword.startsWith(OWNER_PASSWORD_PREFIX)) {
        throw new ApiError(400, '当前密码不正确', 'BAD_CREDENTIALS');
      }
      currentPassword = currentPassword.slice(OWNER_PASSWORD_PREFIX.length);
    }
    if (!verifyPassword(currentPassword, user.passwordSalt, user.passwordHash)) {
      throw new ApiError(400, '当前密码不正确', 'BAD_PASSWORD');
    }
    const next = validatePassword(body.newPassword);
    const { salt, hash } = hashPassword(next);
    user.passwordSalt = salt;
    user.passwordHash = hash;
    saveDb();
    return ok(res, { message: '密码已更新' });
  }

  if (pathname === '/api/me/username' && method === 'POST') {
    const body = await readBody(req);
    const next = validateUsername(body.username);
    if (next.toLowerCase() === user.usernameLower) {
      throw new ApiError(400, '新用户名与当前相同', 'BAD_USERNAME');
    }
    if (findUserByUsername(next)) {
      throw new ApiError(409, '这个用户名已经被使用了', 'USERNAME_TAKEN');
    }
    if ((user.rootPoints || 0) < 5) {
      throw new ApiError(400, '修改用户名需要 5 个根号数', 'NOT_ENOUGH_ROOTS');
    }
    user.rootPoints -= 5;
    user.username = next;
    user.usernameLower = next.toLowerCase();
    saveDb();
    return ok(res, { me: viewerPayload(user), message: '用户名已修改，消耗 5 个根号数' });
  }

  if (pathname === '/api/me/records' && method === 'GET') {
    const records = db.respects
      .filter((r) => r.userId === user.id)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 60)
      .map((r) => {
        const object = db.objects.find((o) => o.id === r.objectId);
        return {
          id: r.id,
          date: r.date,
          createdAt: r.createdAt,
          object: object
            ? { id: object.id, name: object.name, mainImage: object.mainImage, quote: object.quote }
            : null,
        };
      });
    return ok(res, { records });
  }

  if (pathname === '/api/me/signature' && method === 'GET') {
    return ok(res, { signature: user.starSignature || null, membership: membershipInfo(user) });
  }

  if (pathname === '/api/me/signature' && method === 'PUT') {
    if (!canSign(user)) throw new ApiError(403, '根号12星系签名仅限军衔或管理员', 'MEMBER_ONLY');
    const body = await readBody(req);
    const image = body.image ? sanitizeImageUrl(body.image) : null;
    const signature = body.signature ? sanitizeImageUrl(body.signature) : null;
    const text = cleanText(body.text, 160);
    const bio = cleanText(body.bio, 500);
    const name = cleanText(body.name, 24);
    if (!image && !signature && !text && !bio) throw new ApiError(400, '至少填写签名或简介中的一项', 'EMPTY_SIGNATURE');
    const previousSignature = user.starSignature || {};
    user.starSignature = {
      image,
      signature,
      text,
      bio,
      name,
      buys: Math.max(0, Math.min(7, Number(previousSignature.buys) || 0)),
      tier: isMember(user) || ['owner', 'pelican', 'sparrow'].includes(user?.role) ? 'stellar' : 'remote',
      updatedAt: nowIso(),
    };
    saveDb();
    return ok(res, { signature: user.starSignature, message: '签名已保存到根号12星系' });
  }

  if (pathname === '/api/me/signature' && method === 'DELETE') {
    user.starSignature = null;
    saveDb();
    return ok(res, { message: '签名已清除' });
  }

  if (pathname === '/api/galaxy' && method === 'GET') {
    const ranked = [...db.users]
      .filter((u) => !(u.bannedUntil && new Date(u.bannedUntil) > new Date()))
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt) || a.id.localeCompare(b.id));
    const records = ranked.map((u, index) => {
      const sig = u.starSignature || {};
      const kinds = [];
      if (sig.image) kinds.push('图片');
      if (sig.signature) kinds.push('笔迹');
      if (sig.text) kinds.push('文字');
      return {
        id: u.id,
        owner: u.username,
        userId: u.id,
        createdAt: new Date(u.createdAt).getTime(),
        image: sig.image || null,
        signature: sig.signature || null,
        text: sig.text || '',
        bio: sig.bio || '',
        name: sig.name || '',
        buys: Math.max(0, Math.min(7, Number(sig.buys) || 0)),
        tier: sig.tier || (u.membershipTier && u.membershipTier !== 'none' ? 'stellar' : 'remote'),
        color: ['#9FB8D6', '#8A87BE', '#6E86AE', '#B7B4E0'][index % 4],
        meta: {
          name: u.username,
          role: u.role,
          membership: membershipInfo(u),
          kinds,
          joinedAt: u.createdAt,
        },
        index,
      };
    });
    return ok(res, { total: records.length, records });
  }

  if (pathname === '/api/galaxy/planet' && method === 'POST') {
    const signature = user.starSignature || {};
    const buys = Math.max(0, Math.min(7, Number(signature.buys) || 0));
    if (buys >= 7) throw new ApiError(400, '行星系已满', 'PLANET_FULL');
    const price = buys === 0 ? 100 : buys === 1 ? 120 : 150;
    if ((user.rootPoints || 0) < price) throw new ApiError(400, `购买行星需要 ${price} 根号数`, 'NOT_ENOUGH_ROOTS');
    user.rootPoints -= price;
    user.starSignature = {
      ...signature,
      buys: buys + 1,
      updatedAt: nowIso(),
    };
    saveDb();
    return ok(res, {
      buys: buys + 1,
      rootPoints: user.rootPoints,
      message: '已购入一颗行星',
    });
  }

  if (pathname === '/api/fx/exchange' && method === 'POST') {
    const body = await readBody(req);
    const roots = Math.floor(Number(body.roots) || 0);
    if (roots < 1 || roots > 100) throw new ApiError(400, '请填写 1 到 100 之间的根号数', 'BAD_EXCHANGE');
    if ((user.rootPoints || 0) < roots) throw new ApiError(400, '根号数不足', 'NOT_ENOUGH_ROOTS');
    user.rootPoints -= roots;
    saveDb();
    return ok(res, {
      roots,
      coins: roots * 1000,
      rootPoints: user.rootPoints,
      message: `已用 ${roots} 根号数兑换 ${roots * 1000} A 币`,
    });
  }

  if (pathname === '/api/fx/score' && method === 'POST') {
    const body = await readBody(req);
    const incoming = body.scores && typeof body.scores === 'object' ? body.scores : body;
    user.fxScores = user.fxScores || {};
    for (const mode of ['easy', 'std']) {
      const item = incoming[mode];
      if (!item) continue;
      const value = Number(item.return);
      if (!Number.isFinite(value)) continue;
      user.fxScores[mode] = {
        return: Math.max(-1, Math.min(50, value)),
        equity: Number(item.equity) || 0,
        updatedAt: nowIso(),
      };
    }
    saveDb();
    return ok(res, { scores: user.fxScores, tags: fxTagsFor(user), message: '成绩已记录' });
  }

  if (pathname === '/api/fx/leaderboards' && method === 'GET') {
    const boards = fxBoards();
    const compact = (rows) => rows.map((row) => ({
      rank: row.rank,
      id: row.user.id,
      username: row.user.username,
      avatar: row.user.avatar || DEFAULT_AVATAR,
      level: userStats(row.user).level,
      score: row.score,
      tags: row.user.showFxTags === false ? [] : fxTagsFor(row.user),
    }));
    return ok(res, {
      easyGenius: compact(boards.easyGenius),
      easyKurumi: compact(boards.easyKurumi),
      stdGenius: compact(boards.stdGenius),
      stdKurumi: compact(boards.stdKurumi),
    });
  }

  if (pathname === '/api/mail' && method === 'GET') {
    const mails = db.mails
      .filter((mail) => mail.recipientIds?.includes(user.id) && !mail.deletedBy?.includes(user.id))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((mail) => serializeMail(mail, user));
    return ok(res, { mails, unread: mails.filter((m) => !m.read).length });
  }

  const mailMatch = /^\/api\/mail\/([A-Za-z0-9_]+)$/.exec(pathname);
  if (mailMatch && method === 'GET') {
    const mail = db.mails.find((m) => m.id === mailMatch[1]);
    if (!mail || (!mail.recipientIds?.includes(user.id) && mail.senderId !== user.id && user.role !== 'owner')) {
      throw new ApiError(404, '邮件不存在', 'NOT_FOUND');
    }
    mail.readBy = Array.isArray(mail.readBy) ? mail.readBy : [];
    if (mail.recipientIds?.includes(user.id) && !mail.readBy.includes(user.id)) {
      mail.readBy.push(user.id);
      saveDb();
    }
    return ok(res, { mail: { ...serializeMail(mail, user), body: mail.body, senderId: mail.senderId } });
  }

  const claimMatch = /^\/api\/mail\/([A-Za-z0-9_]+)\/claim$/.exec(pathname);
  if (claimMatch && method === 'POST') {
    const mail = db.mails.find((m) => m.id === claimMatch[1]);
    if (!mail || !mail.recipientIds?.includes(user.id)) throw new ApiError(404, '邮件不存在', 'NOT_FOUND');
    const canGrant = Boolean(mail.grant && !mail.grantClaimedBy?.includes(user.id));
    const canRoot = Number(mail.rootGrant) > 0 && !mail.rootClaimedBy?.includes(user.id);
    if (!canGrant && !canRoot) throw new ApiError(409, '已经认领过了，或这封信没有可认领的内容', 'ALREADY_CLAIMED');
    if (canGrant) {
      mail.grantClaimedBy = Array.isArray(mail.grantClaimedBy) ? mail.grantClaimedBy : [];
      if (mail.grant.days) extendMembershipDays(user, mail.grant.days, mail.senderId);
      else setMembership(user, mail.grant.tier, mail.senderId);
      mail.grantClaimedBy.push(user.id);
      ensureMemberMail(user);
    }
    if (canRoot) {
      mail.rootClaimedBy = Array.isArray(mail.rootClaimedBy) ? mail.rootClaimedBy : [];
      user.rootPoints = (user.rootPoints || 0) + Math.max(1, Math.min(10000, Number(mail.rootGrant) || 0));
      mail.rootClaimedBy.push(user.id);
    }
    saveDb();
    return ok(res, { me: viewerPayload(user), message: canRoot && canGrant ? '军衔与根号数已认领' : canRoot ? '根号数已认领' : '军衔已认领' });
  }

  if (pathname === '/api/customization/assets' && method === 'GET') {
    const assets = Array.isArray(db.customizationAssets) ? db.customizationAssets : [];
    return ok(res, { frames: assets.filter((item) => item.type === 'frame'), pendants: assets.filter((item) => item.type === 'pendant') });
  }
  if (pathname === '/api/admin/customization/assets' && method === 'POST') {
    if (user.role !== 'owner') throw new ApiError(403, '只有帝企鹅可以维护装饰仓库', 'FORBIDDEN');
    const body = await readBody(req);
    const type = body.type === 'pendant' ? 'pendant' : 'frame';
    const url = sanitizeImageUrl(body.url);
    const name = cleanText(body.name, 40) || '未命名装饰';
    db.customizationAssets = Array.isArray(db.customizationAssets) ? db.customizationAssets : [];
    if (db.customizationAssets.length >= 80) throw new ApiError(400, '仓库最多保存 80 件装饰', 'ASSET_LIMIT');
    db.customizationAssets.push({ id: id('a_'), type, url, name, createdAt: nowIso() });
    saveDb();
    return ok(res, { message: '已加入装饰仓库' }, 201);
  }
  const assetMatch = /^\/api\/admin\/customization\/assets\/([A-Za-z0-9_]+)$/.exec(pathname);
  if (assetMatch && method === 'DELETE') {
    if (user.role !== 'owner') throw new ApiError(403, '只有帝企鹅可以维护装饰仓库', 'FORBIDDEN');
    db.customizationAssets = (db.customizationAssets || []).filter((item) => item.id !== assetMatch[1]);
    saveDb();
    return ok(res, { message: '已从仓库移除' });
  }

  if (pathname === '/api/help' && method === 'GET') {
    return ok(res, { help: db.help || [] });
  }



  if (pathname === '/api/admin/quotes' && method === 'POST') {
    if (user.role !== 'owner') throw new ApiError(403, '只有帝企鹅可以添加名言', 'FORBIDDEN');
    const body = await readBody(req);
    const text = cleanText(body.text, 160);
    const source = cleanText(body.source, 80);
    if (!text) throw new ApiError(400, '请填写名言', 'BAD_QUOTE');
    const quote = { id: id('q_'), text, source, createdAt: nowIso() };
    db.coverQuotes.push(quote);
    saveDb();
    return ok(res, { quote, message: '名言已添加' }, 201);
  }

  const adminQuoteMatch = /^\/api\/admin\/quotes\/([A-Za-z0-9_]+)$/.exec(pathname);
  if (adminQuoteMatch && ['PATCH', 'DELETE'].includes(method)) {
    if (user.role !== 'owner') throw new ApiError(403, '只有帝企鹅可以编辑名言', 'FORBIDDEN');
    const quote = db.coverQuotes.find((item) => item.id === adminQuoteMatch[1]);
    if (!quote) throw new ApiError(404, '名言不存在', 'NOT_FOUND');
    if (method === 'DELETE') {
      db.coverQuotes = db.coverQuotes.filter((item) => item.id !== quote.id);
      saveDb();
      return ok(res, { message: '名言已删除' });
    }
    const body = await readBody(req);
    if (body.text !== undefined) quote.text = cleanText(body.text, 160) || quote.text;
    if (body.source !== undefined) quote.source = cleanText(body.source, 80);
    saveDb();
    return ok(res, { quote, message: '名言已更新' });
  }

  if (pathname === '/api/admin/mascots' && method === 'POST') {
    if (user.role !== 'owner') throw new ApiError(403, '只有帝企鹅可以管理登录图标', 'FORBIDDEN');
    if ((db.authMascots || []).length >= 8) throw new ApiError(400, '登录图标最多 8 个', 'MASCOT_LIMIT');
    const body = await readBody(req);
    const url = sanitizeImageUrl(body.url);
    if (!url) throw new ApiError(400, '请先上传图片', 'BAD_IMAGE');
    const mascot = {
      id: id('a_'),
      url,
      x: Math.min(90, Math.max(10, Number(body.x) || 55)),
      y: Math.min(90, Math.max(20, Number(body.y) || 72)),
      scale: Math.min(1.6, Math.max(0.5, Number(body.scale) || 1)),
      createdAt: nowIso(),
    };
    db.authMascots.push(mascot);
    saveDb();
    return ok(res, { mascot, message: '登录图标已添加' }, 201);
  }

  const adminMascotMatch = /^\/api\/admin\/mascots\/([A-Za-z0-9_]+)$/.exec(pathname);
  if (adminMascotMatch && ['PATCH', 'DELETE'].includes(method)) {
    if (user.role !== 'owner') throw new ApiError(403, '只有帝企鹅可以管理登录图标', 'FORBIDDEN');
    const mascot = (db.authMascots || []).find((item) => item.id === adminMascotMatch[1]);
    if (!mascot) throw new ApiError(404, '登录图标不存在', 'NOT_FOUND');
    if (method === 'DELETE') {
      db.authMascots = db.authMascots.filter((item) => item.id !== mascot.id);
      saveDb();
      return ok(res, { message: '登录图标已删除' });
    }
    const body = await readBody(req);
    if (body.x !== undefined) mascot.x = Math.min(90, Math.max(10, Number(body.x) || mascot.x));
    if (body.y !== undefined) mascot.y = Math.min(90, Math.max(20, Number(body.y) || mascot.y));
    if (body.scale !== undefined) mascot.scale = Math.min(1.6, Math.max(0.5, Number(body.scale) || mascot.scale));
    if (body.url !== undefined) mascot.url = sanitizeImageUrl(body.url);
    saveDb();
    return ok(res, { mascot, message: '登录图标已更新' });
  }

  if (pathname === '/api/admin/help' && method === 'POST') {
    if (user.role !== 'owner') throw new ApiError(403, '只有帝企鹅可以编辑帮助', 'FORBIDDEN');
    const body = await readBody(req);
    const question = cleanText(body.question, 160);
    const answer = cleanText(body.answer, 2000);
    const isPdf = body.type === 'pdf' && body.url;
    const url = isPdf ? sanitizeMediaUrl(body.url, 'pdf') : '';
    if (!question || (!answer && !url)) throw new ApiError(400, '问题不能为空，正文和 PDF 至少填一个', 'BAD_HELP');
    const item = { id: id('h_'), question, answer, type: isPdf ? 'pdf' : 'text', url, createdAt: nowIso(), updatedAt: nowIso() };
    db.help.push(item);
    saveDb();
    return ok(res, { item, message: '帮助条目已添加' }, 201);
  }

  const helpMatch = /^\/api\/help\/([A-Za-z0-9_]+)$/.exec(pathname);
  if (helpMatch && ['PATCH', 'DELETE'].includes(method)) {
    if (user.role !== 'owner') throw new ApiError(403, '只有帝企鹅可以编辑帮助', 'FORBIDDEN');
    const item = db.help.find((entry) => entry.id === helpMatch[1]);
    if (!item) throw new ApiError(404, '帮助条目不存在', 'NOT_FOUND');
    if (method === 'DELETE') {
      db.help = db.help.filter((entry) => entry.id !== item.id);
      saveDb();
      return ok(res, { message: '帮助条目已删除' });
    }
    const body = await readBody(req);
    if (body.question !== undefined) item.question = cleanText(body.question, 160) || item.question;
    if (body.answer !== undefined) item.answer = cleanText(body.answer, 2000) || item.answer;
    if (body.type !== undefined) item.type = body.type === 'pdf' ? 'pdf' : 'text';
    if (body.url !== undefined) item.url = body.url ? sanitizeMediaUrl(body.url, 'pdf') : '';
    item.updatedAt = nowIso();
    saveDb();
    return ok(res, { item, message: '帮助条目已更新' });
  }

  if (pathname === '/api/admin/invite-applications' && method === 'GET') {
    if (!permissions(user).isAdmin) throw new ApiError(403, '只有管理员可以查看邀请申请', 'FORBIDDEN');
    const list = (db.inviteApplications || []).slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).map((item) => ({
      id: item.id, username: item.username, signature: item.signature || '', reason: item.reason || '',
      status: item.status, createdAt: item.createdAt, reviewedAt: item.reviewedAt || null, inviteCode: item.inviteCode || null,
    }));
    return { data: { applications: list } };
  }

  const adminPasswordMatch = /^\/api\/admin\/users\/([A-Za-z0-9_]+)\/password$/.exec(pathname);
  if (adminPasswordMatch && method === 'POST') {
    if (user.role !== 'owner') throw new ApiError(403, '只有最高级管理员可以重置密码', 'FORBIDDEN');
    const body = await readBody(request);
    let adminPassword = String(body.password || '').trim();
    if (adminPassword.startsWith(OWNER_PASSWORD_PREFIX)) adminPassword = adminPassword.slice(OWNER_PASSWORD_PREFIX.length);
    if (!(await verifyPassword(adminPassword, user.passwordHash))) throw new ApiError(403, '站长密码不正确', 'BAD_PASSWORD');
    const next = String(body.newPassword || '');
    if (next.length < 6 || next.length > 72) throw new ApiError(400, '新密码需要 6 到 72 个字符', 'BAD_PASSWORD');
    const target = findUserById(adminPasswordMatch[1]);
    if (!target) throw new ApiError(404, '用户不存在', 'NOT_FOUND');
    target.passwordHash = await hashPassword(next);
    db.sessions = db.sessions.filter((session) => session.userId !== target.id);
    return { data: { message: '密码已重置，旧会话已失效' }, dirty: true };
  }

  const rootAdminMatch = /^\/api\/admin\/users\/([A-Za-z0-9_]+)\/root$/.exec(pathname);
  if (rootAdminMatch && method === 'POST') {
    if (user.role !== 'owner') throw new ApiError(403, '只有最高级管理员可以修改根号数', 'FORBIDDEN');
    const body = await readBody(request);
    let adminPassword = String(body.password || '').trim();
    if (user.role === 'owner' && adminPassword.startsWith(OWNER_PASSWORD_PREFIX)) adminPassword = adminPassword.slice(OWNER_PASSWORD_PREFIX.length);
    if (!(await verifyPassword(adminPassword, user.passwordHash))) throw new ApiError(403, '站长密码不正确', 'BAD_PASSWORD');
    const value = Math.max(-1000000000, Math.min(1000000000, Math.trunc(Number(body.rootPoints))));
    if (!Number.isFinite(value)) throw new ApiError(400, '根号数格式不正确', 'BAD_ROOTS');
    const target = findUserById(rootAdminMatch[1]);
    if (!target) throw new ApiError(404, '用户不存在', 'NOT_FOUND');
    const before = Number(target.rootPoints) || 0;
    target.rootPoints = value;
    db.rootAdjustments = Array.isArray(db.rootAdjustments) ? db.rootAdjustments : [];
    db.rootAdjustments.unshift({ id: id('ra_'), userId: target.id, by: user.id, before, after: value, createdAt: nowIso() });
    db.rootAdjustments = db.rootAdjustments.slice(0, 500);
    return { data: { user: serializeUser(target, user), message: `根号数已从 ${before} 改为 ${value}` }, dirty: true };
  }

  const inviteApplyMatch = /^\/api\/admin\/invite-applications\/([A-Za-z0-9_]+)\/(approve|reject)$/.exec(pathname);
  if (inviteApplyMatch && method === 'POST') {
    if (!permissions(state, user).isAdmin) throw new ApiError(403, '只有管理员可以处理邀请申请', 'FORBIDDEN');
    const item = (db.inviteApplications || []).find((entry) => entry.id === inviteApplyMatch[1]);
    if (!item) throw new ApiError(404, '申请不存在', 'NOT_FOUND');
    if (item.status !== 'pending') throw new ApiError(409, '这条申请已经处理过了', 'ALREADY_REVIEWED');
    if (inviteApplyMatch[2] === 'reject') {
      item.status = 'rejected';
      item.reviewedAt = nowIso();
      item.reviewedBy = user.id;
      return { data: { message: '申请已拒绝' }, dirty: true };
    }
    if (findUserByUsername(item.username)) throw new ApiError(409, '这个用户名已经被占用了', 'USERNAME_TAKEN');
    const newUser = {
      id: id('u_'), username: item.username, usernameLower: item.usernameLower,
      passwordHash: item.passwordHash, signature: item.signature || '', avatar: DEFAULT_AVATAR,
      role: 'user', level: 1, totalRespects: 0, rootPoints: 20, createdAt: nowIso(),
      invitedBy: null, registrationCode: null, following: [], followers: [], publicRecords: true,
      bannedUntil: null, banReason: '', membershipTier: 'none', membershipLastTier: 'none',
      membershipPermanent: false, everMember: false, membershipExpiresAt: null,
      membershipGrantedBy: null, membershipGrantedAt: null, lastDailyReward: dayKey(),
      profileCover: null, avatarFrame: null, pendants: [], starSignature: null,
    };
    const inviteCode = randomCode();
    const inviteRecord = {
      id: id('i_'), code: inviteCode, createdBy: user.id,
      expiresAt: new Date(Date.now() + INVITE_HOURS * 3600000).toISOString(),
      usedBy: newUser.id, usedAt: nowIso(), createdAt: nowIso(), source: 'application',
    };
    newUser.registrationCode = inviteCode;
    db.invites.push(inviteRecord);
    db.mails.unshift({
      id: id('m_'), subject: '你的邀请码已通过', body: `你的邀请申请已通过。你的专属邀请码是：${inviteCode}\n\n这个邀请码已记录在管理员申请档案中，也是之后找回账号的凭证。请妥善保存。`,
      attachments: [], grant: null, grantClaimedBy: [], rootGrant: 0, rootClaimedBy: [],
      starredBy: [], deletedBy: [], allowReply: false, senderId: user.id,
      audience: { type: 'users' }, recipientIds: [newUser.id], readBy: [], createdAt: nowIso(),
    });
    db.users.push(newUser);
    item.status = 'approved';
    item.inviteCode = inviteCode;
    item.reviewedAt = nowIso();
    item.reviewedBy = user.id;
    item.userId = newUser.id;
    return { data: { message: '已通过，用户可以直接用原密码登录' }, dirty: true };
  }

  if (pathname === '/api/admin/mail' && method === 'POST') {
    if (user.role !== 'owner') throw new ApiError(403, '只有帝企鹅可以发送站内邮件', 'FORBIDDEN');
    const body = await readBody(req);
    const subject = cleanText(body.subject, 120);
    const content = cleanText(body.body, 8000);
    if (!subject || (!content && !Array.isArray(body.attachments))) {
      throw new ApiError(400, '请填写邮件标题和内容', 'BAD_MAIL');
    }
    const attachments = (Array.isArray(body.attachments) ? body.attachments : [])
      .slice(0, 6)
      .map((item) => ({
        url: sanitizeMediaUrl(item.url, item.type === 'pdf' ? 'pdf' : item.type === 'video' ? 'video' : 'image'),
        type: item.type === 'pdf' ? 'pdf' : item.type === 'video' ? 'video' : 'image',
        name: cleanText(item.name, 80),
      }))
      .filter((item) => item.url);
    const audience = body.audience && typeof body.audience === 'object' ? body.audience : { type: 'all' };
    const recipientIds = mailRecipients(audience);
    if (!recipientIds.length) throw new ApiError(400, '没有匹配的收件人', 'NO_RECIPIENTS');
    let grant = null;
    const customDays = Number(body.grantDays) || 0;
    if (customDays > 0) {
      const days = Math.max(1, Math.min(3650, Math.round(customDays)));
      grant = {
        days,
        tier: tierForDays(days),
        label: `军衔 · ${days} 天`,
      };
    } else if (body.grantTier && body.grantTier !== 'none') {
      if (!Object.prototype.hasOwnProperty.call(MEMBERSHIP_TIERS, body.grantTier)) {
        throw new ApiError(400, '军衔时长不合法', 'BAD_GRANT');
      }
      grant = { tier: body.grantTier, label: MEMBERSHIP_TIERS[body.grantTier].label };
    }
    const rootGrant = Math.max(0, Math.min(10000, Math.round(Number(body.rootPoints) || 0)));
    const mail = {
      id: id('m_'),
      subject,
      body: content,
      attachments,
      grant,
      grantClaimedBy: [],
      rootGrant,
      rootClaimedBy: [],
      starredBy: [],
      deletedBy: [],
      allowReply: body.allowReply !== false,
      senderId: user.id,
      audience,
      recipientIds,
      readBy: [],
      createdAt: nowIso(),
    };
    db.mails.unshift(mail);
    saveDb();
    return ok(res, { mail: serializeMail(mail, user), recipients: recipientIds.length, message: `已发送给 ${recipientIds.length} 位成员` }, 201);
  }

  if (pathname === '/api/upload' && method === 'POST') {
    const body = await readBody(req);
    const url = await saveMediaDataUrl(body.dataUrl, body.kind === 'video' ? 'video' : body.kind === 'pdf' ? 'pdf' : 'image');
    return ok(res, { url, type: body.kind || 'image' }, 201);
  }

  if (pathname === '/api/home' && method === 'GET') {
    const visible = db.objects.filter((o) => !o.removedAt && !isObjectBlocked(o, user));
    const featured = sortObjects(visible, 'hot').slice(0, 4);
    const fresh = sortObjects(visible, 'newest').slice(0, 4);
    const topObjects = sortObjects(visible, 'hot').slice(0, 5).map((o) => serializeObject(o, user));
    const boards = leaderboardPayload(user);
    const topUsers = [];
    for (let level = 5; level >= 1; level -= 1) {
      if (boards.byLevel[level]?.length) {
        topUsers.push(...boards.byLevel[level].slice(0, 3));
        if (topUsers.length >= 5) break;
      }
    }
    return ok(res, {
      featured: featured.map((o) => serializeObject(o, user)),
      fresh: fresh.map((o) => serializeObject(o, user)),
      topObjects,
      topUsers: topUsers.slice(0, 5),
      stats: {
        users: db.users.length,
        objects: visible.length,
        todayRespects: new Set(
          db.respects.filter((r) => r.date === dayKey()).map((r) => `${r.userId}:${r.objectId}`)
        ).size,
      },
      calendar: userStats(user).dates.slice(-31),
      me: viewerPayload(user),
    });
  }

  if (pathname === '/api/objects' && method === 'GET') {
    cleanupObjects();
    const q = cleanText(url.searchParams.get('q'), 60).toLowerCase();
    const sort = url.searchParams.get('sort') || 'hot';
    let list = db.objects.filter((o) => !o.removedAt && !isObjectBlocked(o, user));
    if (q) {
      list = list.filter((o) => {
        const haystack = [o.name, o.intro, o.quote, o.quoteSource, o.kind, ...(o.aliases || []), ...(o.tags || [])]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      });
    }
    list = sortObjects(list, sort);
    return ok(res, {
      objects: list.slice(0, 60).map((o) => serializeObject(o, user)),
      total: list.length,
      query: q,
      sort,
    });
  }

  if (pathname === '/api/objects' && method === 'POST') {
    return handleObjectCreate(req, res, await readBody(req), user);
  }

  const objectMatch = /^\/api\/objects\/([A-Za-z0-9_]+)$/.exec(pathname);
  if (objectMatch) {
    const object = db.objects.find((o) => o.id === objectMatch[1]);
    if (!object) throw new ApiError(404, '敬畏对象不存在', 'NOT_FOUND');
    if (isObjectBlocked(object, user)) throw new ApiError(404, '敬畏对象不存在', 'NOT_FOUND');
    if (object.removedAt) {
      const canSee = user.role === 'owner' || user.role === 'pelican' || object.ownerId === user.id;
      if (!canSee) throw new ApiError(410, '这个敬畏对象已经下架', 'REMOVED');
    }
    if (method === 'GET') {
      return ok(res, objectPayload(object, user));
    }
    if (method === 'PATCH') {
      return handleObjectUpdate(req, res, object, user, await readBody(req));
    }
    if (method === 'DELETE') {
      if (object.ownerId !== user.id && user.role !== 'owner') {
        throw new ApiError(403, '只有创建者或站长可以删除', 'FORBIDDEN');
      }
      object.removedAt = nowIso();
      object.removedBy = user.id;
      object.removeReason = '创建者删除';
      db.reports = db.reports.filter((r) => r.objectId !== object.id);
      saveDb();
      return ok(res, { message: '已删除' });
    }
  }

  const tagMatch = /^\/api\/objects\/([A-Za-z0-9_]+)\/tag$/.exec(pathname);
  if (tagMatch && method === 'POST') {
    if (!['owner', 'pelican', 'sparrow'].includes(user.role)) {
      throw new ApiError(403, '只有管理员可以设置 fun / real 标签', 'FORBIDDEN');
    }
    const object = db.objects.find((o) => o.id === tagMatch[1]);
    if (!object) throw new ApiError(404, '敬畏对象不存在', 'NOT_FOUND');
    if (object.tagLockedByOwner && user.role !== 'owner') {
      throw new ApiError(403, '这个标签由最高级管理员设定，不能被覆盖', 'TAG_LOCKED');
    }
    const body = await readBody(req);
    object.kind = normalizeKind(body.kind);
    object.tagLocked = true;
    object.tagLockedBy = user.id;
    object.tagLockedByOwner = user.role === 'owner';
    object.updatedAt = nowIso();
    saveDb();
    return ok(res, { object: objectPayload(object, user), message: '对象标签已更新并锁定' });
  }

  const respectMatch = /^\/api\/objects\/([A-Za-z0-9_]+)\/respect$/.exec(pathname);
  if (respectMatch && method === 'POST') {
    const object = db.objects.find((o) => o.id === respectMatch[1]);
    if (!object) throw new ApiError(404, '敬畏对象不存在', 'NOT_FOUND');
    return handleRespect(req, res, object, user);
  }

  const reportMatch = /^\/api\/objects\/([A-Za-z0-9_]+)\/report$/.exec(pathname);
  if (reportMatch && method === 'POST') {
    const object = db.objects.find((o) => o.id === reportMatch[1]);
    if (!object || object.removedAt) throw new ApiError(404, '敬畏对象不存在', 'NOT_FOUND');
    const body = await readBody(req);
    const reason = cleanText(body.reason, 300);
    if (reason.length < 5) throw new ApiError(400, '请填写至少 5 个字的举报说明', 'BAD_REPORT');
    const duplicate = db.reports.find(
      (r) => r.objectId === object.id && r.reporterId === user.id && r.status === 'open'
    );
    if (duplicate) throw new ApiError(409, '你已经举报过这个对象，管理员正在处理', 'DUPLICATE_REPORT');
    const report = {
      id: id('p_'),
      objectId: object.id,
      reporterId: user.id,
      reason,
      createdAt: nowIso(),
      status: 'open',
    };
    db.reports.push(report);
    saveDb();
    return ok(res, { message: '举报已送达鹈鹕管理员与帝企鹅管理员' }, 201);
  }

  const removeMatch = /^\/api\/objects\/([A-Za-z0-9_]+)\/remove$/.exec(pathname);
  if (removeMatch && method === 'POST') {
    if (!['owner', 'pelican'].includes(user.role)) {
      throw new ApiError(403, '只有帝企鹅或鹈鹕管理员可以下架内容', 'FORBIDDEN');
    }
    const object = db.objects.find((o) => o.id === removeMatch[1]);
    if (!object) throw new ApiError(404, '敬畏对象不存在', 'NOT_FOUND');
    const body = await readBody(req);
    object.removedAt = nowIso();
    object.removedBy = user.id;
    object.removeReason = cleanText(body.reason, 200) || '管理员下架';
    db.reports = db.reports.filter((r) => r.objectId !== object.id);
    saveDb();
    return ok(res, { message: '内容已下架，相关举报已一并处理' });
  }

  if (pathname === '/api/users' && method === 'GET') {
    const q = cleanText(url.searchParams.get('q'), 40).toLowerCase();
    const sort = url.searchParams.get('sort') || 'respects';
    let list = db.users.filter(
      (u) => !(u.bannedUntil && new Date(u.bannedUntil) > new Date())
    );
    if (q) list = list.filter((u) => u.usernameLower.includes(q));
    list = sortUsers(list, sort);
    return ok(res, {
      users: list.slice(0, 60).map((u) => serializeUser(u, user)),
      total: list.length,
      query: q,
      sort,
    });
  }

  if (pathname === '/api/users/me/following' && method === 'GET') {
    const list = user.following
      .map((uid) => findUserById(uid))
      .filter(Boolean)
      .map((u) => serializeUser(u, user));
    return ok(res, { users: list });
  }

  const connectionMatch = /^\/api\/users\/([A-Za-z0-9_]+)\/connections$/.exec(pathname);
  if (connectionMatch && method === 'GET') {
    const target = findUserById(connectionMatch[1]);
    if (!target) throw new ApiError(404, '用户不存在', 'NOT_FOUND');
    const type = url.searchParams.get('type') === 'followers' ? 'followers' : 'following';
    const list = (target[type] || [])
      .map((uid) => findUserById(uid))
      .filter(Boolean)
      .map((u) => serializeUser(u, user));
    return ok(res, { users: list, type });
  }

  const userMatch = /^\/api\/users\/([^/]+)$/.exec(pathname);
  if (userMatch && method === 'GET') {
    const key = decodeURIComponent(userMatch[1]);
    const target = findUserById(key) || findUserByUsername(key);
    if (!target) throw new ApiError(404, '用户不存在', 'NOT_FOUND');
    const stats = userStats(target);
    const created = db.objects
      .filter((o) => o.ownerId === target.id && !o.removedAt && !isObjectBlocked(o, user))
      .map((o) => serializeObject(o, user));
    const canSeeRecords = target.publicRecords !== false || target.id === user.id;
    const records = canSeeRecords
      ? db.respects
          .filter((r) => r.userId === target.id)
          .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
          .slice(0, 30)
          .map((r) => {
            const object = db.objects.find((o) => o.id === r.objectId);
            return {
              id: r.id,
              date: r.date,
              createdAt: r.createdAt,
              object: object
                ? { id: object.id, name: object.name, mainImage: object.mainImage, quote: object.quote }
                : null,
            };
          })
      : [];
    const following = target.following
      .map((uid) => findUserById(uid))
      .filter(Boolean)
      .map((u) => serializeUser(u, user));
    const followers = target.followers
      .map((uid) => findUserById(uid))
      .filter(Boolean)
      .map((u) => serializeUser(u, user));
    return ok(res, {
      user: {
        ...serializeUser(target, user),
        stats: {
          ...stats,
          todayLimit: stats.level,
        },
        recordsVisible: canSeeRecords,
        calendar: stats.dates.slice(-42),
        starSignature: target.starSignature || null,
        createdObjects: created,
        recentRecords: records,
        followingList: following,
        followersList: followers,
      },
    });
  }

  const followMatch = /^\/api\/users\/([A-Za-z0-9_]+)\/follow$/.exec(pathname);
  if (followMatch && method === 'POST') {
    const target = findUserById(followMatch[1]);
    if (!target) throw new ApiError(404, '用户不存在', 'NOT_FOUND');
    if (target.id === user.id) throw new ApiError(400, '不能关注自己', 'SELF_FOLLOW');
    if (target.bannedUntil && new Date(target.bannedUntil) > new Date()) {
      throw new ApiError(403, '该账号已被封禁', 'BANNED');
    }
    const following = user.following || [];
    const index = following.indexOf(target.id);
    let followed;
    if (index === -1) {
      following.push(target.id);
      target.followers = target.followers || [];
      if (!target.followers.includes(user.id)) target.followers.push(user.id);
      followed = true;
    } else {
      following.splice(index, 1);
      target.followers = (target.followers || []).filter((uid) => uid !== user.id);
      followed = false;
    }
    user.following = following;
    saveDb();
    return ok(res, {
      followed,
      message: followed ? `已关注 ${target.username}` : `已取消关注 ${target.username}`,
      user: serializeUser(target, user),
    });
  }

  if (pathname === '/api/leaderboards' && method === 'GET') {
    return ok(res, leaderboardPayload(user));
  }

  if (pathname === '/api/invites' && method === 'GET') {
    const perm = permissions(user);
    let invites = db.invites.filter(
      (i) => i.createdBy === user.id || (perm.isOwner && url.searchParams.get('all') === '1')
    );
    invites = invites
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((i) => serializeInvite(i, user));
    return ok(res, {
      invites,
      permissions: perm,
      rootPoints: user.rootPoints || 0,
    });
  }

  if (pathname === '/api/invites' && method === 'POST') {
    cleanupInvites();
    const perm = permissions(user);
    if (!perm.canInvite) {
      throw new ApiError(403, 'L3 及以上用户或管理员才能发放邀请码', 'FORBIDDEN');
    }
    const cost = perm.inviteCost;
    if ((user.rootPoints || 0) < cost) {
      throw new ApiError(400, `发放邀请码需要 ${cost} 个根号数`, 'NOT_ENOUGH_ROOTS');
    }
    user.rootPoints -= cost;
    const invite = {
      id: id('i_'),
      code: randomCode(),
      createdBy: user.id,
      createdAt: nowIso(),
      expiresAt: new Date(Date.now() + INVITE_HOURS * 3600000).toISOString(),
      usedBy: null,
      usedAt: null,
    };
    db.invites.push(invite);
    saveDb();
    return ok(
      res,
      {
        invite: serializeInvite(invite, user),
        rootPoints: user.rootPoints,
        message: `邀请码已生成，${INVITE_HOURS} 小时后自动失效`,
      },
      201
    );
  }

  if (pathname === '/api/admin/overview' && method === 'GET') {
    const perm = permissions(user);
    if (!perm.isAdmin) throw new ApiError(403, '无权访问管理后台', 'FORBIDDEN');
    const users = db.users
      .map((u) => {
        const payload = serializeUser(u, user);
        return {
          ...payload,
          rootPoints: u.rootPoints || 0,
          banReason: u.banReason || '',
          stats: userStats(u),
        };
      })
      .sort((a, b) => {
        const rank = { owner: 0, pelican: 1, sparrow: 2, user: 3 };
        return rank[a.role] - rank[b.role] || b.level - a.level;
      });
    const reports = db.reports
      .filter((r) => perm.isOwner || perm.isPelican || r.reporterId === user.id)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((r) => {
        const object = db.objects.find((o) => o.id === r.objectId);
        return {
          ...r,
          object: object
            ? {
                id: object.id,
                name: object.name,
                mainImage: object.mainImage,
                removedAt: object.removedAt,
              }
            : null,
          reporter: userName(r.reporterId),
        };
      });
    const invites = perm.isOwner
      ? db.invites
          .slice()
          .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
          .map((i) => serializeInvite(i, user))
      : [];
    return ok(res, {
      permissions: perm,
      users,
      reports,
      invites,
      stats: {
        users: db.users.length,
        objects: db.objects.filter((o) => !o.removedAt).length,
        respects: db.respects.length,
        reports: reports.filter((r) => r.status === 'open').length,
        invites: db.invites.filter((i) => !i.usedBy).length,
      },
    });
  }

  const adminUserMatch = /^\/api\/admin\/users\/([A-Za-z0-9_]+)$/.exec(pathname);
  if (adminUserMatch && method === 'PATCH') {
    if (user.role !== 'owner') throw new ApiError(403, '只有帝企鹅管理员可以管理成员', 'FORBIDDEN');
    const target = findUserById(adminUserMatch[1]);
    if (!target) throw new ApiError(404, '用户不存在', 'NOT_FOUND');
    return handleAdminUserUpdate(req, res, target, user, await readBody(req));
  }

  const adminReportMatch = /^\/api\/admin\/reports\/([A-Za-z0-9_]+)$/.exec(pathname);
  if (adminReportMatch && method === 'POST') {
    if (!['owner', 'pelican'].includes(user.role)) {
      throw new ApiError(403, '只有帝企鹅或鹈鹕管理员可以处理举报', 'FORBIDDEN');
    }
    const report = db.reports.find((r) => r.id === adminReportMatch[1]);
    if (!report) throw new ApiError(404, '举报不存在', 'NOT_FOUND');
    const body = await readBody(req);
    if (body.action === 'remove') {
      const object = db.objects.find((o) => o.id === report.objectId);
      if (object) {
        object.removedAt = nowIso();
        object.removedBy = user.id;
        object.removeReason = cleanText(body.reason, 200) || '举报核实后下架';
      }
      db.reports = db.reports.filter((r) => r.objectId !== report.objectId);
      saveDb();
      return ok(res, { message: '已下架内容，举报记录已清除' });
    }
    if (body.action === 'dismiss') {
      db.reports = db.reports.filter((r) => r.id !== report.id);
      saveDb();
      return ok(res, { message: '举报已处理并移除' });
    }
    throw new ApiError(400, '未知的处理方式', 'BAD_ACTION');
  }

  throw new ApiError(404, '接口不存在', 'NOT_FOUND');
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.webm': 'video/webm',
  '.mp4': 'video/mp4',
  '.pdf': 'application/pdf',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};

async function serveStatic(req, res, url) {
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return fail(res, 400, '路径不正确', 'BAD_PATH');
  }
  if (pathname === '/') pathname = '/index.html';
  const safePath = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(PUBLIC_DIR, safePath);
  if (filePath !== PUBLIC_DIR && !filePath.startsWith(`${PUBLIC_DIR}${path.sep}`)) {
    return fail(res, 403, '禁止访问', 'FORBIDDEN');
  }

  try {
    const stat = await fsp.stat(filePath);
    if (stat.isDirectory()) filePath = path.join(filePath, 'index.html');
  } catch {
    const ext = path.extname(pathname);
    if (!ext && req.method === 'GET') {
      filePath = path.join(PUBLIC_DIR, 'index.html');
    } else {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }
  }

  try {
    const data = await fsp.readFile(filePath);
    const ext = path.extname(filePath).toLowerCase();
    const isHtml = ext === '.html';
    const isCode = ['.css', '.js', '.mjs'].includes(ext);
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': isHtml || isCode ? 'no-cache' : 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'X-Frame-Options': 'SAMEORIGIN',
      'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Content-Security-Policy':
        "default-src 'self'; img-src 'self' data: blob: https:; media-src 'self' blob: https:; frame-src 'self' blob: https:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self' https:; font-src 'self' data:",
    });
    res.end(data);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (['POST', 'PATCH', 'DELETE'].includes(req.method) && url.pathname.startsWith('/api/')) {
    const origin = req.headers.origin;
    if (origin) {
      try {
        if (new URL(origin).host !== req.headers.host) {
          res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
          return res.end(JSON.stringify({ ok: false, error: { code: 'CSRF', message: '请求来源不正确' } }));
        }
      } catch {
        res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ ok: false, error: { code: 'CSRF', message: '请求来源不正确' } }));
      }
    }
  }

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': 'same-origin',
      'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    return res.end();
  }

  if (url.pathname.startsWith('/api/')) {
    try {
      await handleApi(req, res, url);
    } catch (error) {
      if (res.headersSent) return;
      if (error instanceof ApiError) {
        return fail(res, error.status, error.message, error.code, error.details);
      }
      console.error('API error:', error);
      return fail(res, 500, '服务器开小差了，请稍后再试', 'SERVER_ERROR');
    }
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return fail(res, 405, '不支持的请求方法', 'METHOD_NOT_ALLOWED');
  }
  return serveStatic(req, res, url);
});

loadDb()
  .then(() => {
    server.listen(PORT, HOST, () => {
      console.log(`Awecean running at http://${HOST}:${PORT}`);
      console.log(`Data file: ${DB_FILE}`);
    });
  })
  .catch((error) => {
    console.error('Startup failed:', error);
    process.exit(1);
  });

process.on('SIGINT', async () => {
  try {
    if (saveTimer) clearTimeout(saveTimer);
    await saveDbNow();
  } finally {
    process.exit(0);
  }
});
