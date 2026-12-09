// Search Rooms: client sign-in access, run from Admin > Manage > Access by Josh or Sarah.
// verify_jwt on; the caller must be in `staff`.
//   enable  : make sure the person has a login (created quietly, already confirmed, no email from
//             Supabase), link it to their contact row and switch access on. A login that was turned
//             off before is turned back on.
//   disable : switch access off and stop the login signing in. Which searches they see is separate
//             (search_members) and is not touched.
//   welcome : send a short welcome email with the sign-in link, and record when it went (welcomed_at).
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
const OFF = "876000h"; // about 100 years: the login cannot sign in until access is switched back on

async function findUser(email: string) {
  for (let page = 1; page < 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const hit = data.users.find((x) => (x.email || "").toLowerCase() === email);
    if (hit) return hit;
    if (data.users.length < 200) return null;
  }
  return null;
}

function names(list: string[]) {
  return list.length > 1 ? list.slice(0, -1).join(", ") + " and " + list[list.length - 1] : list[0] || "";
}

// Company admins see more than the hiring team: say so in their welcome
function adminNote(company: string) {
  const co = company || "your company";
  return `As the company admin for ${co}, you can see some things the rest of the hiring team cannot: our agreement, with the fees and invoices, and any actions marked (admin), such as raising the purchase order. You will also see every search we run for ${co}.`;
}

function welcomeHtml(first: string, company: string, searches: string[], email: string, from: string, isAdmin = false) {
  const p = (html: string, extra = "") => `<p style="margin:0 0 14px;font-size:14px;line-height:1.6${extra}">${html}</p>`;
  const what = searches.length ? `your search room for the ${esc(names(searches))} search` : `your search room`;
  return `<!doctype html><html><body style="margin:0;background:#F5F0DC;font-family:Poppins,Helvetica,Arial,sans-serif;color:#1C2E38">
  <div style="max-width:560px;margin:0 auto;padding:28px 16px">
    <div style="background:#0F4A5E;color:#fff;border-radius:12px 12px 0 0;padding:18px 24px;font-size:13px;letter-spacing:.08em;text-transform:uppercase;font-weight:600">Search Rooms · Sonder &amp; Metric</div>
    <div style="background:#fff;border:1px solid #D5DEE2;border-top:0;border-radius:0 0 12px 12px;padding:24px">
      <h1 style="font-size:19px;line-height:1.35;margin:0 0 4px">Your search room is ready</h1>
      <p style="margin:0 0 18px;font-size:13px;color:#4F6670">${esc(company)}</p>
      ${p(`Hi ${esc(first)},`)}
      ${p(`You now have access to ${what} with Sonder &amp; Metric. It is where you will find the brief, the plan and, as the search moves on, the shortlist.`)}
      ${isAdmin ? p(esc(adminNote(company))) : ""}
      ${p(`To sign in, enter <b>${esc(email)}</b> on the sign-in page. We email you a six-digit code each time, so there is no password to remember.`)}
      <p style="margin:20px 0 18px"><a href="${SITE}" style="display:inline-block;background:#DB6F2A;color:#fff;text-decoration:none;font-weight:600;font-size:14px;padding:10px 18px;border-radius:8px">Log in to your search room</a></p>
      ${p(`Any questions, just reply to this email.`)}
      ${p(esc(from), ";margin-bottom:0")}
    </div>
  </div></body></html>`;
}

function welcomeText(first: string, searches: string[], email: string, from: string, company = "", isAdmin = false) {
  const what = searches.length ? `your search room for the ${names(searches)} search` : "your search room";
  return [`Hi ${first},`, `You now have access to ${what} with Sonder & Metric. It is where you will find the brief, the plan and, as the search moves on, the shortlist.`,
    ...(isAdmin ? [adminNote(company)] : []),
    `To sign in, enter ${email} at ${SITE}. We email you a six-digit code each time, so there is no password to remember.`, "Any questions, just reply to this email.", from].join("\n\n");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return fail("POST only", 405);

  const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: u, error: ue } = await admin.auth.getUser(jwt);
  if (ue || !u?.user) return fail("Please sign in again.", 401);
  const { data: me } = await admin.from("staff").select("full_name").eq("user_id", u.user.id).maybeSingle();
  if (!me) return fail("Only Sonder & Metric can change access.", 403);

  let b: any;
  try { b = await req.json(); } catch { return fail("Bad request."); }
  const action = String(b.action || "");
  const { data: x } = await admin.from("client_contacts").select("id, client_id, full_name, email, role, has_access, user_id").eq("id", String(b.contact_id || "")).maybeSingle();
  if (!x) return fail("Person not found.", 404);
  const email = String(x.email || "").trim().toLowerCase();

  try {
    if (action === "enable") {
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail("Add an email address for " + x.full_name + " first.");
      let user = x.user_id ? (await admin.auth.admin.getUserById(x.user_id)).data.user : null;
      if (user && (user.email || "").toLowerCase() !== email) user = null; // email changed: use the login for the new address
      if (!user) user = await findUser(email);
      if (!user) {
        const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true, user_metadata: { full_name: x.full_name } });
        if (error) throw error;
        user = data.user;
      } else if ((user as any).banned_until && new Date((user as any).banned_until) > new Date()) {
        const { error } = await admin.auth.admin.updateUserById(user.id, { ban_duration: "none" });
        if (error) throw error;
      }
      const { error } = await admin.from("client_contacts").update({ user_id: user!.id, has_access: true }).eq("id", x.id);
      if (error) throw error;
      return reply({ ok: true, status: "on" });
    }

    if (action === "disable") {
      const { error } = await admin.from("client_contacts").update({ has_access: false }).eq("id", x.id);
      if (error) throw error;
      const uid = x.user_id || (email ? (await findUser(email))?.id : null);
      if (uid) {
        // Only stop the login if no other company still gives this person access.
        const { data: other } = await admin.from("client_contacts").select("id").eq("user_id", uid).eq("has_access", true).neq("id", x.id).limit(1);
        const { data: isStaff } = await admin.from("staff").select("user_id").eq("user_id", uid).maybeSingle();
        if (!(other || []).length && !isStaff) {
          const { error: be } = await admin.auth.admin.updateUserById(uid, { ban_duration: OFF });
          if (be) throw be;
        }
      }
      return reply({ ok: true, status: "off" });
    }

    if (action === "welcome") {
      if (!x.has_access || !x.user_id) return fail("Switch " + x.full_name + "'s access on first.");
      const [{ data: cl }, { data: ss }, { data: mem }] = await Promise.all([
        admin.from("clients").select("name").eq("id", x.client_id).maybeSingle(),
        admin.from("searches").select("id, title, status").eq("client_id", x.client_id).neq("status", "closed"),
        admin.from("search_members").select("search_id").eq("contact_id", x.id),
      ]);
      const mine = new Set((mem || []).map((m) => m.search_id));
      const searches = (ss || []).filter((s) => s.status === "live" && (x.role === "admin" || mine.has(s.id))).map((s) => s.title);
      const key = Deno.env.get("RESEND_API_KEY");
      if (!key) return fail("Email is not set up (RESEND_API_KEY).", 500);
      const first = x.full_name.split(" ")[0];
      const from = (me.full_name || "Josh").split(" ")[0];
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: FROM, to: [email], reply_to: REPLY_TO, subject: "Your search room with Sonder & Metric",
          html: welcomeHtml(first, cl?.name || "", searches, email, from, x.role === "admin"), text: welcomeText(first, searches, email, from, cl?.name || "", x.role === "admin") }),
      });
      if (!r.ok) { console.error("client-access welcome", r.status, await r.text()); return fail("The welcome email could not be sent.", 502); }
      const at = new Date().toISOString();
      await admin.from("client_contacts").update({ welcomed_at: at }).eq("id", x.id);
      return reply({ ok: true, sent_to: email, welcomed_at: at });
    }

    return fail("Unknown action.");
  } catch (e) {
    console.error("client-access", action, (e as Error).message);
    return fail("Could not change access: " + (e as Error).message, 500);
  }
});
