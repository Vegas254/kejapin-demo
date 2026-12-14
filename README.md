# KejaPin

A mobile-first, zero-build prototype for browsing verified Nairobi rentals and simulating pay-per-pin M-Pesa unlocks.

## Run locally

1. Open this folder in VS Code.
2. Start the **Preview KejaPin** task from **Terminal → Run Task**.
3. Open `http://127.0.0.1:8000` in a browser.

No build step, package installation, or API keys are required. The preview task uses the Python 3 standard-library HTTP server. The Tailwind browser CDN, Google Fonts, Leaflet, and OpenStreetMap tiles require an internet connection.

You can also open `index.html` directly in a modern browser, though serving it over HTTP is recommended for a more representative preview.

## Demo behavior

- Browse and filter eight mock listings across Roysambu, Ruaka, Kilimani, and South B.
- Open a listing to view photos, amenities, and an approximate map area.
- Use the simulated M-Pesa flow with a Kenyan mobile number to unlock exact map directions and caretaker contact details.
- Unlocks and receipt numbers are saved in browser `localStorage`. Use **Reset Demo** to clear them.

The payment flow is for demonstration only; it does not contact M-Pesa or charge a real account.
