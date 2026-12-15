// Copyright 2018 The Chromium Authors. All rights reserved.
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

'use strict';

chrome.runtime.onInstalled.addListener(() => {
  // Manifest content scripts cover future navigations, including late-loading frames.
  // Also enable the extension in tabs already open when it was installed or updated.
  chrome.tabs.query({}, tabs => {
    for (const tab of tabs) {
      if (tab.discarded) continue;
      chrome.scripting.executeScript({
        target: {tabId: tab.id, allFrames: true}, files: ['settings.js', 'inject.js']
      }, () => void chrome.runtime.lastError); // Chrome blocks injection on internal pages.
    }
  });
});
