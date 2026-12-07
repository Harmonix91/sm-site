(async () => {
const { sb, esc, $, fmtDate, ROOT } = window.YS;
const Y = window.YS2;
const c = await Y.context(); if (!c) return;
const main = $("main");
await Y.shell(c, { crumb: "Your Search · <b>Admin</b>" });
if (!c.isStaff) { main.innerHTML = `<div class="locked"><h1>Admin is for Sonder &amp; Metric</h1><a class="b" href="${ROOT}client/">Go to your searches</a></div>`; return; }

const STG = ["Identify", "Attract", "Assess", "Appoint"];
const PAGES = [["brief", "The Brief"], ["process", "The Process"], ["candidate", "Candidate Briefing"], ["market", "Market Intelligence"], ["shortlist", "Shortlist"], ["interviews", "Client Interviews"], ["agreement", "Our agreement (company admins only)"]];
const BG = [["#FFFFFF", "White"], ["#F7F5F0", "Warm white"], ["#F3F5F6", "Cool grey"], ["#F5F0DC", "Bone"]];
let clients = [], searches = [], contacts = [], members = [], recent = [], acts = [], seen = [], updates = [], confs = [], decs = [];

async function load() {
  const [a, b, d, e, f, g, h, i, j, k] = await Promise.all([
    sb.from("clients").select("*").order("name"),
    sb.from("searches").select("id,client_id,title,status,stage,page_access,updated_at,pages").order("created_at", { ascending: false }),
    sb.from("client_contacts").select("*").order("sort"),
    sb.from("search_members").select("*"),
    sb.from("comments").select("id,search_id,page,candidate_id,author,author_name,body,created_at").order("created_at", { ascending: false }).limit(40),
    sb.from("search_actions").select("id,search_id,action,side,owner,status,due_on"),
    sb.from("last_seen").select("user_id,search_id,seen_at"),
    sb.from("search_updates").select("search_id,sent_at").order("sent_at", { ascending: false }),
    sb.from("brief_confirmations").select("search_id,name,confirmed_at"),
    sb.from("decisions").select("candidate_id,user_id,search_id,decision,updated_at")
  ]);
  clients = a.data || []; searches = b.data || []; contacts = d.data || []; members = e.data || []; recent = f.data || [];
  acts = g.data || []; seen = h.data || []; updates = i.data || []; confs = j.data || []; decs = k.data || [];
}

async function draw() {
  const staff = await Y.staffIds();
  const week = Date.now() - 7 * 864e5;
  const waiting = recent.filter((m) => !staff.has(m.author) && new Date(m.created_at) > week).length;
  const live = searches.filter((s) => s.status === "live").length;
  const sName = Object.fromEntries(searches.map((s) => [s.id, s.title]));
  // ----- Agency dashboard: what needs you, then every live search at a glance -----
  const ago = (d) => { const h = (Date.now() - new Date(d)) / 36e5; return h < 1 ? "just now" : h < 24 ? Math.round(h) + "h ago" : Math.round(h / 24) + (Math.round(h / 24) === 1 ? " day ago" : " days ago"); };
  const days = (d) => Math.floor((Date.now() - new Date(d)) / 864e5);
  const cName = (id) => (clients.find((x) => x.id === id) || {}).name || "";
  const userName = (uid) => (contacts.find((x) => x.user_id === uid) || {}).full_name || "Someone";
  const liveS = searches.filter((s) => s.status === "live");
  const PAGE_URL = { room: "", brief: "brief/", process: "process/", market: "market/", shortlist: "shortlist/", agreement: "agreement/" };
  const link = (s, page) => `${ROOT}role/${PAGE_URL[page] || ""}?id=${esc(s)}&preview=0`;
  const DEC = { interview: "Interview", hold: "Hold", no: "Not for us" };

  // Needs you: client comments with no reply from us since, client decisions, unconfirmed briefs, our overdue actions, quiet searches
  const needs = [];
  const threads = {};
  recent.slice().reverse().forEach((m) => { const k = m.search_id + "|" + m.page + "|" + (m.candidate_id || ""); threads[k] = m; });
  Object.values(threads).filter((m) => !staff.has(m.author)).forEach((m) => needs.push({ t: new Date(m.created_at), dot: "acc", html: `<b>${esc(m.author_name)}</b> commented on ${esc((PAGE_URL[m.page] !== undefined ? { room: "the search room", brief: "The Brief", process: "The Process", market: "Market Intelligence", shortlist: "the Shortlist", agreement: "Our Agreement" }[m.page] : m.page))}`, sub: `“${esc(m.body.length > 90 ? m.body.slice(0, 90) + "…" : m.body)}” · ${esc(cName((searches.find((s) => s.id === m.search_id) || {}).client_id))} · ${ago(m.created_at)}`, cta: "Reply", href: link(m.search_id, m.page) }));
  // Shortlist decisions in the last 7 days: one line per search, not one per click
  liveS.forEach((s) => { const ds = decs.filter((d) => d.search_id === s.id && d.decision && !staff.has(d.user_id) && d.updated_at && days(d.updated_at) <= 7); if (!ds.length) return;
    const by = {}; ds.forEach((d) => { const n = userName(d.user_id).split(" ")[0]; by[n] = (by[n] || 0) + 1; });
    const latest = ds.map((d) => new Date(d.updated_at)).sort((x, y) => y - x)[0];
    needs.push({ t: latest, dot: "brand", html: `<b>${ds.length} shortlist decision${ds.length > 1 ? "s" : ""}</b> from ${esc(cName(s.client_id))}`, sub: `${Object.entries(by).map(([n, k]) => `${esc(n)} ${k}`).join(", ")} · latest ${ago(latest)}`, cta: "See shortlist", href: link(s.id, "shortlist") }); });
  liveS.filter((s) => (s.page_access || {}).brief && !confs.some((x) => x.search_id === s.id)).forEach((s) => needs.push({ t: new Date(0), dot: "", html: `Brief not confirmed by ${esc(cName(s.client_id))} yet`, sub: esc(s.title), cta: "Open the brief", href: link(s.id, "brief") }));
  acts.filter((a) => a.side !== "client" && a.status !== "Done" && a.due_on && days(a.due_on) > 0).forEach((a) => needs.push({ t: new Date(a.due_on), dot: "bad", html: `Overdue: ${esc(a.action)}`, sub: `Ours · due ${esc(fmtDate(a.due_on))}`, cta: "Actions", href: link(a.search_id, "process") }));
  liveS.forEach((s) => { const u = updates.find((x) => x.search_id === s.id); const d = u ? days(u.sent_at) : null; if (d === null || d >= 7) needs.push({ t: new Date(0), dot: "", html: `No update sent to ${esc(cName(s.client_id))} ${d === null ? "yet" : "for " + d + " days"}`, sub: esc(s.title), cta: "Update", href: link(s.id, "room") }); });
  needs.sort((x, y) => y.t - x.t);

  const waitingOn = acts.filter((a) => a.side === "client" && a.status !== "Done");
  const row = (s) => {
    const cl = clients.find((x) => x.id === s.client_id) || {};
    const visits = seen.filter((v) => v.search_id === s.id && !staff.has(v.user_id)).sort((x, y) => new Date(y.seen_at) - new Date(x.seen_at));
    const v = visits[0];
    const u = updates.find((x) => x.search_id === s.id);
    const conf = confs.filter((x) => x.search_id === s.id).sort((x, y) => new Date(y.confirmed_at) - new Date(x.confirmed_at))[0];
    const theirs = acts.filter((a) => a.search_id === s.id && a.side === "client" && a.status !== "Done").length;
    const ours = acts.filter((a) => a.search_id === s.id && a.side !== "client" && a.status !== "Done").length;
    return `<div class="dash-row">
      <span class="mono" style="width:38px;height:38px;background:${esc(cl.brand_primary || "#0F4A5E")}">${esc(Y.initials(cl.name || ""))}</span>
      <div style="min-width:0"><a class="dash-t" href="${link(s.id, "room")}">${esc(s.title)}</a><div class="small muted">${esc(cl.name || "")} · ${esc(STG[s.stage || 0])}</div><span class="dash-stg">${STG.map((_, i) => `<i class="${i < s.stage ? "done" : i === s.stage ? "on" : ""}"></i>`).join("")}</span></div>
      <div><div class="dash-k">Brief</div><div class="dash-v">${conf ? `<span style="color:var(--ok)">✓ ${esc(fmtDate(conf.confirmed_at))}</span>` : "Not confirmed"}</div></div>
      <div><div class="dash-k">Last client visit</div><div class="dash-v">${v ? `${esc(userName(v.user_id).split(" ")[0])}, ${ago(v.seen_at)}` : "Not yet"}</div></div>
      <div><div class="dash-k">Last update</div><div class="dash-v">${u ? ago(u.sent_at) : "None sent"}</div></div>
      <div><div class="dash-k">Open actions</div><div class="dash-v">${esc((cl.name || "Client").split(" ")[0])} ${theirs} · Us ${ours}</div></div>
      <div class="dash-go"><a class="b sm" href="${link(s.id, "room")}">Open</a><a class="b sm" href="${ROOT}role/?id=${esc(s.id)}&preview=1">View as client</a></div>
    </div>`;
  };
  const hour = new Date().getHours();
  main.innerHTML = `
  ${Y.hero(c, { img: "/your-search/img/process.jpg", kick: `Your Search · ${esc(new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }))}`, title: `Good ${hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}, ${esc((c.name || "").split(" ")[0])}`, body: `<p class="sub">${needs.length ? needs.length + (needs.length === 1 ? " thing needs" : " things need") + " you." : "Nothing needs you right now."}</p>`, acts: `<button type="button" class="b confirm" data-addclient>+ Add client</button>` })}
  <div class="cols" style="grid-template-columns:minmax(0,2fr) minmax(0,1fr)">
    <section class="card need"><div class="hd"><h2>Needs you</h2><span class="small muted">${needs.length}</span></div>
      <div>${needs.map((n) => `<a class="dash-need" href="${n.href}"><i class="dash-dot ${n.dot}"></i><div style="min-width:0"><div class="dash-nt">${n.html}</div><div class="small muted dash-ns">${n.sub}</div></div><span class="dash-cta">${esc(n.cta)} →</span></a>`).join("") || `<p class="muted small">All clear.</p>`}</div></section>
    <section class="card"><div class="hd"><h2>Waiting on clients</h2><span class="small muted">${waitingOn.length}</span></div>
      <div>${waitingOn.map((a) => Y.actionRow({ isStaff: true, preview: false, client: clients.find((x) => x.id === (searches.find((s) => s.id === a.search_id) || {}).client_id), user: c.user }, a, {})).join("") || `<p class="muted small">Nothing outstanding.</p>`}</div></section>
  </div>
  <section class="card"><div class="hd"><h2>Live searches</h2><span class="small muted">${liveS.length}</span></div>
    <div>${liveS.map(row).join("") || `<p class="muted small">No live searches.</p>`}</div></section>
  <section class="card"><div class="hd"><h2>Clients</h2></div>
    <div class="dash-clients">${clients.map((cl) => { const people = contacts.filter((x) => x.client_id === cl.id); const on = people.filter((x) => x.has_access).length; const req = searches.filter((s) => s.client_id === cl.id && s.status === "requested").length; return `<div class="dash-client"><span class="mono" style="width:34px;height:34px;background:${esc(cl.brand_primary || "#0F4A5E")}">${esc(Y.initials(cl.name))}</span><div style="flex:1;min-width:0"><b style="font-size:14px">${esc(cl.name)}</b><div class="small muted">${on} of ${people.length} with access${req ? ` · ${req} new request${req > 1 ? "s" : ""}` : ""}</div></div><a class="b sm" href="${ROOT}client/?c=${esc(cl.id)}&preview=0">Open</a><button type="button" class="b sm" data-manage="${esc(cl.id)}">Manage</button></div>`; }).join("")}</div></section>`;
}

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
    body = `<p class="small muted">Company admins see every search for ${esc(cl.name)}, and the agreement. Hiring team members only see the searches ticked for them. After adding someone, invite their email address in Supabase (Authentication, Invite user) so they can sign in.</p>
    ${cs.map((x) => `<div class="inner" style="display:grid;gap:10px"><div style="display:flex;gap:10px;align-items:center"><span class="av">${esc(Y.initials(x.full_name))}</span><div style="flex:1;min-width:0"><b>${esc(x.full_name)}</b><div class="small muted">${esc([x.title, x.email].filter(Boolean).join(" · "))}${x.user_id ? " · signed up" : " · not signed up yet"}</div></div>
      <select class="in-text" style="width:auto;padding:6px 8px" data-role="${esc(x.id)}"><option value="admin" ${x.role === "admin" ? "selected" : ""}>Company admin</option><option value="hiring" ${x.role === "hiring" ? "selected" : ""}>Hiring team</option></select>
      <label class="small" style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-access="${esc(x.id)}" ${x.has_access ? "checked" : ""}>Access on</label>
      <button type="button" class="b sm" data-remove="${esc(x.id)}">Remove</button></div>
      <div class="rm-confirm" data-rmbox="${esc(x.id)}" hidden><span>Remove ${esc(x.full_name)} from ${esc(cl.name)}? They will lose access to every search. Their past comments and decisions stay.</span><span style="display:flex;gap:6px"><button type="button" class="b sm" data-rmno="${esc(x.id)}">Cancel</button><button type="button" class="b sm danger" data-rmyes="${esc(x.id)}">Remove</button></span></div>
      ${x.role === "hiring" ? `<div class="small" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><span class="muted">Sees:</span>${ss.map((s) => `<label style="display:flex;gap:5px;align-items:center"><input type="checkbox" data-member="${esc(x.id)}|${esc(s.id)}" ${members.some((m) => m.contact_id === x.id && m.search_id === s.id) ? "checked" : ""}>${esc(s.title)}</label>`).join("") || "no searches yet"}</div>` : ""}</div>`).join("")}
    <div class="inner" style="display:grid;gap:8px;background:#FAFBFB"><b>Add a person</b><div class="g2"><label class="f">Name<input id="np-name"></label><label class="f">Email<input id="np-email" type="email"></label><label class="f">Job title<input id="np-title"></label><label class="f">Role<select id="np-role"><option value="hiring">Hiring team</option><option value="admin">Company admin</option></select></label></div><button type="button" class="b pri" data-addperson style="justify-self:start">Add person</button></div>`;
  } else if (tab === "searches") {
    body = ss.map((s) => `<div class="inner" style="display:grid;gap:10px"><div style="display:flex;justify-content:space-between;gap:12px"><b>${esc(s.title)}</b><a class="small" style="font-weight:600" href="${ROOT}role/?id=${esc(s.id)}">Open room</a></div>
      <div class="g2"><label class="f">Status<select data-status="${esc(s.id)}">${[["requested", "Requested"], ["live", "Live"], ["closed", "Closed"]].map(([v, l]) => `<option value="${v}" ${s.status === v ? "selected" : ""}>${l}</option>`).join("")}</select></label><label class="f">Stage shown to the client<select data-stage="${esc(s.id)}">${STG.map((t, i) => `<option value="${i}" ${s.stage === i ? "selected" : ""}>${i + 1} · ${t}</option>`).join("")}</select></label></div>
      <div class="small" style="font-weight:600">Pages the client can open <span class="muted" style="font-weight:400">· off pages show greyed out with a lock</span></div>
      <div class="g2" style="gap:6px">${PAGES.map(([k, l]) => `<label class="inner" style="display:flex;gap:8px;align-items:center;padding:8px 10px;font-size:12.5px"><input type="checkbox" data-page="${esc(s.id)}|${k}" ${s.page_access && s.page_access[k] ? "checked" : ""}>${esc(l)}</label>`).join("")}</div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button type="button" class="edit" data-template="${esc(s.id)}">Fill from the template</button><span class="small muted">${s.pages && Object.keys(s.pages).length ? "Has content. Filling replaces it." : "Empty: fill it to start."}</span></div></div>`).join("") || `<p class="muted">No searches yet. Clients can request one from their page.</p>`;
  } else {
    body = `<div style="display:flex;gap:12px;align-items:center"><button type="button" class="b" data-logo>${cl.logo_path ? "Replace logo" : "Upload logo"}</button><span class="small muted">White or light version, PNG or SVG on a transparent background. It sits on the brand colour.</span></div>
      <div class="g3"><label class="f">Main colour<input id="br-p" value="${esc(cl.brand_primary || "")}" placeholder="#0F4A5E"></label><label class="f">Accent colour<input id="br-a" value="${esc(cl.brand_accent || "")}" placeholder="#DB6F2A"></label><label class="f">Background<input id="br-b" value="${esc(cl.brand_bg || "")}" placeholder="#F7F5F0"></label></div>
      <div style="display:flex;gap:10px;align-items:center"><span class="small muted">Background presets</span>${BG.map(([h, l]) => `<button type="button" data-bg="${h}" title="${l}" aria-label="${l}" style="width:32px;height:32px;border-radius:50%;cursor:pointer;background:${h};border:2px solid ${cl.brand_bg === h ? "#0F4A5E" : "#C9D6DB"}"></button>`).join("")}</div>
      <label class="f">Owner or backer<input id="br-o" value="${esc(cl.owner_name || "")}"></label><label class="f">Offices<input id="br-off" value="${esc(cl.offices || "")}"></label>
      <button type="button" class="b pri" data-savebrand style="justify-self:start">Save</button><p class="small muted">Colours are checked for readability on every page automatically.</p>`;
  }
  p.innerHTML = `<div class="ph"><span class="mono" style="width:44px;height:44px;background:${esc(cl.brand_primary || "#0F4A5E")}">${esc(Y.initials(cl.name))}</span><div style="flex:1"><div style="font-size:19px;font-weight:600">${esc(cl.name)}</div><div class="small muted">${esc(cl.owner_name || "")}</div></div><button type="button" class="x" aria-label="Close">×</button></div>
    <div style="padding:10px 22px 0"><div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button type="button" role="tab" data-t="${k}" aria-selected="${k === tab}">${l}</button>`).join("")}</div></div>
    <div class="pb">${body}<div class="small muted" data-st></div></div>`;
  document.body.append(scrim, p);
  const close = () => { scrim.remove(); p.remove(); };
  scrim.addEventListener("click", close);
  const st = (t) => { p.querySelector("[data-st]").textContent = t; };
  const run = async (q, msg) => { const { error } = await q; if (error) { st("Could not save: " + error.message); return false; } st(msg || "Saved"); return true; };
  p.addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.classList.contains("x")) return close();
    if (b.dataset.t) return drawer(cl.id, b.dataset.t);
    if (b.dataset.remove) { const box = p.querySelector(`[data-rmbox="${b.dataset.remove}"]`); if (box) box.hidden = false; return; }
    if (b.dataset.rmno) { const box = p.querySelector(`[data-rmbox="${b.dataset.rmno}"]`); if (box) box.hidden = true; return; }
    if (b.dataset.rmyes) {
      const who = cs.find((x) => x.id === b.dataset.rmyes);
      b.disabled = true;
      if (await run(sb.from("client_contacts").delete().eq("id", b.dataset.rmyes), (who ? who.full_name : "They") + " has been removed.")) { await load(); drawer(cl.id, "access"); }
      else b.disabled = false;
      return;
    }
    if (b.hasAttribute("data-addperson")) {
      const name = $("np-name").value.trim(), email = $("np-email").value.trim().toLowerCase();
      if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return st("Add a name and a valid email.");
      if (await run(sb.from("client_contacts").insert({ client_id: cl.id, full_name: name, email, title: $("np-title").value.trim() || null, role: $("np-role").value, has_access: true, sort: cs.length + 1 }), "Added. Now invite " + email + " in Supabase so they can sign in.")) { await load(); drawer(cl.id, "access"); }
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
    if (b.dataset.bg) { $("br-b").value = b.dataset.bg; }
    if (b.hasAttribute("data-logo")) { const f = await Y.pickFile("image/png,image/svg+xml,image/jpeg"); if (!f) return; const path = `${cl.id}/logo-${Date.now()}-${f.name.replace(/[^A-Za-z0-9._-]+/g, "-")}`; const { error } = await sb.storage.from("client-files").upload(path, f); if (error) return st("Upload failed: " + error.message); if (await run(sb.from("clients").update({ logo_path: path }).eq("id", cl.id), "Logo saved")) { await load(); } }
    if (b.hasAttribute("data-savebrand")) {
      const hex = (v) => (v = v.trim()) === "" ? null : /^#[0-9a-f]{6}$/i.test(v) ? v.toUpperCase() : undefined;
      const bp = hex($("br-p").value), ba = hex($("br-a").value), bb = hex($("br-b").value);
      if ([bp, ba, bb].includes(undefined)) return st("Colours need to look like #0F4A5E.");
      if (await run(sb.from("clients").update({ brand_primary: bp, brand_accent: ba, brand_bg: bb, owner_name: $("br-o").value.trim() || null, offices: $("br-off").value.trim() || null }).eq("id", cl.id))) { await load(); draw(); }
    }
  });
  p.addEventListener("change", async (e) => {
    const t = e.target;
    if (t.dataset.role) { if (await run(sb.from("client_contacts").update({ role: t.value }).eq("id", t.dataset.role))) { await load(); drawer(cl.id, "access"); } }
    if (t.dataset.access) await run(sb.from("client_contacts").update({ has_access: t.checked }).eq("id", t.dataset.access));
    if (t.dataset.member) { const [cid, sid] = t.dataset.member.split("|"); await run(t.checked ? sb.from("search_members").insert({ contact_id: cid, search_id: sid }) : sb.from("search_members").delete().eq("contact_id", cid).eq("search_id", sid)); await load(); }
    if (t.dataset.status) { await run(sb.from("searches").update({ status: t.value }).eq("id", t.dataset.status)); await load(); draw(); }
    if (t.dataset.stage) { await run(sb.from("searches").update({ stage: +t.value }).eq("id", t.dataset.stage)); await load(); draw(); }
    if (t.dataset.page) { const [sid, k] = t.dataset.page.split("|"); const s = searches.find((x) => x.id === sid); const pa = Object.assign({}, s.page_access, { [k]: t.checked }); if (await run(sb.from("searches").update({ page_access: pa }).eq("id", sid), t.checked ? "Page switched on" : "Page switched off")) s.page_access = pa; }
  });
}

main.addEventListener("click", async (e) => {
  const t = e.target.closest("[data-tick]");
  if (t) { t.disabled = true; try { await Y.tickAction(c, t.dataset.tick, !t.classList.contains("on")); await load(); await draw(); } catch (err) { t.disabled = false; alert(err.message || err); } return; }
  const m = e.target.closest("[data-manage]"); if (m) return drawer(m.dataset.manage);
  if (e.target.closest("[data-addclient]")) Y.openEditor({ title: "Add a client", fields: [{ k: "name", label: "Company name", type: "text" }, { k: "owner_name", label: "Owner or backer", type: "text" }, { k: "brand_primary", label: "Main colour (#0F4A5E)", type: "text" }, { k: "brand_accent", label: "Accent colour (#DB6F2A)", type: "text" }], value: {}, onSave: async (v) => {
    if (!(v.name || "").trim()) throw new Error("Add a company name");
    const hex = (x) => /^#[0-9a-f]{6}$/i.test((x || "").trim()) ? x.trim().toUpperCase() : null;
    const { error } = await sb.from("clients").insert({ name: v.name.trim(), owner_name: (v.owner_name || "").trim() || null, brand_primary: hex(v.brand_primary), brand_accent: hex(v.brand_accent) }); if (error) throw error; await load(); draw();
  } });
});

await load();
await draw();
})();
