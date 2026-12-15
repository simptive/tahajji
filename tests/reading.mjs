// Run from the project root with Node and a local Chrome installation.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync, rmSync} from 'node:fs';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

let restoredMarkup = '';
const server = createServer((request, response) => {
  if (request.url === '/sw.js') {
    response.writeHead(200, {'Content-Type': 'application/javascript'});
    response.end(`
      self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
      self.addEventListener('fetch', event => {
        if (event.request.destination !== 'font' || !event.request.url.endsWith('.woff2')) return;
        event.respondWith(new Response('', {status: 503}));
        event.waitUntil(self.clients.get(event.clientId).then(client => client?.postMessage('blocked')));
      });
    `);
    return;
  }
  response.writeHead(200, {'Content-Type': 'text/html;charset=utf-8'});
  if (request.url === '/restored') {
    response.end(`<!doctype html><div id="saved">${restoredMarkup}</div>`);
    return;
  }
  response.end(`<!doctype html>
    <style>
      body {font: 20px/30px monospace}
      .result {width: 500px; display: flex; flex-direction: column-reverse}
      .result > span, .result h3, .result cite {transform: scaleY(-1)}
      .result h3, .result cite, .title {display: inline-block; margin: 0}
    </style>
    <div class="result">
      <span id="row"><a href="#result" id="resultLink">
        <h3 id="resultTitle"><span dir="rtl">لوگ</span></h3>
        <br id="resultBreak"><cite id="resultSite">Example.org</cite></a></span>
    </div>
    <div><span role="heading" class="title" id="roleTitle">زبان ABC اردو</span><br>Source</div>
    <div><h2 class="title" id="sharedTitle">اردو</h2><button>Share</button><br></div>
    <div>Before <h2 class="title" id="prefixedTitle">اردو</h2><br></div>
    <div style="display:grid"><h2 class="title" id="gridTitle">اردو</h2><br></div>
    <div><h3 id="blockTitle">اردو</h3><br></div>
    <div><h3 class="title" id="englishTitle">English اردو</h3><br></div>
    <p id="mixed">Hello شک</p><p id="english">Hello</p>
    <p id="pure">شَک</p><p id="other">Ciao नमस्ते שלום</p>
    <p id="native" dir="rtl" style="font-family: serif; color: green">اردو</p>
    <p id="words">یہ ایک مثال ہے</p><p id="nonbreaking">شک&nbsp;ہے</p>
    <p id="englishWords">Hello world</p><p id="both">Hello world یہ ایک مثال ہے</p>
    <p id="nested">صبح <b>World</b> <i style="font-family:serif!important">Hello حروف</i></p>
    <p id="edit" contenteditable>Hi اردو زبان</p>
    <p id="dynamic">English</p><input id="field" value="Hello شک">
    <main id="overview">
      <h2 id="heading">AI Overview</h2>
      <div id="highlight"><mark><span style="position:absolute">Highlight start</span>کمال ایک لفظ ہے</mark>
        <span style="float:inline-end"></span><span style="position:absolute;display:flex">Source</span></div>
      <ul id="wrappedList">
        <div><li id="cited"><span><strong>معنی</strong> اور مفہوم</span>
          <span style="display:inline-block"><span style="display:flex">+1</span></span></li></div>
        <div><li id="secondCited">نام اور شخصیات</li></div>
      </ul>
      <div id="column" style="display:flex;flex-direction:column;align-items:flex-start;width:450px">
        <div id="excerpt" style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden"><span>کمال ایرانی</span></div>
        <button id="more">Show all</button>
      </div>
      <div id="intro"><strong>لوگ</strong> سے مراد <a href="#">انسانوں کا مجموعہ</a> ہے۔ <span style="display:inline-flex">Google +2</span></div>
      <p id="onlyInline"><span><b>اردو</b> <a href="#">زبان</a></span> <i>abc</i></p>
      <section id="cards">اردو زبان <p>اردو زبان</p><p id="card">English</p></section>
      <ul id="points">
        <li id="point"><b>معاشرتی معنی</b> کی <a href="#">تفصیل</a> Rekhta +5</li>
        <li id="wrapped"><p>یہ ایک <strong>مثال</strong> ہے۔</p></li>
      </ul>
      <ol id="bilingual"><li id="urduItem">اردو زبان</li><li id="englishItem">English</li></ol>
      <nav id="menu"><span>اردو زبان</span> <span>FAQ</span><ul id="navList"><li>صفحہ اول</li></ul></nav>
      <ul id="buttons" style="display:flex"><li>صفحہ اول</li><li>مزید</li></ul>
      <div id="actions" style="display:flex">اردو زبان<button>Share</button></div>
      <div id="tiles" style="display:grid">اردو زبان <div>English</div></div>
    </main>
    <p id="tie" style="text-align:center">AB شَک،؟ ۱۲۳ 123! 😄</p>
    <p id="numbers">۲۰۲۶ 123 ؟</p>
    <p id="revealed"><span hidden><strong>زبان</strong></span> A</p>
    <p id="borderline">AB <strong>شک</strong><span>م</span></p>
    <p id="mostlyEnglish">English <strong>اردو</strong></p>
    <p id="hiddenLabel">اردو<span hidden>Long English label</span><button>More options</button></p>
    <div id="host"></div><svg><text id="vector">صبح</text></svg>
    <script>
      const original = mixed.firstChild;
      host.attachShadow({mode:'open'}).innerHTML = '<p>ABC شک</p>';
    </script>`);
});

// Use Chrome's private debugging pipe to check the actual glyph fonts, since
// getComputedStyle alone only tells us which families were requested.
const profile = mkdtempSync(join(tmpdir(), 'tahajji-test-'));
const browser = spawn(process.env.CHROME || 'google-chrome', [
  '--headless', '--no-first-run', '--disable-background-networking',
  '--remote-debugging-pipe', '--enable-unsafe-extension-debugging',
  '--user-data-dir=' + profile, 'about:blank'
], {stdio: ['ignore', 'ignore', 'inherit', 'pipe', 'pipe']});
const exited = once(browser, 'exit');
let sequence = 0;
let buffer = '';
const pending = new Map();
browser.stdio[4].setEncoding('utf8').on('data', chunk => {
  const parts = (buffer + chunk).split('\0');
  buffer = parts.pop();
  for (const part of parts) {
    const {id, error, result} = JSON.parse(part);
    if (!pending.has(id)) continue;
    const {resolve, reject} = pending.get(id);
    pending.delete(id);
    if (error) reject(Error(error.message));
    else resolve(result);
  }
});

function send(method, params = {}, sessionId) {
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    pending.set(id, {resolve, reject});
    browser.stdio[3].write(JSON.stringify({id, method, params, sessionId}) + '\0');
  });
}

async function openPage(url) {
  const {targetId} = await send('Target.createTarget', {url});
  const {sessionId} = await send('Target.attachToTarget', {targetId, flatten: true});
  const command = (method, params) => send(method, params, sessionId);
  const run = async expression => {
    const {result, exceptionDetails} = await command('Runtime.evaluate', {
      expression, awaitPromise: true, returnByValue: true
    });
    if (exceptionDetails) throw Error(exceptionDetails.exception?.description || expression);
    return result.value;
  };
  const waitFor = async expression => {
    for (let i = 0; i < 100; i++) {
      if (await run(expression)) return;
      await delay(50);
    }
    throw Error('Timed out waiting for ' + expression);
  };
  await waitFor(`location.href === ${JSON.stringify(url)} && document.readyState === 'complete'`);
  return {command, run, waitFor};
}

try {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const {id} = await send('Extensions.loadUnpacked', {path: process.cwd()});
  const popup = await openPage('chrome-extension://' + id + '/popup.html');
  const {command, run, waitFor} = await openPage('http://127.0.0.1:' + server.address().port + '/');
  await command('DOM.enable');
  await command('CSS.enable');
  const {root} = await command('DOM.getDocument');
  async function fonts(selector) {
    const {nodeId} = await command('DOM.querySelector', {nodeId: root.nodeId, selector});
    return (await command('CSS.getPlatformFontsForNode', {nodeId})).fonts;
  }
  const ready = () => run('document.body.offsetHeight; document.fonts.ready.then(() => true)');
  await waitFor('mixed.hasAttribute("data-tahajji")');
  await ready();
  const [english] = await fonts('#english');
  const width = expression => run(`(() => {
    const range = new Range();
    range.selectNodeContents(${expression});
    return range.getBoundingClientRect().width;
  })()`);
  const englishWidth = await width('englishWords');
  const checkSpacing = async (size = 20) => {
    const actual = await width('words');
    // Compare to the original font without any Unicode range restriction.
    const expected = await popup.run(`(async () => {
      const label = document.querySelector('input[name=fontSelect]:checked').parentElement;
      const ref = document.createElement('span');
      ref.style.cssText = 'font-size:${size}px; direction:rtl; white-space:nowrap; display:inline-block';
      ref.style.fontFamily = getComputedStyle(label).fontFamily;
      ref.textContent = 'یہ ایک مثال ہے';
      document.body.append(ref);
      await document.fonts.load('${size}px ' + ref.style.fontFamily, ref.textContent);
      const width = ref.getBoundingClientRect().width;
      ref.textContent = 'شک\u00a0ہے';
      const nbsp = ref.getBoundingClientRect().width;
      ref.remove();
      return {width, nbsp};
    })()`);
    assert.ok(Math.abs(actual - expected.width) < 0.1, `Urdu width ${actual}, expected ${expected.width}`);
    assert.ok(Math.abs(await width('nonbreaking') - expected.nbsp) < 0.1, 'Nonbreaking space width');
    const inMixed = await width('both.querySelector("[data-tahajji-phrase]")');
    assert.ok(Math.abs(inMixed - expected.width) < 0.1, `Mixed Urdu width ${inMixed}, expected ${expected.width}`);
    const latin = await run(`(() => {
      const range = new Range();
      range.setStart(both.firstChild, 0);
      range.setEnd(both.firstChild, englishWords.textContent.length);
      return range.getBoundingClientRect().width;
    })()`);
    assert.equal(latin, englishWidth);
  };
  const choices = await popup.run('[...document.getElementsByName("fontSelect")].map(r => r.value)');
  assert.ok(choices.length);
  const selected = await popup.run('document.querySelector("input[name=fontSelect]:checked").value');
  for (const choice of [selected, ...choices.filter(value => value !== selected)]) {
    await run('window.lastFace = [...document.fonts][0]; true');
    await popup.run(`document.querySelector('input[value="${choice}"]').click()`);
    if (choice !== selected) await waitFor('![...document.fonts].includes(lastFace)');
    await ready();
    await checkSpacing();
    const rendered = await fonts('#mixed');
    assert.ok(rendered.some(f => f.isCustomFont), choice);
    assert.ok(rendered.some(f => f.postScriptName === english.postScriptName && f.glyphCount >= english.glyphCount), choice);
  }
  assert.ok(await run('edit.childNodes.length === 1 && edit.textContent === "Hi اردو زبان"'));
  assert.ok(await run('both.textContent === "Hello world یہ ایک مثال ہے"'));
  assert.ok(await run('mixed.childNodes.length === 1 && mixed.firstChild === original'));
  assert.equal(await run('getComputedStyle(mixed).direction'), 'ltr');
  assert.equal(await run('getComputedStyle(pure).direction'), 'rtl');
  const direction = id => run(`getComputedStyle(document.getElementById("${id}")).direction`);
  const float = id => run(`getComputedStyle(document.getElementById("${id}")).cssFloat`);
  const checkTitle = async () => {
    assert.equal(await float('resultTitle'), 'right');
    assert.equal(await run('getComputedStyle(resultBreak).clear'), 'both');
    assert.ok(await run(`(() => {
      const outer = row.getBoundingClientRect();
      const title = resultTitle.getBoundingClientRect();
      const site = resultSite.getBoundingClientRect();
      const hit = x => document.elementFromPoint(x, title.top + title.height / 2)?.closest('a');
      return Math.abs(outer.right - title.right) < 1 && Math.abs(outer.left - site.left) < 1 &&
        site.bottom <= title.top + 1 && hit(title.right - 5) === resultLink && !hit(outer.left + 5);
    })()`));
  };
  await checkTitle();
  assert.equal(await float('roleTitle'), 'right');
  for (const id of ['sharedTitle', 'prefixedTitle', 'gridTitle', 'blockTitle', 'englishTitle']) {
    assert.equal(await float(id), 'none', id);
  }
  await run('resultTitle.firstChild.textContent = "English اردو"');
  assert.equal(await float('resultTitle'), 'none');
  assert.equal(await run('getComputedStyle(resultBreak).clear'), 'none');
  await run('resultTitle.firstChild.textContent = "اردو"');
  await checkTitle();
  await run('resultTitle.insertAdjacentText("afterend", "extra")');
  assert.equal(await float('resultTitle'), 'none');
  await run('resultTitle.nextSibling.remove()');
  await checkTitle();
  await run('resultBreak.hidden = true');
  assert.equal(await float('resultTitle'), 'none');
  await run('resultBreak.hidden = false');
  await checkTitle();
  for (const id of ['intro', 'onlyInline', 'point', 'wrapped', 'points', 'urduItem',
                    'highlight', 'wrappedList', 'cited', 'excerpt',
                    'borderline', 'hiddenLabel', 'edit']) {
    assert.equal(await direction(id), 'rtl', id);
  }
  for (const id of ['overview', 'heading', 'cards', 'card', 'menu', 'navList', 'buttons',
                    'actions', 'tiles', 'mostlyEnglish', 'tie', 'numbers', 'revealed',
                    'bilingual', 'englishItem', 'field']) {
    assert.equal(await direction(id), 'ltr', id);
  }
  assert.equal(await run('getComputedStyle(intro).textAlign'), 'right');
  assert.equal(await run('getComputedStyle(tie).textAlign'), 'center');
  assert.equal(await run('getComputedStyle(point, "::marker").direction'), 'rtl');
  assert.ok(await run('parseFloat(getComputedStyle(points).paddingRight) > 0'));
  assert.ok(await run('parseFloat(getComputedStyle(wrappedList).paddingRight) > 0'));
  assert.equal(await run('getComputedStyle(cited, "::marker").direction'), 'rtl');
  assert.ok(await run('excerpt.getBoundingClientRect().right === column.getBoundingClientRect().right'));
  assert.ok(await run('more.getBoundingClientRect().left === column.getBoundingClientRect().left'));
  await run('secondCited.textContent = "English"');
  assert.equal(await direction('wrappedList'), 'ltr');
  assert.equal(await direction('cited'), 'rtl');
  assert.ok(await run('!onlyInline.hasAttribute("data-tahajji")'));
  assert.ok(await run('mostlyEnglish.querySelector("strong").hasAttribute("data-tahajji")'));

  await run('borderline.querySelector("span").firstChild.data = "x"');
  assert.equal(await direction('borderline'), 'ltr');
  await run('borderline.querySelector("span").firstChild.data = "ا"');
  assert.equal(await direction('borderline'), 'rtl');
  await run('borderline.insertAdjacentHTML("beforeend", "<a>english</a>")');
  assert.equal(await direction('borderline'), 'ltr');
  await run('borderline.lastChild.remove()');
  assert.equal(await direction('borderline'), 'rtl');
  await run('hiddenLabel.querySelector("span").hidden = false');
  assert.equal(await direction('hiddenLabel'), 'ltr');
  await run('revealed.firstChild.hidden = false');
  assert.equal(await direction('revealed'), 'rtl');
  await run('window.removed = revealed; removed.remove()');
  await run('removed.textContent = "English"; document.body.append(removed)');
  assert.equal(await direction('revealed'), 'ltr');
  await run('point.textContent = "English"');
  assert.equal(await direction('points'), 'ltr');
  assert.equal(await direction('point'), 'ltr');
  assert.equal(await direction('wrapped'), 'rtl');
  assert.equal(await run('other.hasAttribute("data-tahajji")'), false);
  assert.ok(await run('host.shadowRoot.querySelector("p").hasAttribute("data-tahajji")'));
  for (const selector of ['#nested i', '#vector', '#edit']) {
    assert.ok((await fonts(selector)).some(f => f.isCustomFont), selector);
  }

  const widths = () => run(`[5, original.length].map(end => {
    const range = new Range();
    range.setStart(original, 0);
    range.setEnd(original, end);
    return range.getBoundingClientRect().width;
  })`);
  const before = await widths();
  await popup.run('chrome.storage.sync.set({fontScale: 150, lineScale: 130})');
  await waitFor('getComputedStyle(mixed).lineHeight === "39px"');
  await ready();
  const after = await widths();
  assert.equal(after[0], before[0]);
  assert.ok(after[1] > before[1]);
  await checkSpacing(30);
  await checkTitle();

  await run(`nested.insertAdjacentHTML('beforeend', '<span id="reply">Reply شک</span>')`);
  assert.equal(await run('getComputedStyle(reply).lineHeight'), '39px');
  assert.equal(await run('getComputedStyle(reply).fontFamily'), 'Tahajji, monospace');
  await run('host.shadowRoot.querySelector("p").firstChild.data = "English"');
  assert.ok(await run('!host.shadowRoot.querySelector("[data-tahajji]")'));
  await run('host.shadowRoot.querySelector("p").append("صبح")');
  assert.ok(await run('host.shadowRoot.querySelector("p").hasAttribute("data-tahajji")'));

  await run(`dynamic.append('شک');
    document.body.insertAdjacentHTML('beforeend', '<textarea id="later"></textarea><iframe srcdoc="<p>صبح</p>"></iframe>')`);
  await waitFor('frames[0].document.querySelector("p[data-tahajji]") !== null');
  assert.ok(await run('dynamic.hasAttribute("data-tahajji") && field.hasAttribute("data-tahajji")'));
  await run(`dynamic.lastChild.data = ' English';
    later.value = 'Hi شک'; later.dispatchEvent(new Event('input'));
    field.value = 'English'; field.dispatchEvent(new Event('input'))`);
  assert.ok(await run('!dynamic.hasAttribute("data-tahajji") && !field.hasAttribute("data-tahajji")'));
  assert.ok(await run('later.hasAttribute("data-tahajji")'));
  await run('dynamic.firstChild.data = "صبح"');
  assert.ok(await run('dynamic.hasAttribute("data-tahajji")'));
  await run('dynamic.textContent = "اردو زبان and شک ہے!"');
  assert.equal(await run('dynamic.querySelectorAll("[data-tahajji-phrase]").length'), 2);
  assert.equal(await run('dynamic.textContent'), 'اردو زبان and شک ہے!');
  await run('dynamic.firstChild.data = "New text"');
  assert.equal(await run('dynamic.textContent'), 'New text');
  await run('dynamic.textContent = "Hello شک ہے"');
  await run('dynamic.firstChild.remove()');
  assert.equal(await run('dynamic.textContent'), '');
  await run('field.value = "شک ہے"; field.dispatchEvent(new Event("input"))');
  assert.ok(await run('getComputedStyle(field).fontFamily.startsWith("TahajjiUrdu,")'));
  await run('field.value = "Hello شک ہے"; field.dispatchEvent(new Event("input"))');
  assert.ok(await run('getComputedStyle(field).fontFamily.startsWith("Tahajji,")'));
  assert.equal(await direction('field'), 'ltr');
  await run('field.value = "Hi اردو زبان"; field.dispatchEvent(new Event("input"))');
  assert.equal(await direction('field'), 'rtl');
  await run('field.value = "Hi"; field.dispatchEvent(new Event("input"))');
  assert.equal(await direction('field'), 'ltr');

  restoredMarkup = await run('both.outerHTML + nested.outerHTML');
  await run(`window.detached = both.cloneNode(true);
    window.cloned = nested.cloneNode(true);
    cloned.id = "copied";
    document.body.append(cloned);
    pure.style.fontFamily = "sans-serif";`);
  await popup.run('document.getElementById("switchActive").click()');
  await waitFor('!document.querySelector("[data-tahajji]")');
  assert.ok(await run('!document.querySelector("[data-tahajji-rtl]")'));
  assert.equal(await float('resultTitle'), 'none');
  assert.equal(await run('getComputedStyle(resultBreak).clear'), 'none');
  assert.equal(await direction('onlyInline'), 'ltr');
  assert.ok(await run('both.childNodes.length === 1 && both.textContent === "Hello world یہ ایک مثال ہے"'));
  assert.equal(await run('mixed.hasAttribute("style")'), false);
  assert.equal(await run('nested.querySelector("i").style.cssText'), 'font-family: serif !important;');
  assert.equal(await run('cloned.querySelector("i").style.cssText'), 'font-family: serif !important;');
  assert.equal(await run('getComputedStyle(excerpt).alignSelf'), 'auto');
  assert.equal(await run('pure.style.fontFamily'), 'sans-serif');
  assert.equal(await direction('native'), 'rtl');
  assert.equal(await run('native.style.cssText'), 'font-family: serif; color: green;');
  await ready();
  assert.ok((await fonts('#mixed')).every(font => !font.isCustomFont));
  assert.ok((await fonts('#words')).every(font => !font.isCustomFont));
  await run('document.body.append(detached)');
  assert.equal(await run('detached.outerHTML'), await run('document.getElementById("both").outerHTML'));
  await run('detached.remove()');
  const clean = `!document.querySelector('[data-tahajji], [data-tahajji-rtl], [data-tahajji-original], [data-tahajji-phrase], [style*="Tahajji"], [style*="--tahajji-height"]') &&
    ![...document.fonts].some(face => face.family.startsWith("Tahajji"))`;
  assert.ok(await run(clean));
  const restored = await openPage('http://127.0.0.1:' + server.address().port + '/restored');
  await restored.waitFor(clean);
  assert.equal(await restored.run('document.querySelector("i").style.cssText'), 'font-family: serif !important;');
  assert.equal(await restored.run('both.textContent'), 'Hello world یہ ایک مثال ہے');
  await restored.run('window.beforeRefresh = true');
  await restored.command('Page.reload');
  await restored.waitFor('!window.beforeRefresh && document.readyState === "complete" && document.querySelector("#saved i") && ' + clean);
  assert.equal(await run('host.shadowRoot.querySelector("[data-tahajji]")'), null);
  await popup.run('document.getElementById("switchActive").click()');
  await waitFor('mixed.hasAttribute("data-tahajji")');
  await ready();
  assert.equal(await direction('onlyInline'), 'rtl');
  await checkTitle();
  assert.ok((await fonts('#mixed')).some(f => f.isCustomFont));

  // Reproduce a site service worker rejecting normal font requests. Require
  // an actual rejection and check which typeface renders after recovery.
  await command('Page.bringToFront');
  await command('Network.enable');
  // The first pass already loaded all ten files. Force fresh URL requests.
  await command('Network.setCacheDisabled', {cacheDisabled: true});
  await run(`window.blocked = 0;
    navigator.serviceWorker.onmessage = event => { if (event.data === 'blocked') blocked++; };
    navigator.serviceWorker.register('/sw.js').then(() => true)`);
  await waitFor('!!navigator.serviceWorker.controller');
  await popup.run('document.querySelector("input[value=nafees-naskh]").click()');
  await waitFor('blocked > 0 && [...document.fonts].filter(f => f.status === "loaded").length === 2');
  await ready();
  for (const selector of ['#mixed', '#words']) {
    assert.ok((await fonts(selector)).some(f => f.isCustomFont && f.familyName.includes('Nafees')), selector);
  }
  await checkSpacing(30);
  await run('window.blocked = 0');
  await popup.run('document.querySelector("input[value=jameel-noori-nastaleeq]").click()');
  await waitFor('blocked > 0');
  await popup.run('document.getElementById("switchActive").click()');
  await waitFor(clean);
  await ready();
  assert.ok(await run(clean));
  console.log(`Passed RTL, headings, lists, mixed text, ${choices.length} fonts, scaling, edits, frames, toggles, restored pages and font fallback.`);
} finally {
  server.close();
  await send('Browser.close');
  await exited;
  rmSync(profile, {recursive: true, force: true});
}
