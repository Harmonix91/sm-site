(async () => {
const { sb, esc, $, fmtDate, ROOT } = window.YS;
const Y = window.YS2;
const c = await Y.context(); if (!c) return;
const main = $("main");
await Y.shell(c, { crumb: "Search Rooms · <b>Admin</b>" });
if (!c.isStaff) { main.innerHTML = `<div class="locked"><h1>Admin is for Sonder &amp; Metric</h1><a class="b" href="${ROOT}client/">Go to your searches</a></div>`; return; }

const STG = ["Identify", "Attract", "Assess", "Appoint"];
const PAGES = [["brief", "The Brief"], ["process", "The Process"], ["candidate", "Candidate Attraction"], ["market", "Market Intelligence"], ["shortlist", "Shortlist"], ["interviews", "Client Interviews"], ["agreement", "Our agreement (company admins only)"]];
const BG = [["#FFFFFF", "White"], ["#F7F5F0", "Warm white"], ["#F3F5F6", "Cool grey"], ["#F5F0DC", "Bone"]];
let clients = [], searches = [], contacts = [], members = [], recent = [], acts = [], seen = [], updates = [], confs = [], decs = [], cands = [];
let staff = new Set();
// View: "overview", "board" or a client id; kept in the address (#board, #c=<id>) so refresh and back work
const VIEW_KEY = "ys-admin-menu";
function viewFromHash() { const h = location.hash.slice(1); if (h === "board") return "board"; if (h.startsWith("c=")) return h.slice(2); return "overview"; }
let view = viewFromHash();
let demos = [];
let collapsed = false; try { collapsed = localStorage.getItem(VIEW_KEY) === "closed"; } catch (_) {}

async function load() {
  const [a, b, d, e, f, g, h, i, j, k, l] = await Promise.all([
    sb.from("clients").select("*").order("name"),
    sb.from("searches").select("id,client_id,title,status,stage,page_access,updated_at,created_at,started_on,pages").order("created_at", { ascending: false }),
    sb.from("client_contacts").select("*").order("sort"),
    sb.from("search_members").select("*"),
    sb.from("comments").select("id,search_id,page,candidate_id,author,author_name,body,created_at").order("created_at", { ascending: false }).limit(60),
    sb.from("search_actions").select("id,search_id,action,side,owner,status,due_on,done_at,done_name,admin_only"),
    sb.from("last_seen").select("user_id,search_id,seen_at"),
    sb.from("search_updates").select("search_id,sent_at,recipients").order("sent_at", { ascending: false }),
    sb.from("brief_confirmations").select("search_id,user_id,name,confirmed_at"),
    sb.from("decisions").select("candidate_id,user_id,search_id,decision,updated_at"),
    sb.from("search_candidates").select("id,search_id,full_name")
  ]);
  clients = a.data || []; searches = b.data || []; contacts = d.data || []; members = e.data || []; recent = f.data || [];
  acts = g.data || []; seen = h.data || []; updates = i.data || []; confs = j.data || []; decs = k.data || []; cands = l.data || [];
  staff = await Y.staffIds();
  const dp = await sb.from("demo_profiles").select("*").order("name"); demos = dp.data || [];
  // Activity lines for the demo account read with the loaded prospect's names
  acts = acts.map((x) => { const cl = clientOf(x.search_id); return cl.is_demo ? Object.assign({}, x, { action: Y.demoFill(x.action, Y.demoMap(cl)), owner: Y.demoFill(x.owner, Y.demoMap(cl)), done_name: Y.demoFill(x.done_name, Y.demoMap(cl)) }) : x; });
}

// ----- Helpers -----
const DAY = 864e5;
const fmtDay = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const days = (d) => Math.floor((Date.now() - new Date(d)) / DAY);
const ago = (d) => { const h = (Date.now() - new Date(d)) / 36e5; if (h < 1) return "just now"; if (h < 24) return Math.round(h) + "h ago"; const n = Math.round(h / 24); return n === 1 ? "yesterday" : n + " days ago"; };
const clientOf = (sid) => clients.find((x) => x.id === (searches.find((s) => s.id === sid) || {}).client_id) || {};
const short = (name) => (name || "").split(" ")[0];
const userName = (uid) => (contacts.find((x) => x.user_id === uid) || {}).full_name || "Someone";
const PAGE_URL = { room: "", brief: "brief/", process: "process/", market: "market/", shortlist: "shortlist/", agreement: "agreement/" };
const PAGE_NAME = { room: "the search room", brief: "The Brief", process: "The Process", market: "Market Intelligence", shortlist: "the Shortlist", agreement: "Our Agreement" };
const roomUrl = (sid, page) => `${ROOT}role/${PAGE_URL[page] || ""}?id=${esc(sid)}&preview=0`;
const DEC = { interview: "Interview", hold: "Hold", no: "Not for us" };
const mono = (cl, size) => `<span class="mono" style="width:${size}px;height:${size}px;background:${esc(cl.brand_primary || "#0F4A5E")}">${esc(Y.initials(cl.name || ""))}</span>`;
const lastVisit = (sid) => seen.filter((v) => v.search_id === sid && !staff.has(v.user_id)).sort((x, y) => new Date(y.seen_at) - new Date(x.seen_at))[0];
const lastUpdate = (sid) => updates.find((x) => x.search_id === sid);
const confirmedOn = (sid) => confs.filter((x) => x.search_id === sid).sort((x, y) => new Date(y.confirmed_at) - new Date(x.confirmed_at))[0];

// Everything that needs Josh or Sarah, newest first. Each item knows its client, so the menu can show a count.
function needsList() {
  const out = [];
  const live = searches.filter((s) => s.status === "live");
  // Client comments with no reply from us after them (per page / candidate thread)
  const threads = {};
  recent.slice().reverse().forEach((m) => { threads[m.search_id + "|" + m.page + "|" + (m.candidate_id || "")] = m; });
  Object.values(threads).filter((m) => !staff.has(m.author)).forEach((m) => {
    const cl = clientOf(m.search_id);
    out.push({ cid: cl.id, t: new Date(m.created_at), dot: "acc", html: `<b>${esc(m.author_name)}</b> commented on ${esc(PAGE_NAME[m.page] || m.page)}`, sub: `“${esc(m.body.length > 90 ? m.body.slice(0, 90) + "…" : m.body)}” · ${esc(cl.name || "")} · ${ago(m.created_at)}`, cta: "Reply", href: roomUrl(m.search_id, m.page) });
  });
  // Shortlist decisions in the last 7 days, one line per search
  live.forEach((s) => {
    const ds = decs.filter((d) => d.search_id === s.id && d.decision && !staff.has(d.user_id) && d.updated_at && days(d.updated_at) <= 7); if (!ds.length) return;
    const by = {}; ds.forEach((d) => { const n = short(userName(d.user_id)); by[n] = (by[n] || 0) + 1; });
    const latest = ds.map((d) => new Date(d.updated_at)).sort((x, y) => y - x)[0];
    const cl = clientOf(s.id);
    out.push({ cid: cl.id, t: latest, dot: "brand", html: `<b>${ds.length} shortlist decision${ds.length > 1 ? "s" : ""}</b> from ${esc(cl.name || "")}`, sub: `${Object.entries(by).map(([n, k]) => `${esc(n)} ${k}`).join(", ")} · latest ${ago(latest)}`, cta: "See shortlist", href: roomUrl(s.id, "shortlist") });
  });
  // New requests
  searches.filter((s) => s.status === "requested").forEach((s) => { const cl = clientOf(s.id); out.push({ cid: cl.id, t: new Date(s.created_at), dot: "acc", html: `<b>${esc(cl.name || "")}</b> requested a search: ${esc(s.title)}`, sub: `${ago(s.created_at)} · book the briefing`, cta: "Set up room", href: roomUrl(s.id, "room") }); });
  // Our actions that are overdue
  acts.filter((a) => a.side !== "client" && a.status !== "Done" && a.due_on && days(a.due_on) > 0).forEach((a) => { const cl = clientOf(a.search_id); out.push({ cid: cl.id, t: new Date(a.due_on), dot: "bad", html: `Overdue: ${esc(a.action)}`, sub: `Ours · ${esc(cl.name || "")} · due ${esc(fmtDay(a.due_on))}`, cta: "Actions", href: roomUrl(a.search_id, "process") }); });
  // Briefs not confirmed, quiet clients, and no update for a week
  live.forEach((s) => {
    const cl = clientOf(s.id);
    const hasPeople = contacts.some((x) => x.client_id === cl.id && x.has_access && x.user_id);
    if ((s.page_access || {}).brief && !confirmedOn(s.id)) out.push({ cid: cl.id, t: new Date(0), dot: "", html: `Brief not confirmed by ${esc(cl.name || "")} yet`, sub: esc(s.title), cta: "Open the brief", href: roomUrl(s.id, "brief") });
    const v = lastVisit(s.id);
    if (hasPeople && (!v || days(v.seen_at) >= 7)) out.push({ cid: cl.id, t: new Date(0), dot: "", html: v ? `No client visit for ${days(v.seen_at)} days` : `${esc(cl.name || "")} hasn't opened the room yet`, sub: `${esc(cl.name || "")} · ${esc(s.title)}`, cta: "Open", href: roomUrl(s.id, "room") });
    const u = lastUpdate(s.id);
    if (!u || days(u.sent_at) >= 7) out.push({ cid: cl.id, t: new Date(0), dot: "", html: `No update sent to ${esc(cl.name || "")} ${u ? "for " + days(u.sent_at) + " days" : "yet"}`, sub: esc(s.title), cta: "Update", href: roomUrl(s.id, "room") });
  });
  // Demo clients are for showing prospects, so they never need anything
  const demo = new Set(clients.filter((cl) => cl.is_demo).map((cl) => cl.id));
  return out.filter((x) => !demo.has(x.cid)).sort((x, y) => y.t - x.t);
}

// ----- Parts -----
function menu(needs) {
  const count = (cid) => needs.filter((n) => n.cid === cid).length;
  const sub = (cl) => { const ss = searches.filter((s) => s.client_id === cl.id); const lv = ss.filter((s) => s.status === "live").length, rq = ss.filter((s) => s.status === "requested").length; return cl.is_demo ? "Showing " + cl.name : ([lv ? lv + " live" : "", rq ? rq + " requested" : ""].filter(Boolean).join(" · ") || "No searches"); };
  const item = (key, icon, name, subline, n, on) => `<a class="dm-it${on ? " on" : ""}" href="#${key}" title="${esc(name)}">${icon}${collapsed ? "" : `<span class="dm-txt"><b>${esc(name)}</b>${subline ? `<span>${esc(subline)}</span>` : ""}</span>`}${n ? `<span class="dm-badge">${n}</span>` : ""}</a>`;
  return `<aside class="dm${collapsed ? " closed" : ""}">
    <div class="dm-hd">${collapsed ? "" : "<span>Clients</span>"}<button type="button" class="dm-tog" data-menu aria-label="${collapsed ? "Show the client menu" : "Hide the client menu"}">${collapsed ? "»" : "«"}</button></div>
    ${item("", `<span class="mono dm-home">⌂</span>`, "All searches", "", 0, view === "overview" || view === "board")}
    ${clients.filter((cl) => !cl.is_demo).map((cl) => item("c=" + cl.id, mono(cl, 34), cl.name, sub(cl), count(cl.id), view === cl.id)).join("")}
    ${collapsed ? `<button type="button" class="dm-it" data-addclient title="Add client"><span class="mono dm-add">+</span></button>` : `<button type="button" class="b sm dm-addbtn" data-addclient>+ Add client</button>`}
    ${clients.some((cl) => cl.is_demo) ? `<div class="dm-hd dm-sep">${collapsed ? "" : "<span>Demos</span>"}</div>${clients.filter((cl) => cl.is_demo).map((cl) => item("c=" + cl.id, `<span class="mono dm-home">D</span>`, "Demo account", "Showing " + cl.name, 0, view === cl.id)).join("")}` : ""}
  </aside>`;
}

// Full-width banner in the main site's style: solid colour, big tight type, square buttons on the right
function banner(needs) {
  const hour = new Date().getHours();
  const today = esc(new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }));
  return `<section class="hero dm-hero" style="--brand:#0F4A5E"><div class="ph" style="background-image:url('/search-rooms/img/process.jpg')"></div>
    <div class="in"><div class="kick">Sonder &amp; Metric · ${today}</div><h1>Good ${hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}, ${esc((c.name || "").split(" ")[0])}</h1>
    <p class="sub">${needs.length ? `${needs.length} ${needs.length === 1 ? "thing needs" : "things need"} you today.` : "Nothing needs you today."}</p>
    <div class="dm-acts"><button type="button" class="b sm" data-newsearch>+ New search room</button>
    <div class="dm-tabs dm-tabs-on" role="tablist"><a role="tab" href="#" class="${view === "overview" ? "on" : ""}" aria-selected="${view === "overview"}">Overview</a><a role="tab" href="#board" class="${view === "board" ? "on" : ""}" aria-selected="${view === "board"}">Board</a></div></div></div></section>`;
}

/* Colour fields on the Branding tab: a round swatch that opens the colour wheel, next to the hex box.
   The swatch shows the colour as you type; an empty box shows the default, faded. */
const HEX6 = /^#?[0-9a-f]{6}$/i, HEX3 = /^#?[0-9a-f]{3}$/i;
function normHex(v) { v = (v || "").trim(); if (HEX3.test(v)) v = "#" + v.replace("#", "").split("").map((x) => x + x).join(""); else if (HEX6.test(v)) v = "#" + v.replace("#", ""); else return ""; return v.toUpperCase(); }
function colourField(id, label, val, ph) {
  const h = normHex(val), shown = h || ph;
  return `<label class="f">${esc(label)}<span class="cf"><input type="color" class="cf-wheel" data-cf="${id}" value="${esc(shown.toLowerCase())}" title="Pick a colour" aria-label="${esc(label)}: pick a colour" style="${h ? "" : "opacity:.45"}"><input id="${id}" class="cf-hex" value="${esc(val || "")}" placeholder="${esc(ph)}" data-ph="${esc(ph)}" spellcheck="false"></span><span class="cf-bad small" id="${id}-bad" hidden>Use a hex code like ${esc(ph)}</span></label>`;
}
function syncColour(id) {
  const box = $(id); if (!box) return; const w = document.querySelector(`[data-cf="${id}"]`); const bad = $(id + "-bad");
  const h = normHex(box.value), empty = !box.value.trim();
  if (w) { w.value = (h || box.dataset.ph).toLowerCase(); w.style.opacity = h ? "" : ".45"; }
  if (bad) bad.hidden = empty || !!h;
}
document.addEventListener("input", (e) => {
  const t = e.target;
  if (t.matches && t.matches(".cf-wheel")) { const box = $(t.dataset.cf); if (box) { box.value = t.value.toUpperCase(); syncColour(t.dataset.cf); } }
  else if (t.matches && t.matches(".cf-hex")) syncColour(t.id);
});

function overview(needs) {
  const waitingOn = acts.filter((a) => a.side === "client" && a.status !== "Done" && !clientOf(a.search_id).is_demo && (searches.find((s) => s.id === a.search_id) || {}).status === "live")
    .sort((x, y) => (x.due_on || "9999") < (y.due_on || "9999") ? -1 : 1);
  const live = searches.filter((s) => s.status === "live" && !clientOf(s.id).is_demo);
  return `<section class="card"><div class="hd"><h2>Live searches</h2><span class="small muted">${live.length}</span></div>
    ${live.length ? `<div class="ls-list">${live.map((s) => { const cl = clientOf(s.id); const v = lastVisit(s.id), u = lastUpdate(s.id), cf = confirmedOn(s.id); const st = s.stage || 0;
      return `<div class="ls-row">
        ${mono(cl, 42)}
        <div class="ls-main"><a class="ls-title" href="${roomUrl(s.id, "room")}">${esc(s.title)}</a><div class="small muted">${esc(cl.name || "")}${cl.is_demo ? ' <span class="chip demo">Demo</span>' : ""}</div></div>
        <div class="ls-stage"><div class="ls-bar">${STG.map((_, i) => `<i class="${i < st ? "done" : i === st ? "on" : ""}"></i>`).join("")}</div><span>${esc(STG[st])}</span></div>
        <div class="ls-f"><span>Brief</span><b>${cf ? `<em class="ok">✓ ${esc(fmtDay(cf.confirmed_at))}</em>` : "Not confirmed"}</b></div>
        <div class="ls-f"><span>Client last in</span><b${v && days(v.seen_at) >= 7 ? ' class="late"' : ""}>${v ? `${esc(short(userName(v.user_id)))}, ${ago(v.seen_at)}` : "Not yet"}</b></div>
        <div class="ls-f"><span>Last update</span><b>${u ? ago(u.sent_at) : "None sent"}</b></div>
        <div class="ls-go"><a class="b sm" href="${roomUrl(s.id, "room")}">Open</a><a class="b sm" href="${ROOT}role/?id=${esc(s.id)}&preview=1">View as client</a></div>
      </div>`; }).join("")}</div>` : `<p class="muted small">No live searches.</p>`}</section>
  <div class="cols" style="grid-template-columns:minmax(0,2fr) minmax(0,1fr)">
    <section class="card need"><div class="hd"><h2>Needs you</h2><span class="small muted">${needs.length}</span></div>
      <div>${needs.map((n) => `<a class="dash-need" href="${n.href}"><i class="dash-dot ${n.dot}"></i><div style="min-width:0"><div class="dash-nt">${n.html}</div><div class="small muted dash-ns">${n.sub}</div></div><span class="dash-cta">${esc(n.cta)} →</span></a>`).join("") || `<p class="muted small">All clear.</p>`}</div></section>
    <section class="card"><div class="hd"><h2>Waiting on clients</h2><span class="small muted">${waitingOn.length}</span></div>
      <div>${waitingOn.map((a) => { const cl = clientOf(a.search_id); return Y.actionRow({ isStaff: true, preview: false, client: { name: cl.name }, user: c.user }, Object.assign({}, a, { owner: [cl.name, a.owner].filter(Boolean).join(" · ") }), { hideWho: true }); }).join("") || `<p class="muted small">Nothing outstanding.</p>`}</div></section>
  </div>`;
}

function board(needs) {
  const cols = [["requested", "Requested"]].concat(STG.map((t, i) => [String(i), t]));
  const card = (s) => {
    const cl = clientOf(s.id);
    const flags = [];
    if (s.status === "requested") flags.push(["acc", `Requested ${esc(fmtDay(s.created_at))} · book the briefing`]);
    else {
      const comments = needs.filter((n) => n.href.includes(s.id) && n.cta === "Reply").length;
      if (comments) flags.push(["acc", `${comments} comment${comments > 1 ? "s" : ""} to reply to`]);
      const cf = confirmedOn(s.id); flags.push(cf ? ["ok", `Brief confirmed ${esc(fmtDay(cf.confirmed_at))}`] : ["", "Brief not confirmed"]);
      const over = acts.filter((a) => a.search_id === s.id && a.side !== "client" && a.status !== "Done" && a.due_on && days(a.due_on) > 0).length;
      if (over) flags.push(["bad", `${over} of ours overdue`]);
      const theirs = acts.filter((a) => a.search_id === s.id && a.side === "client" && a.status !== "Done").length;
      if (theirs) flags.push(["warn", `Waiting on ${esc(cl.name || "the client")}: ${theirs}`]);
    }
    const v = lastVisit(s.id), u = lastUpdate(s.id);
    const hot = flags.some((f) => f[0] === "acc" || f[0] === "bad");
    return `<div class="bd-card${s.status === "requested" ? " req" : ""}${hot && s.status !== "requested" ? " hot" : ""}" ${s.status === "live" ? `draggable="true" data-drag="${esc(s.id)}"` : ""}>
      <div class="bd-cl">${mono(cl, 22)}<span>${esc(cl.name || "")}</span></div>
      <a class="bd-t" href="${roomUrl(s.id, "room")}">${esc(s.title)}</a>
      ${flags.map(([k, t]) => `<div class="bd-flag"><i class="${k}"></i>${t}</div>`).join("")}
      ${s.status === "requested" ? `<a class="b sm" style="justify-self:start" href="${roomUrl(s.id, "room")}">Set up room</a>` : `<div class="bd-foot">${v ? `${esc(short(userName(v.user_id)))} visited ${ago(v.seen_at)}` : "No client visit yet"} · ${u ? "update " + ago(u.sent_at) : "no update sent"}</div>`}
    </div>`;
  };
  return `<div class="bd">${cols.map(([k, t]) => { const list = searches.filter((s) => !clientOf(s.id).is_demo).filter((s) => k === "requested" ? s.status === "requested" : s.status === "live" && String(s.stage || 0) === k);
    return `<div class="bd-col" ${k !== "requested" ? `data-drop="${k}"` : ""}><h3><span>${esc(t)}</span><span>${list.length}</span></h3>${list.map(card).join("")}</div>`; }).join("")}</div>
  <p class="small muted">Drag a card to move a search to another stage. The client's search room shows the new stage straight away.</p>`;
}

function clientView(cl, needs) {
  const ss = searches.filter((s) => s.client_id === cl.id && s.status !== "closed");
  const closed = searches.filter((s) => s.client_id === cl.id && s.status === "closed");
  const people = contacts.filter((x) => x.client_id === cl.id);
  const sids = new Set(searches.filter((s) => s.client_id === cl.id).map((s) => s.id));
  const lastIn = (uid) => seen.filter((v) => v.user_id === uid && sids.has(v.search_id)).sort((x, y) => new Date(y.seen_at) - new Date(x.seen_at))[0];
  const candName = (id) => (cands.find((x) => x.id === id) || {}).full_name || "a candidate";
  const ev = [];
  recent.filter((m) => sids.has(m.search_id)).forEach((m) => ev.push({ t: new Date(m.created_at), dot: staff.has(m.author) ? "" : "acc", html: `<b>${esc(short(m.author_name))}</b> commented on ${esc(PAGE_NAME[m.page] || m.page)}`, sub: `“${esc(m.body.length > 110 ? m.body.slice(0, 110) + "…" : m.body)}”`, href: staff.has(m.author) ? "" : roomUrl(m.search_id, m.page) }));
  decs.filter((d) => sids.has(d.search_id) && d.decision && d.updated_at && !staff.has(d.user_id)).forEach((d) => ev.push({ t: new Date(d.updated_at), dot: "brand", html: `<b>${esc(short(userName(d.user_id)))}</b> chose ${esc(DEC[d.decision] || d.decision)} for ${esc(candName(d.candidate_id))}` }));
  acts.filter((a) => sids.has(a.search_id) && a.status === "Done" && a.done_at).forEach((a) => ev.push({ t: new Date(a.done_at), dot: "ok", html: `<b>${esc(short(a.done_name || ""))}</b> ticked off “${esc(a.action)}”` }));
  confs.filter((x) => sids.has(x.search_id)).forEach((x) => ev.push({ t: new Date(x.confirmed_at), dot: "ok", html: `<b>${esc(short(x.name))}</b> confirmed the brief` }));
  updates.filter((u) => sids.has(u.search_id)).forEach((u) => ev.push({ t: new Date(u.sent_at), dot: "", html: `Update sent to ${esc((u.recipients || []).map((e) => short((people.find((p) => (p.email || "").toLowerCase() === e.toLowerCase()) || {}).full_name || e)).join(" and "))}` }));
  searches.filter((s) => sids.has(s.id) && s.status === "requested").forEach((s) => ev.push({ t: new Date(s.created_at), dot: "acc", html: `New search requested: ${esc(s.title)}` }));
  ev.sort((x, y) => y.t - x.t);
  const when = (t) => days(t) < 1 ? ago(t) : days(t) === 1 ? "Yesterday" : t.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const profilesCard = cl.is_demo ? `<section class="card"><div class="hd"><h2>Who the demo is for</h2><button type="button" class="b sm" data-dprof="new">+ New prospect</button></div>
    <p class="small muted">Pick the prospect you're showing. Their name, logo, colours and people appear across the demo. The search, candidates and figures stay the same examples.</p>
    ${demos.map((d) => { const on = d.name === cl.name; return `<div class="dm-p"><span class="mono" style="width:34px;height:34px;background:${esc(d.brand_primary || "#0F4A5E")}">${esc(Y.initials(d.name))}</span><div style="flex:1;min-width:0"><b>${esc(d.name)}</b><div class="small muted">${esc((d.people || []).map((p) => p.n).filter(Boolean).join(", ") || "No people yet")}</div></div>${on ? `<span class="chip acc">Showing now</span>` : `<button type="button" class="b sm" data-duse="${esc(d.id)}">Show this</button>`}<button type="button" class="b sm" data-dprof="${esc(d.id)}">Edit</button></div>`; }).join("") || `<p class="muted small">No prospects yet.</p>`}</section>` : "";
  return `<section class="hero dm-hero" style="--brand:${esc(cl.brand_primary || "#0F4A5E")}"><div class="ph" style="background-image:url('/search-rooms/img/brief.jpg')"></div>
    <div class="in"><div class="kick">${cl.is_demo ? "For showing prospects" : "Client" + (cl.owner_name ? " · " + esc(cl.owner_name) : "")}</div><h1>${cl.is_demo ? "Demo account" : esc(cl.name)}${cl.is_demo ? ' <span class="chip demo" style="vertical-align:middle">Showing ' + esc(cl.name) + '</span>' : ""}</h1>
    <div class="dm-acts"><a class="b sm" href="${ROOT}client/?c=${esc(cl.id)}&preview=0">Open</a><a class="b sm" href="${ROOT}client/?c=${esc(cl.id)}&preview=1">View as client</a><button type="button" class="b sm" data-manage="${esc(cl.id)}" data-tab="access">Manage access</button><button type="button" class="b sm" data-manage="${esc(cl.id)}" data-tab="brand">Branding</button></div></div></section>
  <div class="cols" style="grid-template-columns:minmax(0,1.4fr) minmax(0,1fr)">
    <div class="stack">
      ${profilesCard}
      <section class="card"><div class="hd"><h2>Searches</h2><button type="button" class="b sm" data-newsearch="${esc(cl.id)}">+ New search room</button></div>
        ${ss.map((s) => { if (s.status === "requested") return `<a class="dm-s req" href="${roomUrl(s.id, "room")}"><div class="dm-s1"><b>${esc(s.title)}</b><span class="chip brand">Requested ${esc(fmtDay(s.created_at))}</span></div><div class="small muted">Book the briefing, then set up the room</div></a>`;
          const v = lastVisit(s.id), u = lastUpdate(s.id), cf = confirmedOn(s.id);
          return `<a class="dm-s" href="${roomUrl(s.id, "room")}"><div class="dm-s1"><b>${esc(s.title)}</b><span class="small muted">${esc(STG[s.stage || 0])}</span></div><div class="small muted">${[cf ? "Brief confirmed " + fmtDay(cf.confirmed_at) : "Brief not confirmed", v ? short(userName(v.user_id)) + " visited " + ago(v.seen_at) : "No client visit yet", u ? "update " + ago(u.sent_at) : "no update sent"].map(esc).join(" · ")}</div></a>`; }).join("") || `<p class="muted small">No searches yet.</p>`}
        ${closed.length ? `<div class="small muted">${closed.length} closed: ${closed.map((s) => esc(s.title)).join(", ")}</div>` : ""}</section>
      <section class="card"><div class="hd"><h2>People</h2><button type="button" class="b sm" data-manage="${esc(cl.id)}" data-tab="access">Manage</button></div>
        ${people.map((p) => { const li = p.user_id && lastIn(p.user_id); return `<div class="dm-p"><span class="av">${esc(Y.initials(p.full_name))}</span><div style="flex:1;min-width:0"><b>${esc(p.full_name)}</b><div class="small muted">${esc([p.title, p.role === "admin" ? "company admin" : "hiring team"].filter(Boolean).join(" · "))}</div></div><span class="small muted">${!p.has_access ? "No access" : !p.email ? "No email yet" : li ? "Last in " + ago(li.seen_at) : "Not signed in yet"}</span></div>`; }).join("") || `<p class="muted small">Nobody added yet.</p>`}</section>
    </div>
    <section class="card"><div class="hd"><h2>Activity</h2></div>
      ${ev.slice(0, 20).map((e) => `<div class="dm-ev"><span class="d">${esc(when(e.t))}</span><i class="dash-dot ${e.dot}"></i><div style="min-width:0"><div style="font-size:13px">${e.html}</div>${e.sub ? `<div class="small muted">${e.sub}</div>` : ""}${e.href ? `<a class="small dash-cta" href="${e.href}">Reply →</a>` : ""}</div></div>`).join("") || `<p class="muted small">Nothing yet.</p>`}</section>
  </div>`;
}

async function draw() {
  const needs = needsList();
  const cl = clients.find((x) => x.id === view);
  if (!cl && view !== "board") view = "overview";
  main.classList.add("dmain"); document.body.classList.add("dash-page");
  main.innerHTML = `<div class="dm-shell${collapsed ? " closed" : ""}">${menu(needs)}<div class="dm-main">${cl ? clientView(cl, needs) : banner(needs) + (view === "board" ? board(needs) : overview(needs))}</div></div>`;
}

const sentOn = (t) => new Date(t).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function drawer(clientId, tab) {
  Y.closePanels();
  const cl = clients.find((x) => x.id === clientId); if (!cl) return;
  tab = tab || "access";
  const ss = searches.filter((s) => s.client_id === cl.id);
  const cs = contacts.filter((x) => x.client_id === cl.id);
  const scrim = document.createElement("div"); scrim.className = "scrim";
  const p = document.createElement("aside"); p.className = "panel"; p.style.width = "620px"; p.setAttribute("role", "dialog"); p.setAttribute("aria-label", "Manage " + cl.name);
  const tabs = [["access", "Access"], ["searches", "Searches"], ["brand", "Branding"]];
  let body = "";
  if (tab === "access") {
    const seenBy = (uid) => uid && seen.filter((v) => v.user_id === uid && ss.some((s) => s.id === v.search_id)).sort((a, b) => new Date(b.seen_at) - new Date(a.seen_at))[0];
    body = `<p class="small muted"><b>Can sign in</b> switches someone's login on or off. <b>Searches</b> decides what they see once they're in: company admins see every search for ${esc(cl.name)} and the agreement; hiring team members see only the searches ticked for them. Unticking a search never stops anyone signing in.</p>
    ${cs.map((x) => `<div class="inner" style="display:grid;gap:10px"><div style="display:flex;gap:10px;align-items:center"><span class="av">${esc(Y.initials(x.full_name))}</span><div style="flex:1;min-width:0"><b>${esc(x.full_name)}</b><div class="small muted">${esc(x.title || "")}${x.title ? " · " : ""}${!x.has_access ? "can't sign in" : (() => { const v = seenBy(x.user_id); return v ? "last in " + esc(ago(v.seen_at)) : "not signed in yet"; })()}</div></div>
      <select class="in-text" style="width:auto;padding:6px 8px" data-role="${esc(x.id)}"><option value="admin" ${x.role === "admin" ? "selected" : ""}>Company admin</option><option value="hiring" ${x.role === "hiring" ? "selected" : ""}>Hiring team</option></select>
      <label class="small" style="display:flex;gap:6px;align-items:center" title="Switches their login on or off"><input type="checkbox" data-access="${esc(x.id)}" ${x.has_access ? "checked" : ""}>Can sign in</label>
      <button type="button" class="b sm" data-remove="${esc(x.id)}">Remove</button></div>
      <div class="small" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="muted" style="width:52px">Job title</span><input class="in-text" style="flex:1;min-width:200px;padding:6px 8px" data-title="${esc(x.id)}" value="${esc(x.title || "")}" placeholder="e.g. HR Director"></div>
      <div class="small" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="muted" style="width:52px">Email</span><input class="in-text" style="flex:1;min-width:200px;padding:6px 8px" type="email" data-email="${esc(x.id)}" value="${esc(x.email || "")}" placeholder="name@company.com">${x.has_access && x.user_id ? `<button type="button" class="b sm" data-welcome="${esc(x.id)}">${x.welcomed_at ? "Resend welcome email" : "Send welcome email"}</button>` : ""}</div>
      ${x.has_access && x.user_id ? `<div class="small muted" data-wsent="${esc(x.id)}">${x.welcomed_at ? "✓ Welcome email sent " + esc(sentOn(x.welcomed_at)) : "Welcome email not sent yet"}</div>` : ""}
      <div class="rm-confirm" data-rmbox="${esc(x.id)}" hidden><span>Remove ${esc(x.full_name)} from ${esc(cl.name)}? They will lose access to every search. Their past comments and decisions stay.</span><span style="display:flex;gap:6px"><button type="button" class="b sm" data-rmno="${esc(x.id)}">Cancel</button><button type="button" class="b sm danger" data-rmyes="${esc(x.id)}">Remove</button></span></div>
      ${x.role === "admin" ? `<div class="small muted">Searches: every ${esc(cl.name)} search, as company admin.</div>` : ""}${x.role === "hiring" ? `<div class="small" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><span class="muted">Searches:</span>${ss.map((s) => `<label style="display:flex;gap:5px;align-items:center"><input type="checkbox" data-member="${esc(x.id)}|${esc(s.id)}" ${members.some((m) => m.contact_id === x.id && m.search_id === s.id) ? "checked" : ""}>${esc(s.title)}</label>`).join("") || "no searches yet"}</div>` : ""}</div>`).join("")}
    <div class="inner" style="display:grid;gap:8px;background:#FAFBFB"><b>Add a person</b><div class="g2"><label class="f">Name<input id="np-name"></label><label class="f">Email<input id="np-email" type="email"></label><label class="f">Job title<input id="np-title"></label><label class="f">Role<select id="np-role"><option value="hiring">Hiring team</option><option value="admin">Company admin</option></select></label></div><button type="button" class="b pri" data-addperson style="justify-self:start">Add person</button></div>`;
  } else if (tab === "searches") {
    body = ss.map((s) => `<div class="inner" style="display:grid;gap:10px"><div style="display:flex;justify-content:space-between;gap:12px"><b>${esc(s.title)}</b><a class="small" style="font-weight:600" href="${ROOT}role/?id=${esc(s.id)}">Open room</a></div>
      <div class="g2"><label class="f">Status<select data-status="${esc(s.id)}">${[["requested", "Requested"], ["live", "Live"], ["closed", "Closed"]].map(([v, l]) => `<option value="${v}" ${s.status === v ? "selected" : ""}>${l}</option>`).join("")}</select></label><label class="f">Stage shown to the client<select data-stage="${esc(s.id)}">${STG.map((t, i) => `<option value="${i}" ${s.stage === i ? "selected" : ""}>${i + 1} · ${t}</option>`).join("")}</select></label></div>
      <div class="small" style="font-weight:600">Pages the client can open <span class="muted" style="font-weight:400">· off pages show greyed out with a lock</span></div>
      <div class="g2" style="gap:6px">${PAGES.map(([k, l]) => `<label class="inner" style="display:flex;gap:8px;align-items:center;padding:8px 10px;font-size:12.5px"><input type="checkbox" data-page="${esc(s.id)}|${k}" ${s.page_access && s.page_access[k] ? "checked" : ""}>${esc(l)}</label>`).join("")}</div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button type="button" class="edit" data-template="${esc(s.id)}">Fill from the template</button><span class="small muted">${s.pages && Object.keys(s.pages).length ? "Has content. Filling replaces it." : "Empty: fill it to start."}</span></div></div>`).join("") || `<p class="muted">No searches yet. Clients can request one from their page.</p>`;
  } else {
    body = `<div style="display:flex;gap:12px;align-items:center"><button type="button" class="b" data-logo>${cl.logo_path ? "Replace logo" : "Upload logo"}</button><span class="small muted">White or light version, PNG or SVG on a transparent background. It sits on the brand colour.</span></div>
      <div class="g3">${colourField("br-p", "Main colour", cl.brand_primary, "#0F4A5E")}${colourField("br-a", "Accent colour", cl.brand_accent, "#DB6F2A")}${colourField("br-b", "Background", cl.brand_bg, "#F7F5F0")}</div>
      <div style="display:flex;gap:10px;align-items:center"><span class="small muted">Background presets</span>${BG.map(([h, l]) => `<button type="button" data-bg="${h}" title="${l}" aria-label="${l}" style="width:32px;height:32px;border-radius:50%;cursor:pointer;background:${h};border:2px solid ${cl.brand_bg === h ? "#0F4A5E" : "#C9D6DB"}"></button>`).join("")}</div>
      <label class="f">Owner or backer<input id="br-o" value="${esc(cl.owner_name || "")}"></label><label class="f">Offices<input id="br-off" value="${esc(cl.offices || "")}"></label>
      <button type="button" class="b pri" data-savebrand style="justify-self:start">Save</button><p class="small muted">Colours are checked for readability on every page automatically.</p>`;
  }
  p.innerHTML = `<div class="ph"><span class="mono" style="width:44px;height:44px;background:${esc(cl.brand_primary || "#0F4A5E")}">${esc(Y.initials(cl.name))}</span><div style="flex:1"><div style="font-size:19px;font-weight:600">${esc(cl.name)}</div><div class="small muted">${esc(cl.owner_name || "")}</div></div><button type="button" class="x" aria-label="Close">×</button></div>
    <div style="padding:10px 22px 0"><div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button type="button" role="tab" data-t="${k}" aria-selected="${k === tab}">${l}</button>`).join("")}</div></div>
    <div class="pb">${body}<div class="small dr-st" data-st aria-live="polite"></div></div>`;
  document.body.append(scrim, p);
  const close = () => { scrim.remove(); p.remove(); };
  scrim.addEventListener("click", close);
  const st = (t) => { const el = p.querySelector("[data-st]"); el.textContent = t; el.classList.toggle("on", !!t); el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); };
  const run = async (q, msg) => { const { error } = await q; if (error) { st("Could not save: " + error.message); return false; } st(msg || "Saved"); return true; };
  const access = async (contact_id, action) => {
    const { data, error } = await sb.functions.invoke("client-access", { body: { contact_id, action } });
    if (error) { let m = error.message; try { const j = await error.context.json(); if (j && j.error) m = j.error; } catch (_) {} st(m); return null; }
    return data;
  };
  p.addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.classList.contains("x")) return close();
    if (b.dataset.t) return drawer(cl.id, b.dataset.t);
    if (b.dataset.remove) { const box = p.querySelector(`[data-rmbox="${b.dataset.remove}"]`); if (box) box.hidden = false; return; }
    if (b.dataset.rmno) { const box = p.querySelector(`[data-rmbox="${b.dataset.rmno}"]`); if (box) box.hidden = true; return; }
    if (b.dataset.rmyes) {
      const who = cs.find((x) => x.id === b.dataset.rmyes);
      b.disabled = true;
      if (who && who.has_access && !(await access(who.id, "disable"))) { b.disabled = false; return; }
      if (await run(sb.from("client_contacts").delete().eq("id", b.dataset.rmyes), (who ? who.full_name : "They") + " has been removed.")) { await load(); drawer(cl.id, "access"); }
      else b.disabled = false;
      return;
    }
    if (b.hasAttribute("data-addperson")) {
      const name = $("np-name").value.trim(), email = $("np-email").value.trim().toLowerCase();
      if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return st("Add a name and a valid email.");
      const { data: added, error: ae } = await sb.from("client_contacts").insert({ client_id: cl.id, full_name: name, email, title: $("np-title").value.trim() || null, role: $("np-role").value, has_access: false, sort: cs.length + 1 }).select("id").single();
      if (ae) return st("Could not save: " + ae.message);
      st("Setting up their login…");
      const ok = await access(added.id, "enable");
      await load(); drawer(cl.id, "access");
      if (ok) { const el = document.querySelector(".panel [data-st]"); el.classList.add("on"); el.textContent = "Added. " + name + " can now sign in with " + email + "."; }
    }
    if (b.dataset.welcome) {
      const who = cs.find((x) => x.id === b.dataset.welcome);
      if (who && who.welcomed_at && !b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Send it again?"; b.classList.add("confirm"); return; }
      b.disabled = true; b.textContent = "Sending…";
      const ok = await access(b.dataset.welcome, "welcome");
      b.disabled = false; delete b.dataset.sure; b.classList.remove("confirm");
      if (!ok) { b.textContent = who && who.welcomed_at ? "Resend welcome email" : "Send welcome email"; return; }
      if (who) who.welcomed_at = ok.welcomed_at || new Date().toISOString();
      b.textContent = "✓ Sent"; st("Welcome email sent to " + (who ? who.email : "them") + ".");
      const line = p.querySelector(`[data-wsent="${b.dataset.welcome}"]`); if (line) line.textContent = "✓ Welcome email sent " + sentOn(who.welcomed_at);
      setTimeout(() => { b.textContent = "Resend welcome email"; }, 2500);
      return;
    }
    if (b.dataset.template) {
      if (!confirm("Fill this search with the template content? Any existing page content is replaced. Candidates are only added if there are none.")) return;
      st("Filling…");
      try {
        const res = await fetch(ROOT + "template.json", { cache: "no-store" }); const T = await res.json();
        let r = await sb.from("searches").update({ pages: T.pages }).eq("id", b.dataset.template); if (r.error) throw r.error;
        const { count } = await sb.from("search_candidates").select("id", { count: "exact", head: true }).eq("search_id", b.dataset.template);
        if (!count) { r = await sb.from("search_candidates").insert(T.candidates.map((x) => Object.assign({}, x, { search_id: b.dataset.template }))); if (r.error) throw r.error; }
        r = await sb.from("search_agreements").upsert({ search_id: b.dataset.template, content: T.agreement }); if (r.error) throw r.error;
        st("Done. The search now has the template content, marked as sample where it matters.");
        await load();
      } catch (err) { st("Could not fill: " + (err.message || err)); }
    }
    if (b.dataset.bg) { $("br-b").value = b.dataset.bg; syncColour("br-b"); }
    if (b.hasAttribute("data-logo")) { const f = await Y.pickFile("image/png,image/svg+xml,image/jpeg"); if (!f) return; const path = `${cl.id}/logo-${Date.now()}-${f.name.replace(/[^A-Za-z0-9._-]+/g, "-")}`; const { error } = await sb.storage.from("client-files").upload(path, f); if (error) return st("Upload failed: " + error.message); if (await run(sb.from("clients").update({ logo_path: path }).eq("id", cl.id), "Logo saved")) { await load(); } }
    if (b.hasAttribute("data-savebrand")) {
      const hex = (v) => (v = v.trim()) === "" ? null : normHex(v) || undefined;
      const bp = hex($("br-p").value), ba = hex($("br-a").value), bb = hex($("br-b").value);
      if ([bp, ba, bb].includes(undefined)) return st("Colours need to look like #0F4A5E.");
      if (await run(sb.from("clients").update({ brand_primary: bp, brand_accent: ba, brand_bg: bb, owner_name: $("br-o").value.trim() || null, offices: $("br-off").value.trim() || null }).eq("id", cl.id))) { await load(); draw(); }
    }
  });
  p.addEventListener("change", async (e) => {
    const t = e.target;
    if (t.dataset.role) { if (await run(sb.from("client_contacts").update({ role: t.value }).eq("id", t.dataset.role))) { await load(); drawer(cl.id, "access"); } }
    if (t.dataset.access) {
      t.disabled = true; st(t.checked ? "Switching their login on…" : "Switching their login off…");
      const ok = await access(t.dataset.access, t.checked ? "enable" : "disable");
      if (!ok) { t.checked = !t.checked; t.disabled = false; return; }
      await load(); drawer(cl.id, "access");
      { const el = document.querySelector(".panel [data-st]"); el.classList.add("on"); el.textContent = t.checked ? "They can sign in now." : "Their login is switched off. Their searches are kept for if you switch it back on."; }
    }
    if (t.dataset.title) {
      const v = t.value.trim();
      if (await run(sb.from("client_contacts").update({ title: v || null }).eq("id", t.dataset.title), "Job title saved")) { const who = cs.find((x) => x.id === t.dataset.title); if (who) who.title = v || null; await load(); }
      return;
    }
    if (t.dataset.email) {
      const v = t.value.trim().toLowerCase();
      if (v && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) return st("That email doesn't look right.");
      const who = cs.find((x) => x.id === t.dataset.email);
      if (!(await run(sb.from("client_contacts").update({ email: v || null }).eq("id", t.dataset.email), "Email saved"))) return;
      if (who && who.has_access && v) await access(who.id, "enable");
      await load(); drawer(cl.id, "access");
    }
    if (t.dataset.member) { const [cid, sid] = t.dataset.member.split("|"); await run(t.checked ? sb.from("search_members").insert({ contact_id: cid, search_id: sid }) : sb.from("search_members").delete().eq("contact_id", cid).eq("search_id", sid)); await load(); }
    if (t.dataset.status) { await run(sb.from("searches").update({ status: t.value }).eq("id", t.dataset.status)); await load(); draw(); }
    if (t.dataset.stage) { await run(sb.from("searches").update({ stage: +t.value }).eq("id", t.dataset.stage)); await load(); draw(); }
    if (t.dataset.page) { const [sid, k] = t.dataset.page.split("|"); const s = searches.find((x) => x.id === sid); const pa = Object.assign({}, s.page_access, { [k]: t.checked }); if (await run(sb.from("searches").update({ page_access: pa }).eq("id", sid), t.checked ? "Page switched on" : "Page switched off")) s.page_access = pa; }
  });
}

window.addEventListener("hashchange", () => { view = viewFromHash(); draw(); window.scrollTo(0, 0); });
main.addEventListener("click", async (e) => {
  if (e.target.closest("[data-menu]")) { collapsed = !collapsed; try { localStorage.setItem(VIEW_KEY, collapsed ? "closed" : "open"); } catch (_) {} return draw(); }
  const t = e.target.closest("[data-tick]");
  if (t) { t.disabled = true; try { await Y.tickAction(c, t.dataset.tick, !t.classList.contains("on")); await load(); await draw(); } catch (err) { t.disabled = false; alert(err.message || err); } return; }
  const ns = e.target.closest("[data-newsearch]");
  if (ns) return Y.openEditor({ title: "New search room", help: "Creates the room with no client access. Fill it in, then switch pages on in Manage.",
    fields: [{ k: "client_id", label: "Client", type: "select", options: clients.map((x) => [x.id, x.name]) }, { k: "title", label: "Role title", type: "text" }, { k: "location", label: "Location (optional)", type: "text" }],
    value: { client_id: ns.dataset.newsearch || (clients.find((x) => x.id === view) || clients[0] || {}).id },
    onSave: async (v) => {
      if (!(v.title || "").trim()) throw new Error("Add a role title");
      const { data, error } = await sb.from("searches").insert({ client_id: v.client_id, title: v.title.trim(), location: (v.location || "").trim() || null, status: "live", stage: 0, pages: {}, page_access: {} }).select("id").single();
      if (error) throw error;
      location.href = roomUrl(data.id, "room");
    } });
  const m = e.target.closest("[data-manage]"); if (m) return drawer(m.dataset.manage, m.dataset.tab);
  // Demo account: show a prospect (copies their details onto the demo client), or add / edit one
  const du = e.target.closest("[data-duse]");
  if (du) {
    const d = demos.find((x) => x.id === du.dataset.duse), cl = clients.find((x) => x.is_demo); if (!d || !cl) return;
    du.disabled = true;
    const { error } = await sb.from("clients").update({ name: d.name, demo_short: d.short_name || d.name, owner_name: d.owner_name, offices: d.offices, logo_path: d.logo_path, brand_primary: d.brand_primary, brand_accent: d.brand_accent, brand_bg: null, demo_people: d.people || [] }).eq("id", cl.id);
    if (error) { du.disabled = false; return alert("Could not switch: " + error.message); }
    await load(); return draw();
  }
  const dpb = e.target.closest("[data-dprof]");
  if (dpb) {
    const d = demos.find((x) => x.id === dpb.dataset.dprof) || { people: [] };
    const SLOTS = [["hm", "Hiring manager"], ["people", "Head of people"], ["cfo", "Finance lead"], ["ceo", "Chief executive"]];
    const val = { name: d.name || "", short_name: d.short_name || "", owner_name: d.owner_name || "", offices: d.offices || "", logo_path: d.logo_path || "", brand_primary: d.brand_primary || "", brand_accent: d.brand_accent || "" };
    SLOTS.forEach(([k]) => { const p = (d.people || []).find((x) => x.k === k) || {}; val[k + "_n"] = p.n || ""; val[k + "_r"] = p.r || ""; val[k + "_photo"] = p.photo || ""; });
    const fields = [{ k: "name", label: "Company name", type: "text" }, { k: "short_name", label: "Short name used in sentences (e.g. Aurora)", type: "text" }, { k: "owner_name", label: "Owner or backer", type: "text" }, { k: "offices", label: "Office (e.g. London)", type: "text" },
      { k: "logo_path", label: "Logo web address (white or light version)", type: "text" }, { k: "brand_primary", label: "Main colour (#002552)", type: "text" }, { k: "brand_accent", label: "Accent colour (#2CD4C0)", type: "text" }];
    SLOTS.forEach(([k, l]) => fields.push({ k: k + "_n", label: l + ": name", type: "text" }, { k: k + "_r", label: l + ": job title", type: "text" }, { k: k + "_photo", label: l + ": photo web address (optional)", type: "text" }));
    return Y.openEditor({ title: d.id ? "Edit " + d.name : "New prospect", help: "Used only in the demo account. The search, candidates and figures stay the same examples.", fields, value: val,
      onSave: async (v) => {
        if (!(v.name || "").trim()) throw new Error("Add a company name");
        const hex = (x) => /^#[0-9a-f]{6}$/i.test((x || "").trim()) ? x.trim().toUpperCase() : null;
        const row = { name: v.name.trim(), short_name: (v.short_name || "").trim() || null, owner_name: (v.owner_name || "").trim() || null, offices: (v.offices || "").trim() || null, logo_path: (v.logo_path || "").trim() || null, brand_primary: hex(v.brand_primary), brand_accent: hex(v.brand_accent),
          people: SLOTS.map(([k]) => ({ k, n: (v[k + "_n"] || "").trim(), r: (v[k + "_r"] || "").trim(), photo: (v[k + "_photo"] || "").trim() })).filter((p) => p.n) };
        const r = d.id ? await sb.from("demo_profiles").update(row).eq("id", d.id) : await sb.from("demo_profiles").insert(row);
        if (r.error) throw r.error;
        const cl = clients.find((x) => x.is_demo);
        // Editing the prospect being shown updates the demo straight away
        if (d.id && cl && cl.name === d.name) await sb.from("clients").update({ name: row.name, demo_short: row.short_name || row.name, owner_name: row.owner_name, offices: row.offices, logo_path: row.logo_path, brand_primary: row.brand_primary, brand_accent: row.brand_accent, demo_people: row.people }).eq("id", cl.id);
        await load(); draw();
      } });
  }
  if (e.target.closest("[data-addclient]")) Y.openEditor({ title: "Add a client", fields: [{ k: "name", label: "Company name", type: "text" }, { k: "owner_name", label: "Owner or backer", type: "text" }, { k: "brand_primary", label: "Main colour (#0F4A5E)", type: "text" }, { k: "brand_accent", label: "Accent colour (#DB6F2A)", type: "text" }], value: {}, onSave: async (v) => {
    if (!(v.name || "").trim()) throw new Error("Add a company name");
    const hex = (x) => /^#[0-9a-f]{6}$/i.test((x || "").trim()) ? x.trim().toUpperCase() : null;
    const { error } = await sb.from("clients").insert({ name: v.name.trim(), owner_name: (v.owner_name || "").trim() || null, brand_primary: hex(v.brand_primary), brand_accent: hex(v.brand_accent) }); if (error) throw error; await load(); draw();
  } });
});

// Board: drag a live search to another stage
main.addEventListener("dragstart", (e) => { const d = e.target.closest("[data-drag]"); if (!d) return; e.dataTransfer.setData("text/plain", d.dataset.drag); d.classList.add("dragging"); });
main.addEventListener("dragend", (e) => { const d = e.target.closest("[data-drag]"); if (d) d.classList.remove("dragging"); main.querySelectorAll(".bd-col.over").forEach((x) => x.classList.remove("over")); });
main.addEventListener("dragover", (e) => { const col = e.target.closest("[data-drop]"); if (!col) return; e.preventDefault(); main.querySelectorAll(".bd-col.over").forEach((x) => x !== col && x.classList.remove("over")); col.classList.add("over"); });
main.addEventListener("drop", async (e) => {
  const col = e.target.closest("[data-drop]"); if (!col) return; e.preventDefault();
  const id = e.dataTransfer.getData("text/plain"); const s = searches.find((x) => x.id === id); const stage = +col.dataset.drop;
  if (!s || (s.stage || 0) === stage) return draw();
  const { error } = await sb.from("searches").update({ stage }).eq("id", id);
  if (error) { alert("Could not move it: " + error.message); return draw(); }
  s.stage = stage; draw();
});
await load();
await draw();
})();
