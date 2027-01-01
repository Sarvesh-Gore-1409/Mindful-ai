import { dashboard } from './api.js';

const reason = new URLSearchParams(window.location.search).get('reason');
const message = document.querySelector('#reason');
if (message && reason === 'study') message.textContent = 'A study session is scheduled now.';
if (message && reason === 'limit') message.textContent = 'You reached your recreational browsing target for today.';

for (const [button, route] of [['study', 'timetable'], ['mochi', 'chatbot'], ['break', 'offline']] as const) {
  document.getElementById(button)?.addEventListener('click', () => {
    window.location.replace(`${dashboard}/${route}`);
  });
}
document.getElementById('continue')?.addEventListener('click', () => {
  void chrome.tabs.getCurrent().then((tab) => {
    if (tab?.id !== undefined) return chrome.tabs.remove(tab.id);
    window.close();
  }).catch(() => window.close());
});
