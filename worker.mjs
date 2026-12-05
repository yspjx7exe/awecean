

const TZ = 'Asia/Shanghai';
const INVITE_HOURS = 48;
const SESSION_DAYS = 30;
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

const DATE_FMT = new Intl.DateTimeFormat('en-CA', {
  timeZone: TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const ADMIN_HASH = 'pbkdf2$50000$0b38c3c48c758f3416fe1ca26ae13614$034b56a668eab6716bb08200869740addb5c217335ffab62148b08a3cc69c75f';
const loginAttempts = new Map();
const inviteApplyAttempts = new Map();

function throttleLogin(request) {
  const ip = request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For') || 'unknown';
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt < now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return ip;
  }
  entry.count += 1;
  if (entry.count > 12) throw new ApiError(429, '登录尝试过于频繁，请稍后再试', 'RATE_LIMITED');
  return ip;
}

const RESERVED_NAMES = ['总管理员', '管理员', '官方', '系统', '帝企鹅', '鹈鹕', '麻雀', '敬畏官方', 'admin', 'root', 'system', 'official', 'administrator'];
const SENSITIVE_WORDS = ['色情', '裸聊', '约炮', '赌博', '毒品', '诈骗', '代开发票', '傻逼', '操你'];

class ApiError extends Error {
  constructor(status, message, code = 'ERROR', details = null) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}
class StateConflict extends Error {}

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
function randomHex(bytes = 12) {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return [...a].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function id(prefix = '') {
  return prefix + randomHex(9);
}
function cleanText(value, max = 500) {
  return String(value == null ? '' : value).replace(/\u0000/g, '').trim().slice(0, max);
}
function parseCookies(request) {
  const out = {};
  const header = request.headers.get('Cookie');
  if (!header) return out;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index < 0) continue;
    out[part.slice(0, index).trim()] = decodeURIComponent(part.slice(index + 1).trim());
  }
  return out;
}
function cookieFor(session) {
  return `awecean_sid=${session.id}; Path=/; Domain=awecean.top; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}`;
}
function clearCookie() {
  return 'awecean_sid=; Path=/; Domain=awecean.top; HttpOnly; Secure; SameSite=Lax; Max-Age=0';
}

function guestCookie() {
  return 'awecean_guest=1; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000';
}

function clearGuestCookie() {
  return 'awecean_guest=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0';
}

const PBKDF2_ITERATIONS = 50000;

function hexToBytes(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}
function bytesToHex(bytes) {
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}
async function derivePassword(password, saltHex, iterations = PBKDF2_ITERATIONS) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: hexToBytes(saltHex), iterations, hash: 'SHA-256' },
    key,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}
async function hashPassword(password) {
  const salt = randomHex(16);
  const hash = await derivePassword(password, salt);
  return `pbkdf2$${PBKDF2_ITERATIONS}$${salt}$${hash}`;
}
async function verifyPassword(password, stored) {
  if (!stored || typeof stored !== 'string') return false;
  const parts = stored.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
  const iterations = Number(parts[1]);
  const expected = parts[3];
  if (!Number.isFinite(iterations) || iterations < 1) return false;
  const actual = await derivePassword(password, parts[2], iterations);
  if (actual.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < actual.length; i += 1) diff |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

function findUserByUsername(state, username) {
  const needle = String(username || '').toLowerCase();
  return state.users.find((u) => u.usernameLower === needle);
}
function findUserById(state, userId) {
  return state.users.find((u) => u.id === userId);
}
function userName(state, userId) {
  return findUserById(state, userId)?.username || '已注销';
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
function grantDaily(state, user) {
  const today = dayKey();
  if (user.lastDailyReward === today) return 0;
  const amount = isMember(user) ? DAILY_MEMBER : DAILY_NORMAL;
  user.lastDailyReward = today;
  user.rootPoints = (user.rootPoints || 0) + amount;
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
  return /^[\p{Script=Han}A-Za-z0-9_]+$/u.test(tag) ? tag : '';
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

function objectNameTaken(state, name, kind, exceptId = null) {
  const key = String(name || '').trim().toLowerCase();
  if (!key) return false;
  return state.objects.some((object) => {
    if (object.id === exceptId) return false;
    if (object.kind !== kind) return false;
    return String(object.name || '').trim().toLowerCase() === key;
  });
}

function validateObjectNames(state, name, aliases, kind, exceptId = null) {
  const keys = new Set();
  for (const value of [name, ...aliases]) {
    const key = String(value || '').trim().toLowerCase();
    if (!key) continue;
    if (keys.has(key)) throw new ApiError(409, `名称「${value}」重复了`, 'NAME_TAKEN');
    keys.add(key);
    if (objectNameTaken(state, value, kind, exceptId)) throw new ApiError(409, `名称「${value}」已经被使用`, 'NAME_TAKEN');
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
    if (value && !seen.has(value)) { seen.add(value); list.push(value); }
    if (list.length >= limit) break;
  }
  return list;
}

function isObjectBlocked(object, viewer) {
  const words = viewer?.blockedKeywords || [];
  if (!words.length) return false;
  const text = [object.name, object.kind, ...(object.aliases || []), ...(object.tags || []), object.intro, object.quote, object.quoteSource]
    .join(' ').toLowerCase();
  return words.some((word) => text.includes(word));
}

function normalizeKind(value) {
  const kind = String(value || '').toLowerCase();
  if (!['fun', 'real'].includes(kind)) throw new ApiError(400, '请选择 fun 或 real 标签', 'BAD_KIND');
  return kind;
}
function sanitizePendants(value) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, MAX_PENDANTS).map((item) => ({
    url: sanitizeMediaUrl(item?.url, 'image'),
    scale: Math.min(1.6, Math.max(0.5, Number(item?.scale) || 1)),
  })).filter((item) => item.url);
}
function objectLikeCount(state, objectId) {
  return state.respects.filter((r) => r.objectId === objectId).length;
}
function weekStartTime() {
  const today = dayKey();
  const [year, month, date] = today.split('-').map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, date)).getUTCDay();
  return atLocal(keyAdd(today, -((weekday + 6) % 7)), 0).getTime();
}
function objectWeekCount(state, objectId) {
  const since = weekStartTime();
  return state.respects.filter((r) => r.objectId === objectId && new Date(r.createdAt).getTime() >= since).length;
}
function respectDates(state, userId) {
  return [...new Set(state.respects.filter((r) => r.userId === userId).map((r) => r.date))].sort();
}
function computeStreaks(state, user) {
  const dates = respectDates(state, user.id);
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
      run = prev && dayDiff(prev, d) === 1 ? run + 1 : 1;
      longest = Math.max(longest, run);
      prev = d;
    }
    gap = Math.max(0, dayDiff(dates[dates.length - 1], today) - 1);
  } else {
    gap = Math.max(0, dayDiff(dayKey(new Date(user.createdAt)), today) - 1);
  }
  const createdKey = dayKey(new Date(user.createdAt));
  let cursor = keyAdd(dates[0] || createdKey, 1);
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
function userStats(state, user) {
  const total = state.respects.filter((r) => r.userId === user.id).length;
  const streaks = computeStreaks(state, user);
  return {
    total,
    ...streaks,
    level: Math.max(user.level || 1, levelFrom({ ...streaks, total })),
  };
}
function permissions(state, user) {
  const stats = userStats(state, user);
  const isGuest = user.role === 'guest';
  const isOwner = user.role === 'owner';
  const isPelican = user.role === 'pelican';
  const isSparrow = user.role === 'sparrow';
  return {
    isOwner,
    isPelican,
    isSparrow,
    isGuest,
    isAdmin: isOwner || isPelican || isSparrow,
    canInvite: !isGuest && (isOwner || isPelican || isSparrow || stats.level >= 3),
    inviteCost: isOwner || isPelican ? 0 : isSparrow || stats.level >= 5 ? 2 : 4,
    canUnpublish: isOwner || isPelican,
    canReport: !isGuest,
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
function serializeUser(state, user, viewer = null) {
  const stats = userStats(state, user);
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
    invitedBy: user.invitedBy ? userName(state, user.invitedBy) : null,
    publicRecords: user.publicRecords !== false,
    fxTags: fxTagsFor(state, user),
    showFxTags: user.showFxTags !== false,
    isBanned: Boolean(user.bannedUntil && new Date(user.bannedUntil) > new Date()),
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
    hasStarSignature: Boolean(user.starSignature?.image || user.starSignature?.signature || user.starSignature?.text),
    isSelf: viewer?.id === user.id,
    isFollowing: Boolean(viewer && viewer.following?.includes(user.id)),
    followsYou: Boolean(viewer && user.following?.includes(viewer.id)),
    objectsCount: state.objects.filter((o) => o.ownerId === user.id && !o.removedAt).length,
  };
}
function serializeObject(state, object, viewer = null) {
  const owner = findUserById(state, object.ownerId);
  const lastEditor = object.lastEditedBy ? findUserById(state, object.lastEditedBy) : null;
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
      ? { id: owner.id, username: owner.username, avatar: owner.avatar || null, level: userStats(state, owner).level }
      : null,
    ownerId: object.ownerId,
    createdAt: object.createdAt,
    updatedAt: object.updatedAt || null,
    lastEditor: lastEditor ? lastEditor.username : null,
    lastEditedAt: object.lastEditedAt || null,
    removedAt: object.removedAt || null,
    respects: objectLikeCount(state, object.id),
    weekRespects: objectWeekCount(state, object.id),
    isOwner,
    canEdit: Boolean(viewer && (isOwner || ['owner', 'pelican'].includes(viewer.role))),
    canChangeVisibility: false,
    canChangeKind: Boolean(viewer && ['owner', 'pelican', 'sparrow'].includes(viewer.role) && !(object.tagLockedByOwner && viewer.role !== 'owner')),
    respectedToday: Boolean(
      viewer && state.respects.some((r) => r.userId === viewer.id && r.objectId === object.id && r.date === today)
    ),
    reportCount: state.reports.filter((r) => r.objectId === object.id && r.status === 'open').length,
  };
}
function mailRecipients(state, audience = {}) {
  const users = state.users.filter((u) => !(u.bannedUntil && new Date(u.bannedUntil) > new Date()));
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
function ensureMemberMail(state, user) {
  if (!isMember(user) || user.memberRootMailSent) return false;
  user.memberRootMailSent = true;
  const owner = state.users.find((item) => item.role === 'owner');
  state.mails.unshift({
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

function serializeMail(state, mail, user) {
  const sender = findUserById(state, mail.senderId);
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

function fxBoard(state, mode, direction) {
  return state.users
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
    .map((user, index) => ({ rank: index + 1, user, score: Number(user.fxScores[mode].return) || 0, mode }));
}

function fxBoards(state) {
  return {
    easyGenius: fxBoard(state, 'easy', 'gain'),
    easyKurumi: fxBoard(state, 'easy', 'loss'),
    stdGenius: fxBoard(state, 'std', 'gain'),
    stdKurumi: fxBoard(state, 'std', 'loss'),
  };
}

function fxRankFor(state, user, mode, direction) {
  const value = user.fxScores?.[mode]?.return;
  if (!Number.isFinite(value) || (direction === 'loss' ? value >= 0 : value <= 0)) return null;
  const rows = state.users.filter((item) => {
    const score = item.fxScores?.[mode]?.return;
    return Number.isFinite(score) && (direction === 'loss' ? score < 0 : score > 0);
  }).sort((a, b) => direction === 'loss' ? a.fxScores[mode].return - b.fxScores[mode].return : b.fxScores[mode].return - a.fxScores[mode].return);
  const index = rows.findIndex((item) => item.id === user.id);
  return index >= 0 ? index + 1 : null;
}

function fxTagsFor(state, user) {
  const boards = fxBoards(state);
  const inBoard = (rows) => rows.some((row) => row.user.id === user.id);
  const tags = [];
  if (inBoard(boards.stdGenius)) tags.push({ key: 'genius', level: 'std', label: '天才交易员' });
  else if (inBoard(boards.easyGenius)) tags.push({ key: 'genius', level: 'easy', label: '天才交易员' });
  if (inBoard(boards.stdKurumi)) tags.push({ key: 'kurumi', level: 'std', label: '天台久留美' });
  else if (inBoard(boards.easyKurumi)) tags.push({ key: 'kurumi', level: 'easy', label: '天台久留美' });
  return tags;
}

function viewerPayload(state, user, extras = {}) {
  const stats = userStats(state, user);
  const today = dayKey();
  const todayObjects = [
    ...new Set(state.respects.filter((r) => r.userId === user.id && r.date === today).map((r) => r.objectId)),
  ];
  const perm = permissions(state, user);
  const openReports = state.reports.filter((r) => r.status === 'open');
  const inboxCount = perm.isOwner || perm.isPelican
    ? openReports.length
    : perm.isSparrow
      ? openReports.filter((r) => r.reporterId === user.id).length
      : 0;
  return {
    user: serializeUser(state, user, user),
    stats: {
      ...stats,
      todayCount: todayObjects.length,
      todayLimit: stats.level,
      remaining: Math.max(0, stats.level - todayObjects.length),
      respectedToday: todayObjects.length > 0,
      todayObjectIds: todayObjects,
    },
    permissions: perm,
    cover: { hasRespectedToday: todayObjects.length > 0, date: today },
    inboxCount,
    mailUnread: (state.mails || []).filter(
      (mail) => mail.recipientIds?.includes(user.id) && !mail.readBy?.includes(user.id)
    ).length,
    dailyReward: Number(extras.dailyReward) || 0,
    activeInvites: state.invites.filter(
      (i) => i.createdBy === user.id && !i.usedBy && new Date(i.expiresAt) > new Date()
    ).length,
  };
}

function validateUsername(username) {
  const value = String(username || '').trim();
  const chars = Array.from(value);
  if (chars.length < 2 || chars.length > 20) throw new ApiError(400, '用户名长度需为 2–20 个字符', 'BAD_USERNAME');
  if (!/^[\p{Script=Han}A-Za-z0-9_]+$/u.test(value)) throw new ApiError(400, '用户名只能包含中文、英文字母、数字或下划线', 'BAD_USERNAME');
  if (/^\d+$/.test(value)) throw new ApiError(400, '用户名不能是纯数字', 'BAD_USERNAME');
  const lower = value.toLowerCase();
  if (RESERVED_NAMES.some((item) => lower.includes(item.toLowerCase()))) throw new ApiError(400, '该用户名包含保留词，请换一个', 'BAD_USERNAME');
  if (SENSITIVE_WORDS.some((item) => lower.includes(item.toLowerCase()))) throw new ApiError(400, '该用户名包含不适合的词语，请换一个', 'BAD_USERNAME');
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
function validateInvite(state, code) {
  const value = String(code || '').trim().toUpperCase();
  if (!value) throw new ApiError(400, '请填写邀请码', 'BAD_INVITE');
  const invite = state.invites.find((i) => i.code.toUpperCase() === value && !i.usedBy);
  if (!invite) throw new ApiError(400, '邀请码无效或已被使用', 'BAD_INVITE');
  if (new Date(invite.expiresAt) <= new Date()) throw new ApiError(400, '邀请码已过期', 'BAD_INVITE');
  return invite;
}
function assertActive(user) {
  if (user?.bannedUntil && new Date(user.bannedUntil) > new Date()) {
    throw new ApiError(403, `该账号已被封禁至 ${new Date(user.bannedUntil).toLocaleString('zh-CN', { timeZone: TZ })}`, 'BANNED', {
      bannedUntil: user.bannedUntil,
      reason: user.banReason || '',
    });
  }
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

function currentUser(request, state) {
  const cookies = parseCookies(request);
  const token = request.headers.get('X-Awecean-Session') || cookies.awecean_sid;
  if (token) {
    const session = state.sessions.find((s) => s.id === token);
    if (session && new Date(session.expiresAt) > new Date()) {
      const user = findUserById(state, session.userId);
      if (user) return user;
    }
  }
  return cookies.awecean_guest === '1' ? guestUser() : null;
}
function createSession(state, user) {
  const session = {
    id: randomHex(28),
    userId: user.id,
    createdAt: nowIso(),
    expiresAt: new Date(Date.now() + SESSION_DAYS * 86400000).toISOString(),
  };
  state.sessions.push(session);
  return session;
}

function cleanupState(state) {
  let dirty = false;
  const now = Date.now();
  for (const object of state.objects) {
    if (object.removedAt) continue;
    const creator = findUserById(state, object.ownerId);
    if (object.memberCreated || (creator && isMember(creator))) continue;
    if (now - new Date(object.createdAt).getTime() > 10 * 86400000) {
      const count = objectLikeCount(state, object.id);
      if (count < 3) {
        object.removedAt = nowIso();
        object.removedBy = 'system';
        object.removeReason = '创建 10 天内累计被敬畏少于 3 次，已自动下架';
        state.reports = state.reports.filter((r) => r.objectId !== object.id);
        dirty = true;
      }
    }
  }
  const beforeSessions = state.sessions.length;
  state.sessions = state.sessions.filter((s) => new Date(s.expiresAt) > new Date());
  if (state.sessions.length !== beforeSessions) dirty = true;
  return dirty;
}

function makeSeedUser(username, role, signature, daysAgo, rootPoints, passwordHash, invitedBy = null) {
  return {
    id: id('u_'),
    username,
    usernameLower: username.toLowerCase(),
    passwordHash,
    signature,
    avatar: DEFAULT_AVATAR,
    role,
    level: 1,
    totalRespects: 0,
    rootPoints,
    createdAt: atLocal(dayOffset(daysAgo), 9).toISOString(),
    invitedBy,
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

function seedState() {
  const owner = makeSeedUser('根号12', 'owner', '', 0, 60, ADMIN_HASH);
  const invites = [{
    id: id('i_'),
    code: 'AW-2026',
    createdBy: owner.id,
    createdAt: nowIso(),
    expiresAt: new Date(Date.now() + INVITE_HOURS * 3600000).toISOString(),
    usedBy: null,
    usedAt: null,
  }];
  const state = {
    meta: { version: 1, createdAt: nowIso(), seededAt: nowIso() },
    users: [owner],
    objects: [],
    respects: [],
    sessions: [],
    invites,
    reports: [],
    mails: [],
    help: [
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
    ],
    coverQuotes: [
      { id: id('q_'), text: '敬畏是一片没有尽头的海', source: 'Awecean', createdAt: nowIso() },
      { id: id('q_'), text: '我唯一知道的，就是我一无所知', source: '苏格拉底', createdAt: nowIso() },
      { id: id('q_'), text: '无穷的远方，无数的人们，都和我有关', source: '鲁迅', createdAt: nowIso() },
    ],
    authMascots: [
      { id: id('a_'), url: '/assets/auth-1.png', x: 54, y: 72, scale: 1, createdAt: nowIso() },
      { id: id('a_'), url: '/assets/auth-2.png', x: 52, y: 72, scale: 1, createdAt: nowIso() },
      { id: id('a_'), url: '/assets/login-mascot.png', x: 54, y: 74, scale: 1, createdAt: nowIso() },
      { id: id('a_'), url: '/assets/mascot-bird.png', x: 56, y: 72, scale: 1, createdAt: nowIso() },
    ],
  };
  const stats = userStats(state, owner);
  owner.level = stats.level;
  owner.totalRespects = stats.total;
  return state;
}

async function loadState(env) {
  let row = await env.DB.prepare('SELECT data, version FROM site_state WHERE id = ?').bind('main').first();
  if (!row) {
    const seed = seedState();
    await env.DB.prepare(
      'INSERT OR IGNORE INTO site_state (id, data, version, updated_at) VALUES (?, ?, ?, ?)'
    ).bind('main', JSON.stringify(seed), 1, nowIso()).run();
    row = await env.DB.prepare('SELECT data, version FROM site_state WHERE id = ?').bind('main').first();
  }
  if (!row) throw new Error('Could not initialize site state.');
  const state = JSON.parse(row.data);
  for (const key of ['users', 'objects', 'respects', 'sessions', 'invites', 'reports', 'mails', 'help', 'coverQuotes', 'authMascots', 'customizationAssets', 'inviteApplications']) {
    if (!Array.isArray(state[key])) state[key] = [];
  }
  if (!state.meta) state.meta = {};
  return { state, version: Number(row.version) };
}

async function saveState(env, state, version) {
  const result = await env.DB.prepare(
    'UPDATE site_state SET data = ?, version = version + 1, updated_at = ? WHERE id = ? AND version = ?'
  ).bind(JSON.stringify(state), nowIso(), 'main', version).run();
  if (!result.meta?.changes) throw new StateConflict('State changed while writing.');
}

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'SAMEORIGIN',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      ...extraHeaders,
    },
  });
}
function ok(data, status = 200, extraHeaders = {}) {
  return json({ ok: true, data }, status, extraHeaders);
}
function fail(status, message, code = 'ERROR', details = null) {
  return json({ ok: false, error: { code, message, details } }, status);
}

async function readBody(request) {
  const length = Number(request.headers.get('Content-Length') || 0);
  if (length > MAX_BODY) throw new ApiError(413, '请求内容过大', 'TOO_LARGE');
  try {
    return await request.json();
  } catch {
    throw new ApiError(400, '请求格式不正确', 'BAD_JSON');
  }
}

function awaitHash(text) {
  const out = new Uint8Array(32);
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  for (let i = 0; i < 32; i += 1) {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    out[i] = Math.abs(h + i * 31) % 255;
  }
  return out;
}

function sanitizeMediaUrl(url, type = 'image') {
  if (!url) return null;
  if (!/^(\/(uploads|assets|api\/media)\/[A-Za-z0-9._/-]+|https:\/\/[^\s]+)$/.test(url) || url.includes('..')) {
    throw new ApiError(400, '文件地址不合法', 'BAD_MEDIA');
  }
  if (type === 'video' && !/\.(webm|mp4)(\?|$)/i.test(url)) throw new ApiError(400, '视频地址不合法', 'BAD_VIDEO');
  if (type === 'image' && !/\.(jpe?g|png|webp|gif)(\?|$)/i.test(url)) throw new ApiError(400, '图片地址不合法', 'BAD_IMAGE');
  return url;
}
function sanitizeImageUrl(url) {
  return sanitizeMediaUrl(url, 'image');
}

function bytesToBase64(bytes) {
  let out = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) out += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(out);
}
async function hmac(key, value) {
  const cryptoKey = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', cryptoKey, new TextEncoder().encode(value)));
}
async function sha256Hex(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return bytesToHex(new Uint8Array(digest));
}

async function putS3Object(env, key, bytes, contentType) {
  const endpoint = String(env.S3_ENDPOINT || '').replace(/\/+$/, '');
  const bucket = String(env.S3_BUCKET || '');
  const accessKey = String(env.S3_ACCESS_KEY_ID || '');
  const secretKey = String(env.S3_SECRET_ACCESS_KEY || '');
  if (!endpoint || !bucket || !accessKey || !secretKey) return null;
  const region = String(env.S3_REGION || 'auto');
  const pathStyle = String(env.S3_FORCE_PATH_STYLE ?? 'true') !== 'false';
  const host = new URL(endpoint).host;
  const encodedKey = key.split('/').map(encodeURIComponent).join('/');
  const canonicalUri = pathStyle ? `/${bucket}/${encodedKey}` : `/${encodedKey}`;
  const requestHost = pathStyle ? host : `${bucket}.${host}`;
  const url = `${pathStyle ? endpoint : `https://${requestHost}`}${canonicalUri}`;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = await sha256Hex(bytes);
  const canonicalHeaders = `content-type:${contentType}\nhost:${requestHost}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`;
  const signedHeaders = 'content-type;host;x-amz-content-sha256;x-amz-date';
  const canonicalRequest = `PUT\n${canonicalUri}\n\n${canonicalHeaders}\n${signedHeaders}\n${payloadHash}`;
  const scope = `${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign = `AWS4-HMAC-SHA256\n${amzDate}\n${scope}\n${await sha256Hex(new TextEncoder().encode(canonicalRequest))}`;
  const kDate = await hmac(new TextEncoder().encode(`AWS4${secretKey}`), dateStamp);
  const kRegion = await hmac(kDate, region);
  const kService = await hmac(kRegion, 's3');
  const kSigning = await hmac(kService, 'aws4_request');
  const signature = bytesToHex(await hmac(kSigning, stringToSign));
  const authorization = `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  const response = await fetch(url, {
    method: 'PUT',
    headers: {
      'Content-Type': contentType,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
      Authorization: authorization,
    },
    body: bytes,
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new ApiError(502, `对象存储上传失败（${response.status}）`, 'STORAGE_ERROR', detail.slice(0, 200));
  }
  return `/api/media/s3/${encodedKey}`;
}

async function cachedMedia(request, build) {
  const cache = caches.default;
  const cacheUrl = new URL(request.url);
  cacheUrl.searchParams.set('__media_cache', '3');
  const cacheKey = new Request(cacheUrl.toString(), request);
  try {
    const hit = await cache.match(cacheKey);
    if (hit) return hit;
  } catch {}
  const response = await build();
  if (!response.ok) return response;
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  headers.set('CDN-Cache-Control', 'public, max-age=31536000, immutable');
  headers.set('X-Content-Type-Options', 'nosniff');
  const stored = new Response(response.body, { status: response.status, headers });
  try { await cache.put(cacheKey, stored.clone()); } catch {}
  return stored;
}

async function getS3Object(env, key, params = null) {
  const endpoint = String(env.S3_ENDPOINT || '').replace(/\/+$/, '');
  const bucket = String(env.S3_BUCKET || '');
  const accessKey = String(env.S3_ACCESS_KEY_ID || '');
  const secretKey = String(env.S3_SECRET_ACCESS_KEY || '');
  if (!endpoint || !bucket || !accessKey || !secretKey) throw new ApiError(503, '尚未配置对象存储', 'STORAGE_MISSING');
  const region = String(env.S3_REGION || 'auto');
  const pathStyle = String(env.S3_FORCE_PATH_STYLE ?? 'true') !== 'false';
  const host = new URL(endpoint).host;
  const encodedKey = key.split('/').map(encodeURIComponent).join('/');
  const canonicalUri = pathStyle ? `/${bucket}/${encodedKey}` : `/${encodedKey}`;
  const requestHost = pathStyle ? host : `${bucket}.${host}`;
  const query = params
    ? [...params.entries()].filter(([name]) => ['w', 'h', 'q', 'format', 'fit', 'pos'].includes(name)).sort(([a], [b]) => a.localeCompare(b)).map(([name, value]) => `${encodeURIComponent(name)}=${encodeURIComponent(value)}`).join('&')
    : '';
  const url = `${pathStyle ? endpoint : `https://${requestHost}`}${canonicalUri}${query ? `?${query}` : ''}`;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = await sha256Hex(new Uint8Array());
  const canonicalHeaders = `host:${requestHost}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`;
  const signedHeaders = 'host;x-amz-content-sha256;x-amz-date';
  const canonicalRequest = `GET\n${canonicalUri}\n${query}\n${canonicalHeaders}\n${signedHeaders}\n${payloadHash}`;
  const scope = `${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign = `AWS4-HMAC-SHA256\n${amzDate}\n${scope}\n${await sha256Hex(new TextEncoder().encode(canonicalRequest))}`;
  const kDate = await hmac(new TextEncoder().encode(`AWS4${secretKey}`), dateStamp);
  const kRegion = await hmac(kDate, region);
  const kService = await hmac(kRegion, 's3');
  const kSigning = await hmac(kService, 'aws4_request');
  const signature = bytesToHex(await hmac(kSigning, stringToSign));
  const authorization = `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    return await fetch(url, { headers: { 'x-amz-content-sha256': payloadHash, 'x-amz-date': amzDate, Authorization: authorization }, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function saveMediaDataUrl(env, dataUrl, kind = 'image') {
  if (typeof dataUrl !== 'string') throw new ApiError(400, '文件格式不正确', 'BAD_MEDIA');
  const imageMatch = /^data:image\/(jpeg|png|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl);
  const videoMatch = /^data:video\/(webm|mp4);base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl);
  const pdfMatch = /^data:application\/pdf;base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl);
  let binary;
  let ext;
  let contentType;
  let max;
  if (kind === 'video' || videoMatch) {
    if (!videoMatch) throw new ApiError(400, '仅支持 WebM 或 MP4 视频', 'BAD_VIDEO');
    binary = atob(videoMatch[2].replace(/\s/g, ''));
    ext = videoMatch[1] === 'mp4' ? 'mp4' : 'webm';
    contentType = `video/${videoMatch[1]}`;
    max = 30 * 1024 * 1024;
  } else if (kind === 'pdf' || pdfMatch) {
    if (!pdfMatch) throw new ApiError(400, '仅支持 PDF 文件', 'BAD_PDF');
    binary = atob(pdfMatch[1].replace(/\s/g, ''));
    ext = 'pdf';
    contentType = 'application/pdf';
    max = 12 * 1024 * 1024;
  } else {
    if (!imageMatch) throw new ApiError(400, '仅支持 JPG、PNG、WebP 或 GIF 图片', 'BAD_IMAGE');
    binary = atob(imageMatch[2].replace(/\s/g, ''));
    ext = imageMatch[1] === 'jpeg' ? 'jpg' : imageMatch[1];
    contentType = `image/${imageMatch[1]}`;
    max = 8 * 1024 * 1024;
  }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  if (bytes.length > max) throw new ApiError(413, '文件过大，请压缩后再上传', 'MEDIA_TOO_LARGE');
  if (bytes.length < 32) throw new ApiError(400, '文件内容为空', 'BAD_MEDIA');
  if (ext === 'pdf' && new TextDecoder().decode(bytes.subarray(0, 4)) !== '%PDF') {
    throw new ApiError(400, 'PDF 文件内容不正确', 'BAD_PDF');
  }
  const folder = ext === 'pdf' ? 'mail' : 'media';
  const key = `uploads/${folder}/${Date.now().toString(36)}-${randomHex(5)}.${ext}`;
  if (env.S3_ENDPOINT) {
    const url = await putS3Object(env, key, bytes, contentType);
    if (url) return url;
  }
  if (!env.BUCKET) throw new ApiError(503, '尚未配置对象存储', 'STORAGE_MISSING');
  await env.BUCKET.put(key, bytes, { httpMetadata: { contentType } });
  return `/api/media/${key}`;
}

function matchObject(pathname) {
  const m = /^\/api\/objects\/([A-Za-z0-9_]+)$/.exec(pathname);
  return m ? m[1] : null;
}

async function processApi(request, env, url, state) {
  const pathname = url.pathname;
  const method = request.method;
  if (['POST', 'PATCH', 'DELETE'].includes(method)) {
    const origin = request.headers.get('Origin');
    if (origin) {
      try {
        if (new URL(origin).host !== url.host) throw new Error('bad origin');
      } catch {
        throw new ApiError(403, '请求来源不正确', 'CSRF');
      }
    }
  }

  if (pathname === '/api/invites/check' && method === 'GET') {
    const code = String(url.searchParams.get('code') || '').trim().toUpperCase();
    const invite = state.invites.find((i) => i.code.toUpperCase() === code && !i.usedBy);
    if (!invite || new Date(invite.expiresAt) <= new Date()) return { data: { valid: false } };
    return { data: { valid: true, inviter: userName(state, invite.createdBy), expiresAt: invite.expiresAt } };
  }
  if (pathname === '/api/users/check' && method === 'GET') {
    const value = cleanText(url.searchParams.get('username'), 40);
    try {
      validateUsername(value);
      if (findUserByUsername(state, value)) return { data: { available: false, reason: '这个用户名已经被使用了' } };
      return { data: { available: true, reason: '可以使用' } };
    } catch (error) {
      return { data: { available: false, reason: error.message } };
    }
  }

  if (pathname === '/api/auth/guest' && method === 'POST') {
    return { data: viewerPayload(state, guestUser()), cookie: guestCookie() };
  }
  if (pathname === '/api/auth/login' && method === 'POST') {
    const loginIp = throttleLogin(request);
    const body = await readBody(request);
    const user = findUserByUsername(state, cleanText(body.username, 40));
    if (!user) throw new ApiError(400, '用户名或密码不正确', 'BAD_CREDENTIALS');
    let password = String(body.password || '').trim();
    if (user.role === 'owner') {
      if (!password.startsWith(OWNER_PASSWORD_PREFIX)) {
        throw new ApiError(400, '用户名或密码不正确', 'BAD_CREDENTIALS');
      }
      password = password.slice(OWNER_PASSWORD_PREFIX.length);
    }
    if (!(await verifyPassword(password, user.passwordHash))) {
      throw new ApiError(400, '用户名或密码不正确', 'BAD_CREDENTIALS');
    }
    assertActive(user);
    ensureMemberMail(state, user);
    loginAttempts.delete(loginIp);
    const dailyReward = grantDaily(state, user);
    const session = createSession(state, user);
    return { data: { ...viewerPayload(state, user, { dailyReward }), sessionToken: session.id }, cookie: cookieFor(session), dirty: true };
  }

  if (pathname === '/api/auth/apply' && method === 'POST') {
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const now = Date.now();
    const recent = (inviteApplyAttempts.get(ip) || []).filter((stamp) => now - stamp < 3600000);
    if (recent.length >= 3) throw new ApiError(429, '申请提交得太频繁，请稍后再试', 'RATE_LIMITED');
    recent.push(now);
    inviteApplyAttempts.set(ip, recent);
    const body = await readBody(request);
    const username = validateUsername(body.username);
    if (findUserByUsername(state, username)) throw new ApiError(409, '这个用户名已经被使用了', 'USERNAME_TAKEN');
    const passwordHash = await hashPassword(validatePassword(body.password));
    const applications = state.inviteApplications || (state.inviteApplications = []);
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
    const body = await readBody(request);
    const username = validateUsername(body.username);
    if (findUserByUsername(state, username)) throw new ApiError(409, '这个用户名已经被使用了', 'USERNAME_TAKEN');
    const password = validatePassword(body.password);
    const invite = validateInvite(state, body.inviteCode);
    const user = {
      id: id('u_'),
      username,
      usernameLower: username.toLowerCase(),
      passwordHash: await hashPassword(password),
      signature: cleanText(body.signature, 80),
      avatar: DEFAULT_AVATAR,
      role: 'user',
      level: 1,
      totalRespects: 0,
      rootPoints: 20,
      createdAt: nowIso(),
      invitedBy: invite.createdBy,
      registrationCode: invite.code.toUpperCase(),
      following: [],
      followers: [],
      publicRecords: true,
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
    state.users.push(user);
    invite.usedBy = user.id;
    invite.usedAt = nowIso();
    const session = createSession(state, user);
    return { data: { ...viewerPayload(state, user, { dailyReward: DAILY_NORMAL }), sessionToken: session.id }, cookie: cookieFor(session), dirty: true, status: 201 };
  }

  if (pathname === '/api/auth/reset' && method === 'POST') {
    const body = await readBody(request);
    const user = findUserByUsername(state, cleanText(body.username, 40));
    if (!user) throw new ApiError(400, '账号不存在', 'NOT_FOUND');
    if (!user.registrationCode) throw new ApiError(400, '该账号没有可验证的注册邀请记录，请联系管理员', 'NO_RESET');
    if (String(body.originalInvite || '').trim().toUpperCase() !== user.registrationCode.toUpperCase()) {
      throw new ApiError(400, '原注册邀请码不正确', 'BAD_INVITE');
    }
    const fresh = validateInvite(state, body.newInviteCode);
    user.passwordHash = await hashPassword(validatePassword(body.password));
    fresh.usedBy = user.id;
    fresh.usedAt = nowIso();
    state.sessions = state.sessions.filter((s) => s.userId !== user.id);
    return { data: { message: '密码已重置，请重新登录' }, dirty: true };
  }

  if (pathname === '/api/auth/logout' && method === 'POST') {
    const token = parseCookies(request).awecean_sid;
    state.sessions = state.sessions.filter((s) => s.id !== token);
    return { data: { message: '已退出' }, cookie: clearCookie(), dirty: true };
  }

  const user = currentUser(request, state);
  if (!user) throw new ApiError(401, '请先登录', 'UNAUTHORIZED');
  assertActive(user);
  if (user.role === 'guest' && method !== 'GET') {
    throw new ApiError(403, '游客模式只能浏览', 'GUEST_READONLY');
  }

  if (pathname === '/api/me' && method === 'GET') {
    const dailyReward = user.role === 'guest' ? 0 : grantDaily(state, user);
    return { data: viewerPayload(state, user, { dailyReward }), dirty: Boolean(dailyReward) };
  }
  if (pathname === '/api/me' && method === 'PATCH') {
    const body = await readBody(request);
    if (body.signature !== undefined) user.signature = cleanText(body.signature, 80);
    if (body.avatar !== undefined) user.avatar = body.avatar ? sanitizeImageUrl(body.avatar) : null;
    if (body.profileCover !== undefined || body.avatarFrame !== undefined || body.pendants !== undefined) {
      if (!isMember(user)) throw new ApiError(403, '自定义主页封面、头像框和挂件是军衔功能', 'MEMBER_ONLY');
      if (body.profileCoverBackup !== undefined) {
        if (userStats(state, user).level < 4) throw new ApiError(403, '第二封面需要 L4 或以上军衔', 'COVER_SLOT');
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
      if (body.avatarFrame !== undefined) user.avatarFrame = body.avatarFrame ? sanitizeImageUrl(body.avatarFrame) : null;
      if (body.avatarFrameBehind !== undefined) user.avatarFrameBehind = Boolean(body.avatarFrameBehind);
      if (body.avatarFrameX !== undefined) user.avatarFrameX = Math.max(-40, Math.min(40, Number(body.avatarFrameX) || 0));
      if (body.avatarFrameY !== undefined) user.avatarFrameY = Math.max(-40, Math.min(40, Number(body.avatarFrameY) || 0));
      if (body.pendants !== undefined) user.pendants = sanitizePendants(body.pendants);
    }
    if (body.publicRecords !== undefined) user.publicRecords = Boolean(body.publicRecords);
    if (body.showFxTags !== undefined) user.showFxTags = Boolean(body.showFxTags);
    return { data: { me: viewerPayload(state, user), message: '资料已保存' }, dirty: true };
  }
  if (pathname === '/api/me/blocked' && method === 'GET') {
    return { data: { keywords: Array.isArray(user.blockedKeywords) ? user.blockedKeywords : [], limit: blockedLimit(user) } };
  }
  if (pathname === '/api/me/blocked' && method === 'PUT') {
    const body = await readBody(request);
    const limit = blockedLimit(user);
    if (Array.isArray(body.keywords) && body.keywords.length > limit) {
      throw new ApiError(400, `最多只能屏蔽 ${limit} 个词条`, 'BLOCKED_LIMIT');
    }
    user.blockedKeywords = normalizeBlockedKeywords(body.keywords, limit);
    return { data: { keywords: user.blockedKeywords, limit, message: '屏蔽词条已保存' }, dirty: true };
  }
  if (pathname === '/api/me/password' && method === 'POST') {
    const body = await readBody(request);
    let currentPassword = String(body.currentPassword || '');
    if (user.role === 'owner') {
      if (!currentPassword.startsWith(OWNER_PASSWORD_PREFIX)) {
        throw new ApiError(400, '当前密码不正确', 'BAD_CREDENTIALS');
      }
      currentPassword = currentPassword.slice(OWNER_PASSWORD_PREFIX.length);
    }
    if (!(await verifyPassword(currentPassword, user.passwordHash))) {
      throw new ApiError(400, '当前密码不正确', 'BAD_PASSWORD');
    }
    user.passwordHash = await hashPassword(validatePassword(body.newPassword));
    return { data: { message: '密码已更新' }, dirty: true };
  }
  if (pathname === '/api/me/username' && method === 'POST') {
    const body = await readBody(request);
    const next = validateUsername(body.username);
    if (next.toLowerCase() === user.usernameLower) throw new ApiError(400, '新用户名与当前相同', 'BAD_USERNAME');
    if (findUserByUsername(state, next)) throw new ApiError(409, '这个用户名已经被使用了', 'USERNAME_TAKEN');
    if ((user.rootPoints || 0) < 5) throw new ApiError(400, '修改用户名需要 5 个根号数', 'NOT_ENOUGH_ROOTS');
    user.rootPoints -= 5;
    user.username = next;
    user.usernameLower = next.toLowerCase();
    return { data: { me: viewerPayload(state, user), message: '用户名已修改，消耗 5 个根号数' }, dirty: true };
  }
  if (pathname === '/api/me/records' && method === 'GET') {
    const records = state.respects
      .filter((r) => r.userId === user.id)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 60)
      .map((r) => {
        const object = state.objects.find((o) => o.id === r.objectId);
        return {
          id: r.id,
          date: r.date,
          createdAt: r.createdAt,
          object: object ? { id: object.id, name: object.name, mainImage: object.mainImage, quote: object.quote } : null,
        };
      });
    return { data: { records } };
  }

  if (pathname === '/api/me/signature' && method === 'GET') {
    return { data: { signature: user.starSignature || null, membership: membershipInfo(user) } };
  }
  if (pathname === '/api/me/signature' && method === 'PUT') {
    if (!canSign(user)) throw new ApiError(403, '根号12星系签名仅限军衔或管理员', 'MEMBER_ONLY');
    const body = await readBody(request);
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
    return { data: { signature: user.starSignature, message: '签名已保存到根号12星系' }, dirty: true };
  }
  if (pathname === '/api/me/signature' && method === 'DELETE') {
    user.starSignature = null;
    return { data: { message: '签名已清除' }, dirty: true };
  }
  if (pathname === '/api/galaxy' && method === 'GET') {
    for (const u of state.users) {
      const sig = u.starSignature;
      if (sig && !sig.image && !sig.signature && !sig.text && !sig.name) u.starSignature = null;
    }
    const ranked = [...state.users]
      .filter((u) => u.starSignature && (u.starSignature.image || u.starSignature.signature || u.starSignature.text || u.starSignature.name))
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
        meta: { name: u.username, role: u.role, membership: membershipInfo(u), kinds, joinedAt: u.createdAt },
        index,
      };
    });
    return { data: { total: records.length, records } };
  }

  if (pathname === '/api/galaxy/planet' && method === 'POST') {
    const signature = user.starSignature || {};
    const buys = Math.max(0, Math.min(7, Number(signature.buys) || 0));
    if (buys >= 7) throw new ApiError(400, '行星系已满', 'PLANET_FULL');
    const price = buys === 0 ? 100 : buys === 1 ? 120 : 150;
    if ((user.rootPoints || 0) < price) throw new ApiError(400, `购买行星需要 ${price} 根号数`, 'NOT_ENOUGH_ROOTS');
    user.rootPoints -= price;
    user.starSignature = { ...signature, buys: buys + 1, updatedAt: nowIso() };
    return { data: { buys: buys + 1, rootPoints: user.rootPoints, message: '已购入一颗行星' }, dirty: true };
  }

  if (pathname === '/api/fx/exchange' && method === 'POST') {
    const body = await readBody(request);
    const roots = Math.floor(Number(body.roots) || 0);
    if (roots < 1 || roots > 100) throw new ApiError(400, '请填写 1 到 100 之间的根号数', 'BAD_EXCHANGE');
    if ((user.rootPoints || 0) < roots) throw new ApiError(400, '根号数不足', 'NOT_ENOUGH_ROOTS');
    user.rootPoints -= roots;
    return {
      data: {
        roots,
        coins: roots * 1000,
        rootPoints: user.rootPoints,
        message: `已用 ${roots} 根号数兑换 ${roots * 1000} A 币`,
      },
      dirty: true,
    };
  }

  if (pathname === '/api/fx/score' && method === 'POST') {
    const body = await readBody(request);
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
    return { data: { scores: user.fxScores, tags: fxTagsFor(state, user), message: '成绩已记录' }, dirty: true };
  }

  if (pathname === '/api/fx/leaderboards' && method === 'GET') {
    const boards = fxBoards(state);
    const compact = (rows) => rows.map((row) => ({
      rank: row.rank,
      id: row.user.id,
      username: row.user.username,
      avatar: row.user.avatar || DEFAULT_AVATAR,
      level: userStats(state, row.user).level,
      score: row.score,
      tags: row.user.showFxTags === false ? [] : fxTagsFor(state, row.user),
    }));
    return {
      data: {
        easyGenius: compact(boards.easyGenius),
        easyKurumi: compact(boards.easyKurumi),
        stdGenius: compact(boards.stdGenius),
        stdKurumi: compact(boards.stdKurumi),
        me: {
          easy: { genius: fxRankFor(state, user, 'easy', 'gain'), kurumi: fxRankFor(state, user, 'easy', 'loss') },
          std: { genius: fxRankFor(state, user, 'std', 'gain'), kurumi: fxRankFor(state, user, 'std', 'loss') },
        },
      },
    };
  }

  if (pathname === '/api/mail' && method === 'GET') {
    const mails = (state.mails || [])
      .filter((mail) => mail.recipientIds?.includes(user.id) && !mail.deletedBy?.includes(user.id))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((mail) => serializeMail(state, mail, user));
    return { data: { mails, unread: mails.filter((m) => !m.read).length } };
  }
  if (pathname === '/api/mail' && method === 'POST') {
    if (user.role === 'guest') throw new ApiError(403, '游客不能发送邮件', 'FORBIDDEN');
    const body = await readBody(request);
    const subject = cleanText(body.subject, 120);
    const content = cleanText(body.body, 5000);
    if (!subject || !content) throw new ApiError(400, '请填写邮件标题和内容', 'BAD_MAIL');
    const rawTo = Array.isArray(body.to) ? body.to : String(body.to || '').split(/[,，\s]+/);
    const names = [...new Set(rawTo.map((name) => cleanText(name, 40)).filter(Boolean))];
    const targets = names.map((name) => findUserByUsername(state, name)).filter(Boolean);
    if (!targets.length) throw new ApiError(404, '收件人不存在', 'NO_RECIPIENT');
    const perm = permissions(state, user);
    const limit = perm.isAdmin ? 20 : isMember(user) ? 5 : userStats(state, user).level >= 5 ? 5 : userStats(state, user).level >= 3 ? 3 : 1;
    if (targets.length > limit) throw new ApiError(400, `最多只能发给 ${limit} 位用户`, 'TOO_MANY_RECIPIENTS');
    const cost = perm.isAdmin ? 0 : 1;
    if (cost && (user.rootPoints || 0) < cost) throw new ApiError(400, '发送邮件需要 1 根号数', 'NOT_ENOUGH_ROOTS');
    const mail = {
      id: id('m_'), subject, body: content, attachments: [], grant: null, grantClaimedBy: [],
      rootGrant: 0, rootClaimedBy: [], starredBy: [], deletedBy: [],
      allowReply: body.allowReply !== false, senderId: user.id,
      audience: { type: 'users' }, recipientIds: targets.map((target) => target.id),
      readBy: [], createdAt: nowIso(),
    };
    if (cost) user.rootPoints -= cost;
    state.mails.unshift(mail);
    return { data: { mail: serializeMail(state, mail, user), rootPoints: user.rootPoints, message: '邮件已发送' }, status: 201, dirty: true };
  }

  if (pathname === '/api/mail/read-all' && method === 'POST') {
    let changed = false;
    for (const mail of state.mails || []) {
      if (mail.recipientIds?.includes(user.id)) {
        mail.readBy = Array.isArray(mail.readBy) ? mail.readBy : [];
        if (!mail.readBy.includes(user.id)) { mail.readBy.push(user.id); changed = true; }
      }
    }
    return { data: { message: changed ? '已全部标记为已读' : '没有未读邮件' }, dirty: changed };
  }

  if (pathname === '/api/mail/delete-all' && method === 'POST') {
    for (const mail of state.mails || []) {
      if (mail.recipientIds?.includes(user.id)) {
        mail.deletedBy = Array.isArray(mail.deletedBy) ? mail.deletedBy : [];
        if (!mail.deletedBy.includes(user.id)) mail.deletedBy.push(user.id);
      }
    }
    return { data: { message: '信箱已清空' }, dirty: true };
  }

  const mailActionMatch = /^\/api\/mail\/([A-Za-z0-9_]+)\/(star|reply)$/.exec(pathname);
  if (mailActionMatch && method === 'POST') {
    const mail = (state.mails || []).find((item) => item.id === mailActionMatch[1]);
    if (!mail || !mail.recipientIds?.includes(user.id)) throw new ApiError(404, '邮件不存在', 'NOT_FOUND');
    if (mailActionMatch[2] === 'star') {
      mail.starredBy = Array.isArray(mail.starredBy) ? mail.starredBy : [];
      const index = mail.starredBy.indexOf(user.id);
      if (index >= 0) mail.starredBy.splice(index, 1); else mail.starredBy.push(user.id);
      return { data: { starred: index < 0, message: index < 0 ? '已加星标' : '已取消星标' }, dirty: true };
    }
    if (mail.allowReply === false) throw new ApiError(403, '这封信不允许回邮', 'REPLY_DISABLED');
    if (!mail.senderId || mail.senderId === user.id) throw new ApiError(400, '无法回复这封信', 'NO_REPLY');
    const body = await readBody(request);
    const content = cleanText(body.body, 5000);
    if (!content) throw new ApiError(400, '请填写回邮内容', 'BAD_MAIL');
    const perm = permissions(state, user);
    const cost = perm.isAdmin ? 0 : 1;
    if (cost && (user.rootPoints || 0) < cost) throw new ApiError(400, '回邮需要 1 根号数', 'NOT_ENOUGH_ROOTS');
    const reply = {
      id: id('m_'), subject: cleanText(body.subject, 120) || `Re: ${mail.subject}`, body: content,
      attachments: [], grant: null, grantClaimedBy: [], rootGrant: 0, rootClaimedBy: [],
      starredBy: [], deletedBy: [], allowReply: true, senderId: user.id,
      audience: { type: 'users' }, recipientIds: [mail.senderId], readBy: [], createdAt: nowIso(),
    };
    if (cost) user.rootPoints -= cost;
    state.mails.unshift(reply);
    return { data: { message: '回邮已发送' }, status: 201, dirty: true };
  }

  const mailDeleteMatch = /^\/api\/mail\/([A-Za-z0-9_]+)$/.exec(pathname);
  if (mailDeleteMatch && method === 'DELETE') {
    const mail = (state.mails || []).find((item) => item.id === mailDeleteMatch[1]);
    if (!mail || !mail.recipientIds?.includes(user.id)) throw new ApiError(404, '邮件不存在', 'NOT_FOUND');
    mail.deletedBy = Array.isArray(mail.deletedBy) ? mail.deletedBy : [];
    if (!mail.deletedBy.includes(user.id)) mail.deletedBy.push(user.id);
    return { data: { message: '邮件已删除' }, dirty: true };
  }

  const mailMatch = /^\/api\/mail\/([A-Za-z0-9_]+)$/.exec(pathname);
  if (mailMatch && method === 'GET') {
    const mail = (state.mails || []).find((m) => m.id === mailMatch[1]);
    if (!mail || (!mail.recipientIds?.includes(user.id) && mail.senderId !== user.id && user.role !== 'owner')) {
      throw new ApiError(404, '邮件不存在', 'NOT_FOUND');
    }
    mail.readBy = Array.isArray(mail.readBy) ? mail.readBy : [];
    if (mail.recipientIds?.includes(user.id) && !mail.readBy.includes(user.id)) mail.readBy.push(user.id);
    return { data: { mail: { ...serializeMail(state, mail, user), body: mail.body, senderId: mail.senderId } }, dirty: true };
  }
  const claimMatch = /^\/api\/mail\/([A-Za-z0-9_]+)\/claim$/.exec(pathname);
  if (claimMatch && method === 'POST') {
    const mail = (state.mails || []).find((m) => m.id === claimMatch[1]);
    if (!mail || !mail.recipientIds?.includes(user.id)) throw new ApiError(404, '邮件不存在', 'NOT_FOUND');
    const canGrant = Boolean(mail.grant && !mail.grantClaimedBy?.includes(user.id));
    const canRoot = Number(mail.rootGrant) > 0 && !mail.rootClaimedBy?.includes(user.id);
    if (!canGrant && !canRoot) throw new ApiError(409, '已经认领过了，或这封信没有可认领的内容', 'ALREADY_CLAIMED');
    if (canGrant) {
      mail.grantClaimedBy = Array.isArray(mail.grantClaimedBy) ? mail.grantClaimedBy : [];
      if (mail.grant.days) extendMembershipDays(user, mail.grant.days, mail.senderId);
      else setMembership(user, mail.grant.tier, mail.senderId);
      mail.grantClaimedBy.push(user.id);
      ensureMemberMail(state, user);
    }
    if (canRoot) {
      mail.rootClaimedBy = Array.isArray(mail.rootClaimedBy) ? mail.rootClaimedBy : [];
      user.rootPoints = (user.rootPoints || 0) + Math.max(1, Math.min(10000, Number(mail.rootGrant) || 0));
      mail.rootClaimedBy.push(user.id);
    }
    return { data: { me: viewerPayload(state, user), message: canRoot && canGrant ? '军衔与根号数已认领' : canRoot ? '根号数已认领' : '军衔已认领' }, dirty: true };
  }
  if (pathname === '/api/customization/assets' && method === 'GET') {
    const assets = Array.isArray(state.customizationAssets) ? state.customizationAssets : [];
    return { data: { frames: assets.filter((item) => item.type === 'frame'), pendants: assets.filter((item) => item.type === 'pendant') } };
  }
  if (pathname === '/api/admin/customization/assets' && method === 'POST') {
    if (user.role !== 'owner') throw new ApiError(403, '只有帝企鹅可以维护装饰仓库', 'FORBIDDEN');
    const body = await readBody(request);
    const type = body.type === 'pendant' ? 'pendant' : 'frame';
    const url = sanitizeImageUrl(body.url);
    const name = cleanText(body.name, 40) || '未命名装饰';
    state.customizationAssets = Array.isArray(state.customizationAssets) ? state.customizationAssets : [];
    if (state.customizationAssets.length >= 80) throw new ApiError(400, '仓库最多保存 80 件装饰', 'ASSET_LIMIT');
    state.customizationAssets.push({ id: id('a_'), type, url, name, createdAt: nowIso() });
    return { data: { message: '已加入装饰仓库' }, dirty: true, status: 201 };
  }
  const assetMatch = /^\/api\/admin\/customization\/assets\/([A-Za-z0-9_]+)$/.exec(pathname);
  if (assetMatch && method === 'DELETE') {
    if (user.role !== 'owner') throw new ApiError(403, '只有帝企鹅可以维护装饰仓库', 'FORBIDDEN');
    state.customizationAssets = (state.customizationAssets || []).filter((item) => item.id !== assetMatch[1]);
    return { data: { message: '已从仓库移除' }, dirty: true };
  }

  if (pathname === '/api/help' && method === 'GET') return { data: { help: state.help || [] } };


  if (pathname === '/api/admin/quotes' && method === 'POST') {
    if (user.role !== 'owner') throw new ApiError(403, '只有帝企鹅可以添加名言', 'FORBIDDEN');
    const body = await readBody(request);
    const text = cleanText(body.text, 160);
    const source = cleanText(body.source, 80);
    if (!text) throw new ApiError(400, '请填写名言', 'BAD_QUOTE');
    const quote = { id: id('q_'), text, source, createdAt: nowIso() };
    state.coverQuotes.push(quote);
    return { data: { quote, message: '名言已添加' }, status: 201, dirty: true };
  }

  const adminQuoteMatch = /^\/api\/admin\/quotes\/([A-Za-z0-9_]+)$/.exec(pathname);
  if (adminQuoteMatch && ['PATCH', 'DELETE'].includes(method)) {
    if (user.role !== 'owner') throw new ApiError(403, '只有帝企鹅可以编辑名言', 'FORBIDDEN');
    const quote = state.coverQuotes.find((item) => item.id === adminQuoteMatch[1]);
    if (!quote) throw new ApiError(404, '名言不存在', 'NOT_FOUND');
    if (method === 'DELETE') {
      state.coverQuotes = state.coverQuotes.filter((item) => item.id !== quote.id);
      return { data: { message: '名言已删除' }, dirty: true };
    }
    const body = await readBody(request);
    if (body.text !== undefined) quote.text = cleanText(body.text, 160) || quote.text;
    if (body.source !== undefined) quote.source = cleanText(body.source, 80);
    return { data: { quote, message: '名言已更新' }, dirty: true };
  }

  if (pathname === '/api/admin/mascots' && method === 'POST') {
    if (user.role !== 'owner') throw new ApiError(403, '只有帝企鹅可以管理登录图标', 'FORBIDDEN');
    if ((state.authMascots || []).length >= 8) throw new ApiError(400, '登录图标最多 8 个', 'MASCOT_LIMIT');
    const body = await readBody(request);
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
    state.authMascots.push(mascot);
    return { data: { mascot, message: '登录图标已添加' }, status: 201, dirty: true };
  }

  const adminMascotMatch = /^\/api\/admin\/mascots\/([A-Za-z0-9_]+)$/.exec(pathname);
  if (adminMascotMatch && ['PATCH', 'DELETE'].includes(method)) {
    if (user.role !== 'owner') throw new ApiError(403, '只有帝企鹅可以管理登录图标', 'FORBIDDEN');
    const mascot = (state.authMascots || []).find((item) => item.id === adminMascotMatch[1]);
    if (!mascot) throw new ApiError(404, '登录图标不存在', 'NOT_FOUND');
    if (method === 'DELETE') {
      state.authMascots = state.authMascots.filter((item) => item.id !== mascot.id);
      return { data: { message: '登录图标已删除' }, dirty: true };
    }
    const body = await readBody(request);
    if (body.x !== undefined) mascot.x = Math.min(90, Math.max(10, Number(body.x) || mascot.x));
    if (body.y !== undefined) mascot.y = Math.min(90, Math.max(20, Number(body.y) || mascot.y));
    if (body.scale !== undefined) mascot.scale = Math.min(1.6, Math.max(0.5, Number(body.scale) || mascot.scale));
    if (body.url !== undefined) mascot.url = sanitizeImageUrl(body.url);
    return { data: { mascot, message: '登录图标已更新' }, dirty: true };
  }

  if (pathname === '/api/admin/help' && method === 'POST') {
    if (user.role !== 'owner') throw new ApiError(403, '只有帝企鹅可以编辑帮助', 'FORBIDDEN');
    const body = await readBody(request);
    const question = cleanText(body.question, 160);
    const answer = cleanText(body.answer, 2000);
    const isPdf = body.type === 'pdf' && body.url;
    const url = isPdf ? sanitizeMediaUrl(body.url, 'pdf') : '';
    if (!question || (!answer && !url)) throw new ApiError(400, '问题不能为空，正文和 PDF 至少填一个', 'BAD_HELP');
    const item = { id: id('h_'), question, answer, type: isPdf ? 'pdf' : 'text', url, createdAt: nowIso(), updatedAt: nowIso() };
    state.help.push(item);
    return { data: { item, message: '帮助条目已添加' }, status: 201, dirty: true };
  }
  const helpMatch = /^\/api\/help\/([A-Za-z0-9_]+)$/.exec(pathname);
  if (helpMatch && ['PATCH', 'DELETE'].includes(method)) {
    if (user.role !== 'owner') throw new ApiError(403, '只有帝企鹅可以编辑帮助', 'FORBIDDEN');
    const item = (state.help || []).find((entry) => entry.id === helpMatch[1]);
    if (!item) throw new ApiError(404, '帮助条目不存在', 'NOT_FOUND');
    if (method === 'DELETE') {
      state.help = state.help.filter((entry) => entry.id !== item.id);
      return { data: { message: '帮助条目已删除' }, dirty: true };
    }
    const body = await readBody(request);
    if (body.question !== undefined) item.question = cleanText(body.question, 160) || item.question;
    if (body.answer !== undefined) item.answer = cleanText(body.answer, 2000) || item.answer;
    if (body.type !== undefined) item.type = body.type === 'pdf' ? 'pdf' : 'text';
    if (body.url !== undefined) item.url = body.url ? sanitizeMediaUrl(body.url, 'pdf') : '';
    item.updatedAt = nowIso();
    return { data: { item, message: '帮助条目已更新' }, dirty: true };
  }
  if (pathname === '/api/admin/invite-applications' && method === 'GET') {
    if (!permissions(state, user).isAdmin) throw new ApiError(403, '只有管理员可以查看邀请申请', 'FORBIDDEN');
    const list = (state.inviteApplications || []).slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).map((item) => ({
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
    const target = findUserById(state, adminPasswordMatch[1]);
    if (!target) throw new ApiError(404, '用户不存在', 'NOT_FOUND');
    target.passwordHash = await hashPassword(next);
    state.sessions = state.sessions.filter((session) => session.userId !== target.id);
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
    const target = findUserById(state, rootAdminMatch[1]);
    if (!target) throw new ApiError(404, '用户不存在', 'NOT_FOUND');
    const before = Number(target.rootPoints) || 0;
    target.rootPoints = value;
    state.rootAdjustments = Array.isArray(state.rootAdjustments) ? state.rootAdjustments : [];
    state.rootAdjustments.unshift({ id: id('ra_'), userId: target.id, by: user.id, before, after: value, createdAt: nowIso() });
    state.rootAdjustments = state.rootAdjustments.slice(0, 500);
    return { data: { user: serializeUser(state, target, user), message: `根号数已从 ${before} 改为 ${value}` }, dirty: true };
  }

  const inviteApplyMatch = /^\/api\/admin\/invite-applications\/([A-Za-z0-9_]+)\/(approve|reject)$/.exec(pathname);
  if (inviteApplyMatch && method === 'POST') {
    if (!permissions(state, user).isAdmin) throw new ApiError(403, '只有管理员可以处理邀请申请', 'FORBIDDEN');
    const item = (state.inviteApplications || []).find((entry) => entry.id === inviteApplyMatch[1]);
    if (!item) throw new ApiError(404, '申请不存在', 'NOT_FOUND');
    if (item.status !== 'pending') throw new ApiError(409, '这条申请已经处理过了', 'ALREADY_REVIEWED');
    if (inviteApplyMatch[2] === 'reject') {
      item.status = 'rejected';
      item.reviewedAt = nowIso();
      item.reviewedBy = user.id;
      return { data: { message: '申请已拒绝' }, dirty: true };
    }
    if (findUserByUsername(state, item.username)) throw new ApiError(409, '这个用户名已经被占用了', 'USERNAME_TAKEN');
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
    state.invites.push(inviteRecord);
    state.mails.unshift({
      id: id('m_'), subject: '你的邀请码已通过', body: `你的邀请申请已通过。你的专属邀请码是：${inviteCode}\n\n这个邀请码已记录在管理员申请档案中，也是之后找回账号的凭证。请妥善保存。`,
      attachments: [], grant: null, grantClaimedBy: [], rootGrant: 0, rootClaimedBy: [],
      starredBy: [], deletedBy: [], allowReply: false, senderId: user.id,
      audience: { type: 'users' }, recipientIds: [newUser.id], readBy: [], createdAt: nowIso(),
    });
    state.users.push(newUser);
    item.status = 'approved';
    item.inviteCode = inviteCode;
    item.reviewedAt = nowIso();
    item.reviewedBy = user.id;
    item.userId = newUser.id;
    return { data: { message: '已通过，用户可以直接用原密码登录' }, dirty: true };
  }

  if (pathname === '/api/admin/mail' && method === 'POST') {
    if (user.role !== 'owner') throw new ApiError(403, '只有帝企鹅可以发送站内邮件', 'FORBIDDEN');
    const body = await readBody(request);
    const subject = cleanText(body.subject, 120);
    const content = cleanText(body.body, 8000);
    if (!subject || (!content && !Array.isArray(body.attachments))) throw new ApiError(400, '请填写邮件标题和内容', 'BAD_MAIL');
    const attachments = (Array.isArray(body.attachments) ? body.attachments : []).slice(0, 6).map((item) => ({
      url: sanitizeMediaUrl(item.url, item.type === 'pdf' ? 'pdf' : item.type === 'video' ? 'video' : 'image'),
      type: item.type === 'pdf' ? 'pdf' : item.type === 'video' ? 'video' : 'image',
      name: cleanText(item.name, 80),
    })).filter((item) => item.url);
    const audience = body.audience && typeof body.audience === 'object' ? body.audience : { type: 'all' };
    const recipientIds = mailRecipients(state, audience);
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
    state.mails.unshift(mail);
    return { data: { mail: serializeMail(state, mail, user), recipients: recipientIds.length, message: `已发送给 ${recipientIds.length} 位成员` }, status: 201, dirty: true };
  }

  if (pathname === '/api/upload' && method === 'POST') {
    const body = await readBody(request);
    const url = await saveMediaDataUrl(env, body.dataUrl, body.kind === 'video' ? 'video' : body.kind === 'pdf' ? 'pdf' : 'image');
    return { data: { url, type: body.kind || 'image' }, status: 201 };
  }

  if (pathname === '/api/home' && method === 'GET') {
    const visible = state.objects.filter((o) => !o.removedAt && !isObjectBlocked(o, user));
    const byHeat = [...visible].sort((a, b) => objectLikeCount(state, b.id) - objectLikeCount(state, a.id));
    const featured = byHeat.slice(0, 4);
    const fresh = [...visible].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 4);
    const topObjects = byHeat.filter((o) => !isObjectBlocked(o, user)).slice(0, 5).map((o) => serializeObject(state, o, user));
    const boards = leaderboardPayload(state, user);
    const topUsers = [];
    for (let level = 5; level >= 1; level -= 1) {
      if (boards.byLevel[level]?.length) {
        topUsers.push(...boards.byLevel[level].slice(0, 3));
        if (topUsers.length >= 5) break;
      }
    }
    return {
      data: {
        featured: featured.map((o) => serializeObject(state, o, user)),
        fresh: fresh.map((o) => serializeObject(state, o, user)),
        topObjects,
        topUsers: topUsers.slice(0, 5),
        stats: {
          users: state.users.length,
          objects: visible.length,
          todayRespects: new Set(state.respects.filter((r) => r.date === dayKey()).map((r) => `${r.userId}:${r.objectId}`)).size,
        },
        calendar: userStats(state, user).dates.slice(-31),
        me: viewerPayload(state, user),
      },
    };
  }

  if (pathname === '/api/objects' && method === 'GET') {
    const q = cleanText(url.searchParams.get('q'), 60).toLowerCase();
    const sort = url.searchParams.get('sort') || 'hot';
    let list = state.objects.filter((o) => !o.removedAt && !isObjectBlocked(o, user));
    if (q) {
      list = list.filter((o) => [o.name, o.intro, o.quote, o.quoteSource, o.kind, ...(o.aliases || []), ...(o.tags || [])].join(' ').toLowerCase().includes(q));
    }
    if (sort === 'newest') list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    else if (sort === 'week') list.sort((a, b) => objectWeekCount(state, b.id) - objectWeekCount(state, a.id));
    else if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN'));
    else list.sort((a, b) => objectLikeCount(state, b.id) - objectLikeCount(state, a.id));
    return {
      data: {
        objects: list.slice(0, 60).map((o) => serializeObject(state, o, user)),
        total: list.length,
        query: q,
        sort,
      },
    };
  }
  if (pathname === '/api/objects' && method === 'POST') {
    const body = await readBody(request);
    const name = cleanText(body.name, 40);
    if (!name) throw new ApiError(400, '请填写敬畏对象的名称', 'BAD_NAME');
    const quote = cleanText(body.quote, 160);
    if (!quote) throw new ApiError(400, '名言名句是必填的', 'BAD_QUOTE');
    const kind = normalizeKind(body.kind);
    const tags = normalizeTags(body.tags);
    const aliases = normalizeAliases(body.aliases);
    validateObjectNames(state, name, aliases, kind);
    if ((user.rootPoints || 0) < CREATE_COST) throw new ApiError(400, `创建敬畏对象需要 ${CREATE_COST} 个根号数`, 'NOT_ENOUGH_ROOTS');
    user.rootPoints -= CREATE_COST;
    const object = {
      id: id('o_'),
      name,
      aliases,
      mainImage: body.mainImage ? sanitizeImageUrl(body.mainImage) : null,
      gallery: Array.isArray(body.gallery) ? body.gallery.slice(0, isMember(user) ? 5 : 2).map(sanitizeImageUrl).filter(Boolean) : [],
      intro: cleanText(body.intro, 1200),
      quote,
      quoteSource: cleanText(body.quoteSource, 80),
      kind,
      tags,
      tagLocked: false,
      tagLockedBy: null,
      tagLockedByOwner: false,
      memberCreated: isMember(user),
      visibility: body.visibility === 'private' ? 'private' : 'public',
      ownerId: user.id,
      createdAt: nowIso(),
      removedAt: null,
      removedBy: null,
      removeReason: '',
    };
    state.objects.unshift(object);
    return { data: { ...serializeObject(state, object, user), message: `创建成功，消耗 ${CREATE_COST} 个根号数` }, status: 201, dirty: true };
  }

  const objectId = matchObject(pathname);
  if (objectId) {
    const object = state.objects.find((o) => o.id === objectId);
    if (!object) throw new ApiError(404, '敬畏对象不存在', 'NOT_FOUND');
    if (isObjectBlocked(object, user)) throw new ApiError(404, '敬畏对象不存在', 'NOT_FOUND');
    if (object.removedAt && !(user.role === 'owner' || user.role === 'pelican' || object.ownerId === user.id)) {
      throw new ApiError(410, '这个敬畏对象已经下架', 'REMOVED');
    }
    if (method === 'GET') return { data: serializeObject(state, object, user) };
    if (method === 'PATCH') {
      const body = await readBody(request);
      const isOwner = object.ownerId === user.id;
      const canAdminEdit = ['owner', 'pelican'].includes(user.role);
      if (!isOwner && !canAdminEdit) throw new ApiError(403, '只有创建者或管理员可以修改', 'FORBIDDEN');
      if (canAdminEdit && !isOwner) {
        if (body.intro !== undefined) object.intro = cleanText(body.intro, 1200);
        if (body.quote !== undefined) {
          const quote = cleanText(body.quote, 160);
          if (!quote) throw new ApiError(400, '名言名句不能为空', 'BAD_QUOTE');
          object.quote = quote;
        }
        if (body.quoteSource !== undefined) object.quoteSource = cleanText(body.quoteSource, 80);
        object.lastEditedBy = user.id;
        object.lastEditedAt = nowIso();
        object.updatedAt = object.lastEditedAt;
        return { data: serializeObject(state, object, user), dirty: true };
      }
      if (body.name !== undefined && cleanText(body.name, 40) !== object.name) {
        throw new ApiError(403, '已创建对象的名称不能修改，但可以修改别名', 'NAME_IMMUTABLE');
      }
      if (body.aliases !== undefined) {
        object.aliases = normalizeAliases(body.aliases);
      }
      if (body.visibility !== undefined && body.visibility !== object.visibility) {
        throw new ApiError(403, '编辑权限创建后不能修改', 'VISIBILITY_IMMUTABLE');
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
        if (object.tagLocked) throw new ApiError(403, '管理员已锁定这个对象的标签，不能再修改', 'TAG_LOCKED');
        if (body.kind !== undefined) object.kind = normalizeKind(body.kind);
        if (body.tags !== undefined) object.tags = normalizeTags(body.tags);
      }
      if (body.mainImage !== undefined) object.mainImage = body.mainImage ? sanitizeImageUrl(body.mainImage) : null;
      if (body.gallery !== undefined) object.gallery = Array.isArray(body.gallery) ? body.gallery.slice(0, isMember(user) ? 5 : 2).map(sanitizeImageUrl).filter(Boolean) : [];
      if (body.visibility !== undefined && body.visibility !== object.visibility) {
        if (!isOwner) throw new ApiError(403, '只有创建者可以更改编辑权限', 'FORBIDDEN');
        if (!['public', 'private'].includes(body.visibility)) throw new ApiError(400, '权限值不合法', 'BAD_VISIBILITY');
        object.visibility = body.visibility;
      }
      object.lastEditedBy = user.id;
      object.lastEditedAt = nowIso();
      object.updatedAt = object.lastEditedAt;
      return { data: serializeObject(state, object, user), dirty: true };
    }
    if (method === 'DELETE') {
      if (object.ownerId !== user.id && user.role !== 'owner') throw new ApiError(403, '只有创建者或站长可以删除', 'FORBIDDEN');
      object.removedAt = nowIso();
      object.removedBy = user.id;
      object.removeReason = '创建者删除';
      state.reports = state.reports.filter((r) => r.objectId !== object.id);
      return { data: { message: '已删除' }, dirty: true };
    }
  }

  const tagMatch = /^\/api\/objects\/([A-Za-z0-9_]+)\/tag$/.exec(pathname);
  if (tagMatch && method === 'POST') {
    if (!['owner', 'pelican', 'sparrow'].includes(user.role)) throw new ApiError(403, '只有管理员可以设置 fun / real 标签', 'FORBIDDEN');
    const object = state.objects.find((o) => o.id === tagMatch[1]);
    if (!object) throw new ApiError(404, '敬畏对象不存在', 'NOT_FOUND');
    if (object.tagLockedByOwner && user.role !== 'owner') throw new ApiError(403, '这个标签由最高级管理员设定，不能被覆盖', 'TAG_LOCKED');
    const body = await readBody(request);
    object.kind = normalizeKind(body.kind);
    object.tagLocked = true;
    object.tagLockedBy = user.id;
    object.tagLockedByOwner = user.role === 'owner';
    object.updatedAt = nowIso();
    return { data: { object: serializeObject(state, object, user), message: '对象标签已更新并锁定' }, dirty: true };
  }

  const respectMatch = /^\/api\/objects\/([A-Za-z0-9_]+)\/respect$/.exec(pathname);
  if (respectMatch && method === 'POST') {
    const object = state.objects.find((o) => o.id === respectMatch[1]);
    if (!object || object.removedAt) throw new ApiError(404, '敬畏对象不存在', 'NOT_FOUND');
    const stats = userStats(state, user);
    const today = dayKey();
    if (state.respects.some((r) => r.userId === user.id && r.objectId === object.id && r.date === today)) {
      throw new ApiError(409, '今天已经敬畏过 TA 了，明天再来吧', 'ALREADY_RESPECTED');
    }
    const todayObjects = new Set(state.respects.filter((r) => r.userId === user.id && r.date === today).map((r) => r.objectId));
    if (todayObjects.size >= stats.level) {
      throw new ApiError(429, `今天已敬畏 ${todayObjects.size} 位，达到 L${stats.level} 的每日限额`, 'DAILY_LIMIT', { level: stats.level, limit: stats.level });
    }
    state.respects.push({ id: id('r_'), userId: user.id, objectId: object.id, date: today, createdAt: nowIso() });
    user.rootPoints = (user.rootPoints || 0) + 1;
    user.totalRespects = (user.totalRespects || 0) + 1;
    const after = userStats(state, user);
    user.level = Math.max(user.level || 1, after.level);
    return {
      data: {
        object: serializeObject(state, object, user),
        me: viewerPayload(state, user),
        gained: 1,
        message: `已向「${object.name}」表达敬畏`,
      },
      dirty: true,
    };
  }

  const reportMatch = /^\/api\/objects\/([A-Za-z0-9_]+)\/report$/.exec(pathname);
  if (reportMatch && method === 'POST') {
    const object = state.objects.find((o) => o.id === reportMatch[1]);
    if (!object || object.removedAt) throw new ApiError(404, '敬畏对象不存在', 'NOT_FOUND');
    const body = await readBody(request);
    const reason = cleanText(body.reason, 300);
    if (reason.length < 5) throw new ApiError(400, '请填写至少 5 个字的举报说明', 'BAD_REPORT');
    if (state.reports.some((r) => r.objectId === object.id && r.reporterId === user.id && r.status === 'open')) {
      throw new ApiError(409, '你已经举报过这个对象，管理员正在处理', 'DUPLICATE_REPORT');
    }
    state.reports.push({ id: id('p_'), objectId: object.id, reporterId: user.id, reason, createdAt: nowIso(), status: 'open' });
    return { data: { message: '举报已送达鹈鹕管理员与帝企鹅管理员' }, status: 201, dirty: true };
  }

  const removeMatch = /^\/api\/objects\/([A-Za-z0-9_]+)\/remove$/.exec(pathname);
  if (removeMatch && method === 'POST') {
    if (!['owner', 'pelican'].includes(user.role)) throw new ApiError(403, '只有帝企鹅或鹈鹕管理员可以下架内容', 'FORBIDDEN');
    const object = state.objects.find((o) => o.id === removeMatch[1]);
    if (!object) throw new ApiError(404, '敬畏对象不存在', 'NOT_FOUND');
    const body = await readBody(request);
    object.removedAt = nowIso();
    object.removedBy = user.id;
    object.removeReason = cleanText(body.reason, 200) || '管理员下架';
    state.reports = state.reports.filter((r) => r.objectId !== object.id);
    return { data: { message: '内容已下架，相关举报已一并处理' }, dirty: true };
  }

  if (pathname === '/api/users' && method === 'GET') {
    const q = cleanText(url.searchParams.get('q'), 40).toLowerCase();
    const sort = url.searchParams.get('sort') || 'respects';
    let list = state.users.filter((u) => !(u.bannedUntil && new Date(u.bannedUntil) > new Date()));
    if (q) list = list.filter((u) => u.usernameLower.includes(q));
    if (sort === 'newest') list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    else if (sort === 'level') list.sort((a, b) => userStats(state, b).level - userStats(state, a).level);
    else if (sort === 'followers') list.sort((a, b) => (b.followers?.length || 0) - (a.followers?.length || 0));
    else if (sort === 'forget') list.sort((a, b) => userStats(state, b).longestGap - userStats(state, a).longestGap);
    else list.sort((a, b) => userStats(state, b).total - userStats(state, a).total);
    return { data: { users: list.slice(0, 60).map((u) => serializeUser(state, u, user)), total: list.length, query: q, sort } };
  }
  if (pathname === '/api/users/me/following' && method === 'GET') {
    return {
      data: {
        users: user.following.map((uid) => findUserById(state, uid)).filter(Boolean).map((u) => serializeUser(state, u, user)),
      },
    };
  }
  const connectionMatch = /^\/api\/users\/([A-Za-z0-9_]+)\/connections$/.exec(pathname);
  if (connectionMatch && method === 'GET') {
    const target = findUserById(state, connectionMatch[1]);
    if (!target) throw new ApiError(404, '用户不存在', 'NOT_FOUND');
    const type = url.searchParams.get('type') === 'followers' ? 'followers' : 'following';
    return {
      data: {
        type,
        users: target[type].map((uid) => findUserById(state, uid)).filter(Boolean).map((u) => serializeUser(state, u, user)),
      },
    };
  }
  const userMatch = /^\/api\/users\/([^/]+)$/.exec(pathname);
  if (userMatch && method === 'GET') {
    const key = decodeURIComponent(userMatch[1]);
    const target = findUserById(state, key) || findUserByUsername(state, key);
    if (!target) throw new ApiError(404, '用户不存在', 'NOT_FOUND');
    const stats = userStats(state, target);
    const created = state.objects.filter((o) => o.ownerId === target.id && !o.removedAt).map((o) => serializeObject(state, o, user));
    const canSeeRecords = target.publicRecords !== false || target.id === user.id;
    const records = canSeeRecords
      ? state.respects.filter((r) => r.userId === target.id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 30).map((r) => {
          const object = state.objects.find((o) => o.id === r.objectId);
          return { id: r.id, date: r.date, createdAt: r.createdAt, object: object ? { id: object.id, name: object.name, mainImage: object.mainImage, quote: object.quote } : null };
        })
      : [];
    return {
      data: {
        user: {
          ...serializeUser(state, target, user),
          stats: { ...stats, todayLimit: stats.level },
          recordsVisible: canSeeRecords,
          calendar: stats.dates.slice(-42),
          starSignature: target.starSignature || null,
          createdObjects: created,
          recentRecords: records,
          followingList: target.following.map((uid) => findUserById(state, uid)).filter(Boolean).map((u) => serializeUser(state, u, user)),
          followersList: target.followers.map((uid) => findUserById(state, uid)).filter(Boolean).map((u) => serializeUser(state, u, user)),
        },
      },
    };
  }
  const followMatch = /^\/api\/users\/([A-Za-z0-9_]+)\/follow$/.exec(pathname);
  if (followMatch && method === 'POST') {
    const target = findUserById(state, followMatch[1]);
    if (!target) throw new ApiError(404, '用户不存在', 'NOT_FOUND');
    if (target.id === user.id) throw new ApiError(400, '不能关注自己', 'SELF_FOLLOW');
    const index = user.following.indexOf(target.id);
    let followed;
    if (index === -1) {
      user.following.push(target.id);
      if (!target.followers.includes(user.id)) target.followers.push(user.id);
      followed = true;
    } else {
      user.following.splice(index, 1);
      target.followers = target.followers.filter((uid) => uid !== user.id);
      followed = false;
    }
    return { data: { followed, message: followed ? `已关注 ${target.username}` : `已取消关注 ${target.username}`, user: serializeUser(state, target, user) }, dirty: true };
  }

  if (pathname === '/api/leaderboards' && method === 'GET') return { data: leaderboardPayload(state, user) };

  if (pathname === '/api/invites' && method === 'GET') {
    const perm = permissions(state, user);
    const invites = state.invites
      .filter((i) => i.createdBy === user.id || (perm.isOwner && url.searchParams.get('all') === '1'))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((i) => serializeInvite(state, i, user));
    return { data: { invites, permissions: perm, rootPoints: user.rootPoints || 0 } };
  }
  if (pathname === '/api/invites' && method === 'POST') {
    const perm = permissions(state, user);
    if (!perm.canInvite) throw new ApiError(403, 'L3 及以上用户或管理员才能发放邀请码', 'FORBIDDEN');
    const cost = perm.inviteCost;
    if ((user.rootPoints || 0) < cost) throw new ApiError(400, `发放邀请码需要 ${cost} 个根号数`, 'NOT_ENOUGH_ROOTS');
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
    state.invites.push(invite);
    return { data: { invite: serializeInvite(state, invite, user), rootPoints: user.rootPoints, message: `邀请码已生成，${INVITE_HOURS} 小时后自动失效` }, status: 201, dirty: true };
  }

  if (pathname === '/api/admin/overview' && method === 'GET') {
    const perm = permissions(state, user);
    if (!perm.isAdmin) throw new ApiError(403, '无权访问管理后台', 'FORBIDDEN');
    const users = state.users.map((u) => ({ ...serializeUser(state, u, user), rootPoints: u.rootPoints || 0, banReason: u.banReason || '', stats: userStats(state, u) }));
    const reports = state.reports
      .filter((r) => perm.isOwner || perm.isPelican || r.reporterId === user.id)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((r) => {
        const object = state.objects.find((o) => o.id === r.objectId);
        return { ...r, object: object ? { id: object.id, name: object.name, mainImage: object.mainImage, removedAt: object.removedAt } : null, reporter: userName(state, r.reporterId) };
      });
    const invites = perm.isOwner ? state.invites.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).map((i) => serializeInvite(state, i, user)) : [];
    return {
      data: {
        permissions: perm,
        users,
        reports,
        invites,
        stats: {
          users: state.users.length,
          objects: state.objects.filter((o) => !o.removedAt).length,
          respects: state.respects.length,
          reports: reports.filter((r) => r.status === 'open').length,
          invites: state.invites.filter((i) => !i.usedBy).length,
        },
      },
    };
  }
  const adminUserMatch = /^\/api\/admin\/users\/([A-Za-z0-9_]+)$/.exec(pathname);
  if (adminUserMatch && method === 'PATCH') {
    if (user.role !== 'owner') throw new ApiError(403, '只有帝企鹅管理员可以管理成员', 'FORBIDDEN');
    const target = findUserById(state, adminUserMatch[1]);
    if (!target) throw new ApiError(404, '用户不存在', 'NOT_FOUND');
    if (target.id === user.id) throw new ApiError(400, '不能对自己执行此操作', 'SELF');
    const body = await readBody(request);
    if (body.role !== undefined) {
      if (!['pelican', 'sparrow', 'user'].includes(body.role)) throw new ApiError(400, '角色值不合法', 'BAD_ROLE');
      target.role = body.role;
    }
    if (body.membershipTier !== undefined) {
      if (!Object.prototype.hasOwnProperty.call(MEMBERSHIP_TIERS, body.membershipTier)) throw new ApiError(400, '军衔等级不合法', 'BAD_MEMBERSHIP');
      setMembership(target, body.membershipTier, user.id);
      ensureMemberMail(state, target);
    }
    if (body.pendants !== undefined) target.pendants = sanitizePendants(body.pendants);
    if (body.avatarFrame !== undefined) target.avatarFrame = body.avatarFrame ? sanitizeImageUrl(body.avatarFrame) : null;
    if (body.ban === false) {
      target.bannedUntil = null;
      target.banReason = '';
    } else if (body.days !== undefined) {
      const days = Number(body.days);
      if (!Number.isFinite(days) || days < 1 || days > 3650) throw new ApiError(400, '封禁天数需在 1–3650 之间', 'BAD_BAN');
      target.bannedUntil = new Date(Date.now() + days * 86400000).toISOString();
      target.banReason = cleanText(body.reason, 120);
      state.sessions = state.sessions.filter((s) => s.userId !== target.id);
    } else if (body.until !== undefined) {
      const until = new Date(body.until);
      if (Number.isNaN(until.getTime()) || until <= new Date()) throw new ApiError(400, '封禁截止时间不合法', 'BAD_BAN');
      target.bannedUntil = until.toISOString();
      target.banReason = cleanText(body.reason, 120);
      state.sessions = state.sessions.filter((s) => s.userId !== target.id);
    }
    return { data: { user: serializeUser(state, target, user), message: '成员状态已更新' }, dirty: true };
  }
  const adminReportMatch = /^\/api\/admin\/reports\/([A-Za-z0-9_]+)$/.exec(pathname);
  if (adminReportMatch && method === 'POST') {
    if (!['owner', 'pelican'].includes(user.role)) throw new ApiError(403, '只有帝企鹅或鹈鹕管理员可以处理举报', 'FORBIDDEN');
    const report = state.reports.find((r) => r.id === adminReportMatch[1]);
    if (!report) throw new ApiError(404, '举报不存在', 'NOT_FOUND');
    const body = await readBody(request);
    if (body.action === 'remove') {
      const object = state.objects.find((o) => o.id === report.objectId);
      if (object) {
        object.removedAt = nowIso();
        object.removedBy = user.id;
        object.removeReason = cleanText(body.reason, 200) || '举报核实后下架';
      }
      state.reports = state.reports.filter((r) => r.objectId !== report.objectId);
      return { data: { message: '已下架内容，举报记录已清除' }, dirty: true };
    }
    if (body.action === 'dismiss') {
      state.reports = state.reports.filter((r) => r.id !== report.id);
      return { data: { message: '举报已处理并移除' }, dirty: true };
    }
    throw new ApiError(400, '未知的处理方式', 'BAD_ACTION');
  }

  throw new ApiError(404, '接口不存在', 'NOT_FOUND');
}

function serializeInvite(state, invite, viewer) {
  const creator = findUserById(state, invite.createdBy);
  const used = invite.usedBy ? findUserById(state, invite.usedBy) : null;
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
  };
}
function randomCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < 8; i += 1) out += alphabet[bytes[i] % alphabet.length];
  return `AW-${out.slice(0, 4)}-${out.slice(4)}`;
}
function leaderboardPayload(state, viewer = null) {
  const active = state.users.filter((u) => !(u.bannedUntil && new Date(u.bannedUntil) > new Date()));
  const byLevel = {};
  for (let level = 5; level >= 1; level -= 1) {
    byLevel[level] = active
      .filter((u) => userStats(state, u).level === level)
      .sort((a, b) => {
        const sa = userStats(state, a);
        const sb = userStats(state, b);
        return sb.total - sa.total || sb.current - sa.current;
      })
      .slice(0, 10)
      .map((u) => serializeUser(state, u, null));
  }
  const topObjects = state.objects
    .filter((o) => !o.removedAt && !isObjectBlocked(o, viewer))
    .sort((a, b) => objectLikeCount(state, b.id) - objectLikeCount(state, a.id))
    .slice(0, 10)
    .map((o) => serializeObject(state, o, viewer));
  const forgotten = active
    .filter((u) => {
      const s = userStats(state, u);
      return s.total > 0 && s.longestGap > 0;
    })
    .sort((a, b) => {
      const sa = userStats(state, a);
      const sb = userStats(state, b);
      return sb.longestGap - sa.longestGap || sb.gap - sa.gap;
    })
    .slice(0, 12)
    .map((u) => ({ ...serializeUser(state, u, null), forget: userStats(state, u) }));
  return { byLevel, topObjects, forgotten };
}

async function handleAfdianWebhook(request, env, url, state) {
  const secret = String(env.AFDIAN_WEBHOOK_SECRET || '');
  const token = String(url.searchParams.get('token') || request.headers.get('X-Afdian-Token') || '');
  if (!secret) return { response: new Response(JSON.stringify({ ec: 503, em: 'webhook not configured' }), { status: 503, headers: { 'Content-Type': 'application/json' } }), dirty: false };
  const a = new TextEncoder().encode(secret);
  const b = new TextEncoder().encode(token);
  if (a.length !== b.length || !a.every((v, i) => v === b[i])) {
    return { response: new Response(JSON.stringify({ ec: 403, em: 'forbidden' }), { status: 403, headers: { 'Content-Type': 'application/json' } }), dirty: false };
  }
  const body = await readBody(request);
  const order = body?.data?.order || body?.order || body;
  if (!order || String(order.status) !== '2') return { response: new Response(JSON.stringify({ ec: 200, em: '' }), { status: 200, headers: { 'Content-Type': 'application/json' } }), dirty: false };
  const tradeNo = cleanText(order.out_trade_no, 80);
  if (!tradeNo) return { response: new Response(JSON.stringify({ ec: 200, em: '' }), { status: 200, headers: { 'Content-Type': 'application/json' } }), dirty: false };
  state.afdianOrders = Array.isArray(state.afdianOrders) ? state.afdianOrders : [];
  if (state.afdianOrders.some((item) => item.outTradeNo === tradeNo)) return { response: new Response(JSON.stringify({ ec: 200, em: '' }), { status: 200, headers: { 'Content-Type': 'application/json' } }), dirty: false };
  const remark = cleanText(order.remark, 120);
  const username = remark.split(/[\s,，]+/).filter(Boolean)[0] || '';
  const user = username ? findUserByUsername(state, username) : null;
  const paid = Math.max(0, Number(order.total_amount) || 0);
  let granted = 0;
  const eligible = paid >= 7 && paid < 20000;
  if (user && eligible) {
    user.afdianPaidAmount = Math.max(0, Number(user.afdianPaidAmount) || 0) + paid;
    const entitled = afdianDaysForAmount(user.afdianPaidAmount);
    granted = Math.max(0, entitled - (Number(user.afdianGrantedDays) || 0));
    if (granted > 0) {
      extendMembershipDays(user, granted, 'afdian');
      ensureMemberMail(state, user);
    }
    user.afdianGrantedDays = entitled;
  }
  state.afdianOrders.push({ outTradeNo: tradeNo, planId: cleanText(order.plan_id, 80), userId: cleanText(order.user_id, 80), remark, username: user?.username || '', amount: paid, grantedDays: granted, status: 'paid', credited: Boolean(user && eligible), review: paid >= 20000 ? 'amount_review' : '', createdAt: nowIso() });
  return { response: new Response(JSON.stringify({ ec: 200, em: '' }), { status: 200, headers: { 'Content-Type': 'application/json' } }), dirty: true };
}

async function handleApi(request, env, url) {
  if (url.pathname === '/api/afdian/webhook' && request.method === 'POST') {
    const { state, version } = await loadState(env);
    const result = await handleAfdianWebhook(request, env, url, state);
    if (result.dirty) await saveState(env, state, version);
    return result.response;
  }
  if (url.pathname === '/api/health' && request.method === 'GET') {
    return ok({ status: 'ok', time: nowIso() });
  }
  if (url.pathname === '/api/cover' && request.method === 'GET') {
    const { state } = await loadState(env);
    return ok({
      quotes: (state.coverQuotes || []).map(({ id, text, source }) => ({ id, text, source })),
    });
  }
  if (url.pathname === '/api/auth-mascots' && request.method === 'GET') {
    const { state } = await loadState(env);
    return ok({ mascots: (state.authMascots || []).map(({ id, url, x, y, scale }) => ({ id, url, x, y, scale })) });
  }
  if (url.pathname.startsWith('/api/media/s3/') && request.method === 'GET') {
    const key = decodeURIComponent(url.pathname.slice('/api/media/s3/'.length));
    if (!key.startsWith('uploads/') || key.includes('..') || key.includes('\\') || key.includes('\0')) return { response: new Response('Not found', { status: 404 }), dirty: false };
    return { response: await cachedMedia(request, async () => {
      try {
        const params = new URLSearchParams();
        for (const [name, min, max] of [['w', 1, 2400], ['h', 1, 2400], ['q', 40, 100]]) {
          const raw = url.searchParams.get(name);
          if (raw === null || raw.trim() === '') continue;
          const value = Number(raw);
          if (Number.isFinite(value)) params.set(name, String(Math.max(min, Math.min(max, Math.round(value)))));
        }
        const format = url.searchParams.get('format');
        if (['webp', 'jpeg', 'png'].includes(format)) params.set('format', format);
        const object = await getS3Object(env, key, params);
        if (!object.ok) return new Response('Not found', { status: 404 });
        return new Response(object.body, { headers: { 'Content-Type': object.headers.get('Content-Type') || 'application/octet-stream' } });
      } catch {
        return new Response('Not found', { status: 404 });
      }
    }), dirty: false };
  }

  if (url.pathname.startsWith('/api/media/') && request.method === 'GET') {
    const key = decodeURIComponent(url.pathname.slice('/api/media/'.length));
    if (!key.startsWith('uploads/') || key.includes('..') || key.includes('\\') || key.includes('\0')) return new Response('Not found', { status: 404 });
    if (!env.BUCKET) {
      return cachedMedia(request, async () => {
        try {
          const object = await getS3Object(env, key);
          if (!object.ok) return new Response('Not found', { status: 404 });
          return new Response(object.body, { headers: { 'Content-Type': object.headers.get('Content-Type') || 'application/octet-stream' } });
        } catch {
          return new Response('Not found', { status: 404 });
        }
      });
    }
    const object = await env.BUCKET.get(key);
    if (!object) return new Response('Not found', { status: 404 });
    return new Response(object.body, {
      headers: {
        'Content-Type': object.httpMetadata?.contentType || 'application/octet-stream',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const { state, version } = await loadState(env);
    let dirty = cleanupState(state);
    try {
      const result = await processApi(request, env, url, state);
      if (result.dirty) dirty = true;
      if (dirty) await saveState(env, state, version);
      if (result.response) return result.response;
      return ok(result.data, result.status || 200, result.cookie ? { 'Set-Cookie': result.cookie } : {});
    } catch (error) {
      if (error instanceof StateConflict) continue;
      throw error;
    }
  }
  return fail(503, '这里有一点拥挤，请再试一次', 'STATE_BUSY');
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) {
      const asset = await env.ASSETS.fetch(request);
      if (/^\/(assets|js|css)\//.test(url.pathname)) {
        const headers = new Headers(asset.headers);
        headers.set('Cache-Control', /^\/assets\//.test(url.pathname) ? 'public, max-age=3600, stale-while-revalidate=86400' : 'public, max-age=60, stale-while-revalidate=300');
        return new Response(asset.body, { status: asset.status, headers });
      }
      return asset;
    }
    try {
      const result = await handleApi(request, env, url);
      return result?.response || result;
    } catch (error) {
      if (error instanceof ApiError) return fail(error.status, error.message, error.code, error.details);
      console.error('API error', error);
      return fail(500, '服务器开小差了，请稍后再试', 'SERVER_ERROR');
    }
  },
};
