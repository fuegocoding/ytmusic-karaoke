// One DJ window at a time: clicking the icon again brings the open one to the front.
chrome.action.onClicked.addListener(async () => {
  const [open] = await chrome.runtime.getContexts({ contextTypes: ["TAB"] });
  if (open) return chrome.windows.update(open.windowId, { focused: true });
  chrome.windows.create({ url: "dj.html", type: "popup", width: 1100, height: 780 });
});
