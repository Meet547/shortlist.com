// Analytics is limited to public editorial and tool landing pages.
export const publicAnalyticsPages = Object.freeze({
  '/': 'Shortlist resume review',
  '/ats-resume-checker/': 'ATS resume checker',
  '/resume-job-description-match/': 'Resume job description match',
  '/resume-parser/': 'Resume parser',
  '/resume-parser-vs-ats/': 'Resume parser vs ATS checker',
  '/resume-parsing-guide/': 'Resume parsing guide',
});

export function analyticsPage(pathname) {
  const path = pathname === '/' ? '/' : pathname.replace(/\/$/, '') + '/';
  return Object.hasOwn(publicAnalyticsPages, path)
    ? {page_location: 'https://www.shortlist.work.gd' + path, page_title: publicAnalyticsPages[path], page_referrer: ''}
    : null;
}

const measurementId = 'G-GXFEB0RNBZ';
const consentKey = 'shortlist-analytics-choice';
let loaded = false;
function readChoice() {
  try { return localStorage.getItem(consentKey); } catch { return null; }
}
function saveChoice(choice) {
  try { localStorage.setItem(consentKey, choice); } catch { /* Choice lasts for this page. */ }
}
function startAnalytics(page) {
  if (loaded) return;
  loaded = true;
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  gtag('js', new Date());
  gtag('set', page);
  gtag('config', measurementId, {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    ...page,
  });
  gtag('event', 'page_view', {...page, send_to: measurementId});
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
  document.head.append(script);
}

function initAnalytics() {
  const page = analyticsPage(location.pathname);
  if (!page) return;
  const style = document.createElement('style');
  style.textContent = `.shortlist-analytics-choice{position:fixed;bottom:12px;left:12px;right:12px;z-index:10000;max-width:520px;padding:16px;background:#242128;color:#fff;border:1px solid #706773;border-radius:10px;font:14px/1.5 system-ui,sans-serif;box-shadow:0 4px 20px #0003}.shortlist-analytics-choice p{margin:0 0 10px}.shortlist-analytics-choice button,.shortlist-analytics-settings{font:600 13px system-ui,sans-serif;cursor:pointer;border:1px solid #aaa;border-radius:5px;padding:8px 12px;margin-right:8px;background:#fff;color:#242128}.shortlist-analytics-settings{position:fixed;bottom:8px;right:8px;z-index:9999;margin:0}`;
  document.head.append(style);
  let banner;
  const settings = document.createElement('button');
  settings.type = 'button';
  settings.className = 'shortlist-analytics-settings';
  settings.textContent = 'Analytics settings';
  function showSettings() {
    if (banner) return;
    settings.remove();
    banner = document.createElement('section');
    banner.className = 'shortlist-analytics-choice';
    banner.setAttribute('aria-label', 'Analytics preferences');
    const description = document.createElement('p');
    description.textContent = 'Allow Google Analytics to measure visits to public Shortlist pages? Resume contents and URL parameters are excluded.';
    banner.append(description);
    for (const [label, choice] of [['Allow analytics', 'allow'], ['Decline', 'decline']]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', () => {
        const previous = readChoice();
        saveChoice(choice);
        banner.remove();
        banner = null;
        document.body.append(settings);
        if (choice === 'allow') startAnalytics(page);
        if (choice === 'decline' && (loaded || previous === 'allow')) location.reload();
      });
      banner.append(button);
    }
    document.body.append(banner);
  }
  settings.addEventListener('click', showSettings);
  const choice = readChoice();
  if (choice === 'allow') startAnalytics(page);
  if (choice === 'allow' || choice === 'decline') document.body.append(settings);
  else showSettings();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAnalytics, {once: true});
  else initAnalytics();
}
