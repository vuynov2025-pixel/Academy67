'use strict';

/* ================= Общие фрагменты ================= */
const MAT_TYPES = {
  note: { label: 'Конспект', icon: 'note' },
  video: { label: 'Видеозапись', icon: 'video' },
  link: { label: 'Ссылка', icon: 'link' },
  pdf: { label: 'PDF', icon: 'file' },
};

function pageHead(kicker, title, sub, actions) {
  return '<div class="page-head"><div><div class="kicker">' + kicker + '</div><h1 class="page-title">' + title + '</h1>' +
    (sub ? '<p class="page-sub">' + sub + '</p>' : '') + '</div>' +
    (actions ? '<div class="page-actions">' + actions + '</div>' : '') + '</div>';
}
function nowKicker() {
  const d = new Date();
  return WEEKDAYS[d.getDay()] + ' · ' + d.getDate() + ' ' + MONTHS[d.getMonth()];
}
function studentAssignments(user) {
  return db.assignments
    .filter((a) => enrollmentOf(user.id, a.courseId))
    .map((a) => ({ a, course: courseById(a.courseId), sub: submissionOf(a.id, user.id) }))
    .sort((x, y) => new Date(x.a.due) - new Date(y.a.due));
}
function allStudentMaterials(user) {
  return coursesFor(user)
    .flatMap((c) => materialsOf(c.id).map((m) => ({ m, course: c })))
    .sort((x, y) => new Date(y.m.createdAt) - new Date(x.m.createdAt));
}
function weeksLessons(user) {
  const ids = coursesFor(user).map((c) => c.id);
  return db.lessons.filter((l) => ids.includes(l.courseId));
}
function avgOfStudent(studentId) {
  const list = db.submissions.filter((s) => s.studentId === studentId && s.status === 'checked');
  if (!list.length) return null;
  let sum = 0;
  list.forEach((s) => {
    const a = assignmentById(s.assignmentId);
    if (a) sum += s.score / a.maxScore;
  });
  return Math.round((sum / list.length) * 100);
}
function lastActivityOf(studentId) {
  const dates = db.submissions.filter((s) => s.studentId === studentId).map((s) => s.checkedAt || s.submittedAt);
  return dates.sort((a, b) => new Date(b) - new Date(a))[0] || null;
}
function courseNextLesson(courseId) {
  return db.lessons
    .filter((l) => l.courseId === courseId && new Date(l.start).getTime() > Date.now())
    .sort((a, b) => new Date(a.start) - new Date(b.start))[0] || null;
}
function planProgress(e) {
  if (!e || !e.lessonsTotal) return 0;
  return Math.round(((e.lessonsTotal - e.lessonsLeft) / e.lessonsTotal) * 100);
}
function courseCard(user, c) {
  const e = user.role === 'student' ? enrollmentOf(user.id, c.id) : null;
  const teacher = userById(c.teacherId);
  const next = courseNextLesson(c.id);
  let foot, nextLine;
  if (user.role === 'student') {
    foot = e.lessonsTotal
      ? '<div class="progress"><div class="progress-bar" style="width:' + planProgress(e) + '%;background:' + c.color + '"></div></div>' + '<span class="course-foot-num">' + (e.lessonsTotal - e.lessonsLeft) + ' из ' + e.lessonsTotal + '</span>'
      : '<span class="course-foot-num">Абонемент не оформлен</span>';
    nextLine = next
      ? icon('calendar') + ' <span>' + dayLabel(next.start) + ', ' + fmtTime(next.start) + ' · ' + esc(next.title) + '</span>'
      : icon('calendar') + ' <span>Ближайшее занятие не назначено</span>';
  } else {
    const st = db.enrollments.filter((x) => x.courseId === c.id).length;
    const mats = materialsOf(c.id).length;
    const tasks = assignmentsOf(c.id).length;
    foot = '<span class="course-foot-num">' + st + ' ' + plural(st, 'обучающийся', 'обучающихся', 'обучающихся') + ' · ' + mats + ' ' + plural(mats, 'материал', 'материала', 'материалов') + ' · ' + tasks + ' ' + plural(tasks, 'задание', 'задания', 'заданий') + '</span>';
    nextLine = next
      ? icon('calendar') + ' <span>' + dayLabel(next.start) + ', ' + fmtTime(next.start) + ' · ' + esc(next.title) + '</span>'
      : icon('calendar') + ' <span>Ближайшее занятие не назначено</span>';
  }
  return '<a class="card course-card card-link" href="#/course/' + c.id + '" style="--c:' + c.color + '">' +
    '<span class="course-spine"></span>' +
    '<div class="course-top"><span class="course-code">' + esc(c.code) + '</span><span class="course-teacher">' + (user.role === 'student' ? esc(teacher ? teacher.name.split(' ')[0] + ' ' + (teacher.name.split(' ')[1] || '').charAt(0) + '.' : '') : esc(c.level)) + '</span></div>' +
    '<div class="course-title">' + esc(c.title) + '</div>' +
    '<div class="course-desc">' + esc(c.description) + '</div>' +
    '<div class="course-next">' + nextLine + '</div>' +
    '<div class="course-foot">' + foot + '</div>' +
  '</a>';
}
function nearbyLessons(user, limit) {
  const ids = coursesFor(user).map((c) => c.id);
  return db.lessons
    .filter((l) => ids.includes(l.courseId) && new Date(l.start).getTime() > Date.now())
    .sort((a, b) => new Date(a.start) - new Date(b.start))
    .slice(0, limit || 3);
}

/* ================= Дашборд ================= */
function studentOnboardingHTML() {
  return '<div class="card card-pad onboarding">' +
    '<div class="kicker">Начало обучения</div>' +
    '<h2 class="onboarding-title">Присоединитесь к курсу</h2>' +
    '<p class="onboarding-text">Преподаватель создаёт курс и передаёт код из шести символов. Введите его в разделе «Мои курсы», чтобы открыть материалы, задания и расписание.</p>' +
    '<div class="onboarding-actions"><button class="btn btn-primary" data-act="join-course">' + icon('plus') + ' Присоединиться к курсу</button><a class="btn" href="#/courses">Мои курсы</a></div>' +
  '</div>';
}
function viewDashboard(user) {
  return user.role === 'teacher' ? teacherDashboard(user) : studentDashboard(user);
}
function studentDashboard(user) {
  const items = studentAssignments(user);
  const todo = items.filter((x) => !x.sub).slice(0, 3);
  const next = nextLessonFor(user);
  const materials = allStudentMaterials(user).slice(0, 3);
  const upcoming = nearbyLessons(user, 3);
  const enrs = enrollmentsFor(user.id);
  const primary = enrs[0];
  const primaryCourse = primary ? courseById(primary.courseId) : null;
  const firstName = user.name.split(' ')[0];
  const pendingCount = items.filter((x) => !x.sub).length;
  const checked = items.filter((x) => x.sub && x.sub.status === 'checked');
  const avg = avgOfStudent(user.id);

  const hero = !enrs.length ? studentOnboardingHTML() : next ? (function () {
    const c = courseById(next.courseId);
    const teacher = userById(c.teacherId);
    return '<div class="hero-lesson">' +
      '<div class="hero-time"><div class="t">' + fmtTime(next.start) + '</div><div class="d">' + dayLabel(next.start) + '</div></div>' +
      '<div class="hero-main"><div class="hero-kicker">Ближайшее занятие · ' + esc(c.code) + '</div>' +
        '<div class="hero-title">' + esc(next.title) + '</div>' +
        '<div class="hero-sub">' + esc(teacher ? teacher.name : '') + ' · ' + next.durationMin + ' мин · ' + untilText(next.start) + '</div></div>' +
      '<div class="hero-actions">' + (safeLessonUrl(next.joinUrl) ? '<a class="btn btn-primary" href="' + esc(safeLessonUrl(next.joinUrl)) + '" target="_blank" rel="noopener noreferrer">Подключиться ' + icon('external') + '</a>' : '') +
        '<a class="btn" href="#/schedule">Расписание</a></div>' +
    '</div>';
  })() : '<div class="card card-pad"><div class="empty"><div class="e-ico">' + icon('calendar') + '</div><div class="e-title">Занятия не назначены</div><div class="e-sub">Информация появится после назначения занятия преподавателем.</div></div></div>';

  const todoHTML = todo.length ? todo.map((x) => {
    const info = dueInfo(x.a.due, false);
    return '<div class="hw-card"><div class="hw-date"><div class="d">' + new Date(x.a.due).getDate() + '</div><div class="m">' + MONTHS_SHORT[new Date(x.a.due).getMonth()] + '</div></div>' +
      '<div class="hw-main"><div class="hw-title">' + esc(x.a.title) + '</div><div class="hw-meta"><span class="chip"><span class="dot-c" style="background:' + x.course.color + '"></span>' + esc(x.course.code) + '</span><span class="due-pill ' + info.cls + '">' + info.text + '</span></div></div>' +
      '<div class="hw-side"><button class="btn btn-sm btn-primary" data-act="assignment-open" data-id="' + x.a.id + '">Сдать работу</button></div></div>';
  }).join('') : '<div class="empty"><div class="e-ico">' + icon('check') + '</div><div class="e-title">Всё сдано</div><div class="e-sub">Новые задания появятся здесь.</div></div>';

  const matHTML = materials.length ? materials.map((x) => {
    const t = MAT_TYPES[x.m.type] || MAT_TYPES.note;
    return '<div class="mat-row"><div class="mat-icon ' + x.m.type + '">' + icon(t.icon) + '</div>' +
      '<div class="mat-main"><div class="mat-title">' + esc(x.m.title) + '</div><div class="mat-meta"><span class="chip"><span class="dot-c" style="background:' + x.course.color + '"></span>' + esc(x.course.code) + '</span><span>' + t.label + '</span><span>' + fmtDate(x.m.createdAt) + '</span></div></div>' +
      '<div class="mat-side"><button class="btn btn-sm" data-act="material-open" data-id="' + x.m.id + '">' + (x.m.type === 'video' ? 'Смотреть' : x.m.type === 'note' ? 'Читать' : 'Открыть') + '</button></div></div>';
  }).join('') : '<div class="empty"><div class="e-title">Материалы не опубликованы</div></div>';

  const upHTML = upcoming.length ? upcoming.map((l) => {
    const c = courseById(l.courseId);
    return '<div class="row-item"><div class="row-ico course-ico" style="--c:' + c.color + '">' + icon('calendar') + '</div>' +
      '<div class="row-main"><div class="row-title">' + esc(l.title) + '</div><div class="row-sub"><span>' + dayLabel(l.start) + ', ' + fmtTime(l.start) + '</span><span class="chip"><span class="dot-c" style="background:' + c.color + '"></span>' + esc(c.code) + '</span></div></div>' +
      '<div class="row-side"><button class="btn btn-sm btn-ghost" data-act="lesson-open" data-id="' + l.id + '">Подробнее</button></div></div>';
  }).join('') : '<div class="empty"><div class="e-title">Занятий не запланировано</div></div>';

  return pageHead(nowKicker(), greeting() + ', ' + esc(firstName), 'У вас ' + pendingCount + ' ' + plural(pendingCount, 'задание', 'задания', 'заданий') + ' к сдаче и ' + checked.length + ' ' + plural(checked.length, 'проверенная работа', 'проверенные работы', 'проверенных работ') + '.') +
    hero +
    '<div class="split" style="margin-top:16px">' +
      '<div class="stack">' +
        '<div class="card"><div class="card-head"><div><div class="card-title">Задания к сдаче</div><div class="card-sub">Контрольные сроки</div></div><a class="section-link" href="#/homework">Все задания ' + icon('arrowRight') + '</a></div>' + todoHTML + '</div>' +
        '<div class="card"><div class="card-head"><div><div class="card-title">Новые материалы</div><div class="card-sub">Материалы от преподавателя</div></div></div><div class="mat-list">' + matHTML + '</div></div>' +
      '</div>' +
      '<div class="stack">' +
        (primaryCourse ? '<div class="card card-pad" style="--c:' + primaryCourse.color + '">' +
          '<div class="kicker">Абонемент</div>' +
          '<div style="display:flex;align-items:baseline;gap:8px;margin-top:8px"><span style="font-family:var(--serif);font-size:32px;line-height:1">' + primary.lessonsLeft + '</span><span class="muted">' + plural(primary.lessonsLeft, 'занятие', 'занятия', 'занятий') + ' осталось</span></div>' +
          '<div class="small muted" style="margin-top:3px">' + esc(primaryCourse.title) + '</div>' +
          '<div class="meter" style="margin-top:14px"><div class="progress"><div class="progress-bar" style="width:' + planProgress(primary) + '%;background:' + primaryCourse.color + '"></div></div><span class="meter-num">' + (primary.lessonsTotal - primary.lessonsLeft) + '/' + primary.lessonsTotal + '</span></div>' +
          '<div class="small muted" style="margin-top:8px">Действует до ' + fmtDate(primary.paidUntil) + '</div>' +
          '<a class="btn btn-soft btn-block" style="margin-top:12px" href="#/billing">Продлить абонемент</a>' +
        '</div>' : '') +
        '<div class="card"><div class="card-head"><div class="card-title">Ближайшие занятия</div><a class="section-link" href="#/schedule">Вся неделя</a></div>' + upHTML + '</div>' +
        (avg != null ? '<div class="card card-pad"><div class="kicker">Средний результат</div><div class="kpi-num">' + avg + '%</div><div class="kpi-foot">по проверенным работам</div></div>' : '') +
      '</div>' +
    '</div>';
}
function teacherDashboard(user) {
  const noCourses = coursesFor(user).length === 0;
  const students = studentsOfTeacher(user.id);
  const queue = teacherSubmissions(user.id).filter((s) => s.status === 'submitted').sort((a, b) => new Date(a.submittedAt) - new Date(b.submittedAt));
  const checked = teacherSubmissions(user.id).filter((s) => s.status === 'checked');
  const week = weekRange(0);
  const weekLessons = db.lessons.filter((l) => {
    const c = courseById(l.courseId);
    return c && c.teacherId === user.id && new Date(l.start) >= week.start && new Date(l.start) < week.end;
  });
  let percent = null;
  if (checked.length) {
    const sum = checked.reduce((acc, s) => {
      const a = assignmentById(s.assignmentId);
      return acc + (a ? s.score / a.maxScore : 0);
    }, 0);
    percent = Math.round((sum / checked.length) * 100);
  }
  const queueHTML = queue.length ? queue.slice(0, 4).map((s) => {
    const st = userById(s.studentId), a = assignmentById(s.assignmentId), c = a ? courseById(a.courseId) : null;
    return '<div class="row-item"><span class="avatar sm" style="background:' + st.color + '">' + initials(st.name) + '</span>' +
      '<div class="row-main"><div class="row-title">' + esc(st.name) + '</div><div class="row-sub"><span>' + esc(a ? a.title : '') + '</span><span class="chip"><span class="dot-c" style="background:' + (c ? c.color : '#888') + '"></span>' + esc(c ? c.code : '') + '</span><span>' + timeAgo(s.submittedAt) + '</span></div></div>' +
      '<div class="row-side"><button class="btn btn-sm btn-primary" data-act="review-open" data-id="' + s.id + '">Проверить работу</button></div></div>';
  }).join('') : '<div class="empty"><div class="e-ico">' + icon('check') + '</div><div class="e-title">Работ, ожидающих проверки, нет</div><div class="e-sub">Все поступившие работы проверены.</div></div>';

  const lessonHTML = nearbyLessons(user, 4).map((l) => {
    const c = courseById(l.courseId);
    return '<div class="row-item"><div class="row-ico course-ico" style="--c:' + c.color + '">' + icon('calendar') + '</div>' +
      '<div class="row-main"><div class="row-title">' + esc(l.title) + '</div><div class="row-sub"><span>' + dayLabel(l.start) + ', ' + fmtTime(l.start) + '</span><span class="chip"><span class="dot-c" style="background:' + c.color + '"></span>' + esc(c.code) + '</span></div></div>' +
      '<div class="row-side"><button class="btn btn-sm btn-ghost" data-act="lesson-open" data-id="' + l.id + '">Подробнее</button></div></div>';
  }).join('') || '<div class="empty"><div class="e-title">Занятий не запланировано</div></div>';

  return pageHead(nowKicker(), greeting() + ', ' + esc(user.name.split(' ')[0]), 'На проверке ' + queue.length + ' ' + plural(queue.length, 'работа', 'работы', 'работ') + '. Ближайшее занятие — ' + (nearbyLessons(user, 1)[0] ? dayLabel(nearbyLessons(user, 1)[0].start).toLowerCase() + ' в ' + fmtTime(nearbyLessons(user, 1)[0].start) : 'не назначено') + '.',
    (noCourses ? '<button class="btn btn-primary" data-act="create-course">' + icon('plus') + ' Создать курс</button>' : '<button class="btn btn-primary" data-act="add-lesson">' + icon('plus') + ' Назначить занятие</button>')) +
    (noCourses ? '<div class="card card-pad onboarding" style="margin-bottom:16px"><div class="kicker">Начало работы</div><h2 class="onboarding-title">Создайте первый курс</h2><p class="onboarding-text">После создания курса вы получите код для обучающихся, сможете публиковать материалы, назначать задания и занятия.</p><div class="onboarding-actions"><button class="btn btn-primary" data-act="create-course">' + icon('plus') + ' Создать курс</button></div></div>' : '') +
    '<div class="grid grid-4 kpi-grid four">' +
      '<div class="kpi accent"><div class="kpi-label">Обучающиеся</div><div class="kpi-num">' + students.length + '</div><div class="kpi-foot">' + db.enrollments.filter((e) => coursesFor(user).some((c) => c.id === e.courseId)).length + ' активных абонементов</div></div>' +
      '<div class="kpi"><div class="kpi-label">На проверке</div><div class="kpi-num">' + queue.length + '</div><div class="kpi-foot">' + (checked.length ? 'проверено ' + checked.length + ' ' + plural(checked.length, 'работа', 'работы', 'работ') : 'нет проверенных работ') + '</div></div>' +
      '<div class="kpi"><div class="kpi-label">Занятий на неделе</div><div class="kpi-num">' + weekLessons.length + '</div><div class="kpi-foot">' + week.label + '</div></div>' +
      '<div class="kpi"><div class="kpi-label">Средний балл</div><div class="kpi-num">' + (percent == null ? '—' : percent + '%') + '</div><div class="kpi-foot">по проверенным работам</div></div>' +
    '</div>' +
    '<div class="split" style="margin-top:16px">' +
      '<div class="stack">' +
        '<div class="card"><div class="card-head"><div><div class="card-title">На проверке</div><div class="card-sub">В порядке поступления</div></div><a class="section-link" href="#/review">Все работы</a></div>' + queueHTML + '</div>' +
        '<div class="card"><div class="card-head"><div class="card-title">Ближайшие занятия</div><a class="section-link" href="#/schedule">Расписание</a></div>' + lessonHTML + '</div>' +
      '</div>' +
      '<div class="stack">' +
        '<div class="card card-pad"><div class="kicker">Основные действия</div>' +
          '<div class="stack-sm" style="margin-top:10px">' +
            '<button class="btn btn-soft btn-block" data-act="add-material">' + icon('plus') + ' Опубликовать материал</button>' +
            '<button class="btn btn-block" data-act="add-assignment">' + icon('tasks') + ' Создать задание</button>' +
            '<a class="btn btn-block" href="#/review">' + icon('check') + ' Проверить работы</a>' +
          '</div>' +
        '</div>' +
        '<div class="card"><div class="card-head"><div class="card-title">Мои курсы</div><a class="section-link" href="#/courses">Все</a></div>' +
          coursesFor(user).map((c) => {
            const st = db.enrollments.filter((e) => e.courseId === c.id).length;
            const mt = materialsOf(c.id).length;
            return '<div class="row-item"><span class="course-code" style="--c:' + c.color + '">' + esc(c.code) + '</span><div class="row-main"><div class="row-title">' + esc(c.title) + '</div><div class="row-sub">' + st + ' ' + plural(st, 'обучающийся', 'обучающихся', 'обучающихся') + ' · ' + mt + ' ' + plural(mt, 'материал', 'материала', 'материалов') + '</div></div><a class="btn btn-sm btn-ghost" href="#/course/' + c.id + '">Открыть</a></div>';
          }).join('') +
        '</div>' +
      '</div>' +
    '</div>';
}

/* ================= Курсы ================= */
function viewCourses(user) {
  const list = coursesFor(user);
  const isT = user.role === 'teacher';
  const actions = isT
    ? '<button class="btn btn-primary" data-act="create-course">' + icon('plus') + ' Создать курс</button>'
    : '<button class="btn btn-primary" data-act="join-course">' + icon('plus') + ' Присоединиться к курсу</button>';
  return pageHead(isT ? 'Преподавание' : 'Обучение', isT ? 'Мои курсы' : 'Мои курсы', isT ? 'Материалы, задания и обучающиеся по каждому курсу.' : 'Курсы, на которые оформлен абонемент. Внутри — материалы, домашние работы и записи.', actions) +
    '<div class="grid grid-3">' + list.map((c) => courseCard(user, c)).join('') + '</div>' +
    (list.length ? '' : '<div class="card"><div class="empty"><div class="e-ico">' + icon('book') + '</div><div class="e-title">' + (isT ? 'Курсы отсутствуют' : 'Вы пока не записаны на курсы') + '</div><div class="e-sub">' + (isT ? 'Создайте курс, чтобы публиковать материалы и задания.' : 'Получите у преподавателя код курса и присоединитесь к нему.') + '</div>' + (isT ? '<button class="btn btn-primary" style="margin-top:14px" data-act="create-course">' + icon('plus') + ' Создать курс</button>' : '<button class="btn btn-primary" style="margin-top:14px" data-act="join-course">' + icon('plus') + ' Присоединиться к курсу</button>') + '</div></div>');
}

/* ================= Страница курса ================= */
function viewCourse(user, courseId) {
  const c = courseById(courseId);
  if (!c) return pageHead('Курс', 'Курс не найден', 'Проверьте ссылку или вернитесь к списку курсов.', '<a class="btn" href="#/courses">Все курсы</a>');
  const isT = user.role === 'teacher';
  if (isT && c.teacherId !== user.id) return pageHead('Курс', 'Нет доступа', 'Этот курс ведёт другой преподаватель.', '<a class="btn" href="#/courses">Все курсы</a>');
  if (!isT && !enrollmentOf(user.id, c.id)) return pageHead('Курс', 'Нет доступа', 'Оформите абонемент, чтобы открыть материалы курса.', '<a class="btn btn-primary" href="#/billing">К абонементу</a>');

  const e = isT ? null : enrollmentOf(user.id, c.id);
  const tabs = [{ id: 'materials', label: 'Материалы', count: materialsOf(c.id).length }, { id: 'assignments', label: 'Задания', count: assignmentsOf(c.id).length }];
  tabs.push({ id: 'videos', label: 'Записи', count: materialsOf(c.id).filter((m) => m.type === 'video').length });
  if (isT) tabs.push({ id: 'students', label: 'Обучающиеся', count: db.enrollments.filter((x) => x.courseId === c.id).length });
  if (!tabs.some((t) => t.id === ui.courseTab) || (!isT && ui.courseTab === 'students')) ui.courseTab = 'materials';

  const teacher = userById(c.teacherId);
  const enrolledCount = db.enrollments.filter((x) => x.courseId === c.id).length;
  const actions = isT
    ? '<button class="btn" data-act="add-assignment" data-course="' + c.id + '">' + icon('plus') + ' Задание</button><button class="btn btn-primary" data-act="add-material" data-course="' + c.id + '">' + icon('plus') + ' Материал</button>'
    : '<button class="btn btn-primary" data-act="pay-open" data-course="' + c.id + '">' + (e && e.lessonsTotal ? 'Продлить абонемент' : 'Оформить абонемент') + '</button>';

  const progress = e ? (e.lessonsTotal ? '<div class="course-progress"><div class="meter"><div class="progress"><div class="progress-bar" style="width:' + planProgress(e) + '%"></div></div><span class="meter-num">' + (e.lessonsTotal - e.lessonsLeft) + ' из ' + e.lessonsTotal + ' занятий</span></div></div>' : '<div class="course-progress"><span class="badge warn">Абонемент не оформлен</span></div>') : '';

  return '<div class="course-hero" style="--c:' + c.color + '">' +
      '<div class="course-hero-actions">' + actions + '</div>' +
      '<span class="course-code">' + esc(c.code) + ' · ' + esc(c.level) + '</span>' +
      '<h1>' + esc(c.title) + '</h1>' +
      '<p>' + esc(c.description) + '</p>' +
      '<div class="course-hero-meta"><span>' + icon('user') + (teacher ? esc(teacher.name) : '') + '</span><span>' + icon('bookOpen') + enrolledCount + ' ' + plural(enrolledCount, 'обучающийся', 'обучающихся', 'обучающихся') + '</span><span>' + icon('calendar') + 'Занятия по расписанию</span></div>' +
      progress +
    '</div>' +
    '<div class="tabs" role="tablist">' + tabs.map((t) => '<button class="tab' + (ui.courseTab === t.id ? ' active' : '') + '" role="tab" aria-selected="' + (ui.courseTab === t.id) + '" data-act="course-tab" data-tab="' + t.id + '">' + t.label + '<span class="tab-count">' + t.count + '</span></button>').join('') + '</div>' +
    courseTabContent(user, c, e, isT);
}
function courseTabContent(user, c, e, isT) {
  if (ui.courseTab === 'materials') {
    const list = materialsOf(c.id);
    const rows = list.map((m) => {
      const t = MAT_TYPES[m.type] || MAT_TYPES.note;
      const meta = [t.label, fmtDate(m.createdAt)];
      if (m.type === 'video' && m.duration) meta.splice(1, 0, m.duration);
      if (m.type === 'link') meta.push(domainOf(m.url));
      return '<div class="mat-row"><div class="mat-icon ' + m.type + '">' + icon(t.icon) + '</div>' +
        '<div class="mat-main"><div class="mat-title">' + esc(m.title) + '</div><div class="mat-desc">' + esc(m.description || '') + '</div><div class="mat-meta">' + meta.map((x) => '<span>' + esc(x) + '</span>').join('<span>·</span>') + '</div></div>' +
        '<div class="mat-side">' +
          '<button class="btn btn-sm" data-act="material-open" data-id="' + m.id + '">' + (m.type === 'video' ? 'Смотреть' : m.type === 'note' ? 'Читать' : 'Открыть') + '</button>' +
          (isT ? '<button class="icon-btn" data-act="material-delete" data-id="' + m.id + '" title="Удалить материал" aria-label="Удалить материал">' + icon('trash') + '</button>' : '') +
        '</div></div>';
    }).join('');
    return '<div class="card"><div class="card-head"><div><div class="card-title">Материалы курса</div><div class="card-sub">Конспекты, ссылки и записи занятий</div></div>' +
      (isT ? '<button class="btn btn-sm btn-soft" style="margin-left:auto" data-act="add-material" data-course="' + c.id + '">' + icon('plus') + ' Добавить</button>' : '') +
      '</div>' + (rows || '<div class="empty"><div class="e-ico">' + icon('bookOpen') + '</div><div class="e-title">Материалы отсутствуют</div><div class="e-sub">' + (isT ? 'Опубликуйте конспект, ссылку или запись занятия.' : 'Материалы будут доступны после публикации преподавателем.') + '</div></div>') + '</div>';
  }
  if (ui.courseTab === 'assignments') {
    const rows = assignmentsOf(c.id).map((a) => {
      const sub = isT ? null : submissionOf(a.id, user.id);
      const works = db.submissions.filter((s) => s.assignmentId === a.id);
      let badge, action;
      if (isT) {
        const stCount = works.filter((s) => s.status === 'submitted').length + '/' + db.enrollments.filter((x) => x.courseId === c.id).length;
        badge = '<span class="badge ' + (works.some((s) => s.status === 'submitted') ? 'warn' : 'ghost') + '">' + stCount + ' сдали</span>';
        action = '<button class="btn btn-sm" data-act="go-review" data-course="' + c.id + '">Проверить работу</button>';
      } else if (sub && sub.status === 'checked') {
        badge = '<span class="badge ok">' + sub.score + '/' + a.maxScore + '</span>';
        action = '<button class="btn btn-sm" data-act="assignment-open" data-id="' + a.id + '">Посмотреть</button>';
      } else if (sub) {
        badge = '<span class="badge warn">На проверке</span>';
        action = '<button class="btn btn-sm" data-act="assignment-open" data-id="' + a.id + '">Посмотреть</button>';
      } else {
        const info = dueInfo(a.due, false);
        badge = '<span class="due-pill ' + info.cls + '">' + info.text + '</span>';
        action = '<button class="btn btn-sm btn-primary" data-act="assignment-open" data-id="' + a.id + '">Сдать работу</button>';
      }
      return '<div class="row-item"><div class="row-ico">' + icon('tasks') + '</div>' +
        '<div class="row-main"><div class="row-title">' + esc(a.title) + '</div><div class="row-sub"><span>до ' + fmtDate(a.due) + ', ' + fmtTime(a.due) + '</span><span>макс. ' + a.maxScore + ' ' + plural(a.maxScore, 'балл', 'балла', 'баллов') + '</span>' + (works.length ? '<span>' + works.length + ' ' + plural(works.length, 'работа', 'работы', 'работ') + '</span>' : '') + '</div></div>' +
        '<div class="row-side">' + badge + action + '</div></div>';
    }).join('');
    return '<div class="card"><div class="card-head"><div><div class="card-title">Домашние задания</div><div class="card-sub">Сдача, дедлайны и результаты</div></div>' +
      (isT ? '<button class="btn btn-sm btn-soft" style="margin-left:auto" data-act="add-assignment" data-course="' + c.id + '">' + icon('plus') + ' Создать</button>' : '') +
      '</div>' + (rows || '<div class="empty"><div class="e-ico">' + icon('tasks') + '</div><div class="e-title">Задания отсутствуют</div></div>') + '</div>';
  }
  if (ui.courseTab === 'videos') {
    const vids = materialsOf(c.id).filter((m) => m.type === 'video');
    return videoGrid(vids.map((m) => ({ m, course: c })));
  }
  if (ui.courseTab === 'students') {
    const enrs = db.enrollments.filter((x) => x.courseId === c.id);
    const rows = enrs.map((en) => {
      const st = userById(en.studentId);
      const avg = avgPercent(st.id, c.id);
      return '<div class="row-item"><span class="avatar sm" style="background:' + st.color + '">' + initials(st.name) + '</span>' +
        '<div class="row-main"><div class="row-title">' + esc(st.name) + '</div><div class="row-sub"><span>' + esc(st.email) + '</span><span>осталось ' + en.lessonsLeft + ' из ' + en.lessonsTotal + '</span></div></div>' +
        '<div class="row-side"><span class="badge ' + (avg == null ? 'ghost' : avg >= 80 ? 'ok' : 'warn') + '">' + (avg == null ? 'нет работ' : avg + '%') + '</span><button class="btn btn-sm" data-act="student-open" data-id="' + st.id + '">Профиль</button></div></div>';
    }).join('');
    return '<div class="card"><div class="card-head"><div><div class="card-title">Обучающиеся курса</div><div class="card-sub">' + enrs.length + ' ' + plural(enrs.length, 'человек', 'человека', 'человек') + '</div></div>' +
      '<div class="join-tools"><span class="join-code">Код курса: <b>' + esc(c.joinCode || '—') + '</b></span>' +
        '<button class="btn btn-sm" data-act="copy-join" data-code="' + esc(c.joinCode || '') + '">' + icon('copy') + ' Копировать</button>' +
        '<button class="btn btn-sm btn-primary" data-act="enroll-student" data-course="' + c.id + '">' + icon('plus') + ' Добавить</button>' +
      '</div></div>' +
      (rows || '<div class="empty"><div class="e-ico">' + icon('users') + '</div><div class="e-title">Обучающиеся ещё не добавлены</div><div class="e-sub">Передайте код курса или добавьте обучающегося по адресу электронной почты.</div></div>') + '</div>';
  }
  return '';
}

/* ================= Домашние задания (ученик) ================= */
function viewHomework(user) {
  const items = studentAssignments(user);
  const todo = items.filter((x) => !x.sub);
  const pending = items.filter((x) => x.sub && x.sub.status === 'submitted');
  const checked = items.filter((x) => x.sub && x.sub.status === 'checked');
  const section = (title, sub, list, emptyText) => '<div class="card"><div class="card-head"><div><div class="card-title">' + title + '</div><div class="card-sub">' + sub + '</div></div></div>' +
    (list.length ? list.map((x) => homeworkCard(x)).join('') : '<div class="empty"><div class="e-title">' + emptyText + '</div></div>') + '</div>';
  return pageHead('Учебный процесс', 'Домашние задания', 'Работы принимаются в виде текста или файла. Преподаватель проверяет их и оставляет комментарий.',
      '<a class="btn" href="#/videos">' + icon('play') + ' Записи уроков</a>') +
    '<div class="grid grid-3 kpi-grid" style="margin-bottom:18px">' +
      '<div class="kpi"><div class="kpi-label">К сдаче</div><div class="kpi-num">' + todo.length + '</div><div class="kpi-foot">' + (todo.filter((x) => daysDiff(x.a.due) < 0).length ? 'есть просроченные' : 'все в срок') + '</div></div>' +
      '<div class="kpi"><div class="kpi-label">На проверке</div><div class="kpi-num">' + pending.length + '</div><div class="kpi-foot">ожидают преподавателя</div></div>' +
      '<div class="kpi"><div class="kpi-label">Проверено</div><div class="kpi-num">' + checked.length + '</div><div class="kpi-foot">с оценкой и комментарием</div></div>' +
    '</div>' +
    '<div class="stack">' +
      section('Требуется сдать', 'Контрольные сроки по вашим курсам', todo, 'Задолженностей нет') +
      (pending.length ? section('На проверке', 'Работа направлена преподавателю', pending, '') : '') +
      section('Проверено', 'Оценки и комментарии', checked.slice().reverse(), 'Проверенных работ пока нет') +
    '</div>';
}
function homeworkCard(x) {
  const info = dueInfo(x.a.due, x.sub && x.sub.status === 'checked');
  const d = new Date(x.a.due);
  let side;
  if (x.sub && x.sub.status === 'checked') {
    side = '<span class="badge ok">' + x.sub.score + '/' + x.a.maxScore + '</span><button class="btn btn-sm" data-act="assignment-open" data-id="' + x.a.id + '">Посмотреть</button>';
  } else if (x.sub) {
    side = '<span class="badge warn">На проверке</span><button class="btn btn-sm" data-act="assignment-open" data-id="' + x.a.id + '">Посмотреть</button>';
  } else {
    side = '<span class="due-pill ' + info.cls + '">' + info.text + '</span><button class="btn btn-sm btn-primary" data-act="assignment-open" data-id="' + x.a.id + '">Сдать работу</button>';
  }
  return '<div class="hw-card"><div class="hw-date"><div class="d">' + d.getDate() + '</div><div class="m">' + MONTHS_SHORT[d.getMonth()] + '</div></div>' +
    '<div class="hw-main"><div class="hw-title">' + esc(x.a.title) + '</div>' +
      '<div class="hw-meta"><span class="chip"><span class="dot-c" style="background:' + x.course.color + '"></span>' + esc(x.course.code) + '</span><span>макс. ' + x.a.maxScore + '</span>' +
      (x.sub && x.sub.status === 'checked' && x.sub.feedback ? '<span>·</span><span>«' + esc(x.sub.feedback.slice(0, 60)) + (x.sub.feedback.length > 60 ? '…' : '') + '»</span>' : '') +
      '</div></div>' +
    '<div class="hw-side">' + side + '</div></div>';
}

/* ================= Проверка работ (преподаватель) ================= */
function viewReview(user) {
  const all = teacherSubmissions(user.id);
  const queue = all.filter((s) => s.status === 'submitted').sort((a, b) => new Date(a.submittedAt) - new Date(b.submittedAt));
  const checked = all.filter((s) => s.status === 'checked').sort((a, b) => new Date(b.checkedAt) - new Date(a.checkedAt));
  const courses = coursesFor(user);
  const filtered = ui.reviewCourse === 'all' ? queue : queue.filter((s) => {
    const a = assignmentById(s.assignmentId);
    return a && a.courseId === ui.reviewCourse;
  });
  const chip = (id, label, count) => '<button class="chip link' + (ui.reviewCourse === id ? '' : '') + '" data-act="review-filter" data-course="' + id + '" style="' + (ui.reviewCourse === id ? 'background:#e9edff;border-color:#c9d3ff;color:#2239a8;font-weight:600' : '') + '">' + esc(label) + (count != null ? ' · ' + count : '') + '</button>';

  const queueHTML = filtered.length ? filtered.map((s) => {
    const st = userById(s.studentId), a = assignmentById(s.assignmentId), c = a ? courseById(a.courseId) : null;
    return '<div class="card card-pad" style="display:flex;gap:14px;align-items:flex-start;flex-wrap:wrap">' +
      '<span class="avatar" style="background:' + st.color + '">' + initials(st.name) + '</span>' +
      '<div style="flex:1;min-width:200px"><div style="font-size:14px;font-weight:600">' + esc(st.name) + '</div>' +
        '<div class="small muted" style="margin-top:2px">' + esc(a ? a.title : '') + ' · <span class="chip" style="height:20px;font-size:11px"><span class="dot-c" style="background:' + (c ? c.color : '#888') + '"></span>' + esc(c ? c.code : '') + '</span></div>' +
        '<div class="small muted" style="margin-top:6px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">' + esc(s.body || s.file ? (s.body || 'Работа приложена файлом') : 'Без комментария') + '</div>' +
        '<div class="small muted" style="margin-top:6px">' + icon('clock') + ' сдано ' + timeAgo(s.submittedAt) + (s.file ? ' · ' + esc(s.file.name) : '') + '</div></div>' +
      '<button class="btn btn-primary" data-act="review-open" data-id="' + s.id + '">Проверить работу</button>' +
    '</div>';
  }).join('') : '<div class="card"><div class="empty"><div class="e-ico">' + icon('check') + '</div><div class="e-title">Работ, ожидающих проверки, нет</div><div class="e-sub">' + (ui.reviewCourse !== 'all' ? 'По данному курсу все работы проверены.' : 'Все поступившие работы проверены.') + '</div></div></div>';

  const checkedRows = checked.slice(0, 6).map((s) => {
    const st = userById(s.studentId), a = assignmentById(s.assignmentId), c = a ? courseById(a.courseId) : null;
    return '<div class="row-item"><span class="avatar sm" style="background:' + st.color + '">' + initials(st.name) + '</span>' +
      '<div class="row-main"><div class="row-title">' + esc(st.name) + '</div><div class="row-sub"><span>' + esc(a ? a.title : '') + '</span><span class="chip"><span class="dot-c" style="background:' + (c ? c.color : '#888') + '"></span>' + esc(c ? c.code : '') + '</span></div></div>' +
      '<div class="row-side"><span class="badge ok">' + s.score + '/' + (a ? a.maxScore : 10) + '</span><span class="small muted">' + timeAgo(s.checkedAt) + '</span><button class="btn btn-sm btn-ghost" data-act="review-open" data-id="' + s.id + '">Открыть</button></div></div>';
  }).join('');

  return pageHead('Работы обучающихся', 'Проверка работ', 'Откройте работу, выставьте балл и оставьте комментарий. Обучающийся увидит оценку в личном кабинете.',
      '<div class="chip">' + icon('clock') + ' ' + queue.length + ' в очереди</div>') +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px">' + chip('all', 'Все курсы', queue.length) + courses.map((c) => chip(c.id, c.code, queue.filter((s) => { const a = assignmentById(s.assignmentId); return a && a.courseId === c.id; }).length)).join('') + '</div>' +
    '<div class="stack">' + queueHTML + '</div>' +
    '<div class="card" style="margin-top:18px"><div class="card-head"><div><div class="card-title">Недавно проверено</div><div class="card-sub">Последние 6 работ</div></div></div>' + (checkedRows || '<div class="empty"><div class="e-title">Проверенных работ пока нет</div></div>') + '</div>';
}

/* ================= Записи уроков ================= */
function videoGrid(items) {
  if (!items.length) return '<div class="card"><div class="empty"><div class="e-ico">' + icon('play') + '</div><div class="e-title">Записи отсутствуют</div><div class="e-sub">Записи занятий будут доступны после проведения уроков.</div></div></div>';
  return '<div class="video-grid">' + items.map((x) => {
    const m = x.m, c = x.course;
    return '<div class="video-card" data-act="video-open" data-id="' + m.id + '" role="button" tabindex="0" aria-label="Смотреть запись: ' + esc(m.title) + '">' +
      '<div class="video-poster" style="--c:' + c.color + '"><span class="code">' + esc(c.code) + '</span><span class="video-play">' + icon('play') + '</span>' + (m.duration ? '<span class="video-duration">' + esc(m.duration) + '</span>' : '') + '</div>' +
      '<div class="video-body"><div class="video-title">' + esc(m.title) + '</div><div class="video-meta"><span>' + fmtDate(m.createdAt) + '</span><span>·</span><span>' + esc(c.title) + '</span></div></div>' +
    '</div>';
  }).join('') + '</div>';
}
function viewVideos(user) {
  const items = allStudentMaterials(user).filter((x) => x.m.type === 'video');
  return pageHead('Видеоматериалы', 'Записи уроков', 'Записи занятий и разборов доступны в период действия абонемента.', '<div class="chip">' + icon('play') + ' ' + items.length + ' ' + plural(items.length, 'запись', 'записи', 'записей') + '</div>') +
    videoGrid(items);
}

/* ================= Расписание ================= */
function weekStart(offset) {
  const d = new Date();
  const wd = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - wd);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + offset * 7);
  return d;
}
function weekRange(offset) {
  const start = weekStart(offset);
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  const last = new Date(end);
  last.setDate(last.getDate() - 1);
  const label = start.getMonth() === last.getMonth()
    ? start.getDate() + '–' + last.getDate() + ' ' + MONTHS[start.getMonth()]
    : start.getDate() + ' ' + MONTHS_SHORT[start.getMonth()] + ' – ' + last.getDate() + ' ' + MONTHS_SHORT[last.getMonth()];
  return { start, end, last, label };
}
function viewSchedule(user) {
  const range = weekRange(ui.weekOffset);
  const ids = coursesFor(user).map((c) => c.id);
  const lessons = db.lessons.filter((l) => ids.includes(l.courseId));
  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(range.start);
    d.setDate(d.getDate() + i);
    days.push(d);
  }
  const today = new Date();
  const cols = days.map((d) => {
    const list = lessons.filter((l) => sameDay(l.start, d)).sort((a, b) => new Date(a.start) - new Date(b.start));
    const events = list.length ? list.map((l) => {
      const c = courseById(l.courseId);
      const past = new Date(l.start).getTime() < Date.now();
      return '<div class="event' + (past ? ' past' : '') + '" style="--c:' + c.color + '" data-act="lesson-open" data-id="' + l.id + '" role="button" tabindex="0">' +
        '<div class="event-time">' + fmtTime(l.start) + ' · ' + l.durationMin + ' мин</div>' +
        '<div class="event-title">' + esc(l.title) + '</div>' +
        '<div class="event-course">' + esc(c.code) + ' · ' + esc(c.title.split(' · ')[0]) + '</div></div>';
    }).join('') : '<div class="day-empty">—</div>';
    return '<div class="day-col' + (sameDay(d, today) ? ' today' : '') + '"><div class="day-head"><span class="wd">' + WEEKDAYS_SHORT[(d.getDay() + 6) % 7] + '</span><span class="dn">' + d.getDate() + '</span></div><div class="day-events">' + events + '</div></div>';
  }).join('');
  return pageHead('Расписание', 'Неделя ' + range.label, user.role === 'teacher' ? 'Занятия ваших курсов. Ссылка на комнату открывается в новой вкладке.' : 'Занятия по вашим курсам. Подключение к видеокомнате доступно в этом разделе.',
      (user.role === 'teacher' ? '<button class="btn btn-primary" data-act="add-lesson">' + icon('plus') + ' Назначить занятие</button>' : '')) +
    '<div class="week-bar">' +
      '<button class="icon-btn" data-act="week" data-delta="-1" aria-label="Предыдущая неделя">' + icon('arrowLeft') + '</button>' +
      '<button class="icon-btn" data-act="week" data-delta="1" aria-label="Следующая неделя">' + icon('arrowRight') + '</button>' +
      '<button class="btn btn-sm" data-act="week" data-delta="0">Сегодня</button>' +
      '<div style="margin-left:auto;display:flex;gap:14px;flex-wrap:wrap" class="small muted">' + coursesFor(user).map((c) => '<span style="display:inline-flex;align-items:center;gap:6px"><span style="width:8px;height:8px;border-radius:2px;background:' + c.color + '"></span>' + esc(c.code) + '</span>').join('') + '</div>' +
    '</div>' +
    '<div class="week-grid">' + cols + '</div>' +
    '<p class="small muted" style="margin-top:14px">Время указано в часовом поясе вашего устройства. Zoom и другие видеокомнаты открываются в новой вкладке.</p>';
}

/* ================= Абонемент ================= */
function viewBilling(user) {
  const enrs = enrollmentsFor(user.id);
  if (!enrs.length) return pageHead('Абонемент', 'Оплата занятий', 'Оформите абонемент, чтобы открыть материалы и домашние задания.') + '<div class="card"><div class="empty"><div class="e-ico">' + icon('card') + '</div><div class="e-title">Вы пока не записаны на курсы</div><div class="e-sub">Присоединитесь к курсу по коду преподавателя, чтобы оформить абонемент.</div><button class="btn btn-primary" style="margin-top:14px" data-act="join-course">' + icon('plus') + ' Присоединиться к курсу</button></div></div>';
  const selectedId = ui.billingCourse && enrs.some((e) => e.courseId === ui.billingCourse) ? ui.billingCourse : enrs[0].courseId;
  const e = enrollmentOf(user.id, selectedId);
  const c = courseById(selectedId);
  const used = e.lessonsTotal - e.lessonsLeft;
  const payments = db.payments.filter((p) => p.studentId === user.id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const switcher = enrs.length > 1 ? '<div class="toolbar" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px">' + enrs.map((en) => {
    const cc = courseById(en.courseId);
    const active = en.courseId === selectedId;
    return '<button class="chip link" data-act="billing-course" data-id="' + en.courseId + '" style="' + (active ? 'background:#e9edff;border-color:#c9d3ff;color:#2239a8;font-weight:600' : '') + '"><span class="dot-c" style="background:' + cc.color + '"></span>' + esc(cc.title) + '</button>';
  }).join('') + '</div>' : '';

  return pageHead('Оплата занятий', 'Абонемент', 'Баланс занятий, продление и история платежей. В демонстрационной версии оплата имитируется, реальные списания не производятся.') +
    switcher +
    '<div class="plan-current">' +
      '<div class="label">Активный абонемент · ' + esc(c.code) + '</div>' +
      '<div class="big">' + (e.lessonsTotal ? e.lessonsLeft + ' ' + plural(e.lessonsLeft, 'занятие', 'занятия', 'занятий') + ' осталось' : 'Абонемент не оформлен') + '</div>' +
      '<div class="sub">' + (e.lessonsTotal ? esc(c.title) + ' · тариф «' + esc(e.planName) + '» · действует до ' + fmtDate(e.paidUntil) : 'Выберите пакет занятий, чтобы начать обучение по курсу «' + esc(c.title) + '».') + '</div>' +
      (e.lessonsTotal ? '<div class="meter" style="margin-top:16px"><div class="progress"><div class="progress-bar" style="width:' + planProgress(e) + '%"></div></div><span class="meter-num">' + used + ' из ' + e.lessonsTotal + ' использовано</span></div>' : '') +
      '<div class="actions"><button class="btn btn-primary" data-act="pay-open" data-course="' + c.id + '">' + (e.lessonsTotal ? 'Продлить абонемент' : 'Оформить абонемент') + '</button><a class="btn" href="#/schedule">Расписание</a></div>' +
    '</div>' +
    '<div class="section-head"><div class="section-title">Тарифы</div><span class="small muted">Чем больше пакет, тем ниже цена занятия</span></div>' +
    '<div class="plan-grid">' + PLANS.map((p) => {
      const per = Math.round(p.price / p.lessons);
      return '<div class="plan-card' + (p.popular ? ' popular' : '') + '">' + (p.popular ? '<span class="plan-flag">Рекомендуемый тариф</span>' : '') +
        '<div class="plan-name">' + p.name + '</div>' +
        '<div class="plan-price">' + p.price.toLocaleString('ru-RU') + ' ₽</div>' +
        '<div class="plan-per">' + per.toLocaleString('ru-RU') + ' ₽ за занятие · ' + p.note + '</div>' +
        '<ul class="plan-feats">' + p.feats.map((f) => '<li>' + icon('check') + '<span>' + esc(f) + '</span></li>').join('') + '</ul>' +
        '<button class="btn ' + (p.popular ? 'btn-primary' : '') + ' btn-block" style="margin-top:auto" data-act="pay-open" data-course="' + c.id + '" data-plan="' + p.id + '">Выбрать «' + p.name + '»</button>' +
      '</div>';
    }).join('') + '</div>' +
    '<div class="card" style="margin-top:18px"><div class="card-head"><div><div class="card-title">История платежей</div><div class="card-sub">Демонстрационные операции</div></div></div>' +
      (payments.length ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Дата</th><th>Курс</th><th>Тариф</th><th>Сумма</th><th>Способ</th></tr></thead><tbody>' +
        payments.map((p) => '<tr><td class="nowrap">' + fmtDate(p.createdAt) + '</td><td>' + esc(courseById(p.courseId) ? courseById(p.courseId).title : '—') + '</td><td>' + esc(p.planName) + '</td><td class="nowrap"><b>' + p.amount.toLocaleString('ru-RU') + ' ₽</b></td><td class="muted">' + esc(p.method) + '</td></tr>').join('') +
      '</tbody></table></div>' : '<div class="empty"><div class="e-title">Платежей ещё не было</div></div>') +
      '<div style="padding:12px 20px"><div class="notice warn">' + icon('alert') + '<span>Демонстрационный режим: форма проверяет заполнение полей, но не обращается к платёжному сервису. Для приёма реальных платежей требуются эквайринг и серверная часть.</span></div></div>' +
    '</div>';
}

/* ================= Обучающиеся (преподаватель) ================= */
function viewStudents(user) {
  const students = studentsOfTeacher(user.id);
  const rows = students.map((st) => {
    const enrs = db.enrollments.filter((e) => e.studentId === st.id && coursesFor(user).some((c) => c.id === e.courseId));
    const avg = avgOfStudent(st.id);
    const last = lastActivityOf(st.id);
    const left = enrs.reduce((acc, e) => acc + e.lessonsLeft, 0);
    return '<tr data-search="' + esc((st.name + ' ' + st.email).toLowerCase()) + '">' +
      '<td><div style="display:flex;align-items:center;gap:9px"><span class="avatar sm" style="background:' + st.color + '">' + initials(st.name) + '</span><div><div style="font-weight:600">' + esc(st.name) + '</div><div class="small muted">' + esc(st.email) + '</div></div></div></td>' +
      '<td><div style="display:flex;gap:5px;flex-wrap:wrap">' + enrs.map((e) => { const c = courseById(e.courseId); return '<span class="chip"><span class="dot-c" style="background:' + c.color + '"></span>' + esc(c.code) + '</span>'; }).join('') + '</div></td>' +
      '<td><b>' + left + '</b> <span class="small muted">' + plural(left, 'занятие', 'занятия', 'занятий') + '</span></td>' +
      '<td>' + (avg == null ? '<span class="muted">—</span>' : '<span class="badge ' + (avg >= 80 ? 'ok' : 'warn') + '">' + avg + '%</span>') + '</td>' +
      '<td class="small muted nowrap">' + (last ? timeAgo(last) : 'нет работ') + '</td>' +
      '<td style="text-align:right"><button class="btn btn-sm" data-act="student-open" data-id="' + st.id + '">Профиль</button></td></tr>';
  }).join('');
  return pageHead('Преподавание', 'Обучающиеся', students.length + ' ' + plural(students.length, 'обучающийся', 'обучающихся', 'обучающихся') + ' на ' + coursesFor(user).length + ' ' + plural(coursesFor(user).length, 'курсе', 'курсах', 'курсах') + '. Средний результат считается по проверенным работам.',
      '<button class="btn" data-act="add-assignment">' + icon('plus') + ' Задание</button>') +
    '<div class="card"><div class="card-head"><div class="card-title">Список обучающихся</div>' +
      '<div style="margin-left:auto;position:relative"><span style="position:absolute;left:10px;top:9px;color:#8b93a7">' + icon('search', 'search-ico') + '</span><input class="input" id="studentSearch" placeholder="Поиск по обучающимся" style="padding-left:34px;width:240px;height:34px" aria-label="Поиск по обучающимся"></div>' +
    '</div><div class="table-wrap"><table class="data-table"><thead><tr><th>Обучающийся</th><th>Курсы</th><th>Осталось</th><th>Средний балл</th><th>Активность</th><th></th></tr></thead><tbody id="studentsBody">' +
      (rows || '<tr><td colspan="6"><div class="empty"><div class="e-title">Обучающиеся отсутствуют</div></div></td></tr>') +
    '</tbody></table></div></div>';
}
















/* ================= Заявка на роль преподавателя ================= */
function viewRoleRequest(user) {
  if (user.role === 'teacher' || user.isOwner) {
    return pageHead('Роль', 'Роль преподавателя', 'Ваша учётная запись уже имеет доступ преподавателя.',
      '<a class="btn btn-primary" href="#/dashboard">Перейти в кабинет</a>');
  }
  if (remote.roleRequest === undefined) {
    fetchMyRoleRequest().then(function () {
      if (currentPath() === '/role-request') repaint();
    });
    return pageHead('Заявка', 'Заявка на роль преподавателя', 'Загрузка данных…');
  }
  const rq = remote.roleRequest;
  if (!rq) {
    return pageHead('Заявка', 'Заявка не найдена', 'Заявка на роль преподавателя не обнаружена.',
      '<a class="btn" href="#/dashboard">В кабинет</a>');
  }
  let statusBlock = '';
  if (rq.status === 'approved') {
    statusBlock = '<div class="notice" style="background:var(--ok-soft);border-color:#c8e9d8;color:#10633f">' + icon('check') +
      '<span><b>Заявка принята.</b> Роль преподавателя подтверждена. Обновите статус или войдите снова, чтобы открыть преподавательские разделы.</span></div>' +
      '<div class="btn-row" style="margin-top:14px"><button class="btn btn-primary" data-act="refresh-role">Обновить статус</button><a class="btn" href="#/dashboard">В кабинет</a></div>';
  } else if (rq.status === 'rejected') {
    statusBlock = '<div class="notice warn">' + icon('alert') +
      '<span><b>Заявка отклонена.</b> Роль преподавателя не назначена. По вопросам обратитесь к владельцу платформы.</span></div>' +
      '<div class="btn-row" style="margin-top:14px"><a class="btn" href="#/dashboard">В кабинет</a></div>';
  } else {
    statusBlock = '<div class="badge warn">На рассмотрении</div><span class="small muted" style="margin-left:8px">от ' + fmtDate(rq.created_at) + '</span>';
  }
  let commentBlock = '';
  if (rq.status === 'pending') {
    if (!rq.comment) {
      commentBlock = '<div class="card" style="margin-top:16px"><div class="card-head"><div><div class="card-title">Комментарий для владельца</div><div class="card-sub">Необязательно. Отправляется один раз.</div></div></div><div class="card-body">' +
        '<form data-form="role-comment">' +
          '<div class="field"><label class="label" for="roleComment">Что следует указать в заявке</label><textarea class="textarea" id="roleComment" name="comment" placeholder="Например: преподаю математику, стаж 6 лет, планирую вести подготовку к ЕГЭ."></textarea></div>' +
          '<button class="btn btn-primary" type="submit">Добавить</button>' +
        '</form></div></div>';
    } else {
      commentBlock = '<div class="card" style="margin-top:16px"><div class="card-head"><div><div class="card-title">Комментарий отправлен</div><div class="card-sub">Изменить его нельзя</div></div></div><div class="card-body"><div class="work-box">' + esc(rq.comment) + '</div></div></div>';
    }
  }
  return pageHead('Заявка', 'Заявка на роль преподавателя',
      'Заявка направлена владельцу платформы. После принятия решения роль обновится при следующем входе или обновлении страницы.',
      '<a class="btn" href="#/dashboard">В кабинет</a>') +
    '<div class="card card-pad onboarding"><div class="kicker">Статус заявки</div><h2 class="onboarding-title">Рассмотрение заявки</h2>' +
      '<p class="onboarding-text">Владелец платформы проверит заявку и примет решение. До этого доступны материалы и задания как обучающемуся.</p>' +
      '<div style="margin-top:14px">' + statusBlock + '</div></div>' +
    commentBlock;
}

/* ================= Администрирование ================= */
function loadAdminData() {
  fetchAdminData().then(function () {
    if (currentPath() === '/admin') repaint();
  }).catch(function (e) {
    toast('Не удалось загрузить данные администрирования. ' + (e && e.message ? e.message : ''), 'err');
  });
}

function viewAdmin(user) {
  if (!isAdmin(user)) {
    return pageHead('Доступ', 'Нет доступа', 'Раздел доступен только владельцу и администраторам платформы.',
      '<a class="btn" href="#/dashboard">В кабинет</a>');
  }
  if (!remote.admin) {
    loadAdminData();
    return pageHead('Управление', 'Администрирование', 'Загрузка данных…');
  }
  const reqs = remote.admin.requests;
  const users = remote.admin.profiles;
  const anns = remote.admin.announcements;
  const pending = reqs.filter(function (r) { return r.status === 'pending'; });
  const tab = ui.adminTab || 'requests';
  const tabs = [
    { id: 'requests', label: 'Заявки', count: pending.length },
    { id: 'users', label: 'Пользователи', count: users.length },
    { id: 'messages', label: 'Сообщения', count: anns.length },
  ].map(function (t) {
    return '<button class="tab' + (tab === t.id ? ' active' : '') + '" data-act="admin-tab" data-tab="' + t.id + '">' + t.label + '<span class="tab-count">' + t.count + '</span></button>';
  }).join('');

  let content = '';
  if (tab === 'requests') {
    const cards = pending.map(function (r) {
      return '<div class="card card-pad admin-request">' +
        '<div class="admin-request-head"><div><div class="admin-name">' + esc(r.name) + '</div><div class="small muted">' + esc(r.email) + ' · ' + fmtDate(r.created_at) + '</div><div class="small muted admin-request-role">Просит роль: преподаватель</div></div><span class="badge warn">Ожидает</span></div>' +
        '<div class="admin-comment">' + (r.comment ? esc(r.comment) : '<span class="muted">Комментарий не указан</span>') + '</div>' +
        '<div class="btn-row"><button class="btn btn-primary btn-sm" data-act="admin-decide" data-id="' + r.id + '" data-decision="approved">Принять</button>' +
        '<button class="btn btn-danger btn-sm" data-act="admin-decide" data-id="' + r.id + '" data-decision="rejected">Отклонить</button></div></div>';
    }).join('');
    const history = reqs.filter(function (r) { return r.status !== 'pending'; }).slice(0, 12);
    content = '<div class="stack">' +
      (cards || '<div class="card"><div class="empty"><div class="e-ico">' + icon('check') + '</div><div class="e-title">Новых заявок нет</div><div class="e-sub">Заявки на роль преподавателя появятся здесь.</div></div></div>') +
      '<div class="card"><div class="card-head"><div><div class="card-title">История заявок</div><div class="card-sub">Последние решения</div></div></div>' +
        (history.length ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Пользователь</th><th>Дата</th><th>Статус</th></tr></thead><tbody>' +
          history.map(function (r) {
            return '<tr><td><div style="font-weight:600">' + esc(r.name) + '</div><div class="small muted">' + esc(r.email) + '</div></td><td class="small muted">' + fmtDate(r.created_at) + '</td><td><span class="badge ' + (r.status === 'approved' ? 'ok' : 'danger') + '">' + (r.status === 'approved' ? 'Принята' : 'Отклонена') + '</span></td></tr>';
          }).join('') + '</tbody></table></div>' : '<div class="empty"><div class="e-title">Решений пока нет</div></div>') +
      '</div></div>';
  } else if (tab === 'users') {
    const rows = users.map(function (p) {
      const owner = !!p.is_owner;
      const admin = !!p.is_admin;
      const actions = owner ? '<span class="badge brand">Владелец</span>' :
        '<div class="btn-row" style="justify-content:flex-end">' +
          '<button class="btn btn-sm" data-act="admin-toggle" data-id="' + p.id + '" data-value="' + (admin ? '0' : '1') + '">' + (admin ? 'Снять администратора' : 'Назначить администратором') + '</button>' +
          '<button class="btn btn-sm" data-act="admin-role" data-id="' + p.id + '" data-role="' + (p.role === 'teacher' ? 'student' : 'teacher') + '">' + (p.role === 'teacher' ? 'Сделать обучающимся' : 'Сделать преподавателем') + '</button>' +
        '</div>';
      return '<tr><td><div style="font-weight:600">' + esc(p.name) + (owner ? ' <span class="badge brand">владелец</span>' : admin ? ' <span class="badge warn">админ</span>' : '') + '</div><div class="small muted">' + esc(p.email) + '</div></td>' +
        '<td><span class="badge ' + (p.role === 'teacher' ? 'ok' : 'ghost') + '">' + (p.role === 'teacher' ? 'Преподаватель' : 'Обучающийся') + '</span></td>' +
        '<td class="small muted">' + fmtDate(p.created_at) + '</td><td>' + actions + '</td></tr>';
    }).join('');
    content = '<div class="card"><div class="card-head"><div><div class="card-title">Пользователи платформы</div><div class="card-sub">' + users.length + ' ' + plural(users.length, 'учётная запись', 'учётные записи', 'учётных записей') + '</div></div></div>' +
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Пользователь</th><th>Роль</th><th>Регистрация</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
  } else {
    content = '<div class="split"><div class="card card-pad"><div class="kicker">Рассылка</div><h2 class="onboarding-title">Сообщение всем</h2>' +
      '<form data-form="broadcast" style="margin-top:14px"><div class="field"><label class="label" for="bcTitle">Заголовок</label><input class="input" id="bcTitle" name="title" placeholder="Например, изменение расписания"></div>' +
      '<div class="field"><label class="label" for="bcBody">Текст сообщения</label><textarea class="textarea" id="bcBody" name="body" placeholder="Сообщение увидят все пользователи платформы" required></textarea></div>' +
      '<button class="btn btn-primary" type="submit">Отправить всем</button></form></div>' +
      '<div class="card"><div class="card-head"><div class="card-title">Последние сообщения</div></div>' +
        (anns.length ? anns.slice(0, 10).map(function (a) {
          return '<div class="row-item"><div class="row-ico">' + icon('bell') + '</div><div class="row-main"><div class="row-title">' + esc(a.title || 'Сообщение администрации') + '</div><div class="row-sub"><span>' + esc(String(a.body || '').slice(0, 120)) + '</span><span>' + timeAgo(a.created_at) + '</span></div></div></div>';
        }).join('') : '<div class="empty"><div class="e-title">Сообщений пока нет</div></div>') +
      '</div></div>';
  }
  return pageHead('Управление', 'Администрирование', 'Заявки на роль преподавателя, управление администраторами и рассылка сообщений.',
      '<div class="chip">' + icon('shield') + ' ' + (user.isOwner ? 'Владелец' : 'Администратор') + '</div>') +
    '<div class="grid grid-3 kpi-grid" style="margin-bottom:18px">' +
      '<div class="kpi"><div class="kpi-label">Заявки</div><div class="kpi-num">' + pending.length + '</div><div class="kpi-foot">ожидают решения</div></div>' +
      '<div class="kpi"><div class="kpi-label">Пользователи</div><div class="kpi-num">' + users.length + '</div><div class="kpi-foot">всего учётных записей</div></div>' +
      '<div class="kpi"><div class="kpi-label">Сообщения</div><div class="kpi-num">' + anns.length + '</div><div class="kpi-foot">опубликовано</div></div>' +
    '</div>' +
    '<div class="tabs">' + tabs + '</div>' + content;
}
