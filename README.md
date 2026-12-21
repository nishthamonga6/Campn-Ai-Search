# CampnAI creator search

A Next.js app for searching the creator database. You can filter by city, niche, followers, rate and platform, type a brief in plain English, use "Find similar", and build a shortlist to copy into Google Sheets.

- **Data:** stored in MongoDB, in the `campnai` database, `creators` collection. You add it by uploading CSV sheets from the site.
- **Reading briefs (optional):** `POST /api/parse` asks Claude to turn a brief into filters. If `ANTHROPIC_API_KEY` isn't set, the page uses its built-in keyword parser instead.
- **Shortlist:** saved in each person's browser.

## Uploading sheets

Click **Upload sheets**, choose one or more `.csv` files, check the preview, enter the upload password and click **Import**.

- **Column matching:** columns are matched by their heading, and the wording doesn't need to be exact. For example, "Creator Name", "Instagram Handle", "Followers", "Category" and "Collab Reel Rate" all work. Use **Download a template** to see every column the importer understands.
- **Recognised columns:** Name, Handle, Profile link, Platform, City, Region, Niche, Gender, Language, Followers, Avg views, Non-collab reel, Collab reel, UGC, YT short, Negotiated, Status, Campaign, Live link. A column called just "Rate" or "Cost" is treated as a rate with no deliverable named.
- **Skipped columns:** phone numbers, emails and bank details are never imported.
- **Number formats:** values like `15.3K`, `1.2M`, `₹3,500` and `1L` are read correctly.
- **Merging creators:** creators are matched by handle, or by profile link or name when there's no handle. When the same creator appears in several rows, files or uploads, they're merged into one and their campaigns are added together. A creator marked as having gone live is never downgraded.
- **Status:** "Went live", "Executed" and "Posted" count as **went live**. "Selected", "Shortlisted" and "Confirmed" count as **selected**.
- **Region:** worked out from the city. Delhi, Noida and Gurgaon become Delhi NCR; Thane becomes Mumbai.
- **Upload mode:** **Add to them** updates and adds creators. **Replace all of them** clears the database first.

## Run locally

```bash
npm install
npm run dev          # http://localhost:3000
```

`.env.local` needs `MONGODB_URI`, `MONGODB_DB` and `UPLOAD_PASSWORD`. `ANTHROPIC_API_KEY` is optional. See `.env.example`.

## Deploy on Vercel

1. Import this repo in Vercel. Keep the default settings.
2. Under **Settings → Environment Variables**, add `MONGODB_URI`, `MONGODB_DB` = `campnai`, and `UPLOAD_PASSWORD`. Add `ANTHROPIC_API_KEY` too if you want Claude to read briefs. Then redeploy.
3. In MongoDB Atlas, open **Network Access** and allow `0.0.0.0/0`, so Vercel can connect.
