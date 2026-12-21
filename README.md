# Tahajji
Chrome Extension to override fonts for Urdu Language

![imagename](https://github.com/simptive/tahajji/blob/master/images/small_promo.png)

[Chrome Web Store Link](https://chrome.google.com/webstore/detail/tahajji-urdu-reader/bknnphpbomfgdlmpgmnjhmbakpohppee)

## Description:

Urdu Reader is an open-source browser extension designed to enhance the reading experience of Urdu content on the web. This GitHub project addresses common issues faced by users who are dissatisfied with default Urdu fonts provided by websites or experience compatibility problems with existing extensions on social media pages. Additionally, it caters to Linux users who may find Urdu fonts in the browser challenging to read.

## Key Features:

1. **Mixed-language reading** — Tahajji detects Arabic-script characters directly, including Urdu letters and diacritics, without relying on `lang` or `dir` attributes. In “Hello شک ہے”, the selected font and size apply to “شک ہے” while “Hello” keeps the page's font and size.

2. **Live updates** — Tahajji checks new content, edits to existing text, and input in form fields. It also handles eligible frames and open shadow roots found during a scan.

3. **Font Customization:** Urdu Reader provides a variety of fonts to choose from, allowing users to select the one that suits their preferences and readability.

4. **Font Size Adjustment:** Users can easily adjust the font size to ensure comfortable reading, catering to their visual needs.

5. **Line Height Control:** The extension also allows users to control the line height, further improving the legibility of Urdu text on webpages.

6. **Saved preferences** — Tahajji remembers your font, size, line height and website choices.

## Settings

Open **Settings** from the popup or right-click the Tahajji icon and choose **Options**. Changes save automatically and apply to open tabs.

### Font preferences

By default, Tahajji uses Chrome Sync for the font, font size and line height. To use different settings on Linux and Windows, turn off **Sync font settings across devices** on one device. It keeps a local copy of your current choices. Turning sync back on restores your shared choices and asks for confirmation if they differ. Cross-device syncing requires Chrome Sync to be enabled in your browser.

The main **Enabled** switch in the popup still uses Chrome Sync and takes priority over all website rules.

### Website preferences

Choose **All websites** (the default), **Only selected websites**, or **All websites except selected websites**. The last two modes keep separate lists on this device. An empty allowed list pauses Tahajji everywhere. An empty excluded list allows it everywhere.

Enter a domain or paste a web address. For example, `https://www.bbc.com/urdu` saves `bbc.com` and includes its subdomains. To limit a rule to a smaller part of a site, enter a subdomain such as `ur.wikipedia.org`. Paths and ports are ignored.

Use **Enable on this site** in the popup to change the current website's rule. Switching a site off in **All websites** mode activates the exclusion list. Embedded frames follow the top-level website. These preferences control where Tahajji formats text and leave Chrome's site access permissions unchanged.

**Reset to defaults** clears both lists, selects all websites and turns font sync back on. It preserves your shared font choices and the main switch.

## How it works

Tahajji uses the Unicode Arabic script extensions property to find matching text. Chrome uses the selected font for Arabic-script characters and falls back to the page's fonts for other scripts and missing glyphs.

Some older pages store Urdu letters in their pre-shaped forms. Tahajji converts those letters and lam-alef ligatures to standard Unicode so the selected font can shape them. It skips editable text and form fields. While Tahajji is active, copying and searching use the converted text. Switching it off restores the original characters in unchanged text nodes.

If a site's service worker blocks a font request, Tahajji retries once by reading the bundled font file directly. Changing the font or size, or switching Tahajji off, cancels any pending retry.

Urdu words use the selected font's natural spacing and ligatures. On mixed-language lines, Tahajji wraps Urdu phrases in temporary spans. It also wraps individual Urdu words when the site's letter spacing or font settings could disrupt how letters join. English text and spaces between languages keep the site's typography. Switching Tahajji off removes the spans.

### Right-to-left reading

Tahajji sets a text block to right-to-left direction and right alignment when **more than half its letters** use the Arabic script. It counts letters in nested formatting and links, ignoring digits, punctuation, spaces, emoji, and combining marks. A tie keeps the site's direction and alignment. Even in an English-majority paragraph, Urdu words still use the selected font.

List items are evaluated individually, including items inside a wrapper. A list switches direction as a whole only when all its items qualify. Floating controls, positioned labels, and the internal layout of inline citation badges do not prevent a paragraph from aligning right. Tahajji avoids changing the direction of navigation menus, flex and grid layouts, and wrappers around separate paragraphs.

Some search results give the heading only as much width as its text. When an RTL heading is an inline block at the start of a row followed by a visible line break, Tahajji moves the heading to the right edge. The site name and URL keep their original positions.

### Switching off

Disabling Tahajji removes its font faces, spacing, alignment, and temporary spans. It also cleans up marked content that a site restores after a reload or inserts later. The site's own fonts and text direction still apply.

## Limitations:

* Line height applies to the whole line, including mixed-language lines.
* Mixed-language form fields and editable text keep the page's space widths so that typing and text selection work normally.
* Text inside images, canvas drawings, and closed shadow roots is outside the document scan.
* All enabled websites on a device use the same font, size and line height.

## Setting up the project:

Clone the repository, open `chrome://extensions`, enable Developer mode, click **Load unpacked**, and select the project directory.

## Testing

Run `node tests/reading.mjs` from the project directory with Node.js and a recent Chrome installation. Set the `CHROME` environment variable if the executable is not named `google-chrome`. The test uses a temporary profile and local pages to check rendered fonts, live edits, scaling, toggles and font loading when a service worker rejects requests. It also exercises the Options page, local and synced storage, and website rules across tabs and embedded frames.

## License:

Released under the [MIT License](https://opensource.org/license/mit/).

## Contributions:

This open-source project encourages contributions from the developer community to improve and expand its features. Developers can participate by submitting code enhancements, bug fixes, or new font additions to enhance the overall Urdu reading experience for users. Feel free to contribute to the project on GitHub to make Urdu content more accessible and enjoyable for everyone.

Checkout [Issues](https://github.com/simptive/tahajji/issues) for priority tasks.

