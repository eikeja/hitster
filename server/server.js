const express = require('express');
const cors = require('cors');
const axios = require('axios');
require('dotenv').config();
const { extractPreviewUrl } = require('./preview');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Spotify Credentials
const CLIENT_ID = process.env.SPOTIFY_CLIENT_ID;
const CLIENT_SECRET = process.env.SPOTIFY_CLIENT_SECRET;

let accessToken = null;
let tokenExpiresAt = 0;

// Helper: Get Access Token (Client Credentials Flow)
async function getAccessToken() {
    const now = Date.now();
    if (accessToken && now < tokenExpiresAt) {
        return accessToken;
    }

    try {
        const response = await axios.post('https://accounts.spotify.com/api/token',
            new URLSearchParams({ grant_type: 'client_credentials' }), {
            headers: {
                'Authorization': 'Basic ' + Buffer.from(CLIENT_ID + ':' + CLIENT_SECRET).toString('base64'),
                'Content-Type': 'application/x-www-form-urlencoded'
            }
        });

        accessToken = response.data.access_token;
        // Expires in defaults to 3600 seconds. Set expiry to slightly before (e.g. 5 mins buffer)
        tokenExpiresAt = now + (response.data.expires_in * 1000) - 300000;
        console.log('New Access Token Retrieved');
        return accessToken;
    } catch (error) {
        console.error('Error fetching access token:', error.response ? error.response.data : error.message);
        throw new Error('Failed to authenticate with Spotify');
    }
}

// Endpoint: Get Playlist Tracks
app.post('/api/playlist', async (req, res) => {
    const { playlistUrl } = req.body;

    if (!playlistUrl) {
        return res.status(400).json({ error: 'Playlist URL is required' });
    }

    // Extract Playlist ID
    // Supports: https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M?si...
    // Supports: spotify:playlist:37i9dQZF1DXcBWIGoYBM5M
    let playlistId = '';
    try {
        if (playlistUrl.includes('spotify:playlist:')) {
            playlistId = playlistUrl.split('spotify:playlist:')[1];
        } else if (playlistUrl.includes('/playlist/')) {
            const parts = playlistUrl.split('/playlist/');
            playlistId = parts[1].split('?')[0];
        }
    } catch (e) {
        return res.status(400).json({ error: 'Invalid Playlist URL format' });
    }

    if (!playlistId) {
        return res.status(400).json({ error: 'Could not extract Playlist ID' });
    }

    try {
        const token = await getAccessToken();

        let allTracks = [];
        let nextUrl = `https://api.spotify.com/v1/playlists/${playlistId}/tracks?fields=next,items(track(name,artists(name),album(name,release_date,release_date_precision,images),external_urls,uri))&limit=50`;

        // Pagination fetching (limit to 100 for now to be safe, or loop until null)
        // User didn't specify limits, but let's fetch up to a reasonable amount (e.g. 300) to avoid timeouts
        let pageCount = 0;
        while (nextUrl && pageCount < 6) { // Max ~300 tracks
            const response = await axios.get(nextUrl, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            const items = response.data.items;
            // Filter out null tracks (can happen if local files)
            const validTracks = items.filter(item => item.track && item.track.album && item.track.album.release_date).map(item => {
                const t = item.track;
                // Standardize Year
                let year = '';
                if (t.album.release_date_precision === 'year') {
                    year = t.album.release_date;
                } else {
                    year = t.album.release_date.split('-')[0];
                }

                return {
                    name: t.name,
                    artist: t.artists.map(a => a.name).join(', '),
                    year: parseInt(year),
                    image: t.album.images.length > 0 ? t.album.images[0].url : null,
                    spotifyUrl: t.external_urls.spotify,
                    uri: t.uri
                };
            });

            allTracks = [...allTracks, ...validTracks];
            nextUrl = response.data.next;
            pageCount++;
        }

        res.json({ tracks: allTracks });

    } catch (error) {
        console.error('Error fetching playlist:', error.response ? error.response.data : error.message);
        res.status(500).json({ error: 'Failed to fetch playlist data from Spotify' });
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
        const response = await axios.get(`https://open.spotify.com/embed/track/${trackId}`, { timeout: 10000 });
        const previewUrl = extractPreviewUrl(response.data);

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
