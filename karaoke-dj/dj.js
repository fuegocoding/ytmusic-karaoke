const $ = (id) => document.getElementById(id);
let queueKey = "";
let dragging = null;

async function send(cmd, arg = null) {
  try {
    const tabs = await chrome.tabs.query({ url: "https://music.youtube.com/*" });
    const tab = tabs.find((t) => t.audible) || tabs[0];
    if (!tab) return show({ error: "Open music.youtube.com in a tab." });
    const [run] = await chrome.scripting.executeScript({
      target: { tabId: tab.id }, world: "MAIN", func: ytm, args: [cmd, arg],
    });
    return show(run.result || { error: "No answer from the YouTube Music tab. Reload it." });
  } catch (e) {
    return show({ error: e.message });
  }
}

let errorUntil = 0;
function show(res) {
  if (res.error) { $("msg").textContent = res.error; errorUntil = Date.now() + 4000; }
  else if (Date.now() > errorUntil) $("msg").textContent = "";
  return res;
}

function row(song, buttons, selected) {
  const li = document.createElement("li");
  if (selected) li.className = "selected";
  const info = document.createElement("div");
  info.textContent = song.title;
  const small = document.createElement("small");
  small.textContent = song.artist;
  info.append(small);
  li.append(info);
  for (const [label, tip, action] of buttons) {
    const b = document.createElement("button");
    b.textContent = label;
    b.title = tip;
    b.onclick = action;
    li.append(b);
  }
  return li;
}

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

async function refresh() {
  const s = await send("state");
  if (s.error) return;
  $("title").textContent = s.title;
  $("artist").textContent = s.artist;
  $("time").textContent = `${clock(s.time)} / ${clock(s.duration)}`;
  if (dragging !== "seek") { $("seek").max = s.duration || 1; $("seek").value = s.time; }
  if (dragging !== "volume") $("volume").value = s.volume;
  // Only rebuild the list when it changes, so scrolling and clicks stay smooth.
  const key = JSON.stringify(s.queue);
  if (key === queueKey) return;
  queueKey = key;
  $("queue").replaceChildren(...s.queue.map((song, index) => {
    const at = { index, id: song.id };
    return row(song, [
      ["▶", "Play now", () => send("jump", at)],
      ["⤴", "Move to next", () => send("bump", at)],
      ["✕", "Remove", () => send("remove", at)],
    ], song.selected);
  }));
}

for (const id of ["prev", "toggle", "next"]) $(id).onclick = () => send(id);
for (const id of ["seek", "volume"]) {
  $(id).oninput = () => { dragging = id; };
  $(id).onchange = async () => { await send(id, Number($(id).value)); dragging = null; };
}

$("search").onsubmit = async (e) => {
  e.preventDefault();
  const query = $("q").value.trim();
  if (!query) return;
  const res = await send("search", query);
  if (!res.results) return;
  if (!res.results.length) return show({ error: "Nothing found." });
  // Official songs first: their timing matches lyrics better than videos.
  const isSong = (s) => Number(s.artist.startsWith("Song"));
  res.results.sort((a, b) => isSong(b) - isSong(a));
  $("results").replaceChildren(...res.results.map((song) => row(song, [
    ["Next", "Play next", () => send("add", { id: song.id, next: true })],
    ["+", "Add to end", () => send("add", { id: song.id, next: false })],
  ])));
};

(async function loop() {
  await refresh();
  setTimeout(loop, 500);
})();
