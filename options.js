'use strict';

const prefs = TahajjiSettings;
const byId = id => document.getElementById(id);
const sync = byId('syncFonts');
const modes = byId('modes');
const input = byId('website');
const sites = byId('sites');
const statusText = byId('status');
let settings;

function listKey() {
  return settings.siteMode === 'allow' ? 'allowSites' : 'blockSites';
}

function showError(message) {
  byId('error').textContent = message;
  input.setAttribute('aria-invalid', String(Boolean(message)));
}

function render(next) {
  const changedMode = settings?.siteMode !== next.siteMode;
  settings = next;
  sync.checked = settings.syncFonts;
  sync.disabled = modes.disabled = byId('reset').disabled = false;
  for (const radio of modes.elements) radio.checked = radio.value === settings.siteMode;
  if (changedMode) {
    input.value = '';
    showError('');
  }
  byId('editor').hidden = settings.siteMode === 'all';
  if (byId('editor').hidden) return;

  const allow = settings.siteMode === 'allow';
  byId('listTitle').textContent = allow ? 'Allowed websites' : 'Excluded websites';
  const domains = settings[listKey()];
  byId('empty').textContent = allow ? 'Add a website to start using Tahajji.' : 'No websites are excluded.';
  byId('empty').hidden = domains.length > 0;
  sites.replaceChildren();
  for (const domain of domains) {
    const item = document.createElement('li');
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = '×';
    remove.setAttribute('aria-label', 'Remove ' + domain);
    remove.addEventListener('click', async () => {
      const key = listKey();
      const index = settings[key].indexOf(domain);
      await save(() => chrome.storage.local.set({[key]: settings[key].filter(site => site !== domain)}));
      (sites.children[index]?.lastElementChild || sites.lastElementChild?.lastElementChild || input).focus();
    });
    item.append(domain, remove);
    sites.append(item);
  }
}

const refresh = prefs.watch(render);

async function save(action) {
  statusText.textContent = 'Saving…';
  try {
    const result = await action();
    statusText.textContent = result === false ? 'Changes cancelled' : 'Changes saved';
    return result !== false;
  } catch {
    statusText.textContent = 'Could not save changes. Try again.';
    return false;
  } finally {
    await refresh();
  }
}

sync.addEventListener('change', () => {
  sync.disabled = true;
  save(() => prefs.setSync(sync.checked));
});

modes.addEventListener('change', event => {
  save(() => chrome.storage.local.set({siteMode: event.target.value}));
});

input.addEventListener('input', () => showError(''));
byId('addSite').addEventListener('submit', async event => {
  event.preventDefault();
  const domain = prefs.hostname(input.value);
  const key = listKey();
  const list = settings[key];
  const existing = list.find(site => prefs.matches(domain, site));
  if (!domain || existing) {
    showError(existing ? 'Already covered by ' + existing + '.' : 'Enter a valid domain or web address.');
  } else if (await save(() => chrome.storage.local.set({[key]: [...list, domain]}))) {
    showError('');
    input.value = '';
  }
  input.focus();
});

byId('reset').addEventListener('click', () => {
  if (confirm('Clear both website lists, run on all websites and use synced font settings? This only resets the options on this device.')) {
    save(() => chrome.storage.local.set(prefs.options));
  }
});
