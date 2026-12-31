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
  back: "M20 11H7.800l5.600-5.600L12 4l-8 8 8 8 1.400-1.400L7.800 13H20z",
  open: "M9 6l-1.400 1.400 4.600 4.600-4.600 4.600L9 18l6-6z",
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

// The playing song stays at the top until someone scrolls away from it.
let following = true;
const currentTop = () => document.querySelector("#queue .selected")?.offsetTop ?? 0;
function toCurrent(behavior = "instant") {
  $("queue").scrollTo({ top: currentTop(), behavior });
}
function checkFollowing() {
  following = Math.abs($("queue").scrollTop - currentTop()) < 30;
  $("follow").hidden = following;
}
$("queue").onscroll = checkFollowing;
$("follow").onclick = () => toCurrent("smooth");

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
  li.lastChild.before(length);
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
  $("title").textContent = s.title || "Nothing playing";
  $("artist").textContent = s.artist;
  $("cover").hidden = !now?.cover;
  if (now?.cover && $("cover").src !== small(now.cover)) $("cover").src = small(now.cover);
  $("time").textContent = `${clock(s.time)} / ${clock(s.duration)}`;
  $("undo").disabled = !s.undo;
  $("undo").title = s.undo ? `Undo: ${s.undo} (Ctrl+Z)` : "Nothing to undo";
  setIcon($("toggle"), s.playing ? "pause" : "play");
  setIcon($("mute"), s.volume ? "sound" : "muted");
  if (sliding !== "seek") { $("seek").max = s.duration || 1; $("seek").value = s.time; }
  if (sliding !== "volume") $("volume").value = s.volume;

  // Only rebuild the list when it changes, and never under a drag.
  const key = JSON.stringify(s.queue);
  if (key === queueKey || dragged) return;
  queueKey = key;
  const upcoming = s.queue.slice(current + 1);
  const minutes = Math.round(upcoming.reduce((sum, q) => sum + seconds(q.length), 0) / 60);
  $("left").textContent = upcoming.length ? `${upcoming.length} song${upcoming.length > 1 ? "s" : ""}, ${minutes} min` : "";
  checkFollowing(); // the scroll event may not have fired yet
  const wasFollowing = following;
  const scroll = $("queue").scrollTop;
  if (s.queue.length) $("queue").replaceChildren(...s.queue.map((song, i) => queueRow(song, i, current)));
  else $("queue").replaceChildren(empty("The queue is empty."));
  if (wasFollowing) toCurrent(); else $("queue").scrollTop = scroll;
  checkFollowing();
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

$("undo").onclick = async () => {
  if ($("undo").disabled) return;
  $("undo").disabled = true; // until the refresh below, so a double click is one undo
  const res = await send("undo");
  if (!res.error) toast(`Undone: ${res.undone}${res.kept ? ". Kept the song that's playing." : ""}`);
  refresh();
};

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
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey && !e.target.matches("input:not([type=range])")) {
    e.preventDefault();
    return $("undo").click();
  }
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

async function addAll(list) {
  if (adding) return;
  adding = $("addAll").disabled = true;
  const res = await send("add", { playlist: list.playlist, next: false });
  adding = $("addAll").disabled = false;
  if (!res.error) toast(`Added ${res.added} songs from ${list.title}`);
  refresh();
}

// YouTube is only asked on Enter or a click, and repeats come from memory.
const loaded = new Map();
function load(cmd, arg) {
  const key = JSON.stringify([cmd, arg]);
  if (!loaded.has(key)) {
    loaded.set(key, send(cmd, arg).then((res) => {
      if (!res.results) loaded.delete(key);
      return res;
    }));
  }
  return loaded.get(key);
}

let type = "songs";
let query = "";
let latest = 0; // a slow answer must not replace a newer one

async function fill(cmd, arg, makeRow) {
  const turn = ++latest;
  $("results").replaceChildren(empty("Loading…"));
  const res = await load(cmd, arg);
  if (turn !== latest) return null;
  if (!res.results) $("results").replaceChildren(empty("That didn't work. Try again."));
  else if (!res.results.length) $("results").replaceChildren(empty("Nothing found."));
  else $("results").replaceChildren(...res.results.map(makeRow));
  $("results").scrollTop = 0;
  return res;
}

const songRow = (song) => row(song, [
  ["top", "Play next", () => add(song, true)],
  ["add", "Add to end", () => add(song, false)],
]);

function linkRow(item) {
  const open = () => openList(item);
  const li = row(item, [["open", "See songs", (e) => { e.stopPropagation(); open(); }]]);
  li.classList.add("link");
  li.onclick = open;
  if (type === "artists") li.querySelector(".cover").classList.add("round");
  return li;
}

function search() {
  $("opened").hidden = true;
  if (!query) return;
  fill("search", { query, type }, type === "songs" || type === "videos" ? songRow : linkRow);
}

async function openList(item) {
  $("opened").hidden = false;
  $("openedTitle").textContent = item.title;
  $("addAll").hidden = true;
  const res = await fill("open", { link: item.link, type }, songRow);
  if (!res?.results?.length || !res.playlist) return;
  $("addAll").hidden = false;
  $("addAll").onclick = () => addAll({ playlist: res.playlist, title: item.title });
}

setIcon($("back"), "back");
$("back").onclick = search;
$("search").onsubmit = (e) => {
  e.preventDefault();
  query = $("q").value.trim();
  search();
};
for (const button of document.querySelectorAll("#types button")) {
  button.onclick = () => {
    type = button.dataset.type;
    for (const b of document.querySelectorAll("#types button")) b.setAttribute("aria-pressed", b === button);
    query = $("q").value.trim();
    search();
  };
}

localStorage.removeItem("singers"); // left over from version 1.1

(async function loop() {
  await refresh();
  setTimeout(loop, 1000);
})();
