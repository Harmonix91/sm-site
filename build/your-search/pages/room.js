(async () => {
const { sb, esc, $, ROOT } = window.YS;
const Y = window.YS2;
const c = await Y.context({ search: true }); if (!c) return;
const main = $("main");
if (c.error) { await Y.shell(c, { back: { href: ROOT + "client/", label: "All searches" }, crumb: "Search room" }); return Y.showError(c.error); }
document.title = c.search.title + " | Search room";

const TILES = [
  ["brief", "The brief", "brief", "The role, the package and how we assess.", "Read the brief"],
  ["process", "The process", "process", "How the search runs, and the key dates.", "See the plan"],
  ["candidate", "Candidate briefing", null, "What candidates see about you and the role.", "Preview"],
  ["market", "Market intelligence", "market", "Who we mapped, what they earn, how they see you.", "Explore"],
  ["shortlist", "Shortlist", "shortlist", "Who we recommend, and your decisions.", "Open shortlist"],
  ["interviews", "Client interviews", null, "Your feedback, through to offer.", "Open"]
];
// Default tile pictures for every search. A picture set in a search's edit view replaces these.
const DEFAULT_IMG = { brief: "/your-search/img/brief.jpg", process: "/your-search/img/process.jpg", candidate: "/your-search/img/candidate.jpg", market: "/your-search/img/market.jpg", shortlist: "/your-search/img/shortlist.jpg", interviews: "/your-search/img/interviews.jpg" };
const LOCK_NOTE = { brief: "Opens after the briefing", process: "Opens after the briefing", candidate: "Opens before approaches", market: "Opens as the market is mapped", shortlist: "Opens when the shortlist is ready", interviews: "Opens when interviews are booked" };
const STAGE_NAMES = ["Identify", "Attract", "Assess", "Appoint"];

async function draw() {
  const P = c.pages.room || {};
  const tilesCfg = P.tiles || {};
  const sid = c.search.id;
  const [{ data: seenRow }, { data: comments }, { data: cands }, { data: decs }] = await Promise.all([
    sb.from("last_seen").select("seen_at").eq("user_id", c.user.id).eq("search_id", sid).maybeSingle(),
    sb.from("comments").select("id, page, anchor, candidate_id, author, author_name, body, created_at").eq("search_id", sid).order("created_at", { ascending: false }).limit(40),
    sb.from("search_candidates").select("id, full_name, created_at").eq("search_id", sid),
    sb.from("decisions").select("candidate_id, user_id, decision").eq("search_id", sid)
  ]);
  const seen = seenRow ? new Date(seenRow.seen_at) : null;
  const ids = await Y.staffIds();
  const candName = Object.fromEntries((cands || []).map((x) => [x.id, x.full_name]));
  const PAGE_LABEL = { room: "Search room", brief: "The brief", process: "The process", market: "Market intelligence", shortlist: "Shortlist", agreement: "Our agreement", candidate: "Candidate briefing", interviews: "Client interviews" };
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
  const stages = (P.stages || STAGE_NAMES).map((l, i) => `<div><div style="height:6px;border-radius:3px;background:${i < now ? "#fff" : i === now ? "var(--accent-on-brand)" : "rgba(255,255,255,.25)"}"></div><div style="font-size:12px;margin-top:8px;font-weight:${i === now ? 600 : 400};opacity:${i <= now ? 1 : .7}">${i === now ? "Now · " : ""}${esc(l)}</div></div>`).join("");

  const tiles = TILES.map(([k, title, sub, desc, cta]) => {
    const cfg = tilesCfg[k] || {};
    const built = !!sub;
    const open = Y.pageOpen(c, k) && built;
    const href = open ? Y.searchUrl(c, sub) : null;
    const note = !built ? "Page coming soon" : LOCK_NOTE[k];
    const pic = cfg.image || DEFAULT_IMG[k];
    const img = pic ? `<div class="img" style="background-image:url('${esc(pic)}')"></div>` : `<div class="img" role="img" aria-label="Image to be chosen">${Y.ICON.img}</div>`;
    const staffOff = c.isStaff && !c.preview && c.search.page_access && !c.search.page_access[k];
    const inner = `${img}<div class="tb"><div class="tt"><b>${esc(title)}</b></div><p style="font-size:13px;color:var(--soft)">${esc(cfg.desc || desc)}</p></div>`;
    const lockChip = !open ? `<span class="chip lock" title="${esc(note)}" aria-label="${esc(note)}" style="background:#fff;color:var(--soft);border-color:var(--line2)">${Y.ICON.lock}</span>` : staffOff ? `<span class="chip lock acc">Hidden from the client</span>` : "";
    return open ? `<a class="tile" href="${esc(href)}">${lockChip}${inner}</a>` : `<div class="tile off" aria-disabled="true">${lockChip}${inner}</div>`;
  }).join("");

  const agreement = c.isAdmin && Y.pageOpen(c, "agreement") ? `<a class="tile" href="${esc(Y.searchUrl(c, "agreement"))}" style="flex-direction:row;align-items:center;gap:16px;padding:16px 20px">
    <span style="width:44px;height:44px;border-radius:12px;background:color-mix(in srgb,var(--brand) 10%,#fff);color:var(--brand-ink);display:flex;align-items:center;justify-content:center;flex:none">${Y.ICON.lock}</span>
    <span style="flex:1;min-width:0"><b style="font-size:16px">Our agreement</b></span>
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
  <section class="band" style="align-items:end">
    <div><h1>${esc(c.search.title)}</h1></div>
    <div><div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px">${stages}</div>
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px">${Y.editBtn(c, "room", "Edit tiles")}${Y.editBtn(c, "access", "Pages the client can open")}</div></div>
  </section>
  ${seen && news.length ? `<section class="card" style="grid-template-columns:auto minmax(0,1fr);align-items:center;gap:18px;padding:16px 20px">
    <div style="font-size:15px;font-weight:600">What’s new</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap">${newsHtml}</div>
  </section>` : ""}
  <div class="tiles">${tiles}</div>
  ${agreement}
  ${inbox ? `<section class="card"><div class="hd"><h2 style="font-size:15px">Conversation</h2>${unreadN ? `<span class="small"><b style="color:var(--accent-ink)">${unreadN} unread</b></span>` : ""}</div><div>${inbox}</div></section>` : ""}`;

  // Staff editing
  const tileFields = [];
  TILES.forEach(([k, title]) => { tileFields.push({ k: "tiles." + k + ".desc", label: title + ": one-line description", type: "text" }, { k: "tiles." + k + ".image", label: title + ": image address (leave blank for the default picture)", type: "text" }); });
  Y.editPages(c, "room", "Search room tiles", "room", tileFields, draw);
  Y.onEdit("access", () => Y.openEditor({
    title: "Pages the client can open", help: "Pages switched off show greyed out with a lock. The agreement is only ever shown to company admins.",
    fields: [["brief", "The brief"], ["process", "The process"], ["candidate", "Candidate briefing"], ["market", "Market intelligence"], ["shortlist", "Shortlist"], ["interviews", "Client interviews"], ["agreement", "Our agreement"]].map(([k, l]) => ({ k, label: l, type: "bool" })).concat([{ k: "_stage", label: "Stage shown in the heading", type: "select", options: [["0", "1 · Identify"], ["1", "2 · Attract"], ["2", "3 · Assess"], ["3", "4 · Appoint"]] }]),
    value: Object.assign({}, c.search.page_access, { _stage: String(c.search.stage || 0) }),
    onSave: async (v) => { const st = parseInt(v._stage, 10) || 0; delete v._stage; const { error } = await sb.from("searches").update({ page_access: v, stage: st }).eq("id", c.search.id); if (error) throw error; c.search.page_access = v; c.search.stage = st; draw(); }
  }));
  return seen;
}

await Y.shell(c, { back: { href: ROOT + "client/", label: "All searches" }, crumb: `${esc(c.client.name)} · <b>Search room</b>` });
await draw();
Y.markSeen(c);
})();
