import Papa from "papaparse";

export function parseCSV(file) {
    return new Promise((resolve, reject) => {
        Papa.parse(file, {
            header: true,
            skipEmptyLines: true,
            complete: (results) => {
                const tracks = results.data.map(row => {
                    // Mapping based on user provided CSV format
                    // "Track Name", "Artist Name(s)", "Release Date", "Track URI"

                    try {
                        let year = "????";
                        if (row["Release Date"]) {
                            year = row["Release Date"].split('-')[0];
                        }

                        let artists = row["Artist Name(s)"] || "Unknown Artist";
                        // Replace semicolon with comma space if needed
                        artists = artists.replace(/;/g, ", ");

                        return {
                            name: row["Track Name"] || "Unknown Track",
                            artist: artists,
                            year: parseInt(year) || 0,
                            image: null, // CSV doesn't have image
                            spotifyUrl: row["Track URI"], // Using URI as link. Scanner handles this.
                            uri: row["Track URI"]
                        };
                    } catch (e) {
                        console.warn("Failed to parse row", row, e);
                        return null;
                    }
                }).filter(t => t !== null && t.uri);

                resolve(tracks);
            },
            error: (err) => {
                reject(err);
            }
        });
    });
}
