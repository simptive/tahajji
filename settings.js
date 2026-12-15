// Shared by the popup, options page and isolated content scripts. Injection
// into an already open tab can run this file more than once.
globalThis.TahajjiSettings ??= (() => {
  const fonts = {font: 'mehr_nastaliq_web', fontScale: 100, lineScale: 100};
  const options = {syncFonts: true, siteMode: 'all', allowSites: [], blockSites: []};
  const synced = {active: true, ...fonts};

  function hostname(value) {
    const input = value.trim();
    if (!input || /[\\\s]/.test(input) || input.startsWith('/')) return '';
    try {
      const url = new URL(input.includes('://') ? input : 'https://' + input);
      if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return '';
      const host = url.hostname.replace(/\.$/, '').replace(/^www\./, '');
      if (host === 'localhost' || host.startsWith('[')) return host;
      if (!host.includes('.') || host.length > 253 ||
          !host.split('.').every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) return '';
      return host;
    } catch {
      return '';
    }
  }

  function matches(host, domain) {
    return host === domain || host.endsWith('.' + domain);
  }

  function allows(settings, host) {
    if (settings.siteMode === 'all') return true;
    const list = settings.siteMode === 'allow' ? settings.allowSites : settings.blockSites;
    return list.some(domain => matches(host, domain)) === (settings.siteMode === 'allow');
  }

  // Older devices can still sync the names of the retired fonts.
  function resolveFont(font) {
    return ['jameel-noori-nastaleeq', 'sameer-nastaleeq', 'noto-nastaliq-variable'].includes(font)
      ? 'jameel-noori-kasheeda' : font;
  }

  // Keep the existing sync keys. Defaults are read, never written over a
  // user's synced preferences when installing on a second device.
  function watch(render) {
    const defaults = {sync: synced, local: {...options, ...fonts}};
    let snapshot;
    let revision = 0;

    function publish() {
      const {sync, local} = snapshot;
      const settings = {...local, ...(local.syncFonts ? sync : {active: sync.active})};
      settings.font = resolveFont(settings.font);
      render(settings);
    }

    async function refresh() {
      const request = ++revision;
      snapshot = null;
      const [sync, local] = await Promise.all([
        chrome.storage.sync.get(defaults.sync),
        chrome.storage.local.get(defaults.local)
      ]);
      if (request !== revision) return;
      snapshot = {sync, local};
      publish();
    }

    // Update from the event itself so a single font-size click doesn't cause
    // two storage reads in every frame of every open tab.
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local' && area !== 'sync') return;
      if (!snapshot) return refresh();
      for (const [key, change] of Object.entries(changes)) {
        if (Object.hasOwn(defaults[area], key)) {
          snapshot[area][key] = change.newValue ?? defaults[area][key];
        }
      }
      publish();
    });
    refresh();
    return refresh;
  }

  function saveFont(settings, change) {
    return chrome.storage[settings.syncFonts ? 'sync' : 'local'].set(change);
  }

  async function setSync(enabled) {
    const shared = await chrome.storage.sync.get(fonts);
    shared.font = resolveFont(shared.font);
    if (!enabled) return chrome.storage.local.set({...shared, syncFonts: false});
    const local = await chrome.storage.local.get(fonts);
    local.font = resolveFont(local.font);
    if (Object.keys(fonts).some(key => shared[key] !== local[key]) &&
        !confirm('Use your synced font, size and line height on this device? Your local choices will be replaced.')) {
      return false;
    }
    await chrome.storage.local.set({syncFonts: true});
  }

  return {options, hostname, matches, allows, watch, saveFont, setSync};
})();
