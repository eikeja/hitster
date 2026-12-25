const express = require('express');
const cors = require('cors');
require('dotenv').config();
const { fetchEmbed } = require('./embed');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Playlist entries contain neither year nor cover, pasted links only the uri, so look up the track itself
async function getTrack(entry) {
    const id = entry.uri.split(':')[2];
    const track = await fetchEmbed('track', id).catch((error) => {
        console.error(`Error fetching track ${id}:`, error.message);
        return null;
    });

    return {
        name: track?.name ?? entry.title ?? 'Unknown Track',
        artist: track?.artists?.map(a => a.name).join(', ') || entry.subtitle || 'Unknown Artist',
        year: parseInt(track?.releaseDate?.isoString) || 0, // 0: unknown, printed as ????
        image: track?.visualIdentity?.image?.[0]?.url ?? null,
        spotifyUrl: `https://open.spotify.com/track/${id}`,
        uri: entry.uri
    };
}

// Endpoint: Get Playlist Tracks
app.post('/api/playlist', async (req, res) => {
    const { playlistUrl } = req.body;

    if (!playlistUrl) {
        return res.status(400).json({ error: 'Playlist URL is required' });
    }

    // Supports: any number of track links or URIs, as copied from the Spotify desktop app
    const pasted = [...String(playlistUrl).matchAll(/\btrack[:/]([A-Za-z0-9]{22})\b/g)].map(([, id]) => ({ uri: `spotify:track:${id}` }));

    // Supports: https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M?si...
    // Supports: spotify:playlist:37i9dQZF1DXcBWIGoYBM5M
    const playlistId = String(playlistUrl).match(/\bplaylist[:/]([A-Za-z0-9]{22})\b/)?.[1];

    if (!pasted.length && !playlistId) {
        return res.status(400).json({ error: 'No playlist or track links found' });
    }

    try {
        // shortcut: the embed page lists at most 100 tracks, paste the track links for longer playlists
        const playlist = pasted.length ? { trackList: pasted } : await fetchEmbed('playlist', playlistId);

        if (!playlist) {
            return res.status(404).json({ error: 'Playlist not found. It has to be public.' });
        }

        const entries = playlist.trackList.filter(entry => entry.uri.startsWith('spotify:track:'));
        const tracks = [];
        for (let i = 0; i < entries.length; i += 10) {
            tracks.push(...await Promise.all(entries.slice(i, i + 10).map(getTrack)));
        }

        res.json({ tracks, truncated: !pasted.length && playlist.trackList.length >= 100 });

    } catch (error) {
        console.error('Error fetching playlist:', error.message);
        res.status(502).json({ error: 'Failed to fetch playlist data from Spotify' });
    }
});

// Endpoint: Get the 30 second preview of a track.
// The Web API no longer returns preview_url, but Spotify's public embed player still contains it.
app.get('/api/preview/:trackId', async (req, res) => {
    const { trackId } = req.params;

    if (!/^[A-Za-z0-9]{22}$/.test(trackId)) {
        return res.status(400).json({ error: 'Invalid track ID' });
    }

    try {
        const previewUrl = (await fetchEmbed('track', trackId))?.audioPreview?.url;

        if (!previewUrl) {
            return res.status(404).json({ error: 'No preview available for this track' });
        }

        res.json({ previewUrl });
    } catch (error) {
        console.error('Error fetching preview:', error.message);
        res.status(502).json({ error: 'Failed to fetch preview from Spotify' });
    }
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
