(async () => {
const { sb, esc, $, ROOT } = window.YS;
const Y = window.YS2;
const c = await Y.context({ search: true }); if (!c) return;
const main = $("main");
const back = () => ({ href: c.search ? Y.searchUrl(c) : ROOT + "client/", label: "Search room" });
if (c.error) { await Y.shell(c, { back: back(), crumb: "Our agreement" }); return Y.showError(c.error); }
document.title = "Our agreement | " + c.search.title;
await Y.shell(c, { back: back(), crumb: Y.crumbFor(c, "Our agreement"), actions: `<button type="button" class="b" onclick="window.print()">Download PDF</button>` });
if (!c.isAdmin) { main.innerHTML = `<div class="locked"><span class="chip">${Y.ICON.lock} Company admins only</span><h1>This page is for company admins</h1><p class="muted">Ask your company admin if you need to see the terms of this search.</p><a class="b" href="${esc(Y.searchUrl(c))}">Back to the search room</a></div>`; return; }
if (!Y.pageOpen(c, "agreement")) return Y.showLocked(c, "Our agreement");

const ST = { paid: ["Paid", "ok", "var(--ok)"], due: ["Due next", "acc", "var(--accent)"], later: ["Later", "", "#EEF2F3"] };
let A = {}, seers = [];

async function load() {
  const [{ data }, { data: contacts }] = await Promise.all([
    sb.from("search_agreements").select("content").eq("search_id", c.search.id).maybeSingle(),
    sb.from("client_contacts").select("full_name, title, role, has_access").eq("client_id", c.search.client_id)
  ]);
  A = (data && data.content) || {};
  const { data: staff } = await sb.from("staff").select("full_name, title");
  seers = (contacts || []).filter((x) => x.has_access).map((x) => ({ n: x.full_name, r: (x.title ? x.title + " · " : "") + (x.role === "admin" ? "company admin" : "hiring team"), can: x.role === "admin" }))
    .concat((staff || []).map((s) => ({ n: s.full_name, r: "Sonder & Metric", can: true })));
}

async function draw() {
  const docs = await Promise.all((A.docs || []).map(async (d) => ({ ...d })));
  main.innerHTML = `
  <section class="band">
    <div><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span class="k">Our agreement</span><span class="pill">${Y.ICON.lock} Company admins only</span>${Y.editBtn(c, "top")}</div>
      <h1>${esc(A.title || "Our agreement")}</h1><p class="sub">The terms we agreed, what has been invoiced and what is still to come. Hiring team members cannot see this page.</p></div>
    <div class="facts">${(A.facts || []).map((f) => `<div><div class="fk">${esc(f.k)}</div><div class="fv">${esc(f.v)}</div></div>`).join("")}</div>
  </section>
  <div class="cols">
    <div class="stack">
      <section class="card"><div class="hd"><h2>Fees and invoices</h2><span style="display:flex;gap:8px;align-items:center">${A.fee_est ? `<span class="small muted">Estimated fee ${esc(A.fee_est)}</span>` : ""}${Y.editBtn(c, "fees")}</span></div>
        <div style="display:grid;gap:10px">${(A.stages || []).map((s, i) => { const t = ST[s.status] || ST.later; return `<div class="inner" style="display:grid;grid-template-columns:34px minmax(0,1fr) auto auto;gap:14px;align-items:center;padding:14px 16px"><span style="width:34px;height:34px;border-radius:10px;font-size:13px;font-weight:700;display:flex;align-items:center;justify-content:center;background:${t[2]};color:${s.status === "later" ? "var(--mut)" : "#fff"}">${i + 1}</span><div><div style="font-size:14px;font-weight:600">${esc(s.k)}</div><div class="small muted">${esc(s.d || "")}</div></div><div style="text-align:right"><div style="font-size:15px;font-weight:600">${esc(s.amt || "")}</div><div style="font-size:11px" class="muted">${esc(s.note || "")}</div></div><span class="chip ${t[1]}">${t[0]}</span></div>`; }).join("")}</div>
        ${A.fee_note ? `<p class="note">${esc(A.fee_note)}</p>` : ""}</section>
      <section class="card"><div class="hd"><h2>The key terms, in plain English</h2>${Y.editBtn(c, "terms")}</div><div class="g2">${(A.terms || []).map((t) => `<div class="inner" style="padding:14px 16px"><div style="font-size:14px;font-weight:600">${esc(t.k)}</div><div style="font-size:12.5px;color:var(--soft);margin-top:4px;line-height:1.55">${esc(t.d)}</div></div>`).join("")}</div><p class="small muted">The signed terms of business are the full and final version.</p></section>
    </div>
    <div class="stack">
      <section class="card"><div class="hd"><h2>Documents</h2>${Y.editBtn(c, "docs")}</div><div style="display:grid;gap:8px">${docs.map((d, i) => `<div class="inner" style="display:flex;align-items:center;gap:12px"><div style="flex:1;min-width:0"><div style="font-size:13.5px;font-weight:600">${esc(d.k)}</div><div class="small muted">${esc(d.d || "")}</div></div>${d.path ? `<button type="button" class="b sm" data-doc="${i}">View</button>` : `<span class="small muted">Not uploaded</span>`}${c.canEdit ? `<button type="button" class="edit" data-updoc="${i}">Upload</button>` : ""}</div>`).join("") || `<p class="muted">No documents yet.</p>`}</div></section>
      <section class="card"><h2>Who can see this page</h2><div style="display:grid;gap:10px">${seers.map((p) => `<div style="display:flex;align-items:center;gap:12px"><span class="av" style="width:38px;height:38px">${esc(Y.initials(p.n))}</span><div style="flex:1"><div style="font-size:13.5px;font-weight:600">${esc(p.n)}</div><div class="small muted">${esc(p.r)}</div></div><span class="chip ${p.can ? "ok" : ""}">${p.can ? "Can see" : "Cannot see"}</span></div>`).join("")}</div><p class="small muted">Access follows each person’s role. To change it, ask Sonder &amp; Metric.</p></section>
      <section class="card side-note"><h2>A question about the agreement?</h2><p style="font-size:13px;color:var(--soft)">Only company admins and Sonder &amp; Metric see what is said here.</p>${Y.discussButton()}</section>
    </div>
  </div>`;
}

main.addEventListener("click", async (e) => {
  const d = e.target.closest("[data-doc]"); if (d) { const x = A.docs[+d.dataset.doc]; return Y.viewDoc(x.k, x.path); }
  const u = e.target.closest("[data-updoc]"); if (u) { const f = await Y.pickFile("application/pdf"); if (!f) return; u.textContent = "Uploading…"; try { const path = await Y.upload(c, "agreement", f); A.docs[+u.dataset.updoc].path = path; await saveA(); } catch (err) { u.textContent = "Failed"; alert(err.message || err); } }
});
async function saveA() { const { error } = await sb.from("search_agreements").upsert({ search_id: c.search.id, content: A, updated_at: new Date().toISOString() }); if (error) throw error; draw(); }
const ed = (id, title, fields) => Y.onEdit(id, () => Y.openEditor({ title, fields, value: A, onSave: async (v) => { A = Object.assign(A, v); await saveA(); } }));
ed("top", "Heading and key facts", [{ k: "title", label: "Heading", type: "text" }, { k: "facts", label: "Key facts", type: "items", add: "Add a fact", fields: [{ k: "k", label: "Label", type: "text" }, { k: "v", label: "Value", type: "text" }] }]);
ed("fees", "Fees and invoices", [{ k: "fee_est", label: "Estimated fee", type: "text" }, { k: "stages", label: "Payments", type: "items", add: "Add a payment", fields: [{ k: "k", label: "Stage", type: "text" }, { k: "d", label: "When", type: "text" }, { k: "amt", label: "Amount", type: "text" }, { k: "note", label: "Note under the amount", type: "text" }, { k: "status", label: "Status", type: "select", options: [["paid", "Paid"], ["due", "Due next"], ["later", "Later"]] }] }, { k: "fee_note", label: "Note under the payments", type: "textarea" }]);
ed("terms", "Key terms", [{ k: "terms", label: "Terms", type: "items", add: "Add a term", fields: [{ k: "k", label: "Term", type: "text" }, { k: "d", label: "In plain English", type: "textarea" }] }]);
ed("docs", "Documents", [{ k: "docs", label: "Documents", type: "items", add: "Add a document", fields: [{ k: "k", label: "Name", type: "text" }, { k: "d", label: "Detail (date, type)", type: "text" }] }]);

await load();
await draw();
Y.initDiscuss(c, "agreement", "Our agreement");
})();
