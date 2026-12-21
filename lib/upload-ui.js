// "Upload sheets" panel: reads CSVs in the browser, shows what was recognised, then saves in batches.
import { parseFile, combine, templateCsv, tabNames, tabInfo, FIELD_LABELS } from "./csv-import";

const BATCH = 500;

export function initUpload({ onDone }) {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const dlg = $("up-dialog"), files = $("up-files"), preview = $("up-preview"), msg = $("up-msg"), go = $("up-go");
  let creators = [];

  try { $("up-pass").value = sessionStorage.getItem("campnai-upload-pass") || ""; } catch {}

  $("up-open").onclick = () => { reset(); dlg.showModal(); };
  $("up-cancel").onclick = () => dlg.close();
  $("up-template").onclick = () => {
    const url = URL.createObjectURL(new Blob([templateCsv()], { type: "text/csv" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "creator-template.csv" });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  function reset() {
    files.value = ""; creators = []; preview.innerHTML = ""; msg.textContent = ""; go.disabled = true;
  }

  async function read() {
    msg.textContent = ""; go.disabled = true; creators = [];
    const list = [...files.files];
    if (!list.length) { preview.innerHTML = ""; return; }
    preview.innerHTML = `<p class="muted">Reading ${list.length} file${list.length > 1 ? "s" : ""}…</p>`;
    const tabs = tabNames(list.map((f) => f.name));
    const useTab = $("up-fname").checked;
    const parsed = await Promise.all(list.map((f, i) => parseFile(f, { tab: useTab ? tabInfo(tabs[i]) : null })));
    creators = combine(parsed);
    preview.innerHTML = parsed.map((p, i) => {
      const tab = useTab ? tabInfo(tabs[i]) : null;
      const tables = p.tables.map((t, ti) => {
        const cols = t.fields.map(([h, f]) => `<span>${esc(h)} → ${esc(FIELD_LABELS[f])}</span>`).join("");
        const noId = !t.fields.some(([, f]) => f === "n" || f === "h" || f === "u");
        return `${p.tables.length > 1 ? `<div class="muted" style="margin-top:8px">Table ${ti + 1} · ${t.rows} creators</div>` : ""}
          ${noId ? `<div class="up-warn">No Name, Handle or Profile link column, so this table can't be imported.</div>` : ""}
          ${cols ? `<div class="up-cols">${cols}</div>` : ""}
          ${t.ignored.length ? `<div class="muted">Not imported: ${t.ignored.map(esc).join(", ")}</div>` : ""}`;
      }).join("");
      const notes = [
        tab?.niche ? `Rows with no niche get “${esc(tab.niche)}” from the tab name${tab.region ? `, and region “${esc(tab.region)}”` : ""}.` : "",
        p.currency ? `${p.currency} rates in another currency (e.g. AED) were left out, because rates are shown in ₹.` : "",
        p.misaligned ? `${p.misaligned} rows have a number in the Niche column, so their columns look shifted: their followers, views and rates were left out.` : "",
      ].filter(Boolean).map((t) => `<div class="up-warn">${t}</div>`).join("");
      return `<div class="up-file"><b>${esc(p.name)}</b>
        <div class="muted">${p.records.length.toLocaleString("en-IN")} creators read${p.skipped ? ` · ${p.skipped} rows skipped (no name, handle or link)` : ""}</div>
        ${notes}${tables}
        ${p.errors.length ? `<div class="up-warn">Some rows couldn't be read: ${esc(p.errors[0].message)}</div>` : ""}</div>`;
    }).join("") + `<p><b>${creators.length.toLocaleString("en-IN")}</b> different creators in total.</p>`;
    go.disabled = !creators.length;
  }
  files.onchange = read;
  $("up-fname").onchange = read;

  go.onclick = async () => {
    const password = $("up-pass").value;
    const mode = document.querySelector('input[name="up-mode"]:checked').value;
    if (!password) { msg.textContent = "Enter the upload password."; return; }
    if (mode === "replace" && !confirm(`Replace all creators in the database with these ${creators.length.toLocaleString("en-IN")}? This can't be undone.`)) return;
    go.disabled = true;
    let added = 0, updated = 0;
    try {
      for (let i = 0; i < creators.length; i += BATCH) {
        msg.textContent = `Saving ${Math.min(i + BATCH, creators.length).toLocaleString("en-IN")} of ${creators.length.toLocaleString("en-IN")}…`;
        const r = await fetch("/api/upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password, mode, first: i === 0, last: i + BATCH >= creators.length, records: creators.slice(i, i + BATCH) }),
        });
        const out = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(out.error || `Upload failed (${r.status}).`);
        added += out.added; updated += out.updated;
      }
      try { sessionStorage.setItem("campnai-upload-pass", password); } catch {}
      msg.textContent = `Done: ${added.toLocaleString("en-IN")} new creators added, ${updated.toLocaleString("en-IN")} updated.`;
      await onDone();
      setTimeout(() => dlg.close(), 1200);
    } catch (e) {
      msg.textContent = `${e.message}${added || updated ? ` (${(added + updated).toLocaleString("en-IN")} creators were saved before this.)` : ""}`;
      go.disabled = false;
    }
  };
}
