const axios = require('axios');

// The embed page carries its player data as JSON; pages of missing or private items have no entity
function parseEmbed(html) {
    const json = html.match(/<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s)?.[1];
    return json ? JSON.parse(json).props?.pageProps?.state?.data?.entity ?? null : null;
}

async function fetchEmbed(type, id) {
    const response = await axios.get(`https://open.spotify.com/embed/${type}/${id}`, { timeout: 10000 });
    return parseEmbed(response.data);
}

module.exports = { parseEmbed, fetchEmbed };
