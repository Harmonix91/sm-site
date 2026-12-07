(async () => {
const { sb, esc, $, qs, fmtDate, applyBrand, logoUrl, ROOT } = window.YS;
const Y = window.YS2;
const c = await Y.context(); if (!c) return;
if (c.isStaff && !qs("c")) { location.replace(ROOT + "admin/"); return; }
const main = $("main");
const { data: clients } = await sb.from("clients").select("*").order("name");
const list = clients || [];
const client = list.find((x) => x.id === qs("c")) || (c.contacts[0] && list.find((x) => x.id === c.contacts[0].client_id)) || list[0];
if (!client) { await Y.shell(c, { crumb: "Your Search" }); main.innerHTML = `<div class="locked"><h1>No searches yet</h1><p class="muted">Your login is not linked to a company yet. Email josh@sonderandmetric.com and we will sort it.</p></div>`; return; }
c.client = client; applyBrand(client);
if (client.brand_bg) document.documentElement.style.setProperty("--bg", client.brand_bg);
document.title = client.name + " | Your Search";
await Y.shell(c, { back: c.isStaff ? { href: ROOT + "admin/", label: "All clients" } : null, crumb: `<b>${esc(client.name)}</b>` });

const [{ data: searches }, { data: contacts }, { data: staff }, logo] = await Promise.all([
  sb.from("searches").select("id,title,department,location,status,stage,started_on,updated_at,outcome,created_at,pages,page_access").eq("client_id", client.id).order("created_at", { ascending: false }),
  sb.from("client_contacts").select("full_name,title,role,has_access,sort").eq("client_id", client.id).order("sort"),
  sb.from("staff").select("full_name,title,email,phone,sort").order("sort"),
  logoUrl(client)
]);
const S = searches || [];
const me = c.contacts.find((x) => x.client_id === client.id);
const STG = ["Identify", "Attract", "Assess", "Appoint"];
const live = S.filter((s) => s.status === "live"), req = S.filter((s) => s.status === "requested"), closed = S.filter((s) => s.status === "closed");
// Open actions for the client, per search, so each tile can say what is waiting on them
const { data: acts } = live.length ? await sb.from("search_actions").select("search_id, side, status").in("search_id", live.map((s) => s.id)) : { data: [] };
const need = {}; (acts || []).forEach((a) => { if (a.side === "client" && a.status !== "Done") need[a.search_id] = (need[a.search_id] || 0) + 1; });
const imgOf = (s) => ((((s.pages || {}).room || {}).tiles || {}).room || {}).image || Y.DEFAULT_IMG.room;
const stageBar = (s) => `<div class="cl-stg">${STG.map((t, i) => `<div class="${i < s.stage ? "done" : i === s.stage ? "on" : ""}">${i === s.stage ? "Now · " : ""}${t}</div>`).join("")}</div>`;
const needChip = (s) => need[s.id] ? `<span class="cl-need">${need[s.id]} needed from you</span>` : "";
const liveTile = (s) => `<a class="tile cl-tile" href="${ROOT}role/?id=${esc(s.id)}">${needChip(s)}<div class="img" style="background-image:url('${esc(imgOf(s))}')"></div>
  <div class="tb">${s.department ? `<div class="cl-k">${esc(s.department)}</div>` : ""}<b class="cl-t">${esc(s.title)}</b>${s.location ? `<p class="small">${esc(s.location)}</p>` : ""}${stageBar(s)}</div></a>`;
const reqTile = (s) => `<div class="cl-req"><span class="chip brand">Awaiting briefing</span><b class="cl-t">${esc(s.title)}</b><p class="small muted">Requested ${esc(fmtDate(s.created_at))}. We will be in touch to book a briefing call.</p></div>`;
const team = `<section class="card"><div class="hd"><h2>Your team</h2></div><div class="cl-people">${(contacts || []).filter((x) => x.has_access).map((x) => `<div style="display:flex;gap:10px;align-items:center"><span class="av">${esc(Y.initials(x.full_name))}</span><div><b style="font-size:13.5px">${esc(x.full_name)}</b><div class="small muted">${esc([x.title, x.role === "admin" ? "Company admin" : "Hiring team"].filter(Boolean).join(" · "))}</div></div></div>`).join("") || `<p class="muted small">Nobody has a login yet.</p>`}</div>
  ${!me || me.role === "admin" ? `<a class="b sm" style="justify-self:start" href="mailto:josh@sonderandmetric.com?subject=${encodeURIComponent("Your Search login for a colleague")}&body=${encodeURIComponent("Name:\nEmail:\nCompany admin or hiring team:\nWhich searches they should see:")}">Request a login for a colleague</a>` : ""}</section>`;
const us = `<section class="card"><div class="hd"><h2>Sonder &amp; Metric</h2></div><div class="cl-people">${(staff && staff.length ? staff : [{ full_name: "Josh Foulkes", title: "Founder", email: "josh@sonderandmetric.com" }]).map((p) => `<div style="display:flex;gap:10px;align-items:center"><span class="av">${esc(Y.initials(p.full_name))}</span><div><b style="font-size:13.5px">${esc(p.full_name)}</b><div class="small muted">${esc(p.title || "")}${p.email ? ` · <a href="mailto:${esc(p.email)}">${esc(p.email)}</a>` : ""}</div></div></div>`).join("")}</div><div class="small muted">+44 (0)161 327 3511</div></section>`;
const prev = closed.length ? `<section class="card"><div class="hd"><h2>Previous searches</h2></div>${closed.map((s) => `<a href="${ROOT}role/?id=${esc(s.id)}" class="inner" style="display:flex;justify-content:space-between;gap:12px;text-decoration:none;color:inherit"><span><b>${esc(s.title)}</b><span class="small muted" style="display:block">${esc(fmtDate(s.started_on))}${s.outcome ? " · " + esc(s.outcome) : ""}</span></span><span class="small" style="font-weight:600;color:var(--brand-ink)">View →</span></a>`).join("")}</section>` : "";
const heroKick = logo ? `<img src="${esc(logo)}" alt="" class="cl-logo">` : "Your searches";
main.innerHTML = `
  ${Y.hero(c, { img: "/your-search/img/brief.jpg", kick: heroKick, title: client.name, acts: `<a class="b confirm" href="${ROOT}new/?c=${esc(client.id)}">Start a new search +</a>` })}
  ${qs("sent") ? `<div class="card side-note"><b>Thank you.</b> Your request is with us and we will be in touch to book a briefing call.</div>` : ""}
  ${window.LAYOUT === "b"
    ? `<div class="cols" style="grid-template-columns:minmax(0,2fr) minmax(0,1fr)"><div class="stack"><div class="tiles cl-wide">${live.map(liveTile).join("")}${req.map(reqTile).join("")}</div>${!S.length ? `<div class="card"><p class="muted">No searches yet.</p></div>` : ""}${prev}</div><div class="stack">${team}${us}</div></div>`
    : `<div class="tiles cl-tiles">${live.map(liveTile).join("")}${req.map(reqTile).join("")}</div>${!S.length ? `<div class="card"><p class="muted">No searches yet.</p></div>` : ""}${prev}<div class="cols">${team}${us}</div>`}`;
})();
