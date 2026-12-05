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
const card = (s) => `<a class="card" href="${ROOT}role/?id=${esc(s.id)}" style="text-decoration:none;color:inherit;gap:16px">
  <div style="display:flex;justify-content:space-between;gap:16px;align-items:flex-start;flex-wrap:wrap"><div style="min-width:0">${s.department ? `<div class="small" style="font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--accent-ink)">${esc(s.department)}</div>` : ""}<div style="font-size:20px;font-weight:600;line-height:1.25;margin-top:4px">${esc(s.title)}</div><div class="small muted" style="margin-top:4px">${[s.location, s.started_on ? "Started " + fmtDate(s.started_on) : "", "Updated " + fmtDate(s.updated_at)].filter(Boolean).map(esc).join(" · ")}</div></div><span class="b line sm">Open search room →</span></div>
  <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px">${STG.map((t, i) => `<div><div style="height:6px;border-radius:3px;background:${i < s.stage ? "var(--brand)" : i === s.stage ? "var(--accent)" : "var(--line)"}"></div><div class="small" style="margin-top:6px;font-weight:${i === s.stage ? 600 : 400};color:${i <= s.stage ? "var(--ink)" : "var(--mut)"}">${i === s.stage ? "Now · " : ""}${t}</div></div>`).join("")}</div>
  ${s.pages && s.pages.room && s.pages.room.next ? `<div class="note"><b>Next:</b> ${esc(s.pages.room.next)}</div>` : ""}</a>`;
main.innerHTML = `
  <section class="band" style="grid-template-columns:minmax(0,1fr) auto">
    <div>${logo ? `<img src="${esc(logo)}" alt="${esc(client.name)}" style="max-height:44px;max-width:200px;object-fit:contain;background:#fff;border-radius:8px;padding:4px 8px">` : `<span class="k">Your searches</span>`}<h1>${esc(client.name)}</h1><p class="sub">Your searches with Sonder &amp; Metric. Open a role to see the brief, the plan, the market and the shortlist.</p></div>
    <a class="b acc" href="${ROOT}new/?c=${esc(client.id)}" style="min-height:48px;font-size:14px">Start a new search +</a>
  </section>
  ${qs("sent") ? `<div class="card side-note"><b>Thank you.</b> Your request is with us and we will be in touch to book a briefing call.</div>` : ""}
  <div class="cols" style="grid-template-columns:minmax(0,2fr) minmax(0,1fr)">
    <div class="stack">
      <div class="hd" style="display:flex;justify-content:space-between;align-items:baseline"><h2 style="font-size:19px">Live searches</h2><span class="small muted">${live.length} live${req.length ? " · " + req.length + " awaiting briefing" : ""}</span></div>
      ${live.map(card).join("") || `<div class="card"><p class="muted">No live searches at the moment.</p></div>`}
      ${req.map((s) => `<div class="card" style="border-style:dashed;grid-template-columns:minmax(0,1fr) auto;align-items:center"><div><div class="small muted">New request · sent ${esc(fmtDate(s.created_at))}</div><div style="font-size:17px;font-weight:600">${esc(s.title)}</div><div class="small muted">We will be in touch to book a briefing call.</div></div><span class="chip brand">Awaiting briefing</span></div>`).join("")}
      ${closed.length ? `<div class="card"><h2>Previous searches</h2>${closed.map((s) => `<a href="${ROOT}role/?id=${esc(s.id)}" class="inner" style="display:flex;justify-content:space-between;gap:12px;text-decoration:none;color:inherit"><span><b>${esc(s.title)}</b><span class="small muted" style="display:block">${esc(fmtDate(s.started_on))}${s.outcome ? " · " + esc(s.outcome) : ""}</span></span><span class="small" style="font-weight:600;color:var(--brand-ink)">View →</span></a>`).join("")}</div>` : ""}
    </div>
    <div class="stack">
      <section class="card"><h2>${esc(client.name)}</h2>${[["Owner", client.owner_name], ["Offices", client.offices]].filter((r) => r[1]).map(([k, v]) => `<div><div class="small muted">${k}</div><div>${esc(v)}</div></div>`).join("")}</section>
      <section class="card"><h2>Your team</h2>${(contacts || []).filter((x) => x.has_access).map((x) => `<div style="display:flex;gap:10px;align-items:center"><span class="av">${esc(Y.initials(x.full_name))}</span><div><b style="font-size:13.5px">${esc(x.full_name)}</b><div class="small muted">${esc([x.title, x.role === "admin" ? "Company admin" : "Hiring team"].filter(Boolean).join(" · "))}</div></div></div>`).join("") || `<p class="muted small">Nobody has a login yet.</p>`}
        ${!me || me.role === "admin" ? `<a class="b sm" style="justify-self:start" href="mailto:josh@sonderandmetric.com?subject=${encodeURIComponent("Your Search login for a colleague")}&body=${encodeURIComponent("Name:\nEmail:\nCompany admin or hiring team:\nWhich searches they should see:")}">Request a login for a colleague</a>` : ""}</section>
      <section class="card" style="background:var(--brand);color:var(--on-brand);border-color:var(--brand)"><h2>Sonder &amp; Metric</h2>${(staff && staff.length ? staff : [{ full_name: "Josh Foulkes", title: "Founder", email: "josh@sonderandmetric.com" }]).map((p) => `<div><b>${esc(p.full_name)}</b><div class="small" style="opacity:.8">${esc([p.title, p.email].filter(Boolean).join(" · "))}</div></div>`).join("")}<div class="small" style="opacity:.8">+44 (0)161 327 3511</div></section>
    </div>
  </div>`;
})();
