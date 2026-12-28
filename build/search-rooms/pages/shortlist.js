(async () => {
const { sb, esc, $, ROOT, safeUrl } = window.YS;
const Y = window.YS2;
const c = await Y.context({ search: true }); if (!c) return;
const main = $("main");
const back = () => ({ href: c.search ? Y.searchUrl(c) : ROOT + "client/", label: "Search room" });
if (c.error) { await Y.shell(c, { back: back(), crumb: "Shortlist" }); return Y.showError(c.error); }
document.title = "Shortlist | " + c.search.title;
await Y.shell(c, { page: "shortlist", more: c.canEdit ? `<button type="button" data-add>Add a person</button>` : "" });
if (!Y.pageOpen(c, "shortlist")) return Y.showLocked(c, "The Shortlist");

// The three decisions keep their database names (interview, hold, no); these are the words people see
const DEC = { interview: ["Interview", "#0B5F4C", "#E2F3EC"], hold: ["Discuss", "#8A6000", "#FFF4DB"], no: ["Not this time", "#55606E", "#EEF1F4"] };
let cands = [], decs = [], members = [], openId = window.YS.qs("who") || null, tab = "brief", photos = {};

async function load() {
  const sid = c.search.id;
  const [{ data: cs }, { data: ds }, { data: contacts }, { data: mem }] = await Promise.all([
    sb.from("search_candidates").select("*").eq("search_id", sid).order("sort"),
    sb.from("decisions").select("*").eq("search_id", sid),
    sb.from("client_contacts").select("id, full_name, role, user_id, has_access").eq("client_id", c.search.client_id),
    sb.from("search_members").select("contact_id").eq("search_id", sid)
  ]);
  cands = cs || []; decs = ds || [];
  const assigned = new Set((mem || []).map((m) => m.contact_id));
  members = (contacts || []).filter((x) => x.has_access && x.user_id && (x.role === "admin" || assigned.has(x.id)));
  await Promise.all(cands.filter((x) => x.photo_path).map(async (x) => { photos[x.id] = await Y.fileUrl(x.photo_path, 3600); }));
}

const comps = () => { const b = (c.pages.brief || {}).comps; return b && b.length ? b.map((k) => k.k) : ((c.pages.shortlist || {}).comps || []); };
const shortComps = () => (c.pages.shortlist || {}).comps && (c.pages.shortlist || {}).comps.length === comps().length ? c.pages.shortlist.comps : comps();
const target = () => { const b = (c.pages.brief || {}).comps; return b && b.length ? b.map((k) => +k.need || 0) : ((c.pages.shortlist || {}).target || []); };
const total = (x) => (x.scores || []).reduce((a, b) => a + (+b || 0), 0);
const rank = (x) => +(x.details && x.details.rank) || 0;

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
const chipOf = (v) => `<span class="chip" style="background:${DEC[v][2]};color:${DEC[v][1]}">${DEC[v][0]}</span>`;
const teamPill = (t) => t.k === "agreed" ? chipOf(t.agreed) : t.k === "differ" ? `<span class="chip warn">Views differ</span>` : t.k === "half" ? `<span class="chip">${esc(t.label)}</span>` : "";
const byRank = () => cands.slice().sort((a, b) => (rank(a) || 99) - (rank(b) || 99) || total(b) - total(a) || a.sort - b.sort);
const need = (i) => +target()[i] || 0;
const lc = (k) => /^[A-Z][a-z]/.test(k) ? k[0].toLowerCase() + k.slice(1) : k;
// Areas where our score is below what the role needs, furthest below first
const lighter = (x) => comps().map((k, i) => ({ k: shortComps()[i] || k, s: +(x.scores || [])[i] || 0, n: need(i) })).filter((a) => a.s && a.s < a.n).sort((a, b) => (b.n - b.s) - (a.n - a.s));
function line(x) {
  const own = ((x.details || {}).line || "").trim(); if (own) return [own, rank(x) > 0];
  if (rank(x) > 0) return ["We’d suggest meeting", true];
  if (!total(x)) return ["", false];
  const l = lighter(x); return [l.length ? "Lighter on " + lc(l[0].k) : "Meets the brief", false];
}
function band(x) { // is their base inside the client's budget? Only said when both figures are known
  const pay = ((c.saved.market || {}).pay) || {}, m = /£\s?(\d+(?:\.\d+)?)k/i.exec(x.package || ""), lo = +pay.budget_lo, hi = +pay.budget_hi;
  if (!m || !lo || !hi) return "";
  const v = +m[1]; return v > hi ? "Above your band" : v < lo ? "Below your band" : "Inside your band";
}

function chart(x) {
  const C = comps(), CS = shortComps(), T = target(), n = C.length; if (!n) return `<p class="muted">The scorecard is set on The Brief.</p>`;
  const W = 840, H = 280, cw = W / n, y = (v) => 14 + (5 - v) * 62, mid = (i) => cw * (i + .5);
  const path = (sc) => { let d = "", on = false; C.forEach((_, i) => { const v = +(sc || [])[i] || 0; if (!v) { on = false; return; } d += `${on ? "L" : "M"}${mid(i).toFixed(1)} ${y(v)}`; on = true; }); return d; };
  const steps = T.length ? T.slice(0, n).map((v, i) => `${i ? "L" : "M"}${(cw * i).toFixed(1)} ${y(+v || 0)}L${(cw * (i + 1)).toFixed(1)} ${y(+v || 0)}`).join("") : "";
  const others = cands.filter((k) => k.id !== x.id && total(k));
  const W8 = ((c.pages.brief || {}).comps || []);
  return `<div class="gkey ck"><span><i style="height:4px;width:22px;border-radius:2px"></i>${esc(x.full_name.split(" ")[0])}</span>${steps ? `<span><i style="height:0;width:22px;background:none;border-top:3px dashed var(--accent-ink);vertical-align:middle"></i>What the role needs</span>` : ""}${others.length ? `<span><i style="height:2px;width:22px;background:#A9B6C4;vertical-align:middle"></i>${others.length === 1 ? "The other person" : "The others"}</span>` : ""}</div>
    <div class="gwrap"><div style="min-width:${Math.max(300, n * 84)}px"><svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(C.map((k, i) => `${k}: ${(x.scores || [])[i] || "not scored"}${T[i] ? `, needs ${T[i]}` : ""}`).join(". "))}" style="display:block">
      ${steps ? `<path d="${steps}L${W} ${H}L0 ${H}Z" fill="var(--pane)"/><path d="${steps}" fill="none" stroke="var(--accent-ink)" stroke-width="2.4" stroke-dasharray="8 6"/>` : ""}
      ${others.map((k) => `<path d="${path(k.scores)}" fill="none" stroke="#A9B6C4" stroke-width="1.4"/>`).join("")}
      <path d="${path(x.scores)}" fill="none" stroke="var(--night)" stroke-width="4" stroke-linejoin="round"/>${C.map((_, i) => { const v = +(x.scores || [])[i]; return v ? `<circle cx="${mid(i).toFixed(1)}" cy="${y(v)}" r="8.5" fill="var(--night)"/>` : ""; }).join("")}</svg>
      <div class="cx" style="grid-template-columns:repeat(${n},minmax(0,1fr))">${C.map((k, i) => `<div><b>${esc((x.scores || [])[i] || "–")}</b><span>${esc(CS[i] || k)}</span>${T[i] ? `<em>Needs ${esc(T[i])}</em>` : ""}${W8[i] && W8[i].w ? `<em>${esc(W8[i].w)} weight</em>` : ""}</div>`).join("")}</div></div></div>`;
}
function career(CV) {
  return `${CV.summary ? `<p style="font-size:16px;line-height:1.65">${esc(CV.summary)}</p>` : ""}${(CV.jobs || []).length ? `<ol class="rlist">${CV.jobs.map((j) => `<li style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 16px"><b style="font-weight:600;font-size:16px">${esc(j.role)}</b><span class="muted" style="font-size:14px">${esc(j.dates || "")}</span><span style="grid-column:1/-1">${esc(j.org)}</span>${j.note ? `<span class="muted" style="grid-column:1/-1">${esc(j.note)}</span>` : ""}</li>`).join("")}</ol>` : ""}
    ${(CV.quals || []).length || CV.edu ? `<div class="tops">${(CV.quals || []).length ? `<div><b style="font-size:15px">Qualifications</b><p>${CV.quals.map(esc).join("<br>")}</p></div>` : ""}${CV.edu ? `<div><b style="font-size:15px">Education</b><p>${esc(CV.edu)}</p></div>` : ""}</div>` : ""}`;
}
const uploadBtn = (kind, x, noun) => c.canEdit ? `<button type="button" class="b" data-up="${kind}">${x ? `Replace the ${noun}` : `Upload the ${noun}`}</button>` : "";
function docView(path, title) { return `<div class="docv" data-docv="${esc(path)}" data-title="${esc(title)}"><p class="muted" style="padding:30px">Opening…</p></div>`; }
function pane(x) {
  const D = x.details || {}, CV = D.cv || {}, first = x.full_name.split(" ")[0], li = safeUrl(x.linkedin), hasCv = !!(CV.summary || (CV.jobs || []).length);
  if (tab === "cv") return `${x.cv_path ? docView(x.cv_path, x.full_name + ", CV") : hasCv ? "" : `<p class="muted">${esc(first)}’s CV isn’t here yet.</p>`}${x.cv_path || c.canEdit ? `<div class="btns">${x.cv_path ? `<button type="button" class="b" data-doc="cv">Open full screen</button>` : ""}${uploadBtn("cv", x.cv_path, "CV")}</div>` : ""}${hasCv ? `<h3 style="padding-top:6px">In brief</h3>${career(CV)}` : ""}`;
  if (tab === "report") return `${x.report_path ? docView(x.report_path, x.full_name + ", Interview Report") : `<p class="muted">${esc(first)}’s written interview report isn’t here yet. The scores are under Against the Brief.</p>`}<div class="btns">${x.report_path ? `<button type="button" class="b" data-doc="report">Open full screen</button>` : ""}${uploadBtn("report", x.report_path, "report")}</div>`;
  if (tab === "linkedin") return `<div style="display:flex;flex-wrap:wrap;gap:16px;align-items:center;justify-content:space-between"><div style="display:flex;gap:16px;align-items:center">${avatar(x, 64)}<div><b style="font-size:19px;font-weight:600">${esc(x.full_name)}</b><div class="muted">${esc([x.role_title, x.company].filter(Boolean).join(", "))}</div><div class="muted">${esc(x.location || "")}</div></div></div>${li ? `<a class="b pri" href="${esc(li)}" target="_blank" rel="noopener">Open on LinkedIn ↗<span class="sr"> (opens in a new tab)</span></a>` : ""}</div>${li ? `<p class="small muted">LinkedIn only shows full profiles on its own site, so this opens in a new tab.</p>` : c.canEdit ? `<p class="muted">No LinkedIn address yet. <button type="button" class="edit" data-ed>Add it</button></p>` : `<p class="muted">We haven’t added a LinkedIn link for ${esc(first)} yet.</p>`}${career({ jobs: CV.jobs })}`;
  return chart(x);
}

function draw() {
  const S = c.pages.shortlist || {}, rows = byRank();
  const x = rows.find((k) => k.id === openId) || rows[0]; openId = x ? x.id : null;
  const staffView = c.isStaff && !c.preview, mineOf = (k) => (decs.find((d) => d.candidate_id === k.id && d.user_id === c.user.id) || {}).decision;
  if (!x) { main.innerHTML = `${Y.band(c)}${Y.exampleBanner(c, "shortlist")}<section class="card"><h2>Nobody on the shortlist yet</h2><p style="color:var(--soft)">${staffView ? "Add the first person when you’re ready. The client can’t see this page until you unlock it on the Overview." : "We’ll add people here as soon as they’re ready for you to consider."}</p>${c.canEdit ? `<div><button type="button" class="b pri" data-add>Add a person</button></div>` : ""}</section>`; return; }
  const D = x.details || {}, t = team(x), mine = mineOf(x), first = x.full_name.split(" ")[0], light = lighter(x), move = D.move || x.why_move;
  const explore = D.explore || (light.length ? light.slice(0, 2).map((a) => `${a.k}: we scored ${a.s}, the role needs ${a.n}.`).join(" ") : "");
  const view = D.rec_why || "", why = (D.why || []).filter(Boolean);
  const TABS = [["brief", "Against the Brief"], ["cv", "CV"], ["report", "Interview Report"], ["linkedin", "LinkedIn"]];
  const done = cands.filter(mineOf).length;
  const decBtn = (k, label, cls) => `<button type="button" class="b ${mine === k ? "pri" : cls}" data-dec="${k}" aria-pressed="${mine === k}"${c.isStaff ? ' disabled title="Client view only: only the client can decide"' : ""}>${mine === k ? "✓ " : ""}${esc(label)}</button>`;
  const others = t.ppl.filter((q) => q.v);
  main.innerHTML = `${Y.band(c)}${Y.exampleBanner(c, "shortlist")}
  ${S.sub || !c.isStaff || c.canEdit ? `<div class="segrow"><span class="segnote" style="color:var(--ink);font-size:16px">${esc(S.sub || "")} ${Y.editBtn(c, "top", S.sub ? "Edit" : "Add an intro line")}</span>${!c.isStaff ? `<span class="segnote">${done === cands.length ? "You’ve given your view on everyone, thank you" : done ? `You’ve given your view on ${done} of ${cands.length}` : ""}</span>` : ""}</div>` : ""}
  <div class="strip" style="--n:${rows.length}">${rows.map((k) => { const [l, good] = line(k), on = k.id === x.id, kt = team(k); return `<button type="button" class="ppl${on ? " on" : ""}" data-who="${esc(k.id)}" aria-pressed="${on}"><span class="nm">${avatar(k, 42)}<b>${esc(k.full_name)}</b></span><span class="og">${esc(k.company || "")}</span><span class="ln${good ? " g" : ""}">${esc(l)}</span>${kt.k !== "wait" ? `<span>${teamPill(kt)}</span>` : ""}</button>`; }).join("")}</div>
  <div class="rrow">
    <section class="card" style="flex:2.1 1 560px"><div class="hd sh"><div style="min-width:0"><h2 class="big" style="padding-top:0">${esc(x.full_name)}</h2><p class="muted">${esc([x.role_title, x.company].filter(Boolean).join(", "))}</p></div>
      <div class="seg s2" role="tablist" aria-label="About ${esc(x.full_name)}">${TABS.map(([k, l]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${tab === k}">${l}</button>`).join("")}</div></div>
      <div role="tabpanel" class="spane">${pane(x)}</div></section>
    <section class="card" style="flex:1 1 330px"><div class="hd"><h2>Our view</h2><span>${c.canEdit ? `<button type="button" class="edit" data-ed>Edit</button>` : ""}</span></div>
      ${view ? `<p style="font-size:16px;line-height:1.6">${esc(view)}</p>` : why.length ? `<ul class="dots0" style="margin:0">${why.map((w) => `<li>${esc(w)}</li>`).join("")}</ul>` : `<p class="muted">Our notes on ${esc(first)} will be here shortly.</p>`}
      ${move ? `<p style="color:var(--soft)">${esc(move)}</p>` : ""}
      <div class="g2">${[["Package", x.package, band(x)], ["Notice", x.notice, x.location]].filter((r) => r[1]).map(([k, v, d]) => `<div class="inner"><div class="muted" style="font-size:13px">${k}</div><div style="font-size:17px;font-weight:600">${esc(v)}</div>${d ? `<div class="muted" style="font-size:14px">${esc(d)}</div>` : ""}</div>`).join("")}</div>
      ${explore ? `<div><h3>What we’d explore with them</h3><p style="color:var(--soft);margin-top:4px">${esc(explore)}</p></div>` : ""}
      ${staffView ? `<div><h3>What the team thinks</h3>${t.ppl.length ? `<ul class="rlist" style="margin-top:8px">${t.ppl.map((q) => `<li style="display:flex;justify-content:space-between;gap:12px;align-items:center;padding:9px 0"><span>${esc(q.name)}</span>${q.v ? chipOf(q.v) : `<span class="muted">Not yet</span>`}</li>`).join("")}</ul>` : `<p class="muted">Nobody at the client has access to this search yet.</p>`}</div>`
        : `<div class="decs">${decBtn("interview", `Interview ${first}`, "pri0")}<div>${decBtn("hold", "Discuss", "")}${decBtn("no", "Not this time", "")}</div>${others.length ? `<p class="small muted">${others.map((q) => `${q.user === c.user.id ? "You" : esc(q.name)}: ${DEC[q.v][0]}`).join(". ")}.</p>` : ""}<p class="small" role="status" data-decst>${mine ? "Thank you. You can change this at any time." : ""}</p></div>`}
      ${c.canEdit ? `<div class="btns"><button type="button" class="b sm" data-up="photo">${x.photo_path ? "Change photo" : "Add photo"}</button><span class="small muted" data-ust role="status"></span></div>` : ""}</section>
  </div>
  <section class="card" id="talk"><div class="hd"><h2>Comments on ${esc(first)}</h2></div><div data-thread style="display:grid;gap:12px"><p class="muted">Loading…</p></div>
    <div style="display:flex;gap:10px;flex-wrap:wrap"><label class="sr" for="ctext">Add a comment</label><input id="ctext" class="in-text" style="flex:1 1 220px;width:auto" placeholder="Add a comment for the team"><button type="button" class="b pri" data-post>Post</button></div><p class="small muted">Seen by your hiring team and Sonder &amp; Metric only.</p></section>
  ${rows.length > 1 ? `<details class="card side"><summary>Everyone side by side</summary><div class="gwrap"><table class="hm"><thead><tr><th class="l">Name</th>${shortComps().map((k) => `<th>${esc(k)}</th>`).join("")}<th class="l">Package</th><th class="l">Notice</th><th class="l">Decision</th></tr></thead><tbody>
    ${target().length ? `<tr><td class="muted">What the role needs</td>${target().map((v) => `<td><div class="cell t">${esc(v)}</div></td>`).join("")}<td class="muted">${esc(S.target_pkg || "")}</td><td class="muted">${esc(S.target_notice || "")}</td><td></td></tr>` : ""}
    ${rows.map((k) => `<tr><td><button type="button" class="nmb" data-who="${esc(k.id)}">${esc(k.full_name)}</button></td>${comps().map((_, i) => { const v = +(k.scores || [])[i] || 0; return `<td><div class="cell sc${v}${v && v < need(i) ? " low" : ""}">${v || "–"}</div></td>`; }).join("")}<td>${esc(k.package || "")}</td><td>${esc(k.notice || "")}</td><td>${teamPill(team(k)) || `<span class="muted">Not yet</span>`}</td></tr>`).join("")}</tbody></table></div></details>` : ""}
  ${S.other || c.canEdit ? `<section class="card"><div class="hd"><h2>Also worth saying</h2><span>${Y.editBtn(c, "other")}</span></div><p style="color:var(--soft);max-width:90ch">${esc(S.other || "")}</p></section>` : ""}`;
  main.querySelectorAll("[data-docv]").forEach(async (el) => { const u = await Y.fileUrl(el.dataset.docv, 3600); el.innerHTML = u ? `<iframe src="${esc(u)}" title="${esc(el.dataset.title)}"></iframe>` : `<p class="muted" style="padding:30px">This document could not be opened.</p>`; });
  talk(x);
  Y.slideTo(main.querySelector(".seg.s2 [aria-selected=true]"));
}
async function talk(x) {
  const [thread, ids] = await Promise.all([Y.loadComments(c, { page: "shortlist", candidate_id: x.id }), Y.staffIds()]);
  const el = main.querySelector("[data-thread]"); if (el && openId === x.id) el.innerHTML = thread.length ? Y.renderThread(thread, ids) : `<p class="muted">Nothing yet.</p>`;
}
function avatar(x, size) {
  const u = photos[x.id];
  return u ? `<img src="${esc(u)}" alt="" style="width:${size}px;height:${size}px;border-radius:50%;object-fit:cover;flex:none">` : `<span class="rav" style="width:${size}px;height:${size}px" aria-hidden="true">${esc(Y.initials(x.full_name))}</span>`;
}

function editCandidate(x) {
  const C = comps();
  const D = x.details || {}, CV = D.cv || {};
  const value = { full_name: x.full_name, role_title: x.role_title, company: x.company, location: x.location, package: x.package, notice: x.notice, linkedin: x.linkedin, scores: C.map((_, i) => (x.scores || [])[i] == null ? null : x.scores[i]), rank: rank(x), why: D.why || [], rec_why: D.rec_why || "", line: D.line || "", explore: D.explore || "", move: D.move || x.why_move || "", summary: CV.summary || "", jobs: CV.jobs || [], quals: CV.quals || [], edu: CV.edu || "" };
  const fields = [{ k: "full_name", label: "Name", type: "text" }, { k: "role_title", label: "Current role", type: "text" }, { k: "company", label: "Company", type: "text" }, { k: "location", label: "Location", type: "text" }, { k: "package", label: "Package (e.g. £78k + 10%)", type: "text" }, { k: "notice", label: "Notice", type: "text" }, { k: "linkedin", label: "LinkedIn address (https://…)", type: "text" }]
    .concat(C.map((k, i) => ({ k: "scores." + i, label: "Score: " + k + " (1 to 5)", type: "number" })))
    .concat([{ k: "rank", label: "We’d suggest meeting: order, 1 first (0 if not)", type: "number" }, { k: "line", label: "Line on their card (blank writes it from the scores)", type: "text" }, { k: "rec_why", label: "Our view", type: "textarea" }, { k: "move", label: "What they want from a move", type: "text" }, { k: "explore", label: "What we’d explore with them (blank writes it from the scores)", type: "textarea" }, { k: "why", label: "Points shown if Our view is blank", type: "lines" }, { k: "summary", label: "Profile summary", type: "textarea" }, { k: "jobs", label: "Career", type: "items", add: "Add a role", fields: [{ k: "role", label: "Role", type: "text" }, { k: "org", label: "Organisation", type: "text" }, { k: "dates", label: "Dates", type: "text" }, { k: "note", label: "One line on what they did", type: "text" }] }, { k: "quals", label: "Qualifications", type: "lines" }, { k: "edu", label: "Education", type: "text" }]);
  Y.openEditor({ title: x.id ? x.full_name || "Candidate" : "New candidate", fields, value, onSave: async (v) => {
    const row = { full_name: (v.full_name || "").trim() || "New candidate", role_title: v.role_title, company: v.company, location: v.location, package: v.package, notice: v.notice, linkedin: v.linkedin,
      scores: C.map((_, i) => { const n = v.scores && v.scores[i]; return n == null || n === "" ? 0 : Math.max(0, Math.min(5, +n)); }),
      details: Object.assign({}, D, { rank: +v.rank || 0, why: v.why || [], rec_why: v.rec_why || "", line: v.line || "", explore: v.explore || "", move: v.move || "", cv: { summary: v.summary, jobs: v.jobs || [], quals: v.quals || [], edu: v.edu } }) };
    if (x.id) { const { error } = await sb.from("search_candidates").update(row).eq("id", x.id); if (error) throw error; }
    else { row.search_id = c.search.id; row.sort = cands.length; row.status = "presented"; const { error } = await sb.from("search_candidates").insert(row); if (error) throw error; }
    await load(); draw();
  } });
}

document.addEventListener("click", async (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.hasAttribute("data-add")) return editCandidate({ scores: [], details: {} });
  if (!main.contains(b)) return;
  const x = cands.find((k) => k.id === openId);
  if (b.dataset.who) { openId = b.dataset.who; const u = new URL(location.href); u.searchParams.set("who", openId); history.replaceState(null, "", u); draw(); const n = main.querySelector(`.ppl[data-who="${openId}"]`); if (n) { n.focus({ preventScroll: true }); if (b.classList.contains("nmb")) n.scrollIntoView({ behavior: "smooth", block: "center" }); } return; }
  if (!x) return;
  if (b.dataset.tab) { tab = b.dataset.tab; draw(); const n = main.querySelector(`[data-tab="${tab}"]`); if (n) n.focus({ preventScroll: true }); return; }
  if (b.dataset.dec) {
    if (c.isStaff) return;
    const k = b.dataset.dec, mine = (decs.find((d) => d.candidate_id === x.id && d.user_id === c.user.id) || {}).decision;
    main.querySelectorAll("[data-dec]").forEach((n) => { n.disabled = true; });
    const { error } = mine === k ? await sb.from("decisions").delete().eq("candidate_id", x.id).eq("user_id", c.user.id)
      : await sb.from("decisions").upsert({ candidate_id: x.id, user_id: c.user.id, search_id: c.search.id, decision: k, updated_at: new Date().toISOString() });
    if (error) { main.querySelectorAll("[data-dec]").forEach((n) => { n.disabled = false; }); main.querySelector("[data-decst]").textContent = "Could not save: " + error.message; return; }
    const { data } = await sb.from("decisions").select("*").eq("search_id", c.search.id); decs = data || []; return draw();
  }
  if (b.dataset.doc) return Y.viewDoc(x.full_name + (b.dataset.doc === "cv" ? ", CV" : ", Interview Report"), b.dataset.doc === "cv" ? x.cv_path : x.report_path);
  if (b.hasAttribute("data-post")) { const i = $("ctext"), v = i.value.trim(); if (!v) return; b.disabled = true; try { await Y.postComment(c, { page: "shortlist", candidate_id: x.id }, v); i.value = ""; await talk(x); } catch (err) { alert("Could not post: " + (err.message || err)); } b.disabled = false; return; }
  if (b.dataset.up) {
    const kind = b.dataset.up, f = await Y.pickFile(kind === "photo" ? "image/*" : "application/pdf"); if (!f) return;
    const st = main.querySelector("[data-ust]"), was = b.textContent; b.disabled = true; b.textContent = "Uploading…";
    try { const path = await Y.upload(c, "candidates/" + x.id, f), col = kind === "photo" ? "photo_path" : kind === "cv" ? "cv_path" : "report_path"; const { error } = await sb.from("search_candidates").update({ [col]: path }).eq("id", x.id); if (error) throw error; x[col] = path; if (kind === "photo") photos[x.id] = await Y.fileUrl(path); draw(); } catch (err) { b.disabled = false; b.textContent = was; if (st) st.textContent = "Upload failed: " + (err.message || err); }
    return;
  }
  if (b.hasAttribute("data-ed")) editCandidate(x);
});
const after = () => draw();
Y.editPages(c, "top", "Intro line and the role’s offer", "shortlist", [{ k: "sub", label: "One line above the names (optional)", type: "textarea" }, { k: "target_pkg", label: "Package the role offers (target row)", type: "text" }, { k: "target_notice", label: "Notice the role wants (target row)", type: "text" }, { k: "comps", label: "Short column headings for the competencies, one per line (optional)", type: "lines" }], after);
Y.editPages(c, "other", "Also worth saying", "shortlist", [{ k: "other", label: "Note", type: "textarea" }], after);

await load();
draw();
Y.initDiscuss(c, "shortlist", "Shortlist");
})();
