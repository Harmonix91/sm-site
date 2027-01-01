/* Your Search v2: shared page shell, editing and comments. Loads after portal.js. */
(function () {
  const { sb, esc, $, qs, applyBrand, logoUrl, signOut, ROOT } = window.YS;
  const PREVIEW_KEY = "ys-preview-as-client";

  const ICON = {
    chat: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>',
    lock: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
    img: '<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.8"/><path d="M21 16l-5.5-5.5L5 20"/></svg>',
    pin: '<svg width="9" height="11" viewBox="0 0 9 11" aria-hidden="true"><path d="M4.5 10.5S8.5 6.6 8.5 4.3a4 4 0 0 0-8 0c0 2.3 4 6.2 4 6.2Z" fill="none" stroke="currentColor" stroke-width="1.2"/><circle cx="4.5" cy="4.3" r="1.4" fill="currentColor"/></svg>',
    bell: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>'
  };

  const initials = (n) => String(n || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
  const fmtWhen = (ts) => {
    if (!ts) return "";
    const d = new Date(ts), now = new Date();
    const t = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    if (d.toDateString() === now.toDateString()) return "Today, " + t;
    const y = new Date(now); y.setDate(now.getDate() - 1);
    if (d.toDateString() === y.toDateString()) return "Yesterday, " + t;
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  };
  const getPath = (o, p) => p.split(".").reduce((a, k) => (a == null ? undefined : a[k]), o);
  const setPath = (o, p, v) => { const ks = p.split("."); let c = o; ks.slice(0, -1).forEach((k) => { if (c[k] == null || typeof c[k] !== "object") c[k] = {}; c = c[k]; }); c[ks[ks.length - 1]] = v; return o; };
  const clone = (v) => JSON.parse(JSON.stringify(v == null ? null : v));

  /* ---------- Context: who is signed in, which search, what they may do ---------- */
  async function context(opts) {
    opts = opts || {};
    const { data: s } = await sb.auth.getSession();
    if (!s.session) { location.replace(ROOT); return null; }
    if (!(await window.YS.idleGate())) return null;
    const user = s.session.user;
    const [{ data: staffRow }, { data: contacts }] = await Promise.all([
      sb.from("staff").select("full_name").eq("user_id", user.id).maybeSingle(),
      sb.from("client_contacts").select("id, client_id, full_name, role").eq("user_id", user.id)
    ]);
    const c = { user, isStaff: !!staffRow, contacts: contacts || [], name: staffRow ? staffRow.full_name : ((contacts || [])[0] || {}).full_name || user.email };
    // Admin's "View as client" arrives with ?preview=1 and "Open" with ?preview=0; the choice lasts for the browser tab.
    // Admin itself is always your own view, so going back there ends a preview.
    if (staffRow && (qs("preview") === "0" || /\/search-rooms\/admin\/?$/.test(location.pathname))) sessionStorage.setItem(PREVIEW_KEY, "0");
    if (staffRow && (qs("preview") === "1" || qs("preview") === "admin")) sessionStorage.setItem(PREVIEW_KEY, "1");
    if (staffRow && qs("preview") === "hiring") sessionStorage.setItem(PREVIEW_KEY, "hiring");
    // A preview is either as a company admin ("1") or as a hiring-team member ("hiring")
    const pvMode = sessionStorage.getItem(PREVIEW_KEY);
    c.preview = c.isStaff && (pvMode === "1" || pvMode === "hiring");
    c.previewAs = pvMode === "hiring" ? "hiring" : "admin";
    c.canEdit = c.isStaff && !c.preview;
    if (opts.search) {
      const id = qs("id");
      if (!id) { c.error = "No search was chosen."; return c; }
      const { data: search, error } = await sb.from("searches").select("*, clients(*)").eq("id", id).maybeSingle();
      if (error || !search) { c.error = "This search could not be found, or you do not have access to it."; return c; }
      c.search = search; c.client = search.clients; c.pages = search.pages || {};
      c.saved = clone(c.pages) || {}; // what is really saved, with no example content
      const mine = c.contacts.find((x) => x.client_id === search.client_id);
      c.isAdmin = c.isStaff ? !(c.preview && c.previewAs === "hiring") : !!(mine && mine.role === "admin");
      c.contact = mine || null;
      // Staff see the template as example content wherever a section has not been written yet
      // Not in "View as client" (clients never get example content), so the preview shows exactly what they see
      if (c.isStaff && !c.preview) {
        try {
          const T = await (await fetch(ROOT + "template.json", { cache: "no-store" })).json();
          const filled = [];
          const fill = (dst, src, path) => { Object.keys(src).forEach((k) => { const v = dst[k], tv = src[k]; const empty = v == null || v === "" || (Array.isArray(v) && !v.length); const tEmpty = tv == null || tv === "" || (Array.isArray(tv) && !tv.length); if (empty && !tEmpty) { dst[k] = clone(tv); filled.push(path + k); } else if (tv && typeof tv === "object" && !Array.isArray(tv) && typeof v === "object" && !Array.isArray(v)) fill(v, tv, path + k + "."); }); };
          const pg = clone(c.pages) || {};
          // A market page in mapping mode keeps its own "fills in from our first conversations" cards, so it gets no example content
          const TP = Object.assign({}, T.pages || {}); if (pg.market && pg.market.map) delete TP.market;
          fill(pg, TP, "");
          c.examplePaths = filled; c.pages = pg; c.search.pages = pg; c.template = T;
        } catch (e) { /* template unavailable: show what is saved */ }
      }
      // Demo account: fill in the loaded prospect's names; the placeholders stay safe because nobody edits a demo room in the browser
      if (c.client && c.client.is_demo) {
        const m = demoMap(c.client);
        c.pages = demoFill(c.pages, m); c.search.pages = c.pages; c.saved = demoFill(c.saved, m);
        ["title", "department", "location"].forEach((k) => { c.search[k] = demoFill(c.search[k], m); });
        c.canEdit = false; c.demo = true; c.examplePaths = [];
      }
      applyBrand(c.client);
      if (c.client && c.client.brand_bg) document.documentElement.style.setProperty("--bg", c.client.brand_bg);
    }
    return c;
  }

  // Is a page of the search open to this person? Staff see everything unless previewing as a client.
  function usesExample(c, page) { return !!(c.examplePaths && c.examplePaths.some((p) => p === page || p.startsWith(page + "."))); }
  function exampleBanner(c, page) {
    if (!c.canEdit || !usesExample(c, page)) return "";
    return `<div class="card side-note" style="padding:14px 18px;grid-template-columns:minmax(0,1fr) auto;align-items:center"><div><b>Some of this page is example content.</b> <span class="muted">It is only shown to you and Sarah, so you can see what goes where. Use the Edit buttons to replace it with this search’s details. Clients only see what you have saved.</span></div><span class="chip acc">Example</span></div>`;
  }
  // Clients never see sections that have nothing in them yet
  function hideEmpty(c, root) {
    if (c.canEdit) return;
    (root || document).querySelectorAll("section.card").forEach((s) => { const k = s.cloneNode(true); k.querySelectorAll(".hd,h2,button,a,p.small").forEach((n) => n.remove()); if (!k.textContent.trim() && !k.querySelector("svg,img,.dot,.cell")) s.remove(); });
  }
  function pageOpen(c, key) {
    if (c.isStaff && !c.preview) return true;
    if (key === "agreement" && !c.isAdmin) return false;
    return !!(c.search && c.search.page_access && c.search.page_access[key]);
  }

  /* ---------- Page shell ---------- */
  async function shell(c, o) {
    if (c.search) return roomShell(c, o || {});
    // With page tabs showing, "Search room" is a tab, so its back button is not needed
    const tabs = (o.crumb || "").includes('class="ptabs"');
    const back = o.back && !(tabs && o.back.label === "Search room") ? `<a class="b" href="${esc(o.back.href)}">← ${esc(o.back.label)}</a>` : "";
    let mono = "";
    if (c.client) {
      // Initials only: the client's logo is a wordmark and sits in the client page banner instead
      mono = `<span class="mono" aria-hidden="true" title="${esc(c.client.name + (c.search ? " · " + c.search.title : ""))}">${esc(initials(c.client.name))}</span>`;
    }
    const menu = `<div class="me"><button type="button" id="mebtn" aria-haspopup="true" aria-expanded="false" aria-label="Account: ${esc(c.name)}">${esc(initials(c.name))}</button>
      <div class="menu" id="memenu" hidden><div class="who"><b>${esc(c.name)}</b>${esc(c.user.email || "")}</div>
      ${c.isStaff ? `<a href="${ROOT}admin/">Admin</a><button type="button" id="pvbtn">${c.preview ? "Stop previewing as client" : "Preview as client"}</button>` : ""}
      <button type="button" id="outbtn">Sign out</button></div></div>`;
    const bar = document.createElement("header");
    bar.className = "bar";
    bar.innerHTML = `<div class="in">${back}${mono}<div class="crumb">${o.crumb || ""}</div>${c.client && c.client.is_demo ? `<span class="chip demo" title="A demo search room: the search, people and figures are examples">Demo</span>` : ""}${c.preview ? `<span class="pv-bar"><span class="pv-l">View as</span><button type="button" class="pv-o${c.previewAs === "admin" ? " on" : ""}" data-pv="1" title="What a company admin sees: every page, including the agreement and admin-only actions">Admin</button><button type="button" class="pv-o${c.previewAs === "hiring" ? " on" : ""}" data-pv="hiring" title="What a hiring-team member sees: no agreement, no admin-only actions">Hiring team</button><button type="button" class="pv-o pv-x" id="pvstop" title="Stop previewing: back to your own view" aria-label="Stop previewing">✕</button></span>` : ""}${o.actions || ""}${menu}</div>`;
    document.body.prepend(bar);
    const mb = $("mebtn"), mm = $("memenu");
    mb.addEventListener("click", () => { const open = mm.hidden; mm.hidden = !open; mb.setAttribute("aria-expanded", String(open)); });
    document.addEventListener("click", (e) => { if (!e.target.closest(".me")) { mm.hidden = true; mb.setAttribute("aria-expanded", "false"); } });
    $("outbtn").addEventListener("click", signOut);
    const pv = $("pvbtn");
    if (pv) pv.addEventListener("click", () => { sessionStorage.setItem(PREVIEW_KEY, c.preview ? "0" : "1"); reloadClean(); });
    // Reload without ?preview= so the address does not override the choice just made
    const reloadClean = () => { const u = new URL(location.href); u.searchParams.delete("preview"); location.replace(u.toString()); };
    bar.querySelectorAll("[data-pv]").forEach((b) => b.addEventListener("click", () => { sessionStorage.setItem(PREVIEW_KEY, b.dataset.pv); reloadClean(); }));
    const ps = $("pvstop");
    if (ps) ps.addEventListener("click", () => { sessionStorage.setItem(PREVIEW_KEY, "0"); reloadClean(); });
  }

  /* ---------- Search room shell (Dec 2026 redesign) ----------
     Five links, a padlock on anything not open yet, and a More menu for the rest.
     Staff switch between their own view and the client's with "My view / Client view". Styles: room.css, under body.rm. */
  const NAV = [["room", "Overview"], ["brief", "Brief"], ["market", "Search"], ["shortlist", "Shortlist"], ["interviews", "Interviews"]];
  const CHEV = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M9.5 3.5L5 8l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  // On a phone the menu and tab rows scroll sideways: keep the chosen one in sight
  function slideTo(el) { if (el && el.parentElement) el.parentElement.scrollLeft = Math.max(0, el.offsetLeft - el.parentElement.offsetLeft - 40); }
  function navHtml(c, page) {
    return NAV.map(([k, label]) => {
      const on = k === page || (k === "brief" && page === "process");
      // The Process sits inside Brief, so Brief opens if either of them does
      const key = k === "brief" && !pageOpen(c, "brief") && pageOpen(c, "process") ? "process" : k;
      if (k !== "room" && !pageOpen(c, key)) return `<span class="rn off">${ICON.lock}${esc(label)}<span class="sr">, not open yet</span></span>`;
      // In My view a padlock means the client cannot open it yet; staff still can
      const shut = k !== "room" && c.isStaff && !c.preview && !(c.search.page_access || {})[key];
      return `<a class="rn${on ? " on" : ""}" href="${esc(searchUrl(c, k === "room" ? "" : key))}"${on ? ' aria-current="page"' : ""}${shut ? ' title="The client can’t open this yet"' : ""}>${shut ? ICON.lock : ""}${esc(label)}${shut ? '<span class="sr">, locked for the client</span>' : ""}</a>`;
    }).join("");
  }
  function roomShell(c, o) {
    document.body.classList.add("rm");
    const page = o.page || "room";
    const nav = navHtml(c, page);
    const seg = c.isStaff ? `<div class="vseg" role="group" aria-label="See this page as"><button type="button" data-view-as="0" aria-pressed="${!c.preview}">My view</button><button type="button" data-view-as="1" aria-pressed="${!!c.preview}">Client view</button></div>${c.preview ? `<label class="sr" for="pvwho">Which client view</label><select id="pvwho" class="pvwho" title="Company admins see every page. The hiring team does not see the agreement or admin-only actions."><option value="1"${c.previewAs === "admin" ? " selected" : ""}>Company admin</option><option value="hiring"${c.previewAs === "hiring" ? " selected" : ""}>Hiring team</option></select>` : ""}` : "";
    const agreement = c.isAdmin && pageOpen(c, "agreement") ? `<a href="${esc(searchUrl(c, "agreement"))}">Our Agreement</a>` : "";
    const bar = document.createElement("header");
    bar.className = "bar rbar";
    bar.innerHTML = `<div class="in"><a class="mono" href="${esc(searchUrl(c))}" aria-label="${esc(((c.client && c.client.name) || "") + " search room")}">${esc(initials(c.client && c.client.name))}</a><nav class="rnav" aria-label="Search room">${nav}</nav>
      <div class="rtools">${c.client && c.client.is_demo ? `<span class="chip demo" title="A demo search room: the search, people and figures are examples">Demo</span>` : ""}${seg}${o.discuss === false ? "" : `<button type="button" class="b" data-discuss>Discuss<span class="n" data-discuss-count hidden></span></button>`}
      <div class="me more"><button type="button" class="dots" data-menu="moremenu" aria-haspopup="true" aria-expanded="false" aria-label="More"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h.01M10 10h.01M16 10h.01" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></button>
        <div class="menu" id="moremenu" hidden><button type="button" onclick="window.print()">Download PDF</button>${agreement}${o.more || ""}</div></div>
      <div class="me"><button type="button" data-menu="memenu" aria-haspopup="true" aria-expanded="false" aria-label="Account: ${esc(c.name)}">${esc(initials(c.name))}</button>
        <div class="menu" id="memenu" hidden><div class="who"><b>${esc(c.name)}</b>${esc(c.user.email || "")}</div>${c.isStaff ? `<a href="${ROOT}admin/">Admin</a>` : ""}<button type="button" id="outbtn">Sign out</button></div></div></div></div>`;
    document.body.prepend(bar);
    slideTo(bar.querySelector(".rn.on"));
    document.addEventListener("click", (e) => {
      const b = e.target.closest("[data-menu]");
      bar.querySelectorAll(".menu").forEach((m) => {
        const open = !!b && b.dataset.menu === m.id && m.hidden;
        m.hidden = !open; m.parentElement.querySelector("[data-menu]").setAttribute("aria-expanded", String(open));
      });
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") bar.querySelectorAll(".menu").forEach((m) => { m.hidden = true; }); });
    $("outbtn").addEventListener("click", signOut);
    const viewAs = (v) => { sessionStorage.setItem(PREVIEW_KEY, v); const u = new URL(location.href); u.searchParams.delete("preview"); location.replace(u.toString()); };
    bar.querySelectorAll("[data-view-as]").forEach((b) => b.addEventListener("click", () => { if (b.getAttribute("aria-pressed") !== "true") viewAs(b.dataset.viewAs); }));
    const pw = $("pvwho"); if (pw) pw.addEventListener("change", () => viewAs(pw.value));
  }

  // Which week of the plan it is. Worked out from the start date, so nobody has to move it on each Monday.
  // The demo keeps the week it was written for.
  function week(c) {
    const P = ((c.saved || {}).process) || {}, n = (P.weeks || []).length;
    let cur = null;
    if (c.demo) cur = P.current_week == null ? null : +P.current_week;
    else if (c.search && c.search.started_on) {
      const d = new Date(c.search.started_on + "T00:00:00"), t = new Date(); t.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
      cur = Math.floor(Math.round((t - d) / 864e5) / 7);
    } else if (P.current_week != null) cur = +P.current_week;
    if (cur == null || !n) return { cur: -1, text: "" };
    if (cur < 0) return { cur, text: "Starts " + new Date(c.search.started_on).toLocaleDateString("en-GB", { day: "numeric", month: "long" }) };
    // A named break (process.quiet_label, e.g. "Christmas break") stops the clock: its weeks are not counted, and the plan runs on after it
    const off = P.quiet_label ? (P.quiet_weeks || []).map(Number) : [], gone = off.filter((i) => i < cur).length, total = n - off.filter((i) => i < n).length;
    if (off.includes(cur)) {
      let k = cur; while (off.includes(k)) k++;
      const b = new Date(c.search.started_on + "T00:00:00"); b.setDate(b.getDate() - ((b.getDay() + 6) % 7) + k * 7);
      return { cur, n, text: P.quiet_label + ", back on " + b.toLocaleDateString("en-GB", { day: "numeric", month: "long" }) };
    }
    const no = cur + 1 - gone;
    const st = /week\s+(\d+)[^·]*·\s*(.+)/i.exec(P.status || "");
    const tail = st && +st[1] === no ? ", " + st[2].trim() : "";
    return { cur, n, text: (cur < n ? `Week ${no} of ${total}` : `Week ${no}`) + tail };
  }

  // "Now" for a search. The demo stays in the week it was written for, so its dates keep making sense.
  function now(c) {
    if (c.demo && c.search && c.search.started_on) { const w = week(c).cur; if (w >= 0) return new Date(+new Date(c.search.started_on + "T09:00:00") + w * 7 * 864e5); }
    return new Date();
  }

  // The band at the top of every page. Overview has a photo and "Waiting on you"; the other pages stay slim.
  // o: { photo (address), right (html), home (true on the Overview) }
  function band(c, o) {
    o = o || {};
    const w = week(c).text;
    const sub = `${(c.client && c.client.name) || ""}, with Sonder & Metric.${w ? " " + w + "." : ""}`;
    return `<section class="rband${o.photo ? " photo" : ""}">${o.photo ? `<img src="${esc(o.photo)}" alt="">` : ""}<div class="in"><div class="l"><a class="up" href="${esc(o.home ? clientUrl(c) : searchUrl(c))}">${CHEV}${o.home ? "All searches" : "Overview"}</a><h1>${esc(c.search.title)}</h1><p>${esc(sub)}</p></div>${o.right || ""}</div></section>`;
  }
  // The Brief, The Process and To Do sit together, as three views of the same thing
  function briefTabs(c, on, left, note) {
    const t = (k, page, label, q) => pageOpen(c, page) ? `<a href="${esc(searchUrl(c, page) + (q || ""))}"${on === k ? ' aria-current="page"' : ""}>${label}</a>` : "";
    return `<div class="segrow"><nav class="seg" aria-label="Brief">${t("brief", "brief", "The Brief")}${t("process", "process", "The Process")}${t("todo", "process", `To Do${left ? ` <span class="cnt" aria-label="${left} waiting on ${c.isStaff && !c.preview ? "the client" : "you"}">${left}</span>` : ""}`, "&view=todo")}</nav>${note ? `<span class="segnote">${esc(note)}</span>` : ""}</div>`;
  }

  // Page tabs across the top bar: one click to any page, the current one underlined.
  // Pages not open yet show greyed with a padlock; Our Agreement only for company admins.
  const TABS = [["room", "Home", "Home"], ["brief", "The Brief", "Brief"], ["process", "The Process", "Process"], ["candidate", "Candidate Attraction", "Candidate Attraction"], ["market", "The search", "The search"], ["shortlist", "Shortlist", "Shortlist"], ["interviews", "Client Interviews", "Interviews"], ["agreement", "Our Agreement", "Agreement"]];
  const crumbFor = (c, here) => {
    if (!c.search) return `<b>${esc(here || "")}</b>`;
    const roomTiles = ((c.pages || {}).room || {}).tiles || {};
    const ext = /^https?:\/\//.test((roomTiles.candidate || {}).url || "") ? roomTiles.candidate.url : "";
    const built = { candidate: !!ext };
    const items = TABS.filter(([k]) => k !== "agreement" || c.isAdmin).map(([k, label, short]) => {
      const cur = label === here || (k === "room" && here === "Search room");
      if (k !== "room" && (!pageOpen(c, k) || built[k] === false)) return `<span class="ptab off" title="${esc(label)}: not open yet">${ICON.lock}${esc(short)}</span>`;
      if (k === "candidate") return `<a class="ptab" href="${esc(ext)}" target="_blank" rel="noopener" title="Opens in a new tab">${esc(short)} ↗</a>`;
      return `<a class="ptab${cur ? " on" : ""}" href="${esc(searchUrl(c, k === "room" ? "" : k))}" title="${esc(label)}"${cur ? ' aria-current="page"' : ""}>${esc(short)}</a>`;
    }).join("");
    return `<nav class="ptabs" aria-label="Pages in this search">${items}</nav>`;
  };
  // The client's own list of searches. Staff belong to no client, so the address has to say which one
  const clientUrl = (c) => ROOT + "client/" + (c.isStaff && c.search ? "?c=" + encodeURIComponent(c.search.client_id) : "");
  const searchUrl = (c, sub) => `${ROOT}role/${sub ? sub + "/" : ""}?id=${encodeURIComponent(c.search.id)}`;

  function showError(msg) {
    const m = document.querySelector("main") || document.body;
    m.innerHTML = `<div class="locked"><div class="err">${esc(msg)}</div><a class="b" href="${ROOT}client/">Back to your searches</a></div>`;
  }
  function showLocked(c, label) {
    const m = document.querySelector("main");
    m.innerHTML = `<div class="locked"><span class="chip">${ICON.lock} Not open yet</span><h1>${esc(label)} is not open yet</h1><p class="muted">Sonder &amp; Metric will open it when this stage of the search is ready.</p><a class="b" href="${searchUrl(c)}">Back to the Overview</a></div>`;
  }

  /* ---------- Saving page content (staff only; enforced by the database) ---------- */
  async function savePages(c, path, value) {
    const { data, error } = await sb.from("searches").select("pages").eq("id", c.search.id).single();
    if (error) throw error;
    const pages = data.pages || {};
    const sets = Array.isArray(path) ? path : [[path, value]];
    sets.forEach(([p, v]) => setPath(pages, p, v));
    const { error: e2 } = await sb.from("searches").update({ pages }).eq("id", c.search.id);
    if (e2) throw e2;
    // keep any example content shown elsewhere on the page; only the saved parts stop being examples
    sets.forEach(([p, v]) => { setPath(c.pages, p, clone(v)); if (c.saved) setPath(c.saved, p, clone(v)); if (c.examplePaths) c.examplePaths = c.examplePaths.filter((x) => !(x === p || x.startsWith(p + ".") || p.startsWith(x + "."))); });
    c.search.pages = c.pages;
  }

  /* ---------- Generic edit panel ----------
     fields: [{ k, label, type: text|textarea|number|bool|select|lines|items, options, fields, add }]
     "lines" is a list of strings (one per line); "items" is a list of objects with their own fields.
     "checks" is a list of ticked options (options may be a function, worked out when the panel opens).
     "image" is a picture (or, with f.file and f.accept, any file): f.upload(file) returns the stored path, f.preview(value) returns an address to show it. */
  function openEditor(o) {
    closePanels();
    let model = clone(o.value) || {};
    const scrim = document.createElement("div"); scrim.className = "scrim";
    const p = document.createElement("aside"); p.className = "panel"; p.setAttribute("role", "dialog"); p.setAttribute("aria-label", "Edit " + o.title);
    document.body.append(scrim, p);
    const close = () => { scrim.remove(); p.remove(); };
    scrim.addEventListener("click", close);
    let uid = 0;
    const itemDefs = {}, imgDefs = {};
    const field = (f, val, path) => {
      const id = "ef" + (++uid);
      const lab = `<label class="f" for="${id}">${esc(f.label)}`;
      if (f.type === "textarea") return `${lab}<textarea id="${id}" data-p="${esc(path)}">${esc(val || "")}</textarea></label>`;
      if (f.type === "lines") return `${lab}<span class="muted small" style="font-weight:400">One per line</span><textarea id="${id}" data-p="${esc(path)}" data-t="lines">${esc((val || []).join("\n"))}</textarea></label>`;
      if (f.type === "date") return `${lab}<input id="${id}" type="date" data-p="${esc(path)}" value="${esc(val || "")}"></label>`;
      if (f.type === "number") return `${lab}<input id="${id}" type="number" data-p="${esc(path)}" data-t="number" value="${esc(val == null ? "" : val)}"></label>`;
      if (f.type === "bool") return `<label class="f" style="display:flex;gap:10px;align-items:center"><input id="${id}" type="checkbox" data-p="${esc(path)}" data-t="bool" ${val ? "checked" : ""} style="width:auto">${esc(f.label)}</label>`;
      if (f.type === "select") return `${lab}<select id="${id}" data-p="${esc(path)}">${f.options.map(([v, l]) => `<option value="${esc(v)}" ${v === val ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`;
      if (f.type === "checks") {
        const opts = typeof f.options === "function" ? f.options() : (f.options || []);
        const cur = Array.isArray(val) ? val : [];
        return `<div class="f">${esc(f.label)}${opts.length ? `<div style="display:flex;gap:6px 14px;flex-wrap:wrap;font-weight:400">${opts.map((o) => `<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-chk="${esc(path)}" value="${esc(o)}" ${cur.includes(o) ? "checked" : ""} style="width:auto">${esc(o)}</label>`).join("")}</div>` : `<span class="muted small" style="font-weight:400">${esc(f.empty || "Nothing to choose from yet.")}</span>`}</div>`;
      }
      if (f.type === "image") {
        imgDefs[path] = f;
        const noun = f.file ? "file" : "photo";
        return `<div class="f">${esc(f.label)}<div style="display:flex;gap:10px;align-items:center">${f.file ? `<span class="small" style="font-weight:400;color:${val ? "var(--ok)" : "var(--mut)"}">${val ? "File attached" : "No file yet"}</span>` : `<span class="imgthumb" data-thumb="${esc(path)}" style="width:52px;height:52px;border-radius:50%;background:var(--tint) center/cover;border:1px solid var(--line2);flex:none"></span>`}<button type="button" class="b sm" data-img="${esc(path)}">${val ? "Replace " + noun : "Upload " + noun}</button>${val ? `<button type="button" class="b sm" data-imgclear="${esc(path)}">Remove</button>` : ""}<span class="small muted" data-imgst="${esc(path)}"></span></div></div>`;
      }
      if (f.type === "items") {
        itemDefs[path] = f;
        const arr = Array.isArray(val) ? val : [];
        return `<div class="f">${esc(f.label)}<div style="display:grid;gap:8px">${arr.map((it, i) => `<div class="list-item">${f.fields.map((sf) => field(sf, it ? it[sf.k] : "", path + "." + i + "." + sf.k)).join("")}
          <div class="row-actions"><button type="button" class="b sm" data-up="${esc(path)}" data-i="${i}" ${i === 0 ? "disabled" : ""}>Move up</button><button type="button" class="b sm" data-del="${esc(path)}" data-i="${i}">Remove</button></div></div>`).join("")}
          <button type="button" class="b sm" data-add="${esc(path)}" style="justify-self:start">+ ${esc(f.add || "Add")}</button></div></div>`;
      }
      return `${lab}<input id="${id}" data-p="${esc(path)}" value="${esc(val == null ? "" : val)}"></label>`;
    };
    const render = () => {
      uid = 0;
      p.innerHTML = `<div class="ph"><div style="flex:1"><div class="small muted" style="font-weight:600;letter-spacing:.08em;text-transform:uppercase">Edit</div><div style="font-size:19px;font-weight:600">${esc(o.title)}</div>${o.help ? `<div class="small muted" style="margin-top:3px">${esc(o.help)}</div>` : ""}</div><button type="button" class="x" aria-label="Close">×</button></div>
        <div class="pb">${o.fields.map((f) => field(f, getPath(model, f.k), f.k)).join("")}</div>
        <div class="pf"><div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="b" data-cancel>Cancel</button><button type="button" class="b pri" data-save>Save</button></div><div class="small muted" data-status></div></div>`;
      p.querySelectorAll("[data-thumb]").forEach(async (el) => { const f = imgDefs[el.dataset.thumb], v = getPath(model, el.dataset.thumb); if (f && v && f.preview) { const u = await f.preview(v); if (u) el.style.backgroundImage = `url('${u}')`; } });
    };
    const fieldDef = (path) => itemDefs[path];
    p.addEventListener("input", (e) => {
      const el = e.target; const path = el.dataset.p; if (!path) return;
      let v = el.value;
      if (el.dataset.t === "lines") v = v.split("\n").map((s) => s.trim()).filter(Boolean);
      if (el.dataset.t === "number") v = v === "" ? null : Number(v);
      if (el.dataset.t === "bool") v = el.checked;
      setPath(model, path, v);
    });
    p.addEventListener("change", (e) => {
      const ck = e.target.dataset.chk;
      if (ck) { const cur = (getPath(model, ck) || []).slice(); const v = e.target.value; const i = cur.indexOf(v); if (e.target.checked && i < 0) cur.push(v); if (!e.target.checked && i >= 0) cur.splice(i, 1); setPath(model, ck, cur); }
    });
    p.addEventListener("change", (e) => { if (e.target.dataset.t === "bool") setPath(model, e.target.dataset.p, e.target.checked); if (e.target.tagName === "SELECT") setPath(model, e.target.dataset.p, e.target.value); });
    p.addEventListener("click", async (e) => {
      const t = e.target.closest("button"); if (!t) return;
      if (t.classList.contains("x") || t.hasAttribute("data-cancel")) return close();
      if (t.dataset.add) { const arr = getPath(model, t.dataset.add) || []; const def = fieldDef(t.dataset.add); const blank = {}; (def && def.fields || []).forEach((f) => { blank[f.k] = f.type === "lines" ? [] : f.type === "number" ? null : ""; }); arr.push(blank); setPath(model, t.dataset.add, arr); return render(); }
      if (t.dataset.del) { const arr = getPath(model, t.dataset.del) || []; arr.splice(+t.dataset.i, 1); return render(); }
      if (t.dataset.img) { const f = imgDefs[t.dataset.img]; const file = await pickFile(f.accept || "image/*"); if (!file || !f) return; const st = p.querySelector(`[data-imgst="${t.dataset.img}"]`); if (st) st.textContent = "Uploading…"; try { setPath(model, t.dataset.img, await f.upload(file)); render(); } catch (err) { if (st) st.textContent = "Upload failed: " + (err.message || err); } return; }
      if (t.dataset.imgclear) { setPath(model, t.dataset.imgclear, ""); return render(); }
      if (t.dataset.up) { const arr = getPath(model, t.dataset.up) || []; const i = +t.dataset.i; [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]]; return render(); }
      if (t.hasAttribute("data-save")) {
        const st = p.querySelector("[data-status]"); t.disabled = true; st.textContent = "Saving…";
        try { await o.onSave(model); close(); } catch (err) { t.disabled = false; st.textContent = "Could not save: " + (err.message || err); }
      }
    });
    render();
  }
  function closePanels() { document.querySelectorAll(".scrim,.panel,.modal").forEach((n) => n.remove()); }

  // Edit buttons: pages register what each button edits; only staff (not previewing) see them.
  const editors = {};
  function editBtn(c, id, label) { return c.canEdit ? `<button type="button" class="edit" data-edit="${esc(id)}">${esc(label || "Edit")}</button>` : ""; }
  function onEdit(id, fn) { editors[id] = fn; }
  document.addEventListener("click", (e) => { const b = e.target.closest("[data-edit]"); if (b && editors[b.dataset.edit]) editors[b.dataset.edit](); });

  // Edit a block of page content: path into searches.pages, field list, then re-render.
  // Only the fields in the form are saved, so example content elsewhere on the page is never saved by accident
  function editPages(c, id, title, path, fields, after, help) {
    onEdit(id, () => {
      const cur = getPath(c.pages, path) || {};
      const value = {}; fields.forEach((f) => setPath(value, f.k, clone(getPath(cur, f.k))));
      openEditor({ title, help, fields, value, onSave: async (v) => { await savePages(c, fields.map((f) => [path + "." + f.k, getPath(v, f.k) === undefined ? null : getPath(v, f.k)])); after(); } });
    });
  }

  /* ---------- Comments ---------- */
  async function loadComments(c, f) {
    let q = sb.from("comments").select("*").eq("search_id", c.search.id).order("created_at", { ascending: true });
    if (f.page) q = q.eq("page", f.page);
    if (f.candidate_id) q = q.eq("candidate_id", f.candidate_id);
    else if (f.page === "shortlist" && f.pageOnly) q = q.is("candidate_id", null);
    const { data } = await q;
    return data || [];
  }
  async function postComment(c, f, body) {
    const row = { search_id: c.search.id, page: f.page, anchor: f.anchor || null, candidate_id: f.candidate_id || null, body: body.trim(), author_name: c.name || "Someone" };
    const { error } = await sb.from("comments").insert(row);
    if (error) throw error;
  }
  function renderThread(list, staffIds) {
    if (!list.length) return `<p class="muted" style="font-size:13px">No comments yet. Start the conversation for your hiring team.</p>`;
    return list.map((m) => `<div class="msg"><span class="av ${staffIds && staffIds.has(m.author) ? "s" : ""}">${esc(initials(m.author_name))}</span><div class="bubble"><div class="small"><b>${esc(m.author_name)}</b> <span class="muted">· ${esc(fmtWhen(m.created_at))}</span></div>${m.anchor ? `<div class="on">On: ${esc(m.anchor)}</div>` : ""}<div class="t">${esc(m.body)}</div></div></div>`).join("");
  }
  let staffIdsCache = null;
  async function staffIds() {
    if (staffIdsCache) return staffIdsCache;
    const { data } = await sb.from("staff").select("user_id");
    staffIdsCache = new Set((data || []).map((r) => r.user_id));
    return staffIdsCache;
  }

  // The Discuss button and side panel for a page. anchor = optional section name.
  function discussButton(count) { return `<button type="button" class="b line" data-discuss>${ICON.chat}Discuss<span class="n" data-discuss-count>${count == null ? "" : count}</span></button>`; }
  async function initDiscuss(c, page, title) {
    const all = await loadComments(c, { page, pageOnly: true });
    document.querySelectorAll("[data-discuss-count]").forEach((n) => { n.textContent = String(all.length); n.hidden = !all.length; });
    const open = async (anchor) => {
      closePanels();
      const ids = await staffIds();
      const scrim = document.createElement("div"); scrim.className = "scrim";
      const p = document.createElement("aside"); p.className = "panel"; p.setAttribute("role", "dialog"); p.setAttribute("aria-label", "Discuss " + title);
      document.body.append(scrim, p);
      let on = anchor || "";
      const draw = async () => {
        const list = await loadComments(c, { page, pageOnly: true });
        document.querySelectorAll("[data-discuss-count]").forEach((n) => { n.textContent = String(list.length); n.hidden = !list.length; });
        p.innerHTML = `<div class="ph"><div style="flex:1"><div class="small muted" style="font-weight:600;letter-spacing:.08em;text-transform:uppercase">Discuss</div><div style="font-size:19px;font-weight:600">${esc(title)}</div><div class="small muted" style="margin-top:3px">${page === "agreement" ? "Seen by company admins and Sonder &amp; Metric only" : "Seen by your hiring team and Sonder &amp; Metric only"}</div></div><button type="button" class="x" aria-label="Close">×</button></div>
          <div class="pb" data-thread>${renderThread(list, ids)}</div>
          <div class="pf">${on ? `<span class="chip brand" style="justify-self:start">On: ${esc(on)} <button type="button" data-clear aria-label="Comment on the whole page instead" style="border:0;background:none;cursor:pointer;color:inherit;font-size:13px">×</button></span>` : ""}
          <div style="display:flex;gap:8px"><label class="sr" for="dtext">Add a comment</label><textarea id="dtext" class="in-text" rows="2" placeholder="Add a comment for the team…" style="resize:vertical"></textarea><button type="button" class="b pri" data-post>Post</button></div>
          <div class="small muted" data-st></div></div>`;
        const th = p.querySelector("[data-thread]"); th.scrollTop = th.scrollHeight;
      };
      scrim.addEventListener("click", () => { scrim.remove(); p.remove(); });
      p.addEventListener("click", async (e) => {
        const t = e.target.closest("button"); if (!t) return;
        if (t.classList.contains("x")) { scrim.remove(); p.remove(); }
        if (t.hasAttribute("data-clear")) { on = ""; draw(); }
        if (t.hasAttribute("data-post")) {
          const ta = $("dtext"); const v = ta.value.trim(); if (!v) return;
          t.disabled = true;
          try { await postComment(c, { page, anchor: on }, v); await draw(); } catch (err) { t.disabled = false; p.querySelector("[data-st]").textContent = "Could not post: " + (err.message || err); }
        }
      });
      await draw();
    };
    document.addEventListener("click", (e) => {
      if (e.target.closest("[data-discuss]")) open("");
      const a = e.target.closest("[data-discuss-on]"); if (a) open(a.dataset.discussOn);
    });
  }
  const commentBtn = (anchor) => `<button type="button" class="cmt" data-discuss-on="${esc(anchor)}" title="Comment" aria-label="Comment on ${esc(anchor)}">${ICON.chat}<span class="cl">Comment</span></button>`;


  /* ---------- Files: <client>/<search>/<folder>/<name> in the private bucket ---------- */
  async function upload(c, folder, file) {
    const safe = file.name.replace(/[^A-Za-z0-9._-]+/g, "-").slice(-80);
    const path = `${c.search.client_id}/${c.search.id}/${folder}/${Date.now()}-${safe}`;
    const { error } = await sb.storage.from("client-files").upload(path, file, { upsert: false, contentType: file.type || undefined });
    if (error) throw error;
    return path;
  }
  async function fileUrl(path, secs) {
    if (!path) return "";
    // A file on the website itself (e.g. the demo account's example CVs) opens directly
    if (/^\/[^/]/.test(path)) return path;
    const { data } = await sb.storage.from("client-files").createSignedUrl(path, secs || 3600);
    return (data && data.signedUrl) || "";
  }
  function pickFile(accept) {
    return new Promise((res) => { const i = document.createElement("input"); i.type = "file"; i.accept = accept || ""; i.onchange = () => res(i.files[0] || null); i.click(); });
  }
  // Show a stored document (PDF) in a large viewer over the page
  async function viewDoc(title, path) {
    closePanels();
    const url = await fileUrl(path, 3600);
    const scrim = document.createElement("div"); scrim.className = "scrim";
    const m = document.createElement("div"); m.className = "modal"; m.setAttribute("role", "dialog"); m.setAttribute("aria-label", title);
    m.innerHTML = `<div style="background:#fff;border-bottom:1px solid var(--line2);padding:14px 20px;display:flex;align-items:center;gap:12px"><div style="flex:1;font-size:17px;font-weight:600">${esc(title)}</div>${url ? `<a class="b" href="${esc(url)}" target="_blank" rel="noopener">Download</a>` : ""}<button type="button" class="x" aria-label="Close">×</button></div>
      ${url ? `<iframe src="${esc(url)}" title="${esc(title)}" style="flex:1;border:0;background:#fff"></iframe>` : `<p style="padding:40px;text-align:center" class="muted">This document could not be opened.</p>`}`;
    document.body.append(scrim, m);
    const close = () => { scrim.remove(); m.remove(); };
    scrim.addEventListener("click", close); m.querySelector(".x").addEventListener("click", close);
  }


  /* ---------- Full-width page banner ----------
     A picture fades in from the right over the client's brand colour.
     The picture is the page's search room tile picture (a search's own tile picture replaces the default). */
  const DEFAULT_IMG = { room: "/search-rooms/img/interviews.jpg", brief: "/search-rooms/img/brief.jpg", process: "/search-rooms/img/process.jpg", candidate: "/search-rooms/img/candidate.jpg", market: "/search-rooms/img/market.jpg", shortlist: "/search-rooms/img/shortlist.jpg", interviews: "/search-rooms/img/interviews.jpg", agreement: "/search-rooms/img/agreement.jpg" };
  const pageImg = (c, k) => { const t = (((c.pages || {}).room || {}).tiles || {})[k] || {}; return t.image || DEFAULT_IMG[k] || ""; };
  // o: { page, kick, title, body (html under the title), acts (html, top right) }
  function hero(c, o) {
    const img = o.img !== undefined ? o.img : pageImg(c, o.page);
    return `<section class="hero${img ? "" : " noimg"}">${img ? `<div class="ph" style="background-image:url('${esc(img)}')"></div>` : ""}
      <div class="in"><div class="kick">${o.kick || ""}</div><h1>${esc(o.title || "")}</h1>${o.body || ""}</div>
      ${o.acts ? `<div class="acts">${o.acts}</div>` : ""}</section>`;
  }


  /* ---------- Agreed actions (The Process, and "Needed from you" in the search room) ----------
     side: "client" (theirs) or "us" (Sonder & Metric). The owner ticks it off; staff can tick anything.
     The database records who ticked it and when (tick_action). Only that person, or staff, can untick. */
  const dayFmt = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  function canTick(c, a) {
    if (c.isStaff && !c.preview) return true;
    if (a.side !== "client") return false;
    return a.status !== "Done" || a.done_by === c.user.id;
  }
  // Admin-only actions are hidden from hiring-team logins by the database; previews hide them the same way
  // The demo account takes on whichever prospect is loaded: page text holds {client}, {short}, {office}, {hm}, {hm_first}, {hm_title}, {hm_photo} (and the same for people, cfo, ceo)
  function demoMap(cl) {
    const m = { client: cl.name || "", short: cl.demo_short || cl.name || "", office: cl.offices || "" };
    (cl.demo_people || []).forEach((p) => { if (!p || !p.k) return; m[p.k] = p.n || ""; m[p.k + "_first"] = (p.n || "").split(" ")[0]; m[p.k + "_title"] = p.r || ""; m[p.k + "_photo"] = p.photo || ""; });
    return m;
  }
  function demoFill(v, m) {
    if (typeof v === "string") return v.replace(/\{([a-z_]+)\}/g, (x, k) => (k in m ? m[k] : x));
    if (Array.isArray(v)) return v.map((x) => demoFill(x, m));
    if (v && typeof v === "object") { const o = {}; Object.keys(v).forEach((k) => { o[k] = demoFill(v[k], m); }); return o; }
    return v;
  }
  function visibleActs(c, acts) {
    const list = (acts || []).filter((a) => !a.admin_only || !(c.preview && c.previewAs === "hiring"));
    if (!(c.client && c.client.is_demo)) return list;
    const m = demoMap(c.client);
    return list.map((a) => Object.assign({}, a, { action: demoFill(a.action, m), owner: demoFill(a.owner, m), done_name: demoFill(a.done_name, m) }));
  }
  function actionRow(c, a, o) {
    o = o || {};
    const done = a.status === "Done";
    const sideName = a.side === "client" ? ((c.client && c.client.name) || "You") : "Sonder & Metric";
    const who = [sideName, a.owner].filter(Boolean).join(" · ");
    let due = "";
    if (a.due_on && !done) { const days = Math.ceil((new Date(a.due_on) - new Date()) / 864e5); due = `<span class="chip ${days < 0 ? "bad" : days <= 3 ? "warn" : ""}">${days < 0 ? "Overdue · " : "Due "}${esc(dayFmt(a.due_on))}</span>`; }
    const tick = canTick(c, a) ? `<button type="button" class="tick${done ? " on" : ""}" data-tick="${esc(a.id)}" aria-pressed="${done}" aria-label="${done ? "Mark as not done" : "Mark as done"}: ${esc(a.action)}">${done ? "✓" : ""}</button>` : `<span class="tick ro${done ? " on" : ""}" aria-hidden="true">${done ? "✓" : ""}</span>`;
    return `<div class="act${done ? " done" : ""}">${tick}<div style="min-width:0"><div class="act-t">${esc(a.action)}${a.admin_only ? ` <span class="act-admin" title="Only company admins can see this action">(admin)</span>` : ""}</div><div class="act-w">${done && a.done_name ? `Done by ${esc(a.done_name)}, ${esc(dayFmt(a.done_at))}` : esc(o.hideWho ? (a.owner || "") : who)}</div></div>${due}</div>`;
  }
  async function tickAction(c, id, done) {
    const { data, error } = await sb.rpc("tick_action", { p_id: id, p_done: done });
    if (error) throw error;
    return data;
  }

  async function markSeen(c) {
    if (!c.search) return;
    await sb.from("last_seen").upsert({ user_id: c.user.id, search_id: c.search.id, seen_at: new Date().toISOString() });
  }

  window.YS2 = { slideTo, now, navHtml, week, band, briefTabs, CHEV, ICON, initials, fmtWhen, getPath, setPath, clone, context, pageOpen, shell, crumbFor, searchUrl, showError, showLocked, savePages, openEditor, closePanels, editBtn, onEdit, editPages, loadComments, postComment, renderThread, staffIds, discussButton, initDiscuss, commentBtn, markSeen, usesExample, exampleBanner, hideEmpty, upload, fileUrl, pickFile, viewDoc, hero, pageImg, DEFAULT_IMG, actionRow, tickAction, canTick, visibleActs, demoMap, demoFill };
})();
