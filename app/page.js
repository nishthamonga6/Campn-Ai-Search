"use client";

import { useEffect, useRef } from "react";
import { initSearch } from "@/lib/search-ui";

export default function Page() {
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    initSearch();
  }, []);

  return (
    <>
      <header className="band"><div className="wrap">
        <h1>Find creators for the next campaign</h1>
        <p className="muted" id="meta">Loading the creator database…</p>
        <form className="q" id="qform">
          <input id="query" type="search" autoComplete="off" placeholder="e.g. Delhi lifestyle girls under 10k, 5k–30k followers" aria-label="Describe the creators you need" />
          <button className="go" type="submit">Search</button>
          <button type="button" id="clear">Clear</button>
        </form>
        <div className="ex" id="examples"></div>
        <div id="status" className="muted" role="status"></div>
      </div></header>

      <section className="band" style={{ paddingTop: 0 }}><div className="wrap">
        <div className="filters" id="filters">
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
        <p className="muted" style={{ marginTop: 28 }}>Data from the Creator Database (stored in MongoDB): rates are internal (creator-side) costs from past campaigns and may be out of date. City and niche marked “from address”, “from tab name” or “from campaign name” were worked out, not typed in, so check them. Phone numbers and emails stay in the Creator Database sheet.</p>
      </div></main>
    </>
  );
}
