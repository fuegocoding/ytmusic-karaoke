const $ = (id) => document.getElementById(id);

const ICONS = {
  play: "M8 5v14l11-7z",
  pause: "M6 5h4v14H6zm8 0h4v14h-4z",
  prev: "M6 6h2v12H6zm3.5 6 8.5 6V6z",
  next: "M16 6h2v12h-2zM6 18l8.5-6L6 6z",
  sound: "M3 9v6h4l5 5V4L7 9zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4z",
  muted: "M3 9v6h4l5 5V4L7 9zm18 .4L19.600 8 17.500 10.100 15.400 8 14 9.400 16.100 11.500 14 13.600 15.400 15 17.500 12.900 19.600 15 21 13.600 18.900 11.500z",
  top: "M5 4h14v2H5zm7 4-6 6h4v6h4v-6h4z",
  add: "M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z",
  close: "m6.400 5 5.600 5.600L17.600 5 19 6.400 13.400 12l5.600 5.600-1.400 1.400-5.600-5.600L6.400 19 5 17.600l5.600-5.600L5 6.400z",
};
function setIcon(button, name) {
  if (button.dataset.icon === name) return;
  button.dataset.icon = name;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", ICONS[name]);
  svg.append(path);
  button.replaceChildren(svg);
}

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

let toastTimer;
function toast(text) {
  $("msg").textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $("msg").textContent = ""; }, 4000);
}
function show(res) {
  if (res.error) toast(res.error);
  return res;
}

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const seconds = (text) => (text || "").split(":").reduce((sum, n) => sum * 60 + (Number(n) || 0), 0);

// Ask Google's image servers for small versions instead of full-size covers.
const small = (url) => url
  .replace(/=w\d+-h\d+/, "=w96-h96")
  .replace(/^(https:\/\/i\.ytimg\.com\/vi\/[\w-]+\/).*/, "$1mqdefault.jpg");

// Singer names stay on this computer, saved per song.
const singers = JSON.parse(localStorage.getItem("singers") || "{}");
let editing = false;
function singerTag(id) {
  const tag = document.createElement("button");
  const paint = () => {
    tag.textContent = singers[id] || "+ Singer";
    tag.className = singers[id] ? "singer set" : "singer";
  };
  paint();
  tag.title = "Who's singing?";
  tag.onclick = () => {
    editing = true;
    const input = document.createElement("input");
    input.className = "singer";
    input.value = singers[id] || "";
    input.maxLength = 30;
    input.setAttribute("aria-label", "Singer name");
    const finish = (keep) => {
      if (!editing) return;
      editing = false;
      const name = input.value.trim();
      if (keep) {
        if (name) singers[id] = name; else delete singers[id];
        localStorage.setItem("singers", JSON.stringify(singers));
      }
      queueKey = ""; // the same song can be queued twice, so repaint every row
      paint();
      input.replaceWith(tag);
    };
    input.onkeydown = (e) => {
      if (e.key === "Enter") finish(true);
      if (e.key === "Escape") finish(false);
    };
    input.onblur = () => finish(true);
    tag.replaceWith(input);
    input.focus();
  };
  return tag;
}

function row(song, buttons) {
  const li = document.createElement("li");
  const img = document.createElement("img");
  img.className = "cover";
  img.alt = "";
  img.loading = "lazy";
  img.decoding = "async";
  img.draggable = false;
  if (song.cover) img.src = small(song.cover);
  const info = document.createElement("div");
  info.className = "info";
  const title = document.createElement("b");
  title.textContent = title.title = song.title;
  const artist = document.createElement("small");
  artist.textContent = song.artist;
  info.append(title, artist);
  const actions = document.createElement("div");
  actions.className = "actions";
  for (const [icon, tip, action] of buttons) {
    const b = document.createElement("button");
    setIcon(b, icon);
    b.title = tip;
    b.setAttribute("aria-label", `${tip}: ${song.title}`);
    b.onclick = action;
    actions.append(b);
  }
  li.append(img, info, actions);
  return li;
}

let state = null;
let queueKey = "";
let sliding = null;
let dragged = null;

function queueRow(song, index, current) {
  const at = { index, id: song.id };
  const li = row(song, [
    ["play", "Play now", () => send("jump", at).then(refresh)],
    ["top", "Move to next", () => send("bump", at).then(refresh)],
    ["close", "Remove", () => send("remove", at).then(refresh)],
  ]);
  const length = document.createElement("span");
  length.className = "length";
  length.textContent = song.length;
  li.lastChild.before(singerTag(song.id), length);
  if (song.selected) li.classList.add("selected");
  else if (index < current) li.classList.add("played");

  li.draggable = true;
  li.ondragstart = (e) => { dragged = at; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", song.title); };
  li.ondragover = (e) => { if (dragged) { e.preventDefault(); li.classList.add("drop"); } };
  li.ondragleave = () => li.classList.remove("drop");
  li.ondragend = () => { dragged = null; };
  li.ondrop = async (e) => {
    e.preventDefault();
    li.classList.remove("drop");
    const from = dragged;
    dragged = null;
    if (!from || from.index === index) return;
    // The song lands above the row it's dropped on.
    const to = from.index < index ? index - 1 : index;
    if (to !== from.index) await send("move", { ...from, to });
    refresh();
  };
  return li;
}

async function refresh() {
  const s = await send("state");
  if (s.error) return;
  state = s;
  const current = s.queue.findIndex((q) => q.selected);
  const now = s.queue[current];
  const singer = now && singers[now.id];
  $("title").textContent = s.title || "Nothing playing";
  $("artist").textContent = singer ? `${s.artist} · ${singer} is singing` : s.artist;
  $("cover").hidden = !now?.cover;
  if (now?.cover && $("cover").src !== small(now.cover)) $("cover").src = small(now.cover);
  $("time").textContent = `${clock(s.time)} / ${clock(s.duration)}`;
  setIcon($("toggle"), s.playing ? "pause" : "play");
  setIcon($("mute"), s.volume ? "sound" : "muted");
  if (sliding !== "seek") { $("seek").max = s.duration || 1; $("seek").value = s.time; }
  if (sliding !== "volume") $("volume").value = s.volume;

  // Only rebuild the list when it changes, and never under a drag or a half-typed name.
  const key = JSON.stringify(s.queue);
  if (key === queueKey || dragged || editing) return;
  queueKey = key;
  const upcoming = s.queue.slice(current + 1);
  const minutes = Math.round(upcoming.reduce((sum, q) => sum + seconds(q.length), 0) / 60);
  $("left").textContent = upcoming.length ? `${upcoming.length} song${upcoming.length > 1 ? "s" : ""}, ${minutes} min` : "";
  if (s.queue.length) $("queue").replaceChildren(...s.queue.map((song, i) => queueRow(song, i, current)));
  else $("queue").replaceChildren(empty("The queue is empty."));
}

function empty(text) {
  const li = document.createElement("li");
  li.className = "empty";
  li.textContent = text;
  return li;
}

for (const id of ["prev", "toggle", "next"]) $(id).onclick = () => send(id).then(refresh);
setIcon($("prev"), "prev");
setIcon($("toggle"), "play");
setIcon($("next"), "next");
setIcon($("mute"), "sound");

let volumeBefore = 100;
$("mute").onclick = async () => {
  if (!state) return;
  if (state.volume) volumeBefore = state.volume;
  await send("volume", state.volume ? 0 : volumeBefore);
  refresh();
};
for (const id of ["seek", "volume"]) {
  $(id).oninput = () => { sliding = id; };
  $(id).onchange = async () => { await send(id, Number($(id).value)); sliding = null; };
}

// Buttons keep their own Space key; typing is never taken as a shortcut.
document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.target.matches("input:not([type=range])")) return;
  const key = e.key.toLowerCase();
  if (key === " " && !e.target.matches("button")) { e.preventDefault(); $("toggle").click(); }
  if (key === "n") $("next").click();
  if (key === "p") $("prev").click();
  if (key === "m") $("mute").click();
  if (key === "/") { e.preventDefault(); $("q").select(); }
});

// One request per button press at most, however fast someone clicks.
let adding = false;
async function add(song, next) {
  if (adding) return;
  if (state?.queue.some((q) => q.id === song.id) && !confirm(`"${song.title}" is already in the queue. Add it again?`)) return;
  adding = true;
  const res = await send("add", { id: song.id, next });
  adding = false;
  if (!res.error) toast(next ? `Playing next: ${song.title}` : `Added: ${song.title}`);
  refresh();
}

// Searches only run on Enter, and repeats come from memory instead of YouTube.
const searched = new Map();
let searching = false;
$("search").onsubmit = async (e) => {
  e.preventDefault();
  const query = $("q").value.trim();
  if (!query || searching) return;
  let results = searched.get(query.toLowerCase());
  if (!results) {
    searching = true;
    $("results").replaceChildren(empty("Searching…"));
    const res = await send("search", query);
    searching = false;
    if (!res.results) return $("results").replaceChildren(empty("Search didn't work. Try again."));
    // Official songs first: their timing matches lyrics better than videos.
    const isSong = (s) => Number(s.artist.startsWith("Song"));
    results = res.results.sort((a, b) => isSong(b) - isSong(a));
    searched.set(query.toLowerCase(), results);
  }
  if (!results.length) return $("results").replaceChildren(empty("Nothing found."));
  $("results").replaceChildren(...results.map((song) => row(song, [
    ["top", "Play next", () => add(song, true)],
    ["add", "Add to end", () => add(song, false)],
  ])));
  $("results").scrollTop = 0;
};

(async function loop() {
  await refresh();
  setTimeout(loop, 1000);
})();
