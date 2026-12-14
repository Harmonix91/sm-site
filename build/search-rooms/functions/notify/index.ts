// Search Rooms: instant emails to Sonder & Metric when a client acts in the portal.
// Called by database triggers (comments, brief_confirmations, decisions, interview feedback,
// interview outcomes, offer approvals) with ids only.
// Also called by pg_cron at 08:00 and 09:00 UTC with {kind:"reminders"}: at 9am London time it emails
// each panel member who has not sent feedback on yesterday's interview (the only automatic client email).
// It re-reads everything with the service role, so a caller cannot invent content,
// and notify_log makes sure each event is emailed at most once.
import { createClient } from "jsr:@supabase/supabase-js@2";

const FROM = "Search Rooms · Sonder & Metric <portal@sonderandmetric.com>";
const REPLY_TO = "josh@sonderandmetric.com";
const ALWAYS = ["josh@sonderandmetric.com", "sarah@sonderandmetric.com"]; // plus anyone in the staff table
const SITE = "https://sonderandmetric.com/search-rooms/";
const DEC: Record<string, string> = { interview: "Interview", hold: "Hold", no: "Not for us" };
const PAGE: Record<string, [string, string]> = {
  room: ["Search room", ""], brief: ["The Brief", "brief/"], process: ["The Process", "process/"],
  market: ["Market Intelligence", "market/"], shortlist: ["Shortlist", "shortlist/"], agreement: ["Our Agreement", "agreement/"],
  interviews: ["Client Interviews", "interviews/"],
};
const CALL: Record<string, string> = { through: "Through to the next stage", talk: "Talk it through", no: "Not progressing" };
const OUT: Record<string, string> = { through: "Through", hold: "On hold", no: "Not progressing" };

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const link = (searchId: string, page: string) => `${SITE}role/${(PAGE[page] || PAGE.room)[1]}?id=${searchId}`;

async function staffIds() {
  const { data } = await sb.from("staff").select("user_id,email");
  return data || [];
}
async function recipients() {
  const s = await staffIds();
  return [...new Set(ALWAYS.concat(s.map((x) => x.email).filter(Boolean)))];
}
async function searchInfo(id: string) {
  const { data } = await sb.from("searches").select("id,title,clients(name)").eq("id", id).maybeSingle();
  return { title: data?.title || "A search", client: (data as any)?.clients?.name || "" };
}
async function contactName(searchId: string, userId: string) {
  const { data: s } = await sb.from("searches").select("client_id").eq("id", searchId).maybeSingle();
  const { data } = await sb.from("client_contacts").select("full_name").eq("client_id", s?.client_id).eq("user_id", userId).maybeSingle();
  return data?.full_name || "Someone at the client";
}
// Claim an event; false if it was already sent. For decisions the value is compared, so flipping back sends nothing.
async function claim(key: string, value: string | null) {
  const { data: prev } = await sb.from("notify_log").select("value").eq("event_key", key).maybeSingle();
  if (prev && (value === null || prev.value === value)) return false;
  const { error } = await sb.from("notify_log").upsert({ event_key: key, value, sent_at: new Date().toISOString() });
  return !error;
}

function page(heading: string, lines: string, button: string, href: string, foot: string) {
  return `<!doctype html><html><body style="margin:0;background:#F5F0DC;font-family:Poppins,Helvetica,Arial,sans-serif;color:#1C2E38">
  <div style="max-width:560px;margin:0 auto;padding:28px 16px">
    <div style="background:#0F4A5E;color:#fff;border-radius:12px 12px 0 0;padding:18px 24px;font-size:13px;letter-spacing:.08em;text-transform:uppercase;font-weight:600">Search Rooms · Sonder &amp; Metric</div>
    <div style="background:#fff;border:1px solid #D5DEE2;border-top:0;border-radius:0 0 12px 12px;padding:24px">
      <h1 style="font-size:19px;line-height:1.35;margin:0 0 14px">${heading}</h1>
      ${lines}
      <p style="margin:22px 0 4px"><a href="${href}" style="display:inline-block;background:#DB6F2A;color:#fff;text-decoration:none;font-weight:600;font-size:14px;padding:10px 18px;border-radius:8px">${button}</a></p>
    </div>
    <p style="font-size:12px;color:#4F6670;margin:12px 4px">${foot}</p>
  </div></body></html>`;
}
const row = (k: string, v: string) => `<p style="margin:0 0 6px;font-size:14px"><span style="color:#4F6670">${k}:</span> <b>${v}</b></p>`;

async function send(subject: string, html: string, toList?: string[]) {
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) throw new Error("RESEND_API_KEY is not set");
  const to = toList || await recipients();
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM, to, reply_to: REPLY_TO, subject, html }),
  });
  if (!r.ok) throw new Error(`Resend ${r.status}: ${await r.text()}`);
}

async function handle(ev: any) {
  const staff = new Set((await staffIds()).map((s) => s.user_id));

  if (ev.kind === "comment") {
    await sleep(20000); // a comment deleted straight away is never sent
    const { data: m } = await sb.from("comments").select("*").eq("id", ev.id).maybeSingle();
    if (!m || staff.has(m.author)) return "skip";
    if (!(await claim("comment:" + m.id, null))) return "dup";
    const s = await searchInfo(m.search_id);
    let where = m.anchor || (PAGE[m.page] || PAGE.room)[0];
    if (m.candidate_id) { const { data: k } = await sb.from("search_candidates").select("full_name").eq("id", m.candidate_id).maybeSingle(); where = k?.full_name || where; }
    await send(`${m.author_name} commented on ${where} · ${s.client}`, page(
      `${esc(m.author_name)} left a comment`,
      row("Search", esc(s.title)) + row("On", esc(where)) +
      `<div style="margin:14px 0 0;padding:12px 14px;background:#F5F8F9;border-left:3px solid #DB6F2A;border-radius:6px;font-size:14px;line-height:1.55;white-space:pre-wrap">${esc(m.body)}</div>`,
      "Open and reply", link(m.search_id, m.page), `${esc(s.client)} · sent straight away because comments always come to you`));
    return "sent";
  }

  if (ev.kind === "brief_confirmed") {
    const { data: b } = await sb.from("brief_confirmations").select("*").eq("id", ev.id).maybeSingle();
    if (!b || staff.has(b.user_id)) return "skip";
    if (!(await claim("brief:" + b.id, null))) return "dup";
    const s = await searchInfo(b.search_id);
    const when = new Date(b.confirmed_at).toLocaleString("en-GB", { timeZone: "Europe/London", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
    await send(`${b.name} confirmed the brief · ${s.title}`, page(
      `${esc(b.name)} confirmed the brief`,
      row("Search", esc(s.title)) + row("Client", esc(s.client)) + row("Confirmed", esc(when)) +
      `<p style="margin:12px 0 0;font-size:13px;color:#4F6670">A copy of the brief as it stood is kept with the confirmation.</p>`,
      "Open the brief", link(b.search_id, "brief"), `${esc(s.client)} · Search Rooms`));
    return "sent";
  }

  if (ev.kind === "decision") {
    await sleep(60000); // a quick change of mind sends only the final choice
    const { data: d } = await sb.from("decisions").select("*").eq("candidate_id", ev.candidate_id).eq("user_id", ev.user_id).maybeSingle();
    if (!d || !d.decision || staff.has(d.user_id)) return "skip";
    if (!(await claim(`decision:${d.candidate_id}:${d.user_id}`, d.decision))) return "dup";
    const s = await searchInfo(d.search_id);
    const { data: k } = await sb.from("search_candidates").select("full_name").eq("id", d.candidate_id).maybeSingle();
    const who = await contactName(d.search_id, d.user_id);
    const label = DEC[d.decision] || d.decision;
    await send(`${who}: ${label} for ${k?.full_name || "a candidate"} · ${s.client}`, page(
      `${esc(who)} chose ${esc(label)} for ${esc(k?.full_name || "a candidate")}`,
      row("Search", esc(s.title)) + row("Decision", esc(label)),
      "Open the shortlist", link(d.search_id, "shortlist"), `${esc(s.client)} · Search Rooms`));
    return "sent";
  }

  if (ev.kind === "feedback") {
    await sleep(60000); // a quick resend or change sends one email
    const { data: f } = await sb.from("interview_feedback").select("*").eq("id", ev.id).maybeSingle();
    if (!f || f.source !== "self" || !["sent", "call"].includes(f.status)) return "skip";
    if (!(await claim("feedback:" + f.id, f.status))) return "dup";
    const { data: i } = await sb.from("search_interviews").select("stage,candidate_id,search_id").eq("id", f.interview_id).maybeSingle();
    const { data: k } = await sb.from("search_candidates").select("full_name").eq("id", i?.candidate_id).maybeSingle();
    const s = await searchInfo(f.search_id);
    const cand = k?.full_name || "a candidate";
    if (f.status === "call") {
      await send(`${f.panellist} would like a call about ${cand} · ${s.client}`, page(
        `${esc(f.panellist)} would like to talk through ${esc(cand)}`,
        row("Search", esc(s.title)) + row("Interview", esc(i?.stage || "")) + row("When suits", esc(f.call_slot || "Any time")),
        "Open Client Interviews", link(f.search_id, "interviews"), `${esc(s.client)} · add their scores from the call in the feedback pop-out`));
      return "sent";
    }
    await send(`${f.panellist} sent feedback on ${cand} · ${s.client}`, page(
      `${esc(f.panellist)} sent feedback on ${esc(cand)}`,
      row("Search", esc(s.title)) + row("Interview", esc(i?.stage || "")) + row("Their call", esc(CALL[f.call] || "Not given")) +
      (f.note ? `<div style="margin:14px 0 0;padding:12px 14px;background:#F5F8F9;border-left:3px solid #DB6F2A;border-radius:6px;font-size:14px;line-height:1.55;white-space:pre-wrap">${esc(f.note)}</div>` : ""),
      "See the scores", link(f.search_id, "interviews"), `${esc(s.client)} · Search Rooms`));
    return "sent";
  }

  if (ev.kind === "outcome") {
    await sleep(60000);
    const { data: i } = await sb.from("search_interviews").select("*").eq("id", ev.id).maybeSingle();
    if (!i || !i.outcome || staff.has(i.outcome_by)) return "skip";
    if (!(await claim("outcome:" + i.id, i.outcome))) return "dup";
    const { data: k } = await sb.from("search_candidates").select("full_name").eq("id", i.candidate_id).maybeSingle();
    const s = await searchInfo(i.search_id);
    const label = OUT[i.outcome] || i.outcome;
    await send(`${i.outcome_name}: ${label} for ${k?.full_name || "a candidate"} after ${i.stage} · ${s.client}`, page(
      `${esc(i.outcome_name || "The client")} decided: ${esc(label)}`,
      row("Search", esc(s.title)) + row("Candidate", esc(k?.full_name || "")) + row("After", esc(i.stage)),
      "Open Client Interviews", link(i.search_id, "interviews"), `${esc(s.client)} · Search Rooms`));
    return "sent";
  }

  if (ev.kind === "offer_approved") {
    const { data: o } = await sb.from("search_offers").select("*").eq("candidate_id", ev.candidate_id).maybeSingle();
    if (!o || !o.approved_at || staff.has(o.approved_by)) return "skip";
    if (!(await claim("offer:" + o.candidate_id, o.approved_at))) return "dup";
    const { data: k } = await sb.from("search_candidates").select("full_name").eq("id", o.candidate_id).maybeSingle();
    const s = await searchInfo(o.search_id);
    await send(`${o.approved_name} approved the offer for ${k?.full_name || "a candidate"} · ${s.client}`, page(
      `${esc(o.approved_name)} approved the offer`,
      row("Search", esc(s.title)) + row("Candidate", esc(k?.full_name || "")) + (o.suggest_pkg ? row("Offer", esc(o.suggest_pkg)) : ""),
      "Open the offer", link(o.search_id, "interviews"), `${esc(s.client)} · time to make the call`));
    return "sent";
  }

  if (ev.kind === "reminders") return reminders();
  return "unknown";
}

// 9am London, the day after an interview: one email per panel member who has not sent feedback (or asked for a call)
const londonParts = (d: Date) => Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hour12: false }).formatToParts(d).map((p) => [p.type, p.value]));
async function reminders() {
  const now = new Date();
  const n = londonParts(now);
  if (n.hour !== "09") return "not 9am in London";
  const y = londonParts(new Date(now.getTime() - 864e5));
  const yday = `${y.year}-${y.month}-${y.day}`;
  const { data: ivs } = await sb.from("search_interviews").select("id,search_id,candidate_id,stage,starts_at,panel,status")
    .gte("starts_at", new Date(now.getTime() - 3 * 864e5).toISOString()).lte("starts_at", now.toISOString()).neq("status", "cancelled");
  const list = (ivs || []).filter((i) => { const p = londonParts(new Date(i.starts_at)); return `${p.year}-${p.month}-${p.day}` === yday; });
  if (!list.length) return "none";
  const per = new Map<string, { contact: any; items: any[] }>();
  for (const i of list) {
    const { data: srch } = await sb.from("searches").select("id,title,client_id,page_access,clients(name,is_demo)").eq("id", i.search_id).maybeSingle();
    if (!srch || (srch as any).clients?.is_demo || !(srch.page_access || {}).interviews) continue;
    const { data: fb } = await sb.from("interview_feedback").select("panellist,status").eq("interview_id", i.id);
    const done = new Set((fb || []).filter((f) => f.status === "sent" || f.status === "call").map((f) => String(f.panellist).toLowerCase()));
    const { data: contacts } = await sb.from("client_contacts").select("id,full_name,email,has_access,user_id").eq("client_id", srch.client_id);
    const { data: k } = await sb.from("search_candidates").select("full_name").eq("id", i.candidate_id).maybeSingle();
    for (const name of i.panel || []) {
      if (done.has(String(name).toLowerCase())) continue;
      const c = (contacts || []).find((x) => String(x.full_name).toLowerCase() === String(name).toLowerCase() && x.has_access && x.email && x.user_id);
      if (!c) continue;
      const e = per.get(c.id) || { contact: c, items: [] };
      e.items.push({ i, cand: k?.full_name || "the candidate", search: srch });
      per.set(c.id, e);
    }
  }
  let sent = 0;
  for (const { contact, items } of per.values()) {
    if (!(await claim(`reminder:${yday}:${contact.id}`, null))) continue;
    const first = String(contact.full_name).split(" ")[0];
    const names = items.map((x) => x.cand);
    const who = names.length < 2 ? names[0] : names.slice(0, -1).join(", ") + " and " + names[names.length - 1];
    const href = `${SITE}role/interviews/?id=${items[0].i.search_id}&fb=${items[0].i.id}`;
    const html = page(`How did it go with ${esc(who)}?`,
      `<p style="margin:0 0 12px;font-size:14px;line-height:1.6">Hi ${esc(first)},</p>` +
      `<p style="margin:0 0 12px;font-size:14px;line-height:1.6">Your scores from yesterday's ${esc(items[0].i.stage)} ${items.length > 1 ? "interviews" : "interview"} are the part I can't fill in for you. It takes a couple of minutes in your search room.</p>` +
      `<p style="margin:0;font-size:14px;line-height:1.6">If it's easier to talk it through, choose "Talk it through with Josh" there and I'll call you and take it down.</p>`,
      "Give your feedback", href, `Josh Foulkes · Sonder &amp; Metric · ${esc(items[0].search.title)}`);
    try { await send(`How did it go with ${who}?`, html, [contact.email]); sent++; }
    catch (err) { await sb.from("notify_log").delete().eq("event_key", `reminder:${yday}:${contact.id}`); throw err; }
  }
  return `reminders sent: ${sent}`;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("POST only", { status: 405 });
  let ev: any;
  try { ev = await req.json(); } catch { return new Response("bad json", { status: 400 }); }
  // Answer the database at once and do the work in the background
  // @ts-ignore EdgeRuntime is provided by Supabase
  EdgeRuntime.waitUntil(handle(ev).then((r) => console.log("notify", ev.kind, r)).catch((e) => console.error("notify failed", ev.kind, String(e))));
  return new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json" } });
});
