# Ballpark Scorebook (Free Offline iPad Web App)

A touch-friendly, offline-first baseball scorebook modeled on the classic broadcast scorecard layout. No Apple Developer license, no hosting fees, no external CDNs, and all games are saved locally on your iPad (`localStorage`).

## Put It on Your iPad (Free, Works Anywhere & Offline)

iPadOS Safari needs **HTTPS** to install a Progressive Web App (PWA) and enable offline caching. Both options below are completely free:

### Option 1: Fastest (30 seconds, no Git required) — Netlify Drop
1. Go to **[app.netlify.com/drop](https://app.netlify.com/drop)** in your browser.
2. Drag the entire `ballpark-scorebook` folder onto the page.
3. Netlify gives you a free HTTPS link (e.g., `https://something.netlify.app`).
   *(Tip: Sign in with a free Netlify account if you want the link to stay live permanently.)*
4. Open that link in **Safari on your iPad**.
5. Tap the **Share** button → **Add to Home Screen** → **Add**.
6. Launch **Scorebook** from your Home Screen. After the first load, it works **100% offline** at the ballpark (even in Airplane Mode).

### Option 2: Permanent Free URL — GitHub Pages
1. Create a free repository on [github.com](https://github.com) and upload all files from this folder.
2. Open the repo's **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**, pick `main` / `/ (root)`, and click **Save**.
4. Open the published `https://<your-username>.github.io/<repo-name>/` URL in **Safari on your iPad**.
5. Tap **Share → Add to Home Screen → Add**.

## Local Testing on Your Computer
From inside this folder, run:

```bash
python -m http.server 8080
```

Then open `http://localhost:8080` (or `http://localhost:8080/?demo=1` to view with a sample 3-inning game). To test on your iPad over the same Wi-Fi, visit `http://<your-computer-ip>:8080` (note: offline Service Worker install only activates on HTTPS or `localhost`).

## Printing Back to 8.5×11 Paper
Tap the **Print** button in the top toolbar to generate a clean 2-page black-and-white scorecard (Page 1 = Visitor, Page 2 = Home) with all filled-in players, plays, diamonds, pitchers, and line score. Print **Two-Sided — Flip on Long Edge**.

## Backup & Transfer
Because games stay on your device, open **Games** → **Export Backup (JSON)** anytime to save a copy to Files/iCloud Drive or move games between devices with **Import Backup (JSON)**.
