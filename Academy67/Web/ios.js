'use strict';
async function a67IOSRequest(url, options = {}) {
  const handler = window.webkit?.messageHandlers?.academyAPI;
  if (!handler) return fetch(url, options);
  if (options.signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  const headers = new Headers(options.headers || {});
  const payload = {
    url: String(url), method: options.method || 'GET',
    auth: headers.get('authorization') || '', prefer: headers.get('prefer') || '',
    body: typeof options.body === 'string' ? options.body : ''
  };
  let abort;
  try {
    const reply = await (options.signal ? Promise.race([
      handler.postMessage(payload),
      new Promise((_, reject) => {
        abort = () => reject(new DOMException('Aborted', 'AbortError'));
        options.signal.addEventListener('abort', abort, { once: true });
        if (options.signal.aborted) abort();
      })
    ]) : handler.postMessage(payload));
    const text = reply.text || '';
    return { ok: reply.status >= 200 && reply.status < 300, status: reply.status,
      text: async () => text, json: async () => JSON.parse(text) };
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new TypeError('Не удалось связаться с сервером');
  } finally { if (abort) options.signal.removeEventListener('abort', abort); }
}
async function a67IOSCopy(text) {
  const handler = window.webkit?.messageHandlers?.academyClipboard;
  if (handler) return handler.postMessage(String(text));
  return navigator.clipboard.writeText(text);
}
document.addEventListener('DOMContentLoaded', () => {
  const root = document.documentElement;
  const sync = () => {
    const handler = window.webkit?.messageHandlers?.academyAppearance;
    if (handler) handler.postMessage({ dark: root.dataset.theme === 'dark',
      motion: root.dataset.a67Motion !== 'off', glass: root.dataset.a67Effects !== 'off',
      intro: root.classList.contains('intro-active') }).catch(() => {});
  };
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['class','data-theme','data-a67-motion','data-a67-effects'] });
  sync();
}, { once:true });
