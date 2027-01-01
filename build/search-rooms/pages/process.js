(async () => {
const { sb, esc, $, ROOT } = window.YS;
const Y = window.YS2;
const c = await Y.context({ search: true }); if (!c) return;
const main = $("main");
const back = () => ({ href: c.search ? Y.searchUrl(c) : ROOT + "client/", label: "Search room" });
if (c.error) { await Y.shell(c, { back: back(), crumb: "The Process" }); return Y.showError(c.error); }
document.title = "The Process | " + c.search.title;
const todo = window.YS.qs("view") === "todo"; // the To Do tab lives on this page's address
if (todo) document.title = "To Do | " + c.search.title;
await Y.shell(c, { page: "process" });
if (!Y.pageOpen(c, "process")) return Y.showLocked(c, "The Process");
const short = (c.client && (c.client.demo_short || c.client.name.split(" ")[0])) || "the client";

// The interview stages, kept in process.interviews.
// Until that is filled in, the stages from the brief (brief.interview) are shown instead.
const interviewList = (P) => (P.interviews && P.interviews.length) ? P.interviews : ((c.pages.brief || {}).interview || []).map((s) => ({ t: s.t, d: s.d }));
function interviewsCard(P) {
  const list = interviewList(P);
  if (!list.length && !c.canEdit) return "";
  return `<section class="card"><div class="hd"><h2>Your interviews</h2><span>${Y.editBtn(c, "interviews")}${Y.commentBtn("Client interviews")}</span></div>
    ${list.length ? `<div class="tops">${list.map((s) => `<div class="${/shortlist/i.test(s.t || "") ? "" : "ac"}"><b>${esc(s.t || "")}</b>${s.when || s.where ? `<span class="w0">${esc([s.when, s.where].filter(Boolean).join(", "))}</span>` : ""}${s.who ? `<span class="h0">${esc(s.who)}</span>` : ""}${s.d ? `<p>${esc(s.d)}</p>` : ""}</div>`).join("")}</div>` : `<p class="muted">No interview stages yet.</p>`}</section>`;
}
const byDue = (a, b) => String(a.due_on || "9").localeCompare(String(b.due_on || "9")) || (a.sort || 0) - (b.sort || 0);
function todoCard(kick, title, list, none) {
  const open = list.filter((a) => a.status !== "Done").sort(byDue), done = list.filter((a) => a.status === "Done");
  return `<section class="card"><div class="hd"><h2><span class="k">${esc(kick)}</span>${esc(title)}</h2><span>${Y.editBtn(c, "actions", "Add or edit")}${Y.commentBtn(title)}</span></div>
    <div>${open.length ? open.map((a) => Y.actionRow(c, a, { hideWho: true })).join("") : `<p class="muted">${esc(none)}</p>`}</div>
    ${done.length ? `<div><div class="dn">Done</div>${done.map((a) => Y.actionRow(c, a, { hideWho: true })).join("")}</div>` : ""}</section>`;
}

async function draw() {
  const P = c.pages.process || {};
  const { data: actsAll } = await sb.from("search_actions").select("*").eq("search_id", c.search.id).order("sort");
  const acts = Y.visibleActs(c, actsAll).map((a) => Object.assign({}, a, { side: a.side || "us" }));
  const left = acts.filter((a) => a.side === "client" && a.status !== "Done").length;
  const W = Y.week(c), staffView = c.isStaff && !c.preview;
  const head = Y.band(c) + (todo ? "" : Y.exampleBanner(c, "process")) + Y.briefTabs(c, todo ? "todo" : "process", left, todo ? "What each of us needs to do next" : W.text);
  if (todo) {
    main.innerHTML = `${head}<div class="two">${todoCard("For " + short, staffView ? "What we need from them" : "What we need from you", acts.filter((a) => a.side === "client"), "Nothing needed right now.")}${todoCard("For Sonder & Metric", "What we’re working on", acts.filter((a) => a.side !== "client"), "Nothing open right now.")}</div>`;
    return;
  }
  const weeks = P.weeks || [], cur = W.cur >= 0 ? W.cur : -1, quiet = new Set(P.quiet_weeks || []), n = Math.max(1, weeks.length);
  const wk = weeks.map((l, i) => `<span class="wkk${i === cur ? " now" : quiet.has(i) && !P.quiet_label ? " q" : ""}">${esc(l)}${i === cur ? ", now" : ""}</span>`).join("");
  // A named break runs down the whole plan, and the bars stop and start again either side of it
  const off = P.quiet_label ? [...quiet].map(Number).filter((i) => i < n).sort((a, b) => a - b) : [], isOff = new Set(off);
  const runs = off.reduce((r, i) => { const l = r[r.length - 1]; if (l && l[1] === i) l[1]++; else r.push([i, i + 1]); return r; }, []);
  const parts = (a, z) => { const out = []; for (let i = a; i < z; i++) { if (isOff.has(i)) continue; const l = out[out.length - 1]; if (l && l[1] === i) l[1]++; else out.push([i, i + 1]); } return out.length ? out : [[a, z]]; };
  const breaks = runs.map(([a, z]) => `<div class="gq" style="grid-column:${a + 2} / ${z + 2};grid-row:1 / span ${(P.gantt || []).length + 1}"><span>${esc(P.quiet_label)}</span></div>`).join("");
  const gantt = (P.gantt || []).map((g, r) => { const a = Math.max(0, Math.min(n - 1, +g.from || 0)), z = Math.max(a + 1, Math.min(n, +g.to || 1)); const ps = parts(a, z), big = ps.reduce((m, p, i) => p[1] - p[0] > ps[m][1] - ps[m][0] ? i : m, 0); return `<div class="g0" style="grid-row:${r + 2}"><span>${esc(g.label)}</span>${ps.map(([s, e], i) => `<span class="bar0 ${["leep", "report"].includes(g.kind) ? g.kind : ""}" style="grid-row:1;grid-column:${s + 2} / ${e + 2}" title="${esc(g.text || "")}">${i === big ? esc(g.text || "") : ""}</span>`).join("")}</div>`; }).join("");
  main.innerHTML = `${head}
  ${P.headline || P.sub || c.canEdit ? `<section class="card"><div class="hd"><h2>${esc(P.headline || "")}</h2><span>${Y.editBtn(c, "top")}</span></div>${P.sub ? `<p style="font-size:16px;color:var(--soft);margin-top:-8px;max-width:80ch">${esc(P.sub)}</p>` : ""}</section>` : ""}
  <section class="card">
    <div class="hd"><h2>The plan, week by week</h2><span>${Y.editBtn(c, "plan")}${Y.commentBtn("The plan")}</span></div>
    <div class="gwrap" tabindex="0" role="region" aria-label="The plan, week by week"><div class="gantt" style="--w:${n};grid-template-columns:220px repeat(${n},minmax(0,1fr))">${breaks}<div class="g0 hd0" style="grid-row:1"><span></span>${wk}</div>${gantt}</div></div>
    <div class="gkey"><span><i></i>Sonder &amp; Metric</span><span><i class="leep"></i>${staffView ? "With " + esc(short) : "With you"}</span><span><i class="report"></i>Report for you</span>${P.quiet_note ? `<span>${esc(P.quiet_note)}</span>` : ""}</div>
  </section>
  ${interviewsCard(P)}
  <section class="card"><div class="hd"><h2>How we keep you updated</h2><span>${Y.editBtn(c, "updates")}</span></div><div class="tops">${(P.updates || []).map((u) => `<div><b style="font-size:16px">${esc(u.k)}</b><p>${esc(u.d)}</p></div>`).join("")}</div></section>`;
  Y.hideEmpty(c, main);
}
const after = () => draw();
Y.editPages(c, "top", "Heading", "process", [{ k: "status", label: "Status, e.g. Week 4 of 8 · on track (the words after the dot show only in that week)", type: "text" }, { k: "headline", label: "Headline", type: "text" }, { k: "sub", label: "Line under the headline", type: "textarea" }], after);
Y.editPages(c, "plan", "The plan", "process", [{ k: "weeks", label: "Week labels", type: "lines" }, { k: "gantt", label: "Rows", type: "items", add: "Add a row", fields: [{ k: "label", label: "Label", type: "text" }, { k: "text", label: "Text on the bar", type: "text" }, { k: "from", label: "Starts in week (0 is the first)", type: "number" }, { k: "to", label: "Ends after week (exclusive)", type: "number" }, { k: "kind", label: "Who", type: "select", options: [["us", "Sonder & Metric"], ["leep", "With the client"], ["report", "Report for the client"]] }] }, { k: "quiet_label", label: "Name of the break, e.g. Christmas break (stops the week count and shows down the plan)", type: "text" }, { k: "quiet_note", label: "Note under the plan", type: "text" }], after);
Y.onEdit("interviews", () => {
  const P = c.pages.process || {};
  Y.openEditor({
    title: "Your interviews", help: "The stages after the shortlist. Use Move up to change the order.",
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
    title: "To Do", help: "The owner ticks their own actions off in the portal. You can tick any of them.",
    fields: [{ k: "items", label: "To-dos", type: "items", add: "Add a to-do", fields: [
      { k: "action", label: "What", type: "text" },
      { k: "side", label: "Whose to-do", type: "select", options: [["client", (c.client && c.client.name) || "Client"], ["us", "Sonder & Metric"]] },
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
      // Saved and new to-dos go separately: sent together, the database reads a new one as having an empty id and refuses the lot
      const old = rows.filter((r) => r.id), add = rows.filter((r) => !r.id);
      if (old.length) { const { error } = await sb.from("search_actions").upsert(old); if (error) throw error; }
      if (add.length) { const { error } = await sb.from("search_actions").insert(add); if (error) throw error; }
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
Y.initDiscuss(c, "process", todo ? "To Do" : "The Process");
})();
