(async () => {
const { sb, esc, $, ROOT } = window.YS;
const Y = window.YS2;
const c = await Y.context({ search: true }); if (!c) return;
const main = $("main");
const back = () => ({ href: c.search ? Y.searchUrl(c) : ROOT + "client/", label: "Search room" });
if (c.error) { await Y.shell(c, { back: back(), crumb: "Client Interviews" }); return Y.showError(c.error); }
document.title = "Client Interviews | " + c.search.title;
await Y.shell(c, { back: back(), crumb: Y.crumbFor(c, "Client Interviews"), actions: Y.discussButton() });
if (!Y.pageOpen(c, "interviews")) return Y.showLocked(c, "Client Interviews");

/* ---------- What this page works from ----------
   The scorecard and the stages come from The Brief (brief.comps, brief.interview), so the Brief,
   Shortlist and Interviews all score against the same thing. The panel comes from The hiring panel. */
const qs = (k) => new URLSearchParams(location.search).get(k);
const DM = c.client && c.client.is_demo ? Y.demoMap(c.client) : null;
const fill = (v) => (DM ? Y.demoFill(v, DM) : v);
const B = c.pages.brief || {};
const P = () => c.pages.interviews || {};
const COMPS = ((B.comps || []).length ? B.comps.map((k) => ({ k: k.k, need: +k.need || 0 })) : ((c.pages.shortlist || {}).comps || []).map((k, i) => ({ k, need: +(((c.pages.shortlist || {}).target || [])[i]) || 0 })));
const STAGES = (() => { const s = (B.interview || []).map((x) => x.t).filter((t) => t && !/shortlist/i.test(t)); return s.length ? s : ["Stage 1", "Stage 2"]; })();
const PANEL = (B.people || []).filter((p) => p.team !== "sm" && p.n && !/sonder/i.test(p.r || "")).map((p) => ({ n: p.n, stages: p.stages || [] }));
const MYNAME = c.contact && !c.isStaff ? c.contact.full_name : null;
const canEdit = c.canEdit;
const OUT = { through: ["Through", "ok"], hold: ["On hold", "warn"], no: ["Not progressing", ""] };
const CALL = { through: ["Through", "var(--ok)", "var(--ok-bg)"], talk: ["Talk it through", "var(--warn)", "var(--warn-bg)"], no: ["Not progressing", "var(--bad)", "var(--bad-bg)"] };
const STEPS = () => [["approved", `${(c.client && (c.client.demo_short || c.client.name)) || "You"} approve the offer`], ["offered", "We make the offer"], ["accepted", "{first} accepts"], ["signed", "Contract signed"], ["resigned", "{first} hands in their notice"], ["started", "First day"]];
const low = (s) => String(s || "").trim().toLowerCase();
const first = (s) => String(s || "").split(" ")[0];

let cands = [], ivs = [], fbs = [], offers = [], who = [], photos = {};
async function load() {
  const sid = c.search.id;
  const [{ data: cs }, { data: is }, { data: fs }, { data: os }, { data: ws }] = await Promise.all([
    sb.from("search_candidates").select("*").eq("search_id", sid).order("sort"),
    sb.from("search_interviews").select("*").eq("search_id", sid),
    sb.from("interview_feedback").select("*").eq("search_id", sid),
    sb.from("search_offers").select("*").eq("search_id", sid),
    sb.rpc("feedback_status", { p_search: sid })
  ]);
  who = (ws || []).map((w) => Object.assign({}, w, { panellist: fill(w.panellist) }));
  cands = cs || [];
  ivs = (is || []).map((i) => Object.assign({}, i, { panel: fill(i.panel || []), place: fill(i.place || ""), pack: fill(i.pack || {}) })).sort((a, b) => String(a.starts_at || "").localeCompare(String(b.starts_at || "")));
  fbs = (fs || []).map((f) => Object.assign({}, f, { panellist: fill(f.panellist), note: fill(f.note || "") }));
  offers = os || [];
  await Promise.all(cands.filter((x) => x.photo_path && !photos[x.id]).map(async (x) => { photos[x.id] = await Y.fileUrl(x.photo_path, 3600); }));
}

/* ---------- Small helpers ---------- */
const TZ = { timeZone: "Europe/London" };
const day = (ts) => new Date(ts).toLocaleDateString("en-GB", Object.assign({ weekday: "short", day: "numeric", month: "short" }, TZ));
const time = (ts) => new Date(ts).toLocaleTimeString("en-GB", Object.assign({ hour: "2-digit", minute: "2-digit" }, TZ));
const dShort = (ts) => new Date(ts).toLocaleDateString("en-GB", Object.assign({ day: "numeric", month: "short" }, TZ));
const isPast = (i) => i.starts_at && new Date(i.starts_at) <= new Date();
const live = (i) => i.status !== "cancelled";
const cand = (id) => cands.find((x) => x.id === id) || { full_name: "Candidate", scores: [] };
const fbOf = (i) => fbs.filter((f) => f.interview_id === i.id);
const sent = (i) => fbOf(i).filter((f) => f.status === "sent");
const sentNames = (i) => who.filter((w) => w.interview_id === i.id && w.status === "sent").map((w) => w.panellist);
const onPanel = (i) => !!MYNAME && (i.panel || []).some((n) => low(n) === low(MYNAME));
const mine = (i) => fbOf(i).find((f) => low(f.panellist) === low(MYNAME));
const ivAt = (cid, stage) => ivs.filter((i) => i.candidate_id === cid && i.stage === stage && live(i)).slice(-1)[0] || ivs.filter((i) => i.candidate_id === cid && i.stage === stage).slice(-1)[0];
const canDecide = (i) => !c.preview && (c.isStaff || c.isAdmin || onPanel(i)) && !c.demo;
const heat = (v) => { const a = [0, .12, .28, .48, .7, .92][Math.max(0, Math.min(5, +v || 0))]; return { bg: `color-mix(in srgb,var(--brand) ${Math.round(a * 100)}%,#fff)`, fg: v >= 4 ? "#fff" : "#1C2E38" }; };
const tile = (v, need, title) => { const h = heat(v); return `<span title="${esc(title || "")}" style="width:34px;height:30px;border-radius:7px;display:inline-flex;align-items:center;justify-content:center;font-weight:600;font-size:12.5px;background:${h.bg};color:${h.fg};${need && +v < need ? "box-shadow:inset 0 0 0 2px var(--accent)" : ""}">${esc(v == null || v === "" ? "–" : v)}</span>`; };
const avatar = (x, size) => photos[x.id] ? `<img src="${esc(photos[x.id])}" alt="" style="width:${size}px;height:${size}px;border-radius:50%;object-fit:cover;flex:none">` : `<span class="av" style="width:${size}px;height:${size}px;font-size:${Math.round(size / 3.2)}px;background:var(--brand);color:var(--on-brand)">${esc(Y.initials(x.full_name))}</span>`;
const person = (n, ok) => `<span class="av" title="${esc(n)}" style="width:28px;height:28px;font-size:10px;${ok ? "background:var(--ok-bg);color:var(--ok);border:1.5px solid var(--ok)" : "background:#fff;border:1px solid var(--line2)"}">${esc(Y.initials(n))}</span>`;
const joinNames = (n) => n.length < 2 ? n.join("") : n.slice(0, -1).join(", ") + " and " + n[n.length - 1];
const budgetHi = () => +(((c.pages.market || {}).pay || {}).budget_hi) || 0;
// The stage in hand: the earliest with interviews still to decide, else the latest used
function curStage() {
  const open = STAGES.find((s) => ivs.some((i) => i.stage === s && live(i) && !i.outcome));
  const used = STAGES.filter((s) => ivs.some((i) => i.stage === s && live(i)));
  return open || (used.length ? used[used.length - 1] : STAGES[0]);
}

/* ---------- The page ---------- */
function cell(x, stage) {
  const i = ivAt(x.id, stage);
  if (!i) return `<span class="muted">–</span>`;
  if (!live(i)) return `<span class="chip">Cancelled</span>`;
  if (i.outcome) { const o = OUT[i.outcome]; return `<span class="chip ${o[1]}">${o[0]}</span>`; }
  if (!isPast(i)) return `<span class="chip brand">${i.starts_at ? esc(day(i.starts_at) + ", " + time(i.starts_at)) : "To book"}</span>`;
  const n = (i.panel || []).length, s = sentNames(i).length;
  return s >= n && n ? `<span class="chip acc">To decide</span>` : `<span class="chip warn">Feedback ${s} of ${n || "?"}</span>`;
}
function offerCell(x) {
  const o = offers.find((k) => k.candidate_id === x.id); if (!o) return `<span class="muted">–</span>`;
  const st = o.steps || {};
  if (st.started) return `<span class="chip ok">Started</span>`;
  if (st.accepted) return `<span class="chip ok">Accepted</span>`;
  if (st.offered) return `<span class="chip brand">Offer made</span>`;
  if (o.approved_at) return `<span class="chip ok">Approved</span>`;
  return `<span class="chip acc">To approve</span>`;
}

function draw() {
  const now = new Date();
  const S = P(), cur = curStage();
  const upcoming = ivs.filter((i) => live(i) && i.starts_at && new Date(i.starts_at) > now);
  const recentPast = ivs.filter((i) => live(i) && isPast(i)).slice().reverse();
  const mineList = recentPast.filter(onPanel).slice(0, 6);
  const chase = canEdit ? recentPast.filter((i) => !i.outcome && (i.panel || []).some((n) => !sentNames(i).some((f) => low(f) === low(n)))).slice(0, 6) : [];
  const rows = cands.filter((x) => ivs.some((i) => i.candidate_id === x.id) || offers.some((o) => o.candidate_id === x.id));
  const atCur = rows.filter((x) => { const i = ivAt(x.id, cur); return i && live(i); });
  const stageBar = `<div style="display:grid;grid-template-columns:repeat(${STAGES.length + 1},minmax(0,140px));gap:8px;margin-top:22px;font-size:12px">${STAGES.concat(["Offer"]).map((s) => { const on = s === cur && !offers.length || (s === "Offer" && offers.length); return `<div style="border-top:3px solid ${on ? "#fff" : "rgba(255,255,255,.3)"};padding-top:8px;${on ? "font-weight:600" : "opacity:.8"}">${on ? "Now · " : ""}${esc(s)}</div>`; }).join("")}</div>`;
  const sub = S.sub || (ivs.length ? "" : "Interviews show here once they are booked.");
  const title = S.headline || (offers.length ? "Through to offer" : ivs.length ? (/interview/i.test(cur) ? cur : cur + " interviews") : "Client Interviews");

  const fbRow = (i) => {
    const x = cand(i.candidate_id), f = mine(i);
    const right = f && f.status === "sent" ? `<span class="chip ok">Sent ${esc(dShort(f.sent_at || f.updated_at))}</span>`
      : f && f.status === "call" ? `<span class="chip brand">Josh will call${f.call_slot ? " · " + esc(f.call_slot) : ""}</span>`
      : `<button type="button" class="b acc" data-fb="${esc(i.id)}"${c.preview ? " disabled" : ""}>Give feedback</button>`;
    return `<div style="display:flex;align-items:center;gap:14px;padding:12px 0;border-top:1px solid var(--line)">${avatar(x, 36)}<div style="flex:1;min-width:0"><div style="font-weight:600">${esc(x.full_name)}</div><div class="small muted">${esc(i.stage)} · ${i.starts_at ? "Interviewed " + esc(dShort(i.starts_at)) : ""}</div></div>${right}</div>`;
  };
  const chaseRow = (i) => {
    const x = cand(i.candidate_id); const done = sent(i).map((f) => low(f.panellist));
    const owe = (i.panel || []).filter((n) => !done.includes(low(n)));
    const calls = fbOf(i).filter((f) => f.status === "call");
    return `<div style="display:flex;align-items:center;gap:14px;padding:12px 0;border-top:1px solid var(--line)">${avatar(x, 36)}<div style="flex:1;min-width:0"><div style="font-weight:600">${esc(x.full_name)} · ${esc(i.stage)}</div><div class="small muted">${calls.length ? esc(calls.map((f) => f.panellist + " wants a call" + (f.call_slot ? " (" + f.call_slot + ")" : "")).join(" · ")) : "Still to send: " + esc(joinNames(owe))}</div></div><button type="button" class="b sm" data-fb="${esc(i.id)}">Add from a call</button></div>`;
  };
  const upRow = (i) => {
    const x = cand(i.candidate_id);
    return `<div style="display:flex;align-items:center;gap:14px;padding:12px 0;border-top:1px solid var(--line)"><div style="width:52px;text-align:center;background:var(--tint);border-radius:10px;padding:6px 0;flex:none"><div style="font-size:11px;color:var(--mut);font-weight:600;text-transform:uppercase">${esc(day(i.starts_at).split(" ")[0])}</div><div style="font-size:18px;font-weight:700;line-height:1.1">${esc(new Date(i.starts_at).toLocaleDateString("en-GB", Object.assign({ day: "numeric" }, TZ)))}</div></div>
      <div style="flex:1;min-width:0"><div style="font-weight:600">${esc(x.full_name)} · ${esc(i.stage)}</div><div class="small muted">${esc(time(i.starts_at))}${i.place ? " · " + esc(i.place) : ""}</div></div>
      <span style="display:flex">${(i.panel || []).map((n, k) => `<span style="margin-left:${k ? -8 : 0}px">${person(n)}</span>`).join("")}</span>
      <button type="button" class="b sm" data-pack="${esc(i.id)}">Interview pack</button>${canEdit ? `<button type="button" class="edit" data-iv="${esc(i.id)}">Edit</button>` : ""}</div>`;
  };
  const leftCard = canEdit ? (chase.length ? `<section class="card need"><div class="hd"><h2>Feedback to chase</h2></div><div style="margin-top:-12px">${chase.map(chaseRow).join("")}</div></section>` : "")
    : (mineList.length ? `<section class="card need"><div class="hd"><h2>Your feedback</h2></div><div style="margin-top:-12px">${mineList.map(fbRow).join("")}</div></section>` : "");
  const rightCard = `<section class="card"><div class="hd"><h2>Coming up</h2>${canEdit ? `<button type="button" class="edit" data-book>+ Book an interview</button>` : ""}</div><div style="margin-top:-12px">${upcoming.slice(0, 5).map(upRow).join("") || `<p class="muted small" style="padding-top:12px">Nothing booked yet.</p>`}</div></section>`;
  const grid = `${STAGES.length + 1}`;
  const gcols = `minmax(230px,2.2fr) repeat(${grid},minmax(110px,1fr)) 90px`;

  main.innerHTML = `${Y.hero(c, { page: "interviews", kick: "Client Interviews", title, body: (sub ? `<p class="sub">${esc(sub)}</p>` : "") + stageBar, acts: Y.editBtn(c, "top") })}
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(420px,1fr));gap:30px">${leftCard}${rightCard}</div>
  <section class="card"><div class="hd"><h2>Where everyone is</h2>${atCur.length > 1 ? `<button type="button" class="b sm line" data-compare="${esc(cur)}" style="border-color:var(--brand);color:var(--brand-ink)">Compare ${esc(cur)}</button>` : ""}</div>
    ${rows.length ? `<div style="overflow-x:auto"><div style="min-width:${300 + (STAGES.length + 1) * 130}px">
      <div style="display:grid;grid-template-columns:${gcols};gap:12px;padding:2px 0 10px;font-size:12px;font-weight:600;color:var(--brand-ink);border-bottom:1px solid var(--line)"><div>Candidate</div>${STAGES.map((s) => `<div>${esc(s)}</div>`).join("")}<div>Offer</div><div></div></div>
      ${rows.map((x) => `<div style="display:grid;grid-template-columns:${gcols};gap:12px;align-items:center;padding:12px 0;border-bottom:1px solid var(--line)">
        <div style="display:flex;gap:12px;align-items:center;min-width:0">${avatar(x, 36)}<div style="min-width:0"><div style="font-weight:600">${esc(x.full_name)}</div><div class="small muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc([x.role_title, x.company].filter(Boolean).join(", "))}</div></div></div>
        ${STAGES.map((s) => `<div>${cell(x, s)}</div>`).join("")}<div>${offerCell(x)}</div>
        <div><button type="button" class="b sm" data-cand="${esc(x.id)}">Open →</button></div></div>`).join("")}
    </div></div>` : `<p class="muted small">Candidates show here once their first interview is booked.${canEdit ? " Use + Book an interview." : ""}</p>`}
  </section>`;
}

/* ---------- Pop-outs ---------- */
function openPanel(label, html, wide) {
  Y.closePanels();
  const scrim = document.createElement("div"); scrim.className = "scrim";
  const p = document.createElement("aside"); p.className = "panel" + (wide ? " wide" : ""); p.setAttribute("role", "dialog"); p.setAttribute("aria-label", label);
  if (!wide) p.style.width = "min(620px,100%)";
  p.innerHTML = html;
  document.body.append(scrim, p);
  const close = () => { scrim.remove(); p.remove(); };
  scrim.addEventListener("click", close);
  p.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) close(); });
  return { p, close };
}
const head = (x, kick, kickColor, line, extra) => `<div class="ph" style="padding:24px 28px 18px;gap:16px">${avatar(x, 52)}<div style="flex:1;min-width:0"><div class="small" style="letter-spacing:.12em;text-transform:uppercase;font-weight:600;color:${kickColor || "var(--brand-ink)"}">${kick}</div><div style="font-size:22px;font-weight:700;letter-spacing:-.01em;margin-top:2px">${esc(x.full_name)}</div><div class="small muted" style="font-size:13px">${line}</div>${extra || ""}</div><button type="button" class="x" data-close aria-label="Close">×</button></div>`;
const h3 = (t, right) => `<div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-bottom:8px"><h3 style="margin:0;font-size:15px">${t}</h3>${right || ""}</div>`;

// Before: the interview pack
function packPanel(id) {
  const i = ivs.find((k) => k.id === id); if (!i) return;
  const x = cand(i.candidate_id), K = i.pack || {}, sc = x.scores || [];
  const others = (i.panel || []).filter((n) => low(n) !== low(MYNAME));
  const probes = (K.probe || []).filter((p) => p && p.area).length ? K.probe.filter((p) => p && p.area)
    : COMPS.map((k, j) => ({ area: k.k, j })).filter((p) => sc[p.j] != null && +sc[p.j] < COMPS[p.j].need);
  const idx = (a) => COMPS.findIndex((k) => low(k.k) === low(a));
  const strong = COMPS.map((k, j) => ({ k: k.k, v: sc[j], need: k.need })).filter((s) => s.v != null && s.v !== "" && +s.v >= s.need && !probes.some((p) => low(p.area) === low(s.k)));
  const m = /£(\d+)k/.exec(x.package || ""); const over = budgetHi() && m && +m[1] > budgetHi(); const longN = /6/.test(x.notice || "");
  const know = [["Notice", x.notice, longN], ["Looking for", x.package, over]].filter((r) => r[1]).concat((K.know || []).map((t) => ["", t, false]));
  const body = `
    ${probes.length ? `<div>${h3("Where to probe")}<div style="display:grid;gap:8px">${probes.map((p) => { const j = p.j != null ? p.j : idx(p.area); const v = sc[j], need = j >= 0 ? COMPS[j].need : 0; return `<div class="inner" style="display:grid;gap:6px"><div style="display:flex;justify-content:space-between;gap:10px;align-items:center"><b style="font-size:14px">${esc(p.area)}</b>${v != null && v !== "" ? `<span class="chip warn">We scored ${esc(v)} · Role needs ${esc(need)}</span>` : ""}</div>${p.why ? `<div style="font-size:13px;color:var(--soft)">${esc(p.why)}</div>` : ""}${p.q ? `<div style="font-size:13px;border-left:3px solid var(--brand);padding-left:10px">${esc(p.q)}</div>` : ""}</div>`; }).join("")}</div></div>` : ""}
    ${strong.length ? `<div>${h3("Already strong")}<div style="display:flex;flex-wrap:wrap;gap:6px">${strong.map((s) => `<span class="chip ${+s.v >= 5 ? "ok" : "brand"}" style="font-size:12px">${esc(s.k)} · ${esc(s.v)}</span>`).join("")}</div></div>` : ""}
    ${(K.questions || []).length ? `<div>${h3("Questions to ask")}<ol style="margin:0;padding-left:18px;display:grid;gap:6px;font-size:13.5px">${K.questions.map((q) => `<li>${esc(q)}</li>`).join("")}</ol></div>` : ""}
    ${know.length ? `<div>${h3("Worth knowing")}${know.map(([k, v, flag]) => `<div style="display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid var(--line);font-size:13.5px">${k ? `<span class="muted">${esc(k)}</span>` : ""}<span style="${flag ? "color:var(--accent-ink);font-weight:600" : k ? "font-weight:600" : ""}">${esc(v)}${flag && k === "Looking for" ? ", above the range" : ""}</span></div>`).join("")}</div>` : ""}
    ${K.cand_view ? `<div>${h3(`How ${esc(first(x.full_name))} feels going in`)}<div style="display:flex;gap:12px;align-items:flex-start"><span class="av" style="background:var(--accent);color:#fff;width:32px;height:32px">JF</span><div><div style="font-size:13.5px">${esc(K.cand_view)}</div>${K.cand_view_at ? `<div class="small muted" style="margin-top:2px">${esc(K.cand_view_at)}</div>` : ""}</div></div></div>` : ""}
    ${!probes.length && !strong.length && !know.length && !K.cand_view ? `<p class="muted small">The pack fills in once we have added our notes.</p>` : ""}`;
  const line = `${i.starts_at ? esc(day(i.starts_at) + ", " + time(i.starts_at)) : "Date to be agreed"}${i.place ? " · " + esc(i.place) : ""}${others.length ? " · With " + esc(joinNames(others)) : ""}`;
  const { p } = openPanel("Interview pack: " + x.full_name, `${head(x, "Interview pack · " + esc(i.stage), null, line)}
    <div class="pb" style="padding:22px 28px;gap:24px;display:flex;flex-direction:column">${body}</div>
    <div class="pf" style="padding:14px 28px"><div style="display:flex;gap:8px;justify-content:flex-end">${canEdit ? `<button type="button" class="edit" data-iv="${esc(i.id)}">Edit pack</button><span style="flex:1"></span>` : ""}${x.cv_path ? `<button type="button" class="b" data-cv>Full CV</button>` : ""}<button type="button" class="b pri" data-print>Download pack</button></div></div>`);
  p.addEventListener("click", (e) => {
    if (e.target.closest("[data-cv]")) return Y.viewDoc(x.full_name + ": CV", x.cv_path);
    if (e.target.closest("[data-print]")) return printPack(x.full_name + " · " + i.stage, line, body);
    const ed = e.target.closest("[data-iv]"); if (ed) editInterview(ivs.find((k) => k.id === ed.dataset.iv));
  });
}
function printPack(title, line, body) {
  const w = window.open("", "_blank"); if (!w) return alert("Allow pop-ups to download the pack.");
  w.document.write(`<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><title>Interview pack: ${esc(title)}</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;600;700&display=swap"><link rel="stylesheet" href="/search-rooms/app.css"><style>body{background:#fff;padding:32px;max-width:720px;margin:0 auto}.chip{border:1px solid #ccc}</style></head><body><div class="small" style="letter-spacing:.12em;text-transform:uppercase;font-weight:600">Interview pack · ${esc(c.search.title)}</div><h1 style="font-size:26px;margin:6px 0 2px">${esc(title)}</h1><p class="muted" style="margin-bottom:20px">${line}</p><div style="display:grid;gap:22px">${body}</div><p class="small muted" style="margin-top:28px">Sonder &amp; Metric · confidential</p><script>setTimeout(function(){print()},600)<\/script></body></html>`);
  w.document.close();
}

// After: feedback. A panel member scores it, or asks Josh to call. Staff add feedback taken on a call.
function feedbackPanel(id, asName, tab) {
  const i = ivs.find((k) => k.id === id); if (!i) return;
  const x = cand(i.candidate_id);
  const staffMode = c.isStaff && !c.preview;
  const panel = i.panel || [];
  const who = staffMode ? (asName || panel.find((n) => !sent(i).some((f) => low(f.panellist) === low(n))) || panel[0]) : MYNAME;
  if (!who) return alert("Add the panel to this interview first.");
  const f = fbOf(i).find((k) => low(k.panellist) === low(who)) || {};
  const st = { scores: COMPS.map((_, j) => (f.scores || [])[j] == null ? null : +f.scores[j]), call: f.call || "", note: f.note || "", tab: tab || "score", slot: "" };
  const others = sent(i).filter((k) => low(k.panellist) !== low(who));
  const othersSent = sentNames(i).filter((n) => low(n) !== low(who));
  const iSent = f.status === "sent";
  const slots = (() => { const out = [], d = new Date(); const fmt = (dt, label, hh, mm) => { const t = new Date(dt); t.setHours(hh, mm, 0, 0); return t > new Date() ? out.push(label + ", " + String(hh).padStart(2, "0") + ":" + String(mm).padStart(2, "0")) : 0; }; fmt(d, "Today", 16, 0); const t1 = new Date(d.getTime() + 864e5); while ([0, 6].includes(t1.getDay())) t1.setDate(t1.getDate() + 1); const lab = t1.toLocaleDateString("en-GB", { weekday: "long" }); fmt(t1, lab, 9, 0); fmt(t1, lab, 12, 30); fmt(t1, lab, 16, 0); return out.slice(0, 3); })();
  const draw2 = () => {
    const tabs = staffMode ? "" : `<div style="padding:14px 28px 0"><div class="tabs" role="tablist" style="display:grid;grid-template-columns:1fr 1fr"><button type="button" role="tab" data-tab="score" aria-selected="${st.tab === "score"}" style="height:42px">Score it now</button><button type="button" role="tab" data-tab="talk" aria-selected="${st.tab === "talk"}" style="height:42px">Talk it through with Josh</button></div></div>`;
    const scoreBody = `<div>${h3("Score against the brief", `<span class="small muted">Orange outline: what the role needs</span>`)}${COMPS.map((k, j) => `<div style="display:flex;align-items:center;gap:12px;padding:8px 0;border-bottom:1px solid var(--line)"><div style="flex:1;font-size:13.5px;font-weight:500">${esc(k.k)}</div><div style="display:flex;gap:6px" role="group" aria-label="${esc(k.k)}">${[1, 2, 3, 4, 5].map((n) => { const on = st.scores[j] === n; return `<button type="button" data-sc="${j}" data-n="${n}" aria-pressed="${on}" aria-label="${esc(k.k)}: ${n}" style="font:600 13px Poppins,sans-serif;width:42px;height:40px;border-radius:8px;cursor:pointer;${on ? `background:var(--brand);color:var(--on-brand);border:2px solid ${n === k.need ? "var(--accent)" : "var(--brand)"}` : `background:#fff;color:var(--ink);border:${n === k.need ? "2px dashed var(--accent)" : "1px solid var(--line2)"}`}">${n}</button>`; }).join("")}</div></div>`).join("")}</div>
      <div>${h3(staffMode ? esc(first(who)) + "’s call" : "Your call")}<div class="g3">${Object.entries(CALL).map(([k, [l, fg, bg]]) => `<button type="button" data-call="${k}" aria-pressed="${st.call === k}" style="font:600 13px Poppins,sans-serif;min-height:46px;border-radius:10px;cursor:pointer;${st.call === k ? `background:${bg};color:${fg};border:2px solid ${fg}` : "background:#fff;color:var(--ink);border:1px solid var(--line2)"}">${l}</button>`).join("")}</div></div>
      <div><label class="f" for="fbnote" style="font-size:15px;font-weight:600">A note for the panel (optional)<textarea id="fbnote" rows="4" placeholder="What stood out, and anything to test at the next stage">${esc(st.note)}</textarea></label><p class="small muted" style="margin-top:6px">Keep it to what was seen and heard against the role. Candidates can ask to see interview notes.</p></div>
      ${!staffMode && !iSent && othersSent.length ? `<div class="inner" style="display:flex;gap:10px;align-items:center;font-size:13px;color:var(--soft)">${Y.ICON.lock}<span>${esc(joinNames(othersSent.map(first)))} ${othersSent.length > 1 ? "have" : "has"} sent their scores. You’ll see them once you send yours.</span></div>` : ""}
      ${(iSent || staffMode) && others.length ? `<div>${h3("The rest of the panel")}${others.map((k) => `<div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--line);flex-wrap:wrap"><b style="font-size:13px;width:120px">${esc(k.panellist)}</b><span style="display:flex;gap:4px">${COMPS.map((cp, j) => tile((k.scores || [])[j], cp.need, cp.k)).join("")}</span>${k.call ? `<span class="chip" style="background:${CALL[k.call][2]};color:${CALL[k.call][1]};border:0">${CALL[k.call][0]}</span>` : ""}</div>`).join("")}</div>` : ""}`;
    const talkBody = `<p style="font-size:14px;color:var(--soft)">Josh rings you, asks the same questions, and adds your scores and notes here for you to check.</p>
      <div>${h3("When suits you?")}<div class="g3">${slots.map((s) => `<button type="button" data-slot="${esc(s)}" aria-pressed="${st.slot === s}" style="font:600 13px Poppins,sans-serif;min-height:46px;border-radius:10px;cursor:pointer;${st.slot === s ? "background:color-mix(in srgb,var(--brand) 10%,#fff);color:var(--brand-ink);border:2px solid var(--brand)" : "background:#fff;color:var(--ink);border:1px solid var(--line2)"}">${esc(s)}</button>`).join("")}</div>
      <label class="f" for="slotother" style="margin-top:10px">Or another time<input id="slotother" placeholder="e.g. Thursday after 2pm" value="${esc(slots.includes(st.slot) ? "" : st.slot)}"></label></div>`;
    const foot = staffMode ? `<button type="button" class="b pri" data-save="call">Save ${esc(first(who))}’s feedback</button>`
      : st.tab === "talk" ? `<button type="button" class="b pri" data-ask${c.preview || c.demo ? " disabled" : ""}>Ask Josh to call</button>`
      : `${iSent ? "" : `<button type="button" class="b" data-save="draft"${c.preview || c.demo ? " disabled" : ""}>Save for later</button>`}<button type="button" class="b pri" data-save="send"${c.preview || c.demo ? " disabled" : ""}>${iSent ? "Update my feedback" : "Send feedback"}</button>`;
    const pick = staffMode && panel.length > 1 ? `<label class="f" style="margin-top:10px;max-width:320px">Feedback from<select data-who>${panel.map((n) => `<option ${low(n) === low(who) ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>` : "";
    return `${head(x, esc(i.stage) + (staffMode ? " · From a call" : " · Your feedback"), "var(--accent-ink)", `${i.starts_at ? "Interviewed " + esc(dShort(i.starts_at)) : ""}${panel.length ? " with " + esc(joinNames(panel.filter((n) => low(n) !== low(who)))) : ""}`, pick)}
      ${tabs}<div class="pb" style="padding:20px 28px;gap:22px;display:flex;flex-direction:column">${st.tab === "talk" && !staffMode ? talkBody : scoreBody}</div>
      <div class="pf" style="padding:14px 28px"><div style="display:flex;gap:8px;justify-content:flex-end">${foot}</div><div class="small muted" data-st></div></div>`;
  };
  const { p, close } = openPanel("Feedback: " + x.full_name, draw2());
  const redraw = () => { const n = p.querySelector("#fbnote"); if (n) st.note = n.value; p.innerHTML = draw2(); };
  p.addEventListener("change", (e) => { if (e.target.matches("[data-who]")) { close(); feedbackPanel(id, e.target.value); } });
  p.addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.tab) { st.tab = b.dataset.tab; return redraw(); }
    if (b.dataset.sc) { const j = +b.dataset.sc, n = +b.dataset.n; st.scores[j] = st.scores[j] === n ? null : n; return redraw(); }
    if (b.dataset.call) { st.call = st.call === b.dataset.call ? "" : b.dataset.call; return redraw(); }
    if (b.dataset.slot) { st.slot = b.dataset.slot; return redraw(); }
    const msg = p.querySelector("[data-st]");
    if (b.hasAttribute("data-ask")) {
      const other = (p.querySelector("#slotother") || {}).value || ""; const slot = other.trim() || st.slot;
      if (!slot) { msg.textContent = "Choose a time that suits you."; return; }
      b.disabled = true; msg.textContent = "Sending…";
      const { error } = await sb.rpc("request_call", { p_interview: i.id, p_slot: slot });
      if (error) { b.disabled = false; msg.textContent = "Could not send: " + error.message; return; }
      await load(); draw(); close(); return;
    }
    if (b.dataset.save) {
      st.note = (p.querySelector("#fbnote") || {}).value || "";
      const mode = b.dataset.save;
      if (mode !== "draft" && st.scores.some((v) => v == null) && !confirm("Some areas are not scored yet. Send anyway?")) return;
      b.disabled = true; msg.textContent = "Saving…";
      let error;
      if (mode === "call") {
        const row = { interview_id: i.id, search_id: c.search.id, panellist: who, source: "call", entered_by: c.user.id, scores: st.scores, call: st.call || null, note: st.note, status: "sent", sent_at: new Date().toISOString(), updated_at: new Date().toISOString() };
        ({ error } = f.id ? await sb.from("interview_feedback").update(row).eq("id", f.id) : await sb.from("interview_feedback").insert(row));
      } else {
        ({ error } = await sb.rpc("submit_feedback", { p_interview: i.id, p_scores: st.scores, p_call: st.call || "", p_note: st.note, p_send: mode === "send" }));
      }
      if (error) { b.disabled = false; msg.textContent = "Could not save: " + error.message; return; }
      await load(); draw();
      if (mode === "send") { close(); feedbackPanel(id, null, "score"); } else close();
    }
  });
}

// End of a stage: everyone side by side
function comparePanel(stage) {
  const list = cands.map((x) => ({ x, i: ivAt(x.id, stage) })).filter((r) => r.i && live(r.i));
  if (!list.length) return;
  const names = [...new Set(list.flatMap((r) => r.i.panel || []))];
  const pairs = list.map((r) => ({ ...r, fb: names.map((n) => sent(r.i).find((f) => low(f.panellist) === low(n))) }));
  const cols = `minmax(170px,1.3fr) 70px repeat(${list.length},minmax(150px,1fr))`;
  const scoreRow = (k, j) => `<div style="display:grid;grid-template-columns:${cols};gap:12px;align-items:center;padding:9px 0;border-bottom:1px solid var(--line)"><div style="font-size:13.5px;font-weight:500">${esc(k.k)}</div><div><span class="cell t" style="width:40px;height:32px;display:inline-flex">${esc(k.need)}</span></div>
    ${pairs.map((r) => { const v = r.fb.map((f) => (f && f.scores ? f.scores[j] : null)).filter((s) => s != null && s !== ""); const split = v.length > 1 && Math.max(...v) - Math.min(...v) >= 2; return `<div style="display:flex;gap:5px;align-items:center;flex-wrap:wrap">${r.fb.map((f, n) => f ? tile((f.scores || [])[j], k.need, names[n] + ": " + ((f.scores || [])[j] ?? "not scored")) : "").join("") || `<span class="small muted">No scores yet</span>`}${split ? `<span class="chip bad" style="font-size:10.5px">Views differ</span>` : ""}</div>`; }).join("")}</div>`;
  const callChip = (r) => { const cs = r.fb.filter(Boolean).map((f) => f.call).filter(Boolean); if (!cs.length) return `<span class="small muted">Not yet</span>`; const u = [...new Set(cs)]; if (u.length === 1) return `<span class="chip" style="background:${CALL[u[0]][2]};color:${CALL[u[0]][1]};border:0">${cs.length > 1 ? "All: " : ""}${CALL[u[0]][0]}</span>`; return `<span class="chip warn">${u.map((k) => cs.filter((v) => v === k).length + " " + (k === "through" ? "through" : k === "talk" ? "talk" : "no")).join(" · ")}</span>`; };
  const outBtns = (r) => canDecide(r.i) && isPast(r.i) ? `<div style="display:flex;gap:4px;flex-wrap:wrap">${Object.entries(OUT).map(([k, [l, cls]]) => `<button type="button" class="b sm" data-out="${esc(r.i.id)}" data-v="${k}" aria-pressed="${r.i.outcome === k}" style="${r.i.outcome === k ? "background:var(--brand);color:var(--on-brand);border-color:var(--brand)" : ""}">${l}</button>`).join("")}</div>` : r.i.outcome ? `<span class="chip ${OUT[r.i.outcome][1]}">${OUT[r.i.outcome][0]}</span>` : `<span class="small muted">Not decided</span>`;
  const noteKey = stage.replace(/\./g, ""); const note = (P().notes || {})[noteKey];
  const html = `<div class="ph" style="padding:24px 28px 18px"><div style="flex:1"><div class="small" style="letter-spacing:.12em;text-transform:uppercase;font-weight:600;color:var(--brand-ink)">${esc(stage)} · Side by side</div><div style="font-size:22px;font-weight:700;margin-top:2px">Who goes through?</div><div class="small muted" style="font-size:13px">Each tile is one panel member’s score (${esc(joinNames(names.map(first)))}). An orange edge is below what the role needs.</div></div><button type="button" class="x" data-close aria-label="Close">×</button></div>
    <div class="pb" style="padding:18px 28px;gap:0"><div style="overflow-x:auto"><div style="min-width:${260 + list.length * 160}px">
      <div style="display:grid;grid-template-columns:${cols};gap:12px;padding:0 0 12px;border-bottom:1px solid var(--line);font-size:12px;font-weight:600;color:var(--brand-ink)"><div>Area</div><div>Needs</div>${list.map((r) => `<div style="display:flex;gap:8px;align-items:center">${avatar(r.x, 28)}<span style="color:var(--ink);font-size:13px">${esc(r.x.full_name)}</span></div>`).join("")}</div>
      ${COMPS.map(scoreRow).join("")}
      <div style="display:grid;grid-template-columns:${cols};gap:12px;align-items:center;padding:12px 0;border-bottom:1px solid var(--line)"><div style="font-size:13.5px;font-weight:600">The panel’s call</div><div></div>${pairs.map((r) => `<div>${callChip(r)}</div>`).join("")}</div>
      <div style="display:grid;grid-template-columns:${cols};gap:12px;align-items:start;padding:12px 0;border-bottom:1px solid var(--line)"><div style="font-size:13.5px;font-weight:600">How keen they are</div><div></div>${pairs.map((r) => `<div style="font-size:13px;color:var(--soft)">${esc(r.i.cand_after || "")}</div>`).join("")}</div>
      <div style="display:grid;grid-template-columns:${cols};gap:12px;align-items:center;padding:12px 0"><div style="font-size:13.5px;font-weight:600">Decision</div><div></div>${pairs.map((r) => `<div>${outBtns(r)}</div>`).join("")}</div>
    </div></div>
    ${note ? `<div class="inner" style="display:flex;gap:12px;align-items:flex-start;margin-top:14px"><span class="av" style="background:var(--accent);color:#fff;width:32px;height:32px">JF</span><div style="font-size:13.5px">${esc(note)}</div></div>` : ""}</div>
    <div class="pf" style="padding:14px 28px"><div style="display:flex;gap:8px;justify-content:flex-end">${canEdit ? `<button type="button" class="edit" data-note>${note ? "Edit our note" : "+ Add our note"}</button><span style="flex:1"></span>` : ""}<a class="b line" href="mailto:josh@sonderandmetric.com?subject=${encodeURIComponent(stage + " · " + c.search.title)}" style="border-color:var(--brand);color:var(--brand-ink)">Book a call with Josh</a></div><div class="small muted" data-st></div></div>`;
  const { p, close } = openPanel(stage + ": side by side", html, true);
  p.addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.out) { const cur = ivs.find((k) => k.id === b.dataset.out); const v = cur.outcome === b.dataset.v ? null : b.dataset.v; b.disabled = true; const { error } = await sb.rpc("set_outcome", { p_interview: b.dataset.out, p_outcome: v }); if (error) { b.disabled = false; p.querySelector("[data-st]").textContent = "Could not save: " + error.message; return; } await load(); draw(); close(); comparePanel(stage); }
    if (b.hasAttribute("data-note")) { close(); Y.openEditor({ title: "Our note on " + stage, fields: [{ k: "t", label: "Shown at the foot of the side-by-side view", type: "textarea" }], value: { t: note || "" }, onSave: async (v) => { await Y.savePages(c, "interviews.notes." + noteKey, v.t || ""); draw(); comparePanel(stage); } }); }
  });
}

// One candidate: every interview, the panel's feedback, the decision, then the offer
function candPanel(id) {
  const x = cand(id);
  const list = ivs.filter((i) => i.candidate_id === id).sort((a, b) => STAGES.indexOf(a.stage) - STAGES.indexOf(b.stage) || String(a.starts_at).localeCompare(String(b.starts_at)));
  const o = offers.find((k) => k.candidate_id === id);
  const ivBlock = (i) => {
    const vis = fbOf(i);
    const mineF = mine(i);
    const hidden = onPanel(i) && !(mineF && mineF.status === "sent") && (i.panel || []).length > 1;
    return `<section style="flex:none;border:1px solid var(--line);border-radius:14px;overflow:hidden"><div style="display:flex;align-items:center;gap:10px;padding:12px 16px;background:#F8FAFA;border-bottom:1px solid var(--line);flex-wrap:wrap"><b style="flex:1">${esc(i.stage)}</b><span class="small muted">${i.starts_at ? esc(day(i.starts_at) + ", " + time(i.starts_at)) : "To book"}${i.place ? " · " + esc(i.place) : ""}</span>${!live(i) ? `<span class="chip">Cancelled</span>` : i.outcome ? `<span class="chip ${OUT[i.outcome][1]}">${OUT[i.outcome][0]}${i.outcome_name ? " · " + esc(first(i.outcome_name)) : ""}</span>` : ""}</div>
      <div style="padding:12px 16px;display:grid;gap:10px">
        ${(i.panel || []).map((n) => { const f = vis.find((k) => low(k.panellist) === low(n)); const shown = f && (f.status === "sent" || low(n) === low(MYNAME) || c.isStaff); const didSend = sentNames(i).some((w) => low(w) === low(n)); return `<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">${person(n, didSend)}<b style="font-size:13px;min-width:110px">${esc(n)}</b>${shown && f.status === "sent" ? `<span style="display:flex;gap:4px">${COMPS.map((cp, j) => tile((f.scores || [])[j], cp.need, cp.k)).join("")}</span>${f.call ? `<span class="chip" style="background:${CALL[f.call][2]};color:${CALL[f.call][1]};border:0">${CALL[f.call][0]}</span>` : ""}${f.source === "call" ? `<span class="small muted">from a call</span>` : ""}` : f && f.status === "call" ? `<span class="small muted">Asked for a call${f.call_slot ? ": " + esc(f.call_slot) : ""}</span>` : `<span class="small muted">${didSend ? "Sent" : isPast(i) ? "Not sent yet" : "Interview to come"}</span>`}</div>${shown && f.note ? `<div style="font-size:13px;color:var(--soft);margin:-4px 0 0 38px">${esc(f.note)}</div>` : ""}`; }).join("")}
        ${hidden && sentNames(i).some((n) => low(n) !== low(MYNAME)) ? `<div class="small muted">${Y.ICON.lock} The others’ scores show once you send yours.</div>` : ""}
        ${i.cand_after ? `<div class="inner" style="font-size:13px"><b>How ${esc(first(x.full_name))} found it:</b> ${esc(i.cand_after)}</div>` : ""}
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
          ${live(i) ? `<button type="button" class="b sm" data-pack="${esc(i.id)}">Interview pack</button>` : ""}
          ${live(i) && isPast(i) && onPanel(i) && !(mineF && mineF.status === "sent") ? `<button type="button" class="b sm acc" data-fb="${esc(i.id)}">Give feedback</button>` : ""}
          ${canEdit && live(i) ? `<button type="button" class="b sm" data-fb="${esc(i.id)}">Add from a call</button><button type="button" class="edit" data-iv="${esc(i.id)}">Edit</button>` : ""}
          <span style="flex:1"></span>
          ${live(i) && isPast(i) && canDecide(i) ? Object.entries(OUT).map(([k, [l]]) => `<button type="button" class="b sm" data-out="${esc(i.id)}" data-v="${k}" aria-pressed="${i.outcome === k}" style="${i.outcome === k ? "background:var(--brand);color:var(--on-brand);border-color:var(--brand)" : ""}">${l}</button>`).join("") : ""}
        </div></div></section>`;
  };
  const steps = STEPS();
  const offerBlock = o ? `<section style="flex:none;border:1px solid var(--line);border-radius:14px;padding:16px;display:grid;gap:14px"><div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0;font-size:15px">The offer</h3>${canEdit ? `<button type="button" class="edit" data-offer>Edit offer</button>` : ""}</div>
      <div class="g3">${[["Earns now", o.now_pkg], ["Looking for", o.wants_pkg]].map(([k, v]) => `<div class="inner"><div class="small muted">${k}</div><div style="font-size:16px;font-weight:600">${esc(v || "–")}</div></div>`).join("")}<div class="inner" style="border:1.5px solid var(--brand);background:color-mix(in srgb,var(--brand) 7%,#fff)"><div class="small" style="color:var(--brand-ink);font-weight:600">We suggest</div><div style="font-size:16px;font-weight:700;color:var(--brand-ink)">${esc(o.suggest_pkg || "–")}</div></div></div>
      ${o.notice || o.start_note ? `<div class="small" style="color:var(--soft)">${esc([o.notice ? o.notice + " notice" : "", o.start_note].filter(Boolean).join(" · "))}</div>` : ""}
      ${o.note ? `<div style="font-size:13px">${esc(o.note)}</div>` : ""}
      <div>${steps.map(([k, t], n) => { const done = (o.steps || {})[k]; const nextUp = !done && steps.slice(0, n).every(([kk]) => (o.steps || {})[kk]); const label = t.replace("{first}", first(x.full_name)); return `<div style="display:flex;gap:12px;align-items:center;padding:8px 0;font-size:13.5px;${nextUp ? "color:var(--accent-ink);font-weight:600" : done ? "" : "color:var(--mut)"}">${canEdit && k !== "approved" ? `<button type="button" class="tick${done ? " on" : ""}" data-step="${k}" aria-pressed="${!!done}" aria-label="${esc(label)}">${done ? "✓" : ""}</button>` : `<span class="tick ro${done ? " on" : ""}" aria-hidden="true" style="${nextUp ? "border-color:var(--accent)" : ""}">${done ? "✓" : ""}</span>`}<span style="flex:1">${esc(label)}</span>${done && done.at ? `<span class="small muted">${esc(dShort(done.at))}${done.by ? " · " + esc(first(done.by)) : ""}</span>` : nextUp && k === "approved" ? `<span class="small">Needs you</span>` : ""}</div>`; }).join("")}</div>
      ${!o.approved_at && !c.isStaff ? `<div style="display:flex;justify-content:flex-end"><button type="button" class="b acc" data-approve${c.demo ? " disabled" : ""}>Approve the offer</button></div>` : ""}
    </section>` : canEdit ? `<button type="button" class="edit" data-offer style="justify-self:start">+ Start an offer</button>` : "";
  const html = `${head(x, list.some((i) => i.outcome === "through") || o ? "Through to " + (o ? "offer" : "the next stage") : "Client Interviews", o ? "var(--ok)" : null, esc([x.role_title, x.company].filter(Boolean).join(", ")), `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">${[["Package", x.package], ["Notice", x.notice], ["Location", x.location]].filter((r) => r[1]).map(([k, v]) => `<span class="chip" style="background:#fff;color:var(--ink);border-color:var(--line2);font-weight:400;font-size:12px"><span class="muted">${k}</span> ${esc(v)}</span>`).join("")}</div>`)}
    <div class="pb" style="padding:20px 28px;gap:16px;display:flex;flex-direction:column">${list.map(ivBlock).join("") || `<p class="muted small">No interviews yet.</p>`}${offerBlock}</div>`;
  const { p, close } = openPanel(x.full_name, html, true);
  p.style.width = "min(860px,100%)";
  p.addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.pack) { close(); return packPanel(b.dataset.pack); }
    if (b.dataset.fb) { close(); return feedbackPanel(b.dataset.fb); }
    if (b.dataset.iv) { close(); return editInterview(ivs.find((k) => k.id === b.dataset.iv)); }
    if (b.dataset.out) { const cur = ivs.find((k) => k.id === b.dataset.out); const v = cur.outcome === b.dataset.v ? null : b.dataset.v; b.disabled = true; const { error } = await sb.rpc("set_outcome", { p_interview: b.dataset.out, p_outcome: v }); if (error) { b.disabled = false; return alert("Could not save: " + error.message); } await load(); draw(); close(); return candPanel(id); }
    if (b.hasAttribute("data-offer")) { close(); return editOffer(x, o); }
    if (b.dataset.step) { const k = b.dataset.step; const s = Object.assign({}, o.steps || {}); if (s[k]) delete s[k]; else s[k] = { at: new Date().toISOString(), by: c.name }; const { error } = await sb.from("search_offers").update({ steps: s, updated_at: new Date().toISOString() }).eq("candidate_id", id); if (error) return alert("Could not save: " + error.message); await load(); draw(); close(); return candPanel(id); }
    if (b.hasAttribute("data-approve")) { if (!confirm(`Approve the offer for ${x.full_name}${o.suggest_pkg ? " at " + o.suggest_pkg : ""}? Josh will then make the offer.`)) return; b.disabled = true; const { error } = await sb.rpc("approve_offer", { p_candidate: id }); if (error) { b.disabled = false; return alert("Could not approve: " + error.message); } await load(); draw(); close(); return candPanel(id); }
  });
}

/* ---------- Staff editors ---------- */
function editInterview(i) {
  const isNew = !i || !i.id; i = i || {};
  const dt = i.starts_at ? new Date(i.starts_at) : null;
  const pad = (n) => String(n).padStart(2, "0");
  const known = PANEL.map((p) => p.n);
  const value = {
    candidate_id: i.candidate_id || (cands[0] || {}).id || "", stage: i.stage || curStage(),
    date: dt ? `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}` : "", time: dt ? `${pad(dt.getHours())}:${pad(dt.getMinutes())}` : "",
    place: i.place || "", panel: isNew ? PANEL.filter((p) => p.stages.includes(curStage())).map((p) => p.n) : (i.panel || []).filter((n) => known.includes(n)), others: (i.panel || []).filter((n) => !known.includes(n)), status: i.status || "booked",
    probe: (i.pack || {}).probe || [], questions: (i.pack || {}).questions || [], know: (i.pack || {}).know || [], cand_view: (i.pack || {}).cand_view || "", cand_view_at: (i.pack || {}).cand_view_at || "", cand_after: i.cand_after || ""
  };
  Y.openEditor({ title: isNew ? "Book an interview" : "Interview and pack", help: "The panel and stages come from The Brief. Leave Where to probe empty to use our shortlist scores.", value,
    fields: [
      { k: "candidate_id", label: "Candidate", type: "select", options: cands.map((x) => [x.id, x.full_name]) },
      { k: "stage", label: "Stage", type: "select", options: STAGES.map((s) => [s, s]) },
      { k: "date", label: "Date", type: "date" }, { k: "time", label: "Time (24-hour, e.g. 11:00)", type: "text" },
      { k: "place", label: "Where (e.g. Leep boardroom, Manchester, or Teams)", type: "text" },
      { k: "panel", label: "On the panel", type: "checks", options: known, empty: "Add the hiring panel on The Brief first." },
      { k: "others", label: "Anyone else on the panel", type: "lines" },
      { k: "status", label: "Status", type: "select", options: [["booked", "Booked"], ["done", "Done"], ["cancelled", "Cancelled"]] },
      { k: "probe", label: "Interview pack: where to probe", type: "items", add: "Add an area", fields: [{ k: "area", label: "Area (as on the scorecard)", type: "text" }, { k: "why", label: "Why (one line)", type: "text" }, { k: "q", label: "A question to ask", type: "text" }] },
      { k: "questions", label: "Interview pack: other questions to ask", type: "lines" },
      { k: "know", label: "Interview pack: worth knowing (notice and package are added for you)", type: "lines" },
      { k: "cand_view", label: "How the candidate feels going in", type: "textarea" },
      { k: "cand_view_at", label: "Where that came from (e.g. Josh, after his call on 13 Jan)", type: "text" },
      { k: "cand_after", label: "How the candidate found it afterwards", type: "textarea" }
    ],
    onSave: async (v) => {
      let starts = null;
      if (v.date) { const t = /^(\d{1,2})[:.](\d{2})$/.exec((v.time || "").trim()); starts = new Date(`${v.date}T${t ? pad(t[1]) + ":" + t[2] : "09:00"}:00`).toISOString(); }
      const panel = [...new Set((v.panel || []).concat(v.others || []).map((s) => s.trim()).filter(Boolean))];
      const row = { search_id: c.search.id, candidate_id: v.candidate_id, stage: v.stage, starts_at: starts, place: v.place, panel, status: v.status,
        pack: { probe: (v.probe || []).filter((p) => (p.area || "").trim()), questions: v.questions || [], know: v.know || [], cand_view: v.cand_view, cand_view_at: v.cand_view_at }, cand_after: v.cand_after, updated_at: new Date().toISOString() };
      if (!row.candidate_id) throw new Error("Choose a candidate.");
      const { error } = isNew ? await sb.from("search_interviews").insert(row) : await sb.from("search_interviews").update(row).eq("id", i.id);
      if (error) throw error;
      await load(); draw();
    } });
}
function editOffer(x, o) {
  o = o || {};
  Y.openEditor({ title: "Offer for " + x.full_name, help: "Ticking “accepts” moves the acceptance fee to Due next on Our Agreement.", value: { now_pkg: o.now_pkg || x.package || "", wants_pkg: o.wants_pkg || "", suggest_pkg: o.suggest_pkg || "", notice: o.notice || x.notice || "", start_note: o.start_note || "", note: o.note || "" },
    fields: [{ k: "now_pkg", label: "Earns now", type: "text" }, { k: "wants_pkg", label: "Looking for", type: "text" }, { k: "suggest_pkg", label: "We suggest", type: "text" }, { k: "notice", label: "Notice", type: "text" }, { k: "start_note", label: "Start (e.g. Earliest start 3 May)", type: "text" }, { k: "note", label: "A line from us (optional)", type: "textarea" }],
    onSave: async (v) => {
      const row = Object.assign({ candidate_id: x.id, search_id: c.search.id, updated_at: new Date().toISOString() }, v);
      const { error } = o.candidate_id ? await sb.from("search_offers").update(row).eq("candidate_id", x.id) : await sb.from("search_offers").insert(row);
      if (error) throw error;
      await load(); draw(); candPanel(x.id);
    } });
}

/* ---------- Wiring ---------- */
document.body.addEventListener("click", (e) => {
  if (e.target.closest(".panel")) return;
  const t = e.target.closest("[data-book],[data-fb],[data-pack],[data-iv],[data-cand],[data-compare]"); if (!t || !main.contains(t)) return;
  if (t.hasAttribute("data-book")) return editInterview(null);
  if (t.dataset.fb) return feedbackPanel(t.dataset.fb);
  if (t.dataset.pack) return packPanel(t.dataset.pack);
  if (t.dataset.iv) return editInterview(ivs.find((k) => k.id === t.dataset.iv));
  if (t.dataset.cand) return candPanel(t.dataset.cand);
  if (t.dataset.compare) return comparePanel(t.dataset.compare);
});
Y.editPages(c, "top", "Heading", "interviews", [{ k: "headline", label: "Headline (leave blank to use the current stage)", type: "text" }, { k: "sub", label: "One line under the headline", type: "textarea" }], () => draw());

await load();
draw();
Y.initDiscuss(c, "interviews", "Client Interviews");
// From the 9am reminder email: ?fb=<interview> opens the feedback pop-out; ?cand=<candidate> opens a candidate
if (qs("fb") && ivs.some((i) => i.id === qs("fb"))) feedbackPanel(qs("fb"));
else if (qs("cand") && cands.some((x) => x.id === qs("cand"))) candPanel(qs("cand"));
})();
