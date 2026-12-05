(async () => {
const { sb, esc, $, ROOT } = window.YS;
const Y = window.YS2;
const c = await Y.context({ search: true }); if (!c) return;
const main = $("main");
const back = () => ({ href: c.search ? Y.searchUrl(c) : ROOT + "client/", label: "Search room" });
if (c.error) { await Y.shell(c, { back: back(), crumb: "The process" }); return Y.showError(c.error); }
document.title = "The process | " + c.search.title;
await Y.shell(c, { back: back(), crumb: Y.crumbFor(c, "The process"), actions: `${Y.discussButton()}<button type="button" class="b" onclick="window.print()">Download PDF</button>` });
if (!Y.pageOpen(c, "process")) return Y.showLocked(c, "The process");

const KIND = { us: ["var(--brand)", "#fff", "var(--brand)"], leep: ["var(--accent)", "var(--on-accent)", "var(--accent)"], report: ["#fff", "var(--accent-ink)", "#E0A47A"] };
const STATUS = { done: ["Done", "ok"], now: ["Now", "acc"], next: ["Next", ""] };

async function draw() {
  const P = c.pages.process || {};
  const { data: acts } = await sb.from("search_actions").select("*").eq("search_id", c.search.id).order("sort");
  const weeks = P.weeks || [];
  const cur = P.current_week == null ? -1 : P.current_week;
  const quiet = new Set(P.quiet_weeks || []);
  const wk = weeks.map((l, i) => `<span style="font-size:11px;padding:4px 6px;border-radius:6px;${i === cur ? "background:var(--accent);color:var(--on-accent);font-weight:600" : quiet.has(i) ? "background:#F3F5F6;color:var(--mut)" : "color:var(--mut)"}">${esc(l)}${i === cur ? " · now" : ""}</span>`).join("");
  const gantt = (P.gantt || []).map((g) => { const k = KIND[g.kind] || KIND.us; return `<span style="grid-column:1;padding:7px 0">${esc(g.label)}</span><span style="grid-column:${(+g.from || 0) + 2} / ${(+g.to || 1) + 2};height:28px;border-radius:7px;background:${k[0]};color:${k[1]};border:1px solid ${k[2]};font-size:11.5px;font-weight:600;display:flex;align-items:center;padding:0 10px;white-space:nowrap;overflow:hidden">${esc(g.text || "")}</span>`; }).join("");
  const open = (acts || []).filter((a) => a.status !== "Done").length;
  main.innerHTML = `${Y.exampleBanner(c, "process")}
  <section class="band">
    <div><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span class="k">The process</span>${P.status ? `<span class="pill">${esc(P.status)}</span>` : ""}${Y.editBtn(c, "top")}</div>
      <h1>${esc(P.headline || "")}</h1><p class="sub">${esc(P.sub || "")}</p></div>
  </section>
  <section class="card">
    <div class="hd"><h2>The plan, week by week</h2><span style="display:flex;gap:14px;align-items:center;flex-wrap:wrap;font-size:12px;color:var(--mut)"><span><i class="dot" style="width:10px;height:10px;border-radius:3px;background:var(--brand);margin-right:6px;vertical-align:-1px"></i>Sonder &amp; Metric</span><span><i class="dot" style="width:10px;height:10px;border-radius:3px;background:var(--accent);margin-right:6px;vertical-align:-1px"></i>With you</span><span><i class="dot" style="width:10px;height:10px;border-radius:3px;border:1px solid #E0A47A;margin-right:6px;vertical-align:-1px"></i>Report for you</span>${Y.editBtn(c, "plan")}${Y.commentBtn("The plan")}</span></div>
    <div style="overflow-x:auto"><div style="min-width:820px;display:grid;grid-template-columns:200px repeat(${Math.max(1, weeks.length)},minmax(0,1fr));gap:6px 4px;font-size:13px;align-items:center"><span></span>${wk}${gantt}</div></div>
    ${P.quiet_note ? `<p class="small muted">${esc(P.quiet_note)}</p>` : ""}
  </section>
  <section class="card"><div class="hd"><h2>How the search runs</h2><span style="display:flex;gap:6px">${Y.editBtn(c, "phases")}${Y.commentBtn("How the search runs")}</span></div>
    <div class="g4">${(P.phases || []).map((p) => { const s = STATUS[p.status] || STATUS.next; return `<div style="${p.status === "now" ? "border:2px solid var(--accent);background:#fff" : "border:2px solid transparent;background:var(--tint)"};border-radius:14px;padding:16px;display:grid;gap:8px;align-content:start"><div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:15px">${esc(p.k)}</b><span class="chip ${s[1]}">${s[0]}</span></div><div class="small muted">${esc(p.when || "")}</div><ul style="margin:0;padding-left:16px;font-size:13px;line-height:1.55;display:grid;gap:3px">${(p.items || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>`; }).join("")}</div></section>
  <div class="cols">
    <section class="card"><div class="hd"><h2>Agreed actions</h2><span style="display:flex;gap:8px;align-items:center"><span class="small muted">${open} open</span>${Y.editBtn(c, "actions")}</span></div>
      <div>${(acts || []).map((a) => { const done = a.status === "Done"; return `<div style="display:grid;grid-template-columns:22px minmax(0,1fr) auto;gap:12px;align-items:center;padding:12px 0;border-top:1px solid var(--line)"><span style="width:22px;height:22px;border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;${done ? "background:var(--ok);color:#fff" : "border:2px solid #B7C7CD"}">${done ? "✓" : ""}</span><div><div style="font-size:13.5px;${done ? "color:var(--mut);text-decoration:line-through" : "font-weight:500"}">${esc(a.action)}</div><div class="small muted">${esc(a.owner || "")}</div></div><span class="chip ${done ? "ok" : a.status === "In progress" ? "brand" : "acc"}">${esc(a.status || "Open")}</span></div>`; }).join("") || `<p class="muted">No actions yet.</p>`}</div>
</section>
    <section class="card"><div class="hd"><h2>How we keep you updated</h2>${Y.editBtn(c, "updates")}</div><div style="display:grid;gap:10px">${(P.updates || []).map((u) => `<div class="inner"><div style="font-size:13.5px;font-weight:600">${esc(u.k)}</div><div style="font-size:12.5px;color:var(--soft);margin-top:2px">${esc(u.d)}</div></div>`).join("")}</div></section>
  </div>`;
  Y.hideEmpty(c, main);
}
const after = () => draw();
Y.editPages(c, "top", "Heading", "process", [{ k: "status", label: "Status label", type: "text" }, { k: "headline", label: "Headline", type: "text" }, { k: "sub", label: "Line under the headline", type: "textarea" }], after);
Y.editPages(c, "plan", "The plan", "process", [{ k: "weeks", label: "Week labels", type: "lines" }, { k: "current_week", label: "Current week (0 is the first)", type: "number" }, { k: "gantt", label: "Rows", type: "items", add: "Add a row", fields: [{ k: "label", label: "Label", type: "text" }, { k: "text", label: "Text on the bar", type: "text" }, { k: "from", label: "Starts in week (0 is the first)", type: "number" }, { k: "to", label: "Ends after week (exclusive)", type: "number" }, { k: "kind", label: "Who", type: "select", options: [["us", "Sonder & Metric"], ["leep", "With the client"], ["report", "Report for the client"]] }] }, { k: "quiet_note", label: "Note under the plan", type: "text" }], after);
Y.editPages(c, "phases", "How the search runs", "process", [{ k: "phases", label: "Stages", type: "items", add: "Add a stage", fields: [{ k: "k", label: "Stage", type: "text" }, { k: "when", label: "When", type: "text" }, { k: "status", label: "Status", type: "select", options: [["done", "Done"], ["now", "Now"], ["next", "Next"]] }, { k: "items", label: "What happens", type: "lines" }] }], after);
Y.editPages(c, "updates", "How we keep you updated", "process", [{ k: "updates", label: "Ways", type: "items", add: "Add one", fields: [{ k: "k", label: "Title", type: "text" }, { k: "d", label: "Detail", type: "text" }] }], after);
Y.onEdit("actions", async () => {
  const { data: acts } = await sb.from("search_actions").select("*").eq("search_id", c.search.id).order("sort");
  Y.openEditor({
    title: "Agreed actions", fields: [{ k: "items", label: "Actions", type: "items", add: "Add an action", fields: [{ k: "action", label: "Action", type: "text" }, { k: "owner", label: "Who", type: "text" }, { k: "status", label: "Status", type: "select", options: [["Open", "Open"], ["In progress", "In progress"], ["Done", "Done"]] }] }],
    value: { items: (acts || []).map((a) => ({ action: a.action, owner: a.owner, status: a.status || "Open" })) },
    onSave: async (v) => {
      const rows = (v.items || []).filter((a) => (a.action || "").trim()).map((a, i) => ({ search_id: c.search.id, action: a.action.trim(), owner: a.owner || "", status: a.status || "Open", sort: i + 1 }));
      const { error: e1 } = await sb.from("search_actions").delete().eq("search_id", c.search.id); if (e1) throw e1;
      if (rows.length) { const { error: e2 } = await sb.from("search_actions").insert(rows); if (e2) throw e2; }
      draw();
    }
  });
});
await draw();
Y.initDiscuss(c, "process", "The process");
})();
