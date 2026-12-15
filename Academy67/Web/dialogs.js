'use strict';

/* ================= Модальное окно ================= */
let dialogReturnFocus = null;
function openModal(opts) {
  if (!modalRoot.contains(document.activeElement)) dialogReturnFocus = document.activeElement;
  const size = opts.size ? ' ' + opts.size : '';
  modalRoot.innerHTML = '<div class="modal-backdrop" data-modal-backdrop="1">' +
    '<div class="modal' + size + '" role="dialog" aria-modal="true" aria-labelledby="modalTitle">' +
      '<div class="modal-head"><div style="min-width:0"><div class="modal-title" id="modalTitle">' + opts.title + '</div>' +
        (opts.sub ? '<div class="modal-sub">' + opts.sub + '</div>' : '') + '</div>' +
        '<button class="icon-btn modal-close" data-act="modal-close" aria-label="Закрыть окно">' + icon('x') + '</button></div>' +
      '<div class="modal-body">' + (opts.body || '') + '</div>' +
      (opts.foot ? '<div class="modal-foot">' + opts.foot + '</div>' : '') +
    '</div></div>';
  document.body.style.overflow = 'hidden';
  const target = modalRoot.querySelector('.modal-body input:not([type="hidden"]):not([type="radio"]), .modal-body textarea, .modal-body select') || modalRoot.querySelector('.modal-body button');
  setTimeout(function () { if (target) target.focus(); }, 40);
}
function closeModal() {
  modalRoot.innerHTML = '';
  document.body.style.overflow = '';
  ui.pendingConfirm = null;
  if (dialogReturnFocus?.isConnected) dialogReturnFocus.focus();
  dialogReturnFocus = null;
}
function confirmAction(title, text, label, fn) {
  ui.pendingConfirm = fn;
  openModal({
    title: esc(title),
    size: 'narrow',
    body: '<p class="muted" style="font-size:13.5px;line-height:1.55">' + text + '</p>',
    foot: '<button class="btn" data-act="modal-close">Отмена</button><button class="btn btn-danger" data-act="confirm-yes">' + esc(label) + '</button>',
  });
}
function formError(form, msg) {
  let box = form.querySelector('.form-error');
  if (!box) {
    box = document.createElement('div');
    box.className = 'form-error auth-alert';
    form.prepend(box);
  }
  box.textContent = msg;
  box.scrollIntoView({ block: 'nearest' });
}

/* ================= Материалы ================= */
function openMaterialModal(id) {
  const m = db.materials.find((x) => x.id === id);
  if (!m || !currentUser() || !coursesFor(currentUser()).some((c) => c.id === m.courseId)) return;
  if (m.type === 'video') return openVideoModal(id);
  const c = courseById(m.courseId);
  if (m.type === 'link' || m.type === 'pdf') {
    const href = safeLessonUrl(m.url);
    if (href) { window.open(href, '_blank', 'noopener,noreferrer'); return; }
    toast('Ссылка не указана', 'err');
    return;
  }
  openModal({
    title: esc(m.title),
    sub: esc(c.title) + ' · ' + fmtDate(m.createdAt) + ' · ' + (MAT_TYPES[m.type] || MAT_TYPES.note).label,
    size: 'wide',
    body: '<div class="note-body">' + esc(m.body || '') + '</div>' +
      '<div class="notice" style="margin-top:16px">' + icon('bookOpen') + '<span>Конспект можно скачать и хранить офлайн. В рабочей версии здесь будет PDF.</span></div>',
    foot: '<button class="btn" data-act="download-note" data-id="' + m.id + '">' + icon('download') + ' Скачать .txt</button>' +
      '<button class="btn btn-primary" data-act="modal-close">Закрыть</button>',
  });
}
function openVideoModal(id) {
  const m = db.materials.find((x) => x.id === id);
  if (!m || !currentUser() || !coursesFor(currentUser()).some((c) => c.id === m.courseId)) return;
  const c = courseById(m.courseId);
  openModal({
    title: esc(m.title),
    sub: esc(c.title) + (m.duration ? ' · ' + esc(m.duration) : ''),
    size: 'wide',
    body: playerHTML(m) +
      (m.description ? '<p class="small muted" style="margin-top:12px">' + esc(m.description) + '</p>' : '') +
      '<div class="notice" style="margin-top:14px">' + icon('play') + '<span>Демонстрационный плеер. При добавлении ссылки YouTube, Rutube или MP4 запись воспроизводится в этом окне.</span></div>',
    foot: '<button class="btn btn-primary" data-act="modal-close">Закрыть</button>',
  });
}
function playerHTML(m) {
  const url = safeLessonUrl(m.url);
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([\w-]{6,})/);
  if (yt) {
    return '<div class="player"><iframe class="embed-frame" src="https://www.youtube-nocookie.com/embed/' + yt[1] + '" title="' + esc(m.title) + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>';
  }
  const rt = url.match(/rutube\.ru\/(?:video|play\/embed)\/([a-f0-9]{32})/);
  if (rt) {
    return '<div class="player"><iframe class="embed-frame" src="https://rutube.ru/play/embed/' + rt[1] + '" title="' + esc(m.title) + '" allowfullscreen loading="lazy"></iframe></div>';
  }
  if (/\.(mp4|webm)(\?|$)/i.test(url)) {
    return '<div class="player"><video class="embed-frame" controls preload="metadata" src="' + esc(url) + '"></video></div>';
  }
  const c = courseById(m.courseId);
  return '<div class="player"><div class="player-stage" style="--c:' + c.color + '">' +
      '<div class="player-slide"><div class="pl-code">' + esc(c.code) + ' · запись урока</div>' +
        '<div class="pl-title">' + esc(m.title) + '</div>' +
        '<ul><li>Разбор темы и типичных ошибок</li><li>Примеры с экзаменационных вариантов</li><li>Что тренировать до следующего занятия</li></ul></div>' +
      '<div class="player-bar"><button class="player-mini" type="button" data-act="fake-play" aria-label="Воспроизвести (демонстрация)">' + icon('play') + '</button><span>00:00</span><div class="player-track"><span></span></div><span>' + esc(m.duration || '—') + '</span></div>' +
    '</div></div>';
  }

/* ================= Домашние задания ================= */
function openAssignmentModal(id) {
  const user = currentUser();
  const a = assignmentById(id);
  if (!a) return;
  const c = courseById(a.courseId);
  const sub = submissionOf(a.id, user.id);
  let block = '';
  if (sub && sub.status === 'checked') {
    block = '<div class="notice" style="background:var(--ok-soft);border-color:#c8e9d8;color:#10633f">' + icon('check') +
      '<span><b>Проверено.</b> ' + sub.score + ' из ' + a.maxScore + '. ' + (sub.feedback ? 'Комментарий: ' + esc(sub.feedback) : 'Без комментария.') + '</span></div>' +
      submissionBlock(sub);
  } else if (sub) {
    block = '<div class="notice warn">' + icon('clock') + '<span><b>На проверке.</b> Работа отправлена ' + timeAgo(sub.submittedAt) + '. Можно отправить новую версию до проверки.</span></div>' + submissionBlock(sub);
  }
  const form = (!sub || sub.status === 'submitted')
    ? '<form data-form="submit-hw" data-id="' + a.id + '" style="margin-top:16px">' +
        '<div class="field"><label class="label" for="hwComment">Комментарий к работе</label>' +
          '<textarea class="textarea" id="hwComment" name="comment" placeholder="Что сделали, где возникли сложности…">' + (sub ? esc(sub.body || '') : '') + '</textarea></div>' +
        '<label class="file-drop" for="hwFile"><input type="file" id="hwFile" data-file-input><div class="fd-title">' + icon('upload') + ' Прикрепить файл</div><div class="fd-sub">PDF, DOCX, изображение или архив. В демонстрационной версии — до 1,2 МБ.</div></label>' +
        '<div class="file-selected" id="fileSelected" hidden></div>' +
        '<div class="btn-row" style="margin-top:16px;justify-content:flex-end"><button class="btn" type="button" data-act="modal-close">Отмена</button><button class="btn btn-primary" type="submit">Отправить работу</button></div>' +
      '</form>'
    : '';
  openModal({
    title: esc(a.title),
    sub: esc(c.title) + ' · до ' + fmtDate(a.due) + ', ' + fmtTime(a.due) + ' · макс. ' + a.maxScore,
    size: 'wide',
    body: '<p style="font-size:13.5px;color:var(--ink-2);line-height:1.55">' + esc(a.description) + '</p>' + block + form,
    foot: sub && sub.status === 'checked' ? '<button class="btn btn-primary" data-act="modal-close">Закрыть</button>' : '',
  });
}
function submissionBlock(sub) {
  return '<div class="work-box" style="margin-top:12px"><div class="small muted" style="margin-bottom:6px">Отправлено ' + fmtDateTime(sub.submittedAt) + '</div>' +
    (sub.body ? esc(sub.body) : 'Без текстового комментария') +
    (sub.file ? '<div><button type="button" class="work-file" data-act="download-work" data-id="' + sub.id + '">' + icon('file') + esc(sub.file.name) + ' · ' + fmtSize(sub.file.size) + '</button></div>' : '') +
  '</div>';
}
function downloadSubmission(sub) {
  if (sub.file && sub.file.data) {
    const a = document.createElement('a');
    a.href = sub.file.data;
    a.download = sub.file.name;
    document.body.appendChild(a); a.click(); a.remove();
    return;
  }
  toast('В демонстрационной версии файл не сохранён. Прикрепите его повторно, чтобы проверить скачивание.', 'err');
}
function openSubmitModal(id) {
  const a = assignmentById(id);
  if (!a) return;
  ui.selectedFile = null;
  openModal({
    title: 'Сдать работу',
    sub: esc(a.title),
    body: '<form data-form="submit-hw" data-id="' + a.id + '">' +
      '<div class="field"><label class="label" for="hwComment2">Комментарий</label><textarea class="textarea" id="hwComment2" name="comment" placeholder="Коротко о работе"></textarea></div>' +
      '<label class="file-drop" for="hwFile2"><input type="file" id="hwFile2" data-file-input><div class="fd-title">Прикрепить файл</div><div class="fd-sub">До 1,2 МБ в демонстрационной версии</div></label>' +
      '<div class="file-selected" id="fileSelected" hidden></div>' +
      '<div class="btn-row" style="margin-top:16px;justify-content:flex-end"><button class="btn" type="button" data-act="modal-close">Отмена</button><button class="btn btn-primary" type="submit">Отправить</button></div>' +
    '</form>',
  });
}
function openReviewModal(id) {
  const s = submissionById(id);
  if (!s) return;
  const st = userById(s.studentId);
  const a = assignmentById(s.assignmentId);
  const c = courseById(a.courseId);
  const checked = s.status === 'checked';
  openModal({
    title: 'Работа: ' + esc(st.name),
    sub: esc(a.title) + ' · ' + esc(c.title) + ' · макс. ' + a.maxScore + ' ' + plural(a.maxScore, 'балл', 'балла', 'баллов'),
    size: 'wide',
    body: '<div style="display:flex;align-items:center;gap:10px;margin-bottom:12px"><span class="avatar" style="background:' + st.color + '">' + initials(st.name) + '</span><div><div style="font-weight:600">' + esc(st.name) + '</div><div class="small muted">сдано ' + fmtDateTime(s.submittedAt) + '</div></div></div>' +
      submissionBlock(s) +
      '<form id="reviewForm" data-form="review" data-id="' + s.id + '" style="margin-top:18px">' +
        '<div class="form-grid"><div class="field"><label class="label" for="revScore">Балл</label><div class="score-row"><input class="input" id="revScore" name="score" type="number" min="0" max="' + a.maxScore + '" step="1" value="' + (checked ? s.score : '') + '" placeholder="0" required><span class="score-of">из ' + a.maxScore + '</span></div></div>' +
        '<div class="field"><label class="label" for="revFeedback">Комментарий обучающемуся</label><textarea class="textarea" id="revFeedback" name="feedback" style="min-height:88px" placeholder="Что получилось, что исправить…">' + (checked ? esc(s.feedback || '') : '') + '</textarea></div></div>' +
        '<div class="notice">' + icon('bell') + '<span>После сохранения обучающийся получит уведомление и увидит оценку в личном кабинете.</span></div>' +
      '</form>',
    foot: '<button class="btn" data-act="modal-close">Отмена</button><button class="btn btn-primary" type="submit" form="reviewForm">' + (checked ? 'Сохранить изменения' : 'Сохранить оценку') + '</button>',
  });
}

/* ================= Онлайн-уроки ================= */
function viewOnlineLessons(user) {
  if (user.role !== 'teacher') return viewDashboard(user);
  const courses = coursesFor(user);
  const subject = subjectOf(user);
  const head = pageHead('Преподавателю', 'Онлайн-уроки',
    subject ? 'Ваш предмет: <strong>' + esc(subject) + '</strong>.' : 'Укажите предмет и добавляйте ссылки для занятий.',
    '<button class="btn" data-act="teaching-subject">' + (subject ? 'Изменить предмет' : 'Указать предмет') + '</button>' +
    (courses.length ? '<button class="btn btn-primary" data-act="add-lesson" data-online="1">' + icon('plus') + ' Новый урок Zoom</button>' : ''));
  const all = db.lessons.filter((lesson) => courses.some((course) => course.id === lesson.courseId));
  const now = new Date();
  const upcoming = all.filter((l) => new Date(l.start) >= now).sort((a,b) => new Date(a.start) - new Date(b.start));
  const past = all.filter((l) => new Date(l.start) < now).sort((a,b) => new Date(b.start) - new Date(a.start));
  function rows(list) {
    return list.map((l) => {
      const course = courseById(l.courseId);
      const zoom = zoomMeetingUrl(l.joinUrl);
      const courseSubject = cleanSubject(course.teachingSubject) || subject;
      return '<article class="card card-pad online-row"><div class="row-main"><div class="row-sub">' +
        esc(fmtDateTime(l.start)) + ' · ' + l.durationMin + ' мин</div><h2>' + esc(l.title) + '</h2>' +
        '<div class="row-sub">' + esc(course.title) + (courseSubject ? ' · ' + esc(courseSubject) : '') +
        ' <span class="badge ' + (zoom ? 'ok' : 'ghost') + '">' + (zoom ? 'Zoom добавлен' : 'Без ссылки Zoom') + '</span></div></div>' +
        '<div class="btn-row">' +
        (zoom ? '<button class="btn btn-sm" data-act="copy-zoom" data-id="' + esc(l.id) + '">Копировать ссылку</button>' : '') +
        '<button class="btn btn-sm btn-soft" data-act="edit-zoom" data-id="' + esc(l.id) + '">' +
        (zoom ? 'Заменить ссылку' : 'Добавить Zoom') + '</button></div></article>';
    }).join('');
  }
  const empty = !courses.length
    ? '<div class="card card-pad empty"><div class="e-title">Сначала создайте курс</div><div class="e-sub">Так ссылка будет привязана к предмету и конкретному уроку.</div><button class="btn btn-primary" data-act="create-course">Создать курс</button></div>'
    : '<div class="card card-pad empty"><div class="e-title">Ближайших уроков пока нет</div><div class="e-sub">Назначьте урок и вставьте готовую ссылку Zoom.</div></div>';
  return head + '<div class="notice online-note">' + icon('info') +
    '<span>Занятия и ссылки пока сохраняются на этом устройстве. Чтобы ученик открыл встречу на своём устройстве, отправьте ему скопированную ссылку.</span></div>' +
    '<div class="section-head"><h2 class="section-title">Предстоящие уроки</h2></div><div class="online-list">' + (upcoming.length ? rows(upcoming) : empty) + '</div>' +
    (past.length ? '<details style="margin-top:20px"><summary class="section-title">Прошедшие уроки (' + past.length + ')</summary><div class="online-list" style="margin-top:12px">' + rows(past) + '</div></details>' : '');
}
function openTeachingSubjectForm(user) {
  if (!user || user.role !== 'teacher') return;
  openModal({
    title: 'Предмет преподавания',
    sub: 'Предмет появится в разделе «Онлайн-уроки» и будет подставляться в новые курсы.',
    body: '<form id="teachingSubjectForm" data-form="teaching-subject" novalidate>' +
      teacherSubjectFields('teacherSubject', subjectOf(user), false) + '</form>',
    foot: '<button class="btn" data-act="modal-close">Отмена</button><button class="btn btn-primary" type="submit" form="teachingSubjectForm">Сохранить</button>',
  });
}
function openZoomForm(user, id) {
  const lesson = teacherLesson(id, user);
  if (!lesson) return;
  openModal({
    title: 'Ссылка Zoom',
    sub: esc(lesson.title) + ' · ' + fmtDateTime(lesson.start),
    body: '<form id="zoomUrlForm" data-form="zoom-url" data-id="' + esc(lesson.id) + '" novalidate>' +
      '<div class="field"><label class="label" for="zoomUrl">Ссылка для участников</label><input id="zoomUrl" class="input" type="url" name="joinUrl" value="' +
      esc(zoomMeetingUrl(lesson.joinUrl)) + '" placeholder="https://zoom.us/j/…" required><span class="hint">Вставьте ссылку из приглашения Zoom, не ссылку для запуска конференции.</span></div></form>',
    foot: '<button class="btn" data-act="modal-close">Отмена</button><button class="btn btn-primary" type="submit" form="zoomUrlForm">Сохранить ссылку</button>',
  });
}
async function copyZoomLink(user, id) {
  const lesson = teacherLesson(id, user);
  const url = lesson && zoomMeetingUrl(lesson.joinUrl);
  if (!url) return;
  try {
    await a67IOSCopy(url);
    toast('Ссылка Zoom скопирована');
  } catch (e) {
    openModal({
      title:'Скопируйте ссылку', sub:esc(lesson.title),
      body:'<div class="field"><label class="label" for="copyZoomUrl">Ссылка Zoom</label><input class="input" id="copyZoomUrl" readonly value="' + esc(url) + '"></div>',
      foot:'<button class="btn" data-act="modal-close">Готово</button>',
    });
    const field = document.getElementById('copyZoomUrl');
    field.focus();
    field.select();
  }
}

/* ================= Занятия ================= */
function openLessonModal(id) {
  const l = visibleLesson(id, currentUser());
  if (!l) return;
  const c = courseById(l.courseId);
  const users = db.enrollments.filter((e) => e.courseId === c.id).map((e) => userById(e.studentId));
  const past = new Date(l.start).getTime() < Date.now();
  openModal({
    title: esc(l.title),
    sub: esc(c.title) + ' · ' + fmtDateTime(l.start),
    body: '<div class="notice">' + icon('clock') + '<span><b>' + (past ? 'Занятие прошло' : untilText(l.start)) + '</b> · ' + l.durationMin + ' минут · ' + esc(c.code) + '</span></div>' +
      '<p style="margin-top:14px;font-size:13.5px;color:var(--ink-2)">' + esc(l.topic || '') + '</p>' +
      '<div class="field" style="margin-top:14px"><div class="label">Участники</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px">' + users.filter(Boolean).map((u) => '<span class="chip"><span class="avatar sm" style="width:20px;height:20px;font-size:9px;background:' + u.color + '">' + initials(u.name) + '</span>' + esc(u.name) + '</span>').join('') + '</div></div>' +
      '<div class="hint" style="margin-top:12px">Комната: ' + esc(safeLessonUrl(l.joinUrl) ? domainOf(l.joinUrl) : 'ссылка не добавлена') + '</div>',
    foot: '<button class="btn" data-act="ics" data-id="' + l.id + '">' + icon('calendar') + ' В календарь</button>' +
      (safeLessonUrl(l.joinUrl) ? '<button class="btn btn-primary" data-act="join" data-id="' + esc(l.id) + '">Подключиться ' + icon('external') + '</button>' : ''),
  });
}
function openLessonForm(zoomOnly = false) {
  const teacher = currentUser();
  if (!teacher || teacher.role !== 'teacher') return;
  const courses = coursesFor(teacher);
  if (!courses.length) { toast('Сначала создайте курс.', 'err'); return; }
  const start = new Date();
  start.setDate(start.getDate() + 1);
  start.setHours(18, 30, 0, 0);
  openModal({
    title: zoomOnly ? 'Новый урок Zoom' : 'Новое занятие',
    sub: 'Локальное расписание · ' + (subjectOf(teacher) ? esc(subjectOf(teacher)) : 'ссылка для участников'),
    body: '<form id="lessonForm" data-form="lesson" data-zoom="' + (zoomOnly ? 'yes' : 'no') + '" novalidate>' +
      '<div class="field"><label class="label" for="lCourse">Курс</label><select class="select" id="lCourse" name="courseId">' + courses.map((c) => '<option value="' + c.id + '">' + esc(c.title) + '</option>').join('') + '</select></div>' +
      '<div class="field"><label class="label" for="lTitle">Тема занятия</label><input class="input" id="lTitle" name="title" placeholder="Например, Производная: разбор задач" required></div>' +
      '<div class="field"><label class="label" for="lTopic">Что разберём</label><input class="input" id="lTopic" name="topic" placeholder="Краткое описание для обучающихся"></div>' +
      '<div class="form-grid"><div class="field"><label class="label" for="lStart">Начало</label><input class="input" id="lStart" name="start" type="datetime-local" value="' + toLocalInput(start) + '" required></div>' +
      '<div class="field"><label class="label" for="lDur">Минут</label><input class="input" id="lDur" name="duration" type="number" min="15" max="240" step="15" value="60"></div></div>' +
      '<div class="field"><label class="label" for="lJoin">' + (zoomOnly ? 'Ссылка Zoom для участников' : 'Ссылка на видеокомнату') + '</label><input class="input" id="lJoin" name="joinUrl" type="url" placeholder="https://zoom.us/j/…"' + (zoomOnly ? '' : ' value="https://meet.jit.si/Academy67-' + Math.random().toString(36).slice(2, 7) + '"') + ' required><span class="hint">' + (zoomOnly ? 'Вставьте готовое приглашение Zoom.' : 'Можете вставить ссылку Zoom или оставить комнату Jitsi.') + '</span></div>' +
    '</form>',
    foot: '<button class="btn" data-act="modal-close">Отмена</button><button class="btn btn-primary" type="submit" form="lessonForm">Назначить</button>',
  });
}
function downloadICS(l) {
  const c = courseById(l.courseId);
  const start = new Date(l.start);
  const end = new Date(start.getTime() + l.durationMin * 60000);
  const stamp = (d) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Academy67//Platform//RU', 'BEGIN:VEVENT',
    'UID:' + l.id + '@academy67.local', 'DTSTAMP:' + stamp(new Date()), 'DTSTART:' + stamp(start), 'DTEND:' + stamp(end),
    'SUMMARY:' + l.title, 'DESCRIPTION:' + (l.topic || c.title), 'LOCATION:' + l.joinUrl, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'academy67-' + l.id + '.ics';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/* ================= Оплата ================= */
function openPayModal(courseId, planId) {
  const user = currentUser();
  const enrs = enrollmentsFor(user.id);
  if (!enrs.length) { toast('Нет активного курса для оплаты', 'err'); return; }
  const cid = courseId || enrs[0].courseId;
  const course = courseById(cid);
  const plan = PLANS.find((p) => p.id === planId) || PLANS[1];
  const options = PLANS.map((p) => {
    const per = Math.round(p.price / p.lessons);
    return '<label class="radio-card"><input type="radio" name="planId" value="' + p.id + '" data-price="' + p.price + '"' + (p.id === plan.id ? ' checked' : '') + '>' +
      '<span class="rc-main"><span class="rc-title">' + p.name + ' · ' + p.lessons + ' занятий</span><span class="rc-sub">' + p.price.toLocaleString('ru-RU') + ' ₽ · ' + per.toLocaleString('ru-RU') + ' ₽ за занятие</span></span>' +
      '<span class="rc-mark">' + icon('check') + '</span></label>';
  }).join('');
  openModal({
    title: 'Продление абонемента',
    sub: esc(course.title),
    body: '<div class="notice warn">' + icon('alert') + '<span><b>Демонстрационная оплата.</b> Данные карты не нужны: это только пример продления, без списания.</span></div>' +
      '<form id="payForm" data-form="pay" data-course="' + cid + '" style="margin-top:14px">' +
        (enrs.length > 1 ? '<div class="field"><label class="label" for="payCourse">Курс</label><select class="select" id="payCourse" name="courseId">' + enrs.map((e) => { const cc = courseById(e.courseId); return '<option value="' + cc.id + '"' + (cc.id === cid ? ' selected' : '') + '>' + esc(cc.title) + '</option>'; }).join('') + '</select></div>' : '') +
        '<div class="field"><div class="label">Тариф</div><div class="radio-list">' + options + '</div></div>' +
        '<div class="pay-sum"><span>Стоимость по тарифу</span><b id="payAmount">' + plan.price.toLocaleString('ru-RU') + ' ₽</b></div>' +
      '</form>',
    foot: '<button class="btn" data-act="modal-close">Отмена</button><button class="btn btn-primary" type="submit" form="payForm">Продлить в демо</button>',
  });
}
function completePayment(courseId, planId) {
  const user = currentUser();
  const e = enrollmentOf(user.id, courseId);
  const plan = PLANS.find((p) => p.id === planId);
  const c = courseById(courseId);
  if (!e || !plan) return;
  e.lessonsLeft += plan.lessons;
  e.lessonsTotal += plan.lessons;
  e.planName = plan.lessons + ' занятий';
  const base = new Date(Math.max(Date.now(), new Date(e.paidUntil).getTime()));
  base.setMonth(base.getMonth() + Math.max(1, Math.round(plan.lessons / 4)));
  e.paidUntil = base.toISOString();
  db.payments.unshift({ id: uid('p'), studentId: user.id, courseId: courseId, planName: plan.lessons + ' занятий', amount: plan.price, createdAt: new Date().toISOString(), method: 'Демонстрационное продление' });
  addNotification(user.id, 'Абонемент «' + c.title + '» продлён на ' + plan.lessons + ' занятий.', '#/billing', 'payment');
  saveDB();
  openModal({
    title: 'Демо-продление выполнено',
    size: 'narrow',
    body: '<div style="text-align:center;padding:8px 0 2px">' +
      '<div class="success-check">' + icon('check') + '</div>' +
      '<div style="font-family:var(--serif);font-size:23px;margin-top:14px">Абонемент продлён</div>' +
      '<p class="muted" style="margin-top:6px;font-size:13px">' + plan.price.toLocaleString('ru-RU') + ' ₽ · ' + plan.lessons + ' занятий · ' + esc(c.title) + '</p>' +
      '<div class="notice" style="margin-top:18px;text-align:left">' + icon('card') + '<span>Демонстрационная операция: списание не производится. В рабочей версии отображается подтверждение платёжного сервиса.</span></div>' +
    '</div>',
    foot: '<button class="btn btn-primary btn-block" data-act="pay-done">Перейти в кабинет</button>',
  });
}

/* ================= Карточка ученика ================= */
function openStudentModal(studentId) {
  const user = currentUser();
  const st = userById(studentId);
  if (!st) return;
  const enrs = db.enrollments.filter((e) => e.studentId === st.id && coursesFor(user).some((c) => c.id === e.courseId));
  const avg = avgOfStudent(st.id);
  const subs = db.submissions.filter((s) => s.studentId === st.id).sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt)).slice(0, 5);
  openModal({
    title: esc(st.name),
    sub: esc(st.email) + (st.grade ? ' · ' + esc(st.grade) : ''),
    size: 'wide',
    body: '<div style="display:flex;gap:14px;align-items:center;margin-bottom:16px"><span class="avatar lg" style="background:' + st.color + '">' + initials(st.name) + '</span>' +
      '<div><div style="font-size:15px;font-weight:600">' + esc(st.name) + '</div><div class="small muted">Средний результат: <b>' + (avg == null ? '—' : avg + '%') + '</b></div></div>' +
      '<a class="btn btn-sm" style="margin-left:auto" href="mailto:' + esc(st.email) + '">' + icon('send') + ' Написать письмо</a></div>' +
      '<div class="stack-sm">' + enrs.map((e) => {
        const c = courseById(e.courseId);
        return '<div class="card card-pad" style="box-shadow:none"><div style="display:flex;align-items:center;gap:8px"><span class="course-code" style="--c:' + c.color + '">' + esc(c.code) + '</span><b style="font-size:13.5px">' + esc(c.title) + '</b><span class="badge" style="margin-left:auto">' + e.lessonsLeft + ' из ' + e.lessonsTotal + '</span></div>' +
          '<div class="meter" style="margin-top:10px"><div class="progress"><div class="progress-bar" style="width:' + planProgress(e) + '%;background:' + c.color + '"></div></div><span class="meter-num">до ' + fmtDate(e.paidUntil) + '</span></div></div>';
      }).join('') + '</div>' +
      '<div class="section-head" style="margin-top:18px"><div class="section-title">Последние работы</div></div>' +
      (subs.length ? subs.map((s) => {
        const a = assignmentById(s.assignmentId);
        return '<div class="row-item" style="padding-left:0;padding-right:0"><div class="row-ico">' + icon('tasks') + '</div><div class="row-main"><div class="row-title">' + esc(a ? a.title : '') + '</div><div class="row-sub">' + fmtDate(s.submittedAt) + ' · ' + (s.status === 'checked' ? 'проверено' : 'на проверке') + '</div></div><div class="row-side">' + (s.status === 'checked' ? '<span class="badge ok">' + s.score + '/' + a.maxScore + '</span>' : '<span class="badge warn">ожидает</span>') + '</div></div>';
      }).join('') : '<div class="empty"><div class="e-title">Работы отсутствуют</div></div>'),
    foot: '<button class="btn" data-act="modal-close">Закрыть</button>',
  });
}

/* ================= Формы создания ================= */
function openMaterialForm(presetCourse) {
  const user = currentUser();
  const courses = coursesFor(user);
  const cid = presetCourse || (courses[0] && courses[0].id);
  openModal({
    title: 'Новый материал',
    sub: 'Материал будет доступен обучающимся сразу после публикации',
    body: '<form id="materialForm" data-form="material">' +
      '<div class="form-grid"><div class="field"><label class="label" for="mCourse">Курс</label><select class="select" id="mCourse" name="courseId">' + courses.map((c) => '<option value="' + c.id + '"' + (c.id === cid ? ' selected' : '') + '>' + esc(c.title) + '</option>').join('') + '</select></div>' +
      '<div class="field"><label class="label" for="mType">Тип</label><select class="select" id="mType" name="type"><option value="note">Конспект</option><option value="link">Ссылка</option><option value="video">Видеозапись</option><option value="pdf">PDF по ссылке</option></select></div></div>' +
      '<div class="field"><label class="label" for="mTitle">Название</label><input class="input" id="mTitle" name="title" placeholder="Конспект: тема занятия" required></div>' +
      '<div class="field"><label class="label" for="mDesc">Короткое описание</label><input class="input" id="mDesc" name="description" placeholder="Что внутри и зачем открывать"></div>' +
      '<div class="field"><label class="label" for="mUrl">Ссылка</label><input class="input" id="mUrl" name="url" type="url" placeholder="https://…"><span class="hint">Для ссылки, PDF или видео (YouTube, Rutube, MP4).</span></div>' +
      '<div class="field"><label class="label" for="mBody">Текст конспекта</label><textarea class="textarea" id="mBody" name="body" placeholder="Основной текст конспекта…"></textarea></div>' +
      '<div class="field"><label class="label" for="mDur">Длительность видео</label><input class="input" id="mDur" name="duration" placeholder="48:12"></div>' +
    '</form>',
    foot: '<button class="btn" data-act="modal-close">Отмена</button><button class="btn btn-primary" type="submit" form="materialForm">Опубликовать</button>',
  });
}
function openAssignmentForm(presetCourse) {
  const courses = coursesFor(currentUser());
  const cid = presetCourse || (courses[0] && courses[0].id);
  const due = new Date();
  due.setDate(due.getDate() + 2);
  due.setHours(20, 0, 0, 0);
  openModal({
    title: 'Новое задание',
    sub: 'Обучающиеся получат уведомление и контрольный срок',
    body: '<form id="assignmentForm" data-form="assignment">' +
      '<div class="field"><label class="label" for="aCourse">Курс</label><select class="select" id="aCourse" name="courseId">' + courses.map((c) => '<option value="' + c.id + '"' + (c.id === cid ? ' selected' : '') + '>' + esc(c.title) + '</option>').join('') + '</select></div>' +
      '<div class="field"><label class="label" for="aTitle">Название</label><input class="input" id="aTitle" name="title" placeholder="Домашняя работа №…" required></div>' +
      '<div class="field"><label class="label" for="aDesc">Что нужно сделать</label><textarea class="textarea" id="aDesc" name="description" placeholder="Номера задач, требования к оформлению…"></textarea></div>' +
      '<div class="form-grid"><div class="field"><label class="label" for="aDue">Дедлайн</label><input class="input" id="aDue" name="due" type="datetime-local" value="' + toLocalInput(due) + '" required></div>' +
      '<div class="field"><label class="label" for="aMax">Максимум баллов</label><input class="input" id="aMax" name="maxScore" type="number" min="1" max="100" value="10"></div></div>' +
    '</form>',
    foot: '<button class="btn" data-act="modal-close">Отмена</button><button class="btn btn-primary" type="submit" form="assignmentForm">Создать задание</button>',
  });
}






/* ================= Курсы и доступ ================= */
function openCourseForm() {
  const colors = [
    ['#1b4f8a', 'Синий'], ['#1f5f5b', 'Зелёный'], ['#8a5a2b', 'Янтарный'],
    ['#5b4a8a', 'Фиолетовый'], ['#7a3e3e', 'Бордовый'], ['#2f6b7a', 'Бирюзовый'],
  ];
  openModal({
    title: 'Новый курс',
    sub: 'После создания вы получите код для обучающихся',
    body: '<form id="courseForm" data-form="course">' +
      '<div class="field"><label class="label" for="cTitle">Название курса</label><input class="input" id="cTitle" name="title" placeholder="Например, Математика · профиль ЕГЭ" required></div>' +
      '<div class="form-grid">' +
        '<div class="field"><label class="label" for="cCode">Код для интерфейса</label><input class="input" id="cCode" name="code" maxlength="6" placeholder="МАТ"><span class="hint">2–6 символов, необязательно.</span></div>' +
        '<div class="field"><label class="label" for="cLevel">Уровень</label><input class="input" id="cLevel" name="level" placeholder="11 класс / B2 / с нуля"></div>' +
      '</div>' +
      '<div class="field"><label class="label" for="cColor">Цвет курса</label><select class="select" id="cColor" name="color">' +
        colors.map(function (x) { return '<option value="' + x[0] + '">' + x[1] + '</option>'; }).join('') +
      '</select></div>' +
      '<div class="field"><label class="label" for="cDesc">Описание</label><textarea class="textarea" id="cDesc" name="description" placeholder="Что изучается на курсе, формат занятий и требования"></textarea></div>' +
    '</form>',
    foot: '<button class="btn" data-act="modal-close">Отмена</button><button class="btn btn-primary" type="submit" form="courseForm">Создать курс</button>',
  });
}

function openJoinCourseForm() {
  openModal({
    title: 'Присоединение к курсу',
    sub: 'Введите код, который передал преподаватель',
    size: 'narrow',
    body: '<form id="joinForm" data-form="join">' +
      '<div class="field"><label class="label" for="joinCode">Код курса</label><input class="input" id="joinCode" name="joinCode" maxlength="6" placeholder="ABC123" autocomplete="off" style="text-transform:uppercase;letter-spacing:.18em;font-weight:700;font-size:17px;text-align:center" required></div>' +
      '<p class="hint">Код состоит из шести символов. Он отображается в карточке курса у преподавателя.</p>' +
    '</form>',
    foot: '<button class="btn" data-act="modal-close">Отмена</button><button class="btn btn-primary" type="submit" form="joinForm">Присоединиться</button>',
  });
}

function openEnrollStudentForm(courseId) {
  const c = courseById(courseId);
  if (!c) return;
  openModal({
    title: 'Добавить обучающегося',
    sub: esc(c.title),
    size: 'narrow',
    body: '<form id="enrollForm" data-form="enroll" data-course="' + c.id + '">' +
      '<div class="field"><label class="label" for="enrollEmail">Адрес электронной почты</label><input class="input" id="enrollEmail" name="email" type="email" placeholder="student@example.com" autocomplete="off" required></div>' +
      '<p class="hint">Обучающийся должен быть зарегистрирован на платформе с этой почтой.</p>' +
    '</form>',
    foot: '<button class="btn" data-act="modal-close">Отмена</button><button class="btn btn-primary" type="submit" form="enrollForm">Добавить на курс</button>',
  });
}

function openPrivacyModal() {
  openModal({
    title: 'Обработка персональных данных',
    size: 'wide',
    body: '<div class="note-body">Персональные данные используются исключительно для работы образовательной платформы: создания учётной записи, отображения имени и адреса электронной почты, связи преподавателя с обучающимся и ведения учебных записей.\n\nДанные не передаются третьим лицам, кроме сервиса авторизации Supabase, который обеспечивает хранение учётных записей и проверку пароля.\n\nПароль не хранится в открытом виде: сервис авторизации сохраняет только криптографический хеш.\n\nПользователь вправе запросить удаление учётной записи и связанных с ней данных у администратора платформы.</div>',
    foot: '<button class="btn btn-primary" data-act="modal-close">Понятно</button>',
  });
}
