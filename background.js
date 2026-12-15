// Copyright 2018 The Chromium Authors. All rights reserved.
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

'use strict';

chrome.runtime.onInstalled.addListener(({reason}) => {
  if (reason === 'install') {
    chrome.storage.sync.set({active: true, font: 'mehr_nastaliq_web', fontScale: 100, lineScale: 100});
  }

  // Manifest content scripts cover future navigations, including late-loading frames.
  // Also enable the extension in tabs already open when it was installed or updated.
  chrome.tabs.query({}, tabs => {
    for (const tab of tabs) {
      if (tab.discarded) continue;
      chrome.scripting.executeScript({
        target: {tabId: tab.id, allFrames: true}, files: ['inject.js']
      }, () => void chrome.runtime.lastError); // Chrome blocks injection on internal pages.
    }
  });
});
