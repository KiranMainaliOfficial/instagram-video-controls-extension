const box = document.getElementById('enabled');
const unmuteBox = document.getElementById('autoUnmute');
chrome.storage.sync.get({ enabled: true, autoUnmute: false }, (d) => {
  box.checked = d.enabled;
  unmuteBox.checked = d.autoUnmute;
});
box.addEventListener('change', () => {
  chrome.storage.sync.set({ enabled: box.checked });
});
unmuteBox.addEventListener('change', () => {
  chrome.storage.sync.set({ autoUnmute: unmuteBox.checked });
});
