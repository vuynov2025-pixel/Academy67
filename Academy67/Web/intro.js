(function () {
  var overlay = document.getElementById('introOverlay');
  var video = document.getElementById('introVideo');
  var logoImg = document.getElementById('introLogo');
  var skipBtn = document.getElementById('introSkip');
  var startBtn = document.getElementById('introStart');
  var appEl = document.getElementById('app');
  if (!overlay || !video) return;
  if (currentPath() === '/board' || !a67Prefs.intro()) { overlay.hidden = true; overlay.style.display = 'none'; return; }

  /* Положение логотипа в финальном кадре видео 1920×1080. */
  var LOGO_BOX = { x: 308, y: 406, w: 1310, h: 210 };
  var finished = false;

  document.documentElement.classList.add('intro-active');
  document.body.classList.add('intro-active');
  if (appEl) appEl.inert = true;

  function hideOverlay() {
    document.documentElement.classList.remove('intro-active');
    document.body.classList.remove('intro-active');
    if (appEl) appEl.inert = false;
    overlay.hidden = true;
    overlay.style.display = 'none';
  }

  function waitReady() {
    if (window.__A67_APP_READY) return Promise.resolve();
    return new Promise(function (resolve) {
      var done = false;
      function ok() {
        if (done) return;
        done = true;
        document.removeEventListener('a67:ready', ok);
        resolve();
      }
      document.addEventListener('a67:ready', ok);
      setTimeout(ok, 4000);
    });
  }

  /* Видео показывается с object-fit: contain, поэтому кадр вписан в экран
     без обрезки, а поля вокруг совпадают по цвету с фоном видео. */
  function computeSourceRect() {
    var vw = video.videoWidth || 1920;
    var vh = video.videoHeight || 1080;
    var W = window.innerWidth || document.documentElement.clientWidth;
    var H = window.innerHeight || document.documentElement.clientHeight;
    var scale = Math.min(W / vw, H / vh);
    var dw = vw * scale;
    var dh = vh * scale;
    var ox = (W - dw) / 2;
    var oy = (H - dh) / 2;
    return {
      left: ox + LOGO_BOX.x * scale,
      top: oy + LOGO_BOX.y * scale,
      width: LOGO_BOX.w * scale,
      height: LOGO_BOX.h * scale,
    };
  }

  function fadeOut() {
    if (!overlay.animate) { hideOverlay(); return; }
    try {
      var anim = overlay.animate(
        [{ opacity: 1 }, { opacity: 0 }],
        { duration: 420, easing: 'ease-out', fill: 'forwards' }
      );
      Promise.resolve(anim.finished).then(hideOverlay, hideOverlay);
    } catch (e) { hideOverlay(); }
  }

  function finish() {
    if (finished) return;
    finished = true;
    if (skipBtn) skipBtn.hidden = true;
    if (startBtn) startBtn.hidden = true;
    try { if (!video.ended) video.pause(); } catch (e) {}

    waitReady().then(function () {
      var target = document.querySelector('[data-intro-logo]');
      var src = computeSourceRect();
      if (!target || !logoImg || !src) { fadeOut(); return; }
      var dst = target.getBoundingClientRect();
      if (dst.width < 8 || dst.height < 8) { fadeOut(); return; }

      var bg = overlay.querySelector('.intro-bg');
      var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      var dur = reduce ? 260 : 820;

      logoImg.style.display = 'block';
      logoImg.style.left = src.left + 'px';
      logoImg.style.top = src.top + 'px';
      logoImg.style.width = src.width + 'px';
      logoImg.style.height = src.height + 'px';
      logoImg.style.transform = 'none';
      video.style.visibility = 'hidden';
      target.style.visibility = 'hidden';
      /* Принудительный reflow, чтобы анимация стартовала из исходной точки. */
      logoImg.getBoundingClientRect();

      var dx = (dst.left + dst.width / 2) - (src.left + src.width / 2);
      var dy = (dst.top + dst.height / 2) - (src.top + src.height / 2);
      var scale = dst.width / src.width;

      var logoAnim = null;
      try {
        logoAnim = logoImg.animate([
          { transform: 'translate(0px, 0px) scale(1)' },
          { transform: 'translate(' + dx + 'px, ' + dy + 'px) scale(' + scale + ')' },
        ], { duration: dur, easing: 'cubic-bezier(.22,.9,.25,1)', fill: 'forwards' });
      } catch (e) {}

      var bgAnim = null;
      if (bg && bg.animate) {
        try {
          bgAnim = bg.animate(
            [{ opacity: 1 }, { opacity: 0 }],
            {
              duration: Math.max(180, Math.round(dur * 0.78)),
              delay: reduce ? 0 : 70,
              easing: 'cubic-bezier(.3,.6,.3,1)',
              fill: 'forwards',
            }
          );
        } catch (e) {}
      }

      var waits = [];
      if (logoAnim && logoAnim.finished) waits.push(logoAnim.finished.catch(function () {}));
      if (bgAnim && bgAnim.finished) waits.push(bgAnim.finished.catch(function () {}));
      Promise.all(waits).then(function () {
        target.style.visibility = '';
        logoImg.style.display = 'none';
        hideOverlay();
      });
    });
  }

  function showStart() {
    if (finished) return;
    if (startBtn) startBtn.hidden = false;
    if (skipBtn) skipBtn.hidden = true;
  }

  if (skipBtn) skipBtn.addEventListener('click', finish);
  if (startBtn) {
    startBtn.addEventListener('click', function () {
      startBtn.hidden = true;
      if (skipBtn) skipBtn.hidden = false;
      var p = video.play();
      if (p && p.catch) p.catch(showStart);
    });
  }

  video.addEventListener('ended', finish);
  video.addEventListener('error', function () {
    if (finished) return;
    finished = true;
    hideOverlay();
  });

  try { video.currentTime = 0; } catch (e) {}
  var attempt = video.play();
  if (attempt && attempt.catch) attempt.catch(showStart);
})();
