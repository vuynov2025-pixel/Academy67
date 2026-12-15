'use strict';

/* ================= Навигация и действия ================= */
function go(path) {
  if (currentPath() === path) render();
  else location.hash = path;
}
function closeDrawer() {
  const sb = document.getElementById('sidebar');
  const sc = document.getElementById('scrim');
  if (sb) sb.classList.remove('open');
  if (sc) sc.classList.remove('show');
}
function showAuthError(msg) {
  const box = document.getElementById('loginError');
  if (box) box.innerHTML = '<div class="auth-alert">' + esc(msg) + '</div>';
}
function showLoginReaction(accepted) {
  if (!a67Prefs.motion() || !a67Prefs.effects()) return;
  const template = document.getElementById(accepted ? 'loginAcceptedPhoto' : 'loginRejectedPhoto');
  const photo = template.content.firstElementChild.cloneNode(true);
  const overlay = document.createElement('div');
  overlay.className = 'login-reaction';
  overlay.setAttribute('aria-hidden', 'true');
  overlay.style.setProperty('--reaction-photo', 'url("' + photo.src + '")');
  overlay.append(photo);
  overlay.addEventListener('animationend', () => overlay.remove(), { once: true });
  setTimeout(() => overlay.remove(), 1900);
  document.querySelector('.login-reaction')?.remove();
  document.body.append(overlay);
}
function setAuthBusy(form, busy, label) {
  const btn = form.querySelector('button[type="submit"]');
  if (!btn) return;
  if (busy) {
    if (!btn.dataset.label) btn.dataset.label = btn.textContent;
    btn.textContent = label || 'Подождите…';
    btn.disabled = true;
  } else {
    if (btn.dataset.label) btn.textContent = btn.dataset.label;
    btn.disabled = false;
  }
}
async function copyJoinCode(code) {
  try {
    await a67IOSCopy(code);
    toast('Код курса скопирован');
  } catch (e) {
    toast('Код курса: ' + code);
  }
}
function updateAdminNavBadge() {
  const link = document.querySelector('a.nav-item[href="#/admin"]');
  if (!link) return;
  const count = remote.pendingRequests.length;
  let badge = link.querySelector('.nav-badge');
  if (!count) { if (badge) badge.remove(); return; }
  if (!badge) { badge = document.createElement('span'); badge.className = 'nav-badge'; link.appendChild(badge); }
  badge.textContent = count;
}
function refreshNotifs(open) {
  const user = currentUser();
  const wrap = document.querySelector('.notif-wrap');
  if (!user || !wrap) return;
  const unread = db.notifications.filter((n) => n.userId === user.id && !n.read).length + (isAdmin(user) ? remote.pendingRequests.length : 0);
  wrap.innerHTML = '<button class="icon-btn" data-act="notif-toggle" aria-label="Уведомления" aria-expanded="' + (open ? 'true' : 'false') + '" id="notifBtn">' +
    icon('bell') + (unread ? '<span class="dot"></span>' : '') + '</button>' + notifMenuHTML(user);
  if (open) {
    const m = document.getElementById('notifMenu');
    if (m) m.hidden = false;
  }
  updateAdminNavBadge();
}
function handleFile(input) {
  const file = input.files && input.files[0];
  const box = document.getElementById('fileSelected');
  ui.selectedFile = null;
  if (!file) { if (box) { box.hidden = true; box.innerHTML = ''; } return; }
  const tooBig = file.size > 1.2 * 1024 * 1024;
  ui.selectedFile = { name: file.name, size: file.size, data: null };
  if (box) {
    box.hidden = false;
    box.innerHTML = icon('file') + '<span class="fs-name">' + esc(file.name) + '</span><span class="fs-size">' + fmtSize(file.size) + (tooBig ? ' · не будет сохранён в демонстрационной версии' : '') + '</span>';
  }
  if (tooBig) return;
  const reader = new FileReader();
  reader.onload = function () {
    ui.selectedFile = { name: file.name, size: file.size, data: reader.result };
  };
  reader.readAsDataURL(file);
}

document.addEventListener('click', async function (e) {
  if (e.target.closest('.skip-link')) {
    const view = document.getElementById('view');
    if (view) { e.preventDefault(); view.focus(); }
    return;
  }
  const backdrop = e.target.closest('[data-modal-backdrop]');
  if (backdrop && e.target === backdrop) { closeModal(); return; }

  const el = e.target.closest('[data-act]');
  if (!el) {
    const menu = document.getElementById('notifMenu');
    if (menu && !menu.hidden && !e.target.closest('.notif-wrap')) menu.hidden = true;
    return;
  }
  const act = el.dataset.act;
  const user = currentUser();

  if (act !== 'nav-open' && act !== 'nav-close') closeDrawer();

  switch (act) {
    case 'nav-open': {
      const sb = document.getElementById('sidebar');
      const sc = document.getElementById('scrim');
      if (sb) sb.classList.add('open');
      if (sc) sc.classList.add('show');
      break;
    }
    case 'nav-close': closeDrawer(); break;
    case 'modal-close': closeModal(); break;
    case 'confirm-yes': {
      const fn = ui.pendingConfirm;
      closeModal();
      if (fn) fn();
      break;
    }
    case 'logout':
      signOutRemote();
      clearSession();
      closeModal();
      lastRenderedPath = null;
      ui.authMode = 'login';
      location.hash = '';
      render();
      break;
    case 'auth-mode':
      ui.authMode = el.dataset.mode === 'register' ? 'register' : 'login';
      render();
      break;
    case 'board-signin':
      ui.authMode = 'login';
      break;
    case 'preferences':
      a67Prefs.open();
      break;
    case 'prefs-reset':
      a67Prefs.reset();
      break;
    case 'theme-toggle': {
      const next = currentTheme() === 'dark' ? 'light' : 'dark';
      if (a67Prefs.motion()) {
        document.documentElement.classList.add('theme-switching');
        window.setTimeout(() => document.documentElement.classList.remove('theme-switching'), 520);
      }
      a67Prefs.updateTheme(next);
      break;
    }

    case 'course-tab':
      ui.courseTab = el.dataset.tab;
      repaint();
      break;
    case 'week':
      ui.weekOffset = el.dataset.delta === '0' ? 0 : ui.weekOffset + Number(el.dataset.delta);
      repaint();
      break;
    case 'review-filter':
      ui.reviewCourse = el.dataset.course;
      repaint();
      break;
    case 'go-review':
      ui.reviewCourse = el.dataset.course;
      if (currentPath() === '/review') repaint();
      else go('/review');
      break;
    case 'billing-course':
      ui.billingCourse = el.dataset.id;
      repaint();
      break;
    case 'notif-toggle': {
      const menu = document.getElementById('notifMenu');
      if (!menu) break;
      const willOpen = menu.hidden;
      menu.hidden = !willOpen;
      el.setAttribute('aria-expanded', String(willOpen));
      break;
    }
    case 'notif-read-all':
      if (user) {
        db.notifications.forEach((n) => { if (n.userId === user.id) n.read = true; });
        saveDB();
      }
      refreshNotifs(true);
      break;
    case 'notif-open': {
      const n = db.notifications.find((x) => x.id === el.dataset.id);
      if (!n) break;
      n.read = true;
      saveDB();
      refreshNotifs(false);
      go(n.href.replace(/^#/, ''));
      break;
    }
    case 'material-open': openMaterialModal(el.dataset.id); break;
    case 'video-open': openVideoModal(el.dataset.id); break;
    case 'material-delete': {
      const m = db.materials.find((x) => x.id === el.dataset.id);
      if (!m) break;
      confirmAction('Удалить материал?', '«' + esc(m.title) + '» исчезнет из курса у всех обучающихся. Действие можно отменить только восстановлением демонстрационных данных.', 'Удалить', function () {
        db.materials = db.materials.filter((x) => x.id !== m.id);
        saveDB(); closeModal(); render(); toast('Материал удалён');
      });
      break;
    }
    case 'download-note': {
      const m = db.materials.find((x) => x.id === el.dataset.id);
      if (!m) break;
      const safe = m.title.replace(/[\\/:*?"<>|]+/g, '-').slice(0, 60);
      downloadText(safe + '.txt', m.title + '\n\n' + (m.description || '') + '\n\n' + (m.body || ''));
      toast('Конспект сохранён в загрузки');
      break;
    }
    case 'download-work': {
      const s = submissionById(el.dataset.id);
      if (s) downloadSubmission(s);
      break;
    }
    case 'assignment-open': openAssignmentModal(el.dataset.id); break;
    case 'review-open': openReviewModal(el.dataset.id); break;
    case 'student-open': openStudentModal(el.dataset.id); break;
    case 'add-material': openMaterialForm(el.dataset.course); break;
    case 'add-assignment': openAssignmentForm(el.dataset.course); break;
    case 'add-lesson': openLessonForm(el.dataset.online === '1'); break;
    case 'teaching-subject': openTeachingSubjectForm(user); break;
    case 'edit-zoom': openZoomForm(user, el.dataset.id); break;
    case 'copy-zoom': await copyZoomLink(user, el.dataset.id); break;
    case 'lesson-open': openLessonModal(el.dataset.id); break;
    case 'join': {
      const l = visibleLesson(el.dataset.id, user);
      const href = l && safeLessonUrl(l.joinUrl);
      if (href) window.open(href, '_blank', 'noopener,noreferrer');
      break;
    }
    case 'ics': {
      const l = visibleLesson(el.dataset.id, user);
      if (l) { downloadICS(l); toast('Файл календаря сохранён'); }
      break;
    }
    case 'pay-open': openPayModal(el.dataset.course, el.dataset.plan); break;
    case 'fake-play': toast('Демонстрационный плеер. В рабочей версии воспроизводится видео по ссылке YouTube, Rutube или MP4.'); break;
    case 'pay-done': closeModal(); go('/billing'); break;
    case 'create-course': openCourseForm(); break;
    case 'join-course': openJoinCourseForm(); break;
    case 'enroll-student': openEnrollStudentForm(el.dataset.course); break;
    case 'copy-join': copyJoinCode(el.dataset.code); break;
    case 'privacy': openPrivacyModal(); break;
    case 'admin-tab':
      ui.adminTab = el.dataset.tab;
      repaint();
      break;
    case 'admin-decide': {
      const me = currentUser();
      if (!isAdmin(me)) break;
      const id = el.dataset.id;
      const decision = el.dataset.decision === 'approved' ? 'approved' : 'rejected';
      const rq = (remote.admin && remote.admin.requests || []).find(function (x) { return x.id === id; });
      if (!rq) break;
      el.disabled = true;
      try {
        await restRequest('a67_role_requests?id=eq.' + encodeURIComponent(id), {
          method: 'PATCH', prefer: 'return=minimal',
          body: { status: decision, reviewed_at: new Date().toISOString(), reviewed_by: me.id },
        });
        if (decision === 'approved') {
          await restRequest('a67_profiles?id=eq.' + encodeURIComponent(rq.user_id), {
            method: 'PATCH', prefer: 'return=minimal', body: { role: 'teacher' },
          });
          const localTeacher = db.users.find(function (x) { return x.id === rq.user_id; });
          if (localTeacher) { localTeacher.role = 'teacher'; saveDB(); }
        }
        await fetchAdminData();
        if (currentPath() === '/admin') repaint();
        updateAdminNavBadge();
        refreshNotifs(false);
        toast(decision === 'approved' ? 'Заявка принята. Роль преподавателя назначена.' : 'Заявка отклонена.');
      } catch (err) {
        toast('Не удалось обработать заявку. ' + (err && err.message ? err.message : ''), 'err');
      }
      break;
    }
    case 'admin-toggle': {
      if (!isAdmin(currentUser())) break;
      const id = el.dataset.id;
      const makeAdmin = el.dataset.value === '1';
      try {
        await restRequest('a67_profiles?id=eq.' + encodeURIComponent(id), {
          method: 'PATCH', prefer: 'return=minimal', body: { is_admin: makeAdmin },
        });
        const localAdmin = db.users.find(function (x) { return x.id === id; });
        if (localAdmin) { localAdmin.isAdmin = makeAdmin; saveDB(); }
        await fetchAdminData();
        if (currentPath() === '/admin') repaint();
        toast(makeAdmin ? 'Права администратора назначены.' : 'Права администратора сняты.');
      } catch (err) {
        toast('Не удалось изменить права. ' + (err && err.message ? err.message : ''), 'err');
      }
      break;
    }
    case 'admin-role': {
      if (!isAdmin(currentUser())) break;
      const id = el.dataset.id;
      const role = el.dataset.role === 'teacher' ? 'teacher' : 'student';
      try {
        await restRequest('a67_profiles?id=eq.' + encodeURIComponent(id), {
          method: 'PATCH', prefer: 'return=minimal', body: { role: role },
        });
        const localRole = db.users.find(function (x) { return x.id === id; });
        if (localRole) { localRole.role = role; saveDB(); }
        await fetchAdminData();
        if (currentPath() === '/admin') repaint();
        toast(role === 'teacher' ? 'Назначена роль преподавателя.' : 'Назначена роль обучающегося.');
      } catch (err) {
        toast('Не удалось изменить роль. ' + (err && err.message ? err.message : ''), 'err');
      }
      break;
    }
    case 'refresh-role':
      await syncRemoteProfile();
      await fetchMyRoleRequest();
      render();
      toast('Статус обновлён');
      break;
    default: break;
  }
});

/* клавиатура: карточки и закрытие */
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') {
    if (modalRoot.innerHTML) { closeModal(); return; }
    const menu = document.getElementById('notifMenu');
    if (menu && !menu.hidden) { menu.hidden = true; return; }
    closeDrawer();
  }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-act][role="button"]')) {
    e.preventDefault();
    e.target.click();
  }
  if (e.key === 'Tab' && modalRoot.innerHTML) {
    const focusables = [...modalRoot.querySelectorAll('button, [href], input:not([type="hidden"]), select, textarea, [tabindex]:not([tabindex="-1"])')].filter(el => !el.disabled && el.getClientRects().length);
    if (!focusables.length) return;
    const first = focusables[0], last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});

/* ================= Отправка форм ================= */
document.addEventListener('submit', async function (e) {
  const form = e.target.closest('form[data-form]');
  if (!form) return;
  e.preventDefault();
  const kind = form.dataset.form;
  const user = currentUser();
  const authConfigured = SUPABASE_ANON_KEY && SUPABASE_ANON_KEY.indexOf('__') !== 0;

  if (kind === 'login') {
    const fd = new FormData(form);
    const email = resolveLoginEmail(fd.get('email'));
    const password = String(fd.get('password') || '');
    if (!email || !password) { showAuthError('Введите логин и пароль.'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { showAuthError('Укажите корректный логин или адрес электронной почты.'); return; }
    if (!authConfigured) { showAuthError('Сервис авторизации не настроен. Обратитесь к администратору платформы.'); return; }
    if (authBlocked(email)) { showAuthError('Слишком много неудачных попыток. Повторите вход через минуту.'); return; }
    setAuthBusy(form, true, 'Проверяем…');
    try {
      const data = await authRequest('/auth/v1/token?grant_type=password', { body: { email: email, password: password } });
      storeSession(sessionFromAuth(data));
      ensureLocalProfile(data.user);
      await syncRemoteProfile();
      initRealtime();
      await initRemoteData();
      noteAuthSuccess(email);
      lastRenderedPath = null;
      const rq = await fetchMyRoleRequest();
      showLoginReaction(true);
      if (rq && rq.status === 'pending') go('/role-request');
      else go('/dashboard');
    } catch (err) {
      if (err && (err.name === 'AbortError' || err instanceof TypeError)) {
        showAuthError('Не удалось связаться с сервисом авторизации. Проверьте подключение к интернету.');
      } else if (err && (err.status === 400 || err.status === 401)) {
        noteAuthFailure(email);
        showAuthError('Неверный адрес электронной почты или пароль.');
        if (!err.code || err.code === 'invalid_credentials') showLoginReaction(false);
      } else {
        showAuthError('Не удалось выполнить вход. ' + (err && err.message ? err.message : 'Повторите попытку.'));
      }
    } finally {
      setAuthBusy(form, false);
    }
    return;
  }

  if (kind === 'register') {
    const fd = new FormData(form);
    const name = String(fd.get('name') || '').trim();
    const email = String(fd.get('email') || '').trim().toLowerCase();
    const password = String(fd.get('password') || '');
    const password2 = String(fd.get('password2') || '');
    const role = fd.get('role') === 'teacher' ? 'teacher' : 'student';
    const teachingSubject = role === 'teacher' ? readTeachingSubject(fd) : '';
    if (role === 'teacher' && teachingSubject.length < 2) { showAuthError('Выберите предмет преподавания или введите его название.'); return; }
    if (name.length < 2) { showAuthError('Укажите имя и фамилию.'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { showAuthError('Укажите корректный адрес электронной почты.'); return; }
    if (password.length < 8) { showAuthError('Пароль должен содержать не менее 8 символов.'); return; }
    if (!/[A-Za-zА-Яа-я]/.test(password) || !/\d/.test(password)) { showAuthError('Пароль должен содержать буквы и цифры.'); return; }
    if (password !== password2) { showAuthError('Пароли не совпадают.'); return; }
    if (!fd.get('consent')) { showAuthError('Необходимо согласие на обработку персональных данных.'); return; }
    if (!authConfigured) { showAuthError('Сервис авторизации не настроен. Обратитесь к администратору платформы.'); return; }
    if (authBlocked(email)) { showAuthError('Слишком много попыток. Повторите через минуту.'); return; }
    setAuthBusy(form, true, 'Создаём аккаунт…');
    try {
      const data = await authRequest('/auth/v1/signup', { body: { email: email, password: password, data: { name: name, role: role, ...(teachingSubject ? { teaching_subject: teachingSubject } : {}) } } });
      if (!data || !data.access_token) {
        showAuthError('Аккаунт создан, но сервер запросил подтверждение почты. Для входа только по паролю администратор должен отключить подтверждение в настройках Supabase.');
        return;
      }
      storeSession(sessionFromAuth(data));
      ensureLocalProfile(data.user);
      await syncRemoteProfile();
      initRealtime();
      await initRemoteData();
      noteAuthSuccess(email);
      lastRenderedPath = null;
      if (role === 'teacher') {
        try {
          await restRequest('a67_role_requests', {
            method: 'POST',
            prefer: 'return=minimal',
            body: { user_id: data.user.id, email: email, name: name, status: 'pending' },
          });
        } catch (e) {}
        remote.roleRequest = undefined;
        toast('Заявка на роль преподавателя направлена владельцу платформы');
        go('/role-request');
      } else {
        toast('Аккаунт создан');
        go('/dashboard');
      }
    } catch (err) {
      const msg = String((err && err.message) || '').toLowerCase();
      if (msg.indexOf('already') > -1 || msg.indexOf('registered') > -1 || msg.indexOf('exists') > -1 || (err && err.code === 'user_already_exists')) {
        showAuthError('Аккаунт с такой почтой уже существует. Перейдите на вкладку «Вход».');
      } else if (err && (err.name === 'AbortError' || err instanceof TypeError)) {
        showAuthError('Не удалось связаться с сервисом авторизации. Проверьте подключение к интернету.');
      } else {
        showAuthError('Не удалось создать аккаунт. ' + (err && err.message ? err.message : 'Повторите попытку.'));
      }
    } finally {
      setAuthBusy(form, false);
    }
    return;
  }

  if (!user) return;

  if (kind === 'course') {
    if (user.role !== 'teacher') return;
    const fd = new FormData(form);
    const title = String(fd.get('title') || '').trim();
    let code = String(fd.get('code') || '').trim().toUpperCase();
    if (!code) code = title.replace(/[^A-Za-zА-Яа-я0-9]/g, '').slice(0, 3).toUpperCase() || 'КУР';
    const level = String(fd.get('level') || '').trim();
    const description = String(fd.get('description') || '').trim();
    const color = String(fd.get('color') || '#1b4f8a');
    if (title.length < 3) { formError(form, 'Укажите название курса.'); return; }
    if (!/^[A-Za-zА-Яа-я0-9]{2,6}$/.test(code)) { formError(form, 'Код курса — от 2 до 6 букв или цифр.'); return; }
    const course = {
      id: uid('c'), code: code, title: title, teacherId: user.id, color: color,
      level: level || 'без уровня', totalLessons: 12, teachingSubject: subjectOf(user),
      description: description || 'Описание курса будет добавлено позже.',
      joinCode: makeJoinCode(), createdAt: new Date().toISOString(),
    };
    db.courses.push(course);
    saveDB(); closeModal();
    ui.courseTab = 'materials';
    toast('Курс создан. Код для обучающихся: ' + course.joinCode);
    go('/course/' + course.id);
    return;
  }

  if (kind === 'join') {
    const fd = new FormData(form);
    const code = String(fd.get('joinCode') || '').trim().toUpperCase().replace(/\s+/g, '');
    if (code.length !== 6) { formError(form, 'Код курса состоит из шести символов.'); return; }
    const course = db.courses.find((x) => x.joinCode === code);
    if (!course) { formError(form, 'Курс с таким кодом не найден. Проверьте код у преподавателя.'); return; }
    if (enrollmentOf(user.id, course.id)) { formError(form, 'Вы уже записаны на этот курс.'); return; }
    db.enrollments.push({
      id: uid('e'), studentId: user.id, courseId: course.id,
      lessonsTotal: 0, lessonsLeft: 0, paidUntil: new Date().toISOString(),
      startedAt: new Date().toISOString(), planName: 'Не оформлен',
    });
    addNotification(course.teacherId, user.name + ' присоединился к курсу «' + course.title + '».', '#/course/' + course.id, 'info');
    saveDB(); closeModal();
    ui.courseTab = 'materials';
    toast('Вы записаны на курс');
    go('/course/' + course.id);
    return;
  }

  if (kind === 'enroll') {
    const fd = new FormData(form);
    const email = String(fd.get('email') || '').trim().toLowerCase();
    const course = courseById(form.dataset.course);
    if (!course || course.teacherId !== user.id) { formError(form, 'Курс не найден.'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { formError(form, 'Укажите корректный адрес электронной почты.'); return; }
    const student = db.users.find((x) => x.role === 'student' && x.email.toLowerCase() === email);
    if (!student) { formError(form, 'Аккаунт с такой почтой не найден. Обучающийся должен сначала зарегистрироваться на платформе.'); return; }
    if (enrollmentOf(student.id, course.id)) { formError(form, 'Этот обучающийся уже записан на курс.'); return; }
    db.enrollments.push({
      id: uid('e'), studentId: student.id, courseId: course.id,
      lessonsTotal: 0, lessonsLeft: 0, paidUntil: new Date().toISOString(),
      startedAt: new Date().toISOString(), planName: 'Не оформлен',
    });
    addNotification(student.id, 'Вы записаны на курс «' + course.title + '».', '#/course/' + course.id, 'info');
    saveDB(); closeModal(); repaint();
    toast('Обучающийся добавлен на курс');
    return;
  }

  if (kind === 'role-comment') {
    const user2 = currentUser();
    if (!user2) return;
    const comment = String(new FormData(form).get('comment') || '').trim();
    if (comment.length < 3) { formError(form, 'Добавьте комментарий к заявке.'); return; }
    try {
      const rows = await restRequest('a67_role_requests?user_id=eq.' + encodeURIComponent(user2.id) + '&comment=is.null', {
        method: 'PATCH', prefer: 'return=representation', body: { comment: comment },
      });
      if (!rows || !rows.length) {
        formError(form, 'Комментарий уже отправлен. Изменить его нельзя.');
        return;
      }
      await fetchMyRoleRequest();
      if (currentPath() === '/role-request') repaint();
      toast('Комментарий добавлен к заявке');
    } catch (err) {
      formError(form, 'Не удалось добавить комментарий. ' + (err && err.message ? err.message : ''));
    }
    return;
  }

  if (kind === 'broadcast') {
    const admin = currentUser();
    if (!isAdmin(admin)) return;
    const title = String(new FormData(form).get('title') || '').trim();
    const body = String(new FormData(form).get('body') || '').trim();
    if (body.length < 3) { formError(form, 'Введите текст сообщения.'); return; }
    try {
      await restRequest('a67_announcements', {
        method: 'POST', prefer: 'return=minimal',
        body: { title: title || null, body: body, author_id: admin.id },
      });
      await fetchAnnouncements();
      await fetchAdminData();
      ui.adminTab = 'messages';
      if (currentPath() === '/admin') repaint();
      refreshNotifs(false);
      toast('Сообщение отправлено всем пользователям');
    } catch (err) {
      formError(form, 'Не удалось отправить сообщение. ' + (err && err.message ? err.message : ''));
    }
    return;
  }

  if (kind === 'material') {
    const fd = new FormData(form);
    const title = String(fd.get('title') || '').trim();
    const type = String(fd.get('type') || 'note');
    const url = String(fd.get('url') || '').trim();
    if (!title) { formError(form, 'Укажите название материала.'); return; }
    if ((type === 'link' || type === 'pdf') && !url) { formError(form, 'Для этого типа нужна ссылка.'); return; }
    const courseId = String(fd.get('courseId'));
    db.materials.unshift({
      id: uid('m'), courseId: courseId, type: type, title: title,
      description: String(fd.get('description') || '').trim(),
      url: url, body: String(fd.get('body') || '').trim(),
      duration: String(fd.get('duration') || '').trim(),
      createdAt: new Date().toISOString(), authorId: user.id,
    });
    const course = courseById(courseId);
    db.enrollments.filter((en) => en.courseId === courseId).forEach((en) => {
      addNotification(en.studentId, 'Новый материал в курсе «' + course.title + '»: ' + title + '.', '#/course/' + courseId, 'material');
    });
    saveDB(); closeModal(); render(); toast('Материал опубликован');
    return;
  }

  if (kind === 'assignment') {
    const fd = new FormData(form);
    const title = String(fd.get('title') || '').trim();
    const dueRaw = String(fd.get('due') || '');
    const maxScore = Number(fd.get('maxScore') || 10);
    if (!title) { formError(form, 'Укажите название задания.'); return; }
    if (!dueRaw) { formError(form, 'Укажите дедлайн.'); return; }
    if (!maxScore || maxScore < 1) { formError(form, 'Максимум баллов должен быть больше нуля.'); return; }
    const courseId = String(fd.get('courseId'));
    const due = new Date(dueRaw);
    db.assignments.push({
      id: uid('a'), courseId: courseId, title: title,
      description: String(fd.get('description') || '').trim(),
      due: due.toISOString(), maxScore: Math.round(maxScore),
      createdAt: new Date().toISOString(), authorId: user.id,
    });
    const course = courseById(courseId);
    db.enrollments.filter((en) => en.courseId === courseId).forEach((en) => {
      addNotification(en.studentId, 'Новое задание по курсу «' + course.title + '»: ' + title + '.', '#/homework', 'assignment');
    });
    saveDB(); closeModal(); render(); toast('Задание создано');
    return;
  }

  if (kind === 'submit-hw') {
    const a = assignmentById(form.dataset.id);
    if (!a) return;
    const comment = String(form.comment ? form.comment.value : '').trim();
    const file = ui.selectedFile;
    if (!comment && !file) { formError(form, 'Добавьте комментарий или прикрепите файл.'); return; }
    let sub = submissionOf(a.id, user.id);
    if (sub) {
      sub.body = comment;
      sub.file = file;
      sub.submittedAt = new Date().toISOString();
      sub.status = 'submitted';
      delete sub.score; delete sub.feedback; delete sub.checkedAt;
    } else {
      sub = { id: uid('s'), assignmentId: a.id, studentId: user.id, status: 'submitted', body: comment, file: file, submittedAt: new Date().toISOString() };
      db.submissions.push(sub);
    }
    const course = courseById(a.courseId);
    addNotification(course.teacherId, user.name + ' направил(а) на проверку «' + a.title + '».', '#/review', 'submission');
    saveDB();
    ui.selectedFile = null;
    closeModal(); render(); toast('Работа направлена преподавателю');
    return;
  }

  if (kind === 'review') {
    const sub = submissionById(form.dataset.id);
    if (!sub) return;
    const a = assignmentById(sub.assignmentId);
    const scoreRaw = String(form.score.value || '').trim();
    const score = Number(scoreRaw);
    const feedback = String(form.feedback ? form.feedback.value : '').trim();
    if (scoreRaw === '' || !Number.isFinite(score) || score < 0 || score > a.maxScore) {
      formError(form, 'Поставьте балл от 0 до ' + a.maxScore + '.');
      return;
    }
    sub.status = 'checked';
    sub.score = Math.round(score);
    sub.feedback = feedback;
    sub.checkedAt = new Date().toISOString();
    addNotification(sub.studentId, 'Работа «' + a.title + '» проверена: ' + sub.score + ' из ' + a.maxScore + '.', '#/homework', 'grade');
    saveDB(); closeModal(); render(); toast('Оценка сохранена. Обучающийся получил уведомление.');
    return;
  }

  if (kind === 'teaching-subject') {
    if (user.role !== 'teacher') return;
    const subject = readTeachingSubject(new FormData(form));
    if (subject.length < 2) { formError(form, 'Укажите предмет преподавания.'); return; }
    const session = getSession();
    if (!session) return;
    const submit = document.querySelector('[form="teachingSubjectForm"][type="submit"]');
    if (submit) submit.disabled = true;
    try {
      const profile = await authRequest('/auth/v1/user', { auth: true, method: 'PUT', body: { data: { teaching_subject: subject } } });
      if (!profile || profile.id !== user.id || getSession()?.user.id !== user.id) throw new Error('Профиль недоступен');
      storeSession({ ...session, user: profile });
      ensureLocalProfile(profile);
      closeModal();
      repaint();
      toast('Предмет сохранён');
    } catch (e) {
      formError(form, 'Не удалось сохранить предмет в профиле. Попробуйте ещё раз.');
    } finally { if (submit) submit.disabled = false; }
    return;
  }

  if (kind === 'zoom-url') {
    const lesson = teacherLesson(form.dataset.id, user);
    if (!lesson) return;
    const url = zoomMeetingUrl(new FormData(form).get('joinUrl'));
    if (!url) { formError(form, 'Вставьте ссылку для подключения из приглашения Zoom.'); return; }
    lesson.joinUrl = url;
    saveDB(); closeModal(); repaint();
    toast('Ссылка Zoom сохранена');
    return;
  }

  if (kind === 'lesson') {
    const fd = new FormData(form);
    const title = String(fd.get('title') || '').trim();
    const startRaw = String(fd.get('start') || '');
    const courseId = String(fd.get('courseId'));
    if (user.role !== 'teacher' || !coursesFor(user).some((course) => course.id === courseId)) return;
    const zoomOnly = form.dataset.zoom === 'yes';
    const joinUrl = (zoomOnly ? zoomMeetingUrl : safeLessonUrl)(fd.get('joinUrl'));
    const starts = new Date(startRaw);
    const duration = Number(fd.get('duration') || 60);
    if (!title) { formError(form, 'Укажите тему занятия.'); return; }
    if (!startRaw || !Number.isFinite(starts.getTime())) { formError(form, 'Укажите дату и время.'); return; }
    if (!Number.isInteger(duration) || duration < 15 || duration > 240) { formError(form, 'Длительность — от 15 до 240 минут.'); return; }
    if (!joinUrl) { formError(form, zoomOnly ? 'Вставьте ссылку для подключения из приглашения Zoom.' : 'Добавьте ссылку на видеокомнату, начинающуюся с https://.'); return; }
    db.lessons.push({
      id: uid('l'), courseId: courseId, title: title,
      topic: String(fd.get('topic') || '').trim(),
      start: new Date(startRaw).toISOString(),
      durationMin: Math.max(15, Math.round(duration)),
      joinUrl: joinUrl, status: 'planned',
    });
    const course = courseById(courseId);
    db.enrollments.filter((en) => en.courseId === courseId).forEach((en) => {
      addNotification(en.studentId, 'Назначено занятие: ' + title + ' — ' + fmtDate(new Date(startRaw).toISOString()) + ' в ' + fmtTime(new Date(startRaw).toISOString()) + '.', '#/schedule', 'reminder');
    });
    saveDB(); closeModal(); repaint(); toast('Занятие назначено');
    return;
  }

  if (kind === 'pay') {
    const fd = new FormData(form);
    const courseId = String(fd.get('courseId') || form.dataset.course);
    const planId = String(fd.get('planId') || 'p8');
    if (!enrollmentOf(user.id, courseId) || !PLANS.some((plan) => plan.id === planId)) {
      formError(form, 'Проверьте выбранный курс и тариф.');
      return;
    }
    completePayment(courseId, planId);
    return;
  }
});

/* ================= Изменения полей ================= */
document.addEventListener('change', function (e) {
  if (e.target.matches('input[name="role"], [data-subject-select]') && e.target.form) syncSubjectFields(e.target.form);
  if (e.target.matches('[data-file-input]')) { handleFile(e.target); return; }
  if (e.target.name === 'planId') {
    const price = Number(e.target.dataset.price || 0);
    const amount = document.getElementById('payAmount');
    if (amount) amount.textContent = price.toLocaleString('ru-RU') + ' ₽';
  }
});

document.addEventListener('input', function (e) {
  const t = e.target;
  if (t.id === 'studentSearch') {
    const q = t.value.trim().toLowerCase();
    document.querySelectorAll('#studentsBody tr').forEach(function (tr) {
      tr.style.display = !q || (tr.dataset.search || '').indexOf(q) !== -1 ? '' : 'none';
    });
    return;
  }

});

window.addEventListener('hashchange', render);

/* ================= Старт ================= */
(async function init() {
  try { await restoreAuthSession(); } catch (e) {}
  render();
  window.__A67_APP_READY = true;
  document.dispatchEvent(new CustomEvent('a67:ready'));
})();
