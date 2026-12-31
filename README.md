# <img src="karaoke-dj/icons/48.png" width="32" alt=""> YouTube Music Karaoke

Lyrics on the TV, queue on the laptop. Two parts that work together or on their own:

- **Karaoke TV**: a [Better Lyrics](https://github.com/better-lyrics/better-lyrics) theme with big centered lyrics in fullscreen
- **Karaoke DJ**: a Chromium extension that controls the YouTube Music tab from a separate window

![Karaoke TV theme](images/preview.png)

![Karaoke DJ window](images/dj.png)

*Previews rendered in a mock player with made-up songs and lyrics.*

## Install the theme

1. In Better Lyrics (3.0 or newer), open **Themes**, then **Marketplace**
2. Click **Install from URL** and paste `https://github.com/fuegocoding/ytmusic-karaoke`
3. Turn off **Karaoke subtitles** in the display settings, or music videos will show the video instead of this theme
4. Refresh YouTube Music, open the Lyrics tab and press **F**

To change the lyrics or cover size, look for the `>>>` comments in `style.rics`. Better Lyrics 3.0 uses the section at the bottom of the file, 3.2 uses the `@lyrics` block at the top.

## Install Karaoke DJ

Chromium browsers can't install an unpacked extension from a URL.

1. [Download this repo as a ZIP](https://github.com/fuegocoding/ytmusic-karaoke/archive/refs/heads/main.zip) and unzip it somewhere you'll keep it
2. Open `brave://extensions` or `chrome://extensions` and turn on **Developer mode**
3. Click **Load unpacked** and pick the `karaoke-dj` folder
4. Refresh YouTube Music, then click the extension's icon to open the DJ window

To update, replace the folder with the new one and click the reload arrow on the extension's card.

## Using Karaoke DJ

- **Search** songs, artists, playlists or videos. Open an artist or playlist to pick songs, or press **Add all**
- **Add** songs to the end of the queue or play them next, with a warning if a song is already queued
- **Up next** keeps the playing song at the top. Scroll up for earlier songs, and press **Back to current song** to return
- **Queue**: drag songs to reorder, play now, move to next or remove
- **Undo** the last adds, removes and moves, up to 30 steps. Undoing **Add all** takes the whole list back out, except a song that's playing. Reloading the YouTube Music tab clears the undo history
- **Time left**: how many songs are waiting and how long they'll take

| Key | Action |
| --- | --- |
| Space | Play or pause |
| N / P | Next / previous |
| M | Mute |
| / | Search |
| Ctrl+Z | Undo |

## Requests and privacy

- It only has access to `music.youtube.com`, and works through the tab you already have open
- It asks YouTube Music for data only when you search, open an artist or playlist, or add songs. Repeats come from memory
- The once-a-second refresh only reads the tab you have open and sends nothing to YouTube
- Covers are small versions, loaded only when they're on screen
- There is no tracking

It relies on YouTube Music's internal page code, which isn't an official API. A site update can break it, and nobody can promise how YouTube treats unofficial tools. Not affiliated with YouTube or Google.

## Lyrics caching

Better Lyrics already preloads the next song and keeps lyrics for 7 days, so a song sung this week loads instantly. Karaoke DJ can't download a whole playlist's lyrics: that cache is private to Better Lyrics, and its lyrics server isn't open to bulk downloads.

## Credits

- Theme based on Even Better Lyrics Plus by boidushya and noah
- Queue control approach from [Pear Desktop](https://github.com/pear-devs/pear-desktop) (MIT, see `karaoke-dj/LICENSE-pear-desktop.txt`)
- Font: [Outfit](https://fonts.google.com/specimen/Outfit)
