/* Your Search: shared helpers. Every page loads supabase-js first, then this file.
   The key below is the project's public (publishable) key. It grants nothing on its own:
   every table is locked by row level security, and signed-out visitors can read nothing. */
(function () {
  const SUPABASE_URL = "https://dlhotaxoeaxitfwvtquq.supabase.co";
  const SUPABASE_KEY = "sb_publishable_ggdBItVQXpILIlFibvfYZA_aUMfgUOk";
  const ROOT = "/your-search/";

  const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const $ = (id) => document.getElementById(id);
  const safeUrl = (u) => (/^https:\/\//i.test(u || "") ? u : "");
  const fmtDate = (d) => d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "";
  const qs = (k) => new URLSearchParams(location.search).get(k);

  /* ----- Colour handling: client brand colours, always kept readable ----- */
  const hex = (h) => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ""); if (!m) return null; const n = parseInt(m[1], 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const toHex = (r) => "#" + r.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
  const lum = (rgb) => { const c = rgb.map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const WHITE = [255, 255, 255], INK = [28, 46, 56];
  function darkenUntil(rgb, against, ratio) { let c = rgb; for (let i = 0; i < 20 && contrast(c, against) < ratio; i++) c = mix(c, [0, 0, 0], .08); return c; }

  function applyBrand(client) {
    const p = hex(client && client.brand_primary), a = hex(client && client.brand_accent);
    if (!p && !a) return; // Sonder & Metric defaults from portal.css
    const r = document.documentElement.style;
    if (p) {
      const lightBrand = contrast(p, WHITE) < 4.5;
      r.setProperty("--brand", toHex(p));
      r.setProperty("--brand-deep", toHex(mix(p, [0, 0, 0], .18)));
      r.setProperty("--brand-band", toHex(mix(p, [0, 0, 0], .42)));
      r.setProperty("--on-brand", lightBrand ? toHex(INK) : "#FFFFFF");
      r.setProperty("--on-brand-mut", lightBrand ? "rgba(28,46,56,.72)" : "rgba(255,255,255,.7)");
      r.setProperty("--on-brand-soft", lightBrand ? "rgba(28,46,56,.85)" : "rgba(255,255,255,.8)");
      r.setProperty("--on-brand-line", lightBrand ? "rgba(28,46,56,.16)" : "rgba(255,255,255,.16)");
    }
    if (p) r.setProperty("--brand-ink", toHex(darkenUntil(p, WHITE, 4.5)));
    const pb = p || hex("#0F4A5E"), ac = a || hex("#DB6F2A");
    const onBrand = contrast(pb, WHITE) < 4.5 ? INK : WHITE;
    r.setProperty("--accent-on-brand", contrast(ac, pb) >= 3 ? toHex(ac) : toHex(onBrand));
    if (a) {
      r.setProperty("--accent", toHex(a));
      r.setProperty("--on-accent", contrast(a, WHITE) < 3 ? toHex(INK) : "#FFFFFF");
      r.setProperty("--accent-ink", toHex(darkenUntil(a, WHITE, 5.2)));
    }
  }

  async function logoUrl(client) {
    if (!client || !client.logo_path) return "";
    if (/^https:\/\//.test(client.logo_path)) return client.logo_path; // a web address, e.g. the logo on the client's own site
    const { data } = await sb.storage.from("client-files").createSignedUrl(client.logo_path, 3600);
    return (data && data.signedUrl) || "";
  }

  /* ----- Session ----- */
  async function requireSession() {
    const { data } = await sb.auth.getSession();
    if (!data.session) { location.replace(ROOT); return null; }
    const user = data.session.user;
    const { data: staffRow } = await sb.from("staff").select("full_name").eq("user_id", user.id).maybeSingle();
    let name = staffRow ? staffRow.full_name : "";
    if (!name) {
      const { data: c } = await sb.from("client_contacts").select("full_name").eq("user_id", user.id).limit(1).maybeSingle();
      name = c ? c.full_name : user.email;
    }
    return { user, isStaff: !!staffRow, name };
  }

  async function signOut() { await sb.auth.signOut(); location.replace(ROOT); }

  function topbar({ who, back, backHref }) {
    return `<div class="topbar"><div class="wrap">
      <div class="left">${back ? `<a class="back" href="${esc(backHref)}">← ${esc(back)}</a>` : `<span class="wm">Sonder &amp; Metric</span><span class="ys">Your Search</span>`}</div>
      <div><span class="who">Signed in as <b>${esc(who)}</b></span><button class="out" type="button" id="signout">Sign out</button></div>
    </div></div>`;
  }
  function wireSignout() { const b = $("signout"); if (b) b.addEventListener("click", signOut); }

  function footer(clientName) {
    return `<footer class="foot"><div class="wrap row">
      <span class="wm">Sonder &amp; Metric</span>
      <span>Josh Foulkes, Founder · josh@sonderandmetric.com · +44 (0)161 327 3511</span>
      <span>Confidential.${clientName ? " Prepared for " + esc(clientName) + "." : ""}</span>
    </div></footer>`;
  }

  /* Which client should this page show? The database only returns clients this person may see:
     every client for staff, their own company for a client contact. */
  async function resolveClient() {
    const wanted = qs("c");
    const { data } = await sb.from("clients").select("*").order("name");
    const list = data || [];
    return { client: list.find((c) => c.id === wanted) || list[0] || null, all: list };
  }

  window.YS = { sb, esc, $, safeUrl, fmtDate, qs, applyBrand, logoUrl, requireSession, signOut, topbar, wireSignout, footer, resolveClient, ROOT };
})();
