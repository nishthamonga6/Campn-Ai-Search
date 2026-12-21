// "Sheets" panel: lists the uploaded sheets. Each one can be selected (search shows only that sheet),
// viewed, renamed or deleted.
export function initSheets({ search }) {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const plural = (n, w) => `${Number(n).toLocaleString("en-IN")} ${w}${n === 1 ? "" : "s"}`;
  const num = (n) => (n == null ? "" : Number(n).toLocaleString("en-IN"));
  const date = (d) => (d ? new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "");
  const safeUrl = (u) => (/^https?:\/\//i.test(u) ? u : "");
  const dlg = $("sh-dialog"), body = $("sh-body"), back = $("sh-back"), title = $("sh-title"), dot = $("sh-dot");
  let creators = null, list = [], editing = -1, note = "";

  const showDot = (name) => { dot.hidden = !name; $("sh-open").title = name ? `Sheets (searching: ${name})` : "Sheets: select, view, rename or delete"; };
  document.addEventListener("campnai-sheet", (e) => showDot(e.detail));

  async function api(method, payload) {
    const r = await fetch("/api/sheets", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const out = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(out.error || `Failed (${r.status})`);
    return out;
  }

  async function loadList() {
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
    renderList();
  }

  function renderList() {
    title.textContent = "Uploaded sheets";
    back.hidden = true;
    if (!list.length) {
      body.innerHTML = `<p class="muted">No sheets yet. Use Upload sheets to add your CSV files.</p>`;
      return;
    }
    const cur = search.getSheet();
    body.innerHTML = `${note ? `<p class="up-warn">${esc(note)}</p>` : ""}
      <p class="muted">${plural(list.length, "sheet")}. Select a sheet to search only its creators.
        ${cur ? `Now searching <b>${esc(cur)}</b>. <button type="button" class="linkish" data-act="all">Search all sheets</button>` : "Now searching all sheets."}</p>
      <ul class="sh-list">${list.map((s, i) => {
        const on = s.name === cur;
        const name = editing === i
          ? `<form class="sh-edit" data-i="${i}"><input name="n" value="${esc(s.name)}" aria-label="New name for ${esc(s.name)}" maxlength="200" required /><button type="submit">Save</button><button type="button" data-act="cancel">Cancel</button></form>`
          : `<b>${esc(s.name)}</b>`;
        return `<li class="${on ? "on" : ""}"><div class="sh-name">${name}
          <div class="muted">${plural(s.creators, "creator")}${s.uploadedAt ? ` · uploaded ${esc(date(s.uploadedAt))}` : ""}</div></div>
          <div class="sh-acts">
            <button type="button" data-act="select" data-i="${i}" class="${on ? "sel" : ""}" aria-pressed="${on}">${on ? "Selected" : "Select"}</button>
            <button type="button" data-act="view" data-i="${i}">View</button>
            <button type="button" data-act="edit" data-i="${i}">Rename</button>
            <button type="button" data-act="delete" data-i="${i}" class="del">Delete</button>
          </div></li>`;
      }).join("")}</ul>`;
    if (editing >= 0) body.querySelector(".sh-edit input")?.select();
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

  // after a rename or delete: reload the search data and this list
  async function refresh(msg) {
    note = msg;
    creators = null;
    editing = -1;
    await search.reload();
    await loadList();
  }

  body.onclick = async (e) => {
    const b = e.target.closest("button[data-act]");
    if (!b) return;
    const s = list[+b.dataset.i];
    note = "";
    switch (b.dataset.act) {
      case "all":
        search.setSheet("");
        renderList();
        break;
      case "select":
        search.setSheet(s.name === search.getSheet() ? "" : s.name);
        if (search.getSheet()) dlg.close(); else renderList();
        break;
      case "view":
        showSheet(s);
        break;
      case "edit":
        editing = +b.dataset.i;
        renderList();
        break;
      case "cancel":
        editing = -1;
        renderList();
        break;
      case "delete": {
        if (!confirm(`Delete the sheet “${s.name}”?\n\nIts ${plural(s.creators, "creator")} are removed from the database, except creators who are also in another sheet. This can't be undone.`)) return;
        b.disabled = true;
        try {
          const wasSelected = search.getSheet() === s.name;
          const out = await api("DELETE", { name: s.name });
          if (wasSelected) search.setSheet("");
          await refresh(`Deleted “${s.name}”: ${plural(out.deleted, "creator")} removed${out.kept ? `, ${plural(out.kept, "creator")} kept because they are in other sheets` : ""}.`);
        } catch (err) {
          note = err.message;
          renderList();
        }
        break;
      }
    }
  };

  body.onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target.closest(".sh-edit");
    if (!form) return;
    const s = list[+form.dataset.i];
    const newName = form.elements.n.value.trim();
    if (!newName || newName === s.name) { editing = -1; renderList(); return; }
    if (list.some((x) => x.name === newName) && !confirm(`A sheet called “${newName}” already exists. Merge “${s.name}” into it?`)) return;
    form.querySelectorAll("button,input").forEach((x) => (x.disabled = true));
    try {
      const wasSelected = search.getSheet() === s.name;
      await api("PATCH", { name: s.name, newName });
      await refresh(`Renamed “${s.name}” to “${newName}”.`);
      if (wasSelected) { search.setSheet(newName); renderList(); }
    } catch (err) {
      note = err.message;
      editing = -1;
      renderList();
    }
  };

  back.onclick = renderList;
  $("sh-close").onclick = () => dlg.close();
  $("sh-open").onclick = () => { creators = null; editing = -1; note = ""; dlg.showModal(); loadList(); };
}
