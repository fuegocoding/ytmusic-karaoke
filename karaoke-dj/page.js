// Runs inside the YouTube Music tab (MAIN world). Must stay self-contained.
async function ytm(cmd, arg) {
  const app = document.querySelector("ytmusic-app");
  const queue = document.querySelector("#queue");
  const player = document.querySelector("#movie_player");
  const bar = document.querySelector("ytmusic-player-bar");
  const store = queue?.queue?.store?.store;
  if (!app || !store || !player) return { error: "YouTube Music isn't ready. Play a song in that tab first." };

  const text = (t) => (t?.runs || []).map((r) => r.text).join("");
  const unwrap = (it) => it.playlistPanelVideoRenderer ||
    it.playlistPanelVideoWrapperRenderer?.primaryRenderer?.playlistPanelVideoRenderer;
  // Smallest cover that still looks sharp in a 48px row.
  const cover = (t) => {
    const list = t?.thumbnails || [];
    return (list.find((x) => x.width >= 60) || list.at(-1))?.url || "";
  };
  const items = () => store.getState().queue.items;
  const current = () => items().findIndex((it) => unwrap(it)?.selected);

  // Undo steps live in the tab itself, so they go away when the tab reloads.
  const undo = (window.karaokeDjUndo ||= []);
  const remember = (step) => { undo.push(step); if (undo.length > 30) undo.shift(); };
  const insert = (list, index) => queue.dispatch({
    type: "ADD_ITEMS",
    payload: {
      nextQueueItemId: store.getState().queue.nextQueueItemId,
      index, items: list, shuffleEnabled: false, shouldAssignIds: true,
    },
  });
  const idAt = (i) => unwrap(items()[i] || {})?.videoId;
  // The copy of a song closest to where it was last seen, or -1.
  const find = (id, near) => items().reduce((best, _, i) =>
    (id && idAt(i) === id && (best < 0 || Math.abs(i - near) < Math.abs(best - near)) ? i : best), -1);
  // Where a song used to be, judged by its old neighbours. -1 if they're gone too.
  const oldPlace = (step) => {
    const before = find(step.before, step.index - 1);
    return before >= 0 ? before + 1 : find(step.after, step.index);
  };

  if (cmd === "state") {
    const data = player.getVideoData?.() || {};
    return {
      title: data.title || "",
      artist: data.author || "",
      playing: player.getPlayerState?.() === 1,
      time: player.getCurrentTime?.() || 0,
      duration: player.getDuration?.() || 0,
      volume: player.getVolume?.() ?? 100,
      undo: undo.at(-1)?.label || "",
      queue: items().map((it) => {
        const v = unwrap(it);
        return {
          id: v?.videoId || "", title: text(v?.title), artist: text(v?.shortBylineText),
          length: text(v?.lengthText), cover: cover(v?.thumbnail), selected: !!v?.selected,
        };
      }),
    };
  }
  if (cmd === "toggle") player.getPlayerState() === 1 ? player.pauseVideo() : player.playVideo();
  if (cmd === "next") document.querySelector(".next-button.ytmusic-player-bar")?.click();
  if (cmd === "prev") document.querySelector(".previous-button.ytmusic-player-bar")?.click();
  if (cmd === "seek") player.seekTo(arg, true);
  if (cmd === "volume") bar?.updateVolume ? bar.updateVolume(arg) : player.setVolume(arg);

  // Queue edits check the video id so a stale click can't hit the wrong song.
  if (["jump", "remove", "bump", "move"].includes(cmd)) {
    const { index, id } = arg;
    const item = items()[index];
    if (idAt(index) !== id) return { error: "Queue changed, try again." };
    const title = text(unwrap(item).title);
    const step = { id, index, before: idAt(index - 1), after: idAt(index + 1) };
    if (cmd === "jump") queue.dispatch({ type: "SET_INDEX", payload: index });
    if (cmd === "remove") {
      queue.dispatch({ type: "REMOVE_ITEM", payload: index });
      remember({ ...step, type: "remove", item, label: `Removed ${title}` });
    }
    if (cmd === "bump" || cmd === "move") {
      const cur = current();
      const to = cmd === "move" ? arg.to : index > cur ? cur + 1 : cur;
      if (to !== index) {
        queue.dispatch({ type: "MOVE_ITEM", payload: { fromIndex: index, toIndex: to } });
        remember({ ...step, type: "move", to, label: `Moved ${title}` });
      }
    }
  }

  if (cmd === "undo") {
    const step = undo.pop();
    if (!step) return { error: "Nothing to undo." };
    if (step.type === "add") {
      // Added songs carry a tag, so other copies of the same song are left alone.
      let removed = 0;
      let kept = 0;
      for (let i = items().length - 1; i >= 0; i--) {
        const v = unwrap(items()[i]);
        if (v?.karaokeDjTag !== step.tag) continue;
        if (v.selected) { kept++; continue; }
        queue.dispatch({ type: "REMOVE_ITEM", payload: i });
        removed++;
      }
      if (!removed && !kept) return { error: "Those songs aren't in the queue anymore." };
      return { undone: step.label, kept };
    }
    const place = oldPlace(step);
    const from = step.type === "move" ? find(step.id, step.to) : 0;
    if (place < 0 || from < 0) return { error: "The queue changed too much to undo that." };
    if (step.type === "move") {
      queue.dispatch({ type: "MOVE_ITEM", payload: { fromIndex: from, toIndex: place > from ? place - 1 : place } });
    } else {
      const copy = structuredClone(step.item);
      unwrap(copy).selected = false;
      insert([copy], place);
    }
    return { undone: step.label };
  }

  // arg.id is one song, arg.playlist is a whole playlist. Either way it's a single request.
  if (cmd === "add") {
    const res = await app.networkManager.fetch("/music/get_queue", {
      queueContextParams: store.getState().queue.queueContextParams,
      queueInsertPosition: arg.next ? "INSERT_AFTER_CURRENT_VIDEO" : "INSERT_AT_END",
      ...(arg.playlist ? { playlistId: arg.playlist } : { videoIds: [arg.id] }),
    });
    const added = (res?.queueDatas || []).map((d) => d.content).filter(Boolean);
    if (!added.length) return { error: "Couldn't add that one." };
    const tag = `${Date.now()}-${Math.random()}`;
    for (const item of added) if (unwrap(item)) unwrap(item).karaokeDjTag = tag;
    insert(added, arg.next ? current() + 1 || items().length : items().length);
    remember({ type: "add", tag, label: added.length > 1 ? `Added ${added.length} songs` : `Added ${text(unwrap(added[0])?.title)}` });
    return { added: added.length };
  }

  // Rows from a search, artist or playlist page: songs have a video id, the rest link to a page.
  const read = (page) => {
    const found = [];
    const seen = new Set();
    const walk = (node) => {
      if (!node || typeof node !== "object") return;
      const row = node.musicResponsiveListItemRenderer;
      const id = row?.playlistItemData?.videoId;
      const link = row?.navigationEndpoint?.browseEndpoint?.browseId;
      if ((id || link) && !seen.has(id || link)) {
        seen.add(id || link);
        const col = (i) => text(row.flexColumns?.[i]?.musicResponsiveListItemFlexColumnRenderer?.text);
        found.push({ id, link, title: col(0), artist: col(1), cover: cover(row.thumbnail?.musicThumbnailRenderer?.thumbnail) });
      }
      Object.values(node).forEach(walk);
    };
    walk(page);
    return found;
  };

  if (cmd === "search") {
    // YouTube Music's own search filters. Playlists: its official ones first, then people's.
    const filters = {
      songs: ["EgWKAQIIAWoKEAkQBRAKEAMQBA=="],
      videos: ["EgWKAQIQAWoKEAkQChAFEAMQBA=="],
      artists: ["EgWKAQIgAWoKEAkQChAFEAMQBA=="],
      playlists: ["EgeKAQQoADgBagwQDhAKEAMQBRAJEBU=", "EgeKAQQoAEABagoQAxAEEAoQCRAF"],
    }[arg.type];
    const results = [];
    for (const params of filters) results.push(...read(await app.networkManager.fetch("/search", { query: arg.query, params })));
    const wantsSong = arg.type === "songs" || arg.type === "videos";
    return { results: results.filter((x) => (wantsSong ? x.id : !x.id && x.link)) };
  }

  if (cmd === "open") {
    let page = await app.networkManager.fetch("/browse", { browseId: arg.link });
    let list = arg.link;
    if (arg.type === "artists") {
      // The artist page shows five songs and links to a playlist with the rest.
      list = "";
      const walk = (node) => {
        if (list || !node || typeof node !== "object") return;
        const more = node.musicShelfRenderer?.bottomEndpoint?.browseEndpoint?.browseId;
        if (more?.startsWith("VL")) list = more;
        else Object.values(node).forEach(walk);
      };
      walk(page);
      if (list) page = await app.networkManager.fetch("/browse", { browseId: list });
    }
    return { results: read(page).filter((x) => x.id), playlist: list.replace(/^VL/, "") };
  }
  return { ok: true };
}
