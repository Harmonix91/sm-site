(async () => {
const { sb, esc, $, ROOT } = window.YS;
const Y = window.YS2;
const c = await Y.context({ search: true }); if (!c) return;
const main = $("main");
const back = () => ({ href: c.search ? Y.searchUrl(c) : ROOT + "client/", label: "Search room" });
if (c.error) { await Y.shell(c, { back: back(), crumb: "Market Intelligence" }); return Y.showError(c.error); }
document.title = "Market Intelligence | " + c.search.title;
await Y.shell(c, { back: back(), crumb: Y.crumbFor(c, "Market Intelligence"), actions: `${Y.discussButton()}<button type="button" class="b" onclick="window.print()">Download PDF</button>` });
if (!Y.pageOpen(c, "market")) return Y.showLocked(c, "Market Intelligence");

const mix = (p) => `color-mix(in srgb,var(--brand) ${p}%,#fff)`;
const STG = [
  ["mapped", "Mapped", "background:#fff;border:1.5px solid #9FB7C0"], ["approached", "Approached", "background:#D5DFE2"], ["spoken", "Spoken to", "background:" + mix(62)],
  ["assessed", "Assessed by us", "background:var(--brand)"], ["presented", "Presented", "background:color-mix(in srgb,var(--accent) 55%,#fff)"], ["recommended", "Recommended", "background:var(--accent)"]
];
const RANK = Object.fromEntries(STG.map((s, i) => [s[0], i]));
const SAMPLE = { R: "recommended", P: "presented", E: "assessed", S: "spoken", A: "approached", M: "mapped" };
const FIT = { strong: ["Strong fit", "acc"], call: ["Worth a call", "brand"], step: ["Step-up", ""], adj: ["Adjacent", ""], notfit: ["Not a fit", ""], top: ["Top fit", "acc"], rel: ["Relevant", "brand"], pos: ["Possible", ""], sen: ["Too senior", ""], far: ["Too far", ""], no: ["Ruled out", ""] };
const FITC = { strong: "var(--accent)", top: "var(--accent)", call: "var(--brand)", rel: "var(--brand)", step: "color-mix(in srgb,var(--brand) 45%,#fff)", pos: "color-mix(in srgb,var(--brand) 45%,#fff)", adj: "#C9D6DB", notfit: "#E6ECEE", sen: "#E6ECEE", far: "#E6ECEE", no: "#E6ECEE" };
const FITO = ["strong", "call", "step", "adj", "notfit"];
let pop = new URLSearchParams(location.search).get("tab") || "", fit = "all", q = "", sec = "all";
let people = [], salaries = [], exampleDots = false;

async function load() {
  const [{ data: p }, { data: s }] = await Promise.all([
    sb.from("search_profiles").select("*").eq("search_id", c.search.id).order("full_name"),
    sb.from("search_salaries").select("*").eq("search_id", c.search.id).order("sort")
  ]);
  people = p || []; salaries = s || [];
}

function groups() {
  const M = c.pages.market || {};
  const moved = people.some((x) => x.stage && x.stage !== "mapped");
  exampleDots = !!(c.canEdit && people.length && !moved && !M.map && (M.sectors || []).length);
  if (people.length && !exampleDots) {
    const by = {};
    people.forEach((x) => { const g = x.area || "Other"; (by[g] = by[g] || {}); const co = x.company || "Unknown"; (by[g][co] = by[g][co] || []).push(x.stage || "mapped"); });
    return Object.entries(by).map(([name, cos]) => ({ name, cos: Object.entries(cos).sort((a, b) => b[1].length - a[1].length).map(([n, st]) => ({ name: n, st })) }));
  }
  return (M.sectors || []).map((s) => ({ name: s.name, cos: (s.cos || []).map(([n, code]) => ({ name: n, st: String(code).split("").map((k) => SAMPLE[k] || "mapped") })) }));
}

// Stage colours for the bars, furthest stage first
const SEG = { recommended: "var(--accent)", presented: "color-mix(in srgb,var(--accent) 55%,#fff)", assessed: "var(--brand)", spoken: mix(62), approached: "#9FB7C0", mapped: "#D5DFE2" };
const ORDER = ["recommended", "presented", "assessed", "spoken", "approached", "mapped"];
const LBL = Object.fromEntries(STG.map(([k, l]) => [k, l]));
const count = (list) => { const n = {}; list.forEach((x) => { n[x] = (n[x] || 0) + 1; }); return n; };
const bar = (n, total, h) => `<div style="display:flex;height:${h}px;border-radius:${h / 2}px;overflow:hidden;background:#EEF2F3">${ORDER.map((k) => n[k] ? `<span title="${esc(LBL[k])}: ${n[k]}" style="width:${(n[k] / total * 100).toFixed(2)}%;background:${SEG[k]}"></span>` : "").join("")}</div>`;
const legend = (n) => `<div style="display:flex;gap:16px;flex-wrap:wrap;font-size:12px;color:var(--soft)">${ORDER.filter((k) => n[k]).map((k) => `<span><i class="dot" style="width:10px;height:10px;border-radius:3px;background:${SEG[k]};margin-right:6px;vertical-align:-1px"></i>${esc(LBL[k])} ${n[k]}</span>`).join("")}</div>`;
// Section heading: a small label with a one-line takeaway, or just a heading when there is no takeaway yet
const head = (label, take, edit, open) => `<div class="hd" style="align-items:flex-start;flex-wrap:nowrap"><div style="min-width:0;flex:1">${take ? `<div class="small muted" style="font-weight:500">${esc(label)}</div><div style="font-size:19px;font-weight:600;line-height:1.35;margin-top:2px">${esc(take)}</div>` : `<h2>${esc(label)}</h2>`}</div><span style="display:flex;gap:6px;align-items:center;flex:none">${edit || ""}${open ? `<button type="button" class="b" data-pop="${open[0]}">${esc(open[1])} →</button>` : ""}</span></div>`;


// Mapping stage: before conversations start, show the shape of the market rather than a pipeline
const fitKey = (f) => ({ top: "strong", rel: "call", pos: "step", sen: "notfit", far: "notfit", no: "notfit" })[f] || f || "adj";
const fitBar = (n, total, h) => `<div style="display:flex;height:${h}px;border-radius:${h / 2}px;overflow:hidden;background:#EEF2F3">${FITO.map((k) => n[k] ? `<span title="${esc(FIT[k][0])}: ${n[k]}" style="width:${(n[k] / total * 100).toFixed(2)}%;background:${FITC[k]}"></span>` : "").join("")}</div>`;
const fitLegend = (n) => `<div style="display:flex;gap:16px;flex-wrap:wrap;font-size:12px;color:var(--soft)">${FITO.filter((k) => n[k]).map((k) => `<span><i class="dot" style="width:10px;height:10px;border-radius:3px;background:${FITC[k]};${k === "notfit" ? "border:1px solid #C9D6DB;" : ""}margin-right:6px;vertical-align:-1px"></i>${esc(FIT[k][0])} ${n[k]}</span>`).join("")}</div>`;
function funnel(steps) {
  const top = Math.max(1, ...steps.map((x) => +x.n || 0));
  return `<div class="mm-fun" style="grid-template-columns:repeat(${Math.max(1, steps.length)},minmax(0,1fr))">${steps.map((x, i) => { const last = i === steps.length - 1; const w = Math.max(14, Math.sqrt((+x.n || 0) / top) * 100); return `<div class="mm-step"><div class="mm-n${last ? " acc" : ""}">${esc(x.n)}</div><div class="mm-k">${esc(x.k)}</div><div class="mm-bar"><span style="width:${w.toFixed(1)}%;background:${last ? "var(--accent)" : `color-mix(in srgb,var(--brand) ${100 - i * 14}%,#fff)`}"></span></div>${x.d ? `<div class="mm-d">${esc(x.d)}</div>` : ""}</div>`; }).join("")}</div>`;
}
function rings(o) {
  // One office: inner disc = within an hour, outer ring = 60 to 80 minutes. Disc area scales with headcount.
  const R = 78, tot = Math.max(1, (o.in || 0) + (o.border || 0)), inR = Math.max(30, Math.min(R - 20, R * Math.sqrt((o.in || 0) / tot)));
  return `<div class="mm-office"><svg viewBox="0 0 190 190" width="100%" style="max-width:200px" role="img" aria-label="${esc(o.name)}: ${esc(o.in)} within an hour, ${esc(o.border)} at 60 to 80 minutes">
    <circle cx="95" cy="95" r="${R + 10}" fill="none" stroke="#E3EAEC" stroke-dasharray="3 5"/>
    <circle cx="95" cy="95" r="${R}" fill="color-mix(in srgb,var(--brand) 13%,#fff)"/>
    <circle cx="95" cy="95" r="${inR.toFixed(1)}" fill="var(--brand)"/>
    <text x="95" y="98" text-anchor="middle" font-family="Poppins,sans-serif" font-size="26" font-weight="600" fill="#fff">${esc(o.in)}</text>
    <text x="95" y="114" text-anchor="middle" font-family="Poppins,sans-serif" font-size="9.5" fill="#fff" opacity=".85">within an hour</text>
    <text x="95" y="${(95 + inR + (R - inR) / 2 + 5).toFixed(1)}" text-anchor="middle" font-family="Poppins,sans-serif" font-size="13" font-weight="600" fill="var(--brand-ink)">+${esc(o.border)}</text>
    <circle cx="95" cy="${(95 - R).toFixed(1)}" r="6" fill="var(--accent)" stroke="#fff" stroke-width="2.5"/></svg>
    <div><b style="font-size:15px">${esc(o.name)}</b><div class="small muted">${esc(o.note || "")}</div></div></div>`;
}
function mapView(M, G) {
  const A = M.map || {};
  const fitAll = {}; people.forEach((p) => { const k = fitKey(p.fit); fitAll[k] = (fitAll[k] || 0) + 1; });
  const bySec = {}; people.forEach((p) => { const g = p.area || "Other"; (bySec[g] = bySec[g] || {}); const k = fitKey(p.fit); bySec[g][k] = (bySec[g][k] || 0) + 1; });
  const secs = Object.entries(bySec).map(([k, n]) => [k, n, Object.values(n).reduce((a, b) => a + b, 0)]).sort((a, b) => b[2] - a[2]);
  const max = Math.max(1, ...secs.map((x) => x[2]));
  const reg = A.regions || {};
  return `
  <section class="card mm-hero">${head("The search so far", M.headline || A.take, Y.editBtn(c, "top") + Y.editBtn(c, "funnel", "Edit numbers") + Y.commentBtn("The search so far"), ["map", `See all ${people.length} people`])}
    ${funnel(A.funnel || [])}</section>
  <div class="cols" style="align-items:stretch">
    <section class="card">${head("Where the talent sits", A.where_title, Y.commentBtn("Where the talent sits"))}
      <div class="mm-offices">${(reg.offices || []).map(rings).join("")}</div>
      <div style="display:flex;gap:16px;flex-wrap:wrap;font-size:12px;color:var(--soft)"><span><i class="dot" style="width:10px;height:10px;border-radius:50%;background:var(--brand);margin-right:6px;vertical-align:-1px"></i>Within an hour</span><span><i class="dot" style="width:10px;height:10px;border-radius:50%;background:color-mix(in srgb,var(--brand) 14%,#fff);border:1px solid var(--line2);margin-right:6px;vertical-align:-1px"></i>60 to 80 minutes</span>${reg.check ? `<span>${esc(reg.check)} to confirm</span>` : ""}${reg.out ? `<span>${esc(reg.out)} further away, set aside</span>` : ""}</div>
      ${reg.note ? `<p style="font-size:13px;line-height:1.6;color:var(--soft)">${esc(reg.note)}</p>` : ""}</section>
    <section class="card">${head("Where we looked", M.where_take, Y.editBtn(c, "where") + Y.commentBtn("Where we looked"))}
      <div style="display:grid;gap:4px">${secs.map(([name, n, t]) => `<div class="mm-row"><b style="font-size:13.5px">${esc(name)}</b><div style="width:${(t / max * 100).toFixed(1)}%">${fitBar(n, t, 14)}</div><span class="small muted" style="text-align:right">${t}</span></div>`).join("")}</div>
      ${fitLegend(fitAll)}
      ${M.origin ? `<p style="font-size:13px;line-height:1.6;color:var(--soft)">${esc(M.origin)}</p>` : ""}</section>
  </div>
  ${(A.tiers || []).length ? `<section class="card">${head("How we covered the market", A.tiers_title, Y.commentBtn("How we covered the market"))}
    <div class="g3">${A.tiers.map((t, i) => `<div class="mm-tier${i === 0 ? " first" : ""}"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px"><b style="font-size:15px">${esc(t.k)}</b><span class="small muted">${esc(t.cos)} companies</span></div><div class="small" style="color:var(--soft);line-height:1.5">${esc(t.d)}</div>
      <div class="mm-tnums"><div><div class="mm-tn">${esc(t.found)}</div><div class="small muted">found</div></div><div><div class="mm-tn">${esc(t.reach)}</div><div class="small muted">in reach</div></div><div><div class="mm-tn acc">${esc(t.good)}</div><div class="small muted">good fits</div></div></div>
      <div class="small muted" style="line-height:1.5">${esc((t.names || []).join(" · "))}</div></div>`).join("")}</div></section>` : ""}
  ${(A.reads || []).length ? `<section class="card">${head("What the map tells us", A.reads_title, Y.commentBtn("What the map tells us"))}
    <div class="g3">${A.reads.map((r, i) => `<div class="mm-read${i === 0 ? " first" : ""}"><b style="font-size:14px;line-height:1.35">${esc(r.t)}</b><p style="font-size:13px;line-height:1.55;color:var(--soft);margin:6px 0 0">${esc(r.d)}</p></div>`).join("")}</div></section>` : ""}`;
}
function advertCard(P) {
  const ads = P.adverts || [];
  const lo = P.scale_lo || 40, hi = P.scale_hi || 100, sp = (v) => Math.max(0, Math.min(100, (v - lo) / (hi - lo) * 100));
  const ticks = []; for (let v = lo; v <= hi; v += 10) ticks.push(v);
  return `<section class="card">${head("What the market pays", P.take, Y.editBtn(c, "paytake") + Y.commentBtn("What the market pays"))}
    <div style="position:relative;display:grid;gap:10px;padding-top:4px">
      ${P.budget_lo ? `<div aria-hidden="true" style="position:absolute;top:0;bottom:20px;left:calc(170px + (100% - 254px) * ${sp(P.budget_lo) / 100});width:calc((100% - 254px) * ${(sp(P.budget_hi) - sp(P.budget_lo)) / 100});border:2px dashed var(--accent);border-radius:8px;background:color-mix(in srgb,var(--accent) 6%,transparent)"></div>` : ""}
      ${ads.map((a) => `<div style="display:grid;grid-template-columns:160px minmax(0,1fr) 84px;gap:10px;align-items:center;position:relative"><div style="min-width:0"><div style="font-size:12.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(a.employer)}</div><div class="small muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(a.role)}</div></div><div style="position:relative;height:22px">${a.hi > a.lo ? `<span style="position:absolute;top:6px;height:10px;border-radius:5px;left:${sp(a.lo).toFixed(1)}%;width:${(sp(a.hi) - sp(a.lo)).toFixed(1)}%;background:${a.match ? "var(--brand)" : "color-mix(in srgb,var(--brand) 35%,#fff)"}"></span>` : `<span style="position:absolute;top:4px;width:14px;height:14px;border-radius:50%;left:calc(${sp(a.lo).toFixed(1)}% - 7px);background:${a.match ? "var(--brand)" : "color-mix(in srgb,var(--brand) 35%,#fff)"}"></span>`}</div><b style="text-align:right;font-size:12.5px;white-space:nowrap">${esc(a.label)}</b></div>`).join("")}
      <div style="display:grid;grid-template-columns:160px minmax(0,1fr) 84px;gap:10px;font-size:11px;color:var(--mut)"><span></span><div style="display:flex;justify-content:space-between">${ticks.map((t) => `<span>£${t}k</span>`).join("")}</div><span></span></div>
    </div>
    <div style="display:flex;gap:14px;font-size:11.5px;color:var(--soft);flex-wrap:wrap"><span><i class="dot" style="width:18px;height:8px;border-radius:4px;background:var(--brand);vertical-align:middle;margin-right:5px"></i>Manager level, Board facing</span><span><i class="dot" style="width:18px;height:8px;border-radius:4px;background:color-mix(in srgb,var(--brand) 35%,#fff);vertical-align:middle;margin-right:5px"></i>Other levels</span>${P.budget_lo ? `<span><i class="dot" style="width:18px;height:10px;border-radius:3px;border:2px dashed var(--accent);vertical-align:middle;margin-right:5px"></i>Your budget £${esc(P.budget_lo)}k to £${esc(P.budget_hi)}k</span>` : ""}</div>
    ${P.note ? `<p style="font-size:13px;line-height:1.6;color:var(--soft)">${esc(P.note)}</p>` : ""}</section>`;
}
const pending = (label, title, text) => `<section class="card mm-pend">${head(label, title, Y.commentBtn(label))}<div class="mm-pbox"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="var(--brand)" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg><p style="margin:0;font-size:13px;line-height:1.6;color:var(--soft)">${esc(text)}</p></div></section>`;
const MMCSS = `<style>
.mm-fun{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:18px;margin-top:6px}
.mm-step{display:grid;gap:4px;align-content:start;padding-right:14px;border-right:1px solid var(--line)}.mm-step:last-child{border-right:0}
.mm-n{font-size:clamp(28px,3.4vw,44px);font-weight:600;line-height:1;color:var(--brand-ink);font-variant-numeric:tabular-nums}.mm-n.acc{color:var(--accent-ink)}
.mm-k{font-size:13px;font-weight:600}.mm-d{font-size:11.5px;color:var(--mut);line-height:1.4}
.mm-bar{height:8px;border-radius:4px;background:#EEF2F3;overflow:hidden;margin:6px 0 2px}.mm-bar span{display:block;height:100%;border-radius:4px}
.mm-offices{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}.mm-office{display:grid;gap:8px;justify-items:center;text-align:center}
.mm-row{display:grid;grid-template-columns:190px minmax(0,1fr) 34px;gap:16px;align-items:center;padding:7px 0}
.mm-tier{border:1px solid var(--line);border-radius:14px;padding:16px;display:grid;gap:10px;align-content:start;background:#fff}.mm-tier.first{border-color:color-mix(in srgb,var(--accent) 50%,#fff);background:color-mix(in srgb,var(--accent) 4%,#fff)}
.mm-tnums{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;padding:10px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
.mm-tn{font-size:24px;font-weight:600;color:var(--brand-ink);line-height:1.1}.mm-tn.acc{color:var(--accent-ink)}
.mm-read{border:1px solid var(--line);border-radius:14px;padding:14px 16px;background:#fff}.mm-read.first{border-left:4px solid var(--accent)}
.mm-pbox{display:flex;gap:14px;align-items:center;background:var(--tint);border:1px dashed var(--line2);border-radius:12px;padding:16px}
@media(max-width:900px){.mm-fun{grid-template-columns:repeat(2,minmax(0,1fr))!important}.mm-step{border-right:0;border-bottom:1px solid var(--line);padding:0 0 12px}.mm-row{grid-template-columns:120px minmax(0,1fr) 30px;gap:10px}.mm-offices{grid-template-columns:minmax(0,1fr)}}
@media(max-width:600px){.mm-hero .hd{flex-wrap:wrap!important}}

</style>`;

function draw() {
  const M = c.pages.market || {}, P = M.pay || {}, B = M.brand || {};
  const G = groups().map((g) => ({ ...g, st: g.cos.flatMap((x) => x.st) })).sort((a, b) => b.st.length - a.st.length);
  const all = G.flatMap((g) => g.st), N = count(all);
  const atLeast = (k) => all.filter((x) => RANK[x] >= RANK[k]).length;
  const autoTake = all.length ? `${all.length} people mapped.${atLeast("presented") ? ` ${atLeast("presented")} presented from ${atLeast("spoken")} conversations.` : ""}` : "";
  const max = Math.max(1, ...G.map((g) => g.st.length));
  const R = M.reasons || [];
  // Pay: one overall range with the budget and the median
  const rows = P.rows || [];
  const lo = rows.length ? Math.min(...rows.map((r) => +r.lo)) : 0, hi = rows.length ? Math.max(...rows.map((r) => +r.hi)) : 0;
  const wsum = rows.reduce((t, r) => t + (+r.n || 1), 0), med = rows.length ? rows.reduce((t, r) => t + r.med * (+r.n || 1), 0) / wsum : 0;
  const pos = (v) => hi > lo ? Math.max(0, Math.min(100, (v - lo) / (hi - lo) * 100)) : 0;
  const S = B.senti || {}, tot = (S.pos || 0) + (S.neu || 0) + (S.neg || 0);
  const sen = [["Positive", S.pos || 0, "#237A36"], ["Neutral", S.neu || 0, "#C9D6DB"], ["Negative", S.neg || 0, "#B23A55"]];
  if (M.map && !people.some((x) => x.stage && x.stage !== "mapped")) {
    const noReasons = !R.length, noBrand = !tot, noSurvey = !rows.length;
    main.innerHTML = `${MMCSS}${Y.exampleBanner(c, "market")}
  ${Y.hero(c, { page: "market", kick: "Market Intelligence", title: c.search.title })}
  ${mapView(M, G)}
  ${noSurvey && (P.adverts || []).length ? advertCard(P) : ""}
  <div class="cols" style="align-items:stretch">
    ${noReasons ? pending("Why people said no", "", (M.map || {}).pending_reasons || "Fills in from our first conversations.") : `<section class="card">${head("Why people said no", M.reasons_title, Y.editBtn(c, "reasons") + Y.commentBtn("Why people said no"))}
      <div style="display:grid;gap:10px">${R.map((r) => `<div style="display:flex;justify-content:space-between;gap:12px;font-size:13.5px;padding-bottom:10px;border-bottom:1px solid var(--line)"><span>${esc(r.k)}</span><b>${esc(r.n)}</b></div>`).join("")}</div></section>`}
    ${noBrand ? pending("What they think of " + c.client.name, "", (M.map || {}).pending_brand || "Fills in from our first conversations.") : ""}
  </div>`;
    return;
  }
  main.innerHTML = `${Y.exampleBanner(c, "market")}
  ${Y.hero(c, { page: "market", kick: "Market Intelligence", title: c.search.title })}
  ${exampleDots ? `<div class="note side-note"><span class="chip acc">Example</span> Nobody on the market map has moved past “mapped” yet, so you are seeing example figures. Set each person’s stage in “See all” and the page fills in with the real picture. Clients see the real picture.</div>` : ""}
  <section class="card">${head("The search so far", M.headline || autoTake, Y.editBtn(c, "top") + Y.commentBtn("The search so far"), ["map", `See all ${people.length || all.length} people`])}
    ${all.length ? `<div style="margin-top:6px">${bar(N, all.length, 22)}</div>${legend(N)}` : `<p class="muted">Nobody mapped yet.</p>`}</section>
  <div class="cols" style="align-items:stretch">
    <section class="card">${head("Where we looked", M.where_take, Y.editBtn(c, "where") + Y.commentBtn("Where we looked"))}
      <div style="display:grid;gap:4px">${G.map((g) => { const n = count(g.st); return `<div style="display:grid;grid-template-columns:190px minmax(0,1fr) 34px;gap:16px;align-items:center;padding:7px 0"><b style="font-size:13.5px">${esc(g.name)}</b><div style="width:${(g.st.length / max * 100).toFixed(1)}%">${bar(n, g.st.length, 14)}</div><span class="small muted" style="text-align:right">${g.st.length}</span></div>`; }).join("")}</div>
      ${M.origin ? `<p style="font-size:13px;line-height:1.6;color:var(--soft)">${esc(M.origin)}</p>` : ""}</section>
    <section class="card">${head("Why people said no", M.reasons_title, Y.editBtn(c, "reasons") + Y.commentBtn("Why people said no"))}
      <div style="display:grid;gap:10px">${R.map((r) => `<div style="display:flex;justify-content:space-between;gap:12px;font-size:13.5px;padding-bottom:10px;border-bottom:1px solid var(--line)"><span>${esc(r.k)}</span><b>${esc(r.n)}</b></div>`).join("")}</div></section>
  </div>
  <div class="cols" style="align-items:stretch">
    <section class="card">${head("What the market pays", P.take, Y.editBtn(c, "paytake") + Y.commentBtn("What the market pays"), ["pay", "Salary survey"])}
      ${rows.length ? `<div style="position:relative;height:44px;margin-top:8px"><div style="position:absolute;top:18px;left:0;right:0;height:8px;background:#E6ECEE;border-radius:4px"></div>
        ${P.budget_lo ? `<div title="Your budget" style="position:absolute;top:11px;height:22px;left:${pos(P.budget_lo).toFixed(1)}%;width:${(pos(P.budget_hi) - pos(P.budget_lo)).toFixed(1)}%;border:2px dashed var(--accent);border-radius:6px"></div>` : ""}
        <div title="Median" style="position:absolute;top:8px;left:calc(${pos(med).toFixed(1)}% - 1.5px);width:3px;height:28px;background:var(--brand);border-radius:2px"></div></div>
      <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--mut)"><span>£${esc(lo)}k lowest</span>${P.budget_lo ? `<span><i class="dot" style="width:16px;height:9px;border-radius:3px;border:2px dashed var(--accent);vertical-align:-1px;margin-right:6px"></i>Your budget £${esc(P.budget_lo)}k to £${esc(P.budget_hi)}k</span>` : ""}<span>£${esc(hi)}k highest</span></div>` : `<p class="muted">No salary survey yet.</p>`}</section>
    <section class="card">${head("What they think of " + c.client.name, B.take, Y.editBtn(c, "brandtake") + Y.commentBtn("What they think of " + c.client.name), ["brand", "Brand perception"])}
      ${tot ? `<div style="display:flex;height:20px;border-radius:10px;overflow:hidden;margin-top:8px">${sen.map(([, n, bg]) => n ? `<span style="width:${(n / tot * 100).toFixed(1)}%;background:${bg}"></span>` : "").join("")}</div>
      <div style="display:flex;gap:16px;font-size:12px;color:var(--soft);flex-wrap:wrap">${sen.map(([l, n, bg]) => `<span><i class="dot" style="width:10px;height:10px;border-radius:3px;background:${bg};margin-right:6px;vertical-align:-1px"></i>${l} ${n}</span>`).join("")}${B.aware_pct ? `<span style="margin-left:auto">${esc(B.aware_pct)}% had heard of ${esc(c.client.name)}</span>` : ""}</div>` : `<p class="muted">No brand feedback yet.</p>`}</section>
  </div>`;
}

// Pop-outs: the full detail for each section, sliding in from the right
const POPS = { map: ["The search so far", "Everyone in the pool", "The people we have identified, how well they fit the brief and where they are in the process."], pay: ["What the market pays", "Salary survey", "From the people we spoke to: base salary, bonus and notice."], brand: ["What they think of " + c.client.name, "Brand perception", "Gathered in every conversation, using the same questions."] };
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
    <div class="pb" style="padding:20px 28px 28px;gap:16px">${kind === "map" ? mapTab() : kind === "pay" ? payTab(M.pay || {}) : brandTab(M.brand || {})}</div>`;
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
Y.editPages(c, "top", "The search so far", "market", [{ k: "headline", label: "Takeaway line (leave blank to use the live counts)", type: "text" }], after);
Y.editPages(c, "funnel", "The search so far: the numbers", "market.map", [{ k: "funnel", label: "Stages, from the whole market down", type: "items", add: "Add a stage", fields: [{ k: "k", label: "Stage", type: "text" }, { k: "n", label: "Number", type: "number" }, { k: "d", label: "Note under it", type: "text" }] }], after);
Y.editPages(c, "where", "Where we looked", "market", [{ k: "where_take", label: "Takeaway line", type: "text" }, { k: "origin", label: "Note under the sectors (optional)", type: "textarea" }], after);
Y.editPages(c, "paytake", "What the market pays", "market.pay", [{ k: "take", label: "Takeaway line", type: "text" }], after);
Y.editPages(c, "brandtake", "What they think of the client", "market.brand", [{ k: "take", label: "Takeaway line", type: "text" }], after);
Y.editPages(c, "reasons", "Why people said no", "market", [{ k: "reasons_title", label: "Takeaway line", type: "text" }, { k: "reasons", label: "Reasons", type: "items", add: "Add a reason", fields: [{ k: "k", label: "Reason", type: "text" }, { k: "n", label: "How many people", type: "number" }] }], after);
Y.editPages(c, "pay", "Salary survey", "market.pay", [{ k: "stats", label: "Headline figures", type: "items", add: "Add a figure", fields: [{ k: "k", label: "Label", type: "text" }, { k: "v", label: "Figure", type: "text" }, { k: "d", label: "Detail", type: "text" }] }, { k: "rows", label: "Groups (in £k)", type: "items", add: "Add a group", fields: [{ k: "k", label: "Group", type: "text" }, { k: "n", label: "People", type: "number" }, { k: "lo", label: "Lowest base", type: "number" }, { k: "med", label: "Median base", type: "number" }, { k: "hi", label: "Highest base", type: "number" }] }, { k: "budget_lo", label: "Budget from (£k)", type: "number" }, { k: "budget_hi", label: "Budget to (£k)", type: "number" }, { k: "scale_lo", label: "Chart starts at (£k)", type: "number" }, { k: "scale_hi", label: "Chart ends at (£k)", type: "number" }, { k: "notice", label: "Notice periods", type: "items", add: "Add a notice period", fields: [{ k: "k", label: "Notice", type: "text" }, { k: "pct", label: "Percentage", type: "number" }] }, { k: "note", label: "What this means", type: "textarea" }], after);
Y.editPages(c, "brand", "Brand perception", "market.brand", [{ k: "aware_pct", label: "Awareness (%)", type: "number" }, { k: "aware_note", label: "Awareness note", type: "textarea" }, { k: "senti.pos", label: "Positive (people)", type: "number" }, { k: "senti.neu", label: "Neutral (people)", type: "number" }, { k: "senti.neg", label: "Negative (people)", type: "number" }, { k: "themes", label: "Themes", type: "items", add: "Add a theme", fields: [{ k: "k", label: "Theme", type: "text" }, { k: "n", label: "People who raised it", type: "number" }, { k: "tone", label: "Tone", type: "select", options: [["pos", "Positive"], ["neu", "Neutral"], ["neg", "A concern"]] }] }, { k: "quotes", label: "Quotes", type: "items", add: "Add a quote", fields: [{ k: "t", label: "What they said", type: "textarea" }, { k: "who", label: "Who (role and sector, no names)", type: "text" }, { k: "tone", label: "Tone", type: "select", options: [["pos", "Positive"], ["neu", "Neutral"], ["neg", "A concern"]] }] }, { k: "suggest", label: "What we would suggest", type: "lines" }], after);

await load();
draw();
if (pop) openPop(pop);
Y.initDiscuss(c, "market", "Market Intelligence");
})();
