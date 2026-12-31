chrome.action.onClicked.addListener(() => {
  chrome.windows.create({ url: "dj.html", type: "popup", width: 1100, height: 750 });
});
