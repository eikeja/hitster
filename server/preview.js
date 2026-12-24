// The embed page carries its player data as JSON, including "audioPreview":{"url":"https://p.scdn.co/mp3-preview/..."}
function extractPreviewUrl(html) {
    const match = html.match(/"audioPreview":\{"url":("https:[^"]+")/);
    return match ? JSON.parse(match[1]) : null;
}

module.exports = { extractPreviewUrl };
