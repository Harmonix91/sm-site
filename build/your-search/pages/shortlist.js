(async () => {
const { sb, esc, $, ROOT, safeUrl } = window.YS;
const Y = window.YS2;
const c = await Y.context({ search: true }); if (!c) return;
const main = $("main");
const back = () => ({ href: c.search ? Y.searchUrl(c) : ROOT + "client/", label: "Search room" });
if (c.error) { await Y.shell(c, { back: back(), crumb: "Shortlist" }); return Y.showError(c.error); }
document.title = "Shortlist | " + c.search.title;
await Y.shell(c, { back: back(), crumb: Y.crumbFor(c, "Shortlist"), actions: `${Y.discussButton()}<button type="button" class="b" onclick="window.print()">Download PDF</button>` });
if (!Y.pageOpen(c, "shortlist")) return Y.showLocked(c, "The shortlist");

const DEC = { interview: ["Interview", "#1E6B2F", "#E3F1E6"], hold: ["Hold", "#8A6000", "#FFF4DB"], no: ["Not for us", "#4F6670", "#F3F5F6"] };
let cands = [], decs = [], members = [], profiles = [], view = "heat", openId = null, photos = {};

async function load() {
  const sid = c.search.id;
  const [{ data: cs }, { data: ds }, { data: contacts }, { data: mem }, { data: pr }] = await Promise.all([
    sb.from("search_candidates").select("*").eq("search_id", sid).order("sort"),
    sb.from("decisions").select("*").eq("search_id", sid),
    sb.from("client_contacts").select("id, full_name, role, user_id, has_access").eq("client_id", c.search.client_id),
    sb.from("search_members").select("contact_id").eq("search_id", sid),
    sb.from("search_profiles").select("stage").eq("search_id", sid)
  ]);
  cands = cs || []; decs = ds || []; profiles = pr || [];
  const assigned = new Set((mem || []).map((m) => m.contact_id));
  members = (contacts || []).filter((x) => x.has_access && x.user_id && (x.role === "admin" || assigned.has(x.id)));
  await Promise.all(cands.filter((x) => x.photo_path).map(async (x) => { photos[x.id] = await Y.fileUrl(x.photo_path, 3600); }));
}

const comps = () => { const b = (c.pages.brief || {}).comps; return b && b.length ? b.map((k) => k.k) : ((c.pages.shortlist || {}).comps || []); };
const shortComps = () => (c.pages.shortlist || {}).comps && (c.pages.shortlist || {}).comps.length === comps().length ? c.pages.shortlist.comps : comps();
const target = () => { const b = (c.pages.brief || {}).comps; return b && b.length ? b.map((k) => +k.need || 0) : ((c.pages.shortlist || {}).target || []); };
const heat = (v) => { const a = [0, .12, .28, .48, .7, .92][Math.max(0, Math.min(5, v))]; return { bg: `color-mix(in srgb,var(--brand) ${Math.round(a * 100)}%,#fff)`, fg: v >= 4 ? "#fff" : "#1C2E38" }; };
const total = (x) => (x.scores || []).reduce((a, b) => a + (+b || 0), 0);
const rank = (x) => +(x.details && x.details.rank) || 0;
const joinNames = (n) => n.length < 2 ? n.join("") : n.slice(0, -1).join(", ") + " and " + n[n.length - 1];
const WORD = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight"];
const budgetHi = () => { const p = ((c.pages.market || {}).pay || {}); return +p.budget_hi || 0; };

function team(x) {
  const mine = decs.filter((d) => d.candidate_id === x.id);
  const by = Object.fromEntries(mine.map((d) => [d.user_id, d.decision]));
  const ppl = members.map((m) => ({ name: m.full_name, user: m.user_id, v: by[m.user_id] || null }));
  const decided = ppl.filter((p) => p.v);
  let k = "wait", label = "Awaiting";
  const vals = new Set(decided.map((p) => p.v));
  if (ppl.length && decided.length === ppl.length && vals.size === 1) { k = "agreed"; label = "Agreed: " + DEC[decided[0].v][0]; }
  else if (vals.size > 1) { k = "differ"; label = "Views differ"; }
  else if (decided.length) { k = "half"; label = decided.length + " of " + ppl.length + " decided"; }
  return { k, label, ppl, agreed: k === "agreed" ? decided[0].v : null };
}
function teamPill(t) {
  const st = t.k === "agreed" ? `background:${DEC[t.agreed][2]};color:${DEC[t.agreed][1]};border-color:${DEC[t.agreed][1]}` : t.k === "differ" ? "background:var(--bad-bg);color:var(--bad);border-color:#E8A0B2" : "background:#fff;color:var(--soft);border-color:var(--line2)";
  return `<span class="chip" style="${st}">${esc(t.label)}</span>`;
}
function teamDots(t) {
  return `<span style="display:flex;gap:3px">${t.ppl.map((p) => { const d = p.v ? DEC[p.v] : null; return `<span title="${esc(p.name + ": " + (d ? d[0] : "not yet"))}" style="width:22px;height:22px;border-radius:50%;font-size:9px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;${d ? `background:${d[2]};color:${d[1]};border:1.5px solid ${d[1]}` : "background:#fff;color:var(--mut);border:1.5px dashed #94A9B2"}">${esc(Y.initials(p.name))}</span>`; }).join("")}</span>`;
}

function draw() {
  const S = c.pages.shortlist || {};
  const C = comps(), CS = shortComps(), T = target();
  const rows = cands.slice().sort((a, b) => total(b) - total(a) || a.sort - b.sort);
  const recs = cands.filter((x) => rank(x) > 0).sort((a, b) => rank(a) - rank(b));
  const headline = S.headline || (recs.length ? "Interview " + joinNames(recs.map((x) => x.full_name)) : "Your shortlist");
  const stg = (r) => profiles.filter((p) => ["mapped", "approached", "spoken", "assessed", "presented", "recommended"].indexOf(p.stage) >= r).length;
  const fun = profiles.length ? [[profiles.length, "mapped"], [stg(2), "spoken to"], [stg(3), "assessed by us"], [cands.length, "presented"], [recs.length, "recommended"]] : [[cands.length, "presented"], [recs.length, "recommended"]];
  const tStat = Object.fromEntries(cands.map((x) => [x.id, team(x)]));
  const agreedN = cands.filter((x) => tStat[x.id].k === "agreed").length, differN = cands.filter((x) => tStat[x.id].k === "differ").length;
  const mineN = cands.filter((x) => decs.some((d) => d.candidate_id === x.id && d.user_id === c.user.id)).length;
  const next = rows.find((x) => !decs.some((d) => d.candidate_id === x.id && d.user_id === c.user.id)) || rows[0];
  const bh = budgetHi();
  const thS = "font-size:11px;color:var(--brand-ink);font-weight:700;padding:0 8px 10px";
  const row = (x, i) => {
    const t = tStat[x.id];
    const m = /£(\d+)k/.exec(x.package || ""); const over = bh && m && +m[1] > bh; const longN = /6/.test(x.notice || "");
    const cells = view === "heat" ? (x.scores || []).map((v) => { const h = heat(+v); return `<td><div class="cell" style="background:${h.bg};color:${h.fg}">${esc(v)}</div></td>`; }).join("") + `<td style="text-align:right;padding:4px 8px"><b style="font-size:18px">${total(x)}</b></td>`
      : `<td colspan="${C.length + 1}"><div style="display:grid;grid-template-columns:minmax(0,1fr) 40px;gap:10px;align-items:center"><div style="display:flex;height:30px;border-radius:8px;overflow:hidden;background:#F3F5F6;border:1px solid #E3E9EB">${(x.scores || []).map((v, j) => `<span title="${esc((C[j] || "") + ": " + v)}" style="width:${(v / (C.length * 5) * 100).toFixed(2)}%;background:${SEG[j % SEG.length]};border-right:1px solid #fff"></span>`).join("")}</div><b style="font-size:18px;text-align:right">${total(x)}</b></div></td>`;
    return `<tr class="cr" data-open="${esc(x.id)}"><td style="padding:8px 8px 8px 0"><div style="display:flex;align-items:center;gap:10px"><b style="width:16px;text-align:right;font-size:15px;color:var(--brand-ink)">${i + 1}</b>${avatar(x, 34)}<span style="line-height:1.3"><b style="display:block">${esc(x.full_name)}</b><span style="display:block;font-size:11px;color:#2C424D">${esc(x.role_title || "")}</span><span style="display:block;font-size:11px;color:#2C424D">${esc(x.company || "")}</span>${x.location ? `<span style="display:flex;align-items:center;gap:3px;font-size:11px;color:var(--mut)">${Y.ICON.pin}${esc(x.location)}</span>` : ""}</span></div></td>${cells}
      <td style="padding:4px 8px;font-size:12px;white-space:nowrap;${over ? "color:#A33A12;font-weight:600" : ""}">${esc(x.package || "")}</td><td style="padding:4px 8px;font-size:12px;white-space:nowrap;${longN ? "color:#A33A12;font-weight:600" : ""}">${esc(x.notice || "")}</td>
      <td style="padding:4px 8px"><div style="display:grid;gap:5px;justify-items:start">${teamPill(t)}${teamDots(t)}</div></td><td style="text-align:right;padding:4px 0 4px 4px"><button type="button" class="b sm" data-open="${esc(x.id)}">View →</button></td></tr>`;
  };
  const seg = C.map((k, j) => `<span style="white-space:nowrap"><i class="dot" style="width:10px;height:10px;border-radius:3px;background:${SEG[j % SEG.length]};margin-right:5px;vertical-align:-1px"></i>${esc(k)}</span>`).join("");
  main.innerHTML = `${Y.exampleBanner(c, "shortlist")}
  <h1 class="pagetitle">Shortlist</h1>
  <section class="band" style="grid-template-columns:minmax(0,1fr)">
    <div><div style="display:flex;gap:10px;align-items:center"><span class="k">Our recommendation</span>${Y.editBtn(c, "top")}</div><h1 style="font-size:26px">${esc(headline)}</h1>${S.sub ? `<p class="sub">${esc(S.sub)}</p>` : ""}</div>
  </section>
  <section class="card" style="grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:22px">
    <div><div style="font-size:15px;font-weight:600">Team decisions: ${agreedN} agreed · ${differN} to talk through ${c.isStaff ? "" : `<span style="font-weight:400;color:var(--mut);font-size:13px">· you have decided on ${mineN} of ${cands.length}</span>`}</div>
      <div style="display:flex;gap:4px;margin-top:10px">${rows.map((x) => { const k = tStat[x.id].k; return `<span title="${esc(x.full_name + ": " + tStat[x.id].label)}" style="flex:1;height:8px;border-radius:4px;background:${k === "agreed" ? "var(--brand)" : k === "differ" ? "#D94F70" : k === "half" ? "color-mix(in srgb,var(--brand) 35%,#fff)" : "#E6ECEE"}"></span>`; }).join("")}</div>
      <div style="display:flex;gap:14px;margin-top:8px;font-size:11px;color:var(--mut)"><span>■ Agreed</span><span style="color:#D94F70">■ <span style="color:var(--mut)">Views differ</span></span><span>Decided by: ${members.map((m) => esc(m.full_name)).join(", ") || "nobody yet"}</span></div></div>
    ${next ? `<button type="button" class="b pri" data-open="${esc(next.id)}" style="min-height:44px">Review ${esc(next.full_name.split(" ")[0])} next →</button>` : ""}
  </section>
  <section class="card">
    <div class="hd"><h2>The shortlist</h2>
      <div style="display:flex;gap:8px;align-items:center">${c.canEdit ? `<button type="button" class="edit" data-add>+ Add a candidate</button>` : ""}<div class="tabs" role="tablist"><button type="button" role="tab" data-view="heat" aria-selected="${view === "heat"}">Scores</button><button type="button" role="tab" data-view="rank" aria-selected="${view === "rank"}">Totals</button></div></div></div>
    <div style="overflow-x:auto"><table class="hm"><thead><tr><th class="l" style="width:290px;padding-left:0">Candidate <span style="font-weight:500;color:var(--mut)">· ranked by total score</span></th>${view === "heat" ? CS.map((k) => `<th>${esc(k)}</th>`).join("") + `<th style="text-align:right">Total<br>/${C.length * 5}</th>` : `<th colspan="${C.length + 1}" class="l" style="font-weight:500;color:var(--soft)"><div style="display:flex;gap:12px;flex-wrap:wrap">${seg}<span style="flex:1"></span><b style="color:var(--brand-ink)">Total /${C.length * 5}</b></div></th>`}<th class="l" style="${thS}">Package</th><th class="l" style="${thS}">Notice</th><th class="l" style="${thS}">Team decision</th><th></th></tr></thead>
    <tbody><tr style="background:#FAFBFB"><td style="padding:10px 8px 10px 0"><div style="display:flex;align-items:center;gap:10px"><span style="width:16px"></span><span style="width:34px;height:34px;border-radius:10px;border:2px dashed var(--accent);flex:none"></span><span style="line-height:1.3"><b style="display:block">What the role needs</b><span class="small muted">Agreed at the briefing</span></span></div></td>
      ${view === "heat" ? T.map((v) => `<td><div class="cell t">${esc(v)}</div></td>`).join("") + `<td style="text-align:right;padding:4px 8px"><b style="font-size:16px;color:var(--mut)">${T.reduce((a, b) => a + b, 0)}</b></td>` : `<td colspan="${C.length + 1}"><div style="display:grid;grid-template-columns:minmax(0,1fr) 40px;gap:10px;align-items:center"><div style="height:30px;border-radius:8px;background:#fff;border:1px solid #E3E9EB;position:relative"><span style="position:absolute;left:0;top:0;bottom:0;width:${(T.reduce((a, b) => a + b, 0) / (C.length * 5) * 100).toFixed(2)}%;border:2px dashed var(--accent);border-radius:8px"></span></div><b style="font-size:16px;color:var(--mut);text-align:right">${T.reduce((a, b) => a + b, 0)}</b></div></td>`}
      <td style="padding:4px 8px;font-size:12px;color:var(--mut)">${esc(S.target_pkg || "")}</td><td style="padding:4px 8px;font-size:12px;color:var(--mut)">${esc(S.target_notice || "")}</td><td></td><td></td></tr>
    ${rows.map(row).join("") || `<tr><td colspan="20" style="padding:24px" class="muted">No candidates yet.</td></tr>`}</tbody></table></div>
    <div style="display:flex;align-items:center;gap:8px;font-size:11px;color:var(--mut);flex-wrap:wrap"><span style="flex:1"></span>${view === "heat" ? `<span>Score</span>${[1, 2, 3, 4, 5].map((v) => { const h = heat(v); return `<span style="width:26px;height:18px;border-radius:5px;background:${h.bg};color:${h.fg};font-weight:600;display:inline-flex;align-items:center;justify-content:center">${v}</span>`; }).join("")}` : ""}</div>
  </section>
  ${recs.length ? `<section style="display:grid;gap:14px"><h2 style="font-size:19px">${recs.length === 1 ? "Why we recommend this candidate" : "Why we recommend these " + (WORD[recs.length] || recs.length)}</h2>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:18px">${recs.map((x) => `<button type="button" class="card" data-open="${esc(x.id)}" style="font:inherit;color:inherit;text-align:left;cursor:pointer"><div style="display:flex;align-items:center;gap:12px">${avatar(x, 46)}<div><div style="font-size:15px;font-weight:600">${esc(x.full_name)}</div><span class="chip" style="background:var(--accent);color:var(--on-accent);border:0">Recommended #${rank(x)}</span></div></div><p style="font-size:13px;line-height:1.55;color:var(--soft)">${esc((x.details && x.details.rec_why) || ((x.details && x.details.why) || []).join(". "))}</p><span style="font-size:12px;font-weight:600;color:var(--brand-ink)">View profile →</span></button>`).join("")}
    ${S.other ? `<div class="card side-note"><div class="hd"><h2 style="font-size:15px">Other considerations</h2>${Y.editBtn(c, "other")}</div><p style="font-size:13px;line-height:1.55;color:var(--soft)">${esc(S.other)}</p></div>` : ""}</div></section>` : ""}
`;
  if (openId) drawer(openId);
}
const SEG = ["#1F6F8B", "#E8833A", "#3FA34D", "#7B61C9", "#D94F70", "#B8901A", "#4C6EF5", "#868E96"];
function avatar(x, size) {
  const u = photos[x.id];
  return u ? `<img src="${esc(u)}" alt="" style="width:${size}px;height:${size}px;border-radius:50%;object-fit:cover;flex:none">` : `<span class="av" style="width:${size}px;height:${size}px;font-size:${Math.round(size / 3.2)}px;background:var(--brand);color:var(--on-brand)">${esc(Y.initials(x.full_name))}</span>`;
}

function radar(scores, tgt, labels) {
  const n = Math.max(3, labels.length), CX = 150, CY = 108, R = 68;
  const pt = (i, r) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [CX + r * Math.cos(a), CY + r * Math.sin(a)]; };
  const poly = (vals) => vals.map((v, i) => pt(i, R * (+v || 0) / 5).map((z) => z.toFixed(1)).join(",")).join(" ");
  const rings = [1, 2, 3, 4, 5].map((k) => `<polygon points="${poly(Array(n).fill(k))}" fill="none" stroke="#DCE5E8"/>`).join("");
  const spokes = labels.map((l, i) => { const [x, y] = pt(i, R); const [lx, ly] = pt(i, R + 16); const anchor = Math.abs(lx - CX) < 4 ? "middle" : lx > CX ? "start" : "end"; return `<line x1="${CX}" y1="${CY}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#DCE5E8"/><text x="${lx.toFixed(1)}" y="${(ly + 4).toFixed(1)}" text-anchor="${anchor}" font-family="Poppins,sans-serif" font-size="10.5" fill="#3A505B">${esc(l)}</text>`; }).join("");
  return `<svg viewBox="-50 0 400 215" width="100%" style="max-width:380px" role="img" aria-label="${esc(labels.map((l, i) => l + " " + (scores[i] || 0)).join(", "))}">${rings}${spokes}<polygon points="${poly(tgt)}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-dasharray="5 4"/><polygon points="${poly(scores)}" fill="var(--brand)" fill-opacity=".22" stroke="var(--brand)" stroke-width="2"/></svg>`;
}

async function drawer(id) {
  openId = id;
  const x = cands.find((k) => k.id === id); if (!x) return;
  const rows = cands.slice().sort((a, b) => total(b) - total(a) || a.sort - b.sort);
  const idx = rows.findIndex((k) => k.id === id);
  const D = x.details || {}, CV = D.cv || {};
  const C = comps(), T = target(), t = team(x);
  const mine = (decs.find((d) => d.candidate_id === x.id && d.user_id === c.user.id) || {}).decision;
  const thread = await Y.loadComments(c, { page: "shortlist", candidate_id: x.id });
  const ids = await Y.staffIds();
  document.querySelectorAll(".scrim,.panel").forEach((n) => n.remove());
  const scrim = document.createElement("div"); scrim.className = "scrim"; scrim.style.background = "rgba(18,48,62,.22)";
  const p = document.createElement("aside"); p.className = "panel wide"; p.setAttribute("role", "dialog"); p.setAttribute("aria-label", x.full_name);
  p.innerHTML = `<div class="ph" style="gap:16px;padding:22px 28px">${avatar(x, 72)}<div style="flex:1;min-width:0"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span style="font-size:20px;font-weight:600">${esc(x.full_name)}</span>${rank(x) ? `<span class="chip" style="background:var(--accent);color:var(--on-accent);border:0">Recommended #${rank(x)}</span>` : ""}</div><div style="font-size:13px;color:var(--soft);margin-top:3px">${esc(x.role_title || "")} · ${esc(x.company || "")}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">${[["Location", x.location], ["Package", x.package], ["Notice", x.notice]].filter((r) => r[1]).map(([k, v]) => `<span class="chip" style="background:#fff;color:var(--ink);border-color:var(--line2);font-weight:400;font-size:12px"><span class="muted">${k}</span> ${esc(v)}</span>`).join("")}</div>
      ${c.canEdit ? `<div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap"><button type="button" class="edit" data-ed>Edit candidate</button><button type="button" class="edit" data-up="photo">${x.photo_path ? "Change photo" : "+ Add photo"}</button><button type="button" class="edit" data-up="cv">${x.cv_path ? "Replace CV" : "+ Upload CV"}</button><button type="button" class="edit" data-up="report">${x.report_path ? "Replace report" : "+ Upload report"}</button><span class="small muted" data-ust></span></div>` : ""}</div>
      <div style="display:flex;gap:6px"><button type="button" class="x" data-go="-1" aria-label="Previous candidate">‹</button><button type="button" class="x" data-go="1" aria-label="Next candidate">›</button><button type="button" class="x" data-close aria-label="Close">×</button></div></div>
    <div class="pb" style="padding:20px 28px 28px;gap:18px">
      ${c.isStaff ? "" : `<div><div class="small muted" style="font-weight:600;margin-bottom:8px">Your decision</div><div class="g3">${Object.entries(DEC).map(([k, [l, fg, bg]]) => `<button type="button" data-dec="${k}" aria-pressed="${mine === k}" style="font:600 13px Poppins,sans-serif;height:44px;border-radius:10px;cursor:pointer;border:1px solid ${mine === k ? fg : "#B7C7CD"};background:${mine === k ? bg : "#fff"};color:${mine === k ? fg : "var(--soft)"}">${l}</button>`).join("")}</div></div>`}
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;border:1px solid var(--line);border-radius:12px;padding:10px 12px;background:#FAFBFB"><span class="small muted" style="font-weight:600">Hiring team</span>${t.ppl.map((q) => { const d = q.v ? DEC[q.v] : null; return `<span class="chip" style="${d ? `background:${d[2]};color:${d[1]};border-color:${d[1]}` : "background:#fff;color:var(--mut)"};font-weight:400"><b>${esc(q.name)}${q.user === c.user.id ? " (you)" : ""}</b>: ${d ? d[0] : "not yet"}</span>`; }).join("") || `<span class="small muted">No hiring team set up yet</span>`}<span style="flex:1"></span>${teamPill(t)}</div>
      <div style="display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:18px;align-items:start" class="cols">
        <section style="border:1px solid var(--line);border-radius:16px;overflow:hidden"><div style="display:flex;align-items:center;gap:10px;padding:14px 18px;border-bottom:1px solid var(--line);background:#F8FAFA"><h3 style="flex:1;font-size:15px;color:var(--brand-ink)">Profile</h3>${safeUrl(x.linkedin) ? `<a class="b sm" href="${esc(safeUrl(x.linkedin))}" target="_blank" rel="noopener"><span style="width:18px;height:18px;border-radius:4px;background:#0A66C2;color:#fff;font-size:10px;font-weight:700;display:inline-flex;align-items:center;justify-content:center">in</span>LinkedIn</a>` : ""}${x.cv_path ? `<button type="button" class="b sm" data-doc="cv">Full CV</button>` : ""}</div>
          <div style="padding:16px 18px;display:grid;gap:18px">${CV.summary ? `<p style="font-size:13.5px;line-height:1.6">${esc(CV.summary)}</p>` : `<p class="muted small">No profile written yet.</p>`}
          ${(CV.jobs || []).length ? `<div><div class="small muted" style="font-weight:600;margin-bottom:10px">Career</div><ol class="clean">${CV.jobs.map((j, i, a) => `<li style="display:grid;grid-template-columns:14px minmax(0,1fr) auto;gap:12px"><span style="position:relative;display:flex;justify-content:center"><i style="position:absolute;top:5px;width:10px;height:10px;border-radius:50%;background:${i === 0 ? "var(--brand)" : "#fff"};border:2px solid var(--brand)"></i>${i < a.length - 1 ? `<i style="position:absolute;top:17px;bottom:-2px;width:2px;background:var(--line2)"></i>` : ""}</span><div style="padding-bottom:14px"><div style="font-size:13px;font-weight:600">${esc(j.role)}</div><div style="font-size:12px;color:#2C424D">${esc(j.org)}</div>${j.note ? `<div style="font-size:12px;color:var(--mut);margin-top:3px">${esc(j.note)}</div>` : ""}</div><div style="font-size:11.5px;color:var(--mut);white-space:nowrap">${esc(j.dates || "")}</div></li>`).join("")}</ol></div>` : ""}
          ${(CV.quals || []).length || CV.edu ? `<div class="g2" style="padding-top:14px;border-top:1px solid var(--line)"><div><div class="small muted" style="font-weight:600;margin-bottom:8px">Qualifications</div><div style="display:flex;flex-wrap:wrap;gap:6px">${(CV.quals || []).map((q) => `<span class="chip" style="background:#fff;color:var(--ink);border-color:var(--line2);font-weight:500;font-size:12px">${esc(q)}</span>`).join("")}</div></div><div><div class="small muted" style="font-weight:600;margin-bottom:8px">Education</div><div style="font-size:12.5px">${esc(CV.edu || "")}</div></div></div>` : ""}</div></section>
        <section style="border:1px solid var(--line);border-radius:16px;overflow:hidden"><div style="display:flex;align-items:center;gap:10px;padding:14px 18px;border-bottom:1px solid var(--line);background:#F8FAFA"><h3 style="flex:1;font-size:15px;color:var(--brand-ink)">Interview scoring · ${total(x)}/${C.length * 5}</h3>${x.report_path ? `<button type="button" class="b sm line" data-doc="report">Interview report</button>` : ""}</div>
          <div style="padding:14px 18px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,.8fr);gap:12px;align-items:center">${radar(x.scores || [], T, shortComps())}<div style="display:grid;gap:7px">${C.map((k, i) => `<div style="display:flex;justify-content:space-between;gap:8px;font-size:12px"><span>${esc(k)}</span><b>${esc((x.scores || [])[i] == null ? "" : x.scores[i])}</b></div>`).join("")}<div style="display:flex;gap:12px;font-size:11px;color:var(--mut);padding-top:6px;border-top:1px solid var(--line);flex-wrap:wrap"><span><i class="dot" style="width:14px;height:3px;border-radius:0;background:var(--brand);vertical-align:middle;margin-right:5px"></i>Candidate</span><span><i class="dot" style="width:14px;height:0;border-radius:0;border-top:2px dashed var(--accent);vertical-align:middle;margin-right:5px"></i>What the role needs</span></div></div></div>
          ${(D.why || []).length ? `<div style="padding:14px 18px 16px;border-top:1px solid var(--line)"><div class="small muted" style="font-weight:600">Why we are putting them forward</div><ul style="margin:8px 0 0;padding-left:18px;font-size:13px;line-height:1.5;display:grid;gap:4px">${D.why.map((w) => `<li>${esc(w)}</li>`).join("")}</ul></div>` : ""}</section>
      </div>
      <div style="border-top:1px solid var(--line);padding-top:14px"><div style="font-size:14px;font-weight:600">Comments</div><div style="display:grid;gap:12px;margin-top:12px" data-thread>${Y.renderThread(thread, ids)}</div>
        <div style="display:flex;gap:8px;margin-top:12px"><label class="sr" for="ctext">Add a comment</label><input id="ctext" class="in-text" placeholder="Add a comment for the team…"><button type="button" class="b pri" data-post>Post</button></div>
        <p class="small muted" style="margin-top:8px">Seen by your hiring team and Sonder &amp; Metric only.</p></div>
    </div>`;
  document.body.append(scrim, p);
  const close = () => { openId = null; scrim.remove(); p.remove(); };
  scrim.addEventListener("click", close);
  p.addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.hasAttribute("data-close")) return close();
    if (b.dataset.go) { const n = rows[(idx + (+b.dataset.go) + rows.length) % rows.length]; return drawer(n.id); }
    if (b.dataset.dec) {
      const k = b.dataset.dec;
      if (mine === k) await sb.from("decisions").delete().eq("candidate_id", x.id).eq("user_id", c.user.id);
      else { const { error } = await sb.from("decisions").upsert({ candidate_id: x.id, user_id: c.user.id, search_id: c.search.id, decision: k, updated_at: new Date().toISOString() }); if (error) return alert("Could not save your decision: " + error.message); }
      const { data } = await sb.from("decisions").select("*").eq("search_id", c.search.id); decs = data || []; draw(); return;
    }
    if (b.dataset.doc) return Y.viewDoc(x.full_name + (b.dataset.doc === "cv" ? ": CV" : ": interview report"), b.dataset.doc === "cv" ? x.cv_path : x.report_path);
    if (b.hasAttribute("data-post")) { const i = $("ctext"); const v = i.value.trim(); if (!v) return; b.disabled = true; try { await Y.postComment(c, { page: "shortlist", candidate_id: x.id }, v); drawer(x.id); } catch (err) { b.disabled = false; alert("Could not post: " + (err.message || err)); } return; }
    if (b.dataset.up) {
      const kind = b.dataset.up; const f = await Y.pickFile(kind === "photo" ? "image/*" : "application/pdf"); if (!f) return;
      const st = p.querySelector("[data-ust]"); st.textContent = "Uploading…";
      try { const path = await Y.upload(c, "candidates/" + x.id, f); const col = kind === "photo" ? "photo_path" : kind === "cv" ? "cv_path" : "report_path"; const { error } = await sb.from("search_candidates").update({ [col]: path }).eq("id", x.id); if (error) throw error; x[col] = path; if (kind === "photo") photos[x.id] = await Y.fileUrl(path); draw(); } catch (err) { st.textContent = "Upload failed: " + (err.message || err); }
      return;
    }
    if (b.hasAttribute("data-ed")) editCandidate(x);
  });
}

function editCandidate(x) {
  const C = comps();
  const D = x.details || {}, CV = D.cv || {};
  const value = { full_name: x.full_name, role_title: x.role_title, company: x.company, location: x.location, package: x.package, notice: x.notice, linkedin: x.linkedin, scores: C.map((_, i) => (x.scores || [])[i] == null ? null : x.scores[i]), rank: rank(x), why: D.why || [], rec_why: D.rec_why || "", summary: CV.summary || "", jobs: CV.jobs || [], quals: CV.quals || [], edu: CV.edu || "" };
  const fields = [{ k: "full_name", label: "Name", type: "text" }, { k: "role_title", label: "Current role", type: "text" }, { k: "company", label: "Company", type: "text" }, { k: "location", label: "Location", type: "text" }, { k: "package", label: "Package (e.g. £78k + 10%)", type: "text" }, { k: "notice", label: "Notice", type: "text" }, { k: "linkedin", label: "LinkedIn address (https://…)", type: "text" }]
    .concat(C.map((k, i) => ({ k: "scores." + i, label: "Score: " + k + " (1 to 5)", type: "number" })))
    .concat([{ k: "rank", label: "Recommendation order (0 if not recommended)", type: "number" }, { k: "rec_why", label: "Why we recommend them (shown on the card)", type: "textarea" }, { k: "why", label: "Why we are putting them forward", type: "lines" }, { k: "summary", label: "Profile summary", type: "textarea" }, { k: "jobs", label: "Career", type: "items", add: "Add a role", fields: [{ k: "role", label: "Role", type: "text" }, { k: "org", label: "Organisation", type: "text" }, { k: "dates", label: "Dates", type: "text" }, { k: "note", label: "One line on what they did", type: "text" }] }, { k: "quals", label: "Qualifications", type: "lines" }, { k: "edu", label: "Education", type: "text" }]);
  Y.openEditor({ title: x.id ? x.full_name || "Candidate" : "New candidate", fields, value, onSave: async (v) => {
    const row = { full_name: (v.full_name || "").trim() || "New candidate", role_title: v.role_title, company: v.company, location: v.location, package: v.package, notice: v.notice, linkedin: v.linkedin,
      scores: C.map((_, i) => { const n = v.scores && v.scores[i]; return n == null || n === "" ? 0 : Math.max(0, Math.min(5, +n)); }),
      details: Object.assign({}, D, { rank: +v.rank || 0, why: v.why || [], rec_why: v.rec_why || "", cv: { summary: v.summary, jobs: v.jobs || [], quals: v.quals || [], edu: v.edu } }) };
    if (x.id) { const { error } = await sb.from("search_candidates").update(row).eq("id", x.id); if (error) throw error; }
    else { row.search_id = c.search.id; row.sort = cands.length; row.status = "presented"; const { error } = await sb.from("search_candidates").insert(row); if (error) throw error; }
    await load(); draw();
  } });
}

main.addEventListener("click", (e) => {
  const v = e.target.closest("[data-view]"); if (v) { view = v.dataset.view; return draw(); }
  if (e.target.closest("[data-add]")) return editCandidate({ scores: [], details: {} });
  const o = e.target.closest("[data-open]"); if (o) drawer(o.dataset.open);
});
const after = () => draw();
Y.editPages(c, "top", "Recommendation heading", "shortlist", [{ k: "headline", label: "Headline (leave blank to write it from the recommended candidates)", type: "text" }, { k: "sub", label: "One line under the headline", type: "textarea" }, { k: "target_pkg", label: "Package the role offers (target row)", type: "text" }, { k: "target_notice", label: "Notice the role wants (target row)", type: "text" }, { k: "comps", label: "Short column headings for the competencies, one per line (optional)", type: "lines" }], after);
Y.editPages(c, "other", "Other considerations", "shortlist", [{ k: "other", label: "Note", type: "textarea" }], after);

await load();
draw();
Y.initDiscuss(c, "shortlist", "The shortlist");
})();
