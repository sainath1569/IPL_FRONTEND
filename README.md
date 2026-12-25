# Auction Room — web app

React (Vite) app for running live cricket player auctions: organisers build an auction from a player library, teams join and pay the entry fee, and everyone bids in a real-time room.

Server: [IPL-SERVER](https://github.com/sainath1569/IPL-SERVER). The API and socket contract lives in `IPL-SERVER/docs/CONTRACT.md`.

## Run locally

```bash
# 1. server (no MongoDB needed: uses an in-memory DB with demo data)
cd ../IPL-SERVER && npm install && npm run dev:memory     # http://localhost:4000

# 2. this app
npm install
npm run dev                                                # http://localhost:5173
```

`/api` and `/socket.io` are proxied to `http://localhost:4000` in dev (`API_TARGET` env changes it).

Demo logins after seeding: `organiser@demo.test`, `team1@demo.test` … `team4@demo.test`, password `demo1234`.

## Build & deploy

```bash
npm run build      # → dist/
```

Two ways to host:

1. **One process (simplest):** build this app and set `STATIC_DIR=/path/to/IPL_FRONTEND/dist` on the server. The server then serves the app, the API and the sockets from one URL. No CORS, no extra config.
2. **Separate static host** (Cloudflare Pages, Vercel, Netlify, GitHub Pages…): set `VITE_API_URL=https://your-server.example.com` at build time, add the app's URL to the server's `CLIENT_ORIGINS`, and configure the host to serve `index.html` for unknown paths (SPA fallback).

## Structure

```
src/
  lib/        api.js (fetch wrapper), auth.jsx, socket.js, live.js (live room state), format.js (money in lakhs), image.js (client-side compression)
  components/ ui.jsx (buttons, fields, modal, notices, team marks), AppShell.jsx
  pages/      Landing, auth pages, Dashboard, Discover, Players, AuctionEditor, AuctionDetail, Results, live/LiveRoom
  styles/     tokens.css, base.css, app.css, live.css
```

Money is always an integer number of lakhs (₹1 Cr = 100 L); `format.money()` renders it.
