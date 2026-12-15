'use strict';

const prefs = TahajjiSettings;
const byId = id => document.getElementById(id);
const master = byId('switchActive');
const site = byId('switchSite');
const radios = document.getElementsByName('fontSelect');
let settings;
let host = '';

function render(next) {
  settings = next;
  master.checked = next.active;
  master.disabled = false;
  byId('switchActiveLabel').textContent = next.active ? 'Enabled' : 'Disabled';
  site.disabled = !host || !next.active;
  site.checked = Boolean(host) && prefs.allows(next, host);
  byId('siteName').textContent = host || 'Unavailable on this page';
  byId('siteName').title = host;
  for (const radio of radios) radio.checked = radio.value === next.font;
  byId('fs-number').value = next.fontScale + '%';
  byId('lh-number').value = next.lineScale + '%';
}

const refresh = prefs.watch(render);

chrome.tabs.query({active: true, currentWindow: true}).then(([tab]) => {
  if (!/^https?:\/\//.test(tab?.url)) return;
  const url = new URL(tab.url);
  if (url.hostname === 'chromewebstore.google.com') return;
  host = prefs.hostname(url.origin);
  if (settings) render(settings);
});

async function save(operation) {
  byId('error').textContent = '';
  try {
    await operation;
  } catch {
    byId('error').textContent = 'Could not save changes. Try again.';
    await refresh();
  }
}

byId('settings').addEventListener('click', () => chrome.runtime.openOptionsPage());
master.addEventListener('change', () => save(chrome.storage.sync.set({active: master.checked})));

site.addEventListener('change', () => {
  const {siteMode} = settings;
  const key = siteMode === 'allow' ? 'allowSites' : 'blockSites';
  const list = settings[key];
  const matching = list.filter(domain => prefs.matches(host, domain));
  if (siteMode === 'all' && list.some(domain => !matching.includes(domain)) &&
      !confirm('This also restores your saved website exclusions. Continue?')) {
    return render(settings);
  }
  // A parent rule covers sibling sites too. Never silently change their access.
  if (siteMode !== 'all' && matching.some(domain => domain !== host) &&
      !confirm('Remove the rule for ' + matching.join(', ') + ' and all its subdomains?')) {
    return render(settings);
  }
  let updated = list;
  if (!matching.length) updated = [...list, host];
  else if (siteMode !== 'all') updated = list.filter(domain => !matching.includes(domain));
  save(chrome.storage.local.set({siteMode: siteMode === 'all' ? 'block' : siteMode, [key]: updated}));
});

for (const radio of radios) {
  radio.addEventListener('change', () => save(prefs.saveFont(settings, {font: radio.value})));
}

function adjust(key, step) {
  const value = Math.max(50, Math.min(150, settings[key] + step));
  settings[key] = value;
  render(settings);
  save(prefs.saveFont(settings, {[key]: value}));
}

byId('fs-increase').addEventListener('click', () => adjust('fontScale', 5));
byId('fs-decrease').addEventListener('click', () => adjust('fontScale', -5));
byId('lh-increase').addEventListener('click', () => adjust('lineScale', 5));
byId('lh-decrease').addEventListener('click', () => adjust('lineScale', -5));
