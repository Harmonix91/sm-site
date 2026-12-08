// Search Rooms: "Update <client>". The only way a client gets an email from the portal.
// Called from the search room by Josh or Sarah (verify_jwt on; the caller must be in `staff`).
// Recipients are checked against the client's contacts for this search, so the email can only go to
// people who can already see the search room. After Resend accepts it, the update is saved to
// search_updates with a snapshot, which the next update's draft is compared against.
import { createClient } from "jsr:@supabase/supabase-js@2";

const FROM = "Search Rooms · Sonder & Metric <portal@sonderandmetric.com>";
const REPLY_TO = "josh@sonderandmetric.com";
const SITE = "https://sonderandmetric.com/search-rooms/";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const fail = (error: string, status = 400) => reply({ error }, status);

function names(list: string[]) {
  return list.length > 1 ? list.slice(0, -1).join(", ") + " and " + list[list.length - 1] : list[0] || "";
}

function email(title: string, hi: string, note: string, lines: string[], href: string, from: string) {
  const p = (html: string, extra = "") => `<p style="margin:0 0 14px;font-size:14px;line-height:1.6${extra}">${html}</p>`;
  return `<!doctype html><html><body style="margin:0;background:#F5F0DC;font-family:Poppins,Helvetica,Arial,sans-serif;color:#1C2E38">
  <div style="max-width:560px;margin:0 auto;padding:28px 16px">
    <div style="background:#0F4A5E;color:#fff;border-radius:12px 12px 0 0;padding:18px 24px;font-size:13px;letter-spacing:.08em;text-transform:uppercase;font-weight:600">Search Rooms · Sonder &amp; Metric</div>
    <div style="background:#fff;border:1px solid #D5DEE2;border-top:0;border-radius:0 0 12px 12px;padding:24px">
      <h1 style="font-size:19px;line-height:1.35;margin:0 0 4px">An update on your search</h1>
      <p style="margin:0 0 18px;font-size:13px;color:#4F6670">${esc(title)}</p>
      ${hi ? p(`Hi ${esc(hi)},`) : ""}
      ${note ? p(esc(note), ";white-space:pre-wrap") : ""}
      ${lines.length ? `<ul style="margin:0 0 14px;padding-left:20px;font-size:14px;line-height:1.6">${lines.map((l) => `<li style="margin:0 0 4px">${esc(l)}</li>`).join("")}</ul>` : ""}
      <p style="margin:20px 0 18px"><a href="${href}" style="display:inline-block;background:#DB6F2A;color:#fff;text-decoration:none;font-weight:600;font-size:14px;padding:10px 18px;border-radius:8px">Open your search room</a></p>
      ${p(esc(from), ";margin-bottom:0")}
    </div>
  </div></body></html>`;
}

function text(title: string, hi: string, note: string, lines: string[], href: string, from: string) {
  return [`An update on your search: ${title}`, hi ? `Hi ${hi},` : "", note, lines.map((l) => "- " + l).join("\n"), `Open your search room: ${href}`, from]
    .filter(Boolean).join("\n\n");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return fail("POST only", 405);

  // Who is calling, and are they staff?
  const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: u, error: ue } = await admin.auth.getUser(jwt);
  if (ue || !u?.user) return fail("Please sign in again.", 401);
  const { data: me } = await admin.from("staff").select("full_name").eq("user_id", u.user.id).maybeSingle();
  if (!me) return fail("Only Sonder & Metric can send updates.", 403);

  let b: any;
  try { b = await req.json(); } catch { return fail("Bad request."); }
  const searchId = String(b.search_id || "");
  const note = String(b.note || "").trim().slice(0, 4000);
  const lines: string[] = (Array.isArray(b.lines) ? b.lines : []).map((l: unknown) => String(l).trim()).filter(Boolean).slice(0, 40).map((l: string) => l.slice(0, 400));
  const snapshot = b.snapshot && typeof b.snapshot === "object" && !Array.isArray(b.snapshot) ? b.snapshot : {};
  const asked = new Set((Array.isArray(b.to) ? b.to : []).map((e: unknown) => String(e).trim().toLowerCase()));
  if (!searchId) return fail("Which search?");
  if (!note && !lines.length) return fail("Add a note or keep at least one change.");

  const { data: s } = await admin.from("searches").select("id, title, client_id").eq("id", searchId).maybeSingle();
  if (!s) return fail("Search not found.", 404);

  // Only people who can see this search room: company admins, or contacts added to this search.
  const [{ data: people }, { data: members }] = await Promise.all([
    admin.from("client_contacts").select("id, full_name, email, role, has_access").eq("client_id", s.client_id).order("sort"),
    admin.from("search_members").select("contact_id").eq("search_id", searchId),
  ]);
  const memberIds = new Set((members || []).map((m) => m.contact_id));
  const to = (people || []).filter((x) => x.has_access && x.email && (x.role === "admin" || memberIds.has(x.id)) && asked.has(x.email.toLowerCase()));
  if (!to.length) return fail("Choose at least one person who has access to this search.");
  if (to.length < asked.size) return fail("One of the people chosen does not have access to this search.");

  const href = `${SITE}role/?id=${searchId}`;
  const hi = names(to.map((x) => x.full_name.split(" ")[0]));
  const from = (me.full_name || "Josh").split(" ")[0];
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) return fail("Email is not set up (RESEND_API_KEY).", 500);
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: FROM, to: to.map((x) => x.email), reply_to: REPLY_TO,
      subject: `An update on your search · ${s.title}`,
      html: email(s.title, hi, note, lines, href, from),
      text: text(s.title, hi, note, lines, href, from),
    }),
  });
  if (!r.ok) { console.error("send-update resend", r.status, await r.text()); return fail("The email could not be sent. Nothing was saved, so you can try again.", 502); }

  const { error: ie } = await admin.from("search_updates").insert({
    search_id: searchId, sent_by: u.user.id, sent_by_name: me.full_name, recipients: to.map((x) => x.email), note, lines, snapshot,
  });
  if (ie) console.error("send-update save", ie.message); // the email has gone; report it but do not fail the send
  return reply({ ok: true, sent_to: to.map((x) => x.full_name), saved: !ie });
});
