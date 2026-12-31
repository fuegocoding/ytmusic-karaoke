# YouTube Music Karaoke

Lyrics on the TV, queue on the laptop. Two parts that work together or on their own:

- **Karaoke TV**: a [Better Lyrics](https://github.com/better-lyrics/better-lyrics) theme with big centered lyrics in fullscreen
- **Karaoke DJ**: a Chromium extension that controls the YouTube Music tab from a separate window

![Karaoke TV theme](images/preview.png)

*Preview rendered in a mock player with made-up lyrics.*

## Install the theme

1. In Better Lyrics (3.2 or newer), open **Themes**, then **Marketplace**
2. Click **Install from URL** and paste `https://github.com/fuegocoding/ytmusic-karaoke`
3. Turn off **Karaoke subtitles** in the display settings, or music videos will show the video instead of this theme
4. Refresh YouTube Music, open the Lyrics tab and press **F**

To change sizes, look for the `>>>` comments in `style.rics`.

## Install Karaoke DJ

Chromium browsers can't install an unpacked extension from a URL.

1. [Download this repo as a ZIP](https://github.com/fuegocoding/ytmusic-karaoke/archive/refs/heads/main.zip) and unzip it
2. Open `brave://extensions` or `chrome://extensions` and turn on **Developer mode**
3. Click **Load unpacked** and pick the `karaoke-dj` folder
4. Refresh YouTube Music, then click the extension's icon to open the DJ window

It can search, play next, add to queue, reorder, remove, skip, seek and change the volume. It only has access to `music.youtube.com`.

It relies on YouTube Music's internal page code, so a site update can break it. Not affiliated with YouTube or Google.

## Credits

- Theme based on Even Better Lyrics Plus by boidushya and noah
- Queue control approach from [Pear Desktop](https://github.com/pear-devs/pear-desktop) (MIT, see `karaoke-dj/LICENSE-pear-desktop.txt`)
- Font: [Outfit](https://fonts.google.com/specimen/Outfit)
