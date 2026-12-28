(async () => {
const { sb, esc, $, ROOT } = window.YS;
const Y = window.YS2;
const c = await Y.context({ search: true }); if (!c) return;
const main = $("main");
if (c.error) { await Y.shell(c, { back: { href: ROOT + "client/", label: "All searches" }, crumb: "Search room" }); return Y.showError(c.error); }
document.title = c.search.title + " | Search room";

/* The Overview: this week's update, the plan, and one panel per stage of the search.
   Everything on it is worked out from what is saved elsewhere in the room, so it shows where the search really is.
   It reads c.saved (what is really saved), never the example content staff see on unwritten pages. */
const LOCK_IMG = { candidate: "hydro", market: "dam", shortlist: "dusk", interviews: "field", brief: "pylon" };
const LOCK_NOTE = { brief: "After the briefing", candidate: "Before we approach anyone", market: "As we map the market", shortlist: "When the shortlist is ready", interviews: "When interviews are booked" };
const PANELS = {
  brief: ["Brief", "What the role needs, and the plan to get there."],
  market: ["Search", "Who we’re speaking to, and what the market is telling us."],
  candidate: ["Candidate Page", "What people read before they speak to us."],
  shortlist: ["Shortlist", "CVs, interview reports and our view on each person."],
  interviews: ["Interviews", "Interview packs, your feedback and everyone side by side."]
};
// Where the button on the weekly update can go: label, page, extra address
const GO = {
  brief: ["Check the Brief", "brief"], progress: ["See Our Progress", "market", "&view=progress"], market: ["See Market Intelligence", "market", "&view=market"],
  short: ["Open the Shortlist", "shortlist"], dates: ["See Interview Times", "interviews"], feed: ["Give Feedback", "interviews"], todo: ["See Your To-Dos", "process", "&view=todo"], none: ["No button"]
};
const STAGE_NAMES = ["Identify", "Attract", "Assess", "Appoint"];
const staffView = c.isStaff && !c.preview; // "My view"
const client = (c.client && c.client.name) || "the client";
const short = (c.client && c.client.demo_short) || client.split(" ")[0];
const num = (v) => { const m = /\d[\d,]*/.exec(String(v == null ? "" : v)); return m ? +m[0].replace(/,/g, "") : null; };
const WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
const word = (n) => WORDS[n] || String(n);
const listOf = (a) => a.length < 2 ? (a[0] || "") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
const lower = (s) => { s = String(s || "").trim().replace(/\.$/, ""); return /^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s; };
const fmtD = (d) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const MON = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
// "11 Dec", "w/c 4 Jan", "From 18 Jan" as a real date. The year comes from when the search started.
function when(v) {
  const m = /(\d{1,2})\s+([A-Za-z]{3})/.exec(String(v || "")); if (!m) return null;
  const mi = MON.indexOf(m[2].toLowerCase()); if (mi < 0) return null;
  const st = c.search.started_on ? new Date(c.search.started_on + "T00:00:00") : new Date();
  const d = new Date(st.getFullYear(), mi, +m[1]); if (d - st < -150 * 864e5) d.setFullYear(d.getFullYear() + 1);
  return { d, wc: /w\/c|week/i.test(v), end: new Date(+d + (/w\/c|week/i.test(v) ? 7 : 1) * 864e5) };
}
function today() { const t = Y.now(c); t.setHours(0, 0, 0, 0); return t; }
const access = (k) => !!(c.search.page_access && c.search.page_access[k]); // what the client can open, whoever is looking
let D = {}, editing = null;

async function load() {
  const sid = c.search.id;
  const [seenRow, comments, cands, decs, acts, ivs, fbs, confs] = (await Promise.all([
    sb.from("last_seen").select("seen_at").eq("user_id", c.user.id).eq("search_id", sid).maybeSingle(),
    sb.from("comments").select("id, page, anchor, candidate_id, author, author_name, body, created_at").eq("search_id", sid).order("created_at", { ascending: false }).limit(40),
    sb.from("search_candidates").select("id, full_name, company, sort, created_at").eq("search_id", sid).order("sort"),
    sb.from("decisions").select("candidate_id, user_id, decision").eq("search_id", sid),
    sb.from("search_actions").select("*").eq("search_id", sid).order("sort"),
    sb.from("search_interviews").select("id, candidate_id, stage, starts_at, status, outcome, panel, pack").eq("search_id", sid).order("starts_at"),
    sb.rpc("feedback_status", { p_search: sid }),
    sb.from("brief_confirmations").select("id").eq("search_id", sid).limit(1)
  ])).map((r) => r.data);
  D = { seen: seenRow ? new Date(seenRow.seen_at) : null, comments: comments || [], cands: cands || [], decs: decs || [], acts: Y.visibleActs(c, acts), ivs: (ivs || []).filter((i) => i.status !== "cancelled"), fbs: Array.isArray(fbs) ? fbs : [], confirmed: !!(confs || []).length, ids: await Y.staffIds() };
  D.mine = D.acts.filter((a) => a.side === "client" && a.status !== "Done").sort((a, b) => String(a.due_on || "9").localeCompare(String(b.due_on || "9")));
  D.funnel = ((((c.saved.market || {}).progress || {}).funnel) || []).filter((f) => f && f.k && num(f.n) != null);
  const now = Y.now(c);
  // Interviews that have happened and still need feedback from someone on the panel
  D.owed = D.ivs.filter((i) => i.starts_at && new Date(i.starts_at) < now && !i.outcome && (i.panel || []).some((p) => !D.fbs.some((f) => f.interview_id === i.id && f.status === "sent" && f.panellist === p)));
  D.next = D.ivs.filter((i) => i.starts_at && new Date(i.starts_at) >= now);
}

// Which stage the search is up to. That panel is double width with a dark outline.
function current() {
  if (access("interviews") && (D.owed.length || D.next.length) && D.ivs.some((i) => i.status === "done" || i.outcome)) return "interviews";
  if (access("shortlist") && D.cands.length) return "shortlist";
  if (access("interviews") && D.ivs.length) return "interviews";
  if (access("market")) return "market";
  return "brief";
}

/* The plan: dates still to come from The Process, then the interview stages */
const stagesOf = () => { const P = c.saved.process || {}; return (P.interviews && P.interviews.length ? P.interviews : []).filter((s) => s && s.t); };
function planRows() {
  const P = c.saved.process || {}, t = today(), iv = stagesOf();
  const known = iv.map((s) => s.t.toLowerCase());
  const rows = (P.dates || []).filter((d) => d && d.k && !d.done && !known.includes(d.k.toLowerCase()) && !(iv.length && /interviews$/i.test(d.k))).map((d) => [d.v, d.k]).concat(iv.map((s) => [s.when, s.t]));
  return rows.filter(([v]) => { const w = when(v); return !w || w.end > t; }).map(([v, k]) => { const w = when(v); const wk = new Date(+t - ((t.getDay() + 6) % 7) * 864e5), now = w && w.d >= wk && w.d < new Date(+wk + 7 * 864e5); return [now && w.wc ? "This week" : String(v || "").replace(/^from\s/i, "From "), k]; }).slice(0, 5);
}
function planCard() {
  const rows = planRows(); if (!rows.length || !Y.pageOpen(c, "process")) return "";
  return `<section class="card plan"><div class="hd"><h2>The Plan</h2><a class="link" href="${esc(Y.searchUrl(c, "process"))}">See the whole plan</a></div><dl class="pl">${rows.map(([v, k]) => `<dt>${esc(v)}</dt><dd>${esc(k)}</dd>`).join("")}</dl></section>`;
}

/* This week's update. Written with Edit; until then it shows the latest text already agreed on the Search or Process page. */
const canGo = (b) => b && GO[b] && b !== "none" && (staffView ? access(GO[b][1]) : Y.pageOpen(c, GO[b][1]));
function bestButton() {
  const cur = current();
  const order = [D.owed.length && "feed", held() && "dates", cur === "interviews" && "dates", cur === "shortlist" && "short", cur === "market" && "progress", !D.confirmed && cur === "brief" && "brief", D.mine.length && "todo", "brief"];
  return order.filter(Boolean).find(canGo) || "none";
}
function update() {
  const U = (c.saved.room || {}).update, m = ((c.saved.market || {}).progress || {}).update, P = c.saved.process || {};
  if (U && (U.title || U.body)) {
    const at = U.at ? new Date(U.at) : null, days = at ? (Date.now() - at) / 864e5 : 0;
    return { title: U.title || "", body: U.body || "", btn: U.btn || "auto", kick: at && days > 7 && !c.demo ? "Updated " + at.toLocaleDateString("en-GB", { day: "numeric", month: "long" }) : "This week’s update" };
  }
  if (m && m.title && access("market")) return { title: m.title, body: m.body || "", btn: "auto", kick: m.label || "This week’s update" };
  if (P.headline && access("process")) return { title: P.headline, body: P.sub || "", btn: "auto", kick: "Where we’re up to" };
  return { title: "Your search room is being set up", body: "We’ll post an update here every week, starting with the brief.", btn: "none", kick: "Sonder & Metric" };
}
const held = () => D.next.some((i) => (i.pack || {}).held);
function btnHtml(b) { const g = GO[b]; return `<a class="b pri big" href="${esc(Y.searchUrl(c, g[1]) + (g[2] || ""))}">${esc(b === "dates" && held() ? "Confirm Interview Times" : g[0])}</a>`; }
const face = (kick, right) => `<div class="top"><div class="up-by"><img src="${ROOT}img/josh.jpg" alt=""><div><b>Josh Foulkes</b><span>${esc(kick)}</span></div></div>${right || ""}</div>`;
function updateCard() {
  if (editing) return editCard();
  const u = update(), b = u.btn === "auto" ? bestButton() : u.btn;
  const go = canGo(b) ? btnHtml(b) : "";
  const mail = c.canEdit ? `<button type="button" class="b big" data-update>Email ${esc(short)} an update</button>` : "";
  return `<section class="card upd">${face(u.kick, c.canEdit ? `<button type="button" class="edit" data-upd-edit>Edit</button>` : "")}<h2>${esc(u.title)}</h2>${u.body ? `<p class="bd">${esc(u.body)}</p>` : ""}${go || mail ? `<div class="go">${go}${mail}</div>` : ""}</section>`;
}
/* Suggested updates: plain rules over what is in the room (no AI wording). Each says why it is offered. */
function suggestions() {
  const out = [], m = ((c.saved.market || {}).progress || {}).update, P = c.saved.process || {}, w = Y.week(c).cur;
  const nameOf = (id) => (D.cands.find((x) => x.id === id) || {}).full_name || "a candidate";
  if (access("interviews") && D.owed.length) { const n = [...new Set(D.owed.map((i) => nameOf(i.candidate_id)))]; out.push({ h: n.length === 1 ? `How did you find ${n[0].split(" ")[0]}?` : `How did the interviews go?`, p: `We’d like your thoughts on ${listOf(n)} while the conversation${n.length > 1 ? "s are" : " is"} fresh. It takes two minutes, or ask Josh to call you instead.`, b: "feed", why: `${word(D.owed.length)} interview${D.owed.length === 1 ? " is" : "s are"} still waiting on feedback.` }); }
  if (access("interviews") && held()) { const h = D.next.filter((i) => (i.pack || {}).held); out.push({ h: "Could you confirm the interview times?", p: `We’re holding ${h.length === 1 ? "a time" : `${word(h.length).toLowerCase()} times`} for ${listOf([...new Set(h.map((i) => nameOf(i.candidate_id)))])}. If ${h.length === 1 ? "it works" : "they work"} for you, please confirm so everyone has ${h.length === 1 ? "it" : "them"} in the diary.`, b: "dates", why: `${word(h.length)} interview time${h.length === 1 ? " is" : "s are"} held, not booked.` }); }
  else if (access("interviews") && D.next.length) { const a = D.next.slice(0, 3).map((i) => `${nameOf(i.candidate_id)} on ${new Date(i.starts_at).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}`); out.push({ h: D.next.length === 1 ? "Your next interview is booked" : `${word(D.next.length)} interviews in the diary`, p: `You’re meeting ${listOf(a)}. There’s an Interview Pack for each of them, with where to probe and questions to ask.`, b: "dates", why: `${word(D.next.length)} interview${D.next.length === 1 ? " is" : "s are"} booked.` }); }
  if (access("shortlist") && D.cands.length) out.push({ h: D.cands.length === 1 ? "Someone to talk through with you" : `${word(D.cands.length)} people to talk through with you`, p: `We’ve put forward ${listOf(D.cands.map((x) => x.full_name))}. You’ll find each CV, how they compare with the brief, and our view. Tell us who you’d like to meet.`, b: "short", why: "The shortlist is open to the client." });
  if (m && m.title && access("market")) out.push({ h: m.title, p: m.body || "", b: "progress", why: `The latest update on the Search page${m.label ? ` (${m.label})` : ""}.` });
  if (D.mine.length) { const two = D.mine.slice(0, 2), due = two.find((a) => a.due_on); out.push({ h: D.mine.length === 1 ? "One thing we need from you" : `${word(D.mine.length)} things we need from you`, p: `When you have a moment, could you ${listOf(two.map((a) => lower(a.action)))}?${due ? ` We’d like this by ${new Date(due.due_on).toLocaleDateString("en-GB", { day: "numeric", month: "long" })} if you can.` : ""} It helps us keep to the plan.`, b: "todo", why: `${word(D.mine.length)} client to-do${D.mine.length === 1 ? " is" : "s are"} open.` }); }
  if (!D.confirmed && access("brief") && !access("shortlist")) out.push({ h: "First, let’s agree what the role needs", p: "We’ve written up what we took from our conversation with you. It shapes who we look for and how we assess them, so please tell us if anything feels off.", b: "brief", why: "Nobody has confirmed the brief yet." });
  if ((P.quiet_weeks || []).includes(w) && P.quiet_note) out.push({ h: /christmas/i.test(P.quiet_note) ? "A quieter week over Christmas" : "A quieter week", p: P.quiet_note, b: "auto", why: "The plan marks this as a quiet week." });
  const f = (re) => D.funnel.find((x) => re.test(x.k)), fm = f(/mapped/i), fa = f(/approach/i), fs = f(/spoken/i);
  if (fm && fa && fs && access("market")) out.push({ h: `${fs.n} conversations so far`, p: `We’ve mapped ${fm.n} people, approached ${fa.n} and spoken to ${fs.n}. You can see where everyone is up to on the Search page.`, b: "progress", why: "From the numbers on the Search page." });
  const nx = planRows()[0]; if (nx && nx[0]) out.push({ h: `Next: ${lower(nx[1]).replace(/^stage/, "Stage")}`, p: `The next date in the plan is ${lower(nx[1]).replace(/^stage/, "Stage")}, ${nx[0] === "This week" ? "this week" : lower(nx[0])}. We’re on hand if anything needs to move.`, b: "todo", why: "The next date in the plan." });
  return out.slice(0, 6);
}
function editCard() {
  const e = editing, best = bestButton();
  const keys = ["auto"].concat(Object.keys(GO));
  return `<section class="card upd">${face("Editing this week’s update")}<div class="ued">
    <div><div class="lb" style="padding:0">Suggested from what’s happening in the search</div><p class="hp0">Pick one to start from, then change anything you like.</p><div class="sug">${suggestions().map((g, i) => `<button type="button" data-sug="${i}" aria-pressed="${e.title === g.h && e.body === g.p}"><b>${esc(g.h)}</b><span>${esc(g.why)}</span></button>`).join("")}</div></div>
    <div><label for="uph">Heading</label><input id="uph" type="text" maxlength="140" value="${esc(e.title)}"></div>
    <div><label for="upp">Message</label><textarea id="upp" rows="5">${esc(e.body)}</textarea></div>
    <div role="group" aria-label="Button"><div class="lb" style="padding:0">Button</div><p class="hp0">Automatic follows the stage of the search. Right now that is ${best === "none" ? "no button" : "“" + esc(GO[best][0]) + "”"}. A button only shows if ${esc(short)} can open the page it goes to.</p><div class="bpick">${keys.map((k) => `<button type="button" data-ub="${k}" aria-pressed="${e.btn === k}">${esc(k === "auto" ? "Automatic" : GO[k][0])}</button>`).join("")}</div></div>
    <div class="ft"><button type="button" class="b pri" data-upd-save>Save update</button><button type="button" class="b" data-upd-cancel>Cancel</button><span data-upd-st role="status">Saving updates the page. It doesn’t email anyone.</span></div></div></section>`;
}

/* When a closed stage opens: the date set in "Edit panels", or the one in the plan, or a plain phrase */
function opens(k) {
  const cfg = (((c.saved.room || {}).tiles) || {})[k] || {}, P = c.saved.process || {}, iv = stagesOf(), t = today();
  if (cfg.opens) return cfg.opens;
  const find = (re) => [...iv.map((s) => [s.t, s.when]), ...(P.dates || []).filter((d) => d && !d.done).map((d) => [d.k, d.v])].find(([n, v]) => re.test(n || "") && v);
  let v = "";
  if (k === "shortlist") v = (find(/shortlist/i) || [])[1];
  if (k === "interviews") v = ((iv.find((s) => !/shortlist/i.test(s.t) && s.when)) || {}).when || (find(/interview/i) || [])[1];
  if (k === "market" || (k !== "brief" && !v)) v = v || (/(from|opens?)\s+(\d|[A-Z])/i.test(cfg.chip || "") ? cfg.chip : "");
  const w = when(v);
  if (w) return w.end > t ? (w.wc ? "Week of " : "") + w.d.getDate() + " " + MONTHS[w.d.getMonth()] : LOCK_NOTE[k];
  const m = new RegExp("(" + MONTHS.join("|") + ")", "i").exec(v || "");
  return m && (MONTHS.indexOf(m[1][0].toUpperCase() + m[1].slice(1).toLowerCase()) !== t.getMonth()) ? (/late|early|mid/i.exec(v) || [""])[0] + " " + m[1] : LOCK_NOTE[k];
}
const candUrl = () => { const u = ((((c.saved.room || {}).tiles) || {}).candidate || {}).url || ""; return /^https?:\/\//.test(u) ? u : ""; };
const lockBtn = (k, open) => staffView ? `<button type="button" class="b sm" data-lock="${k}" aria-label="${open ? "Lock" : "Unlock"} ${esc(PANELS[k][0])}">${open ? "Lock" : "Unlock"}</button>` : "";

function shutPanel(k) {
  const [title, desc] = PANELS[k], cfg = (((c.saved.room || {}).tiles) || {})[k] || {}, o = opens(k);
  const url = k === "candidate" ? candUrl() : Y.searchUrl(c, k === "market" ? "market" : k);
  return `<div class="pan shut"><img src="${esc(cfg.image || `${ROOT}img/${LOCK_IMG[k]}.jpg`)}" alt=""><div class="pt"><h3>${esc(title)}</h3>${Y.ICON.lock}<span class="sr">Not open yet</span></div><div class="pb0"><div class="op">Opens</div><div class="od">${esc(o)}</div><div class="pf"><span>${esc(desc)}</span>${staffView ? `<span class="acts">${url ? `<a class="b sm" href="${esc(url)}"${k === "candidate" ? ' target="_blank" rel="noopener"' : ""} aria-label="Preview ${esc(title)}">Preview</a>` : ""}${lockBtn(k)}</span>` : ""}</div></div></div>`;
}
function openPanel(k, cur) {
  let [title, foot] = PANELS[k]; const cfg = (((c.saved.room || {}).tiles) || {})[k] || {}, B = c.saved.brief || {};
  let pill = "", cls = "", vis = "", href = Y.searchUrl(c, k), ext = false;
  const withYou = staffView ? `With ${short} now` : "With you now";
  if (k === "brief") {
    if (!access("brief") && access("process")) href = Y.searchUrl(c, "process");
    vis = `<div class="pbars" aria-hidden="true">${(B.comps || []).slice(0, 8).map((x) => `<i style="height:${Math.round((num(x.need) || 3) / 5 * 100)}%"></i>`).join("")}</div>`;
    if (!(B.comps || []).length) vis = "";
    if (D.confirmed) { pill = "Confirmed"; cls = "ok"; } else if (cur) { pill = withYou; cls = "now"; foot = "Please check it, and tell us if we’ve missed anything."; }
  }
  if (k === "candidate") {
    const u = candUrl(); if (!u) return shutPanel(k); href = u; ext = true; pill = "Live"; cls = "ok";
    vis = `<div class="ppage" style="background-image:url('${esc(cfg.image || `${ROOT}img/hydro.jpg`)}')"><span>${esc(client)}</span><b>${esc(c.search.title)}</b></div>`;
  }
  if (k === "market") {
    const F = D.funnel, pick = F.length > 4 ? [F.find((x) => /mapped/i.test(x.k)) || F[0], F.find((x) => /approach/i.test(x.k)), F.find((x) => /spoken/i.test(x.k)), F[F.length - 1]].filter((x, i, a) => x && a.indexOf(x) === i) : F;
    const mx = Math.max(1, ...pick.map((x) => num(x.n)));
    vis = pick.length ? `<div class="pfun">${pick.map((x, i) => `<span>${esc(x.k.replace(/^market mapped$/i, "Mapped"))}</span><span class="tr${/shortlist/i.test(x.k) ? " last" : ""}"><i style="width:${Math.max(3, num(x.n) / mx * 100)}%"></i></span><b>${esc(x.n)}</b>`).join("")}</div>` : `<p style="color:var(--soft)">We’re mapping the market now. This page fills in as we go.</p>`;
    const sp = F.find((x) => /spoken/i.test(x.k)); if (sp) { pill = `${sp.n} conversation${num(sp.n) === 1 ? "" : "s"}`; } if (cur) { pill = "Under way now"; cls = "now"; }
  }
  if (k === "shortlist") {
    const n = D.cands.length;
    vis = n ? `<div class="pppl">${D.cands.slice(0, 9).map((x) => `<span><i class="rav d" style="font-style:normal" aria-hidden="true">${esc(Y.initials(x.full_name))}</i>${esc(x.full_name)}</span>`).join("")}</div>` : `<p style="color:var(--soft)">Nobody has been added yet.</p>`;
    const mineN = new Set(D.decs.filter((d) => d.user_id === c.user.id).map((d) => d.candidate_id)).size;
    if (cur && n) { pill = withYou; cls = "now"; if (!c.isStaff && mineN < n) foot = mineN ? `Your view is still needed on ${n - mineN} of the ${n}.` : "Tell us who you’d like to meet."; } else if (n) pill = `${n} ${n === 1 ? "person" : "people"}`;
  }
  if (k === "interviews") {
    const iv = stagesOf().slice(0, 4), t = today();
    vis = iv.length ? `<div class="pstg">${iv.map((s) => { const w = when(s.when); return `<div${w && w.end <= t ? ' class="done"' : ""}>${esc(s.t.replace(/^(stage \d).*/i, "$1").replace(/^shortlist review$/i, "Review"))}<br>${esc((w ? fmtD(w.d) : s.when || ""))}</div>`; }).join("")}</div>` : `<p style="color:var(--soft)">Interview times show here once they’re booked.</p>`;
    if (D.owed.length) { pill = staffView ? "Feedback to chase" : "Your feedback, please"; cls = "now"; } else if (D.next.length) { const d = new Date(D.next[0].starts_at); pill = `Next: ${d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}`; if (cur) cls = "now"; }
  }
  if (cfg.foot_line) foot = cfg.foot_line;
  return `<div class="pan${cur ? " cur" : ""}"><div class="pt"><h3><a class="pa" href="${esc(href)}"${ext ? ' target="_blank" rel="noopener"' : ""}>${esc(title)}${ext ? ' ↗<span class="sr"> (opens in a new tab)</span>' : ""}</a></h3>${pill ? `<span class="chip ${cls}">${esc(pill)}</span>` : ""}</div>${vis ? `<div class="pv">${vis}</div>` : `<div class="pv"></div>`}<div class="pf"><span>${esc(foot)}</span>${lockBtn(k, true)}</div></div>`;
}

const PAGE_LABEL = { room: "Overview", brief: "The Brief", process: "The Process", market: "Search", shortlist: "Shortlist", agreement: "Our Agreement", candidate: "Candidate Page", interviews: "Interviews" };
const pageUrl = (p) => (p === "room" ? Y.searchUrl(c) : p === "candidate" ? candUrl() || Y.searchUrl(c) : Y.searchUrl(c, p));

function waiting() {
  if (!D.mine.length) return "";
  const two = D.mine.slice(0, 2);
  return `<div class="wait"><div class="wh"><span>${staffView ? "Waiting on " + esc(short) : "Waiting on you"}</span>${Y.pageOpen(c, "process") ? `<a href="${esc(Y.searchUrl(c, "process") + "&view=todo")}">See all to-dos</a>` : ""}</div><div class="wl">${two.map((a) => `<div class="wi">${Y.canTick(c, a) ? `<button type="button" class="tick" data-tick="${esc(a.id)}" aria-pressed="false" aria-label="Mark as done: ${esc(a.action)}"></button>` : `<span class="tick ro" aria-hidden="true"></span>`}<span><b>${esc(a.action)}</b><span>${esc([a.owner, a.due_on ? fmtD(new Date(a.due_on)) : ""].filter(Boolean).join(", "))}</span></span></div>`).join("")}</div></div>`;
}

function paint() {
  const cfgs = ((c.saved.room || {}).tiles) || {}, cur = current(), isNew = (ts) => D.seen && new Date(ts) > D.seen;
  const candName = Object.fromEntries(D.cands.map((x) => [x.id, x.full_name]));
  // What's new since the last visit
  const news = [], byPage = {}, newCands = D.cands.filter((x) => isNew(x.created_at));
  if (newCands.length && Y.pageOpen(c, "shortlist") && access("shortlist")) news.push([`${newCands.length} ${newCands.length === 1 ? "person" : "people"} added to the shortlist`, Y.searchUrl(c, "shortlist")]);
  D.comments.filter((m) => isNew(m.created_at) && m.author !== c.user.id).forEach((m) => { byPage[m.page] = (byPage[m.page] || 0) + 1; });
  Object.entries(byPage).forEach(([p, n]) => news.push([`${n} new comment${n === 1 ? "" : "s"} on ${PAGE_LABEL[p]}`, pageUrl(p)]));
  const inbox = D.comments.slice(0, 6).map((m) => `<li><a href="${esc(pageUrl(m.page))}" style="display:flex;gap:14px;align-items:center;text-decoration:none;color:inherit"><span class="rav${D.ids.has(m.author) ? " d" : ""}" aria-hidden="true">${esc(Y.initials(m.author_name))}</span><span style="flex:1;min-width:0"><span style="display:block;font-size:14px;color:var(--mut)"><b style="color:var(--ink);font-weight:600">${esc(m.author_name)}</b> on ${esc(m.candidate_id ? candName[m.candidate_id] || "a candidate" : m.anchor || PAGE_LABEL[m.page])}, ${esc(Y.fmtWhen(m.created_at))}</span><span style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(m.body)}</span></span>${isNew(m.created_at) && m.author !== c.user.id ? `<span class="chip now">New</span>` : ""}</a></li>`).join("");
  // The order keeps the double-width panel from leaving a gap
  const order = cur === "market" ? ["brief", "market", "candidate", "shortlist", "interviews"] : ["brief", "candidate", "market", "shortlist", "interviews"];
  const isOpen = (k) => k === "brief" ? access("brief") || access("process") : access(k);
  main.innerHTML = `${Y.band(c, { home: true, photo: (cfgs.room || {}).image || ROOT + "img/pylon.jpg", right: waiting() })}
  ${news.length ? `<div class="newrow"><b>New since your last visit</b>${news.map(([t, h]) => `<a href="${esc(h)}">${esc(t)}</a>`).join("")}</div>` : ""}
  <div class="rrow">${updateCard()}${planCard()}</div>
  <div class="pans">${order.map((k) => isOpen(k) ? openPanel(k, k === cur) : shutPanel(k)).join("")}</div>
  ${inbox ? `<section class="card"><div class="hd"><h2>Conversation</h2></div><ul class="rlist">${inbox}</ul></section>` : ""}`;
}
async function draw() { await load(); paint(); }

/* Unlocking shows what the client is about to see, because it takes effect straight away */
function askLock(k) {
  const [title] = PANELS[k], open = access(k);
  Y.closePanels();
  const what = open ? `${short} won’t be able to open it until you unlock it again. Nothing is deleted.`
    : k === "shortlist" ? (D.cands.length ? `${short} will see ${D.cands.length} ${D.cands.length === 1 ? "person" : "people"}: ${listOf(D.cands.map((x) => x.full_name))}. Check these are the real people for this search, not examples.` : "Nobody is on the shortlist yet, so the page will look empty.")
    : k === "interviews" ? (D.ivs.length ? `${short} will see ${D.ivs.length} interview${D.ivs.length === 1 ? "" : "s"}.` : "No interviews are booked yet. They’ll see the interview stages from the plan.")
    : k === "market" ? (c.saved.market && Object.keys(c.saved.market).length ? `${short} will see Progress and Market Intelligence as they stand now.` : "Nothing is written on this page yet, so most of it will be empty.")
    : k === "candidate" && !candUrl() ? "There is no Candidate Page address yet. Add it under More, Edit panels." : `${short} will be able to open it straight away.`;
  const scrim = document.createElement("div"); scrim.className = "scrim";
  const m = document.createElement("div"); m.className = "modal confirm-box"; m.setAttribute("role", "dialog"); m.setAttribute("aria-label", title);
  m.innerHTML = `<h2>${open ? "Lock" : "Unlock"} ${esc(title)}?</h2><p>${esc(what)} Nobody is emailed.</p><div class="small" data-st role="status"></div><div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="b" data-no>Cancel</button><button type="button" class="b pri" data-yes>${open ? "Lock" : "Unlock"}</button></div>`;
  document.body.append(scrim, m);
  const close = () => { scrim.remove(); m.remove(); };
  scrim.addEventListener("click", close); m.querySelector("[data-no]").addEventListener("click", close); m.querySelector("[data-yes]").focus();
  m.querySelector("[data-yes]").addEventListener("click", async (e) => {
    e.target.disabled = true;
    // Read the switches fresh, so a change made in another tab is not undone
    const { data, error: e0 } = await sb.from("searches").select("page_access").eq("id", c.search.id).single();
    const v = Object.assign({}, (data && data.page_access) || {}, { [k]: !open }); if (k === "brief" && open) v.process = false;
    const { error } = e0 ? { error: e0 } : await sb.from("searches").update({ page_access: v }).eq("id", c.search.id);
    if (error) { e.target.disabled = false; m.querySelector("[data-st]").textContent = "Could not save: " + error.message; return; }
    c.search.page_access = v; close(); paint(); refreshNav();
  });
}
function refreshNav() { const b = document.querySelector(".rbar"); if (b) { document.querySelectorAll(".rnav").forEach((n) => { n.innerHTML = Y.navHtml(c, "room"); }); } }

if (c.canEdit) {
  const tileFields = [{ k: "tiles.room.image", label: "Banner photo: image address (leave blank for the usual one)", type: "text" }, { k: "tiles.candidate.url", label: "Candidate Page address (opens in a new tab)", type: "text" }];
  Object.entries(PANELS).forEach(([k, [t]]) => { if (k !== "brief") tileFields.push({ k: `tiles.${k}.opens`, label: `${t}: when it opens (blank takes it from the plan)`, type: "text" }); tileFields.push({ k: `tiles.${k}.image`, label: `${t}: photo address (optional)`, type: "text" }); });
  Y.onEdit("room", () => {
    const value = {}; tileFields.forEach((f) => Y.setPath(value, f.k, Y.clone(Y.getPath(c.saved.room || {}, f.k)) || ""));
    Y.openEditor({ title: "Panels on the Overview", fields: tileFields, value, onSave: async (v) => { await Y.savePages(c, tileFields.map((f) => ["room." + f.k, Y.getPath(v, f.k) || ""])); paint(); } });
  });
}
if (staffView) Y.onEdit("access", () => Y.openEditor({
    title: "Pages the client can open", help: "Pages switched off show with a padlock. The agreement is only ever shown to company admins.",
    fields: [["brief", "The Brief"], ["process", "The Process and To Do"], ["candidate", "Candidate Page"], ["market", "Search"], ["shortlist", "Shortlist"], ["interviews", "Interviews"], ["agreement", "Our Agreement"]].map(([k, l]) => ({ k, label: l, type: "bool" })).concat([{ k: "_stage", label: "Stage shown in the list of searches", type: "select", options: [["0", "1 · Identify"], ["1", "2 · Attract"], ["2", "3 · Assess"], ["3", "4 · Appoint"]] }]),
    value: Object.assign({}, c.search.page_access, { _stage: String(c.search.stage || 0) }),
    onSave: async (v) => { const st = parseInt(v._stage, 10) || 0; delete v._stage; const { error } = await sb.from("searches").update({ page_access: v, stage: st }).eq("id", c.search.id); if (error) throw error; c.search.page_access = v; c.search.stage = st; paint(); refreshNav(); }
}));

main.addEventListener("input", (e) => { if (!editing) return; if (e.target.id === "uph") editing.title = e.target.value; if (e.target.id === "upp") editing.body = e.target.value; });
main.addEventListener("click", async (e) => {
  const q = (s) => e.target.closest(s);
  const lk = q("[data-lock]"); if (lk) return askLock(lk.dataset.lock);
  if (q("[data-upd-edit]")) { const u = update(); const mine = (c.saved.room || {}).update; editing = { title: u.title, body: u.body, btn: (mine && mine.btn) || "auto" }; paint(); return $("uph").focus(); }
  if (q("[data-upd-cancel]")) { editing = null; return paint(); }
  const s = q("[data-sug]"); if (s) { const g = suggestions()[+s.dataset.sug]; editing = { title: g.h, body: g.p, btn: g.b }; return paint(); }
  const ub = q("[data-ub]"); if (ub) { editing.btn = ub.dataset.ub; return paint(); }
  const sv = q("[data-upd-save]"); if (sv) {
    const st = main.querySelector("[data-upd-st]"); if (!editing.title.trim()) { st.textContent = "Add a heading first."; return; }
    sv.disabled = true; st.textContent = "Saving…";
    try { await Y.savePages(c, "room.update", { title: editing.title.trim(), body: editing.body.trim(), btn: editing.btn, at: new Date().toISOString() }); editing = null; paint(); } catch (err) { sv.disabled = false; st.textContent = "Could not save: " + (err.message || err); }
    return;
  }
  const t = q("[data-tick]"); if (!t) return;
  t.disabled = true;
  try { await Y.tickAction(c, t.dataset.tick, !t.classList.contains("on")); await draw(); }
  catch (err) { t.disabled = false; const n = document.createElement("div"); n.className = "err"; n.textContent = "Could not save: " + (err.message || err); main.prepend(n); setTimeout(() => n.remove(), 5000); }
});

// "Update <client>": the only way the client gets an email from the portal.
// The draft compares how the search stands now with a snapshot saved at the last update,
// so anything changed and changed back since then does not appear.
const PAGE_NAMES = { brief: "The Brief", process: "The Process", candidate: "The Candidate Page", market: "Search", shortlist: "The Shortlist", interviews: "Interviews" };
async function snapshotNow() {
  const [{ data: acts }, { data: cands }] = await Promise.all([
    sb.from("search_actions").select("id, action, side, owner, status, due_on, admin_only").eq("search_id", c.search.id),
    sb.from("search_candidates").select("id, full_name").eq("search_id", c.search.id)
  ]);
  const pa = c.search.page_access || {};
  return {
    stage: c.search.stage || 0,
    pages: Object.keys(PAGE_NAMES).filter((k) => pa[k]),
    done: (acts || []).filter((a) => a.status === "Done" && !a.admin_only).map((a) => a.id),
    client_open: (acts || []).filter((a) => a.side === "client" && a.status !== "Done" && !a.admin_only).map((a) => a.id),
    // People on a shortlist the client cannot open yet are never mentioned
    cands: pa.shortlist ? (cands || []).map((x) => x.id) : [],
    _acts: acts || [], _cands: cands || []
  };
}
function changes(prev, now) {
  const out = [], P = prev || { stage: now.stage, pages: [], done: [], client_open: [], cands: [] };
  const byId = Object.fromEntries(now._acts.map((a) => [a.id, a]));
  const stages = ((c.pages.room || {}).stages) || STAGE_NAMES;
  if (now.stage !== P.stage) out.push(`The search has moved to ${stages[now.stage] || "the next stage"}.`);
  now.pages.filter((k) => !P.pages.includes(k)).forEach((k) => out.push(`${PAGE_NAMES[k]} is now open in your search room.`));
  const newCands = now.cands.filter((id) => !P.cands.includes(id));
  if (newCands.length) out.push(newCands.length === 1 ? "One person has been added to your shortlist." : `${newCands.length} people have been added to your shortlist.`);
  now.done.filter((id) => !P.done.includes(id) && byId[id] && byId[id].side !== "client").forEach((id) => out.push(`Done: ${byId[id].action}.`));
  now.client_open.filter((id) => !P.client_open.includes(id)).forEach((id) => { const a = byId[id]; out.push(`New for you: ${a.action}${a.due_on ? ` (by ${new Date(a.due_on).toLocaleDateString("en-GB", { day: "numeric", month: "short" })})` : ""}.`); });
  return out;
}
async function openUpdate() {
  Y.closePanels();
  const clientName = (c.client && c.client.name) || "the client";
  const [{ data: last }, { data: people }, { data: members }, now] = await Promise.all([
    sb.from("search_updates").select("sent_at, snapshot").eq("search_id", c.search.id).order("sent_at", { ascending: false }).limit(1).maybeSingle(),
    sb.from("client_contacts").select("id, full_name, email, role, has_access").eq("client_id", c.search.client_id).order("sort"),
    sb.from("search_members").select("contact_id").eq("search_id", c.search.id),
    snapshotNow()
  ]);
  const memberIds = new Set((members || []).map((m) => m.contact_id));
  const who = (people || []).filter((x) => x.has_access && x.email && (x.role === "admin" || memberIds.has(x.id)));
  const lines = changes(last && last.snapshot, now);
  const since = last ? new Date(last.sent_at).toLocaleDateString("en-GB", { day: "numeric", month: "long" }) : "";
  const scrim = document.createElement("div"); scrim.className = "scrim";
  const p = document.createElement("aside"); p.className = "panel upd"; p.setAttribute("role", "dialog"); p.setAttribute("aria-label", "Update " + clientName);
  p.innerHTML = `<div class="ph"><div style="flex:1"><div class="small muted" style="font-weight:600;letter-spacing:.08em;text-transform:uppercase">Send an update</div><div style="font-size:19px;font-weight:600">Update ${esc(clientName)}</div><div class="small muted" style="margin-top:3px">${since ? "Changes since your last update on " + esc(since) + "." : "This will be the first update for this search."} Nothing goes until you press Send.</div></div><button type="button" class="x" aria-label="Close">×</button></div>
    <div class="pb upd-grid">
      <div style="display:grid;gap:16px;align-content:start">
        <div class="f">To${who.length ? `<div style="display:grid;gap:6px;font-weight:400;margin-top:4px">${who.map((x) => `<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-to="${esc(x.email)}" checked style="width:auto">${esc(x.full_name)} <span class="muted small">${esc(x.email)}</span></label>`).join("")}</div>` : `<span class="small muted" style="font-weight:400">Nobody at ${esc(clientName)} has an email and access yet (Admin, Manage, Access).</span>`}</div>
        <label class="f">Your note <span class="muted small" style="font-weight:400">Optional. Goes at the top.</span><textarea data-note rows="4" placeholder="A line or two in your own words"></textarea></label>
        <div class="f">What has changed${lines.length ? `<div style="display:grid;gap:6px;font-weight:400;margin-top:4px">${lines.map((l, i) => `<label style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" data-line="${i}" checked style="width:auto;margin-top:3px">${esc(l)}</label>`).join("")}</div>` : `<span class="small muted" style="font-weight:400">Nothing has changed since the last update. You can still send a note.</span>`}</div>
      </div>
      <div><div class="small muted" style="font-weight:600;margin-bottom:6px">Preview</div><div class="upd-preview" data-preview></div></div>
    </div>
    <div class="pf"><div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="b" data-cancel>Cancel</button><button type="button" class="b pri" data-send>Send update</button></div><div class="small muted" data-st></div></div>`;
  document.body.append(scrim, p);
  const close = () => { scrim.remove(); p.remove(); };
  scrim.addEventListener("click", close);
  const preview = () => {
    const note = p.querySelector("[data-note]").value.trim();
    const chosen = lines.filter((_, i) => p.querySelector(`[data-line="${i}"]`).checked);
    const firsts = who.filter((x) => p.querySelector(`[data-to="${x.email}"]`).checked).map((x) => x.full_name.split(" ")[0]);
    const hi = firsts.length ? firsts.slice(0, -1).join(", ") + (firsts.length > 1 ? " and " : "") + firsts[firsts.length - 1] : "";
    p.querySelector("[data-preview]").innerHTML = `<div class="upd-mail"><div class="upd-mail-hd">Search Rooms · Sonder &amp; Metric</div><div style="padding:18px 20px;display:grid;gap:12px">
      <div style="font-size:16px;font-weight:600">An update on your search</div>
      <div class="small muted">${esc(c.search.title)}</div>
      ${hi ? `<p>Hi ${esc(hi)},</p>` : ""}
      ${note ? `<p style="white-space:pre-wrap">${esc(note)}</p>` : ""}
      ${chosen.length ? `<ul style="margin:0;padding-left:18px;display:grid;gap:4px">${chosen.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : ""}
      <p><span class="upd-btn">Open your search room</span></p>
      <p>${esc(((c.name || "") .split(" ")[0]) || "Josh")}</p></div></div>`;
  };
  p.addEventListener("input", preview); p.addEventListener("change", preview); preview();
  p.addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.classList.contains("x") || b.hasAttribute("data-cancel")) return close();
    if (b.hasAttribute("data-send")) {
      const st = p.querySelector("[data-st]");
      const to = who.filter((x) => p.querySelector(`[data-to="${x.email}"]`).checked).map((x) => x.email);
      const note = p.querySelector("[data-note]").value.trim();
      const chosen = lines.filter((_, i) => p.querySelector(`[data-line="${i}"]`).checked);
      if (!to.length) return (st.textContent = "Choose at least one person to send it to.");
      if (!note && !chosen.length) return (st.textContent = "Add a note or keep at least one change.");
      b.disabled = true; st.textContent = "Sending…";
      const snap = Object.assign({}, now); delete snap._acts; delete snap._cands;
      const { data, error } = await sb.functions.invoke("send-update", { body: { search_id: c.search.id, to, note, lines: chosen, snapshot: snap } });
      if (error || (data && data.error)) {
        let why = (data && data.error) || error.message;
        try { const j = error && error.context && await error.context.json(); if (j && j.error) why = j.error; } catch (_) {}
        b.disabled = false; st.textContent = "Could not send: " + why; return;
      }
      st.textContent = "Sent to " + to.length + (to.length === 1 ? " person." : " people."); setTimeout(close, 1200);
    }
  });
}
document.addEventListener("click", (e) => { if (e.target.closest("[data-update]")) openUpdate(); });

await Y.shell(c, { page: "room", more: (c.canEdit ? `<button type="button" data-edit="room">Edit panels</button>` : "") + (staffView ? `<button type="button" data-edit="access">Pages ${esc(short)} can open</button>` : "") });
await draw();
Y.initDiscuss(c, "room", "Overview");
Y.markSeen(c);
})();
