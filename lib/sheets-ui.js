// "Sheets" panel: lists the uploaded sheets and shows the creators that came from each one.
export function initSheets() {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const plural = (n, w) => `${Number(n).toLocaleString("en-IN")} ${w}${n === 1 ? "" : "s"}`;
  const num = (n) => (n == null ? "" : Number(n).toLocaleString("en-IN"));
  const date = (d) => (d ? new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "");
  const safeUrl = (u) => (/^https?:\/\//i.test(u) ? u : "");
  const dlg = $("sh-dialog"), body = $("sh-body"), back = $("sh-back"), title = $("sh-title");
  let creators = null, list = [];

  async function showList() {
    title.textContent = "Uploaded sheets";
    back.hidden = true;
    body.innerHTML = `<p class="muted">Loading…</p>`;
    try {
      const r = await fetch("/api/sheets", { cache: "no-store" });
      const out = await r.json();
      if (!r.ok) throw new Error(out.error || `Failed (${r.status})`);
      list = out.sheets;
    } catch (e) {
      body.innerHTML = `<p class="up-warn">${esc(e.message)}</p>`;
      return;
    }
    if (!list.length) {
      body.innerHTML = `<p class="muted">No sheets yet. Use Upload sheets to add your CSV files.</p>`;
      return;
    }
    body.innerHTML = `<p class="muted">${plural(list.length, "sheet")}. A creator who is in several sheets is counted in each.</p>
      <ul class="sh-list">${list.map((s, i) => `<li><div><b>${esc(s.name)}</b>
        <div class="muted">${plural(s.creators, "creator")}${s.uploadedAt ? ` · uploaded ${esc(date(s.uploadedAt))}` : ""}</div></div>
        <button type="button" data-i="${i}">View</button></li>`).join("")}</ul>`;
  }

  async function showSheet(s) {
    title.textContent = s.name;
    back.hidden = false;
    body.innerHTML = `<p class="muted">Loading…</p>`;
    try {
      if (!creators) {
        const r = await fetch("/api/creators", { cache: "no-store" });
        const out = await r.json();
        if (!r.ok) throw new Error(out.error || `Failed (${r.status})`);
        creators = out.creators;
      }
    } catch (e) {
      body.innerHTML = `<p class="up-warn">${esc(e.message)}</p>`;
      return;
    }
    const rows = creators.filter((c) => c.sh.includes(s.name));
    body.innerHTML = `<p class="muted">${plural(rows.length, "creator")}${s.uploadedAt ? ` · uploaded ${esc(date(s.uploadedAt))}` : ""}</p>
      <div class="sh-wrap"><table class="sh-table"><thead><tr>
        <th>Name</th><th>Handle</th><th>City</th><th>Niche</th><th class="num">Followers</th><th class="num">Avg views</th><th class="num">Lowest rate</th>
      </tr></thead><tbody>${rows.map((c) => {
        const url = safeUrl(c.u);
        return `<tr><td>${esc(c.n)}</td>
          <td>${url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(c.h || "profile")}</a>` : esc(c.h)}</td>
          <td>${esc(c.c)}</td><td>${esc(c.ni)}</td>
          <td class="num">${num(c.f)}</td><td class="num">${num(c.v)}</td>
          <td class="num">${c.lo != null ? `₹${num(c.lo)}${c.lf ? ` <span class="muted">${esc(c.lf)}</span>` : ""}` : ""}</td></tr>`;
      }).join("")}</tbody></table></div>`;
  }

  body.onclick = (e) => {
    const b = e.target.closest("button[data-i]");
    if (b) showSheet(list[+b.dataset.i]);
  };
  back.onclick = showList;
  $("sh-close").onclick = () => dlg.close();
  $("sh-open").onclick = () => { creators = null; dlg.showModal(); showList(); };
}
