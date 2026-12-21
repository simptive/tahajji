(() => {
  if (window.tahajjiLoaded) return;
  window.tahajjiLoaded = true;

  const arabic = /\p{Script_Extensions=Arabic}/u;
  // Positional letter forms and lam-alef ligatures, excluding decorative symbols.
  const presentationForms = /[\uFB50-\uFBB1\uFBD3-\uFBFF\uFE80-\uFEFC]+/g;
  const letter = /\p{L}/u;
  const otherLetter = /(?!\p{Script_Extensions=Arabic})\p{L}/u;
  const word = String.raw`[\p{Script_Extensions=Arabic}\u200C\u200D]`;
  const words = String.raw`(?<!${word})${word}+(?:[ \t\r\n\u00A0]+${word}+)`;
  const phrase = new RegExp(words + '+', 'gu');
  const phraseOrWord = new RegExp(words + '*', 'gu');
  const marker = 'data-tahajji';
  const rtlMarker = 'data-tahajji-rtl';
  const phraseMarker = 'data-tahajji-phrase';
  const originalMarker = 'data-tahajji-original';
  const familyPrefix = /^Tahajji(?:Urdu)?, /;
  const fragments = new WeakMap();
  const normalizedText = new WeakMap();
  const prefixes = {urdu: 'TahajjiUrdu, ', mixed: 'Tahajji, '};
  // A third-party frame follows the website the user sees in the address bar.
  const ancestors = location.ancestorOrigins;
  const site = TahajjiSettings.hostname(ancestors.length ? ancestors[ancestors.length - 1] : location.origin);
  const sheet = new CSSStyleSheet();
  let settings;
  let faces = [];
  let fontRequest;

  function replaceFonts(next) {
    fontRequest?.abort();
    fontRequest = undefined;
    for (const face of faces) document.fonts.delete(face);
    faces = next;
    for (const face of faces) document.fonts.add(face);
  }

  function makeFaces(source) {
    const ranges = 'U+0600-06FF, U+0750-077F, U+0870-08FF, U+FB50-FDFF, U+FE70-FEFC, ' +
      'U+102E0-102FF, U+10E60-10E7F, U+10EC0-10EFF, U+1EE00-1EEFF';
    const options = {sizeAdjust: settings.fontScale + '%', display: 'swap'};
    // Both faces use the same file. Only Urdu runs should use its space widths.
    return [
      new FontFace('Tahajji', source, {...options, unicodeRange: ranges}),
      new FontFace('TahajjiUrdu', source, {...options, unicodeRange: 'U+0020, U+00A0, ' + ranges})
    ];
  }

  async function selectFont() {
    const file = settings.font.replaceAll('-', '_') + '.woff2';
    const url = chrome.runtime.getURL('fonts/' + file);
    const requested = makeFaces(`url("${url}")`);
    replaceFonts(requested);

    try {
      // Observe both faces without forcing Chrome to load fonts in unused frames.
      await Promise.all(requested.map(face => face.loaded));
    } catch {
      // A site's service worker can intercept font URLs. Retry once from the
      // content script, sharing a single read of the bundled file between faces.
      if (faces !== requested) return;
      fontRequest = new AbortController();
      const {signal} = fontRequest;
      try {
        const response = await fetch(url, {signal});
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const bytes = await response.arrayBuffer();
        if (signal.aborted) return;
        const replacements = makeFaces(bytes);
        await Promise.all(replacements.map(face => face.loaded));
        // Changing the font, changing its scale or disabling cancels this retry.
        if (!signal.aborted) replaceFonts(replacements);
      } catch (error) {
        if (!signal.aborted) console.warn('Tahajji could not load', file, error);
      }
    }
  }

  function updateRules() {
    const height = settings.lineScale === 100 ? '' :
      `line-height: calc(var(--tahajji-height) * ${settings.lineScale / 100}) !important;`;
    sheet.replaceSync(`
      [data-tahajji] { ${height} }
      [data-tahajji-phrase] { all: unset !important; display: contents !important; }
      /* The phrase reset inherits tracking and feature overrides from the page. */
      [data-tahajji="urdu"], [data-tahajji-phrase] {
        letter-spacing: normal !important;
        font-variant-ligatures: normal !important;
        font-feature-settings: normal !important;
        text-rendering: auto !important;
      }
      [data-tahajji-rtl] {
        direction: rtl !important;
        text-align: right !important;
      }
      [data-tahajji-rtl="heading"] { float: right !important; }
      [data-tahajji-rtl="heading"] + br { clear: both !important; }
      [data-tahajji-rtl="excerpt"] { align-self: flex-end !important; }
      /* Move the list's inline-start padding only when all items agree. */
      :is(ul, ol):has(> li[data-tahajji-rtl], > div > li[data-tahajji-rtl]):not(
        :has(> li:not([data-tahajji-rtl]), > div > li:not([data-tahajji-rtl]))
      ) {
        direction: rtl !important;
      }
    `);
  }

  function clear(element) {
    const {style} = element;
    const original = element.getAttribute(originalMarker);
    // Respect a site that has since replaced our inline declaration.
    if (familyPrefix.test(style.fontFamily)) {
      const important = original?.endsWith(' !important');
      style.setProperty('font-family', original?.replace(/ !important$/, '') || '', important ? 'important' : '');
    }
    element.removeAttribute(originalMarker);
    element.removeAttribute(marker);
    style.removeProperty('--tahajji-height');
    // Read the attribute so Chrome synchronizes pending CSSOM edits before removal.
    if (!style.length && original === null && element.hasAttribute('style')) {
      element.removeAttribute('style');
    }
  }

  function isField(element) {
    return element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement;
  }

  // Keep direction independent of the font and spacing decisions on individual runs.
  const textBlocks = new WeakSet();
  const dirtyBlocks = new Set();
  const headingRows = new WeakMap();
  const navigation = 'nav, [role="navigation"], [role="toolbar"], [role="menu"], [role="menubar"]';
  const layout = 'html, body, main, aside, header, footer, ul, ol, ' + navigation;
  const ignored = 'script, style, template, noscript, svg, button, input, textarea, select, [role="button"], [aria-hidden="true"]';
  const inline = /^(inline|contents|ruby|ruby-text)$/;
  const blockDisplay = /^(block|inline-block|flow-root|list-item|table-cell|table-caption)$/;

  function queueBlock(element) {
    // Stop at the nearest formatting block, even on sites built from generic tags.
    while (element instanceof HTMLElement && !element.matches(layout)) {
      if (dirtyBlocks.has(element)) return;
      if (!isField(element)) {
        const display = getComputedStyle(element).display;
        if (inline.test(display)) {
          element = element.parentElement;
          continue;
        }
        if (!blockDisplay.test(display)) return;
      }
      dirtyBlocks.add(element);
      // A paragraph inside an li still needs the marker on the correct side.
      if (element.parentElement?.localName === 'li') queueBlock(element.parentElement);
      return;
    }
  }

  // Count letters only. A positive balance means a strict Arabic-script majority.
  function balance(text) {
    let score = 0;
    for (const char of text) {
      if (letter.test(char)) score += arabic.test(char) ? 1 : -1;
    }
    return score;
  }

  function isRtlBlock(block) {
    if (isField(block)) return block.type !== 'hidden' && balance(block.value || block.placeholder) > 0;
    if (block.closest(navigation) || !blockDisplay.test(getComputedStyle(block).display)) return false;
    // A flex/grid list often represents a row of controls or cards.
    if (block.localName === 'li' && block.parentElement) {
      const parent = block.parentElement;
      if (/flex|grid/.test(getComputedStyle(parent).display)) return false;
      if (parent.matches('ul > div, ol > div') && /flex|grid/.test(getComputedStyle(parent.parentElement).display)) return false;
    }
    let score = 0;
    const pending = [block];
    while (pending.length) {
      const parent = pending.pop();
      for (let node = parent.firstChild; node; node = node.nextSibling) {
        if (node.nodeType === Node.TEXT_NODE) {
          score += balance(node.data);
          continue;
        }
        if (node.nodeType !== Node.ELEMENT_NODE) continue;
        if (node.hasAttribute(phraseMarker)) {
          score += balance(node.textContent);
          continue;
        }
        if (node.matches(ignored)) continue;
        const style = getComputedStyle(node);
        const display = style.display;
        // Out-of-flow labels and citation controls don't split a paragraph.
        if (display === 'none' || style.position === 'absolute' || style.position === 'fixed' ||
            style.cssFloat !== 'none' || style.visibility === 'hidden') continue;
        // Inline badges can have their own internal flex or block layout.
        if (display.startsWith('inline-')) {
          score += balance(node.textContent);
          continue;
        }
        // Independent blocks prevent a wrapper from changing all its children.
        const itemText = block.localName === 'li' && parent === block &&
          display === 'block' && block.childElementCount === 1;
        if (!inline.test(display) && !itemText) return false;
        pending.push(node);
      }
    }
    return score > 0;
  }

  function contentSibling(node, direction) {
    for (let next = node[direction]; next; next = next[direction]) {
      if (next.nodeType === Node.ELEMENT_NODE || (next.nodeType === Node.TEXT_NODE && next.data.trim())) {
        return next;
      }
    }
    return null;
  }

  // A line-clamped card excerpt can be narrower than its column. Move only
  // the text box, leaving the source icon and controls where the site put them.
  function startAlignedExcerpt(block) {
    if (!block.parentElement || !(parseInt(getComputedStyle(block).webkitLineClamp, 10) > 0)) return false;
    const parent = getComputedStyle(block.parentElement);
    return parent.display.endsWith('flex') && parent.flexDirection.startsWith('column') &&
      parent.direction === 'ltr' && ['flex-start', 'flow-start', 'start'].includes(parent.alignItems);
  }

  // A narrow inline-block aligns its contents but stays at the left edge.
  // Float only a heading on its own line, with a real break to clear the float.
  function standaloneHeading(heading) {
    if (!heading.matches('h1,h2,h3,h4,h5,h6,[role="heading"]') || heading.isContentEditable) return false;
    const style = getComputedStyle(heading);
    // Floated inline-blocks report "block" on subsequent edits.
    const floated = heading.getAttribute(rtlMarker) === 'heading' && style.cssFloat === 'right';
    if (!floated && (style.display !== 'inline-block' || style.cssFloat !== 'none')) return false;
    if (style.position !== 'static' && style.position !== 'relative') return false;

    // The link can contain both a title and a separate site name/URL row.
    // Check the start of the line through inline ancestors, without styling them.
    for (let child = heading; child.parentElement; child = child.parentElement) {
      const parent = child.parentElement;
      const previous = contentSibling(child, 'previousSibling');
      // A later heading must not replace the one at the start of the row.
      if (!previous || !headingRows.has(parent)) headingRows.set(parent, heading);
      if (previous) return false;
      const display = getComputedStyle(parent).display;
      if (display === 'inline' || display === 'contents') continue;
      if (display !== 'block' && display !== 'flow-root') return false;
      const br = contentSibling(heading, 'nextSibling');
      return br instanceof HTMLBRElement && getComputedStyle(br).display !== 'none';
    }
    return false;
  }

  // Most single words need only the Unicode-range font. Isolate them when
  // inherited typography would suppress shaping, leaving adjacent Latin text alone.
  function disruptsShaping(style) {
    return (style.letterSpacing !== 'normal' && style.letterSpacing !== '0px') ||
      style.textRendering.toLowerCase() === 'optimizespeed' ||
      /\b(?:none|no-common-ligatures|no-contextual)\b/.test(style.fontVariantLigatures) ||
      /"(?:liga|rlig|clig|calt)"\s+0\b/.test(style.fontFeatureSettings);
  }

  function formatText(element, {normalize, wrap}) {
    for (let node = element.firstChild; node; node = node.nextSibling) {
      if (node.nodeType !== Node.TEXT_NODE) continue;
      // Normalize only the matched runs. Whole-string NFKC also changes unrelated
      // characters such as nonbreaking spaces, superscripts and Latin ligatures.
      const original = node.data;
      const text = normalize ? original.replace(presentationForms, run => run.normalize('NFKC')) : original;
      if (text !== original) normalizedText.set(node, {original, text});
      const last = wrap && wrapPhrases(element, node, text, wrap);
      if (last) node = last;
      else if (text !== original) node.data = text;
    }
  }

  // Isolate Urdu runs, keeping boundary spaces on the page.
  // Return the last inserted node so the scan can skip the new fragments.
  function wrapPhrases(element, node, text, pattern) {
    const parts = [];
    let end = 0;
    for (const match of text.matchAll(pattern)) {
      if (!letter.test(match[0])) continue;
      const before = text.slice(end, match.index);
      if (!parts.length) node.data = before;
      else parts.push(document.createTextNode(before));
      const span = document.createElement('span');
      span.setAttribute(phraseMarker, '');
      span.style.setProperty('font-family', element.style.fontFamily.replace(/^Tahajji, /, prefixes.urdu), 'important');
      span.textContent = match[0];
      parts.push(span);
      end = match.index + match[0].length;
    }
    if (!parts.length) return;
    if (end < text.length) parts.push(document.createTextNode(text.slice(end)));
    fragments.set(node, {head: node.data, parts});
    node.after(...parts);
    return parts.at(-1);
  }

  function restoreText(node, removedFrom) {
    // Compare the whole text after rejoining any wrapped phrases. Keep site edits.
    const group = fragments.get(node);
    if (group) unwrapPhrases(node, group, removedFrom);
    const saved = normalizedText.get(node);
    if (!saved) return;
    normalizedText.delete(node);
    if (node.data === saved.text) node.data = saved.original;
  }

  function unwrapPhrases(node, group, removedFrom) {
    fragments.delete(node);
    // A page may have overwritten the original node or rearranged its siblings.
    let next = removedFrom ? group.parts[0] : node.nextSibling;
    if (removedFrom && next.parentNode !== removedFrom) return;
    for (const part of group.parts) {
      if (next !== part) return;
      next = part.nextSibling;
    }
    if (node.data === group.head) node.appendData(group.parts.map(part => part.textContent).join(''));
    for (const part of group.parts) part.remove();
  }

  // Only inspect direct text. Descendants may have their own font stacks.
  function inspect(element, changes) {
    if (/^(script|style|noscript|template|title)$/.test(element.localName) || element.hasAttribute(phraseMarker)) return;

    let text = '';
    let hasPhrase = false;
    if (isField(element)) {
      if (element.type !== 'hidden') text = element.value || element.placeholder;
    } else {
      for (let node = element.firstChild; node; node = node.nextSibling) {
        if (node.nodeType === Node.TEXT_NODE) text += node.data;
        else if (node.nodeType === Node.ELEMENT_NODE && node.hasAttribute(phraseMarker)) hasPhrase = true;
      }
    }

    const previous = element.getAttribute(marker);
    const hasArabic = arabic.test(text);
    if (!hasPhrase && !hasArabic) {
      if (previous !== null) changes.set(element, null);
      return;
    }

    queueBlock(element);
    const mode = element.childElementCount || otherLetter.test(text) ? 'mixed' : 'urdu';
    if (!element.style) return;
    const styled = previous !== null && element.style.fontFamily.startsWith(prefixes[previous]);
    const normalize = text.search(presentationForms) !== -1;
    const canFormat = hasArabic && (mode === 'mixed' || normalize) && element instanceof HTMLElement &&
      !isField(element) && !element.isContentEditable &&
      !element.closest('select, option, [role="textbox"]');
    const change = {mode, normalize: canFormat && normalize};
    let style;
    if (canFormat && mode === 'mixed') {
      // Our Urdu-only rule masks the site's typography until we switch modes.
      if (previous === 'urdu') change.recheckShaping = true;
      else {
        style = getComputedStyle(element);
        if (disruptsShaping(style)) change.wrap = phraseOrWord;
        else if (text.search(phrase) !== -1) change.wrap = phrase;
      }
    }
    if (styled && previous === mode && !change.wrap && !change.normalize) return;
    if (!styled) {
      style ??= getComputedStyle(element);
      // A newly inserted child may already inherit our face.
      const family = style.fontFamily;
      change.family = family.replace(familyPrefix, '');
      const height = style.lineHeight;
      // Don't scale an inherited line height again when a child arrives later.
      const parent = element.parentElement;
      if (settings.lineScale !== 100 && parent?.hasAttribute(marker) &&
          height === getComputedStyle(parent).lineHeight) {
        change.height = parent.style.getPropertyValue('--tahajji-height');
      } else {
        change.height = height === 'normal' ? '1.2em' : height;
      }
    }
    changes.set(element, change);
  }

  // Finish all computed style reads before writing any styles in this batch.
  function apply(changes) {
    const directions = new Map();
    for (const block of dirtyBlocks) {
      textBlocks.add(block);
      let direction = null;
      if (isRtlBlock(block)) {
        if (standaloneHeading(block)) direction = 'heading';
        else if (startAlignedExcerpt(block)) direction = 'excerpt';
        else direction = '';
      }
      if (direction !== block.getAttribute(rtlMarker)) directions.set(block, direction);
    }
    dirtyBlocks.clear();
    for (const [block, direction] of directions) {
      if (direction === null) block.removeAttribute(rtlMarker);
      else block.setAttribute(rtlMarker, direction);
    }
    const switched = [];
    for (const [element, change] of changes) {
      if (!change) {
        clear(element);
        continue;
      }
      if (change.family) {
        const {style} = element;
        // A page may serialize or clone this node. Keep the original inline
        // declaration with it, so even a fresh content script can restore it.
        if (element.hasAttribute('style') && !familyPrefix.test(style.fontFamily)) {
          const priority = style.getPropertyPriority('font-family') ? ' !important' : '';
          element.setAttribute(originalMarker, style.fontFamily + priority);
        }
        style.setProperty('font-family', prefixes[change.mode] + change.family, 'important');
        style.setProperty('--tahajji-height', change.height);
      } else {
        const family = element.style.fontFamily.slice(prefixes[element.getAttribute(marker)].length);
        element.style.setProperty('font-family', prefixes[change.mode] + family, 'important');
      }
      element.setAttribute(marker, change.mode);
      if (change.recheckShaping) switched.push(element);
      else if (change.wrap || change.normalize) formatText(element, change);
    }
    // Batch the extra reads only for live edits from Urdu-only to mixed text.
    for (const element of switched) {
      changes.get(element).wrap = disruptsShaping(getComputedStyle(element)) ? phraseOrWord : phrase;
    }
    for (const element of switched) formatText(element, changes.get(element));
  }

  function scan(root, changes) {
    if (root.nodeType !== Node.ELEMENT_NODE) {
      if (settings.active) {
        if (!root.adoptedStyleSheets.includes(sheet)) root.adoptedStyleSheets.push(sheet);
        observer.observe(root, {
          subtree: true, childList: true, characterData: true,
          attributeFilter: ['value', 'placeholder', 'type', 'hidden', 'aria-hidden']
        });
      } else {
        if (root.adoptedStyleSheets.includes(sheet)) {
          root.adoptedStyleSheets = root.adoptedStyleSheets.filter(s => s !== sheet);
        }
        cleanupObserver.observe(root, {subtree: true, childList: true});
      }
    }

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
    let element = root.nodeType === Node.ELEMENT_NODE ? root : walker.nextNode();
    while (element) {
      if (settings.active) {
        // Recheck nodes that a site detached, edited and inserted again.
        if (element.hasAttribute(rtlMarker)) dirtyBlocks.add(element);
        inspect(element, changes);
      } else {
        if (element.hasAttribute(rtlMarker)) element.removeAttribute(rtlMarker);
        if (element.hasAttribute(marker) || element.hasAttribute(originalMarker) ||
            element.getAttribute('style')?.includes('--tahajji-height')) {
          clear(element);
          for (let node = element.firstChild; node; node = node.nextSibling) restoreText(node);
        }
      }
      if (element.shadowRoot) scan(element.shadowRoot, changes);
      element = walker.nextNode();
    }
    if (!settings.active) {
      // A site may have cloned or moved part of a phrase since it was styled.
      for (const span of root.querySelectorAll(`span[${phraseMarker}]`)) span.replaceWith(...span.childNodes);
      if (root.nodeType === Node.ELEMENT_NODE && root.hasAttribute(phraseMarker)) root.replaceWith(...root.childNodes);
    }
  }

  // Sites can restore saved fragments after the toggle or after a reload.
  // While off, only look for our own markup in newly inserted elements.
  const residue = `[${marker}], [${rtlMarker}], [${phraseMarker}], [${originalMarker}], [style*="--tahajji-height"]`;
  const cleanupObserver = new MutationObserver(records => {
    if (!chrome.runtime?.id) return cleanupObserver.disconnect();
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE || !node.isConnected) continue;
        if (node.shadowRoot || node.matches(residue) || node.querySelector(residue)) scan(node);
      }
    }
  });

  const observer = new MutationObserver(records => {
    if (!chrome.runtime?.id) return observer.disconnect();
    const changes = new Map();
    const parents = new Set();
    const added = new Set();
    const visited = new Set();
    for (const record of records) {
      if (record.type === 'characterData') {
        const group = fragments.get(record.target);
        if (group && group.head !== record.target.data) restoreText(record.target);
        const saved = normalizedText.get(record.target);
        if (!group && saved && saved.text !== record.target.data) normalizedText.delete(record.target);
      }
      for (const node of record.removedNodes) {
        if (fragments.has(node) || normalizedText.has(node)) restoreText(node, record.target);
      }
      const target = record.type === 'characterData' ? record.target.parentElement : record.target;
      if (!target?.isConnected) continue;
      // A sibling edit can add or remove the line break without touching the title.
      const row = target instanceof HTMLBRElement ? target.parentElement : target;
      const heading = headingRows.get(row);
      if (heading) {
        if (row.contains(heading)) dirtyBlocks.add(heading);
        else headingRows.delete(row);
      }
      // Even an English-only edit or removal can change the surrounding majority.
      for (let node = target; node && !visited.has(node); node = node.parentElement) {
        visited.add(node);
        if (textBlocks.has(node)) dirtyBlocks.add(node);
      }
      if (record.attributeName === 'hidden' && !target.hidden) added.add(target);
      // An element-only insertion into an unstyled feed doesn't change its direct text.
      if (target.nodeType === Node.ELEMENT_NODE &&
          (record.type !== 'childList' || target.hasAttribute(marker))) parents.add(target);
      for (const node of record.addedNodes) {
        if (!node.isConnected) continue;
        if (node.nodeType === Node.ELEMENT_NODE) added.add(node);
        if (node.nodeType === Node.TEXT_NODE && node.parentElement) parents.add(node.parentElement);
      }
    }
    for (const node of added) {
      if (!added.has(node.parentNode)) scan(node, changes);
    }
    for (const element of parents) {
      if (!added.has(element)) inspect(element, changes);
    }
    apply(changes);
  });

  // Input events also cover controls inserted after page load.
  function onInput(event) {
    const element = event.composedPath()[0];
    if (!isField(element)) return;
    const changes = new Map();
    if (textBlocks.has(element)) dirtyBlocks.add(element);
    inspect(element, changes);
    apply(changes);
  }

  function configure(next) {
    const previous = settings;
    settings = next;
    if (!settings.active) {
      if (previous && !previous.active) return;
      // A fresh excluded page needs no text scan, fonts or mutation observer.
      if (!previous && !settings.allowed && !document.querySelector(residue)) return;
      observer.disconnect();
      document.removeEventListener('input', onInput, true);
      replaceFonts([]);
      scan(document);
      return;
    }

    // Chrome doesn't reliably reshape existing text after changing face.sizeAdjust in place.
    if (!previous?.active || previous.font !== settings.font || previous.fontScale !== settings.fontScale) {
      selectFont();
    }
    if (!previous?.active || previous.lineScale !== settings.lineScale) updateRules();
    if (!previous?.active) {
      cleanupObserver.disconnect();
      const changes = new Map();
      scan(document, changes);
      apply(changes);
      document.addEventListener('input', onInput, true);
    }
  }

  const refresh = TahajjiSettings.watch(next => {
    const allowed = TahajjiSettings.allows(next, site);
    configure({...next, allowed, active: next.active && allowed});
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted && chrome.runtime?.id) refresh();
  });
})();
