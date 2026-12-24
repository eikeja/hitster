const test = require('node:test');
const assert = require('node:assert/strict');
const { parseEmbed } = require('./embed');

const page = (pageProps) => `<html><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps } })}</script></html>`;

test('returns the entity', () => {
    const entity = { name: 'Song', audioPreview: { url: 'https://p.scdn.co/mp3-preview/abc' } };
    assert.deepEqual(parseEmbed(page({ state: { data: { entity } } })), entity);
});

test('returns null for missing items and unknown pages', () => {
    assert.equal(parseEmbed(page({ status: 404 })), null);
    assert.equal(parseEmbed('<html></html>'), null);
});
