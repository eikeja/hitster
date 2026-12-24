import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTrackId } from './track-id.js';

const id = '4uLU6hMCjMI75M1A2tKUQC';

test('reads every card format', () => {
    assert.equal(parseTrackId(`spotify:track:${id}`), id);
    assert.equal(parseTrackId(`https://open.spotify.com/track/${id}?si=abc`), id);
    assert.equal(parseTrackId(`https://open.spotify.com/intl-de/track/${id}`), id);
});

test('rejects other QR codes', () => {
    assert.equal(parseTrackId('https://example.com'), null);
    assert.equal(parseTrackId(`https://open.spotify.com/album/${id}`), null);
    assert.equal(parseTrackId('spotify:track:short'), null);
});
