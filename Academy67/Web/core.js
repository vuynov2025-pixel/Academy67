'use strict';

/* ================= Утилиты ================= */
const app = document.getElementById('app');
const modalRoot = document.getElementById('modalRoot');
const toastRoot = document.getElementById('toastRoot');

const DB_KEY = 'academy67_db_v2';
const SESSION_KEY = 'academy67_session_v2';


const AUTH_TIMEOUT_MS = 20000;
const OWNER_LOGIN = 'owner';
const OWNER_EMAIL = 'owner@academy67.local';
const THEME_KEY = 'academy67_theme';
const PAGE_LOGO_SRC = "./academy-logo.png";
function currentTheme() {
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}



const ui = {
  courseTab: 'materials',
  weekOffset: 0,
  reviewCourse: 'all',
  billingCourse: null,
  selectedFile: null,
  pendingConfirm: null,
  authMode: null,
  adminTab: 'requests',
};

const MONTHS = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
const MONTHS_SHORT = ['янв','фев','мар','апр','мая','июн','июл','авг','сен','окт','ноя','дек'];
const WEEKDAYS = ['воскресенье','понедельник','вторник','среда','четверг','пятница','суббота'];
const WEEKDAYS_SHORT = ['пн','вт','ср','чт','пт','сб','вс'];

const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const uid = (p) => p + '_' + Math.random().toString(36).slice(2, 9);
const initials = (name) => String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
const pad = (n) => String(n).padStart(2, '0');

function plural(n, one, few, many) {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}
function fmtDate(iso) { const d = new Date(iso); return d.getDate() + ' ' + MONTHS[d.getMonth()]; }
function fmtDateShort(iso) { const d = new Date(iso); return d.getDate() + ' ' + MONTHS_SHORT[d.getMonth()]; }
function fmtTime(iso) { const d = new Date(iso); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
function fmtDateTime(iso) { return fmtDate(iso) + ', ' + fmtTime(iso); }
function fmtSize(bytes) {
  if (bytes < 1024) return bytes + ' Б';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(0) + ' КБ';
  return (bytes / 1024 / 1024).toFixed(1) + ' МБ';
}
function dayStart(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
function sameDay(a, b) { return dayStart(a).getTime() === dayStart(b).getTime(); }
function daysDiff(iso) { return Math.round((dayStart(new Date(iso)) - dayStart(new Date())) / 86400000); }
function timeAgo(iso) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.round(diff / 60000);
  if (m < 1) return 'только что';
  if (m < 60) return m + ' мин назад';
  const h = Math.round(m / 60);
  if (h < 24) return h + ' ч назад';
  const d = Math.round(h / 24);
  if (d === 1) return 'вчера';
  if (d < 7) return d + ' ' + plural(d, 'день', 'дня', 'дней') + ' назад';
  return fmtDate(iso);
}
function untilText(iso) {
  const diff = new Date(iso).getTime() - Date.now();
  if (diff <= 0) return 'занятие завершилось';
  const mins = Math.round(diff / 60000);
  if (mins < 60) return 'через ' + mins + ' мин';
  const h = Math.floor(mins / 60), m = mins % 60;
  if (h < 24) return 'через ' + h + ' ч' + (m ? ' ' + m + ' мин' : '');
  const d = Math.round(h / 24);
  return 'через ' + d + ' ' + plural(d, 'день', 'дня', 'дней');
}
function dayLabel(iso) {
  const diff = daysDiff(iso);
  if (diff === 0) return 'Сегодня';
  if (diff === 1) return 'Завтра';
  if (diff === -1) return 'Вчера';
  return fmtDate(iso);
}
function toLocalInput(d) {
  const x = new Date(d);
  return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate()) + 'T' + pad(x.getHours()) + ':' + pad(x.getMinutes());
}
function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Доброй ночи';
  if (h < 12) return 'Доброе утро';
  if (h < 18) return 'Добрый день';
  return 'Добрый вечер';
}
function domainOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return url; }
}
function downloadText(filename, text) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
function toast(msg, type) {
  const el = document.createElement('div');
  el.className = 'toast' + (type === 'err' ? ' err' : '');
  el.innerHTML = icon(type === 'err' ? 'alert' : 'check') + '<span>' + esc(msg) + '</span>';
  toastRoot.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .25s'; }, 3200);
  setTimeout(() => el.remove(), 3500);
}

/* ================= Иконки ================= */
const ICONS = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
  book: '<path d="M4 19.5V5.5A2.5 2.5 0 0 1 6.5 3H20v18H6.5A2.5 2.5 0 0 0 4 23"/><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>',
  tasks: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="m8 12 2.5 2.5L16 9"/>',
  play: '<path d="M8 5.5v13l11-6.5-11-6.5Z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/>',
  card: '<rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M2.5 10h19M6 15h4"/>',
  users: '<path d="M16 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20"/><circle cx="9.5" cy="7.5" r="3.5"/><path d="M21 20v-1.5a4 4 0 0 0-3-3.87"/><path d="M15.5 4.13a3.5 3.5 0 0 1 0 6.74"/>',
  bell: '<path d="M18 8a6 6 0 1 0-12 0c0 6-2.5 7-2.5 7h17S18 14 18 8Z"/><path d="M10.3 20a2 2 0 0 0 3.4 0"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  upload: '<path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  arrowLeft: '<path d="M19 12H5M11 18l-6-6 6-6"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  file: '<path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7Z"/><path d="M14 2v5h5"/><path d="M9 13h6M9 17h4"/>',
  link: '<path d="M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1"/>',
  video: '<rect x="2.5" y="6" width="13" height="12" rx="2.5"/><path d="m15.5 10 5-3v10l-5-3"/>',
  note: '<path d="M4 4h16v12l-4 4H4Z"/><path d="M20 16h-4v4"/><path d="M8 8h8M8 12h5"/>',
  download: '<path d="M12 4v12"/><path d="m7 11 5 5 5-5"/><path d="M4 20h16"/>',
  check: '<path d="m4 12.5 5 5L20 6.5"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5v.01"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  trash: '<path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13"/><path d="M10 11v5M14 11v5"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
  shield: '<path d="m12 3 7 3v5c0 4.6-3 8.1-7 10-4-1.9-7-5.4-7-10V6l7-3Z"/><path d="m9 12 2 2 4-4"/>',
  send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 6.7"/><path d="M20 4v7h-7"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  external: '<path d="M14 4h6v6"/><path d="M20 4 10 14"/><path d="M20 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h5"/>',
  graduation: '<path d="m2 8 10-4 10 4-10 4L2 8Z"/><path d="M6 10v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5"/><path d="M22 8v6"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4"/>',
  bookOpen: '<path d="M12 6.5C10.5 5 8.5 4 5 4v15c3.5 0 5.5 1 7 2.5 1.5-1.5 3.5-2.5 7-2.5V4c-3.5 0-5.5 1-7 2.5Z"/><path d="M12 6.5v15"/>',
  moon: '<path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
};
function icon(name, cls) {
  return '<svg' + (cls ? ' class="' + cls + '"' : '') + ' viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
}

/* ================= Данные приложения ================= */
function iso(days, h, m) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  if (h != null) d.setHours(h, m || 0, 0, 0);
  return d.toISOString();
}
function nextAt(h, m) {
  const d = new Date();
  d.setHours(h, m, 0, 0);
  if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1);
  return d.toISOString();
}
function seedData() {
  return {
    version: 2,
    users: [], courses: [], enrollments: [], materials: [], assignments: [],
    submissions: [], lessons: [], payments: [], notifications: [],
  };
}

const PLANS = [
  { id: 'p4', lessons: 4, price: 6400, name: 'Старт', note: '4 занятия · 1 месяц', feats: ['4 индивидуальных занятия', 'Проверка домашних работ', 'Доступ к записям'] },
  { id: 'p8', lessons: 8, price: 12000, name: 'Оптимум', popular: true, note: '8 занятий · 2 месяца', feats: ['8 занятий', 'Проверка с комментариями', 'Все материалы курса', 'Записи уроков'] },
  { id: 'p12', lessons: 12, price: 16800, name: 'Марафон', note: '12 занятий · 3 месяца', feats: ['12 занятий', 'Приоритетная проверка', 'Разбор пробных вариантов', 'Записи и конспекты'] },
];

/* ================= Хранилище ================= */
let storageOK = true;
let storageWarned = false;
function loadDB() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) { storageOK = false; }
  const seeded = seedData();
  try { localStorage.setItem(DB_KEY, JSON.stringify(seeded)); } catch (e) { storageOK = false; }
  return seeded;
}
let db = loadDB();
function saveDB() {
  try { localStorage.setItem(DB_KEY, JSON.stringify(db)); }
  catch (e) { storageOK = false; }
}
let memorySession = null;

function readStoredSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s || !s.access_token || !s.user || !s.user.id) return null;
    return s;
  } catch (e) { return null; }
}
function getSession() { return memorySession || readStoredSession(); }
function storeSession(session) {
  memorySession = session;
  try { localStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch (e) {}
}
function clearSession() {
  memorySession = null;
  try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
}

const USER_COLORS = ['#1b4f8a', '#1f5f5b', '#8a5a2b', '#5b4a8a', '#7a3e3e', '#2f6b7a'];

const TEACHING_SUBJECTS = ['Математика','Алгебра','Геометрия','Русский язык','Литература','Английский язык','Другой иностранный язык','Информатика','Физика','Химия','Биология','История','Обществознание','География','Начальная школа'];
function cleanSubject(value) {
  return String(value || '').trim().replace(/\s+/g,' ').slice(0,80);
}
function subjectOf(user) {
  return cleanSubject(user && user.teachingSubject);
}
function teacherSubjectFields(id, current, registration) {
  const subject = cleanSubject(current);
  const known = TEACHING_SUBJECTS.includes(subject);
  return '<div class="field" data-subject-panel' + (registration ? ' hidden' : '') + '>' +
    '<label class="label" for="' + id + '">Предмет преподавания</label>' +
    '<select class="select" id="' + id + '" name="subject" data-subject-select' + (registration ? ' disabled' : ' required') + '>' +
    '<option value="">Выберите предмет</option>' +
    TEACHING_SUBJECTS.map((item) => '<option' + (item === subject ? ' selected' : '') + '>' + esc(item) + '</option>').join('') +
    '<option value="__other__"' + (subject && !known ? ' selected' : '') + '>Другой предмет</option></select>' +
    '<div class="field" data-subject-custom' + (subject && !known ? '' : ' hidden') + '>' +
    '<label class="label" for="' + id + 'Other">Название предмета</label>' +
    '<input class="input" id="' + id + 'Other" name="subjectOther" maxlength="80" placeholder="Например, польский язык" value="' +
    (subject && !known ? esc(subject) : '') + '"' + (subject && !known ? ' required' : ' disabled') + '></div></div>';
}
function readTeachingSubject(fd) {
  const selected = String(fd.get('subject') || '');
  if (selected === '__other__') return cleanSubject(fd.get('subjectOther'));
  return TEACHING_SUBJECTS.includes(selected) ? selected : '';
}
function syncSubjectFields(form) {
  const panel = form.querySelector('[data-subject-panel]');
  if (!panel) return;
  const show = form.dataset.form !== 'register' || new FormData(form).get('role') === 'teacher';
  const select = panel.querySelector('[data-subject-select]');
  const extra = panel.querySelector('[data-subject-custom]');
  panel.hidden = !show;
  select.disabled = !show;
  select.required = show;
  extra.hidden = !show || select.value !== '__other__';
  extra.querySelector('input').disabled = extra.hidden;
  extra.querySelector('input').required = !extra.hidden;
}

function safeLessonUrl(value) {
  try {
    const url = new URL(String(value || '').trim());
    if (url.protocol !== 'https:' || url.username || url.password) return '';
    return url.href;
  } catch (e) { return ''; }
}
function zoomMeetingUrl(value) {
  const href = safeLessonUrl(value);
  if (!href) return '';
  const url = new URL(href);
  const host = url.hostname.toLowerCase();
  if (url.port || !['zoom.us','zoom.com','zoomgov.com'].some(domain => host === domain || host.endsWith('.' + domain))) return '';
  return /^\/(?:j|my|wc\/join|meeting\/register|webinar\/register)\/[^/]/i.test(url.pathname) ? href : '';
}
function visibleLesson(id, user) {
  if (!user) return null;
  const lesson = db.lessons.find((item) => item.id === id);
  return lesson && coursesFor(user).some((course) => course.id === lesson.courseId) ? lesson : null;
}
function teacherLesson(id, user) {
  return user && user.role === 'teacher' ? visibleLesson(id, user) : null;
}

function ensureLocalProfile(authUser) {
  if (!authUser || !authUser.id) return null;
  const meta = authUser.user_metadata || {};
  const email = String(authUser.email || '').toLowerCase();
  const role = 'student';
  const teachingSubject = cleanSubject(meta.teaching_subject);
  let u = db.users.find((x) => x.id === authUser.id);
  if (!u) {
    u = {
      id: authUser.id,
      role: role,
      name: String(meta.name || email.split('@')[0] || 'Пользователь'),
      email: email,
      color: USER_COLORS[db.users.length % USER_COLORS.length],
      grade: '',
      teachingSubject: teachingSubject,
      isAdmin: false,
      isOwner: false,
      createdAt: new Date().toISOString(),
    };
    db.users.push(u);
    saveDB();
  } else {
    let changed = false;
    if (meta.name && u.name !== meta.name) { u.name = String(meta.name); changed = true; }
    if (email && u.email !== email) { u.email = email; changed = true; }
    if (teachingSubject && u.teachingSubject !== teachingSubject) { u.teachingSubject = teachingSubject; changed = true; }
    if (changed) saveDB();
  }
  return u;
}

function currentUser() {
  const s = getSession();
  if (!s || !s.user) return null;
  return db.users.find((u) => u.id === s.user.id) || ensureLocalProfile(s.user);
}

const authAttempts = {};
function authBlocked(email) {
  const a = authAttempts[email];
  return !!(a && a.until && a.until > Date.now());
}
function noteAuthFailure(email) {
  const now = Date.now();
  const a = authAttempts[email] && authAttempts[email].until > now ? authAttempts[email] : { count: 0, until: 0 };
  a.count += 1;
  if (a.count >= 5) { a.until = now + 60000; a.count = 0; }
  authAttempts[email] = a;
}
function noteAuthSuccess(email) { delete authAttempts[email]; }

async function authRequest(path, options) {
  options = options || {};
  const headers = { 'Content-Type': 'application/json', 'apikey': SUPABASE_ANON_KEY };
  if (options.auth) {
    const s = getSession();
    if (s && s.access_token) headers.Authorization = 'Bearer ' + s.access_token;
  }
  const controller = new AbortController();
  const timer = setTimeout(function () { controller.abort(); }, AUTH_TIMEOUT_MS);
  try {
    const res = await a67IOSRequest(SUPABASE_URL + path, {
      method: options.method || 'POST',
      headers: headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
    let data = null;
    try { data = await res.json(); } catch (e) {}
    if (!res.ok) {
      const err = new Error((data && (data.msg || data.error_description || data.message || data.error)) || 'Ошибка авторизации');
      err.status = res.status;
      err.code = (data && (data.error_code || data.code)) || '';
      throw err;
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

function sessionFromAuth(data, fallbackUser) {
  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Date.now() + ((data.expires_in || 3600) * 1000),
    user: data.user || fallbackUser,
  };
}

async function restoreAuthSession() {
  const s = getSession();
  if (!s) return false;
  if (s.expires_at && s.expires_at > Date.now() + 60000) {
    ensureLocalProfile(s.user);
    const profile = await syncRemoteProfile();
    if (!profile) { clearSession(); return false; }
    await initRealtime();
    await initRemoteData();
    return true;
  }
  if (!s.refresh_token) { clearSession(); return false; }
  try {
    const data = await authRequest('/auth/v1/token?grant_type=refresh_token', { body: { refresh_token: s.refresh_token } });
    storeSession(sessionFromAuth(data, s.user));
    ensureLocalProfile(data.user || s.user);
    const profile = await syncRemoteProfile();
    if (!profile) { clearSession(); return false; }
    await initRealtime();
    await initRemoteData();
    return true;
  } catch (e) {
    clearSession();
    return false;
  }
}

async function signOutRemote() {
  const s = getSession();
  if (!s) return;
  try { await authRequest('/auth/v1/logout', { auth: true, body: {} }); } catch (e) {}
}

/* ================= Профили, роли, администрация ================= */
const supabaseClient = (window.supabase && window.supabase.createClient)
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } })
  : null;

const remote = {
  profile: null,
  roleRequest: undefined,
  admin: null,
  announcements: [],
  pendingRequests: [],
  realtime: null,
};

function isAdmin(user) { return !!(user && (user.isAdmin || user.isOwner)); }

function resolveLoginEmail(value) {
  const v = String(value || '').trim();
  return v.toLowerCase() === OWNER_LOGIN ? OWNER_EMAIL : v.toLowerCase();
}

async function restRequest(path, options) {
  options = options || {};
  const s = getSession();
  const headers = { 'apikey': SUPABASE_ANON_KEY, 'Content-Type': 'application/json' };
  if (s && s.access_token) headers.Authorization = 'Bearer ' + s.access_token;
  if (options.prefer) headers.Prefer = options.prefer;
  const controller = new AbortController();
  const timer = setTimeout(function () { controller.abort(); }, AUTH_TIMEOUT_MS);
  try {
    const res = await a67IOSRequest(SUPABASE_URL + '/rest/v1/' + path, {
      method: options.method || 'GET',
      headers: headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
    let data = null;
    const text = await res.text();
    if (text) { try { data = JSON.parse(text); } catch (e) { data = null; } }
    if (!res.ok) {
      const err = new Error((data && (data.message || data.details || data.hint)) || 'Ошибка запроса данных');
      err.status = res.status;
      err.code = (data && data.code) || '';
      throw err;
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

function applyRemoteProfile(p) {
  if (!p || !p.id) return null;
  let u = db.users.find((x) => x.id === p.id);
  if (!u) {
    u = { id: p.id, email: p.email || '', name: p.name || 'Пользователь', role: 'student', color: USER_COLORS[db.users.length % USER_COLORS.length], grade: '', isAdmin: false, isOwner: false };
    db.users.push(u);
  }
  u.email = p.email || u.email;
  u.name = p.name || u.name;
  u.role = p.role === 'teacher' ? 'teacher' : 'student';
  u.isAdmin = !!p.is_admin;
  u.isOwner = !!p.is_owner;
  remote.profile = p;
  saveDB();
  return u;
}

async function syncRemoteProfile() {
  const s = getSession();
  if (!s || !s.user) return null;
  try {
    let rows = await restRequest('a67_profiles?id=eq.' + encodeURIComponent(s.user.id) + '&select=*');
    if (!rows || !rows.length) {
      const meta = s.user.user_metadata || {};
      const name = String(meta.name || (s.user.email || '').split('@')[0] || 'Пользователь');
      await restRequest('a67_profiles', {
        method: 'POST',
        prefer: 'return=representation',
        body: { id: s.user.id, email: s.user.email || '', name: name, role: 'student' },
      });
      rows = await restRequest('a67_profiles?id=eq.' + encodeURIComponent(s.user.id) + '&select=*');
    }
    return applyRemoteProfile(rows && rows[0]);
  } catch (e) {
    return null;
  }
}

async function fetchMyRoleRequest() {
  const s = getSession();
  if (!s || !s.user) return null;
  try {
    const rows = await restRequest('a67_role_requests?user_id=eq.' + encodeURIComponent(s.user.id) + '&select=*');
    remote.roleRequest = rows && rows[0] ? rows[0] : null;
    return remote.roleRequest;
  } catch (e) {
    remote.roleRequest = null;
    return null;
  }
}

async function fetchAnnouncements() {
  if (!getSession()) return [];
  try {
    const rows = await restRequest('a67_announcements?select=*&order=created_at.desc&limit=30');
    remote.announcements = rows || [];
    return remote.announcements;
  } catch (e) { return remote.announcements; }
}

async function fetchPendingRequests() {
  if (!getSession()) return [];
  try {
    const rows = await restRequest('a67_role_requests?status=eq.pending&select=*&order=created_at.asc');
    remote.pendingRequests = rows || [];
    return remote.pendingRequests;
  } catch (e) { return remote.pendingRequests; }
}

async function fetchAdminData() {
  const results = await Promise.all([
    restRequest('a67_role_requests?select=*&order=created_at.desc'),
    restRequest('a67_profiles?select=*&order=created_at.desc'),
    restRequest('a67_announcements?select=*&order=created_at.desc&limit=30'),
  ]);
  remote.admin = { requests: results[0] || [], profiles: results[1] || [], announcements: results[2] || [] };
  remote.pendingRequests = remote.admin.requests.filter((r) => r.status === 'pending');
  remote.announcements = remote.admin.announcements;
  return remote.admin;
}

async function initRemoteData() {
  const user = currentUser();
  await Promise.all([
    fetchAnnouncements(),
    isAdmin(user) ? fetchAdminData() : Promise.resolve([]),
  ]);
  if (typeof refreshNotifs === 'function') refreshNotifs(false);
}

function destroyRealtime() {
  if (remote.realtime && supabaseClient) {
    try { supabaseClient.removeChannel(remote.realtime); } catch (e) {}
  }
  remote.realtime = null;
}

async function initRealtime() {
  if (!supabaseClient) return;
  destroyRealtime();
  const s = getSession();
  if (!s || !s.access_token) return;
  try { await supabaseClient.realtime.setAuth(s.access_token); } catch (e) {}
  const channel = supabaseClient.channel('a67_updates_' + s.user.id)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'a67_role_requests' }, function (payload) { handleRealtime('request', payload); })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'a67_profiles' }, function (payload) { handleRealtime('profile', payload); })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'a67_announcements' }, function (payload) { handleRealtime('announcement', payload); })
    .subscribe();
  remote.realtime = channel;
}

function handleRealtime(kind, payload) {
  const user = currentUser();
  if (!user) return;
  if (kind === 'announcement') {
    fetchAnnouncements().then(function () {
      if (typeof refreshNotifs === 'function') refreshNotifs(false);
      toast('Новое сообщение администрации');
    });
    return;
  }
  if (kind === 'profile' && payload && payload.new && payload.new.id === user.id) {
    applyRemoteProfile(payload.new);
    if (typeof render === 'function') render();
    return;
  }
  if (kind === 'request') {
    const mine = payload && payload.new && payload.new.user_id === user.id;
    if (mine) {
      fetchMyRoleRequest().then(function () {
        if (currentPath() === '/role-request' && typeof repaint === 'function') repaint();
      });
    }
    if (isAdmin(user)) {
      fetchAdminData().then(function () {
        if (typeof refreshNotifs === 'function') refreshNotifs(false);
        if (currentPath() === '/admin' && typeof repaint === 'function') repaint();
        if (payload && payload.eventType === 'INSERT' && typeof toast === 'function') toast('Новая заявка на роль преподавателя');
      });
    }
  }
}
function userById(id) { return db.users.find((u) => u.id === id); }
function courseById(id) { return db.courses.find((c) => c.id === id); }
function makeJoinCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 30; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) code += alphabet[Math.floor(Math.random() * alphabet.length)];
    if (!db.courses.some((c) => c.joinCode === code)) return code;
  }
  return 'C' + Date.now().toString(36).slice(-5).toUpperCase();
}
function enrollmentOf(studentId, courseId) { return db.enrollments.find((e) => e.studentId === studentId && e.courseId === courseId); }
function enrollmentsFor(studentId) { return db.enrollments.filter((e) => e.studentId === studentId); }
function coursesFor(user) {
  if (user.role === 'teacher') return db.courses.filter((c) => c.teacherId === user.id);
  return enrollmentsFor(user.id).map((e) => courseById(e.courseId)).filter(Boolean);
}
function materialsOf(courseId) { return db.materials.filter((m) => m.courseId === courseId).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)); }
function assignmentsOf(courseId) { return db.assignments.filter((a) => a.courseId === courseId).sort((a, b) => new Date(a.due) - new Date(b.due)); }
function assignmentById(id) { return db.assignments.find((a) => a.id === id); }
function submissionOf(assignmentId, studentId) { return db.submissions.find((s) => s.assignmentId === assignmentId && s.studentId === studentId); }
function submissionById(id) { return db.submissions.find((s) => s.id === id); }
function lessonsOf(courseId) { return db.lessons.filter((l) => l.courseId === courseId); }
function studentsOfTeacher(teacherId) {
  const courseIds = db.courses.filter((c) => c.teacherId === teacherId).map((c) => c.id);
  const ids = [...new Set(db.enrollments.filter((e) => courseIds.includes(e.courseId)).map((e) => e.studentId))];
  return ids.map(userById).filter(Boolean);
}
function teacherSubmissions(teacherId) {
  const courseIds = db.courses.filter((c) => c.teacherId === teacherId).map((c) => c.id);
  return db.submissions.filter((s) => {
    const a = assignmentById(s.assignmentId);
    return a && courseIds.includes(a.courseId);
  });
}
function nextLessonFor(user) {
  const courses = coursesFor(user).map((c) => c.id);
  const now = Date.now();
  return db.lessons
    .filter((l) => courses.includes(l.courseId) && new Date(l.start).getTime() > now)
    .sort((a, b) => new Date(a.start) - new Date(b.start))[0] || null;
}
function avgPercent(studentId, courseId) {
  const list = db.submissions.filter((s) => {
    if (s.studentId !== studentId || s.status !== 'checked') return false;
    const a = assignmentById(s.assignmentId);
    return a && (!courseId || a.courseId === courseId);
  });
  if (!list.length) return null;
  const sum = list.reduce((acc, s) => {
    const a = assignmentById(s.assignmentId);
    return acc + (a ? s.score / a.maxScore : 0);
  }, 0);
  return Math.round((sum / list.length) * 100);
}
function dueInfo(isoStr, done) {
  if (done) return { text: 'Проверено', cls: 'ok' };
  const diff = daysDiff(isoStr);
  if (diff < 0) return { text: 'Просрочено · ' + fmtDate(isoStr), cls: 'overdue' };
  if (diff === 0) return { text: 'Сегодня, ' + fmtTime(isoStr), cls: 'soon' };
  if (diff === 1) return { text: 'Завтра, ' + fmtTime(isoStr), cls: 'soon' };
  return { text: 'до ' + fmtDate(isoStr), cls: '' };
}
function addNotification(userId, text, href, kind) {
  db.notifications.unshift({ id: uid('n'), userId, text, href: href || '#/dashboard', kind: kind || 'info', createdAt: new Date().toISOString(), read: false });
}

/* ================= Роутинг ================= */
function currentPath() {
  const h = location.hash.replace(/^#/, '');
  return h || '/dashboard';
}
function titleFor(path) {
  if (path.indexOf('/course/') === 0) {
    const c = courseById(path.split('/')[2]);
    return c ? c.title : 'Курс';
  }
  const map = {
    '/dashboard': 'Обзор', '/courses': 'Курсы', '/homework': 'Домашние задания',
    '/board': 'Доска (демо)', '/online-lessons': 'Онлайн-уроки',
    '/videos': 'Записи уроков', '/schedule': 'Расписание', '/billing': 'Абонемент',
    '/review': 'Проверка работ', '/students': 'Обучающиеся', '/admin': 'Администрирование', '/role-request': 'Заявка на роль',
  };
  return map[path] || 'Обзор';
}
function viewFor(user, path) {
  if (path.indexOf('/course/') === 0) return viewCourse(user, path.split('/')[2]);
  switch (path) {
    case '/board': return boardView();
    case '/courses': return viewCourses(user);
    case '/homework': return viewHomework(user);
    case '/videos': return viewVideos(user);
    case '/schedule': return viewSchedule(user);
    case '/online-lessons': return viewOnlineLessons(user);
    case '/billing': return viewBilling(user);
    case '/review': return viewReview(user);
    case '/students': return viewStudents(user);
    case '/admin': return viewAdmin(user);
    case '/role-request': return viewRoleRequest(user);
    default: return viewDashboard(user);
  }
}
function normalizePath(user, path) {
  const studentOnly = ['/homework', '/videos', '/billing'];
  const teacherOnly = ['/review', '/students', '/online-lessons'];
  if (user.role === 'teacher' && studentOnly.includes(path)) return '/dashboard';
  if (user.role === 'student' && teacherOnly.includes(path)) return '/dashboard';
  if (path === '/admin' && !isAdmin(user)) return '/dashboard';
  return path;
}

/* ================= Доска (демо) ================= */
const snowBoard = { history: [], position: 0, width: 20 };

function boardView() {
  return '<div class="board-page"><div class="board-head">' +
    '<h1 class="page-title">Доска (демо)</h1>' +
    '<p class="page-sub">Рисуйте на снегу мышью или пальцем.</p></div>' +
    '<section class="snow-board" aria-label="Рисование на снегу">' +
      '<div class="snow-toolbar">' +
        '<label class="snow-size" for="snowWidth">Толщина <span class="snow-slider" style="--p:' + ((snowBoard.width - 8) / 32) + '">' +
          '<input id="snowWidth" type="range" min="8" max="40" value="' + snowBoard.width + '">' +
          '<span class="snow-slider-track" aria-hidden="true"><span class="snow-slider-fill"></span><span class="snow-slider-thumb"></span></span></span>' +
          '<span id="snowWidthValue" class="snow-width-value" aria-hidden="true">' + snowBoard.width + '</span></label>' +
        '<div class="snow-actions">' +
          '<button class="btn" type="button" id="snowUndo">' + icon('arrowLeft') + ' Отменить</button>' +
          '<button class="btn" type="button" id="snowRedo">' + icon('arrowRight') + ' Повторить</button>' +
          '<button class="btn" type="button" id="snowClear">' + icon('trash') + ' Очистить</button>' +
        '</div>' +
      '</div>' +
      '<div class="snow-board-frame"><div class="snow-surface" id="snowSurface" role="img" aria-label="Снег для рисования">' +
        '<canvas width="910" height="670" aria-hidden="true"></canvas>' +
        '<canvas width="910" height="670" aria-hidden="true"></canvas>' +
      '</div></div>' +
    '</section></div>';
}

function preferencesButton(extra = '') {
  return '<button type="button" class="icon-btn prefs-button ' + extra + '" data-act="preferences" aria-label="Настройки" title="Настройки">' +
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2" fill="var(--surface)"/><circle cx="15" cy="12" r="2" fill="var(--surface)"/><circle cx="10" cy="18" r="2" fill="var(--surface)"/></svg></button>';
}
function guestBoardView() {
  const dark = currentTheme() === 'dark';
  return '<div class="board-guest"><header class="board-guest-bar">' +
    '<a class="board-brand" href="#/dashboard"><span class="page-brand-badge"><img class="page-brand-image" src="' + PAGE_LOGO_SRC + '" alt="Академия 67"></span></a>' +
    '<div class="board-guest-actions">' + preferencesButton() + '<button type="button" class="icon-btn theme-btn" data-act="theme-toggle" aria-label="' +
    (dark ? 'Включить светлую тему' : 'Включить тёмную тему') + '">' + icon(dark ? 'sun' : 'moon') + '</button>' +
    '<a class="btn" href="#/login" data-act="board-signin">Войти</a></div></header>' +
    '<main id="view" tabindex="-1">' + boardView() + '</main></div>';
}

function snowNoise(x, y) {
  let seed = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  seed = Math.imul(seed ^ (seed >>> 13), 1274126177);
  return ((seed ^ (seed >>> 16)) >>> 0) / 4294967295;
}

function snowSmooth(min, max, value) {
  const t = Math.max(0, Math.min(1, (value - min) / (max - min)));
  return t * t * (3 - 2 * t);
}

function snowClumps(x, y) {
  const left = Math.floor(x / 6);
  const top = Math.floor(y / 6);
  const u = snowSmooth(0, 6, x - left * 6);
  const v = snowSmooth(0, 6, y - top * 6);
  return (snowNoise(left, top) * (1 - u) + snowNoise(left + 1, top) * u) * (1 - v) +
    (snowNoise(left, top + 1) * (1 - u) + snowNoise(left + 1, top + 1) * u) * v;
}

class SnowTrace {
  constructor(canvas, width) {
    this.width = canvas.width;
    this.height = canvas.height;
    this.radius = width / 2;
    this.distance = new Float32Array(this.width * this.height).fill(Infinity);
    this.light = new Float32Array(this.distance.length);
    this.previous = null;
    this.dirty = null;
  }

  add(point) {
    const from = this.previous || point;
    const count = Math.max(1, Math.ceil(Math.hypot(point.x - from.x, point.y - from.y) / (this.radius * 2)));
    let start = from;
    for (let i = 1; i <= count; i++) {
      const end = { x: from.x + (point.x - from.x) * i / count, y: from.y + (point.y - from.y) * i / count };
      this.segment(start, end);
      start = end;
    }
    this.previous = point;
  }

  segment(start, end) {
    const reach = this.radius * 1.75 + 2;
    const left = Math.max(0, Math.floor(Math.min(start.x, end.x) - reach));
    const right = Math.min(this.width, Math.ceil(Math.max(start.x, end.x) + reach));
    const top = Math.max(0, Math.floor(Math.min(start.y, end.y) - reach));
    const bottom = Math.min(this.height, Math.ceil(Math.max(start.y, end.y) + reach));
    if (left >= right || top >= bottom) return;

    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const lengthSq = dx * dx + dy * dy || 1;
    let changed = false;
    for (let y = top; y < bottom; y++) {
      for (let x = left; x < right; x++) {
        const t = Math.max(0, Math.min(1, ((x + .5 - start.x) * dx + (y + .5 - start.y) * dy) / lengthSq));
        const offsetX = x + .5 - start.x - t * dx;
        const offsetY = y + .5 - start.y - t * dy;
        const square = offsetX * offsetX + offsetY * offsetY;
        const pixel = y * this.width + x;
        if (square >= this.distance[pixel] || square > reach * reach) continue;
        this.distance[pixel] = square;
        this.light[pixel] = offsetX * .91 + offsetY * .42;
        changed = true;
      }
    }
    if (!changed) return;
    const dirty = this.dirty;
    this.dirty = dirty
      ? { left: Math.min(left, dirty.left), right: Math.max(right, dirty.right), top: Math.min(top, dirty.top), bottom: Math.max(bottom, dirty.bottom) }
      : { left, right, top, bottom };
  }

  paint(context, occupied, reserve = false) {
    if (!this.dirty) return;
    const { left, right, top, bottom } = this.dirty;
    const image = context.createImageData(right - left, bottom - top);
    const shade = image.data;
    let out = 0;
    for (let y = top; y < bottom; y++) {
      for (let x = left; x < right; x++, out += 4) {
        const index = y * this.width + x;
        if (occupied[index]) continue;
        const distance = Math.sqrt(this.distance[index]);
        if (distance > this.radius * 1.75) continue;
        const grain = snowNoise(x, y);
        const clumps = snowClumps(x, y);
        const edge = distance / this.radius + (clumps - .5) * .52 + (grain - .5) * .13;
        const facingLight = snowSmooth(-.55, .78, this.light[index] / (distance + .6));
        const groove = 1 - snowSmooth(.25, 1.11, edge);
        const bank = snowSmooth(.49, .88, edge) * (1 - snowSmooth(.93, 1.52, edge));
        const flakes = snowSmooth(.74, .99, grain) * snowSmooth(.36, .76, clumps) *
          snowSmooth(.72, 1.11, edge) * (1 - snowSmooth(1.17, 1.65, edge));

        // The channel is shaded, with a loose snow bank catching light on one side.
        const shadow = groove * (.42 - .20 * facingLight) * (.72 + .34 * clumps + .12 * grain) +
          bank * (.085 - .075 * facingLight);
        const highlight = bank * (.038 + .38 * facingLight) * (.40 + .59 * clumps + .16 * grain) + flakes * .34;
        const alpha = shadow + highlight;
        if (alpha < .005) continue;
        const light = highlight / alpha;
        shade[out] = 87 + light * 164;
        shade[out + 1] = 83 + light * 164;
        shade[out + 2] = 73 + light * 165;
        shade[out + 3] = alpha * 255;
        if (reserve) occupied[index] = 1;
      }
    }
    context.putImageData(image, left, top);
    this.dirty = null;
  }
}

function mountBoard() {
  const surface = document.getElementById('snowSurface');
  surface.prepend(document.getElementById('snowPhoto').content.cloneNode(true));
  const [canvas, previewCanvas] = surface.querySelectorAll('canvas');
  const ink = canvas.getContext('2d');
  const preview = previewCanvas.getContext('2d');
  const scratchCanvas = document.createElement('canvas');
  scratchCanvas.width = canvas.width;
  scratchCanvas.height = canvas.height;
  const scratch = scratchCanvas.getContext('2d');
  const occupied = new Uint8Array(canvas.width * canvas.height);
  const width = document.getElementById('snowWidth');
  const undo = document.getElementById('snowUndo');
  const redo = document.getElementById('snowRedo');
  const clear = document.getElementById('snowClear');
  let active = null;
  let frame = 0;
  let widthFrame = 0;
  let widthFrom = snowBoard.width;
  let widthStart = performance.now() - 190;
  const widthLabel = document.getElementById('snowWidthValue');
  const slider = width.closest('.snow-slider');
  function brushWidth(now) {
    if (!a67Prefs.motion()) return snowBoard.width;
    const t = Math.max(0, Math.min(1, (now - widthStart) / 190));
    return widthFrom + (snowBoard.width - widthFrom) * (1 - (1 - t) ** 3);
  }
  function paintWidth(now) {
    widthFrame = 0;
    if (!surface.isConnected) return;
    const size = brushWidth(now);
    slider.style.setProperty('--p', (size - 8) / 32);
    widthLabel.textContent = Math.round(size);
    if (a67Prefs.motion() && now - widthStart < 190) widthFrame = requestAnimationFrame(paintWidth);
  }

  function updateTools() {
    undo.disabled = snowBoard.position === 0;
    redo.disabled = snowBoard.position === snowBoard.history.length;
    clear.disabled = !snowBoard.history[snowBoard.position - 1];
  }
  function redraw() {
    cancelStroke();
    const history = snowBoard.history.slice(0, snowBoard.position);
    ink.clearRect(0, 0, canvas.width, canvas.height);
    occupied.fill(0);
    history.slice(history.lastIndexOf(null) + 1).forEach(function (stroke) {
      const trace = new SnowTrace(canvas, stroke.width);
      stroke.points.forEach((point) => trace.add(point));
      scratch.clearRect(0, 0, canvas.width, canvas.height);
      trace.paint(scratch, occupied, true);
      ink.drawImage(scratchCanvas, 0, 0);
    });
    updateTools();
  }
  function commit(stroke) {
    snowBoard.history.splice(snowBoard.position);
    snowBoard.history.push(stroke);
    snowBoard.position++;
    if (stroke) updateTools();
    else redraw();
  }
  function drawPreview() {
    frame = 0;
    if (active) active.trace.paint(preview, occupied);
  }
  function addPoint(event) {
    const rect = surface.getBoundingClientRect();
    const point = {
      x: (event.clientX - rect.left) * canvas.width / rect.width,
      y: (event.clientY - rect.top) * canvas.height / rect.height,
    };
    active.stroke.points.push(point);
    active.trace.add(point);
  }

  surface.addEventListener('pointerdown', function (event) {
    if (active || event.button !== 0) return;
    finishInkTransition();
    surface.setPointerCapture(event.pointerId);
    const size = brushWidth(performance.now());
    active = {
      pointerId: event.pointerId,
      stroke: { width: size, points: [] },
      trace: new SnowTrace(canvas, size),
    };
    addPoint(event);
    drawPreview();
  });
  surface.addEventListener('pointermove', function (event) {
    if (!active || active.pointerId !== event.pointerId) return;
    addPoint(event);
    if (!frame) frame = requestAnimationFrame(drawPreview);
  });
  function finishStroke(event) {
    if (!active || active.pointerId !== event.pointerId) return;
    if (event.type === 'pointerup') addPoint(event);
    if (frame) cancelAnimationFrame(frame);
    drawPreview();
    const stroke = active.stroke;
    const pixels = preview.getImageData(0, 0, canvas.width, canvas.height).data;
    let hasFreshSnow = false;
    for (let i = 0; i < occupied.length; i++) {
      if (pixels[i * 4 + 3] === 0) continue;
      occupied[i] = 1;
      hasFreshSnow = true;
    }
    if (hasFreshSnow) ink.drawImage(previewCanvas, 0, 0);
    cancelStroke();
    if (hasFreshSnow) commit(stroke);
  }
  function cancelStroke() {
    if (!active) return;
    active = null;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    preview.clearRect(0, 0, canvas.width, canvas.height);
  }
  surface.addEventListener('pointerup', finishStroke);
  surface.addEventListener('pointercancel', finishStroke);
  surface.addEventListener('lostpointercapture', finishStroke);
  width.addEventListener('input', () => {
    const now = performance.now();
    widthFrom = brushWidth(now);
    snowBoard.width = Number(width.value);
    widthStart = now;
    if (widthFrame) cancelAnimationFrame(widthFrame);
    paintWidth(now);
  });
  // Blend only the drawing layers. The photo and controls never rerender.
  let blendCanvas, blendContext, previousCanvas, previousContext;
  let transitionFrame = 0;
  let isBlending = false;
  function finishInkTransition() {
    if (transitionFrame) cancelAnimationFrame(transitionFrame);
    transitionFrame = 0;
    if (!isBlending) return;
    isBlending = false;
    canvas.style.visibility = '';
    blendCanvas.hidden = true;
  }
  function changeDrawing(change) {
    if (!a67Prefs.motion()) {
      finishInkTransition();
      change();
      return;
    }
    if (!blendCanvas) {
      blendCanvas = document.createElement('canvas');
      previousCanvas = document.createElement('canvas');
      for (const layer of [blendCanvas, previousCanvas]) {
        layer.width = canvas.width;
        layer.height = canvas.height;
      }
      blendContext = blendCanvas.getContext('2d');
      previousContext = previousCanvas.getContext('2d');
      blendCanvas.hidden = true;
      blendCanvas.setAttribute('aria-hidden', 'true');
      blendCanvas.dataset.snowTransition = '';
      surface.append(blendCanvas);
    }
    if (!blendContext || !previousContext) { change(); return; }
    // A rapid second click starts from exactly what is visible at that moment.
    previousContext.clearRect(0, 0, canvas.width, canvas.height);
    previousContext.drawImage(isBlending ? blendCanvas : canvas, 0, 0);
    if (transitionFrame) cancelAnimationFrame(transitionFrame);
    change();
    isBlending = true;
    canvas.style.visibility = 'hidden';
    blendCanvas.hidden = false;

    function blend(progress) {
      blendContext.clearRect(0, 0, canvas.width, canvas.height);
      blendContext.save();
      blendContext.globalAlpha = 1 - progress;
      blendContext.drawImage(previousCanvas, 0, 0);
      // Premultiplied interpolation: identical pixels keep the same opacity.
      blendContext.globalCompositeOperation = 'lighter';
      blendContext.globalAlpha = progress;
      blendContext.drawImage(canvas, 0, 0);
      blendContext.restore();
    }
    blend(0);
    const start = performance.now();
    function step(now) {
      if (!surface.isConnected || !a67Prefs.motion() || now - start >= 270) {
        finishInkTransition();
        return;
      }
      const t = Math.max(0, (now - start) / 270);
      blend(t * t * (3 - 2 * t));
      transitionFrame = requestAnimationFrame(step);
    }
    transitionFrame = requestAnimationFrame(step);
  }
  undo.addEventListener('click', () => changeDrawing(() => { snowBoard.position--; redraw(); }));
  redo.addEventListener('click', () => changeDrawing(() => { snowBoard.position++; redraw(); }));
  clear.addEventListener('click', () => changeDrawing(() => commit(null)));
  redraw();
}

let lastRenderedPath = null;
function render() {
  const user = currentUser();
  if (!user) {
    lastRenderedPath = null;
    if (currentPath() === '/board') {
      app.innerHTML = guestBoardView();
      mountBoard();
      document.title = titleFor('/board') + ' · Академия 67';
      window.scrollTo(0, 0);
      return;
    }
    app.innerHTML = loginView();
    document.title = 'Вход · Академия 67';
    return;
  }
  const path = normalizePath(user, currentPath());
  const animate = lastRenderedPath !== path;
  lastRenderedPath = path;
  app.innerHTML = shellHTML(user, path);
  const view = document.getElementById('view');
  view.innerHTML = viewFor(user, path);
  if (path === '/board') mountBoard();
  if (animate) view.classList.add('view-enter');
  document.title = titleFor(path) + ' · Академия 67';
  window.scrollTo(0, 0);
  if (!storageOK && !storageWarned) {
    storageWarned = true;
    toast('Браузер запретил локальное хранилище: изменения не сохранятся после перезагрузки.', 'err');
  }
}
function repaint() {
  const user = currentUser();
  if (!user) { render(); return; }
  const path = normalizePath(user, currentPath());
  const view = document.getElementById('view');
  if (!view) { render(); return; }
  view.innerHTML = viewFor(user, path);
  if (path === '/board') mountBoard();
}

/* ================= Каркас ================= */
function navItemsFor(user) {
  const adminItem = isAdmin(user) ? [{ href: '#/admin', label: 'Администрирование', icon: 'shield', badge: remote.pendingRequests.length }] : [];
  const boardItem = { href: '#/board', label: 'Доска (демо)', icon: 'note' };
  if (user.role === 'teacher') {
    const toCheck = teacherSubmissions(user.id).filter((s) => s.status === 'submitted').length;
    return [
      { href: '#/dashboard', label: 'Обзор', icon: 'grid' },
      { href: '#/courses', label: 'Курсы', icon: 'book' },
      { href: '#/review', label: 'Проверка работ', icon: 'tasks', badge: toCheck },
      { href: '#/students', label: 'Обучающиеся', icon: 'users' },
      { href: '#/schedule', label: 'Расписание', icon: 'calendar' },
      { href: '#/online-lessons', label: 'Онлайн-уроки', icon: 'play' },
      boardItem,
    ].concat(adminItem);
  }
  const pending = db.assignments.filter((a) => {
    if (!enrollmentOf(user.id, a.courseId)) return false;
    return !submissionOf(a.id, user.id);
  }).length;
  return [
    { href: '#/dashboard', label: 'Обзор', icon: 'grid' },
    { href: '#/courses', label: 'Мои курсы', icon: 'book' },
    { href: '#/homework', label: 'Домашние задания', icon: 'tasks', badge: pending },
    { href: '#/videos', label: 'Записи уроков', icon: 'play' },
    { href: '#/schedule', label: 'Расписание', icon: 'calendar' },
    { href: '#/billing', label: 'Абонемент', icon: 'card' },
    boardItem,
  ].concat(adminItem);
}
function shellHTML(user, path) {
  const items = navItemsFor(user);
  const theme = currentTheme();
  const nav = items.map((it) => {
    const active = path === it.href.replace('#', '') || (path.indexOf('/course/') === 0 && it.href === '#/courses');
    return '<a class="nav-item' + (active ? ' active' : '') + '" href="' + it.href + '" data-act="nav-close">' +
      icon(it.icon) + '<span>' + esc(it.label) + '</span>' +
      (it.badge ? '<span class="nav-badge">' + it.badge + '</span>' : '') +
      '</a>';
  }).join('');
  const unread = db.notifications.filter((n) => n.userId === user.id && !n.read).length + (isAdmin(user) ? remote.pendingRequests.length : 0);
  return '' +
    '<div class="scrim" id="scrim" data-act="nav-close"></div>' +
    '<div class="app-shell">' +
      '<aside class="sidebar" id="sidebar">' +
        '<div class="brand">' +
          '<span class="page-brand-badge"><img class="page-brand-image" src="' + PAGE_LOGO_SRC + '" alt="Академия 67 — образовательная платформа"></span>' +
          '<button class="icon-btn sidebar-close" data-act="nav-close" aria-label="Закрыть меню">' + icon('x') + '</button>' +
        '</div>' +
        '<nav class="nav" aria-label="Основная навигация">' + nav + '</nav>' +
        '<div class="sidebar-foot">' +
          '<div class="user-mini">' +
            '<span class="avatar" style="background:' + user.color + '">' + initials(user.name) + '</span>' +
            '<div style="min-width:0"><div class="u-name">' + esc(user.name) + '</div><div class="u-role">' + (user.isOwner ? 'Владелец' : user.isAdmin ? 'Администратор' : user.role === 'teacher' ? 'Преподаватель' : 'Обучающийся' + (user.grade ? ' · ' + esc(user.grade) : '')) + '</div></div>' +
            '<button class="icon-btn side-logout" data-act="logout" title="Выйти" aria-label="Выйти из аккаунта">' + icon('logout') + '</button>' +
          '</div>' +
        '</div>' +
      '</aside>' +
      '<div class="content">' +
        '<header class="topbar">' +
          '<button class="icon-btn burger" data-act="nav-open" aria-label="Открыть меню">' + icon('menu') + '</button>' +
          '<div class="topbar-left"><span class="topbar-title"><span class="topbar-crumb">Академия 67 /</span> ' + esc(titleFor(path)) + '</span></div>' +
          '<div class="topbar-actions">' + preferencesButton() +
            '<button class="icon-btn theme-btn" data-act="theme-toggle" aria-label="' + (theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему') + '" title="' + (theme === 'dark' ? 'Светлая тема' : 'Тёмная тема') + '">' + icon(theme === 'dark' ? 'sun' : 'moon') + '</button>' +
            '<div class="notif-wrap">' +
              '<button class="icon-btn" data-act="notif-toggle" aria-label="Уведомления" aria-expanded="false" id="notifBtn">' + icon('bell') + (unread ? '<span class="dot"></span>' : '') + '</button>' +
              notifMenuHTML(user) +
            '</div>' +
            '<span class="avatar sm" style="background:' + user.color + '" title="' + esc(user.name) + '">' + initials(user.name) + '</span>' +
          '</div>' +
        '</header>' +
        '<main class="view' + (path === '/dashboard' ? ' view-dashboard' : '') + '" id="view" tabindex="-1"></main>' +
      '</div>' +
    '</div>';
}
function notifMenuHTML(user) {
  const list = db.notifications.filter((n) => n.userId === user.id).slice(0, 8);
  const system = [];
  if (isAdmin(user)) {
    remote.pendingRequests.slice(0, 4).forEach(function (r) {
      system.push('<a class="notif-item unread" href="#/admin" style="text-decoration:none;color:inherit"><span class="n-dot"></span><div><div class="n-text">Заявка на роль преподавателя: ' + esc(r.name || r.email) + '</div><div class="n-time">' + timeAgo(r.created_at) + '</div></div></a>');
    });
  }
  remote.announcements.slice(0, 3).forEach(function (a) {
    system.push('<div class="notif-item read"><span class="n-dot"></span><div><div class="n-text"><b>Сообщение администрации.</b> ' + esc(a.title || '') + ' ' + esc(String(a.body || '').slice(0, 90)) + '</div><div class="n-time">' + timeAgo(a.created_at) + '</div></div></div>');
  });
  const local = list.map((n) =>
    '<div class="notif-item ' + (n.read ? 'read' : 'unread') + '" data-act="notif-open" data-id="' + n.id + '" data-href="' + esc(n.href) + '">' +
      '<span class="n-dot"></span><div><div class="n-text">' + esc(n.text) + '</div><div class="n-time">' + timeAgo(n.createdAt) + '</div></div>' +
    '</div>'
  );
  const rows = system.concat(local).join('') || '<div class="notif-empty">Новых уведомлений нет. Здесь отображаются оценки, материалы и напоминания о занятиях.</div>';
  return '<div class="notif-menu" id="notifMenu" hidden>' +
    '<div class="notif-head">Уведомления<button class="btn btn-ghost" data-act="notif-read-all">Прочитать все</button></div>' +
    '<div class="notif-list">' + rows + '</div></div>';
}

/* ================= Вход ================= */
function loginView() {
  const theme = currentTheme();
  const mode = ui.authMode || (db.users.length ? 'login' : 'register');
  const isRegister = mode === 'register';
  const tabs = '<div class="auth-tabs" role="tablist">' +
    '<button class="auth-tab' + (!isRegister ? ' active' : '') + '" type="button" role="tab" aria-selected="' + (!isRegister) + '" data-act="auth-mode" data-mode="login">Вход</button>' +
    '<button class="auth-tab' + (isRegister ? ' active' : '') + '" type="button" role="tab" aria-selected="' + isRegister + '" data-act="auth-mode" data-mode="register">Регистрация</button>' +
  '</div>';

  const loginForm = '<form data-form="login" novalidate>' +
    '<div class="field"><label class="label" for="loginEmail">Логин или адрес электронной почты</label><input class="input" id="loginEmail" name="email" type="text" autocomplete="username" placeholder="name@example.com" required></div>' +
    '<div class="field"><label class="label" for="loginPass">Пароль</label><input class="input" id="loginPass" name="password" type="password" autocomplete="current-password" placeholder="Введите пароль" required></div>' +
    '<button class="btn btn-primary btn-lg btn-block" type="submit">Войти в кабинет</button>' +
  '</form>' +
  '<p class="auth-foot">Код подтверждения для входа не нужен.</p>' +
  '<p class="auth-switch">Нет аккаунта? <button class="link-btn" type="button" data-act="auth-mode" data-mode="register">Создать аккаунт</button></p>';

  const registerForm = '<form data-form="register" novalidate>' +
    '<div class="field"><label class="label" for="regName">Имя и фамилия</label><input class="input" id="regName" name="name" type="text" autocomplete="name" placeholder="Например, Анна Смирнова" required></div>' +
    '<div class="field"><label class="label" for="regEmail">Адрес электронной почты</label><input class="input" id="regEmail" name="email" type="email" autocomplete="email" placeholder="name@example.com" required></div>' +
    '<div class="form-grid">' +
      '<div class="field"><label class="label" for="regPass">Пароль</label><input class="input" id="regPass" name="password" type="password" autocomplete="new-password" placeholder="Минимум 8 символов" required></div>' +
      '<div class="field"><label class="label" for="regPass2">Повторите пароль</label><input class="input" id="regPass2" name="password2" type="password" autocomplete="new-password" placeholder="Ещё раз" required></div>' +
    '</div>' +
    '<div class="field"><div class="label">Роль в системе</div><div class="role-choice">' +
      '<label class="role-option"><input type="radio" name="role" value="student" checked><span><b>Обучающийся</b><small>Курсы, задания и расписание</small></span></label>' +
      '<label class="role-option"><input type="radio" name="role" value="teacher"><span><b>Преподаватель</b><small>Создание курсов и проверка работ</small></span></label>' +
    '</div></div>' +
    teacherSubjectFields('registerSubject', '', true) +
    '<label class="consent"><input type="checkbox" name="consent" value="yes"><span>Согласен на обработку персональных данных</span></label>' +
    '<p class="auth-foot" style="margin:-2px 0 14px"><button class="link-btn" type="button" data-act="privacy">Политика обработки данных</button></p>' +
    '<button class="btn btn-primary btn-lg btn-block" type="submit">Создать аккаунт</button>' +
  '</form>' +
  '<p class="auth-foot">Пароль передаётся по защищённому соединению и хранится в виде криптографического хеша. Код подтверждения на почту не отправляется.</p>' +
  '<p class="auth-switch">Уже есть аккаунт? <button class="link-btn" type="button" data-act="auth-mode" data-mode="login">Войти</button></p>';

  return '<div class="auth">' +
    '<div class="auth-corner-logo page-brand-badge"><img class="page-brand-image" src="' + PAGE_LOGO_SRC + '" alt="Академия 67 — образовательная платформа"></div>' +
    '<div class="auth-tools">' + preferencesButton('auth-theme') +
    '<button class="auth-theme icon-btn" data-act="theme-toggle" aria-label="' + (theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему') + '" title="' + (theme === 'dark' ? 'Светлая тема' : 'Тёмная тема') + '">' + icon(theme === 'dark' ? 'sun' : 'moon') + '</button></div>' +
    '<section class="auth-art">' +
      '<svg class="auth-engraving" viewBox="0 0 410 310" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M37 73q76-32 160 19 75-49 167-27l9 155q-84-21-170 24-83-37-160-12zM197 92l6 152m-166-167-11 13 8 153q77-22 170 10 92-41 179-21l-9-154-10-10M54 105q57-18 126 8M56 126q59-17 126 10M57 147q61-17 125 11M59 169q63-15 124 12M61 191q58-13 123 12M219 110q55-31 125-24M220 131q57-30 126-24M221 153q58-30 126-24M223 174q59-29 127-24M224 197q58-29 127-24"/><path d="M68 73l6 157m158-153 9 149M43 235v6m329-17v8" stroke-dasharray="2 5"/><path d="M154 39l12 9m-6-12-3 15m121 219 19-4m-10-7 3 19M41 273l51-4m-37 12 23-2m252-239 27 3m-21-13 14 2"/><circle cx="314" cy="104" r="20" transform="rotate(-13 314 104)"/></svg>' +
      '<div class="auth-art-inner">' +
        '<div class="auth-editorial-label">Личный кабинет</div>' +
        '<h2 class="auth-quote">Всё для <em>учёбы.</em></h2>' +
        '<p class="auth-sub">Курсы, занятия и задания для учеников и преподавателей.</p>' +
        '<div class="auth-points">' +
          authPoint('bookOpen', 'Учебные материалы', 'Конспекты, ссылки и записи уроков.') +
          authPoint('tasks', 'Домашние работы', 'Сдавайте задания и читайте комментарии преподавателя.') +
          authPoint('calendar', 'Расписание и абонемент', 'Смотрите, когда следующий урок и сколько занятий осталось.') +
        '</div>' +
        '<div class="auth-art-foot">Академия 67</div>' +
      '</div>' +
    '</section>' +
    '<section class="auth-panel">' +
      '<div class="auth-stack">' +
        '<a class="auth-board-link" href="#/board"><span class="demo-link-icon">' + icon('note') + '</span>' +
          '<span class="demo-link-copy">Доска для рисования<small>Попробуйте порисовать на снегу без аккаунта</small></span>' + icon('arrowRight') + '</a>' +
        '<div class="auth-card">' +
          tabs +
          '<h1>' + (isRegister ? 'Создание аккаунта' : 'Вход в кабинет') + '</h1>' +
          '<p class="lead">' + (isRegister ? 'Заполните данные. Адрес электронной почты будет использоваться как логин.' : 'Введите адрес электронной почты и пароль.') + '</p>' +
          '<div id="loginError"></div>' +
          (isRegister ? registerForm : loginForm) +
        '</div>' +
      '</div>' +
    '</section>' +
  '</div>';
}
function authPoint(ico, title, sub) {
  return '<div class="auth-point"><span class="ap-ico">' + icon(ico) + '</span><div><div class="ap-t">' + esc(title) + '</div><div class="ap-s">' + esc(sub) + '</div></div></div>';
}
