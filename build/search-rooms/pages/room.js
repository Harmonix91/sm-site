(async () => {
const { sb, esc, $, ROOT } = window.YS;
const Y = window.YS2;
const c = await Y.context({ search: true }); if (!c) return;
const main = $("main");
if (c.error) { await Y.shell(c, { back: { href: ROOT + "client/", label: "All searches" }, crumb: "Search room" }); return Y.showError(c.error); }
document.title = c.search.title + " | Search room";

const TILES = [
  ["brief", "The Brief", "brief", "The role, the package and how we assess.", "Read the brief"],
  ["process", "The Process", "process", "How the search runs, and the key dates.", "See the plan"],
  ["candidate", "Candidate Attraction", null, "What candidates see about you and the role.", "Preview"],
  ["market", "Market Intelligence", "market", "Who we mapped, what they earn, how they see you.", "Explore"],
  ["shortlist", "Shortlist", "shortlist", "Who we recommend, and your decisions.", "Open shortlist"],
  ["interviews", "Client Interviews", "interviews", "Your feedback, through to offer.", "Open"]
];
// Default tile pictures for every search. A picture set in a search's edit view replaces these.
const DEFAULT_IMG = Y.DEFAULT_IMG;
const LOCK_NOTE = { brief: "Opens after the briefing", process: "Opens after the briefing", candidate: "Opens before approaches", market: "Opens as the market is mapped", shortlist: "Opens when the shortlist is ready", interviews: "Opens when interviews are booked" };
const STAGE_NAMES = ["Identify", "Attract", "Assess", "Appoint"];
let actsCache = [];

async function draw() {
  const P = c.pages.room || {};
  const tilesCfg = P.tiles || {};
  const sid = c.search.id;
  const [{ data: seenRow }, { data: comments }, { data: cands }, { data: decs }, { data: acts }] = await Promise.all([
    sb.from("last_seen").select("seen_at").eq("user_id", c.user.id).eq("search_id", sid).maybeSingle(),
    sb.from("comments").select("id, page, anchor, candidate_id, author, author_name, body, created_at").eq("search_id", sid).order("created_at", { ascending: false }).limit(40),
    sb.from("search_candidates").select("id, full_name, created_at").eq("search_id", sid),
    sb.from("decisions").select("candidate_id, user_id, decision").eq("search_id", sid),
    sb.from("search_actions").select("*").eq("search_id", sid).order("sort")
  ]);
  actsCache = Y.visibleActs(c, acts);
  const seen = seenRow ? new Date(seenRow.seen_at) : null;
  const ids = await Y.staffIds();
  const candName = Object.fromEntries((cands || []).map((x) => [x.id, x.full_name]));
  const PAGE_LABEL = { room: "Search room", brief: "The Brief", process: "The Process", market: "Market Intelligence", shortlist: "Shortlist", agreement: "Our agreement", candidate: "Candidate Attraction", interviews: "Client Interviews" };
  const PAGE_URL = (p) => (p === "room" ? Y.searchUrl(c) : Y.searchUrl(c, p));

  // What's new since the last visit
  const isNew = (ts) => seen && new Date(ts) > seen;
  const newComments = (comments || []).filter((m) => isNew(m.created_at) && m.author !== c.user.id);
  const newCands = (cands || []).filter((x) => isNew(x.created_at));
  const myDec = new Set((decs || []).filter((d) => d.user_id === c.user.id).map((d) => d.candidate_id));
  const needMe = c.isStaff ? [] : (cands || []).filter((x) => !myDec.has(x.id));
  const news = [];
  if (newCands.length) news.push([newCands.length + (newCands.length === 1 ? " candidate" : " candidates") + " added to the shortlist", Y.searchUrl(c, "shortlist"), "var(--accent)"]);
  const byPage = {};
  newComments.forEach((m) => { byPage[m.page] = (byPage[m.page] || 0) + 1; });
  Object.entries(byPage).forEach(([p, n]) => news.push([n + (n === 1 ? " new comment" : " new comments") + " on " + PAGE_LABEL[p], PAGE_URL(p), "var(--brand)"]));
  if (needMe.length && Y.pageOpen(c, "shortlist")) news.push([needMe.length === 1 ? "Your decision is needed on " + needMe[0].full_name : "Your decision is needed on " + needMe.length + " candidates", Y.searchUrl(c, "shortlist"), "#D94F70"]);
  const newsHtml = !seen ? `<span class="muted">Welcome. This is your first visit, so everything here is new.</span>` : news.length ? news.map(([t, href, dot]) => `<a href="${esc(href)}" class="chip" style="font-size:12.5px;font-weight:500;color:var(--ink);background:#FAFBFB;text-decoration:none;padding:6px 12px"><i class="dot" style="width:8px;height:8px;background:${dot}"></i>${esc(t)}</a>`).join("") : `<span class="muted">Nothing new since you last looked.</span>`;

  const now = Math.max(0, Math.min(3, c.search.stage || 0));
  const stages = `<div class="stg">${(P.stages || STAGE_NAMES).map((l, i) => `<div class="${i < now ? "done" : i === now ? "on" : ""}">${i === now ? "Now · " : ""}${esc(l)}</div>`).join("")}</div>`;

  const tiles = TILES.map(([k, title, sub, desc, cta]) => {
    const cfg = tilesCfg[k] || {};
    const ext = k === "candidate" && /^https?:\/\//.test(cfg.url || "") ? cfg.url : "";
    const built = !!sub || !!ext;
    const open = Y.pageOpen(c, k) && built;
    const href = open ? (ext || Y.searchUrl(c, sub)) : null;
    const note = !built ? "Page coming soon" : LOCK_NOTE[k];
    const pic = cfg.image || DEFAULT_IMG[k];
    const img = pic ? `<div class="img" style="background-image:url('${esc(pic)}')"></div>` : `<div class="img" role="img" aria-label="Image to be chosen">${Y.ICON.img}</div>`;
    const staffOff = c.isStaff && !c.preview && c.search.page_access && !c.search.page_access[k];
    const inner = `${img}<div class="tb"><div class="tt"><b>${esc(title)}${ext ? ' <span style="font-weight:500;opacity:.8">(pop out)</span>' : ""}</b></div><p style="font-size:13px;color:var(--soft)">${esc(cfg.desc || desc)}</p></div>`;
    const lockChip = !open ? `<span class="chip lock" title="${esc(note)}" aria-label="${esc(note)}" style="background:#fff;color:var(--soft);border-color:var(--line2)">${Y.ICON.lock}</span>` : staffOff ? `<span class="chip lock acc">Hidden from the client</span>` : "";
    return open ? `<a class="tile" href="${esc(href)}"${ext ? ' target="_blank" rel="noopener"' : ""}>${lockChip}${inner}</a>` : `<div class="tile off" aria-disabled="true">${lockChip}${inner}</div>`;
  }).join("");

  const agreement = c.isAdmin && Y.pageOpen(c, "agreement") ? `<a class="tile" href="${esc(Y.searchUrl(c, "agreement"))}" style="flex-direction:row;align-items:center;gap:16px;padding:16px 20px">
    <span style="width:44px;height:44px;border-radius:12px;background:color-mix(in srgb,var(--brand) 10%,#fff);color:var(--brand-ink);display:flex;align-items:center;justify-content:center;flex:none">${Y.ICON.lock}</span>
    <span style="flex:1;min-width:0"><b style="font-size:16px">Our agreement</b> <span style="font-size:13px;font-weight:400;color:var(--mut)">(visible to company admins only)</span></span>
    <span style="font-size:12.5px;font-weight:600;color:var(--brand-ink)">View →</span></a>` : "";

  const inbox = (comments || []).slice(0, 8).map((m) => {
    const unread = isNew(m.created_at) && m.author !== c.user.id;
    const where = m.candidate_id ? (candName[m.candidate_id] || "A candidate") : (m.anchor || PAGE_LABEL[m.page]);
    return `<a href="${esc(PAGE_URL(m.page))}" style="display:grid;grid-template-columns:10px 32px minmax(0,1fr) auto;gap:10px;align-items:center;padding:10px 0;border-top:1px solid var(--line);text-decoration:none;color:inherit">
      <i class="dot" style="width:8px;height:8px;background:${unread ? "var(--accent)" : "transparent"}"></i><span class="av ${ids.has(m.author) ? "s" : ""}" style="width:32px;height:32px">${esc(Y.initials(m.author_name))}</span>
      <span style="min-width:0"><span style="display:block;font-size:12px"><b style="font-weight:${unread ? 700 : 600}">${esc(m.author_name)}</b> <span class="muted">on</span> <b style="color:var(--brand-ink)">${esc(where)}</b></span><span style="display:block;font-size:13px;color:#2C424D;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(m.body)}</span></span>
      <span class="small muted" style="white-space:nowrap">${esc(Y.fmtWhen(m.created_at))}</span></a>`;
  }).join("");
  const unreadN = (comments || []).filter((m) => isNew(m.created_at) && m.author !== c.user.id).length;


  main.innerHTML = `${Y.exampleBanner(c, "room")}
  ${Y.hero(c, { page: "room", kick: `${esc((c.client && c.client.name) || "")}${c.client && c.client.name ? " · " : ""}Search room`, title: c.search.title, body: stages, acts: Y.editBtn(c, "room", "Edit tiles") + Y.editBtn(c, "access", "Pages the client can open") + (c.canEdit ? `<a class="b" href="${esc(ROOT + "role/?id=" + c.search.id + "&preview=1")}">View as the client</a>` : "") + (c.canEdit ? `<button type="button" class="b confirm" data-update>Update ${esc((c.client && c.client.name) || "the client")}</button>` : "") })}
  ${(() => { const mine = actsCache.filter((a) => a.side === "client" && a.status !== "Done"); if (!mine.length) return ""; const clientName = (c.client && c.client.name) || "you";
    return `<section class="card need"><div class="hd"><h2>${c.isStaff && !c.preview ? "Waiting on " + esc(clientName) : "Needed from you"}</h2><a class="small" style="font-weight:600;color:var(--brand-ink)" href="${esc(Y.searchUrl(c, "process"))}">All actions →</a></div><div>${mine.map((a) => Y.actionRow(c, a, { hideWho: true })).join("")}</div></section>`; })()}
  ${seen && news.length ? `<section class="card" style="grid-template-columns:auto minmax(0,1fr);align-items:center;gap:18px;padding:16px 20px">
    <div style="font-size:15px;font-weight:600">What’s new</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap">${newsHtml}</div>
  </section>` : ""}
  <div class="tiles">${tiles}</div>
  ${agreement}
  ${inbox ? `<section class="card"><div class="hd"><h2 style="font-size:15px">Conversation</h2>${unreadN ? `<span class="small"><b style="color:var(--accent-ink)">${unreadN} unread</b></span>` : ""}</div><div>${inbox}</div></section>` : ""}`;

  // Staff editing
  const tileFields = [{ k: "tiles.room.image", label: "Search room banner: image address (leave blank for the default picture)", type: "text" }];
  TILES.forEach(([k, title]) => { tileFields.push({ k: "tiles." + k + ".desc", label: title + ": one-line description", type: "text" }, { k: "tiles." + k + ".image", label: title + ": image address (leave blank for the default picture)", type: "text" }); if (k === "candidate") tileFields.push({ k: "tiles.candidate.url", label: "Candidate Attraction: role page address (opens in a new tab)", type: "text" }); });
  Y.editPages(c, "room", "Search room tiles", "room", tileFields, draw);
  Y.onEdit("access", () => Y.openEditor({
    title: "Pages the client can open", help: "Pages switched off show greyed out with a lock. The agreement is only ever shown to company admins.",
    fields: [["brief", "The Brief"], ["process", "The Process"], ["candidate", "Candidate Attraction"], ["market", "Market Intelligence"], ["shortlist", "Shortlist"], ["interviews", "Client Interviews"], ["agreement", "Our agreement"]].map(([k, l]) => ({ k, label: l, type: "bool" })).concat([{ k: "_stage", label: "Stage shown in the heading", type: "select", options: [["0", "1 · Identify"], ["1", "2 · Attract"], ["2", "3 · Assess"], ["3", "4 · Appoint"]] }]),
    value: Object.assign({}, c.search.page_access, { _stage: String(c.search.stage || 0) }),
    onSave: async (v) => { const st = parseInt(v._stage, 10) || 0; delete v._stage; const { error } = await sb.from("searches").update({ page_access: v, stage: st }).eq("id", c.search.id); if (error) throw error; c.search.page_access = v; c.search.stage = st; draw(); }
  }));
  return seen;
}


// Ticking actions in "Needed from you"
main.addEventListener("click", async (e) => {
  const t = e.target.closest("[data-tick]"); if (!t) return;
  t.disabled = true;
  try { await Y.tickAction(c, t.dataset.tick, !t.classList.contains("on")); await draw(); }
  catch (err) { t.disabled = false; const n = document.createElement("div"); n.className = "err"; n.textContent = "Could not save: " + (err.message || err); main.prepend(n); setTimeout(() => n.remove(), 5000); }
});

// "Update <client>": the only way the client gets an email from the portal.
// The draft compares how the search stands now with a snapshot saved at the last update,
// so anything changed and changed back since then does not appear.
const PAGE_NAMES = { brief: "The Brief", process: "The Process", candidate: "Candidate Attraction", market: "Market Intelligence", shortlist: "Shortlist", interviews: "Client Interviews" };
async function snapshotNow() {
  const [{ data: acts }, { data: cands }] = await Promise.all([
    sb.from("search_actions").select("id, action, side, owner, status, due_on, admin_only").eq("search_id", c.search.id),
    sb.from("search_candidates").select("id, full_name").eq("search_id", c.search.id)
  ]);
  const pa = c.search.page_access || {};
  return {
    stage: c.search.stage || 0,
    pages: Object.keys(PAGE_NAMES).filter((k) => pa[k]),
    done: (acts || []).filter((a) => a.status === "Done" && !a.admin_only).map((a) => a.id),
    client_open: (acts || []).filter((a) => a.side === "client" && a.status !== "Done" && !a.admin_only).map((a) => a.id),
    cands: (cands || []).map((x) => x.id),
    _acts: acts || [], _cands: cands || []
  };
}
function changes(prev, now) {
  const out = [], P = prev || { stage: now.stage, pages: [], done: [], client_open: [], cands: [] };
  const byId = Object.fromEntries(now._acts.map((a) => [a.id, a]));
  const stages = ((c.pages.room || {}).stages) || STAGE_NAMES;
  if (now.stage !== P.stage) out.push(`The search has moved to ${stages[now.stage] || "the next stage"}.`);
  now.pages.filter((k) => !P.pages.includes(k)).forEach((k) => out.push(`${PAGE_NAMES[k]} is now open in your search room.`));
  const newCands = now.cands.filter((id) => !P.cands.includes(id));
  if (newCands.length) out.push(newCands.length === 1 ? "A candidate has been added to your shortlist." : `${newCands.length} candidates have been added to your shortlist.`);
  now.done.filter((id) => !P.done.includes(id) && byId[id] && byId[id].side !== "client").forEach((id) => out.push(`Done: ${byId[id].action}.`));
  now.client_open.filter((id) => !P.client_open.includes(id)).forEach((id) => { const a = byId[id]; out.push(`New for you: ${a.action}${a.due_on ? ` (by ${new Date(a.due_on).toLocaleDateString("en-GB", { day: "numeric", month: "short" })})` : ""}.`); });
  return out;
}
async function openUpdate() {
  Y.closePanels();
  const clientName = (c.client && c.client.name) || "the client";
  const [{ data: last }, { data: people }, { data: members }, now] = await Promise.all([
    sb.from("search_updates").select("sent_at, snapshot").eq("search_id", c.search.id).order("sent_at", { ascending: false }).limit(1).maybeSingle(),
    sb.from("client_contacts").select("id, full_name, email, role, has_access").eq("client_id", c.search.client_id).order("sort"),
    sb.from("search_members").select("contact_id").eq("search_id", c.search.id),
    snapshotNow()
  ]);
  const memberIds = new Set((members || []).map((m) => m.contact_id));
  const who = (people || []).filter((x) => x.has_access && x.email && (x.role === "admin" || memberIds.has(x.id)));
  const lines = changes(last && last.snapshot, now);
  const since = last ? new Date(last.sent_at).toLocaleDateString("en-GB", { day: "numeric", month: "long" }) : "";
  const scrim = document.createElement("div"); scrim.className = "scrim";
  const p = document.createElement("aside"); p.className = "panel upd"; p.setAttribute("role", "dialog"); p.setAttribute("aria-label", "Update " + clientName);
  p.innerHTML = `<div class="ph"><div style="flex:1"><div class="small muted" style="font-weight:600;letter-spacing:.08em;text-transform:uppercase">Send an update</div><div style="font-size:19px;font-weight:600">Update ${esc(clientName)}</div><div class="small muted" style="margin-top:3px">${since ? "Changes since your last update on " + esc(since) + "." : "This will be the first update for this search."} Nothing goes until you press Send.</div></div><button type="button" class="x" aria-label="Close">×</button></div>
    <div class="pb upd-grid">
      <div style="display:grid;gap:16px;align-content:start">
        <div class="f">To${who.length ? `<div style="display:grid;gap:6px;font-weight:400;margin-top:4px">${who.map((x) => `<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-to="${esc(x.email)}" checked style="width:auto">${esc(x.full_name)} <span class="muted small">${esc(x.email)}</span></label>`).join("")}</div>` : `<span class="small muted" style="font-weight:400">Nobody at ${esc(clientName)} has an email and access yet (Admin, Manage, Access).</span>`}</div>
        <label class="f">Your note <span class="muted small" style="font-weight:400">Optional. Goes at the top.</span><textarea data-note rows="4" placeholder="A line or two in your own words"></textarea></label>
        <div class="f">What has changed${lines.length ? `<div style="display:grid;gap:6px;font-weight:400;margin-top:4px">${lines.map((l, i) => `<label style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" data-line="${i}" checked style="width:auto;margin-top:3px">${esc(l)}</label>`).join("")}</div>` : `<span class="small muted" style="font-weight:400">Nothing has changed since the last update. You can still send a note.</span>`}</div>
      </div>
      <div><div class="small muted" style="font-weight:600;margin-bottom:6px">Preview</div><div class="upd-preview" data-preview></div></div>
    </div>
    <div class="pf"><div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="b" data-cancel>Cancel</button><button type="button" class="b pri" data-send>Send update</button></div><div class="small muted" data-st></div></div>`;
  document.body.append(scrim, p);
  const close = () => { scrim.remove(); p.remove(); };
  scrim.addEventListener("click", close);
  const preview = () => {
    const note = p.querySelector("[data-note]").value.trim();
    const chosen = lines.filter((_, i) => p.querySelector(`[data-line="${i}"]`).checked);
    const firsts = who.filter((x) => p.querySelector(`[data-to="${x.email}"]`).checked).map((x) => x.full_name.split(" ")[0]);
    const hi = firsts.length ? firsts.slice(0, -1).join(", ") + (firsts.length > 1 ? " and " : "") + firsts[firsts.length - 1] : "";
    p.querySelector("[data-preview]").innerHTML = `<div class="upd-mail"><div class="upd-mail-hd">Search Rooms · Sonder &amp; Metric</div><div style="padding:18px 20px;display:grid;gap:12px">
      <div style="font-size:16px;font-weight:600">An update on your search</div>
      <div class="small muted">${esc(c.search.title)}</div>
      ${hi ? `<p>Hi ${esc(hi)},</p>` : ""}
      ${note ? `<p style="white-space:pre-wrap">${esc(note)}</p>` : ""}
      ${chosen.length ? `<ul style="margin:0;padding-left:18px;display:grid;gap:4px">${chosen.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : ""}
      <p><span class="upd-btn">Open your search room</span></p>
      <p>${esc(((c.name || "") .split(" ")[0]) || "Josh")}</p></div></div>`;
  };
  p.addEventListener("input", preview); p.addEventListener("change", preview); preview();
  p.addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.classList.contains("x") || b.hasAttribute("data-cancel")) return close();
    if (b.hasAttribute("data-send")) {
      const st = p.querySelector("[data-st]");
      const to = who.filter((x) => p.querySelector(`[data-to="${x.email}"]`).checked).map((x) => x.email);
      const note = p.querySelector("[data-note]").value.trim();
      const chosen = lines.filter((_, i) => p.querySelector(`[data-line="${i}"]`).checked);
      if (!to.length) return (st.textContent = "Choose at least one person to send it to.");
      if (!note && !chosen.length) return (st.textContent = "Add a note or keep at least one change.");
      b.disabled = true; st.textContent = "Sending…";
      const snap = Object.assign({}, now); delete snap._acts; delete snap._cands;
      const { data, error } = await sb.functions.invoke("send-update", { body: { search_id: c.search.id, to, note, lines: chosen, snapshot: snap } });
      if (error || (data && data.error)) {
        let why = (data && data.error) || error.message;
        try { const j = error && error.context && await error.context.json(); if (j && j.error) why = j.error; } catch (_) {}
        b.disabled = false; st.textContent = "Could not send: " + why; return;
      }
      st.textContent = "Sent to " + to.length + (to.length === 1 ? " person." : " people."); setTimeout(close, 1200);
    }
  });
}
document.addEventListener("click", (e) => { if (e.target.closest("[data-update]")) openUpdate(); });

await Y.shell(c, { back: { href: ROOT + "client/", label: "All searches" }, crumb: Y.crumbFor(c, "Search room") });
await draw();
Y.markSeen(c);
})();
