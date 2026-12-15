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

6. **Saves your settings:** Font selection, size and line-height settings don't need to re-configure everytime.

## How it works

Tahajji uses the Unicode Arabic script extensions property to find matching text. Chrome uses the selected font for Arabic-script characters and falls back to the page's fonts for other scripts and missing glyphs.

If a site's service worker blocks a font request, Tahajji retries once by reading the bundled font file directly. Changing the font or size, or switching Tahajji off, cancels any pending retry.

Urdu words use the selected font's natural spacing. When a multi-word Urdu phrase shares an HTML element with other content, Tahajji wraps just the phrase in a temporary span. Spaces between English words and at language boundaries keep their original widths. Switching Tahajji off removes these spans.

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
* Only global settings, it can't save different setting for each website.

## Setting up the project:

Clone the repository, open `chrome://extensions`, enable Developer mode, click **Load unpacked**, and select the project directory.

## Testing

Run `node tests/reading.mjs` from the project directory with Node.js and a recent Chrome installation. Set the `CHROME` environment variable if the executable is not named `google-chrome`. The test uses a temporary profile and a local page to check the fonts Chrome actually renders, live edits, scaling, and disabling and re-enabling the extension. It also verifies font loading when a local service worker rejects font requests.

## License:

Released under the [MIT License](https://opensource.org/license/mit/).

## Contributions:

This open-source project encourages contributions from the developer community to improve and expand its features. Developers can participate by submitting code enhancements, bug fixes, or new font additions to enhance the overall Urdu reading experience for users. Feel free to contribute to the project on GitHub to make Urdu content more accessible and enjoyable for everyone.

Checkout [Issues](https://github.com/simptive/tahajji/issues) for priority tasks.

