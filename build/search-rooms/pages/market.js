(async () => {
const { sb, esc, $, ROOT } = window.YS;
const Y = window.YS2;
const c = await Y.context({ search: true }); if (!c) return;
const main = $("main");
const back = () => ({ href: c.search ? Y.searchUrl(c) : ROOT + "client/", label: "Search room" });
if (c.error) { await Y.shell(c, { back: back(), crumb: "The search" }); return Y.showError(c.error); }
document.title = "Search | " + c.search.title;
await Y.shell(c, { page: "market" });
if (!Y.pageOpen(c, "market")) return Y.showLocked(c, "Search");

const mix = (p) => `color-mix(in srgb,var(--brand) ${p}%,#fff)`;
const STG = [
  ["mapped", "Mapped", "background:#fff;border:1.5px solid #9FB7C0"], ["approached", "Approached", "background:#D5DFE2"], ["spoken", "Spoken to", "background:" + mix(62)],
  ["assessed", "Assessed by us", "background:var(--brand)"], ["presented", "Presented", "background:color-mix(in srgb,var(--accent) 55%,#fff)"], ["recommended", "Recommended", "background:var(--accent)"]
];
const RANK = Object.fromEntries(STG.map((s, i) => [s[0], i]));
const SAMPLE = { R: "recommended", P: "presented", E: "assessed", S: "spoken", A: "approached", M: "mapped" };
const FIT = { strong: ["Strong fit", "acc"], call: ["Worth a call", "brand"], step: ["Step-up", ""], adj: ["Adjacent", ""], notfit: ["Not a fit", ""], top: ["Top fit", "acc"], rel: ["Relevant", "brand"], pos: ["Possible", ""], sen: ["Too senior", ""], far: ["Too far", ""], no: ["Not a fit", ""] };
const FITO = ["strong", "call", "step", "adj", "notfit"];
let pop = new URLSearchParams(location.search).get("tab") || "", view = new URLSearchParams(location.search).get("view") || "", fit = "all", q = "", sec = "all";
let people = [], salaries = [];

async function load() {
  const [{ data: p }, { data: s }] = await Promise.all([
    sb.from("search_profiles").select("*").eq("search_id", c.search.id).order("full_name"),
    sb.from("search_salaries").select("*").eq("search_id", c.search.id).order("sort")
  ]);
  people = p || []; salaries = s || [];
}

// Section heading: a small label with a one-line takeaway, or just a heading when there is no takeaway yet
const head = (label, take, edit, open) => `<div class="hd"><h2>${take ? `<span class="k">${esc(label)}</span>${esc(take)}` : esc(label)}</h2><span>${open ? `<button type="button" class="b" data-pop="${open[0]}">${esc(open[1])}</button>` : ""}${edit || ""}</span></div>`;

// Older fit codes, grouped for sorting the list of people
const fitKey = (f) => ({ top: "strong", rel: "call", pos: "step", sen: "notfit", far: "notfit", no: "notfit" })[f] || f || "adj";

// Two tabs: Progress is the weekly view and comes first; Market Intelligence is built up in the first weeks.
// Rounds of research are our own working notes, so they stay in the data but are not shown on the page.
const ours = (x) => /rounds? of research/i.test(x || "");
const card = (label, take, edit, body) => `<section class="card">${head(label, take, edit + Y.commentBtn(label))}${body}</section>`;
const items = (list) => (list || []).length ? `<ul class="rlist">${list.map((x) => `<li><b style="font-size:16px;font-weight:600">${esc(x.t)}</b><p style="color:var(--soft)">${esc(x.d)}</p></li>`).join("")}</ul>` : "";

function marketView(M, P, B) {
  const A = M.map || {}, reg = A.regions || {};
  const secN = {};
  if (people.length) people.forEach((p) => { const g = p.area || "Other"; secN[g] = (secN[g] || 0) + 1; });
  else (M.sectors || []).forEach((g) => { secN[g.name] = (g.cos || []).reduce((t, x) => t + String(x[1] || "").length, 0); });
  const pool = Object.values(secN).reduce((a, b) => a + b, 0);
  const stats = (M.stats || []).filter((x) => !ours(x.k)).length ? M.stats.filter((x) => !ours(x.k)) : pool ? [{ n: pool, k: "People mapped", d: "" }] : [];
  const secs = Object.entries(secN).sort((a, b) => b[1] - a[1]), smax = Math.max(1, ...secs.map((x) => x[1]));
  const offs = reg.offices || [], omax = Math.max(1, ...offs.map((o) => (+o.in || 0) + (+o.border || 0)));
  const BC = M.brand_card || {}, S = B.senti || {}, btot = (S.pos || 0) + (S.neu || 0) + (S.neg || 0);
  const brandName = "What the market thinks of " + c.client.name;
  const payCard = (P.adverts || []).length ? advertCard(P)
    : (P.rows || []).length || (P.stats || []).length ? `<section class="card">${head("What the market pays", P.take, Y.editBtn(c, "paytake") + Y.commentBtn("What the market pays"), ["pay", "Salary Survey"])}<div class="st-stats h">${(P.stats || []).slice(0, 4).map((x) => `<div class="st-stat"><b>${esc(x.v)}</b><span>${esc(x.k)}</span>${x.d ? `<small>${esc(x.d)}</small>` : ""}</div>`).join("")}</div></section>`
    : card("What the market pays", P.take, Y.editBtn(c, "paytake"), `<p class="muted">The salary survey fills in from our conversations.</p>`);
  const brandCard = BC.quote ? card(brandName, BC.take || B.take, Y.editBtn(c, "bcard"), `<blockquote style="margin:0;padding:18px 22px;background:var(--wash);border-radius:12px;font-size:17px;line-height:1.55">${esc(BC.quote)}${BC.who ? `<div class="small muted" style="margin-top:6px">${esc(BC.who)}</div>` : ""}</blockquote>${BC.note ? `<p style="font-size:15px;line-height:1.6;color:var(--soft)">${esc(BC.note)}</p>` : ""}${btot ? `<button type="button" class="b sm" data-pop="brand" style="justify-self:start">Brand Perception</button>` : ""}`)
    : btot ? `<section class="card">${head(brandName, B.take, Y.editBtn(c, "brandtake") + Y.commentBtn(brandName), ["brand", "Brand Perception"])}<p style="font-size:15px;line-height:1.6;color:var(--soft)">From ${btot} conversations: ${S.pos || 0} positive, ${S.neu || 0} neutral, ${S.neg || 0} negative.</p></section>`
    : card(brandName, "", Y.editBtn(c, "bcard"), `<p style="font-size:15px;line-height:1.6;color:var(--soft)">${esc(A.pending_brand || "Fills in from our first conversations.")}</p>`);
  return `
  <section class="card">${head(M.market_kick || "The market", M.market_take || A.take || M.headline, Y.editBtn(c, "mtop") + Y.commentBtn("The market"), people.length ? ["map", `See all ${people.length} people`] : null)}
    ${stats.length ? `<div class="st-stats">${stats.map((x) => `<div class="st-stat"><b>${esc(x.n)}</b><span>${esc(x.k)}</span>${x.d ? `<small>${esc(x.d)}</small>` : ""}</div>`).join("")}</div>` : `<p class="muted">The headline figures appear once the market is mapped.</p>`}</section>
  ${secs.length || offs.length ? `<div class="two">
    ${secs.length ? card("Where the talent sits", M.where_take, Y.editBtn(c, "where"), `<div style="display:grid;gap:10px">${secs.map(([k, n]) => `<div class="st-bar"><span>${esc(k)}</span><div class="st-track"><span style="width:${(n / smax * 100).toFixed(1)}%;background:var(--night)"></span></div><b style="text-align:right">${n}</b></div>`).join("")}</div>${M.origin ? `<p style="font-size:15px;line-height:1.6;color:var(--soft)">${esc(M.origin)}</p>` : ""}`) : ""}
    ${offs.length ? card(offs.length > 1 ? "Within reach of each office" : "Within reach of the office", A.where_title, "", `<div style="display:grid;gap:16px">${offs.map((o) => { const t = (+o.in || 0) + (+o.border || 0); return `<div style="display:grid;gap:6px"><div style="display:flex;justify-content:space-between;font-size:14px"><b>${esc(o.name)}</b><span class="muted">${t} people</span></div><div class="st-track" style="height:24px"><span style="width:${((+o.in || 0) / omax * 100).toFixed(1)}%;background:var(--night)"></span><span style="width:${((+o.border || 0) / omax * 100).toFixed(1)}%;background:color-mix(in srgb,var(--brand-ink) 38%,#fff)"></span></div><div class="gkey"><span><i style="border-radius:4px;height:14px;width:14px"></i>${esc(o.in)} within an hour</span><span><i style="border-radius:4px;height:14px;width:14px;background:color-mix(in srgb,var(--brand-ink) 38%,#fff)"></i>${esc(o.border)} at 60 to 80 minutes</span></div></div>`; }).join("")}</div>
      ${reg.check || reg.out ? `<div class="small muted" style="display:flex;gap:16px;flex-wrap:wrap;padding-top:8px;border-top:1px solid var(--line)">${reg.check ? `<span>${esc(reg.check)} still to confirm</span>` : ""}${reg.out ? `<span>${esc(reg.out)} too far away</span>` : ""}</div>` : ""}`) : ""}
  </div>` : ""}
  ${(M.worked || []).length || (M.empty || []).length ? `<div class="two">
    ${card("What worked", "", Y.editBtn(c, "worked"), `<div>${items(M.worked) || `<p class="muted">Nothing yet.</p>`}</div>`)}
    ${card("What came up empty", "", Y.editBtn(c, "worked"), `<div>${items(M.empty) || `<p class="muted">Nothing yet.</p>`}</div>`)}
  </div>` : ""}
  <div class="two">${payCard}${brandCard}</div>`;
}

function progressView(M) {
  const Pr = M.progress || {}, U = Pr.update || {}, F = (Pr.funnel || []).filter((x) => x && (x.k || "").trim()), R = (M.reasons || []).filter((r) => r && r.k);
  const top = Math.max(1, ...F.map((x) => +x.n || 0));
  const url = window.YS.safeUrl(Pr.atlas_url || "");
  // "why" notes read on from the number who left ("64 too far to commute"). The first row has nobody leaving.
  const why = (x) => x.drop ? `${esc(x.drop)} ${esc(x.why || "")}` : ours(x.why) ? "Everyone we found who could be relevant." : esc(x.why || "");
  return `
  <section class="card"><div class="st-upd"><div style="min-width:0"><div class="hd"><h2 class="big"><span class="k" style="color:var(--accent-ink)">${esc(U.label || "This week")}</span>${esc(U.title || "The first weekly update appears here once approaches begin.")}</h2></div>
      ${U.body ? `<p style="font-size:16px;line-height:1.65;color:var(--soft);max-width:72ch;margin-top:10px">${esc(U.body)}</p>` : ""}</div>
    <div><div class="hd"><h3 style="padding-top:10px">${(U.next || []).length ? "What happens next" : ""}</h3><span>${Y.editBtn(c, "update", "Edit")}${Y.commentBtn("This week")}</span></div>${(U.next || []).length ? `<ul class="dots0">${U.next.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>` : ""}${(Pr.history || []).length ? `<button type="button" class="b" data-pop="history">Earlier updates</button>` : ""}</div></div></section>
  ${F.length ? card("From the market to a shortlist", "", Y.editBtn(c, "pfunnel"), `<div class="gkey"><span><i style="border-radius:4px;height:14px;width:14px"></i>Still in the search</span><span><i style="border-radius:4px;height:14px;width:14px;background:#CDD6E1"></i>Stepped out at this stage</span></div>
    <div class="fun">${F.map((x, i) => { const n = +x.n, short = /shortlist/i.test(x.k), prev = i ? +F[i - 1].n : NaN, num = Number.isFinite(n) && x.n !== "" && x.n !== null; const lost = i && num && Number.isFinite(prev) ? Math.max(0, prev - n) : 0; return `<div class="frow"><b class="fn"${short ? ' style="color:var(--accent-ink)"' : ""}>${esc(x.n)}</b><span class="fk">${esc(x.k)}</span><div class="st-track"><span style="width:${num ? (n / top * 100).toFixed(2) : 0}%;background:${short ? "var(--accent)" : "var(--night)"}"></span><span style="width:${(lost / top * 100).toFixed(2)}%;background:#CDD6E1"></span></div><span class="fw">${why(x)}</span></div>`; }).join("")}</div>`) : ""}
  ${url || c.canEdit ? `<section class="card" style="padding:0;gap:0;overflow:hidden"><div class="hd" style="padding:22px 30px 16px;border-bottom:1px solid var(--line)"><h2 style="padding-top:14px"><span class="k">${esc(Pr.atlas_note && !/^Live from our search system: everyone/.test(Pr.atlas_note) ? Pr.atlas_note : "Live from our search system")}</span>${esc(!Pr.atlas_title || Pr.atlas_title === "The people in the process" ? "The people in the process, and where they’re up to" : Pr.atlas_title)}</h2>
      <span>${url ? `<a class="b" href="${esc(url)}" target="_blank" rel="noopener">Open full screen ↗<span class="sr"> (opens in a new tab)</span></a>` : ""}${Y.editBtn(c, "atlas")}${Y.commentBtn("The people in the process")}</span></div>
    ${url ? `<iframe class="st-atlas" src="${esc(url)}" title="${esc(Pr.atlas_title || "The people in the process")}" loading="lazy" referrerpolicy="no-referrer"></iframe>` : `<p class="muted" style="padding:20px 30px">The live view appears here once it is linked. Only you can see this note.</p>`}</section>` : ""}
  ${R.length ? card("Why people stepped out", M.reasons_title, Y.editBtn(c, "reasons"), `<div class="whys">${R.map((r) => `<div><b>${esc(r.n)}</b>${esc(r.k)}</div>`).join("")}</div>`) : ""}`;
}

function historyTab(M) {
  const H = (M.progress || {}).history || [];
  return H.map((h) => `<div class="inner" style="padding:16px 18px;display:grid;gap:6px"><div class="small muted" style="font-weight:500">${esc(h.label)}</div><b style="font-size:16px">${esc(h.title)}</b>${h.body ? `<p style="margin:0;font-size:13.5px;line-height:1.6;color:var(--soft)">${esc(h.body)}</p>` : ""}</div>`).join("") || `<p class="muted">No earlier updates yet.</p>`;
}

function advertCard(P) {
  const ads = P.adverts || [];
  const lo = P.scale_lo || 40, hi = P.scale_hi || 100, sp = (v) => Math.max(0, Math.min(100, (v - lo) / (hi - lo) * 100));
  const ticks = []; for (let v = lo; v <= hi; v += 10) ticks.push(v);
  return `<section class="card">${head("What the market pays", P.take, Y.editBtn(c, "paytake") + Y.commentBtn("What the market pays"))}
    <div style="overflow-x:auto"><div style="min-width:440px;position:relative;display:grid;gap:10px;padding-top:4px">
      ${P.budget_lo ? `<div aria-hidden="true" style="position:absolute;top:0;bottom:20px;left:calc(170px + (100% - 254px) * ${sp(P.budget_lo) / 100});width:calc((100% - 254px) * ${(sp(P.budget_hi) - sp(P.budget_lo)) / 100});border:2px dashed var(--accent);border-radius:8px;background:color-mix(in srgb,var(--accent) 6%,transparent)"></div>` : ""}
      ${ads.map((a) => `<div style="display:grid;grid-template-columns:160px minmax(0,1fr) 84px;gap:10px;align-items:center;position:relative"><div style="min-width:0"><div style="font-size:12.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(a.employer)}</div><div class="small muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(a.role)}</div></div><div style="position:relative;height:22px">${a.hi > a.lo ? `<span style="position:absolute;top:6px;height:10px;border-radius:5px;left:${sp(a.lo).toFixed(1)}%;width:${(sp(a.hi) - sp(a.lo)).toFixed(1)}%;background:${a.match ? "var(--brand)" : "color-mix(in srgb,var(--brand) 35%,#fff)"}"></span>` : `<span style="position:absolute;top:4px;width:14px;height:14px;border-radius:50%;left:calc(${sp(a.lo).toFixed(1)}% - 7px);background:${a.match ? "var(--brand)" : "color-mix(in srgb,var(--brand) 35%,#fff)"}"></span>`}</div><b style="text-align:right;font-size:12.5px;white-space:nowrap">${esc(a.label)}</b></div>`).join("")}
      <div style="display:grid;grid-template-columns:160px minmax(0,1fr) 84px;gap:10px;font-size:11px;color:var(--mut)"><span></span><div style="display:flex;justify-content:space-between">${ticks.map((t) => `<span>£${t}k</span>`).join("")}</div><span></span></div>
    </div></div>
    <div style="display:flex;gap:14px;font-size:11.5px;color:var(--soft);flex-wrap:wrap"><span><i class="dot" style="width:18px;height:8px;border-radius:4px;background:var(--brand);vertical-align:middle;margin-right:5px"></i>Manager level, Board facing</span><span><i class="dot" style="width:18px;height:8px;border-radius:4px;background:color-mix(in srgb,var(--brand) 35%,#fff);vertical-align:middle;margin-right:5px"></i>Other levels</span>${P.budget_lo ? `<span><i class="dot" style="width:18px;height:10px;border-radius:3px;border:2px dashed var(--accent);vertical-align:middle;margin-right:5px"></i>Your budget £${esc(P.budget_lo)}k to £${esc(P.budget_hi)}k</span>` : ""}</div>
    ${P.note ? `<p style="font-size:13px;line-height:1.6;color:var(--soft)">${esc(P.note)}</p>` : ""}</section>`;
}
function draw() {
  const M = c.pages.market || {}, Pr = M.progress || {};
  // Progress first; until there is any progress to show, open on the market instead
  if (view !== "progress" && view !== "market") view = (Pr.update && Pr.update.title) || (Pr.funnel || []).length || Pr.atlas_url || !(M.market_take || (M.stats || []).length) ? "progress" : "market";
  main.innerHTML = `${Y.band(c)}${Y.exampleBanner(c, "market")}
  <div class="segrow"><nav class="seg" aria-label="Search">${[["progress", "Progress"], ["market", "Market Intelligence"]].map(([k, l]) => `<button type="button" data-view="${k}" aria-pressed="${view === k}">${l}</button>`).join("")}</nav><span class="segnote">${view === "progress" ? "Updated every week" : "Built up over the first weeks of the search"}</span></div>
  ${view === "progress" ? progressView(M) : marketView(M, M.pay || {}, M.brand || {})}`;
}

// Pop-outs: the full detail for each section, sliding in from the right
const POPS = { history: ["Progress", "Earlier updates", "What we reported in earlier weeks."], map: ["Market Intelligence", "Everyone we mapped", "The people we have identified, how well they fit the brief and where they are in the process."], pay: ["What the market pays", "Salary Survey", "From the people we spoke to: base salary, bonus and notice."], brand: ["What they think of " + c.client.name, "Brand Perception", "Gathered in every conversation, using the same questions."] };
function openPop(kind) {
  const d = POPS[kind]; if (!d) return;
  const M = c.pages.market || {};
  const keep = document.querySelector(".panel.pop .pb");
  const top = keep ? keep.scrollTop : 0;
  document.querySelectorAll(".scrim,.panel").forEach((n) => n.remove());
  pop = kind;
  const scrim = document.createElement("div"); scrim.className = "scrim";
  const p = document.createElement("aside"); p.className = "panel wide pop"; p.setAttribute("role", "dialog"); p.setAttribute("aria-label", d[1]);
  p.innerHTML = `<div class="ph" style="padding:22px 28px"><div style="flex:1;min-width:0"><div class="small muted" style="font-weight:500">${esc(d[0])}</div><div style="font-size:22px;font-weight:600">${esc(d[1])}</div><p class="small muted">${esc(d[2])}</p></div>${Y.commentBtn(d[1])}<button type="button" class="x" data-close aria-label="Close">×</button></div>
    <div class="pb" style="padding:20px 28px 28px;gap:16px">${kind === "history" ? historyTab(M) : kind === "map" ? mapTab() : kind === "pay" ? payTab(M.pay || {}) : brandTab(M.brand || {})}</div>`;
  document.body.append(scrim, p);
  p.querySelector(".pb").scrollTop = top;
  const close = () => { scrim.remove(); p.remove(); pop = ""; };
  scrim.addEventListener("click", close);
  p.querySelector("[data-close]").addEventListener("click", close);
}

function mapTab() {
  const pool = people.filter((p) => sec === "all" || (p.area || "Other") === sec);
  const counts = { all: pool.length }; Object.keys(FIT).forEach((k) => { counts[k] = pool.filter((p) => p.fit === k).length; });
  const fo = (p) => { const i = FITO.indexOf(fitKey(p.fit)); return i < 0 ? 9 : i; };
  const secs = [...new Set(people.map((p) => p.area || "Other"))].sort();
  const inSec = (p) => sec === "all" || (p.area || "Other") === sec;
  const rows = people.filter((p) => inSec(p) && (fit === "all" || p.fit === fit) && (!q || (p.full_name + " " + p.company + " " + p.role_title).toLowerCase().includes(q))).sort((a, b) => fo(a) - fo(b) || String(a.company).localeCompare(String(b.company)));
  const btn = (k, l) => counts[k] || k === "all" ? `<button type="button" class="b ${fit === k ? "pri" : ""}" data-fit="${k}">${esc(l)} ${counts[k]}</button>` : "";
  return `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${btn("all", "All")}${Object.entries(FIT).map(([k, [l]]) => btn(k, l)).join("")}<label class="sr" for="msec">Sector</label><select id="msec" class="in-text" style="width:auto"><option value="all">All sectors</option>${secs.map((k) => `<option value="${esc(k)}"${sec === k ? " selected" : ""}>${esc(k)} (${people.filter((p) => (p.area || "Other") === k).length})</option>`).join("")}</select><span style="flex:1"></span><label class="sr" for="mq">Search name or company</label><input id="mq" class="in-text" style="width:240px" placeholder="Search name or company" value="${esc(q)}"></div>
  <div style="border:1px solid var(--line2);border-radius:14px;overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr style="text-align:left;background:#F8FAFA">${["Name", "Current role", "Company", "Location", "Fit", "Stage"].map((h) => `<th style="padding:12px;border-bottom:1px solid var(--line2);font-size:11px;font-weight:700;color:var(--brand-ink)">${h}</th>`).join("")}</tr></thead>
  <tbody>${rows.map((p) => { const f = FIT[p.fit] || ["", ""]; const s = STG[RANK[p.stage] || 0]; return `<tr><td style="padding:11px 12px;border-bottom:1px solid #EEF2F4;font-weight:600">${p.url ? `<a href="${esc(window.YS.safeUrl(p.url))}" target="_blank" rel="noopener">${esc(p.full_name)}</a>` : esc(p.full_name)}</td><td style="padding:11px 12px;border-bottom:1px solid #EEF2F4;color:#2C424D">${esc(p.role_title || "")}</td><td style="padding:11px 12px;border-bottom:1px solid #EEF2F4;color:#2C424D">${esc(p.company || "")}</td><td style="padding:11px 12px;border-bottom:1px solid #EEF2F4;color:#2C424D">${esc(p.location || "")}</td><td style="padding:11px 12px;border-bottom:1px solid #EEF2F4">${f[0] ? `<span class="chip ${f[1]}" ${p.fit_note ? `title="${esc(p.fit_note)}"` : ""}>${esc(f[0])}</span>` : ""}</td><td style="padding:11px 12px;border-bottom:1px solid #EEF2F4">${c.canEdit ? `<select data-stage="${esc(p.id)}" class="in-text" style="padding:4px 8px;width:auto">${STG.map(([k, l]) => `<option value="${k}" ${k === p.stage ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>` : `<span style="display:inline-flex;align-items:center;gap:6px;font-size:12px;white-space:nowrap"><i class="dot" style="width:10px;height:10px;${s[2]}"></i>${esc(s[1])}</span>`}</td></tr>`; }).join("") || `<tr><td colspan="6" style="padding:20px" class="muted">Nobody matches.</td></tr>`}</tbody></table></div>
  <p class="small muted">Showing ${rows.length} of ${people.length}.${c.canEdit ? " Stages save as you change them." : ""}</p>`;
}

function payTab(P) {
  const lo = P.scale_lo || 50, hi = P.scale_hi || 120, sp = (v) => Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
  const ticks = []; for (let v = lo; v <= hi; v += Math.round((hi - lo) / 6)) ticks.push(v);
  const notice = P.notice || [];
  const NC = [mix(30), "var(--brand)", "var(--accent)", mix(60)];
  return `<div style="display:flex;justify-content:flex-end">${Y.editBtn(c, "pay", "Edit the salary survey")}</div>
  <div class="g4">${(P.stats || []).map((s) => `<div class="inner" style="padding:16px"><div class="small muted">${esc(s.k)}</div><div style="font-size:26px;font-weight:600;margin-top:4px">${esc(s.v)}</div><div class="small" style="color:var(--soft)">${esc(s.d || "")}</div></div>`).join("")}</div>
  <div class="inner" style="padding:18px 20px;display:grid;gap:12px"><div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap"><b style="font-size:14px;color:var(--brand-ink)">Base salary by group</b><span style="display:flex;gap:14px;font-size:11.5px;color:var(--soft)"><span><i class="dot" style="width:18px;height:8px;border-radius:4px;background:${mix(30)};vertical-align:middle;margin-right:5px"></i>Range</span><span><i class="dot" style="width:3px;height:12px;border-radius:1px;background:var(--brand);vertical-align:middle;margin-right:5px"></i>Median</span>${P.budget_lo ? `<span><i class="dot" style="width:18px;height:10px;border-radius:3px;border:2px dashed var(--accent);vertical-align:middle;margin-right:5px"></i>Budget £${P.budget_lo}k to £${P.budget_hi}k</span>` : ""}</span></div>
    <div style="position:relative;display:grid;gap:14px;padding-top:6px">
      ${P.budget_lo ? `<div aria-hidden="true" style="position:absolute;top:0;bottom:22px;left:calc(200px + (100% - 260px) * ${sp(P.budget_lo)});width:calc((100% - 260px) * ${sp(P.budget_hi) - sp(P.budget_lo)});border:2px dashed var(--accent);border-radius:8px;background:color-mix(in srgb,var(--accent) 6%,transparent)"></div>` : ""}
      ${(P.rows || []).map((r) => `<div style="display:grid;grid-template-columns:190px minmax(0,1fr) 50px;gap:10px;align-items:center;position:relative"><div><div style="font-size:13px;font-weight:500">${esc(r.k)}</div><div class="small muted">${esc(r.n)} people${r.n < 5 ? " · small sample" : ""}</div></div><div style="position:relative;height:30px"><span style="position:absolute;top:9px;height:12px;border-radius:6px;left:${(sp(r.lo) * 100).toFixed(2)}%;width:${((sp(r.hi) - sp(r.lo)) * 100).toFixed(2)}%;background:${mix(30)}"></span><span style="position:absolute;top:3px;height:24px;width:3px;border-radius:2px;left:calc(${(sp(r.med) * 100).toFixed(2)}% - 1.5px);background:var(--brand)"></span></div><b style="text-align:right">£${esc(r.med)}k</b></div>`).join("")}
      <div style="display:grid;grid-template-columns:190px minmax(0,1fr) 50px;gap:10px;font-size:11px;color:var(--mut)"><span></span><div style="display:flex;justify-content:space-between">${ticks.map((t) => `<span>£${t}k</span>`).join("")}</div><span></span></div>
    </div></div>
  <div class="cols"><div class="inner" style="padding:16px;display:grid;gap:10px;align-content:start"><b style="font-size:14px;color:var(--brand-ink)">Notice periods</b><div style="display:flex;height:28px;border-radius:8px;overflow:hidden;border:1px solid var(--line)">${notice.map((n, i) => `<span style="width:${n.pct}%;background:${NC[i % 4]};color:${i === 0 ? "var(--ink)" : "#fff"};font-size:11.5px;font-weight:600;display:flex;align-items:center;justify-content:center">${n.pct}%</span>`).join("")}</div><div style="display:flex;gap:14px;font-size:12px;color:var(--soft);flex-wrap:wrap">${notice.map((n, i) => `<span><i class="dot" style="width:10px;height:10px;border-radius:3px;background:${NC[i % 4]};margin-right:5px;vertical-align:-1px"></i>${esc(n.k)}</span>`).join("")}</div></div>
  <div class="inner side-note" style="padding:16px;display:grid;gap:8px;align-content:start"><b style="font-size:14px">What this means</b><p style="font-size:13px;line-height:1.6;color:var(--soft)">${esc(P.note || "")}</p></div></div>
  ${salaries.length ? `<div class="inner" style="padding:16px;display:grid;gap:8px"><b style="font-size:14px;color:var(--brand-ink)">Comparable roles advertised</b>${salaries.map((s) => `<div style="display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-top:1px solid var(--line);font-size:13px"><span>${esc(s.role_title || "")} · <span class="muted">${esc(s.employer || "")}${s.location ? ", " + esc(s.location) : ""}</span></span><b>${esc(s.salary || "")}</b></div>`).join("")}</div>` : ""}`;
}

function brandTab(B) {
  const C = 2 * Math.PI * 48, pct = B.aware_pct || 0;
  const S = B.senti || {}, tot = (S.pos || 0) + (S.neu || 0) + (S.neg || 0) || 1;
  const sen = [["Positive", S.pos || 0, "#237A36", "#fff"], ["Neutral", S.neu || 0, "#C9D6DB", "var(--ink)"], ["Negative", S.neg || 0, "#B23A55", "#fff"]];
  const TONE = { pos: ["Positive", "#1E6B2F", "#E3F1E6"], neu: ["Neutral", "#3A505B", "#F3F5F6"], neg: ["A concern", "#B23A55", "#FBE9ED"] };
  return `<div style="display:flex;justify-content:flex-end">${Y.editBtn(c, "brand", "Edit brand perception")}</div>
  <div class="cols"><div class="inner" style="padding:18px;display:grid;grid-template-columns:150px minmax(0,1fr);gap:18px;align-items:center"><svg viewBox="0 0 120 120" width="150" height="150" role="img" aria-label="${pct}% aware"><circle cx="60" cy="60" r="48" fill="none" stroke="#E6ECEE" stroke-width="14"/><circle cx="60" cy="60" r="48" fill="none" stroke="var(--brand)" stroke-width="14" stroke-linecap="round" stroke-dasharray="${(C * pct / 100).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 60 60)"/><text x="60" y="58" text-anchor="middle" font-family="Poppins,sans-serif" font-size="24" font-weight="600" fill="#1C2E38">${pct}%</text><text x="60" y="76" text-anchor="middle" font-family="Poppins,sans-serif" font-size="10" fill="#5E7680">aware</text></svg><div><b style="font-size:14px;color:var(--brand-ink)">Awareness</b><p style="font-size:13px;line-height:1.55;color:var(--soft);margin-top:6px">${esc(B.aware_note || "")}</p></div></div>
  <div class="inner" style="padding:18px;display:grid;gap:12px;align-content:start"><b style="font-size:14px;color:var(--brand-ink)">How people see ${esc(c.client.name)}</b><div style="display:flex;height:34px;border-radius:9px;overflow:hidden">${sen.map(([, n, bg, fg]) => n ? `<span style="width:${(n / tot * 100).toFixed(1)}%;background:${bg};color:${fg};font-size:12px;font-weight:600;display:flex;align-items:center;justify-content:center">${n}</span>` : "").join("")}</div><div style="display:flex;gap:16px;font-size:12px;color:var(--soft)">${sen.map(([l, , bg]) => `<span><i class="dot" style="width:10px;height:10px;border-radius:3px;background:${bg};margin-right:5px;vertical-align:-1px"></i>${l}</span>`).join("")}</div><p class="small muted">From ${tot} conversations.</p></div></div>
  <div class="inner" style="padding:18px;display:grid;gap:12px"><b style="font-size:14px;color:var(--brand-ink)">What came up most</b><div class="g3">${(B.themes || []).map((t) => { const T = TONE[t.tone] || TONE.neu; return `<div style="border:1px solid ${T[1]}33;background:${T[2]};border-radius:12px;padding:12px 14px"><div style="display:flex;justify-content:space-between;gap:8px"><b style="font-size:13px">${esc(t.k)}</b><span style="font-size:12px;font-weight:600;color:${T[1]}">${esc(t.n)} of ${tot}</span></div><div style="font-size:11.5px;color:${T[1]};font-weight:500;margin-top:2px">${T[0]}</div></div>`; }).join("")}</div></div>
  <div class="cols"><div class="inner" style="padding:18px;display:grid;gap:12px;align-content:start"><b style="font-size:14px;color:var(--brand-ink)">In their words</b>${(B.quotes || []).map((x) => `<div style="border-left:3px solid ${(TONE[x.tone] || TONE.neu)[1]};padding:2px 0 2px 12px"><div style="font-size:13.5px">${esc(x.t)}</div><div class="small muted" style="margin-top:3px">${esc(x.who)}</div></div>`).join("")}</div>
  <div class="inner side-note" style="padding:18px;display:grid;gap:8px;align-content:start"><b style="font-size:14px">What we would suggest</b><ul style="margin:0;padding-left:18px;font-size:13px;line-height:1.6;color:var(--soft)">${(B.suggest || []).map((s) => `<li>${esc(s)}</li>`).join("")}</ul></div></div>`;
}

document.addEventListener("click", (e) => {
  const v = e.target.closest("[data-view]"); if (v) { view = v.dataset.view; const u = new URL(location.href); u.searchParams.set("view", view); history.replaceState(null, "", u); draw(); return; }
  const o = e.target.closest("[data-pop]"); if (o) return openPop(o.dataset.pop);
  const ft = e.target.closest(".pop [data-fit]"); if (ft) { fit = ft.dataset.fit; openPop("map"); }
});
document.addEventListener("change", (e) => { if (e.target.id === "msec") { sec = e.target.value; openPop("map"); } });
document.addEventListener("input", (e) => { if (e.target.id === "mq") { q = e.target.value.toLowerCase(); const at = e.target.selectionStart; openPop("map"); const i = $("mq"); i.focus(); i.setSelectionRange(at, at); } });
document.addEventListener("change", async (e) => {
  const s = e.target.closest("[data-stage]"); if (!s) return;
  const { error } = await sb.from("search_profiles").update({ stage: s.value }).eq("id", s.dataset.stage);
  if (error) return alert("Could not save: " + error.message);
  const p = people.find((x) => x.id === s.dataset.stage); if (p) p.stage = s.value;
  draw();
});

const after = () => { const was = pop; draw(); if (was) openPop(was); };
Y.editPages(c, "mtop", "The market", "market", [{ k: "market_kick", label: "Small heading", type: "text" }, { k: "market_take", label: "Takeaway line", type: "text" }, { k: "stats", label: "Headline figures", type: "items", add: "Add a figure", fields: [{ k: "n", label: "Number", type: "text" }, { k: "k", label: "Label", type: "text" }, { k: "d", label: "Detail", type: "text" }] }], after);
Y.editPages(c, "worked", "What worked and what came up empty", "market", [{ k: "worked", label: "What worked", type: "items", add: "Add a point", fields: [{ k: "t", label: "Heading", type: "text" }, { k: "d", label: "Detail", type: "textarea" }] }, { k: "empty", label: "What came up empty", type: "items", add: "Add a point", fields: [{ k: "t", label: "Heading", type: "text" }, { k: "d", label: "Detail", type: "textarea" }] }], after);
Y.editPages(c, "bcard", "What the market thinks of the client", "market.brand_card", [{ k: "take", label: "Takeaway line (optional)", type: "text" }, { k: "quote", label: "What they said", type: "textarea" }, { k: "who", label: "Who (role and sector, no names)", type: "text" }, { k: "note", label: "Note under it", type: "textarea" }], after);
Y.editPages(c, "update", "This week", "market.progress", [{ k: "update.label", label: "Week and date", type: "text" }, { k: "update.title", label: "Headline", type: "text" }, { k: "update.body", label: "What moved this week", type: "textarea" }, { k: "update.next", label: "Next", type: "lines" }, { k: "history", label: "Earlier updates (newest first)", type: "items", add: "Add an earlier update", fields: [{ k: "label", label: "Week and date", type: "text" }, { k: "title", label: "Headline", type: "text" }, { k: "body", label: "What moved", type: "textarea" }] }], after, "When a new week starts, copy this week into Earlier updates first, then write the new one.");
Y.editPages(c, "pfunnel", "From the market to a shortlist", "market.progress", [{ k: "funnel", label: "Stages, from the whole market down", type: "items", add: "Add a stage", fields: [{ k: "k", label: "Stage", type: "text" }, { k: "n", label: "Number (or a target such as 5–6)", type: "text" }, { k: "drop", label: "How many left at this stage", type: "text" }, { k: "why", label: "Why they left, or a note", type: "text" }] }], after);
Y.editPages(c, "atlas", "The people in the process", "market.progress", [{ k: "atlas_url", label: "Atlas client portal link (https://…)", type: "text" }, { k: "atlas_title", label: "Heading", type: "text" }, { k: "atlas_note", label: "Line under the heading", type: "text" }], after);
Y.editPages(c, "where", "Where we looked", "market", [{ k: "where_take", label: "Takeaway line", type: "text" }, { k: "origin", label: "Note under the sectors (optional)", type: "textarea" }], after);
Y.editPages(c, "paytake", "What the market pays", "market.pay", [{ k: "take", label: "Takeaway line", type: "text" }], after);
Y.editPages(c, "brandtake", "What they think of the client", "market.brand", [{ k: "take", label: "Takeaway line", type: "text" }], after);
Y.editPages(c, "reasons", "Why people stepped out", "market", [{ k: "reasons_title", label: "Takeaway line", type: "text" }, { k: "reasons", label: "Reasons", type: "items", add: "Add a reason", fields: [{ k: "k", label: "Reason", type: "text" }, { k: "n", label: "How many people", type: "number" }] }], after);
Y.editPages(c, "pay", "Salary survey", "market.pay", [{ k: "stats", label: "Headline figures", type: "items", add: "Add a figure", fields: [{ k: "k", label: "Label", type: "text" }, { k: "v", label: "Figure", type: "text" }, { k: "d", label: "Detail", type: "text" }] }, { k: "rows", label: "Groups (in £k)", type: "items", add: "Add a group", fields: [{ k: "k", label: "Group", type: "text" }, { k: "n", label: "People", type: "number" }, { k: "lo", label: "Lowest base", type: "number" }, { k: "med", label: "Median base", type: "number" }, { k: "hi", label: "Highest base", type: "number" }] }, { k: "budget_lo", label: "Budget from (£k)", type: "number" }, { k: "budget_hi", label: "Budget to (£k)", type: "number" }, { k: "scale_lo", label: "Chart starts at (£k)", type: "number" }, { k: "scale_hi", label: "Chart ends at (£k)", type: "number" }, { k: "notice", label: "Notice periods", type: "items", add: "Add a notice period", fields: [{ k: "k", label: "Notice", type: "text" }, { k: "pct", label: "Percentage", type: "number" }] }, { k: "note", label: "What this means", type: "textarea" }], after);
Y.editPages(c, "brand", "Brand perception", "market.brand", [{ k: "aware_pct", label: "Awareness (%)", type: "number" }, { k: "aware_note", label: "Awareness note", type: "textarea" }, { k: "senti.pos", label: "Positive (people)", type: "number" }, { k: "senti.neu", label: "Neutral (people)", type: "number" }, { k: "senti.neg", label: "Negative (people)", type: "number" }, { k: "themes", label: "Themes", type: "items", add: "Add a theme", fields: [{ k: "k", label: "Theme", type: "text" }, { k: "n", label: "People who raised it", type: "number" }, { k: "tone", label: "Tone", type: "select", options: [["pos", "Positive"], ["neu", "Neutral"], ["neg", "A concern"]] }] }, { k: "quotes", label: "Quotes", type: "items", add: "Add a quote", fields: [{ k: "t", label: "What they said", type: "textarea" }, { k: "who", label: "Who (role and sector, no names)", type: "text" }, { k: "tone", label: "Tone", type: "select", options: [["pos", "Positive"], ["neu", "Neutral"], ["neg", "A concern"]] }] }, { k: "suggest", label: "What we would suggest", type: "lines" }], after);

await load();
draw();
if (pop) openPop(pop);
Y.initDiscuss(c, "market", "Search");
})();
