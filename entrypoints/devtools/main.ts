// Runs once when DevTools opens. Its only job is to add the OriginScope tab.
chrome.devtools.panels.create('OriginScope', '', 'panel.html');
