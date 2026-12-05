(async () => {
const { sb, esc, $, ROOT } = window.YS;
const Y = window.YS2;
const c = await Y.context({ search: true }); if (!c) return;
const main = $("main");
const back = () => ({ href: c.search ? Y.searchUrl(c) : ROOT + "client/", label: "Search room" });
if (c.error) { await Y.shell(c, { back: back(), crumb: "The Brief" }); return Y.showError(c.error); }
document.title = "The Brief | " + c.search.title;
await Y.shell(c, { back: back(), crumb: Y.crumbFor(c, "The Brief"), actions: `${Y.discussButton()}<button type="button" class="b" onclick="window.print()">Download PDF</button>` });
if (!Y.pageOpen(c, "brief")) return Y.showLocked(c, "The Brief");

const TAGC = (t) => /essential/i.test(t) ? "acc" : /learn/i.test(t) ? "" : "brand";
const sectionHead = (title, id, extra) => `<div class="hd"><h2>${esc(title)}</h2><span style="display:flex;gap:6px;align-items:center">${Y.editBtn(c, id)}${Y.commentBtn(title)}${extra || ""}</span></div>`;

function draw() {
  const B = c.pages.brief || {};
  // "Name - Job title" shows the name, with the job title on a smaller line underneath
  const facts = (B.facts || []).map((f) => { const [v, sub] = String(f.v || "").split(/\s+[-–·]\s+/, 2); return `<div class="bf"><div class="fk">${esc(f.k)}</div><div class="fv">${esc(v)}</div>${sub ? `<div style="font-size:12px;opacity:.85;margin-top:2px;line-height:1.35">${esc(sub)}</div>` : ""}</div>`; }).join("");
  const need = (n) => [1, 2, 3, 4, 5].map((v) => `<span style="width:22px;height:22px;border-radius:6px;display:inline-block;${v <= n ? `background:color-mix(in srgb,var(--brand) ${20 + v * 14}%,#fff)` : "border:1px solid var(--line);background:#fff"};${v === n ? "outline:2px dashed var(--accent);outline-offset:2px" : ""}"></span>`).join("");
  main.innerHTML = `${Y.exampleBanner(c, "brief")}
  <h1 class="pagetitle">The Brief</h1>
  <section class="band slim">
    <div>
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">${B.agreed ? `<span style="font-size:12px;opacity:.78">${esc(B.agreed)}</span>` : ""}${Y.editBtn(c, "top", "Edit")}</div>
      <h1>${esc(c.search.title)}</h1>
    </div>
    <div class="bfacts" style="grid-template-columns:repeat(${Math.min((B.facts || []).length, 3) || 1},auto)">${facts}</div>
  </section>
  <div class="cols">
    <div class="stack">
      <section class="card">${sectionHead("Why the role exists", "why")}${B.mission ? `<p style="margin-top:8px;font-size:18px;line-height:1.5;color:var(--brand-ink);border-left:3px solid var(--accent);padding-left:16px">${esc(B.mission)}</p>` : ""}${(B.why || []).map((p, i) => `<p style="font-size:14px;line-height:1.65;color:var(--soft)${i === 0 && B.mission ? ";margin-top:12px" : ""}">${esc(p)}</p>`).join("")}</section>
      <section class="card">${sectionHead("What matters most", "prio")}<ol class="clean" style="display:grid;gap:8px">${(B.prio || []).map((p, i) => `<li class="inner" style="display:grid;grid-template-columns:22px minmax(0,1fr) auto;gap:4px 10px;align-items:start;padding:14px 16px"><b style="color:var(--brand-ink);font-size:14px">${i + 1}</b><div><div style="font-size:14px;font-weight:600">${esc(p.t)}</div>${p.d ? `<div style="font-size:13px;line-height:1.55;color:var(--soft);margin-top:4px">${esc(p.d)}</div>` : ""}</div>${p.tag ? `<span class="chip ${TAGC(p.tag)}">${esc(p.tag)}</span>` : ""}</li>`).join("")}</ol></section>
      <section class="card">${sectionHead("What success looks like", "success")}<div style="display:grid;gap:8px">${(B.success || []).map((s, i) => `<div class="inner" style="padding:14px 16px;display:grid;grid-template-columns:170px minmax(0,1fr);gap:16px;align-items:start"><span class="chip" style="justify-self:start;white-space:normal;max-width:100%;line-height:1.3;background:${i === 0 ? "var(--brand)" : i === 1 ? "color-mix(in srgb,var(--brand) 70%,#fff)" : "var(--accent)"};color:#fff;border:0">${esc(s.when)}</span><ul style="margin:0;padding-left:16px;font-size:13px;line-height:1.55;display:grid;gap:4px">${(s.items || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>`).join("")}</div></section>
    </div>
    <div class="stack">
      <button type="button" class="card" data-jd style="font:inherit;color:inherit;text-align:left;cursor:pointer;grid-template-columns:64px minmax(0,1fr) auto;align-items:center;gap:16px">
        <span aria-hidden="true" style="width:64px;height:80px;border-radius:8px;border:1px solid var(--line2);background:#fff;box-shadow:0 6px 14px rgba(18,48,62,.08);display:grid;align-content:start;gap:5px;padding:10px 9px"><span style="height:5px;border-radius:3px;background:var(--brand);width:70%"></span><span style="height:3px;border-radius:2px;background:var(--line2)"></span><span style="height:3px;border-radius:2px;background:var(--line2);width:85%"></span><span style="height:3px;border-radius:2px;background:var(--line2)"></span><span style="height:3px;border-radius:2px;background:var(--line2);width:60%"></span></span>
        <span><span style="display:block;font-size:15px;font-weight:600">${esc((B.jd && B.jd.title) || "The job description")}</span><span style="display:block;font-size:12.5px;color:var(--mut);margin-top:3px">${esc((B.jd && B.jd.meta) || "")}</span></span>
        <span style="font-size:12.5px;font-weight:600;color:var(--brand-ink)">View →</span>
      </button>
      <section class="card">${sectionHead("How we assess", "comps")}
        <div style="display:grid;gap:8px">${(B.comps || []).map((k) => `<div class="inner" style="display:grid;grid-template-columns:minmax(0,1fr) 140px;gap:16px;align-items:center"><div><div style="font-size:13.5px;font-weight:600">${esc(k.k)}${k.w ? ` <span style="font-weight:500;color:var(--mut)">· ${esc(k.w)}</span>` : ""}</div><div style="font-size:12.5px;color:var(--soft);margin-top:2px">${esc(k.d)}</div></div><div style="display:flex;gap:4px;justify-content:flex-end">${need(k.need || 0)}</div></div>`).join("")}</div>
        ${(B.interview || []).length ? `<div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px"><h3 style="font-size:15px;margin:0">The interviews</h3>${Y.editBtn(c, "interview")}</div><ol class="clean" style="display:grid;gap:10px">${B.interview.map((s, i) => `<li style="display:flex;gap:12px"><span style="width:28px;height:28px;border-radius:8px;background:${i === 0 ? "var(--accent)" : "var(--brand)"};color:#fff;font-size:12px;font-weight:600;display:flex;align-items:center;justify-content:center;flex:none">${i + 1}</span><div style="font-size:13px"><b>${esc(s.t)}</b><div style="color:var(--soft)">${esc(s.d)}</div></div></li>`).join("")}</ol>` : ""}</section>
      <section class="card">${sectionHead("Who is involved", "people")}<div style="display:grid;gap:10px">${(B.people || []).map((p) => `<div style="display:flex;align-items:center;gap:12px"><span class="av" style="width:40px;height:40px">${esc(Y.initials(p.n))}</span><div><div style="font-size:13.5px;font-weight:600">${esc(p.n)}</div><div class="small muted">${esc(p.r)}</div></div></div>`).join("")}</div></section>
    </div>
  </div>`;
  Y.hideEmpty(c, main);
}

async function openJd() {
  const J = (c.pages.brief || {}).jd || {};
  if (J.path && !c.canEdit) return Y.viewDoc(J.title || "Job description", J.path);
  Y.closePanels();
  const scrim = document.createElement("div"); scrim.className = "scrim";
  const m = document.createElement("div"); m.className = "modal"; m.setAttribute("role", "dialog"); m.setAttribute("aria-label", J.title || "Job description");
  m.innerHTML = `<div style="background:#fff;border-bottom:1px solid var(--line2);padding:16px 22px;display:flex;align-items:center;gap:12px;flex-wrap:wrap"><div style="flex:1;min-width:0"><div style="font-size:17px;font-weight:600">${esc(J.title || "Job description")}</div><div class="small muted">${esc(J.meta || "")}</div></div>
    ${c.canEdit ? `<button type="button" class="edit" data-up>Upload the PDF</button>${J.path ? `<button type="button" class="b" data-pdf>Open the PDF</button>` : ""}` : ""}<button type="button" class="b" onclick="window.print()">Download</button><button type="button" class="x" aria-label="Close">×</button></div>
    <div style="flex:1;overflow:auto;padding:28px 0"><article style="width:720px;max-width:calc(100% - 48px);margin:0 auto;background:#fff;border:1px solid var(--line);box-shadow:0 8px 24px rgba(18,48,62,.08);border-radius:6px;padding:48px 56px;display:grid;gap:22px">
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid var(--brand);padding-bottom:16px"><span style="font-size:22px;font-weight:600;color:var(--brand-ink)">${esc(c.client.name)}</span><span class="small muted">Job description</span></div>
      <div class="g2" style="font-size:13px">${(J.facts || []).map((f) => `<div><span class="muted">${esc(f.k)}:</span> <b>${esc(f.v)}</b></div>`).join("")}</div>
      ${(J.sections || []).map((s) => `<section style="display:grid;gap:8px"><h3 style="font-size:15px;color:var(--brand-ink)">${esc(s.h)}</h3>${s.p ? `<p style="font-size:13.5px;line-height:1.7;color:#2C424D">${esc(s.p)}</p>` : ""}${(s.li || []).length ? `<ul style="margin:0;padding-left:18px;font-size:13.5px;line-height:1.7;color:#2C424D">${s.li.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : ""}</section>`).join("")}
      ${c.canEdit ? `<div>${Y.editBtn(c, "jd", "Edit the job description text")}</div>` : ""}
    </article></div>`;
  document.body.append(scrim, m);
  const close = () => { scrim.remove(); m.remove(); };
  scrim.addEventListener("click", close); m.querySelector(".x").addEventListener("click", close);
  const up = m.querySelector("[data-up]");
  if (up) up.addEventListener("click", async () => { const f = await Y.pickFile("application/pdf"); if (!f) return; up.textContent = "Uploading…"; try { const path = await Y.upload(c, "brief", f); await Y.savePages(c, "brief.jd.path", path); up.textContent = "Uploaded"; } catch (e) { up.textContent = "Upload failed: " + (e.message || e); } });
  const pdf = m.querySelector("[data-pdf]");
  if (pdf) pdf.addEventListener("click", () => Y.viewDoc(J.title || "Job description", J.path));
}
document.addEventListener("click", (e) => { if (e.target.closest("[data-jd]")) openJd(); });

// Staff editing: each section edits its own part of the brief
const after = () => draw();
Y.editPages(c, "top", "Heading and key facts", "brief", [{ k: "agreed", label: "Agreed label", type: "text" }, { k: "facts", label: "Key facts", type: "items", add: "Add a fact", fields: [{ k: "k", label: "Label", type: "text" }, { k: "v", label: "Value (for a person: Name - Job title)", type: "text" }] }], after);
Y.editPages(c, "why", "Why the role exists", "brief", [{ k: "mission", label: "Lead statement (one line)", type: "textarea" }, { k: "why", label: "Paragraphs", type: "lines" }], after);
Y.editPages(c, "success", "What success looks like", "brief", [{ k: "success", label: "Milestones", type: "items", add: "Add a milestone", fields: [{ k: "when", label: "When", type: "text" }, { k: "items", label: "Outcomes", type: "lines" }] }], after);
Y.editPages(c, "comps", "Scorecard", "brief", [{ k: "comps", label: "Scorecard areas", type: "items", add: "Add an area", fields: [{ k: "k", label: "Name", type: "text" }, { k: "w", label: "Weighting (e.g. 16%)", type: "text" }, { k: "d", label: "One line on what it means", type: "text" }, { k: "need", label: "Level the role needs (1 to 5)", type: "number" }] }], after, "These also set the columns and target row on the shortlist.");
Y.editPages(c, "prio", "What matters most", "brief", [{ k: "prio", label: "Priorities", type: "items", add: "Add a priority", fields: [{ k: "t", label: "Priority", type: "text" }, { k: "tag", label: "Tag (Essential, Preferred, Learnable…)", type: "text" }, { k: "d", label: "In their words (one or two lines)", type: "textarea" }] }], after);
Y.editPages(c, "people", "Who is involved", "brief", [{ k: "people", label: "People", type: "items", add: "Add a person", fields: [{ k: "n", label: "Name", type: "text" }, { k: "r", label: "Role in the search", type: "text" }] }], after);
Y.editPages(c, "interview", "The interviews", "brief", [{ k: "interview", label: "Stages", type: "items", add: "Add a stage", fields: [{ k: "t", label: "Stage", type: "text" }, { k: "d", label: "Detail", type: "text" }] }], after);
Y.editPages(c, "jd", "Job description", "brief.jd", [{ k: "title", label: "Title", type: "text" }, { k: "meta", label: "Line under the title", type: "text" }, { k: "facts", label: "Key facts", type: "items", add: "Add a fact", fields: [{ k: "k", label: "Label", type: "text" }, { k: "v", label: "Value", type: "text" }] }, { k: "sections", label: "Sections", type: "items", add: "Add a section", fields: [{ k: "h", label: "Heading", type: "text" }, { k: "p", label: "Paragraph", type: "textarea" }, { k: "li", label: "Bullet points", type: "lines" }] }], () => { draw(); Y.closePanels(); openJd(); });

draw();
Y.initDiscuss(c, "brief", "The Brief");
})();
