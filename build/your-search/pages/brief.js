(async () => {
const { sb, esc, $, ROOT } = window.YS;
const Y = window.YS2;
const c = await Y.context({ search: true }); if (!c) return;
const main = $("main");
const back = () => ({ href: c.search ? Y.searchUrl(c) : ROOT + "client/", label: "Search room" });
if (c.error) { await Y.shell(c, { back: back(), crumb: "The Brief" }); return Y.showError(c.error); }
document.title = "The Brief | " + c.search.title;
await Y.shell(c, { back: back(), crumb: Y.crumbFor(c, "The Brief"), actions: `${Y.discussButton()}<button type="button" class="b" onclick="window.print()">Download PDF</button>` });
if (!Y.pageOpen(c, "brief")) return Y.showLocked(c, "The Brief");

const TAGC = (t) => /essential/i.test(t) ? "acc" : /learn/i.test(t) ? "" : "brand";
let locked = false; // true once the brief is confirmed and unchanged since: no comment buttons on its sections
const sectionHead = (title, id, extra) => `<div class="hd"><h2>${esc(title)}</h2><span style="display:flex;gap:6px;align-items:center">${Y.editBtn(c, id)}${locked ? "" : Y.commentBtn(title)}${extra || ""}</span></div>`;

// Panels on this page. Staff can drag them into any order, in either column, or hide one ("Arrange page").
// The layout is saved per search in brief.layout: { left: [...], right: [...], hidden: [...] }.
const PANELS = { why: "Why the role exists", prio: "What matters most", success: "What success looks like", jd: "Documents", assess: "How we assess", panel: "The hiring panel" };
const DEFAULT_LAYOUT = { left: ["why", "prio", "success"], right: ["jd", "assess", "panel"], hidden: [] };
function layoutOf(B) {
  const L = B.layout || {}, seen = new Set();
  const col = (a) => (Array.isArray(a) ? a : []).filter((k) => PANELS[k] && !seen.has(k) && seen.add(k));
  const out = { left: col(L.left), right: col(L.right), hidden: (Array.isArray(L.hidden) ? L.hidden : []).filter((k) => PANELS[k]) };
  // any panel not placed yet goes to its usual column
  ["left", "right"].forEach((side) => DEFAULT_LAYOUT[side].forEach((k) => { if (!seen.has(k)) { seen.add(k); out[side].push(k); } }));
  return out;
}
let arranging = null; // a working copy of the layout while staff arrange the page

// The hiring panel: the client's people, with Sonder & Metric on one line underneath
const isUs = (p) => p.team ? p.team === "sm" : /sonder/i.test(p.r || "");
const photoCache = {};
const photoUrl = async (v) => { if (!v) return ""; if (/^(https?:)?\//.test(v)) return v; if (!photoCache[v]) photoCache[v] = Y.fileUrl(v, 3600); return photoCache[v]; };
const stageNames = () => ((c.pages.brief || {}).interview || []).map((s) => s.t).filter(Boolean);
function hiringPanel(B) {
  const ppl = B.people || [];
  const panel = ppl.filter((p) => !isUs(p)), us = ppl.filter(isUs).map((p) => p.n).filter(Boolean);
  const usLine = us.length ? `<div class="hp-us">Search led by ${esc(us[0])}${us.length > 1 ? `, with ${esc(us.slice(1).join(" and "))}` : ""} · Sonder &amp; Metric</div>` : "";
  return `<div class="hp">${panel.map((p) => `<div class="hp-p"><span class="hp-pic" ${p.photo ? `data-photo="${esc(p.photo)}"` : ""}>${p.photo ? "" : esc(Y.initials(p.n))}</span><div style="min-width:0"><div class="hp-n">${esc(p.n)}</div>${p.r ? `<div class="hp-r">${esc(p.r)}</div>` : ""}${(p.stages || []).length ? `<div class="hp-st">${p.stages.map((x) => `<span>${esc(x)}</span>`).join("")}</div>` : ""}${p.note ? `<div class="hp-nt">${esc(p.note)}</div>` : ""}</div></div>`).join("")}${usLine}</div>`;
}

const DOC_ICON = `<span class="doc-i" aria-hidden="true"><span style="height:5px;border-radius:3px;background:var(--brand);width:70%"></span><span style="height:3px;border-radius:2px;background:var(--line2)"></span><span style="height:3px;border-radius:2px;background:var(--line2);width:85%"></span><span style="height:3px;border-radius:2px;background:var(--line2)"></span><span style="height:3px;border-radius:2px;background:var(--line2);width:60%"></span></span>`;

// Confirming the brief: each client contact can confirm it. The database keeps who, when and a copy of what they confirmed.
// If the brief is edited afterwards, the confirmation no longer matches and the page asks for the changes to be confirmed.
let confs = [], savedBrief = null;
const canon = (v) => Array.isArray(v) ? `[${v.map(canon).join(",")}]` : v && typeof v === "object" ? `{${Object.keys(v).filter((k) => k !== "layout" && v[k] != null).sort().map((k) => JSON.stringify(k) + ":" + canon(v[k])).join(",")}}` : JSON.stringify(v);
const fmtDay = (t) => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
async function loadConfs() {
  const [{ data }, { data: row }] = await Promise.all([
    sb.from("brief_confirmations").select("id,user_id,name,confirmed_at,snapshot").eq("search_id", c.search.id).order("confirmed_at", { ascending: true }),
    sb.from("searches").select("brief:pages->brief").eq("id", c.search.id).maybeSingle()
  ]);
  confs = data || [];
  savedBrief = row && row.brief !== undefined ? row.brief : (c.pages.brief || {});
}
function confirmState() {
  const now = canon(savedBrief || {});
  const valid = confs.filter((x) => canon(x.snapshot || {}) === now);
  const latest = {}; valid.forEach((x) => { latest[x.user_id] = x; });
  const who = Object.values(latest);
  const last = confs[confs.length - 1];
  const asClient = !c.isStaff || c.preview;
  const mineOk = !!latest[c.user.id];
  let pill = "";
  if (who.length) pill = `<span class="pill ok">✓ Confirmed by ${who.map((x) => `${esc(x.name)} on ${esc(fmtDay(x.confirmed_at))}`).join(" and ")}</span>`;
  else if (last) pill = `<span class="pill">Updated since ${esc(last.name)} confirmed it on ${esc(fmtDay(last.confirmed_at))}</span>`;
  else if (c.isStaff && !c.preview) pill = `<span class="pill">Not confirmed yet</span>`;
  // Previewing staff see the button as the client does, but cannot press it
  const label = last ? "Confirm the changes" : "Confirm the brief";
  const btn = !asClient || mineOk ? "" : c.isStaff
    ? `<button type="button" class="b confirm" disabled aria-disabled="true" title="Preview only: only the client can confirm the brief">${label}</button>`
    : `<button type="button" class="b confirm" data-confirm>${label}</button>`;
  return { pill, btn, again: !!last && !who.length, confirmed: who.length > 0 };
}
function openConfirm(again) {
  Y.closePanels();
  const scrim = document.createElement("div"); scrim.className = "scrim";
  const m = document.createElement("div"); m.className = "modal confirm-box"; m.setAttribute("role", "dialog"); m.setAttribute("aria-label", "Confirm the brief");
  m.innerHTML = `<h2>${again ? "Confirm the changes to the brief?" : "Confirm the brief?"}</h2>
    <p>You are confirming that this brief is right, and that we should search against it. We will record your name and today’s date, ${esc(fmtDay(Date.now()))}, with a copy of the brief as it stands.</p>
    <div class="small" data-st></div>
    <div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="b" data-no>Not yet</button><button type="button" class="b pri" data-yes>Confirm</button></div>`;
  document.body.append(scrim, m);
  const close = () => { scrim.remove(); m.remove(); };
  scrim.addEventListener("click", close); m.querySelector("[data-no]").addEventListener("click", close);
  m.querySelector("[data-yes]").addEventListener("click", async (e) => {
    const st = m.querySelector("[data-st]");
    if (c.isStaff) { st.textContent = "You are previewing as a client. Only the client can confirm the brief."; return; }
    e.target.disabled = true; st.textContent = "Saving…";
    const { error } = await sb.from("brief_confirmations").insert({ search_id: c.search.id });
    if (error) { e.target.disabled = false; st.textContent = "Could not save: " + error.message; return; }
    await loadConfs(); close(); draw();
  });
}

function draw() {
  const B = c.pages.brief || {};
  const cs = confirmState(); locked = cs.confirmed;
  // "Name - Job title" shows the name, with the job title on a smaller line underneath
  const facts = (B.facts || []).map((f) => { const [v, sub] = String(f.v || "").split(/\s+[-–·]\s+/, 2); return `<div class="hf"><div class="hk">${esc(f.k)}</div><div class="hv">${esc(v)}</div>${sub ? `<div class="hs">${esc(sub)}</div>` : ""}</div>`; }).join("");
  const need = (n) => [1, 2, 3, 4, 5].map((v) => `<span style="width:22px;height:22px;border-radius:6px;display:inline-block;${v <= n ? `background:color-mix(in srgb,var(--brand) ${20 + v * 14}%,#fff)` : "border:1px solid var(--line);background:#fff"};${v === n ? "outline:2px dashed var(--accent);outline-offset:2px" : ""}"></span>`).join("");
  const html = {
    why: `<section class="card">${sectionHead("Why the role exists", "why")}${B.mission ? `<p style="margin-top:8px;font-size:18px;line-height:1.5;color:var(--brand-ink);border-left:3px solid var(--accent);padding-left:16px">${esc(B.mission)}</p>` : ""}${(B.why || []).map((p, i) => `<p style="font-size:14px;line-height:1.65;color:var(--soft)${i === 0 && B.mission ? ";margin-top:12px" : ""}">${esc(p)}</p>`).join("")}</section>`,
    prio: `<section class="card">${sectionHead("What matters most", "prio")}<ol class="clean" style="display:grid;gap:8px">${(B.prio || []).map((p, i) => `<li class="inner" style="display:grid;grid-template-columns:22px minmax(0,1fr) auto;gap:4px 10px;align-items:start;padding:14px 16px"><b style="color:var(--brand-ink);font-size:14px">${i + 1}</b><div><div style="font-size:14px;font-weight:600">${esc(p.t)}</div>${p.d ? `<div style="font-size:13px;line-height:1.55;color:var(--soft);margin-top:4px">${esc(p.d)}</div>` : ""}</div>${p.tag ? `<span class="chip ${TAGC(p.tag)}">${esc(p.tag)}</span>` : ""}</li>`).join("")}</ol></section>`,
    success: `<section class="card">${sectionHead("What success looks like", "success")}<div style="display:grid;gap:8px">${(B.success || []).map((s, i) => `<div class="inner" style="padding:14px 16px;display:grid;grid-template-columns:170px minmax(0,1fr);gap:16px;align-items:start"><span class="chip" style="justify-self:start;white-space:normal;max-width:100%;line-height:1.3;background:${i === 0 ? "var(--brand)" : i === 1 ? "color-mix(in srgb,var(--brand) 70%,#fff)" : "var(--accent)"};color:#fff;border:0">${esc(s.when)}</span><ul style="margin:0;padding-left:16px;font-size:13px;line-height:1.55;display:grid;gap:4px">${(s.items || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>`).join("")}</div></section>`,
    // Documents: the job description first, then anything else shared for this search (benefits, a pack from the hiring team)
    jd: `<div class="card docs">
      <button type="button" class="doc" data-jd>${DOC_ICON}<span><span class="doc-t">${esc((B.jd && B.jd.title) || "The job description")}</span><span class="doc-m">${esc((B.jd && B.jd.meta) || "")}</span></span><span class="doc-v">View →</span></button>
      ${(B.docs || []).filter((d) => d && (d.t || d.path)).map((d, i) => `<button type="button" class="doc" data-doc="${i}" ${d.path ? "" : "disabled"}>${DOC_ICON}<span><span class="doc-t">${esc(d.t || "Document")}</span><span class="doc-m">${esc(d.d || (d.path ? "" : "No file yet"))}</span></span><span class="doc-v">${d.path ? "View →" : ""}</span></button>`).join("")}
      ${c.canEdit ? `<div class="docs-ed">${Y.editBtn(c, "docs", "+ Add documents")}</div>` : ""}
    </div>`,
    assess: `<section class="card">${sectionHead("How we assess", "comps")}
        <div style="display:grid;gap:8px">${(B.comps || []).map((k) => `<div class="inner" style="display:grid;grid-template-columns:minmax(0,1fr) 140px;gap:16px;align-items:center"><div><div style="font-size:13.5px;font-weight:600">${esc(k.k)}${k.w ? ` <span style="font-weight:500;color:var(--mut)">· ${esc(k.w)}</span>` : ""}</div><div style="font-size:12.5px;color:var(--soft);margin-top:2px">${esc(k.d)}</div></div><div style="display:flex;gap:4px;justify-content:flex-end">${need(k.need || 0)}</div></div>`).join("")}</div>
        ${(B.interview || []).length ? `<div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px"><h3 style="font-size:15px;margin:0">The interviews</h3>${Y.editBtn(c, "interview")}</div><ol class="clean" style="display:grid;gap:10px">${B.interview.map((s, i) => `<li style="display:flex;gap:12px"><span style="width:28px;height:28px;border-radius:8px;background:${i === 0 ? "var(--accent)" : "var(--brand)"};color:#fff;font-size:12px;font-weight:600;display:flex;align-items:center;justify-content:center;flex:none">${i + 1}</span><div style="font-size:13px"><b>${esc(s.t)}</b><div style="color:var(--soft)">${esc(s.d)}</div></div></li>`).join("")}</ol>` : ""}</section>`,
    panel: `<section class="card">${sectionHead("The hiring panel", "people")}${hiringPanel(B)}</section>`
  };
  const L = arranging || layoutOf(B);
  const slot = (k) => arranging
    ? `<div class="arr-item${L.hidden.includes(k) ? " is-hidden" : ""}" draggable="true" data-panel="${k}"><div class="arr-bar"><span class="arr-grip" aria-hidden="true">⠿</span><b>${esc(PANELS[k])}</b><span style="flex:1"></span><button type="button" class="b sm" data-hide="${k}">${L.hidden.includes(k) ? "Show" : "Hide"}</button></div>${html[k]}</div>`
    : (L.hidden.includes(k) ? "" : html[k]);
  const acts = (c.canEdit ? Y.editBtn(c, "top", "Edit") + `<button type="button" class="edit" data-arrange>Arrange page</button>` : "") ;
  main.innerHTML = `${Y.exampleBanner(c, "brief")}
  ${Y.hero(c, { page: "brief", kick: "The Brief", title: c.search.title, body: (cs.pill ? `<div class="conf">${cs.pill}</div>` : "") + (facts ? `<div class="meta">${facts}</div>` : ""), acts: arranging ? "" : acts })}
  ${arranging ? `<div class="arr-note"><div><b>Arrange the page.</b> Drag panels into any order, in either column. Hidden panels are not shown to anyone.</div><span style="display:flex;gap:8px"><button type="button" class="b" data-arr-cancel>Cancel</button><button type="button" class="b pri" data-arr-save>Save layout</button></span></div>` : ""}
  <div class="cols${arranging ? " arranging" : ""}">
    <div class="stack" data-col="left">${L.left.map(slot).join("")}</div>
    <div class="stack" data-col="right">${L.right.map(slot).join("")}</div>
  </div>
  ${cs.btn && !arranging ? `<div class="confirm-bar"><div><b>${cs.again ? "The brief has been updated." : "Is this the right brief?"}</b> ${cs.again ? "Confirm the changes and we carry on searching against it." : "Confirm it and we search against it."}</div>${cs.btn}</div>` : ""}`;
  if (!arranging) Y.hideEmpty(c, main);
  main.querySelectorAll("[data-photo]").forEach(async (el) => { const u = await photoUrl(el.dataset.photo); if (u) el.style.backgroundImage = `url('${u}')`; });
}

// Arrange mode: drag and drop between and within the two columns
let dragKey = null;
main.addEventListener("dragstart", (e) => { const it = e.target.closest && e.target.closest(".arr-item"); if (!it) return; dragKey = it.dataset.panel; it.classList.add("dragging"); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", dragKey); });
main.addEventListener("dragend", () => { dragKey = null; main.querySelectorAll(".dragging").forEach((n) => n.classList.remove("dragging")); });
main.addEventListener("dragover", (e) => {
  if (!arranging || !dragKey) return;
  const col = e.target.closest && e.target.closest("[data-col]"); if (!col) return;
  e.preventDefault();
  const moving = main.querySelector(`.arr-item[data-panel="${dragKey}"]`);
  const after = [...col.querySelectorAll(".arr-item:not(.dragging)")].find((n) => { const r = n.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; });
  if (after) col.insertBefore(moving, after); else col.appendChild(moving);
});
main.addEventListener("drop", (e) => {
  if (!arranging) return; e.preventDefault();
  main.querySelectorAll("[data-col]").forEach((col) => { arranging[col.dataset.col] = [...col.querySelectorAll(".arr-item")].map((n) => n.dataset.panel); });
});
document.addEventListener("click", async (e) => {
  if (e.target.closest("[data-arrange]")) { arranging = Y.clone(layoutOf(c.pages.brief || {})); return draw(); }
  if (!arranging) return;
  const h = e.target.closest("[data-hide]");
  if (h) { const k = h.dataset.hide; arranging.hidden = arranging.hidden.includes(k) ? arranging.hidden.filter((x) => x !== k) : arranging.hidden.concat(k); return draw(); }
  if (e.target.closest("[data-arr-cancel]")) { arranging = null; return draw(); }
  const sv = e.target.closest("[data-arr-save]");
  if (sv) { sv.disabled = true; sv.textContent = "Saving…"; try { await Y.savePages(c, "brief.layout", arranging); arranging = null; draw(); } catch (err) { sv.disabled = false; sv.textContent = "Could not save: " + (err.message || err); } }
});

async function openJd() {
  const J = (c.pages.brief || {}).jd || {};
  if (J.path && !c.canEdit) return Y.viewDoc(J.title || "Job description", J.path);
  Y.closePanels();
  const scrim = document.createElement("div"); scrim.className = "scrim";
  const m = document.createElement("div"); m.className = "modal"; m.setAttribute("role", "dialog"); m.setAttribute("aria-label", J.title || "Job description");
  m.innerHTML = `<div style="background:#fff;border-bottom:1px solid var(--line2);padding:16px 22px;display:flex;align-items:center;gap:12px;flex-wrap:wrap"><div style="flex:1;min-width:0"><div style="font-size:17px;font-weight:600">${esc(J.title || "Job description")}</div><div class="small muted">${esc(J.meta || "")}</div></div>
    ${c.canEdit ? `<button type="button" class="edit" data-up>Upload the PDF</button>${J.path ? `<button type="button" class="b" data-pdf>Open the PDF</button>` : ""}` : ""}<button type="button" class="b" onclick="window.print()">Download</button><button type="button" class="x" aria-label="Close">×</button></div>
    <div style="flex:1;overflow:auto;padding:28px 0"><article style="width:720px;max-width:calc(100% - 48px);margin:0 auto;background:#fff;border:1px solid var(--line);box-shadow:0 8px 24px rgba(18,48,62,.08);border-radius:6px;padding:48px 56px;display:grid;gap:22px">
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid var(--brand);padding-bottom:16px"><span style="font-size:22px;font-weight:600;color:var(--brand-ink)">${esc(c.client.name)}</span><span class="small muted">Job description</span></div>
      <div class="g2" style="font-size:13px">${(J.facts || []).map((f) => `<div><span class="muted">${esc(f.k)}:</span> <b>${esc(f.v)}</b></div>`).join("")}</div>
      ${(J.sections || []).map((s) => `<section style="display:grid;gap:8px"><h3 style="font-size:15px;color:var(--brand-ink)">${esc(s.h)}</h3>${s.p ? `<p style="font-size:13.5px;line-height:1.7;color:#2C424D">${esc(s.p)}</p>` : ""}${(s.li || []).length ? `<ul style="margin:0;padding-left:18px;font-size:13.5px;line-height:1.7;color:#2C424D">${s.li.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : ""}</section>`).join("")}
      ${c.canEdit ? `<div>${Y.editBtn(c, "jd", "Edit the job description text")}</div>` : ""}
    </article></div>`;
  document.body.append(scrim, m);
  const close = () => { scrim.remove(); m.remove(); };
  scrim.addEventListener("click", close); m.querySelector(".x").addEventListener("click", close);
  const up = m.querySelector("[data-up]");
  if (up) up.addEventListener("click", async () => { const f = await Y.pickFile("application/pdf"); if (!f) return; up.textContent = "Uploading…"; try { const path = await Y.upload(c, "brief", f); await Y.savePages(c, "brief.jd.path", path); up.textContent = "Uploaded"; } catch (e) { up.textContent = "Upload failed: " + (e.message || e); } });
  const pdf = m.querySelector("[data-pdf]");
  if (pdf) pdf.addEventListener("click", () => Y.viewDoc(J.title || "Job description", J.path));
}
document.addEventListener("click", (e) => {
  if (arranging) return;
  if (e.target.closest("[data-confirm]")) return openConfirm(confirmState().again);
  if (e.target.closest("[data-jd]")) return openJd();
  const d = e.target.closest("[data-doc]");
  if (d) { const doc = ((c.pages.brief || {}).docs || []).filter((x) => x && (x.t || x.path))[+d.dataset.doc]; if (doc && doc.path) Y.viewDoc(doc.t || "Document", doc.path); }
});

// Staff editing: each section edits its own part of the brief
const after = () => { savedBrief = c.pages.brief || {}; draw(); };
Y.editPages(c, "top", "Key facts", "brief", [{ k: "facts", label: "Key facts", type: "items", add: "Add a fact", fields: [{ k: "k", label: "Label", type: "text" }, { k: "v", label: "Value (for a person: Name - Job title)", type: "text" }] }], after);
Y.editPages(c, "why", "Why the role exists", "brief", [{ k: "mission", label: "Lead statement (one line)", type: "textarea" }, { k: "why", label: "Paragraphs", type: "lines" }], after);
Y.editPages(c, "success", "What success looks like", "brief", [{ k: "success", label: "Milestones", type: "items", add: "Add a milestone", fields: [{ k: "when", label: "When", type: "text" }, { k: "items", label: "Outcomes", type: "lines" }] }], after);
Y.editPages(c, "comps", "Scorecard", "brief", [{ k: "comps", label: "Scorecard areas", type: "items", add: "Add an area", fields: [{ k: "k", label: "Name", type: "text" }, { k: "w", label: "Weighting (e.g. 16%)", type: "text" }, { k: "d", label: "One line on what it means", type: "text" }, { k: "need", label: "Level the role needs (1 to 5)", type: "number" }] }], after, "These also set the columns and target row on the shortlist.");
Y.editPages(c, "prio", "What matters most", "brief", [{ k: "prio", label: "Priorities", type: "items", add: "Add a priority", fields: [{ k: "t", label: "Priority", type: "text" }, { k: "tag", label: "Tag (Essential, Preferred, Learnable…)", type: "text" }, { k: "d", label: "In their words (one or two lines)", type: "textarea" }] }], after);
Y.editPages(c, "docs", "Documents", "brief", [{ k: "docs", label: "Other documents (the job description is always first)", type: "items", add: "Add a document", fields: [{ k: "t", label: "Title, e.g. Leep benefits", type: "text" }, { k: "d", label: "Line under the title, e.g. From Alison · PDF", type: "text" }, { k: "path", label: "PDF", type: "image", file: true, accept: "application/pdf", upload: (f) => Y.upload(c, "brief", f) }] }], after, "Clients open each document in the viewer, the same way as the job description.");
// The hiring panel: Sonder & Metric people are kept in the same list and shown on one line underneath
Y.onEdit("people", () => {
  const ppl = Y.clone((c.pages.brief || {}).people || []).map((p) => Object.assign({ photo: "", stages: [], note: "" }, p, { team: isUs(p) ? "sm" : "panel" }));
  Y.openEditor({
    title: "The hiring panel", help: "Stages come from The interviews. Notes are optional and only show when filled in.",
    fields: [{ k: "people", label: "People", type: "items", add: "Add a person", fields: [
      { k: "n", label: "Name", type: "text" },
      { k: "r", label: "Job title", type: "text" },
      { k: "team", label: "Shown as", type: "select", options: [["panel", "Part of the hiring panel"], ["sm", "Sonder & Metric (one line underneath)"]] },
      { k: "photo", label: "Photo", type: "image", upload: (f) => Y.upload(c, "team", f), preview: photoUrl },
      { k: "stages", label: "Stages they are part of", type: "checks", options: stageNames, empty: "Add the interview stages first (The interviews)." },
      { k: "note", label: "Note (optional), e.g. what they assess", type: "textarea" }] }],
    value: { people: ppl },
    onSave: async (v) => { await Y.savePages(c, "brief.people", (v.people || []).map((p) => { const o = { n: p.n || "", r: p.r || "", team: p.team === "sm" ? "sm" : "panel" }; if (p.photo) o.photo = p.photo; if ((p.stages || []).length) o.stages = p.stages; if ((p.note || "").trim()) o.note = p.note.trim(); return o; })); draw(); }
  });
});
Y.editPages(c, "interview", "The interviews", "brief", [{ k: "interview", label: "Stages", type: "items", add: "Add a stage", fields: [{ k: "t", label: "Stage", type: "text" }, { k: "d", label: "Detail", type: "text" }] }], after);
Y.editPages(c, "jd", "Job description", "brief.jd", [{ k: "title", label: "Title", type: "text" }, { k: "meta", label: "Line under the title", type: "text" }, { k: "facts", label: "Key facts", type: "items", add: "Add a fact", fields: [{ k: "k", label: "Label", type: "text" }, { k: "v", label: "Value", type: "text" }] }, { k: "sections", label: "Sections", type: "items", add: "Add a section", fields: [{ k: "h", label: "Heading", type: "text" }, { k: "p", label: "Paragraph", type: "textarea" }, { k: "li", label: "Bullet points", type: "lines" }] }], () => { draw(); Y.closePanels(); openJd(); });

await loadConfs();
draw();
Y.initDiscuss(c, "brief", "The Brief");
})();
