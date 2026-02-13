import { jsPDF } from "jspdf";
import QRCode from "qrcode";

export async function generatePDF(tracks) {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    // Grid config: 3x3
    const cols = 3;
    const rows = 3;
    const cardsPerPage = cols * rows;
    const cards = tracks; // Array of tracks

    // Margins and Size
    const marginX = 10;
    const marginY = 10;
    const cardWidth = (pageWidth - (marginX * 2)) / cols;
    const cardHeight = (pageHeight - (marginY * 2)) / rows;

    let processed = 0;

    while (processed < cards.length) {
        if (processed > 0) doc.addPage();

        const pageTracks = cards.slice(processed, processed + cardsPerPage);

        // --- FRONT SIDE (QR Codes) ---
        for (let i = 0; i < pageTracks.length; i++) {
            const track = pageTracks[i];
            const col = i % cols;
            const row = Math.floor(i / cols);

            const x = marginX + (col * cardWidth);
            const y = marginY + (row * cardHeight);

            // Draw Card Border
            doc.setDrawColor(200);
            doc.rect(x, y, cardWidth, cardHeight);

            // Generate QR Code
            // Format: just the URI or URL. 
            // We use spotify:track:ID to open app directly or http link.
            // Let's use the http link for better compatibility with standard scanners, 
            // but the app scanner can parse it.
            try {
                const qrDataUrl = await QRCode.toDataURL(track.spotifyUrl || track.uri, { errorCorrectionLevel: 'M' });
                // Add Image
                const qrSize = Math.min(cardWidth, cardHeight) * 0.8;
                doc.addImage(qrDataUrl, 'PNG', x + (cardWidth - qrSize) / 2, y + (cardHeight - qrSize) / 2, qrSize, qrSize);

                // Add minimal text (optional, strictly Hitster only has QR on front, maybe "Scan Me")
                doc.setFontSize(8);
                doc.text("HITSTER", x + cardWidth / 2, y + cardHeight - 5, { align: 'center' });
            } catch (err) {
                console.error(err);
            }
        }

        doc.addPage(); // Back side

        // --- BACK SIDE (Info) - Mirrored ---
        // For double sided printing (long edge), 
        // Top-Left Front corresponds to Top-Right Back.
        // So row 1: [0, 1, 2] on Front maps to [2, 1, 0] on Back.

        for (let i = 0; i < pageTracks.length; i++) {
            // Calculate original row/col
            const row = Math.floor(i / cols);
            const col = i % cols;

            // Mirror the column: (cols - 1) - col
            const backCol = (cols - 1) - col;

            const track = pageTracks[i];
            const x = marginX + (backCol * cardWidth);
            const y = marginY + (row * cardHeight);

            // Draw Card Border
            doc.setDrawColor(200);
            doc.rect(x, y, cardWidth, cardHeight);

            // Add Info
            doc.setFontSize(10);
            const textX = x + cardWidth / 2;
            let textY = y + 15;

            // Artist
            doc.setFont("helvetica", "bold");
            doc.text(doc.splitTextToSize(track.artist, cardWidth - 10), textX, textY, { align: 'center' });
            textY += 10;

            // Title
            doc.setFont("helvetica", "normal");
            doc.text(doc.splitTextToSize(track.name, cardWidth - 10), textX, textY, { align: 'center' });

            // Year (Large)
            const year = track.year ? track.year.toString() : "????";
            doc.setFontSize(24);
            doc.setFont("helvetica", "bold");
            doc.text(year, textX, y + cardHeight - 15, { align: 'center' });
        }

        processed += pageTracks.length;
    }

    doc.save("hitster-cards.pdf");
}
