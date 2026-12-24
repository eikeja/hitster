// Cards carry either https://open.spotify.com/track/<id> or (CSV import) spotify:track:<id>
export function parseTrackId(text) {
    return text.match(/spotify.*\btrack[:/]([A-Za-z0-9]{22})\b/)?.[1] ?? null;
}
