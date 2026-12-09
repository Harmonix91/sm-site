(async () => {
const { sb, esc, $, ROOT } = window.YS;
const Y = window.YS2;
const c = await Y.context({ search: true }); if (!c) return;
const main = $("main");
const back = () => ({ href: c.search ? Y.searchUrl(c) : ROOT + "client/", label: "Search room" });
if (c.error) { await Y.shell(c, { back: back(), crumb: "The Process" }); return Y.showError(c.error); }
document.title = "The Process | " + c.search.title;
await Y.shell(c, { back: back(), crumb: Y.crumbFor(c, "The Process"), actions: `${Y.discussButton()}<button type="button" class="b" onclick="window.print()">Download PDF</button>` });
if (!Y.pageOpen(c, "process")) return Y.showLocked(c, "The Process");

const KIND = { us: ["var(--brand)", "#fff", "var(--brand)"], leep: ["var(--accent)", "var(--on-accent)", "var(--accent)"], report: ["#fff", "var(--accent-ink)", "#E0A47A"] };

// Client interviews: the stages after the shortlist, kept in process.interviews.
// Until that is filled in, the stages from the brief (brief.interview) are shown instead.
const interviewList = (P) => (P.interviews && P.interviews.length) ? P.interviews : ((c.pages.brief || {}).interview || []).map((s) => ({ t: s.t, d: s.d }));
function interviewsCard(P) {
  const list = interviewList(P);
  if (!list.length && !c.canEdit) return "";
  const chip = (icon, v) => v ? `<span style="display:inline-flex;gap:5px;align-items:center;font-size:12px;padding:3px 9px;border-radius:999px;background:var(--tint);color:var(--soft)"><b style="font-weight:600;color:var(--ink,inherit)">${icon}</b>${esc(v)}</span>` : "";
  const rows = list.map((s, i) => `<li style="display:flex;gap:14px;padding:12px 0;${i ? "border-top:1px solid var(--line2,#E8ECEE)" : ""}">
      <span style="width:30px;height:30px;border-radius:8px;background:${i === 0 ? "var(--accent)" : "var(--brand)"};color:#fff;font-size:12.5px;font-weight:600;display:flex;align-items:center;justify-content:center;flex:none">${i + 1}</span>
      <div style="flex:1;min-width:0">
        <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:baseline"><b style="font-size:14px">${esc(s.t || "")}</b>${s.when ? `<span class="small" style="font-weight:600;color:var(--accent-ink,var(--accent))">${esc(s.when)}</span>` : ""}</div>
        ${(s.where || s.who) ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">${chip("Where", s.where)}${chip("With", s.who)}</div>` : ""}
        ${s.d ? `<div style="font-size:13px;color:var(--soft);margin-top:6px">${esc(s.d)}</div>` : ""}
      </div></li>`).join("");
  return `<section class="card"><div class="hd"><h2>Client interviews</h2><span style="display:flex;gap:8px;align-items:center">${Y.editBtn(c, "interviews")}${Y.commentBtn("Client interviews")}</span></div>
    ${list.length ? `<ol class="clean" style="margin:0;padding:0">${rows}</ol>` : `<p class="muted">No interview stages yet.</p>`}</section>`;
}

async function draw() {
  const P = c.pages.process || {};
  const { data: actsAll } = await sb.from("search_actions").select("*").eq("search_id", c.search.id).order("sort");
  const acts = Y.visibleActs(c, actsAll);
  const weeks = P.weeks || [];
  const cur = P.current_week == null ? -1 : P.current_week;
  const quiet = new Set(P.quiet_weeks || []);
  const wk = weeks.map((l, i) => `<span style="font-size:11px;padding:4px 6px;border-radius:6px;${i === cur ? "background:var(--accent);color:var(--on-accent);font-weight:600" : quiet.has(i) ? "background:#F3F5F6;color:var(--mut)" : "color:var(--mut)"}">${esc(l)}${i === cur ? " · now" : ""}</span>`).join("");
  const gantt = (P.gantt || []).map((g) => { const k = KIND[g.kind] || KIND.us; return `<span style="grid-column:1;padding:7px 0">${esc(g.label)}</span><span style="grid-column:${(+g.from || 0) + 2} / ${(+g.to || 1) + 2};height:28px;border-radius:7px;background:${k[0]};color:${k[1]};border:1px solid ${k[2]};font-size:11.5px;font-weight:600;display:flex;align-items:center;padding:0 10px;white-space:nowrap;overflow:hidden">${esc(g.text || "")}</span>`; }).join("");
  const open = (acts || []).filter((a) => a.status !== "Done").length;
  main.innerHTML = `${Y.exampleBanner(c, "process")}
  ${Y.hero(c, { page: "process", kick: `The Process${P.status ? ` <span class="pill">${esc(P.status)}</span>` : ""}`, title: P.headline || "", body: P.sub ? `<p class="sub">${esc(P.sub)}</p>` : "", acts: Y.editBtn(c, "top") })}
  <section class="card">
    <div class="hd"><h2>The plan, week by week</h2><span style="display:flex;gap:14px;align-items:center;flex-wrap:wrap;font-size:12px;color:var(--mut)"><span><i class="dot" style="width:10px;height:10px;border-radius:3px;background:var(--brand);margin-right:6px;vertical-align:-1px"></i>Sonder &amp; Metric</span><span><i class="dot" style="width:10px;height:10px;border-radius:3px;background:var(--accent);margin-right:6px;vertical-align:-1px"></i>With you</span><span><i class="dot" style="width:10px;height:10px;border-radius:3px;border:1px solid #E0A47A;margin-right:6px;vertical-align:-1px"></i>Report for you</span>${Y.editBtn(c, "plan")}${Y.commentBtn("The plan")}</span></div>
    <div style="overflow-x:auto"><div style="min-width:820px;display:grid;grid-template-columns:200px repeat(${Math.max(1, weeks.length)},minmax(0,1fr));gap:6px 4px;font-size:13px;align-items:center"><span></span>${wk}${gantt}</div></div>
    ${P.quiet_note ? `<p class="small muted">${esc(P.quiet_note)}</p>` : ""}
  </section>
  ${interviewsCard(P)}
  <div class="cols">
    <section class="card"><div class="hd"><h2>Agreed actions</h2><span style="display:flex;gap:8px;align-items:center"><span class="small muted">${open} open</span>${Y.editBtn(c, "actions")}</span></div>
      ${(acts || []).length ? [["client", "For " + ((c.client && c.client.name) || "you")], ["us", "For Sonder & Metric"]].map(([side, label]) => { const list = (acts || []).filter((a) => (a.side || "us") === side); return list.length ? `<div><div class="act-group">${esc(label)}</div>${list.map((a) => Y.actionRow(c, Object.assign({ side: "us" }, a), { hideWho: true })).join("")}</div>` : ""; }).join("") : `<p class="muted">No actions yet.</p>`}
    </section>
    <section class="card"><div class="hd"><h2>How we keep you updated</h2>${Y.editBtn(c, "updates")}</div><div style="display:grid;gap:10px">${(P.updates || []).map((u) => `<div class="inner"><div style="font-size:13.5px;font-weight:600">${esc(u.k)}</div><div style="font-size:12.5px;color:var(--soft);margin-top:2px">${esc(u.d)}</div></div>`).join("")}</div></section>
  </div>`;
  Y.hideEmpty(c, main);
}
const after = () => draw();
Y.editPages(c, "top", "Heading", "process", [{ k: "status", label: "Status label", type: "text" }, { k: "headline", label: "Headline", type: "text" }, { k: "sub", label: "Line under the headline", type: "textarea" }], after);
Y.editPages(c, "plan", "The plan", "process", [{ k: "weeks", label: "Week labels", type: "lines" }, { k: "current_week", label: "Current week (0 is the first)", type: "number" }, { k: "gantt", label: "Rows", type: "items", add: "Add a row", fields: [{ k: "label", label: "Label", type: "text" }, { k: "text", label: "Text on the bar", type: "text" }, { k: "from", label: "Starts in week (0 is the first)", type: "number" }, { k: "to", label: "Ends after week (exclusive)", type: "number" }, { k: "kind", label: "Who", type: "select", options: [["us", "Sonder & Metric"], ["leep", "With the client"], ["report", "Report for the client"]] }] }, { k: "quiet_note", label: "Note under the plan", type: "text" }], after);
Y.onEdit("interviews", () => {
  const P = c.pages.process || {};
  Y.openEditor({
    title: "Client interviews", help: "The stages after the shortlist. Use Move up to change the order.",
    fields: [{ k: "interviews", label: "Stages", type: "items", add: "Add a stage", fields: [
      { k: "t", label: "Stage", type: "text" },
      { k: "when", label: "When", type: "text" },
      { k: "where", label: "Where or how (e.g. Teams, in the office)", type: "text" },
      { k: "who", label: "Who from the client", type: "text" },
      { k: "d", label: "Detail", type: "textarea" }] }],
    value: { interviews: Y.clone(interviewList(P)) },
    onSave: async (v) => { await Y.savePages(c, [["process.interviews", (v.interviews || []).filter((s) => (s.t || "").trim())]]); after(); }
  });
});
Y.editPages(c, "updates", "How we keep you updated", "process", [{ k: "updates", label: "Ways", type: "items", add: "Add one", fields: [{ k: "k", label: "Title", type: "text" }, { k: "d", label: "Detail", type: "text" }] }], after);
Y.onEdit("actions", async () => {
  const { data: acts } = await sb.from("search_actions").select("*").eq("search_id", c.search.id).order("sort");
  Y.openEditor({
    title: "Agreed actions", help: "The owner ticks their own actions off in the portal. You can tick any of them.",
    fields: [{ k: "items", label: "Actions", type: "items", add: "Add an action", fields: [
      { k: "action", label: "Action", type: "text" },
      { k: "side", label: "Whose action", type: "select", options: [["client", (c.client && c.client.name) || "Client"], ["us", "Sonder & Metric"]] },
      { k: "owner", label: "Person (optional)", type: "text" },
      { k: "due_on", label: "Due (optional)", type: "date" },
      { k: "admin_only", label: "Company admins only (the hiring team will not see it)", type: "bool" }] }],
    value: { items: (acts || []).map((a) => ({ id: a.id, action: a.action, side: a.side || "us", owner: a.owner || "", due_on: a.due_on || "", admin_only: !!a.admin_only })) },
    onSave: async (v) => {
      const items = (v.items || []).filter((a) => (a.action || "").trim());
      const keep = new Set(items.map((a) => a.id).filter(Boolean));
      const gone = (acts || []).filter((a) => !keep.has(a.id)).map((a) => a.id);
      if (gone.length) { const { error } = await sb.from("search_actions").delete().in("id", gone); if (error) throw error; }
      const rows = items.map((a, i) => Object.assign(a.id ? { id: a.id } : {}, { search_id: c.search.id, action: a.action.trim(), side: a.side === "client" ? "client" : "us", owner: (a.owner || "").trim(), due_on: a.due_on || null, admin_only: !!a.admin_only, sort: i + 1 }));
      if (rows.length) { const { error } = await sb.from("search_actions").upsert(rows); if (error) throw error; }
      draw();
    }
  });
});
main.addEventListener("click", async (e) => {
  const t = e.target.closest("[data-tick]"); if (!t) return;
  t.disabled = true;
  try { await Y.tickAction(c, t.dataset.tick, !t.classList.contains("on")); await draw(); } catch (err) { t.disabled = false; alertBox(err); }
});
function alertBox(err) { const n = document.createElement("div"); n.className = "err"; n.textContent = "Could not save: " + (err.message || err); main.prepend(n); setTimeout(() => n.remove(), 5000); }
await draw();
Y.initDiscuss(c, "process", "The Process");
})();
