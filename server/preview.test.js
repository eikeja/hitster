const test = require('node:test');
const assert = require('node:assert/strict');
const { extractPreviewUrl } = require('./preview');

test('finds the preview, also with escaped characters', () => {
    const url = 'https://p.scdn.co/mp3-preview/abc?a=1&b=2';
    assert.equal(extractPreviewUrl(`<script>{"audioPreview":{"url":"${url}"}}</script>`), url);
    assert.equal(extractPreviewUrl(`{"audioPreview":{"url":"${url.replace('&', '\\u0026')}"}}`), url);
});

test('returns null for tracks without preview', () => {
    assert.equal(extractPreviewUrl('{"audioPreview":null}'), null);
});
