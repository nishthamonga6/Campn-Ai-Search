"use client";

import { useEffect, useRef } from "react";
import { initSearch } from "@/lib/search-ui";
import { initUpload } from "@/lib/upload-ui";
import { initSheets } from "@/lib/sheets-ui";

export default function Page() {
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const search = initSearch();
    initUpload({
      // after an upload, search just the sheet that was uploaded (or all of them if several were)
      onDone: async (sheets) => {
        await search.reload();
        search.setSheet(sheets.length === 1 ? sheets[0] : "");
      },
    });
    initSheets({ search });
  }, []);

  return (
    <>
      <header className="band"><div className="wrap">
        <h1>Find creators for the next campaign</h1>
        <p className="muted" id="meta">Loading the creator database…</p>
        <form className="q" id="qform">
          <input id="query" type="search" autoComplete="off" placeholder="e.g. Delhi lifestyle creators under 10k, or a name" aria-label="Describe the creators you need" />
          <button className="go" type="submit">Search</button>
          <button type="button" id="clear">Clear</button>
          <button type="button" id="up-open">Upload sheets</button>
          <button type="button" id="sh-open" className="icon-btn" aria-label="Sheets" title="Sheets: select, view, rename or delete">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2.5" /><path d="M3 9h18M3 15h18M9 3v18" /></svg>
            <span className="dot" id="sh-dot" hidden></span>
          </button>
        </form>
        <div className="ex" id="examples"></div>
        <div id="status" className="muted" role="status"></div>
      </div></header>

      <section className="band" style={{ paddingTop: 0 }}><div className="wrap">
        <div className="filters" id="filters">
          <label>Sheet<select id="f-sheet" defaultValue=""><option value="">All sheets</option></select></label>
          <label>Region<select id="f-region" defaultValue=""><option value="">Any</option></select></label>
          <label>Niche<select id="f-niche" defaultValue=""><option value="">Any</option></select></label>
          <label>Platform<select id="f-platform" defaultValue=""><option value="">Any</option><option>Instagram</option><option>YouTube</option></select></label>
          <label>Gender<select id="f-gender" defaultValue=""><option value="">Any (often blank)</option><option>Female</option><option>Male</option></select></label>
          <label>Min followers<input id="f-fmin" type="number" inputMode="numeric" min="0" step="1000" placeholder="0" /></label>
          <label>Max followers<input id="f-fmax" type="number" inputMode="numeric" min="0" step="1000" placeholder="Any" /></label>
          <label>Max rate (₹)<input id="f-rmax" type="number" inputMode="numeric" min="0" step="500" placeholder="Any" /></label>
          <label>Rate for<select id="f-rtype" defaultValue="lo"><option value="lo">Any deliverable</option><option value="ncr">Non-collab reel</option><option value="cr">Collab reel</option><option value="ugc">UGC</option><option value="yt">YT short</option></select></label>
          <label>Worked with us<select id="f-stage" defaultValue=""><option value="">Any</option><option value="Executed">Went live with us</option><option value="sel">Selected or live</option></select></label>
          <label>Name, handle or campaign<input id="f-text" type="text" placeholder="e.g. Envy, @handle" /></label>
          <label>Sort by<select id="f-sort" defaultValue="fit"><option value="fit">Best known first</option><option value="rate">Lowest rate</option><option value="fol">Most followers</option><option value="camps">Most campaigns</option></select></label>
        </div>
        <div className="chips" id="chips"></div>
      </div></section>

      <main className="band" style={{ paddingTop: 0 }}><div className="wrap">
        <div className="top">
          <div><div className="big" id="count">–</div><div className="k">creators match</div></div>
          <div><div className="big" id="median">–</div><div className="k">median lowest rate</div></div>
          <div><div className="big" id="live">–</div><div className="k">have gone live with you</div></div>
        </div>
        <div className="layout">
          <div><div className="list" id="list"></div><button type="button" id="more" hidden>Show more</button></div>
          <aside className="card"><h2 style={{ fontSize: 22 }}>Shortlist</h2>
            <p className="muted" id="sl-empty">Add creators with the Shortlist button.</p>
            <ol id="sl"></ol>
            <div className="acts"><button type="button" id="sl-copy">Copy for Sheets</button><button type="button" id="sl-clear">Clear</button></div>
            <p className="muted" id="sl-msg" role="status"></p>
          </aside>
        </div>
        <p className="muted" style={{ marginTop: 28 }}>Rates are internal (creator-side) costs from past campaigns and may be out of date. Cities marked “from address” were worked out from an address, not typed in, so check them. Phone numbers and emails are not imported; they stay in your sheets.</p>
      </div></main>
      <dialog id="up-dialog" aria-labelledby="up-title">
        <h2 id="up-title" style={{ fontSize: 24 }}>Upload creator sheets</h2>
        <p className="muted">CSV files. Columns are matched by their heading, for example Name, Handle, Profile link, Platform, City, Region, Niche, Gender, Language, Followers, Avg views, Non-collab reel, Collab reel, UGC, YT short, Negotiated, Status, Campaign, Live link. A file can hold several tables, each with its own header row. Other columns, including phone numbers and emails, are not imported. A creator who appears in several rows or files is merged into one, with their campaigns added together. <button type="button" className="linkish" id="up-template">Download a template</button></p>
        <label className="up-field">CSV files<input id="up-files" type="file" accept=".csv,text/csv" multiple /></label>
        <label className="up-check"><input id="up-fname" type="checkbox" defaultChecked /> When a row has no niche, use the sheet’s tab name (for example “Influencer Data - Tech.csv” → tech)</label>
        <fieldset className="up-mode"><legend className="muted">What to do with the creators already saved</legend>
          <label className="up-check"><input type="radio" name="up-mode" value="merge" defaultChecked /> Add to them (same handle → updated)</label>
          <label className="up-check"><input type="radio" name="up-mode" value="replace" /> Replace all of them</label>
        </fieldset>
        <div id="up-preview"></div>
        <p className="muted" id="up-msg" role="status"></p>
        <div className="acts"><button type="button" className="go" id="up-go" disabled>Import</button><button type="button" id="up-cancel">Close</button></div>
      </dialog>
      <dialog id="sh-dialog" aria-labelledby="sh-title">
        <h2 id="sh-title" style={{ fontSize: 24 }}>Uploaded sheets</h2>
        <div id="sh-body"><p className="muted">Loading…</p></div>
        <div className="acts"><button type="button" id="sh-back" hidden>Back to sheets</button><button type="button" id="sh-close">Close</button></div>
      </dialog>
    </>
  );
}
