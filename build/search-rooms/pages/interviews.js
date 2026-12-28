(async () => {
const { sb, esc, $, ROOT } = window.YS;
const Y = window.YS2;
const c = await Y.context({ search: true }); if (!c) return;
const main = $("main");
const back = () => ({ href: c.search ? Y.searchUrl(c) : ROOT + "client/", label: "Search room" });
if (c.error) { await Y.shell(c, { back: back(), crumb: "Client Interviews" }); return Y.showError(c.error); }
document.title = "Interviews | " + c.search.title;
await Y.shell(c, { page: "interviews" });
if (!Y.pageOpen(c, "interviews")) return Y.showLocked(c, "Interviews");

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
const OUT = { through: ["Through", "ok"], hold: ["On hold", "warn"], no: ["Not this time", ""] };
const CALL = { through: ["Through", "ok", "Take to the next stage"], talk: ["Talk it through", "warn", "Talk it through first"], no: ["Not this time", "", "Not the right fit this time"] };
const staffView = c.isStaff && !c.preview;
const short = (c.client && (c.client.demo_short || c.client.name.split(" ")[0])) || "the client";
const low = (s) => String(s || "").trim().toLowerCase();
const first = (s) => String(s || "").split(" ")[0];

let cands = [], ivs = [], fbs = [], who = [], said = [], photos = {};
async function load() {
  const sid = c.search.id;
  const [{ data: cs }, { data: is }, { data: fs }, { data: cm }, { data: ws }] = await Promise.all([
    sb.from("search_candidates").select("*").eq("search_id", sid).order("sort"),
    sb.from("search_interviews").select("*").eq("search_id", sid),
    sb.from("interview_feedback").select("*").eq("search_id", sid),
    sb.from("comments").select("author_name, body, created_at").eq("search_id", sid).eq("page", "interviews").eq("anchor", "Interview times"),
    sb.rpc("feedback_status", { p_search: sid })
  ]);
  who = (ws || []).map((w) => Object.assign({}, w, { panellist: fill(w.panellist) }));
  cands = cs || [];
  ivs = (is || []).map((i) => Object.assign({}, i, { panel: fill(i.panel || []), place: fill(i.place || ""), pack: fill(i.pack || {}) })).sort((a, b) => String(a.starts_at || "").localeCompare(String(b.starts_at || "")));
  fbs = (fs || []).map((f) => Object.assign({}, f, { panellist: fill(f.panellist), note: fill(f.note || "") }));
  said = cm || [];
  await Promise.all(cands.filter((x) => x.photo_path && !photos[x.id]).map(async (x) => { photos[x.id] = await Y.fileUrl(x.photo_path, 3600); }));
}

/* ---------- Small helpers ---------- */
const TZ = { timeZone: "Europe/London" };
const day = (ts) => new Date(ts).toLocaleDateString("en-GB", Object.assign({ weekday: "short", day: "numeric", month: "short" }, TZ));
const time = (ts) => new Date(ts).toLocaleTimeString("en-GB", Object.assign({ hour: "2-digit", minute: "2-digit" }, TZ));
const dShort = (ts) => new Date(ts).toLocaleDateString("en-GB", Object.assign({ day: "numeric", month: "short" }, TZ));
const isPast = (i) => i.starts_at && new Date(i.starts_at) <= Y.now(c);
const isHeld = (i) => !!(i.pack || {}).held && !isPast(i); // a time we are holding until the client confirms it
const live = (i) => i.status !== "cancelled";
const cand = (id) => cands.find((x) => x.id === id) || { full_name: "Candidate", scores: [] };
const fbOf = (i) => fbs.filter((f) => f.interview_id === i.id);
const sent = (i) => fbOf(i).filter((f) => f.status === "sent");
const sentNames = (i) => who.filter((w) => w.interview_id === i.id && w.status === "sent").map((w) => w.panellist);
// Who the page speaks to. In Client view, staff see it as a panel member who still has feedback to give.
const meOn = (i) => MYNAME || (c.preview ? (i.panel || []).find((n) => !sentNames(i).some((w) => low(w) === low(n))) || (i.panel || [])[0] || null : null);
const onPanel = (i) => { const n = meOn(i); return !!n && (i.panel || []).some((k) => low(k) === low(n)); };
const mine = (i) => fbOf(i).find((f) => low(f.panellist) === low(meOn(i)));
const ivAt = (cid, stage) => ivs.filter((i) => i.candidate_id === cid && i.stage === stage && live(i)).slice(-1)[0] || ivs.filter((i) => i.candidate_id === cid && i.stage === stage).slice(-1)[0];
const canDecide = (i) => !c.preview && (c.isStaff || c.isAdmin || onPanel(i)) && !c.demo;
const tile = (v, need, title) => `<span class="sct sc${Math.max(0, Math.min(5, +v || 0))}${need && +v && +v < need ? " low" : ""}" title="${esc(title || "")}">${esc(v == null || v === "" ? "–" : v)}</span>`;
const avatar = (x, size) => photos[x.id] ? `<img src="${esc(photos[x.id])}" alt="" style="width:${size}px;height:${size}px;border-radius:50%;object-fit:cover;flex:none">` : `<span class="rav d" style="width:${size}px;height:${size}px" aria-hidden="true">${esc(Y.initials(x.full_name))}</span>`;
const joinNames = (n) => n.length < 2 ? n.join("") : n.slice(0, -1).join(", ") + " and " + n[n.length - 1];
// The stage in hand: the earliest with interviews still to decide, else the latest used
function curStage() {
  const open = STAGES.find((s) => ivs.some((i) => i.stage === s && live(i) && !i.outcome));
  const used = STAGES.filter((s) => ivs.some((i) => i.stage === s && live(i)));
  return open || (used.length ? used[used.length - 1] : STAGES[0]);
}

/* ---------- The page ----------
   Feedback and what is coming up, then where everyone is, then one person in detail
   (Interview Pack, Feedback, Compare). sel is the interview shown in the detail. */
const sel = { iv: null, tab: "", add: false, as: "" };
let form = null; // the feedback being filled in: { key, scores, call, note }
const longDay = (ts) => new Date(ts).toLocaleDateString("en-GB", Object.assign({ weekday: "long", day: "numeric", month: "long" }, TZ));
const whenOf = (stage) => ((((c.saved.process || {}).interviews) || []).find((s) => low(s.t) === low(stage) || low(s.t).startsWith(low(stage) + ":")) || {}).when || "";
const owing = (i) => (i.panel || []).filter((n) => !sentNames(i).some((w) => low(w) === low(n)));
const needsForm = (i) => !c.isStaff || c.preview ? isPast(i) && onPanel(i) && !((mine(i) || {}).status === "sent" && !sel.add) : isPast(i) && sel.add;
const chip = (t, k) => `<span class="chip ${k || ""}">${esc(t)}</span>`;
const callChip = (k) => CALL[k] ? chip(CALL[k][0], CALL[k][1]) : "";
const h3 = (t) => `<h3 style="margin-bottom:8px">${esc(t)}</h3>`;
const dayBox = (ts) => `<span class="dayb"><span>${esc(day(ts).split(" ")[0].replace(",", ""))}</span><b>${esc(new Date(ts).toLocaleDateString("en-GB", Object.assign({ day: "numeric" }, TZ)))}</b></span>`;

function cell(x, stage) {
  const i = ivAt(x.id, stage);
  if (!i) return `<span class="muted">–</span>`;
  if (!live(i)) return chip("Cancelled", "plain");
  if (i.outcome) return chip(OUT[i.outcome][0], OUT[i.outcome][1]);
  if (!isPast(i)) return chip(i.starts_at ? (isHeld(i) ? "Held, " : "") + day(i.starts_at) + ", " + time(i.starts_at) : "To book");
  const n = (i.panel || []).length, s = sentNames(i).length;
  return s >= n && n ? chip("To decide", "now") : chip(`Feedback ${s} of ${n || "?"}`);
}
// Everyone's scores are in, but nobody has said what happens next
const toDecide = (i) => !i.outcome && (i.panel || []).length > 0 && !owing(i).length && (staffView || !hiddenFrom(i));
const decideRows = (past) => past.filter(toDecide).slice(0, 4).map((i) => row(avatar(cand(i.candidate_id), 42), cand(i.candidate_id).full_name, `${esc(i.stage)}, ${esc(dShort(i.starts_at))}. Everyone’s scores are in.`, `<button type="button" class="b" data-see="${esc(i.id)}">See feedback</button>`)).join("");
const row = (pic, name, line, right) => `<div class="ivr">${pic}<div class="tx0"><b>${esc(name)}</b><span>${line}</span></div>${right || ""}</div>`;

function feedbackCard(past) {
  if (staffView) {
    const chase = past.filter((i) => !i.outcome && owing(i).length).slice(0, 6), ppl = new Set(chase.flatMap(owing));
    return `<section class="card" style="flex:1 1 440px"><div class="hd"><h2><span class="k">Feedback to chase</span>${chase.length ? `${ppl.size === 1 ? "One person" : ppl.size + " people"} still to send theirs` : "Everyone has sent theirs"}</h2></div><div>${chase.map((i) => { const call = fbOf(i).filter((f) => f.status === "call"); return row(avatar(cand(i.candidate_id), 42), cand(i.candidate_id).full_name, `${esc(i.stage)}, ${esc(dShort(i.starts_at))}. ${call.length ? esc(call.map((f) => `${f.panellist} would like a call${f.call_slot ? ", " + f.call_slot : ""}`).join(". ")) : "Still to send: " + esc(joinNames(owing(i)))}`, c.canEdit ? `<button type="button" class="b pri" data-fb="${esc(i.id)}">Add from a call</button>` : ""); }).join("")}${decideRows(past)}</div></section>`;
  }
  const list = past.filter(onPanel).filter((i) => !c.preview || owing(i).length).slice(0, 6), shown = list.filter((i) => !toDecide(i)), left = list.filter((i) => !["sent", "call"].includes((mine(i) || {}).status));
  const dec = decideRows(past);
  if (!list.length && !dec) return "";
  return `<section class="card" style="flex:1 1 440px"><div class="hd"><h2><span class="k">Your feedback</span>${!list.length ? "To decide" : left.length ? `${left.length === 1 ? "One interview" : left.length + " interviews"} to tell us about` : "All done, thank you"}</h2></div><div>${shown.map((i) => { const f = mine(i); return row(avatar(cand(i.candidate_id), 42), cand(i.candidate_id).full_name, `${esc(i.stage)}, interviewed ${esc(dShort(i.starts_at))}`, f && f.status === "sent" ? chip("Sent", "ok") : f && f.status === "call" ? chip("Josh will call" + (f.call_slot ? ", " + f.call_slot : "")) : `<button type="button" class="b pri" data-fb="${esc(i.id)}">Give feedback</button>`); }).join("")}${dec}</div></section>`;
}
function comingCard(up, wide) {
  const held = up.filter(isHeld), last = Math.max(0, ...held.map((i) => +new Date(i.updated_at || 0)));
  const ok = said.filter((m) => /^These times work/.test(m.body) && +new Date(m.created_at) > last).slice(-1)[0];
  const foot = !held.length ? "" : ok ? `<p style="font-weight:600;color:var(--ok)" role="status">${staffView ? `${esc(ok.author_name)} confirmed ${held.length === 1 ? "this time" : "these times"} on ${esc(dShort(ok.created_at))}. Change ${held.length === 1 ? "it" : "each one"} to Booked with Edit.` : "Thank you. We’ll confirm with everyone."}</p>`
    : staffView ? `<p class="muted">Waiting on ${esc(short)} to confirm ${held.length === 1 ? "this time" : "these times"}.</p>`
    : `<div class="btns"><button type="button" class="b pri" data-times${c.preview ? ' disabled title="Client view only"' : ""}>Confirm ${held.length === 1 ? "this time" : "these times"}</button><button type="button" class="b" data-discuss-on="Interview times">Suggest other times</button></div><p class="small" role="status" data-tst></p>`;
  const title = held.length ? `${held.length === 1 ? "One time" : held.length + " times"} held for you` : up.length ? `${up[0].stage}${up.every((i) => i.stage === up[0].stage) ? "" : " and more"}` : "Nothing booked yet";
  return `<section class="card" style="flex:${wide ? 1.6 : 1} 1 440px"><div class="hd"><h2><span class="k">Coming up</span>${esc(title)}</h2><span>${c.canEdit && cands.length ? `<button type="button" class="b" data-book>+ Book an interview</button>` : ""}${Y.commentBtn("Coming up")}</span></div><div>${up.slice(0, 6).map((i) => row(dayBox(i.starts_at), cand(i.candidate_id).full_name, esc([i.stage + ", " + time(i.starts_at), i.place].filter(Boolean).join(", ") + ".") + ((i.panel || []).length ? ` With ${esc(joinNames(i.panel))}.` : ""), `<span class="btns">${isHeld(i) ? chip("Time held") : ""}<button type="button" class="b" data-pack="${esc(i.id)}">Interview Pack</button>${c.canEdit ? `<button type="button" class="edit" data-iv="${esc(i.id)}">Edit</button>` : ""}</span>`)).join("") || `<p class="muted">Times show here as soon as they’re arranged.</p>`}</div>${foot}</section>`;
}
const haveCard = () => `<section class="card" style="flex:1 1 320px"><div class="hd"><h2>What you’ll have here</h2></div><ul class="rlist">${[["An Interview Pack for each person", "Where to probe, what’s already strong, and questions to ask."], ["Your feedback, in two minutes", "Score against the brief, or ask Josh to call you and talk it through."], ["One place to compare", "Everyone’s scores side by side, once the panel has sent theirs."]].map(([t, d]) => `<li><b style="font-size:16px;font-weight:600">${t}</b><p style="color:var(--soft)">${d}</p></li>`).join("")}</ul></section>`;
function stagesCard() {
  const list = ((c.saved.process || {}).interviews || []).filter((s) => s && s.t); if (!list.length) return "";
  return `<section class="card"><div class="hd"><h2><span class="k">The stages</span>Who meets whom, and when</h2></div><div class="tops">${list.map((s) => `<div class="${/shortlist/i.test(s.t) ? "" : "ac"}"><b>${esc(s.t)}</b>${s.when || s.where ? `<span class="w0">${esc([s.when, s.where].filter(Boolean).join(", "))}</span>` : ""}${s.who ? `<span class="h0">${esc(s.who)}</span>` : ""}${s.d ? `<p>${esc(s.d)}</p>` : ""}</div>`).join("")}</div></section>`;
}
function gridCard(rows, cur) {
  const cols = `minmax(230px,2fr) repeat(${STAGES.length},minmax(130px,1fr))`;
  return `<section class="card"><div class="hd"><h2>Where everyone is</h2><span>${Y.commentBtn("Where everyone is")}</span></div><div class="gwrap"><div style="min-width:${240 + STAGES.length * 150}px">
    <div class="wh0" style="grid-template-columns:${cols}"><span></span>${STAGES.map((s) => `<span><b>${esc(s)}</b>${esc(whenOf(s))}</span>`).join("")}</div>
    ${rows.map((x) => { const on = sel.tab !== "compare" && cur && cur.candidate_id === x.id; return `<button type="button" class="wr0${on ? " on" : ""}" data-cand="${esc(x.id)}" aria-pressed="${!!on}" style="grid-template-columns:${cols}"><span class="nm">${avatar(x, 42)}<span><b>${esc(x.full_name)}</b><span>${esc(x.company || "")}</span></span></span>${STAGES.map((s) => `<span>${cell(x, s)}</span>`).join("")}</button>`; }).join("")}</div></div></section>`;
}

/* ---------- One person in detail ---------- */
function packBody(i, x) {
  const K = i.pack || {}, sc = x.scores || [], idx = (a) => COMPS.findIndex((k) => low(k.k) === low(a));
  const probes = (K.probe || []).filter((p) => p && p.area).length ? K.probe.filter((p) => p && p.area)
    : COMPS.map((k, j) => ({ area: k.k, j })).filter((p) => +sc[p.j] && +sc[p.j] < COMPS[p.j].need);
  const strong = COMPS.map((k, j) => ({ k: k.k, v: +sc[j] || 0, need: k.need })).filter((s) => s.v && s.v > s.need && !probes.some((p) => low(p.area) === low(s.k)));
  const know = [x.notice ? `Notice: ${x.notice}` : "", x.package ? `Package now: ${x.package}` : ""].concat(K.know || []).filter(Boolean);
  const none = !probes.length && !strong.length && !know.length && !K.cand_view && !(K.questions || []).length;
  return { html: `<div class="pk"><div>
      ${probes.length ? `<div>${h3("Where to probe")}<ul class="rlist">${probes.map((p) => { const j = p.j != null ? p.j : idx(p.area), v = +sc[j] || 0; return `<li><div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:2px 16px"><b style="font-size:16px;font-weight:600">${esc(p.area)}</b>${v ? `<span class="muted" style="font-size:14px">We scored ${v}${COMPS[j].need ? `, the role needs ${COMPS[j].need}` : ""}</span>` : ""}</div>${p.why ? `<p style="color:var(--soft)">${esc(p.why)}</p>` : ""}${p.q ? `<p class="ask">${esc(p.q)}</p>` : ""}</li>`; }).join("")}</ul></div>` : ""}
      ${(K.questions || []).length ? `<div>${h3(probes.length ? "Other questions to ask" : "Questions to ask")}<ul class="dots0">${K.questions.map((q) => `<li>${esc(q)}</li>`).join("")}</ul></div>` : ""}
      ${!none && !probes.length && !(K.questions || []).length ? `<div>${h3("Where to probe")}<p style="color:var(--soft)">We didn’t see a gap against the brief, so test whichever areas matter most to you.</p></div>` : ""}
      ${none ? `<p class="muted">The pack fills in once we’ve added our notes, before the interview.</p>` : ""}</div>
    <div>${strong.length ? `<div>${h3("Already strong")}<p>${esc(joinNames(strong.map((s, n) => n ? s.k[0].toLowerCase() + s.k.slice(1) : s.k)))}. We scored ${strong.length === 1 ? "this" : "these"} above what the role needs.</p></div>` : ""}
      ${know.length ? `<div>${h3("Worth knowing")}<ul class="dots0">${know.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>` : ""}
      ${K.cand_view ? `<div class="feel"><img src="${ROOT}img/josh.jpg" alt=""><div><b>How ${esc(first(x.full_name))} feels going in</b><p>${esc(K.cand_view)}</p>${K.cand_view_at ? `<p class="small muted">${esc(K.cand_view_at)}</p>` : ""}</div></div>` : ""}</div></div>` };
}
function scoreForm(i, x) {
  const as = staffView ? sel.as || owing(i)[0] || (i.panel || [])[0] : meOn(i);
  const f = fbOf(i).find((k) => low(k.panellist) === low(as)) || {}, key = i.id + "|" + as;
  if (!form || form.key !== key) form = { key, as, id: f.id, scores: COMPS.map((_, j) => (f.scores || [])[j] == null ? null : +f.scores[j]), call: f.call || "", note: f.note || "", slot: "" };
  const others = sentNames(i).filter((n) => low(n) !== low(as)), was = f.status === "sent", off = c.preview || (c.demo && c.isStaff) ? ' disabled title="Only the client can send this"' : c.demo ? " disabled" : "";
  const hint = staffView ? "" : was ? "" : others.length ? `${joinNames(others)} ${others.length > 1 ? "have" : "has"} sent theirs. You’ll see ${others.length > 1 ? "their" : "the"} scores once you’ve sent yours.` : "The rest of the panel see your scores once they’ve sent theirs.";
  return `<div class="pk"><div><div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px 20px;align-items:center">${h3(staffView ? `Add ${first(as)}’s scores from a call` : `Score ${first(x.full_name)} against the brief`)}${staffView && (i.panel || []).length > 1 ? `<label class="small">Feedback from <select data-as class="in-text" style="width:auto;padding:8px 10px">${i.panel.map((n) => `<option${low(n) === low(as) ? " selected" : ""}>${esc(n)}</option>`).join("")}</select></label>` : ""}</div>
      <p class="small muted" style="margin-bottom:8px">The outlined number is what the role needs.</p>
      ${COMPS.map((k, j) => `<div class="sf" role="group" aria-label="${esc(k.k)}"><span>${esc(k.k)}</span><span>${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-sc="${j}" data-n="${n}" aria-pressed="${form.scores[j] === n}" aria-label="${esc(k.k)}, ${n} out of 5" class="${n === k.need ? "nd" : ""}">${n}</button>`).join("")}</span></div>`).join("")}</div>
    <div><div>${h3(staffView ? "What would they like to do?" : "What would you like to do?")}<div class="calls">${Object.entries(CALL).map(([k, v]) => `<button type="button" class="b" data-call="${k}" aria-pressed="${form.call === k}">${esc(v[2])}</button>`).join("")}</div></div>
      <div><label for="fbnote" style="display:block;font-weight:600;font-size:16px;padding-bottom:8px">A note for the panel, if you’d like</label><textarea id="fbnote" class="in-text" rows="3" placeholder="What stood out, and anything to test next">${esc(form.note)}</textarea><p class="small muted" style="margin-top:6px">Keep it to what was seen and heard against the role. Candidates can ask to see interview notes.</p></div>
      <div class="btns">${staffView ? `<button type="button" class="b pri" data-save="call"${c.demo ? " disabled" : ""}>Save feedback</button><button type="button" class="b" data-stop>Cancel</button>` : `<button type="button" class="b pri" data-save="send"${off}>${was ? "Update my feedback" : "Send feedback"}</button>${was ? "" : `<button type="button" class="b" data-save="draft"${off}>Save for later</button>`}`}</div>
      ${hint ? `<p class="small muted">${esc(hint)}</p>` : ""}<p class="small" role="status" data-st></p>
      ${staffView || was ? "" : `<details class="calld"><summary>Rather talk it through? Ask Josh to call</summary><p class="small muted">Josh rings you, asks the same questions, and adds your scores here for you to check.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><label class="sr" for="slot">When suits you</label><input id="slot" class="in-text" style="flex:1 1 180px;width:auto" placeholder="For example, Thursday after 2pm"><button type="button" class="b" data-ask${off}>Ask Josh to call me</button></div></details>`}</div></div>`;
}
const outBtns = (i) => canDecide(i) && isPast(i) ? `<div class="btns">${Object.entries(OUT).map(([k, [l]]) => `<button type="button" class="b sm${i.outcome === k ? " pri" : ""}" data-out="${esc(i.id)}" data-v="${k}" aria-pressed="${i.outcome === k}">${l}</button>`).join("")}</div>` : i.outcome ? chip(OUT[i.outcome][0], OUT[i.outcome][1]) : `<span class="muted">Not decided yet</span>`;
// Panel members cannot see each other's scores until they have sent their own. The database enforces it; this says so.
const hiddenFrom = (i) => !staffView && onPanel(i) && (mine(i) || {}).status !== "sent";
function readBody(i, x) {
  if (!isPast(i)) return `<p class="muted">${esc(i.starts_at ? `The interview is on ${longDay(i.starts_at)}. Feedback opens here once it has happened.` : "Feedback opens here once the interview has happened.")}</p>`;
  const vis = fbOf(i).filter((f) => f.status === "sent" && !hiddenFrom(i)), asked = fbOf(i).filter((f) => f.status === "call");
  const n = COMPS.length, cols = `minmax(150px,1.4fr) repeat(${n},minmax(64px,1fr)) minmax(120px,auto)`;
  return `<div class="gwrap"><div style="min-width:${280 + n * 84}px"><div class="sg0 hd1" style="grid-template-columns:${cols}"><span></span>${COMPS.map((k) => `<span>${esc(k.k)}</span>`).join("")}<span></span></div>
      ${(i.panel || []).map((name) => { const f = vis.find((k) => low(k.panellist) === low(name)), a = asked.find((k) => low(k.panellist) === low(name)); return `<div class="sg0" style="grid-template-columns:${cols}"><b>${esc(name)}</b>${f ? COMPS.map((k, j) => `<span>${tile((f.scores || [])[j], k.need, `${k.k}: ${(f.scores || [])[j] == null ? "not scored" : f.scores[j]}`)}</span>`).join("") + `<span>${callChip(f.call)}</span>` : `<span class="muted" style="grid-column:2/-1">${a ? `Would like a call${a.call_slot ? ", " + esc(a.call_slot) : ""}` : sentNames(i).some((w) => low(w) === low(name)) ? "Sent. You’ll see it once you’ve sent yours." : "Still to send"}</span>`}</div>${f && f.note ? `<p class="fnote">${esc(f.note)}</p>` : ""}`; }).join("")}</div></div>
    <p class="small muted">An orange outline means a score is below what the role needs.</p>
    ${i.cand_after ? `<p style="font-size:16px;max-width:80ch"><b style="font-weight:600">How ${esc(first(x.full_name))} found it:</b> ${esc(i.cand_after)}</p>` : ""}
    <div style="display:flex;flex-wrap:wrap;gap:12px 24px;align-items:center;justify-content:space-between;border-top:1px solid var(--line);padding-top:16px"><div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center"><b style="font-weight:600">Decision</b>${outBtns(i)}</div><div class="btns">${staffView && c.canEdit ? `<button type="button" class="b" data-fb="${esc(i.id)}">Add from a call</button><button type="button" class="edit" data-iv="${esc(i.id)}">Edit interview</button>` : !c.isStaff && (mine(i) || {}).status === "sent" ? `<button type="button" class="b" data-fb="${esc(i.id)}">Change my feedback</button>` : ""}</div></div><p class="small" role="status" data-st></p>`;
}
function compareBody(stage) {
  const list = cands.map((x) => ({ x, i: ivAt(x.id, stage) })).filter((r) => r.i && live(r.i));
  if (!list.length) return `<p class="muted">Nobody has been booked for ${esc(stage)} yet.</p>`;
  const cols = `minmax(170px,1.3fr) 60px repeat(${list.length},minmax(140px,1fr))`, fb = (r) => hiddenFrom(r.i) ? [] : sent(r.i);
  const line = (label, needTxt, f, cls) => `<div class="sg0 ${cls || ""}" style="grid-template-columns:${cols}"><span>${label}</span><span class="muted">${needTxt}</span>${list.map((r) => `<span>${f(r)}</span>`).join("")}</div>`;
  const noteKey = stage.replace(/\./g, ""), note = (P().notes || {})[noteKey], locked = list.filter((r) => hiddenFrom(r.i) && sentNames(r.i).length);
  return `<div class="gwrap"><div style="min-width:${250 + list.length * 170}px">
      ${line(`<span class="muted">${esc(stage)}, one score from each panel member</span>`, "Needs", (r) => `<b style="font-size:16px">${esc(r.x.full_name)}</b>`, "hd1")}
      ${COMPS.map((k, j) => line(esc(k.k), k.need || "", (r) => { const v = fb(r); return v.length ? `<span style="display:flex;gap:6px;flex-wrap:wrap">${v.map((f) => tile((f.scores || [])[j], k.need, `${f.panellist}: ${(f.scores || [])[j] == null ? "not scored" : f.scores[j]}`)).join("")}</span>` : `<span class="muted">–</span>`; })).join("")}
      ${line("<b>What the panel would do</b>", "", (r) => { const v = fb(r).map((f) => f.call).filter(Boolean), u = [...new Set(v)]; return u.length ? `<span style="display:flex;gap:6px;flex-wrap:wrap">${u.map((k) => callChip(k)).join("")}</span>` : `<span class="muted">Not yet</span>`; })}
      ${list.some((r) => r.i.cand_after) ? line("<b>How keen they are</b>", "", (r) => esc(r.i.cand_after || "")) : ""}
      ${line("<b>Decision</b>", "", (r) => outBtns(r.i))}</div></div>
    ${locked.length ? `<p class="small muted">${esc(joinNames(locked.map((r) => first(r.x.full_name))))}: scores show here once you’ve sent yours.</p>` : ""}
    ${note ? `<div class="feel"><img src="${ROOT}img/josh.jpg" alt=""><div><b>Our view</b><p>${esc(note)}</p></div></div>` : ""}
    <div class="btns">${c.canEdit ? `<button type="button" class="b" data-note="${esc(noteKey)}">${note ? "Edit our view" : "Add our view"}</button>` : ""}<a class="b" href="mailto:josh@sonderandmetric.com?subject=${encodeURIComponent(stage + ", " + c.search.title)}">Talk it through with Josh</a></div><p class="small" role="status" data-st></p>`;
}
function detail(i) {
  const x = cand(i.candidate_id), all = ivs.filter((k) => k.candidate_id === x.id && live(k)).sort((a, b) => STAGES.indexOf(a.stage) - STAGES.indexOf(b.stage)), cmp = sel.tab === "compare";
  const used = STAGES.filter((s) => ivs.some((k) => k.stage === s && live(k)));
  const body = cmp ? compareBody(i.stage) : sel.tab === "pack" ? packBody(i, x).html + `<div class="btns">${x.cv_path ? `<button type="button" class="b" data-cv>Open CV</button>` : ""}<button type="button" class="b" data-print>Download pack</button>${c.canEdit ? `<button type="button" class="b" data-iv="${esc(i.id)}">Edit pack</button>` : ""}</div>` : needsForm(i) ? scoreForm(i, x) : readBody(i, x);
  const stages = cmp ? used.map((s) => [s, s === i.stage, (ivs.find((k) => k.stage === s && live(k)) || {}).id]) : all.map((k) => [k.stage, k.id === i.id, k.id]);
  return `<section class="card" id="detail"><div class="hd sh"><div style="min-width:0"><h2 class="big" style="padding-top:0">${cmp ? "Everyone side by side" : esc(x.full_name)}</h2><p class="muted">${cmp ? "How the panel scored each person." : `${esc(i.stage)}${i.starts_at ? ", " + esc(longDay(i.starts_at) + ", " + time(i.starts_at)) : ", date to be agreed"}${i.place ? ", " + esc(i.place) : ""}`}</p></div>
      <div class="seg s2" role="tablist" aria-label="Interview detail">${[["pack", "Interview Pack"], ["feedback", "Feedback"], ["compare", "Compare"]].map(([k, l]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${sel.tab === k}">${l}</button>`).join("")}</div></div>
    ${stages.length > 1 ? `<div class="bpick" role="group" aria-label="Stage">${stages.map(([s, on, id]) => `<button type="button" data-stage="${esc(id)}" aria-pressed="${on}">${esc(s)}</button>`).join("")}</div>` : ""}
    <div role="tabpanel" class="spane">${body}</div></section>`;
}

function draw() {
  const now = Y.now(c), S = P();
  const up = ivs.filter((i) => live(i) && i.starts_at && new Date(i.starts_at) > now), past = ivs.filter((i) => live(i) && isPast(i)).slice().reverse();
  const rows = cands.filter((x) => ivs.some((i) => i.candidate_id === x.id && live(i)));
  const owe = past.find((i) => staffView ? !i.outcome && owing(i).length : onPanel(i) && !["sent", "call"].includes((mine(i) || {}).status));
  let cur = ivs.find((i) => i.id === sel.iv && live(i));
  if (!cur) { cur = (!staffView && owe) || up[0] || owe || past[0] || ivs.find(live); sel.iv = cur ? cur.id : null; sel.tab = cur ? (isPast(cur) ? "feedback" : "pack") : ""; }
  const intro = [S.headline, S.sub].filter(Boolean);
  main.innerHTML = `${Y.band(c)}
  ${intro.length || c.canEdit ? `<div class="segrow"><span class="segnote" style="color:var(--ink);font-size:16px">${S.headline ? `<b style="font-weight:600">${esc(S.headline)}</b> ` : ""}${esc(S.sub || "")} ${Y.editBtn(c, "top", intro.length ? "Edit" : "Add an intro line")}</span></div>` : ""}
  <div class="rrow">${past.length ? feedbackCard(past) + comingCard(up) : comingCard(up, true) + haveCard()}</div>
  ${rows.length ? gridCard(rows, cur) : ""}${cur ? detail(cur) : ""}${past.length ? "" : stagesCard()}`;
  Y.slideTo(main.querySelector(".seg.s2 [aria-selected=true]"));
}
function show(id, tab, o) {
  const i = ivs.find((k) => k.id === id); if (!i) return;
  Object.assign(sel, { iv: id, tab: tab || sel.tab || "pack", add: false, as: "" }, o || {}); form = null; draw();
  if (!(o && o.stay)) { const d = $("detail"); if (d) d.scrollIntoView({ behavior: "smooth", block: "start" }); }
}
// The interview to show for a person: the next one for the pack, the last one that has happened for feedback
function pickFor(cid, tab) {
  const l = ivs.filter((i) => i.candidate_id === cid && live(i));
  return (tab === "pack" ? l.find((i) => !isPast(i)) : l.filter(isPast).slice(-1)[0]) || l.slice(-1)[0];
}
function printPack(i, x) {
  const w = window.open("", "_blank"); if (!w) return alert("Allow pop-ups to download the pack.");
  const title = x.full_name + ", " + i.stage;
  w.document.write(`<!doctype html><html lang="en-GB" style="${esc(document.documentElement.style.cssText)}"><head><meta charset="utf-8"><title>Interview Pack: ${esc(title)}</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap"><link rel="stylesheet" href="/search-rooms/app.css"><link rel="stylesheet" href="/search-rooms/room.css"><style>body.rm{background:#fff;padding:32px;max-width:760px;margin:0 auto}.pk{display:grid!important;grid-template-columns:1fr!important}</style></head><body class="rm"><p class="muted">Interview Pack, ${esc(c.search.title)}</p><h1 style="font-size:28px;margin:4px 0 2px">${esc(title)}</h1><p class="muted" style="margin-bottom:22px">${esc([i.starts_at ? longDay(i.starts_at) + ", " + time(i.starts_at) : "", i.place, (i.panel || []).length ? "With " + joinNames(i.panel) : ""].filter(Boolean).join(". "))}</p>${packBody(i, x).html}<p class="small muted" style="margin-top:28px">Sonder &amp; Metric, confidential</p><script>setTimeout(function(){print()},700)<\/script></body></html>`);
  w.document.close();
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
    place: i.place || "", panel: isNew ? PANEL.filter((p) => p.stages.includes(curStage())).map((p) => p.n) : (i.panel || []).filter((n) => known.includes(n)), others: (i.panel || []).filter((n) => !known.includes(n)), status: (i.pack || {}).held && (i.status || "booked") === "booked" ? "held" : i.status || "booked",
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
      { k: "status", label: "Status", type: "select", options: [["held", "Time held, waiting for the client to confirm"], ["booked", "Booked"], ["done", "Done"], ["cancelled", "Cancelled"]] },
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
      const row = { search_id: c.search.id, candidate_id: v.candidate_id, stage: v.stage, starts_at: starts, place: v.place, panel, status: v.status === "held" ? "booked" : v.status,
        pack: { probe: (v.probe || []).filter((p) => (p.area || "").trim()), questions: v.questions || [], know: v.know || [], cand_view: v.cand_view, cand_view_at: v.cand_view_at, held: v.status === "held" }, cand_after: v.cand_after, updated_at: new Date().toISOString() };
      if (!row.candidate_id) throw new Error("Choose a candidate.");
      const { error } = isNew ? await sb.from("search_interviews").insert(row) : await sb.from("search_interviews").update(row).eq("id", i.id);
      if (error) throw error;
      await load(); draw();
    } });
}
/* ---------- Wiring ---------- */
main.addEventListener("input", (e) => { if (e.target.id === "fbnote" && form) form.note = e.target.value; });
main.addEventListener("change", (e) => { if (e.target.matches("[data-as]")) { sel.as = e.target.value; form = null; draw(); } });
main.addEventListener("click", async (e) => {
  const b = e.target.closest("button"); if (!b) return;
  const D = b.dataset, cur = ivs.find((k) => k.id === sel.iv), st = () => b.closest("section").querySelector("[data-st]") || main.querySelector("[data-st]");
  if (b.hasAttribute("data-book")) return editInterview(null);
  if (D.iv) return editInterview(ivs.find((k) => k.id === D.iv));
  if (D.fb) return show(D.fb, "feedback", { add: true });
  if (D.pack) return show(D.pack, "pack");
  if (D.see) return show(D.see, "feedback");
  if (D.cand) { const tab = sel.tab === "compare" ? "feedback" : sel.tab || "pack", i = pickFor(D.cand, tab); return i && show(i.id, tab, { stay: true }); }
  if (D.stage) return show(D.stage, sel.tab, { stay: true });
  if (D.tab) { let i = cur; if (D.tab !== "compare" && cur && (D.tab === "pack") === isPast(cur)) i = pickFor(cur.candidate_id, D.tab) || cur; show(i.id, D.tab, { stay: true }); const n = main.querySelector(`[data-tab="${D.tab}"]`); if (n) n.focus({ preventScroll: true }); return; }
  if (b.hasAttribute("data-stop")) { sel.add = false; form = null; return draw(); }
  if (b.hasAttribute("data-cv")) return Y.viewDoc(cand(cur.candidate_id).full_name + ", CV", cand(cur.candidate_id).cv_path);
  if (b.hasAttribute("data-print")) return printPack(cur, cand(cur.candidate_id));
  // Scores and next step: update the buttons in place, so nothing jumps
  if (D.sc) { const j = +D.sc, n = +D.n; form.scores[j] = form.scores[j] === n ? null : n; main.querySelectorAll(`[data-sc="${j}"]`).forEach((k) => k.setAttribute("aria-pressed", String(+k.dataset.n === form.scores[j]))); return; }
  if (D.call) { form.call = form.call === D.call ? "" : D.call; main.querySelectorAll("[data-call]").forEach((k) => k.setAttribute("aria-pressed", String(k.dataset.call === form.call))); return; }
  if (b.hasAttribute("data-times")) {
    const h = ivs.filter((i) => live(i) && isHeld(i)); b.disabled = true;
    try { await Y.postComment(c, { page: "interviews", anchor: "Interview times" }, `These times work: ${h.map((i) => `${cand(i.candidate_id).full_name}, ${day(i.starts_at)} at ${time(i.starts_at)}`).join("; ")}.`); await load(); draw(); }
    catch (err) { b.disabled = false; main.querySelector("[data-tst]").textContent = "Could not send: " + (err.message || err); }
    return;
  }
  if (D.out) { const i = ivs.find((k) => k.id === D.out); b.disabled = true; const { error } = await sb.rpc("set_outcome", { p_interview: D.out, p_outcome: i.outcome === D.v ? null : D.v }); if (error) { b.disabled = false; st().textContent = "Could not save: " + error.message; return; } await load(); return draw(); }
  if (b.hasAttribute("data-note")) { const k = b.getAttribute("data-note"); return Y.openEditor({ title: "Our view, side by side", fields: [{ k: "t", label: "Shown under the side-by-side scores", type: "textarea" }], value: { t: (P().notes || {})[k] || "" }, onSave: async (v) => { await Y.savePages(c, "interviews.notes." + k, v.t || ""); draw(); } }); }
  if (b.hasAttribute("data-ask")) {
    const slot = $("slot").value.trim(); if (!slot) { st().textContent = "Tell us when suits you first."; return; }
    b.disabled = true; st().textContent = "Sending…";
    const { error } = await sb.rpc("request_call", { p_interview: cur.id, p_slot: slot });
    if (error) { b.disabled = false; st().textContent = "Could not send: " + error.message; return; }
    form = null; await load(); draw(); const m = main.querySelector("[data-st]"); if (m) m.textContent = "Thank you. Josh will call you."; return;
  }
  if (D.save) {
    const mode = D.save, blank = form.scores.some((v) => v == null);
    if (mode !== "draft" && !form.scores.some((v) => v != null) && !form.note.trim()) { st().textContent = "Add at least one score or a note first."; return; }
    if (mode === "send" && (blank || !form.call) && !b.dataset.sure) { b.dataset.sure = "1"; st().textContent = `${blank ? "Some areas aren’t scored yet" : "You haven’t chosen a next step"}. Press Send again to send it as it is.`; return; }
    b.disabled = true; st().textContent = "Saving…";
    let error;
    if (mode === "call") {
      const t = new Date().toISOString(), rowF = { interview_id: cur.id, search_id: c.search.id, panellist: form.as, source: "call", entered_by: c.user.id, scores: form.scores, call: form.call || null, note: form.note, status: "sent", sent_at: t, updated_at: t };
      ({ error } = form.id ? await sb.from("interview_feedback").update(rowF).eq("id", form.id) : await sb.from("interview_feedback").insert(rowF));
    } else ({ error } = await sb.rpc("submit_feedback", { p_interview: cur.id, p_scores: form.scores, p_call: form.call || "", p_note: form.note, p_send: mode === "send" }));
    if (error) { b.disabled = false; st().textContent = "Could not save: " + error.message; return; }
    form = null; if (mode !== "draft") sel.add = false; await load(); draw();
    const m = main.querySelector("#detail [data-st]"); if (m) m.textContent = mode === "draft" ? "Saved. Nobody else can see it until you send it." : "Saved. Thank you.";
  }
});
Y.editPages(c, "top", "Heading", "interviews", [{ k: "headline", label: "Bold line at the top (optional)", type: "text" }, { k: "sub", label: "The rest of the line (optional)", type: "textarea" }], () => draw());

await load();
draw();
Y.initDiscuss(c, "interviews", "Interviews");
// From the 9am reminder email: ?fb=<interview> opens the feedback; ?cand=<candidate> opens a person
if (qs("fb") && ivs.some((i) => i.id === qs("fb"))) show(qs("fb"), "feedback", { add: staffView });
else if (qs("cand") && ivs.some((i) => i.candidate_id === qs("cand"))) { const i = pickFor(qs("cand"), "feedback"); if (i) show(i.id, isPast(i) ? "feedback" : "pack"); }
})();