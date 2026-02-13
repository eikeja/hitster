import { generatePDF } from './pdf-generator';
import { initScanner } from './scanner';

const app = document.getElementById('app');
const navCreate = document.getElementById('nav-create');
const navPlay = document.getElementById('nav-play');

let currentView = 'create';
let tracks = [];
let scanner = null;

// --- Routing ---
function updateView(view) {
  currentView = view;
  navCreate.classList.toggle('active', view === 'create');
  navPlay.classList.toggle('active', view === 'play');

  // Stop scanner if leaving play view
  if (view !== 'play' && scanner) {
    scanner.clear();
    scanner = null;
  }

  render();
}

navCreate.addEventListener('click', (e) => { e.preventDefault(); updateView('create'); });
navPlay.addEventListener('click', (e) => { e.preventDefault(); updateView('play'); });

// --- Render Logic ---
function render() {
  app.innerHTML = '';

  const container = document.createElement('div');
  container.className = 'container fade-in';

  if (currentView === 'create') {
    renderCreateOnly(container);
  } else {
    renderPlayOnly(container);
  }

  app.appendChild(container);
}

import { parseCSV } from './csv-parser';

function renderCreateOnly(container) {
  container.innerHTML = `
        <h2>Create Game</h2>
        <p style="margin-bottom: 1.5rem; color: #cbd5e1;">Enter a Spotify Playlist URL OR upload a CSV to generate your game cards.</p>
        
        <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
            <input type="text" id="playlist-url" placeholder="https://open.spotify.com/playlist/..." style="flex: 1; min-width: 250px;" />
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
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

      const res = await fetch(`${API_URL}/api/playlist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playlistUrl: url })
      });

      if (!res.ok) throw new Error((await res.json()).error || 'Failed to fetch');

      const data = await res.json();
      tracks = data.tracks;

      trackCount.textContent = `Found ${tracks.length} Tracks`;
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
            <p>${track.year}</p>
        </div>
    `;
  return div;
}

function renderPlayOnly(container) {
  container.innerHTML = `
        <h2>Scanner</h2>
        <p style="text-align: center; margin-bottom: 2rem; color: #cbd5e1;">Scan a card to play on Spotify!</p>
        <div id="reader"></div>
        <div id="scanned-result" style="margin-top: 2rem; text-align: center; display: none;" class="fade-in">
             <h3 style="color: #4ade80;">Scanned!</h3>
             <p id="result-text"></p>
        </div>
    `;

  // Initialize Scanner after render
  setTimeout(() => { // slight delay ensures DOM is ready
    try {
      scanner = initScanner("reader", (decodedText) => {
        const resultDiv = document.getElementById('scanned-result');
        const resultText = document.getElementById('result-text');

        resultText.textContent = `Opening: ${decodedText}`;
        resultDiv.style.display = 'block';

        // Pause scanner? No, keep scanning.
        // Redirect/Open
        window.location.href = decodedText;
      });
    } catch (e) {
      console.error("Scanner failed to start", e);
      document.getElementById('reader').innerHTML = `<p style="color:red">Camera access failed or not supported.</p>`;
    }
  }, 100);
}

// Init
render();
