import QrScanner from "qr-scanner";

export function initScanner(video, onScan) {
    return new QrScanner(video, (result) => onScan(result.data), {
        preferredCamera: "environment",
        returnDetailedScanResult: true,
        // Scan the whole visible square; the default only covers the middle two thirds
        calculateScanRegion: ({ videoWidth, videoHeight }) => {
            const size = Math.min(videoWidth, videoHeight);
            return {
                x: (videoWidth - size) / 2,
                y: (videoHeight - size) / 2,
                width: size,
                height: size,
                downScaledWidth: 600,
                downScaledHeight: 600,
            };
        },
    });
}
