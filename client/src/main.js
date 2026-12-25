import { generatePDF } from './pdf-generator';
import { initScanner } from './scanner';
import { parseTrackId } from './track-id';

const app = document.getElementById('app');
const navCreate = document.getElementById('nav-create');
const navPlay = document.getElementById('nav-play');

let currentView;
let tracks = [];
let scanner = null;
let audio = null;

const API_URL = import.meta.env.VITE_API_URL || '';
const SILENCE = 'data:audio/wav;base64,UklGRiwAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQgAAACAgICAgICAgA==';

// --- Routing ---
function updateView(view) {
  currentView = view;
  navCreate.classList.toggle('active', view === 'create');
  navPlay.classList.toggle('active', view === 'play');

  // Stop camera and music when leaving the play view
  scanner?.destroy();
  audio?.pause();
  scanner = audio = null;

  render();
}

const showCurrentView = () => updateView(location.hash === '#play' ? 'play' : 'create');
window.addEventListener('hashchange', showCurrentView);

// --- Render Logic ---
function render() {
  app.innerHTML = '';

  const container = document.createElement('div');
  container.className = 'container fade-in';
  app.appendChild(container); // before rendering: qr-scanner hides videos that are not in the document yet

  if (currentView === 'create') {
    renderCreateOnly(container);
  } else {
    renderPlayOnly(container);
  }
}

import { parseCSV } from './csv-parser';

function renderCreateOnly(container) {
  container.innerHTML = `
        <h2>Create Game</h2>
        <p style="margin-bottom: 1.5rem; color: #cbd5e1;">Enter a Spotify playlist link OR upload a CSV to generate your game cards.</p>
        <p style="color: #cbd5e1;">More than 100 songs? In the Spotify desktop app, click a song in the playlist, press Ctrl+A and Ctrl+C (Mac: Cmd), then paste all the links here.</p>
        
        <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
            <textarea id="playlist-url" rows="3" aria-label="Playlist link or song links" placeholder="https://open.spotify.com/playlist/..." style="flex: 1; min-width: 250px;"></textarea>
            <button id="btn-fetch">Load Playlist</button>
        </div>

        <div style="margin-top: 1rem; padding-top: 1rem; border-top: 1px solid var(--glass-border);">
            <p style="margin-bottom: 0.5rem; font-size: 0.9rem; color: #94a3b8;">Or upload CSV (Track Name, Artist Name, Release Date, Track URI)</p>
            <input type="file" id="csv-file" accept=".csv" />
        </div>
        
        <div id="loading" style="display: none; text-align: center; margin: 2rem;">
            <div class="spinner"></div>
            <p>Loading...</p>
        </div>

        <div id="results" style="display: none; margin-top: 2rem;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
                <h3 id="track-count">Target Tracks</h3>
                <button id="btn-pdf" style="background: linear-gradient(135deg, #10b981, #059669);">Download Cards PDF</button>
            </div>
            <div class="track-list" id="track-list"></div>
        </div>
    `;

  const btnFetch = container.querySelector('#btn-fetch');
  const inputUrl = container.querySelector('#playlist-url');
  const inputCsv = container.querySelector('#csv-file');
  const loading = container.querySelector('#loading');
  const results = container.querySelector('#results');
  const trackList = container.querySelector('#track-list');
  const btnPdf = container.querySelector('#btn-pdf');
  const trackCount = container.querySelector('#track-count');

  // Restore state if valid
  if (tracks.length > 0) {
    results.style.display = 'block';
    tracks.forEach(t => trackList.appendChild(createTrackCard(t)));
    trackCount.textContent = `Found ${tracks.length} Tracks`;
  }

  // Handle URL Fetch
  btnFetch.addEventListener('click', async () => {
    const url = inputUrl.value.trim();
    if (!url) return alert("Please enter a URL");

    loading.style.display = 'block';
    results.style.display = 'none';
    trackList.innerHTML = '';

    try {
      const res = await fetch(`${API_URL}/api/playlist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playlistUrl: url })
      });

      if (!res.ok) throw new Error((await res.json()).error || 'Failed to fetch');

      const data = await res.json();
      tracks = data.tracks;

      trackCount.textContent = `Found ${tracks.length} Tracks`;
      if (data.truncated) alert('Spotify only shares the first 100 songs of a playlist link. For all songs, paste the song links from the Spotify desktop app instead.');
      tracks.forEach(t => trackList.appendChild(createTrackCard(t)));
      results.style.display = 'block';

    } catch (err) {
      alert(err.message);
    } finally {
      loading.style.display = 'none';
    }
  });

  // Handle CSV Upload
  inputCsv.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    loading.style.display = 'block';
    results.style.display = 'none';
    trackList.innerHTML = '';

    try {
      const parsedTracks = await parseCSV(file);
      if (parsedTracks.length === 0) throw new Error("No valid tracks found in CSV");

      tracks = parsedTracks;
      trackCount.textContent = `Found ${tracks.length} Tracks`;
      tracks.forEach(t => trackList.appendChild(createTrackCard(t)));
      results.style.display = 'block';

      // Clear input to allow re-upload same file
      inputCsv.value = '';
    } catch (err) {
      alert(err.message);
    } finally {
      loading.style.display = 'none';
    }
  });

  btnPdf.addEventListener('click', () => {
    if (tracks.length === 0) return;
    generatePDF(tracks);
  });
}

function createTrackCard(track) {
  const div = document.createElement('div');
  div.className = 'track-card fade-in';
  div.innerHTML = `
        <img src="${track.image || 'https://via.placeholder.com/150'}" alt="Art">
        <div class="track-info">
            <h3>${track.name}</h3>
            <p>${track.artist}</p>
            <p>${track.year || '????'}</p>
        </div>
    `;
  return div;
}

function renderPlayOnly(container) {
  container.classList.add('play');
  container.innerHTML = `
        <div id="reader" hidden>
            <video muted playsinline></video>
            <button id="btn-torch" aria-label="Toggle light" hidden>🔦</button>
        </div>
        <p id="play-status" role="status">Scan a card and listen to the song right here.</p>
        <audio controls hidden></audio>
        <button id="btn-scan">Start scanning</button>
        <a id="spotify-link" target="_blank" rel="noopener" hidden>Open in Spotify</a>
        <label id="full-song"><input type="checkbox"> Full song in the Spotify app (shows the title)</label>
    `;

  const reader = container.querySelector('#reader');
  const btnTorch = container.querySelector('#btn-torch');
  const status = container.querySelector('#play-status');
  const btnScan = container.querySelector('#btn-scan');
  const spotifyLink = container.querySelector('#spotify-link');
  const fullSong = container.querySelector('#full-song input');
  const player = audio = container.querySelector('audio');
  const camera = scanner = initScanner(reader.querySelector('video'), onScan);

  fullSong.checked = localStorage.getItem('fullSong') === 'true';
  fullSong.addEventListener('change', () => localStorage.setItem('fullSong', fullSong.checked));

  btnTorch.addEventListener('click', () => camera.toggleFlash().catch(console.error));

  btnScan.addEventListener('click', async () => {
    if (!window.isSecureContext) {
      status.textContent = 'The camera only works over HTTPS. Please open this page with https://';
      return;
    }

    // iOS only lets us start the song after the scan if this element already played during a tap
    player.src = SILENCE;
    player.play().catch(() => {});

    player.hidden = btnScan.hidden = spotifyLink.hidden = true;
    reader.hidden = false;
    status.textContent = 'Point the camera at the QR code';

    try {
      await camera.start();
      btnTorch.hidden = !(await camera.hasFlash());
    } catch (e) {
      console.error('Scanner failed to start', e);
      reader.hidden = true;
      btnScan.hidden = false;
      status.textContent = 'No camera access. Please allow the camera for this page and try again.';
    }
  });

  async function onScan(text) {
    if (reader.hidden) return; // a late frame after the card was already read
    const trackId = parseTrackId(text);
    if (!trackId) {
      status.textContent = 'This is not a Spotify card';
      return;
    }

    camera.stop();
    reader.hidden = true;
    btnScan.textContent = 'Next card';
    spotifyLink.href = `https://open.spotify.com/track/${trackId}`;

    if (fullSong.checked) {
      status.textContent = 'Playing in Spotify. Nothing opened? Use the link below.';
      btnScan.hidden = spotifyLink.hidden = false;
      window.location.href = `spotify:track:${trackId}`; // app link: this page stays open for the next card
      return;
    }

    status.textContent = 'Loading song...';

    try {
      const res = await fetch(`${API_URL}/api/preview/${trackId}`, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error(`Preview request failed: ${res.status}`);
      const { previewUrl } = await res.json();
      if (!container.isConnected) return;

      player.src = previewUrl;
      player.hidden = false;
      status.textContent = 'Which year is this song from?';
      await player.play();
    } catch (e) {
      // NotAllowedError: autoplay was blocked, the player's own play button still works
      if (e.name !== 'NotAllowedError') {
        console.error(e);
        player.hidden = true;
        status.textContent = 'No preview available for this song.';
      }
    }
    btnScan.hidden = spotifyLink.hidden = false;
  }
}

// Init
showCurrentView();
