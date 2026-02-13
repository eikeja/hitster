import { Html5QrcodeScanner } from "html5-qrcode";

export function initScanner(elementId, onScan) {
    const scanner = new Html5QrcodeScanner(
        elementId,
        {
            fps: 10,
            qrbox: { width: 250, height: 250 },
            aspectRatio: 1.0
        },
        /* verbose= */ false
    );

    scanner.render((decodedText, decodedResult) => {
        // Handle scan success
        onScan(decodedText);
    }, (errorMessage) => {
        // ignore errors
    });

    return scanner;
}
