# CampnAI creator search

Next.js app for searching the creator database: filters for city, niche, followers, rate and platform, plain-English briefs, "find similar", and a shortlist you can copy into Google Sheets.

- **Data:** MongoDB, database `campnai`, collection `creators`, served by `GET /api/creators`.
- **Brief reading (optional):** `POST /api/parse` asks Claude to turn a brief into filters. If `ANTHROPIC_API_KEY` isn't set, the page uses its built-in keyword parser instead.
- **Shortlist:** saved in each person's browser (localStorage), like the original page.

## Run locally

```bash
npm install
npm run dev          # http://localhost:3000
```

`.env.local` holds `MONGODB_URI`, `MONGODB_DB` and optionally `ANTHROPIC_API_KEY`. See `.env.example`.

## Update the creator data

Replace `data/creators.json` (or pass a path), then run:

```bash
npm run seed                 # replaces campnai.creators with data/creators.json
npm run seed -- other.json
```

## Deploy on Vercel

1. Push this folder to a GitHub repo. `.env.local` is gitignored, so the password is not committed.
2. In Vercel, choose **Add New → Project** and import the repo. Vercel detects Next.js; keep the defaults.
3. Under **Settings → Environment Variables**, add:
   - `MONGODB_URI` (your Atlas connection string)
   - `MONGODB_DB` = `campnai`
   - `ANTHROPIC_API_KEY` (optional)
4. In MongoDB Atlas, go to **Network Access** and allow `0.0.0.0/0`. Vercel doesn't use fixed IP addresses, so without this the API can't connect.
5. Deploy.
