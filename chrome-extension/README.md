# LoomLead WhatsApp Outreach & CRM Sync Extension (Manifest V3)

This Chrome Extension connects directly to your LoomLead CRM account (`https://api.yogkart.com/loomlead/api/v1`), loads your Pending (`New`) leads (excluding DND numbers), and automates WhatsApp Web outreach with automatic `"Contacted"` CRM status updates.

## Features
- **Built-in Auth**: Login or Sign Up directly inside the extension popup, or click **Sync from Open CRM Tab** if you are already signed in on `loomlead-ec191.web.app` / `localhost:4200`.
- **Smart Queue**: Filters by source (`All`, `Excel Import`, `Google Maps`, `Manual Entry`), skips DND leads, normalizes Indian numbers (`91...`), and supports batch limits & randomized human-like delays.
- **Auto or Manual Send**: Auto-click Send or wait for your manual click, and automatically mark sent leads as `Contacted` with a timestamped note in LoomLead CRM.

## Install Locally (Load Unpacked)
1. Download and extract `loomlead-wa-extension.zip`.
2. Open `chrome://extensions/` in Google Chrome and turn on **Developer mode** (top-right).
3. Click **Load unpacked** and select the extracted folder containing `manifest.json`.
4. Pin the extension to your toolbar, open **https://web.whatsapp.com** (logged in), open the LoomLead extension, sign in, and click **Start**.
