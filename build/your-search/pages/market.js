(async () => {
const { sb, esc, $, ROOT } = window.YS;
const Y = window.YS2;
const c = await Y.context({ search: true }); if (!c) return;
const main = $("main");
const back = () => ({ href: c.search ? Y.searchUrl(c) : ROOT + "client/", label: "Search room" });
if (c.error) { await Y.shell(c, { back: back(), crumb: "Market Intelligence" }); return Y.showError(c.error); }
document.title = "Market Intelligence | " + c.search.title;
await Y.shell(c, { back: back(), crumb: Y.crumbFor(c, "Market Intelligence"), actions: `${Y.discussButton()}<button type="button" class="b" onclick="window.print()">Download PDF</button>${Y.pageOpen(c, "shortlist") ? `<a class="b acc" href="${esc(Y.searchUrl(c, "shortlist"))}">Go to the shortlist →</a>` : ""}` });
if (!Y.pageOpen(c, "market")) return Y.showLocked(c, "Market Intelligence");

const mix = (p) => `color-mix(in srgb,var(--brand) ${p}%,#fff)`;
const STG = [
  ["mapped", "Mapped", "background:#fff;border:1.5px solid #9FB7C0"], ["approached", "Approached", "background:#D5DFE2"], ["spoken", "Spoken to", "background:" + mix(62)],
  ["assessed", "Assessed by us", "background:var(--brand)"], ["presented", "Presented", "background:color-mix(in srgb,var(--accent) 55%,#fff)"], ["recommended", "Recommended", "background:var(--accent)"]
];
const RANK = Object.fromEntries(STG.map((s, i) => [s[0], i]));
const SAMPLE = { R: "recommended", P: "presented", E: "assessed", S: "spoken", A: "approached", M: "mapped" };
const FIT = { top: ["Top fit", "acc"], rel: ["Relevant", "brand"], pos: ["Possible", ""], sen: ["Too senior", ""], far: ["Too far", ""], no: ["Ruled out", ""] };
let tab = new URLSearchParams(location.search).get("tab") || "overview", filter = 0, fit = "all", q = "";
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
  exampleDots = !!(c.canEdit && people.length && !moved && (M.sectors || []).length);
  if (people.length && !exampleDots) {
    const by = {};
    people.forEach((x) => { const g = x.area || "Other"; (by[g] = by[g] || {}); const co = x.company || "Unknown"; (by[g][co] = by[g][co] || []).push(x.stage || "mapped"); });
    return Object.entries(by).map(([name, cos]) => ({ name, cos: Object.entries(cos).sort((a, b) => b[1].length - a[1].length).map(([n, st]) => ({ name: n, st })) }));
  }
  return (M.sectors || []).map((s) => ({ name: s.name, cos: (s.cos || []).map(([n, code]) => ({ name: n, st: String(code).split("").map((k) => SAMPLE[k] || "mapped") })) }));
}

function draw() {
  const M = c.pages.market || {};
  const G = groups();
  const all = G.flatMap((g) => g.cos.flatMap((x) => x.st));
  const atLeast = (r) => all.filter((s) => RANK[s] >= r).length;
  const fun = STG.map((s, i) => [i, i === 0 ? all.length : atLeast(i), i === 0 ? "mapped" : s[1].toLowerCase()]);
  const funnel = fun.map(([i, n, l]) => `<button type="button" data-f="${i}" aria-pressed="${filter === i && tab === "overview"}" style="font:inherit;color:inherit;text-align:left;cursor:pointer;border-radius:12px;padding:12px 12px 10px;background:rgba(255,255,255,${filter === i && tab === "overview" ? ".28" : (0.06 + i * 0.04).toFixed(2)});border:${filter === i && tab === "overview" ? "2px solid #fff" : "1px solid rgba(255,255,255,.25)"}"><div style="font-size:26px;font-weight:600">${n}</div><div style="font-size:11px;opacity:.9">${esc(l)}</div></button>`).join("");
  const TABS = [["overview", "Overview", "Who we found and how far they got", ""], ["map", "Market map", "Everyone in the pool", "The people we have identified, how well they fit the brief and where they are in the process."], ["pay", "Salary survey", "What the market pays", "From the people we spoke to: base salary, bonus and notice."], ["brand", "Brand perception", "What the market thinks of " + c.client.name, "Gathered in every conversation, using the same questions."]];
  const cur = TABS.find((t) => t[0] === tab) || TABS[0];
  main.innerHTML = `${Y.exampleBanner(c, "market")}
  <h1 class="pagetitle">Market Intelligence</h1>
  <section class="band" style="grid-template-columns:minmax(0,.8fr) minmax(0,1.4fr)">
    <div><div style="display:flex;gap:10px;align-items:center">${Y.editBtn(c, "top")}</div><h1 style="font-size:26px">${esc(M.headline || all.length + " people mapped")}</h1></div>
    <div style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px">${funnel}</div>
  </section>
  <section class="card" style="min-height:760px">
    <div class="hd"><div><h2>${esc(cur[2])}</h2>${cur[3] ? `<p class="small muted">${esc(cur[3])}</p>` : ""}</div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${Y.commentBtn(cur[1])}<div class="tabs" role="tablist">${TABS.map(([k, l]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${k === tab}">${esc(l)}</button>`).join("")}</div></div></div>
    ${tab === "overview" ? overview(G, M) : tab === "map" ? mapTab() : tab === "pay" ? payTab(M.pay || {}) : brandTab(M.brand || {})}
  </section>`;
}

function overview(G, M) {
  const legend = STG.map(([, l, st]) => `<span style="display:inline-flex;align-items:center;gap:6px;white-space:nowrap"><i class="dot" style="${st}"></i>${esc(l)}</span>`).join("");
  const cards = G.map((g) => {
    let shown = 0, total = 0;
    const cos = g.cos.map((co) => `<div style="display:grid;gap:6px;padding-top:10px;border-top:1px solid #E3E9EB"><div style="display:flex;justify-content:space-between;gap:8px;font-size:12.5px"><span style="font-weight:500">${esc(co.name)}</span></div><div style="display:flex;flex-wrap:wrap;gap:5px">${co.st.map((s) => { const hit = RANK[s] >= filter; total++; if (hit) shown++; const d = STG[RANK[s]] || STG[0]; return `<i class="dot" title="${esc(d[1])}" style="${d[2]};opacity:${hit ? 1 : .15}"></i>`; }).join("")}</div></div>`).join("");
    return `<div class="inner" style="padding:16px;display:grid;gap:12px;align-content:start"><div style="display:flex;justify-content:space-between;gap:8px"><b style="font-size:14px;color:var(--brand-ink)">${esc(g.name)}</b><span class="small muted"><b style="color:var(--ink)">${shown}</b>${filter ? ` of ${total}` : ""}</span></div>${cos}</div>`;
  }).join("");
  const R = M.reasons || [];
  const max = Math.max(1, ...R.map((r) => r.n || 0));
  return `${exampleDots ? `<div class="note side-note"><span class="chip acc">Example</span> Nobody on the market map has moved past “mapped” yet, so you are seeing example dots. Set each person’s stage in the Market map tab and this view fills in with the real picture. Clients see the real picture.</div>` : ""}<div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap;font-size:12px;color:var(--soft);padding:10px 14px;background:#F8FAFA;border:1px solid var(--line);border-radius:12px"><b style="color:var(--brand-ink)">Each dot is one person, coloured by how far they got</b>${legend}${filter ? `<span style="flex:1"></span><button type="button" class="b sm" data-f="0">Show everyone ×</button>` : ""}</div>
    <div class="g3">${cards || `<p class="muted">Nobody mapped yet.</p>`}</div>
    <div class="g2" style="gap:14px"><div class="inner" style="padding:16px;display:grid;gap:10px"><div style="display:flex;justify-content:space-between"><b style="font-size:14px;color:var(--brand-ink)">${esc(M.reasons_title || "Why people ruled themselves out")}</b>${Y.editBtn(c, "reasons")}</div>${R.map((r) => `<div style="display:grid;grid-template-columns:200px minmax(0,1fr) 26px;gap:10px;align-items:center;font-size:12.5px"><span>${esc(r.k)}</span><div style="height:12px;border-radius:6px;background:#EEF2F3;overflow:hidden"><div style="height:100%;width:${(r.n / max * 100).toFixed(1)}%;background:var(--brand);border-radius:6px"></div></div><b style="text-align:right">${esc(r.n)}</b></div>`).join("")}</div>
    <div class="inner" style="padding:16px;display:grid;gap:10px;align-content:start"><div style="display:flex;justify-content:space-between"><b style="font-size:14px;color:var(--brand-ink)">Where the shortlist came from</b>${Y.editBtn(c, "origin")}</div><p style="font-size:13px;line-height:1.6;color:var(--soft)">${esc(M.origin || "")}</p></div></div>`;
}

function mapTab() {
  const counts = { all: people.length }; Object.keys(FIT).forEach((k) => { counts[k] = people.filter((p) => p.fit === k).length; });
  const rows = people.filter((p) => (fit === "all" || p.fit === fit) && (!q || (p.full_name + " " + p.company + " " + p.role_title).toLowerCase().includes(q)));
  const btn = (k, l) => counts[k] || k === "all" ? `<button type="button" class="b ${fit === k ? "pri" : ""}" data-fit="${k}">${esc(l)} ${counts[k]}</button>` : "";
  return `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${btn("all", "All")}${Object.entries(FIT).map(([k, [l]]) => btn(k, l)).join("")}<span style="flex:1"></span><label class="sr" for="mq">Search name or company</label><input id="mq" class="in-text" style="width:240px" placeholder="Search name or company" value="${esc(q)}"></div>
  <div style="border:1px solid var(--line2);border-radius:14px;overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr style="text-align:left;background:#F8FAFA">${["Name", "Current role", "Company", "Location", "Fit", "Stage"].map((h) => `<th style="padding:12px;border-bottom:1px solid var(--line2);font-size:11px;font-weight:700;color:var(--brand-ink)">${h}</th>`).join("")}</tr></thead>
  <tbody>${rows.map((p) => { const f = FIT[p.fit] || ["", ""]; const s = STG[RANK[p.stage] || 0]; return `<tr><td style="padding:11px 12px;border-bottom:1px solid #EEF2F4;font-weight:600">${p.url ? `<a href="${esc(window.YS.safeUrl(p.url))}" target="_blank" rel="noopener">${esc(p.full_name)}</a>` : esc(p.full_name)}</td><td style="padding:11px 12px;border-bottom:1px solid #EEF2F4;color:#2C424D">${esc(p.role_title || "")}</td><td style="padding:11px 12px;border-bottom:1px solid #EEF2F4;color:#2C424D">${esc(p.company || "")}</td><td style="padding:11px 12px;border-bottom:1px solid #EEF2F4;color:#2C424D">${esc(p.location || "")}</td><td style="padding:11px 12px;border-bottom:1px solid #EEF2F4">${f[0] ? `<span class="chip ${f[1]}">${esc(f[0])}</span>` : ""}</td><td style="padding:11px 12px;border-bottom:1px solid #EEF2F4">${c.canEdit ? `<select data-stage="${esc(p.id)}" class="in-text" style="padding:4px 8px;width:auto">${STG.map(([k, l]) => `<option value="${k}" ${k === p.stage ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>` : `<span style="display:inline-flex;align-items:center;gap:6px;font-size:12px;white-space:nowrap"><i class="dot" style="width:10px;height:10px;${s[2]}"></i>${esc(s[1])}</span>`}</td></tr>`; }).join("") || `<tr><td colspan="6" style="padding:20px" class="muted">Nobody matches.</td></tr>`}</tbody></table></div>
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

main.addEventListener("click", (e) => {
  const t = e.target.closest("[data-tab]"); if (t) { tab = t.dataset.tab; draw(); }
  const f = e.target.closest("[data-f]"); if (f) { filter = +f.dataset.f; tab = "overview"; draw(); }
  const ft = e.target.closest("[data-fit]"); if (ft) { fit = ft.dataset.fit; draw(); }
});
main.addEventListener("input", (e) => { if (e.target.id === "mq") { q = e.target.value.toLowerCase(); const pos = e.target.selectionStart; draw(); const i = $("mq"); i.focus(); i.setSelectionRange(pos, pos); } });
main.addEventListener("change", async (e) => {
  const s = e.target.closest("[data-stage]"); if (!s) return;
  const { error } = await sb.from("search_profiles").update({ stage: s.value }).eq("id", s.dataset.stage);
  if (error) return alert("Could not save: " + error.message);
  const p = people.find((x) => x.id === s.dataset.stage); if (p) p.stage = s.value;
});

const after = () => draw();
Y.editPages(c, "top", "Heading", "market", [{ k: "headline", label: "Headline", type: "text" }], after);
Y.editPages(c, "reasons", "Why people ruled themselves out", "market", [{ k: "reasons_title", label: "Heading", type: "text" }, { k: "reasons", label: "Reasons", type: "items", add: "Add a reason", fields: [{ k: "k", label: "Reason", type: "text" }, { k: "n", label: "How many people", type: "number" }] }], after);
Y.editPages(c, "origin", "Where the shortlist came from", "market", [{ k: "origin", label: "Note", type: "textarea" }], after);
Y.editPages(c, "pay", "Salary survey", "market.pay", [{ k: "stats", label: "Headline figures", type: "items", add: "Add a figure", fields: [{ k: "k", label: "Label", type: "text" }, { k: "v", label: "Figure", type: "text" }, { k: "d", label: "Detail", type: "text" }] }, { k: "rows", label: "Groups (in £k)", type: "items", add: "Add a group", fields: [{ k: "k", label: "Group", type: "text" }, { k: "n", label: "People", type: "number" }, { k: "lo", label: "Lowest base", type: "number" }, { k: "med", label: "Median base", type: "number" }, { k: "hi", label: "Highest base", type: "number" }] }, { k: "budget_lo", label: "Budget from (£k)", type: "number" }, { k: "budget_hi", label: "Budget to (£k)", type: "number" }, { k: "scale_lo", label: "Chart starts at (£k)", type: "number" }, { k: "scale_hi", label: "Chart ends at (£k)", type: "number" }, { k: "notice", label: "Notice periods", type: "items", add: "Add a notice period", fields: [{ k: "k", label: "Notice", type: "text" }, { k: "pct", label: "Percentage", type: "number" }] }, { k: "note", label: "What this means", type: "textarea" }], after);
Y.editPages(c, "brand", "Brand perception", "market.brand", [{ k: "aware_pct", label: "Awareness (%)", type: "number" }, { k: "aware_note", label: "Awareness note", type: "textarea" }, { k: "senti.pos", label: "Positive (people)", type: "number" }, { k: "senti.neu", label: "Neutral (people)", type: "number" }, { k: "senti.neg", label: "Negative (people)", type: "number" }, { k: "themes", label: "Themes", type: "items", add: "Add a theme", fields: [{ k: "k", label: "Theme", type: "text" }, { k: "n", label: "People who raised it", type: "number" }, { k: "tone", label: "Tone", type: "select", options: [["pos", "Positive"], ["neu", "Neutral"], ["neg", "A concern"]] }] }, { k: "quotes", label: "Quotes", type: "items", add: "Add a quote", fields: [{ k: "t", label: "What they said", type: "textarea" }, { k: "who", label: "Who (role and sector, no names)", type: "text" }, { k: "tone", label: "Tone", type: "select", options: [["pos", "Positive"], ["neu", "Neutral"], ["neg", "A concern"]] }] }, { k: "suggest", label: "What we would suggest", type: "lines" }], after);

await load();
draw();
Y.initDiscuss(c, "market", "Market Intelligence");
})();
