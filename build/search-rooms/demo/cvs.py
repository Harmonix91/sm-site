"""Example CVs for the demo shortlist. Every person, company and figure here is invented.
Writes PDFs to search-rooms/demo/cv/ and the SQL that links them (and fuller profiles) to the demo candidates.
"""
import json, os
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, KeepTogether
from reportlab.lib.styles import ParagraphStyle

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../.."))
OUT = os.path.join(ROOT, "search-rooms/demo/cv")
SID = "a0a0a0a0-0000-4000-8000-00000000a002"
INK, MUT, LINE = colors.HexColor("#1C2E38"), colors.HexColor("#4F6670"), colors.HexColor("#D5DEE2")

C = [
 dict(name="Rachel Hartley", slug="rachel-hartley", head="Commercial Director, Heat · Thamesline Heat", loc="London",
  summary="Chartered engineer turned commercial leader with twelve years in UK heat networks. Joined Thamesline when it owned two schemes and built the origination, bid and adoption function that has grown it to fourteen operating networks and a pipeline of nine more. Leads negotiations with national housebuilders, takes investment cases to the board and has led three acquisitions from first look to integration.",
  jobs=[("Commercial Director, Heat", "Thamesline Heat", "2021 to now", ["Grew the portfolio from 6 to 14 schemes; 9 more contracted", "Led three acquisitions (total EV £120m) through investment committee and integration", "Built a team of 9 across origination, bids and adoption", "Framework agreements with four national housebuilders"]),
        ("Head of Business Development", "Thamesline Heat", "2017 to 2021", ["Set up the first developer frameworks and the standard heat supply agreement", "Won the business's first two new-build schemes"]),
        ("Senior Engineer, District Energy", "Corrie Building Services", "2011 to 2017", ["Design and commissioning on 20+ communal and district schemes", "Led the move to low-temperature design standards"])],
  quals=["Chartered Engineer (CEng)", "Member, Energy Institute"], edu=[("MEng Mechanical Engineering", "University of Bath", "2011")],
  extra=["Member of a regional heat network industry forum", "Mentor on a women in engineering programme"]),
 dict(name="Imran Chaudhry", slug="imran-chaudhry", head="Director of District Energy · Northgate District Energy", loc="London",
  summary="Operations-led heat network director responsible for 22 operational networks serving around 30,000 customers. Led the business's Ofgem authorisation and consumer protection programme, and a performance plan that cut network heat losses by a fifth. Wants a broader role with more say over investment and growth.",
  jobs=[("Director of District Energy", "Northgate District Energy", "2020 to now", ["P&L of £38m across 22 networks", "Led Ofgem authorisation, registration and consumer protection readiness", "Cut heat losses by 21% through a three-year performance plan", "Moved O&M to two partners with new service levels"]),
        ("Head of Heat Operations", "Vantage Energy Services", "2014 to 2020", ["O&M contracts for 40 third-party networks", "Introduced remote monitoring across the portfolio"]),
        ("Building Services Engineer", "Linwood Energy", "2009 to 2014", ["Commissioning and fault response on communal heat schemes"])],
  quals=["Chartered Engineer (CEng)", "CIBSE CP1 Heat Networks Code of Practice"], edu=[("BEng Building Services Engineering", "Loughborough University", "2009")],
  extra=["Speaker on heat network regulation at industry events"]),
 dict(name="Sophie Mercer", slug="sophie-mercer", head="Director, Heat Investments · Granite Infrastructure Partners", loc="London",
  summary="Infrastructure investor who has led £400m of heat network acquisitions and platform investments, and sits on the boards of two heat platforms. Strong on investment cases, valuation and governance; wants to move into an operating role and run the kind of business she has been backing.",
  jobs=[("Director, Heat Investments", "Granite Infrastructure Partners", "2019 to now", ["Led £400m of heat network acquisitions and platform investments", "Board director on two heat platforms; chairs one audit committee", "Built the fund's heat network investment criteria and model"]),
        ("Associate Director, Energy", "Halden Advisory", "2014 to 2019", ["Buy-side and sell-side advice on heat and network transactions", "Due diligence on 30+ district energy schemes"]),
        ("Analyst, Infrastructure Finance", "Westmoor Capital", "2011 to 2014", ["Project finance modelling for energy and utilities assets"])],
  quals=["CFA Charterholder"], edu=[("BSc Economics", "University of Warwick", "2011")],
  extra=["Non-executive director, community energy charity"]),
 dict(name="Owen Fletcher", slug="owen-fletcher", head="Head of Heat Origination · Calder Heat Networks", loc="Surrey",
  summary="Origination leader with strong housebuilder and developer relationships across London and the South East. Has won more than £60m of contracted heat schemes in five years. Less exposure to running networks after handover.",
  jobs=[("Head of Heat Origination", "Calder Heat Networks", "2020 to now", ["Won 11 schemes worth £60m+ in contracted capex", "Built the developer account plan for the South East"]),
        ("Business Development Manager", "Brightwater ESCo", "2015 to 2020", ["Bids for communal heat and ESCo contracts"]),
        ("Project Engineer", "Corrie Building Services", "2012 to 2015", ["Design and site delivery on residential schemes"])],
  quals=["Incorporated Engineer (IEng)"], edu=[("BEng Mechanical Engineering", "University of Southampton", "2012")], extra=[]),
 dict(name="Natalie Sinclair", slug="natalie-sinclair", head="Head of New Utilities · Meridian Multi-Utility", loc="Reading",
  summary="Multi-utility leader who added communal heat to an IDNO's developer offer, alongside power, water and fibre. Brings the multi-utility view of the developer relationship and is available on a month's notice.",
  jobs=[("Head of New Utilities", "Meridian Multi-Utility", "2021 to now", ["Added communal heat to the multi-utility offer; first 4 schemes signed", "Leads a team of 6 across new utilities"]),
        ("Commercial Manager", "Fenwick Networks", "2016 to 2021", ["Developer pricing and adoption agreements for electricity and gas"]),
        ("Graduate to Senior Analyst", "Pennant Connections", "2012 to 2016", ["Connections pricing and contestability"])],
  quals=["Member, Energy Institute"], edu=[("BSc Geography", "University of Exeter", "2012")], extra=[]),
 dict(name="Will Thorne", slug="will-thorne", head="Operations Director · Brightwater ESCo", loc="Hertfordshire",
  summary="Operations director at an energy services company with deep commissioning, O&M and metering experience across 60 networks. Would need support on the commercial side, but strong on getting schemes to perform.",
  jobs=[("Operations Director", "Brightwater ESCo", "2019 to now", ["O&M across 60 networks; availability above 99.5%", "Rolled out smart metering and billing improvements"]),
        ("Commissioning Manager", "Vantage Energy Services", "2013 to 2019", ["Commissioning and handover on new-build networks"]),
        ("Engineer", "Linwood Energy", "2008 to 2013", ["Plant room maintenance and fault response"])],
  quals=["CIBSE CP1 Heat Networks Code of Practice", "NEBOSH General Certificate"], edu=[("HNC Building Services Engineering", "Hertford Regional College", "2008")], extra=[]),
]

S = dict(
 name=ParagraphStyle("n", fontName="Helvetica-Bold", fontSize=22, leading=26, textColor=INK),
 head=ParagraphStyle("h", fontName="Helvetica", fontSize=11, leading=15, textColor=MUT),
 sec=ParagraphStyle("s", fontName="Helvetica-Bold", fontSize=10, leading=14, textColor=INK, spaceBefore=12, spaceAfter=4),
 body=ParagraphStyle("b", fontName="Helvetica", fontSize=10, leading=14.5, textColor=INK),
 role=ParagraphStyle("r", fontName="Helvetica-Bold", fontSize=10.5, leading=14, textColor=INK),
 org=ParagraphStyle("o", fontName="Helvetica", fontSize=10, leading=13, textColor=MUT),
 li=ParagraphStyle("l", fontName="Helvetica", fontSize=10, leading=14, textColor=INK, leftIndent=12, bulletIndent=2),
 foot=ParagraphStyle("f", fontName="Helvetica-Oblique", fontSize=8, leading=10, textColor=MUT),
)

def rule():
    t = Table([[""]], colWidths=[170 * mm], rowHeights=[1]); t.setStyle(TableStyle([("LINEABOVE", (0, 0), (-1, -1), 0.6, LINE)])); return t

def footer(cv, doc):
    cv.saveState(); cv.setFont("Helvetica-Oblique", 8); cv.setFillColor(MUT)
    cv.drawString(20 * mm, 12 * mm, "Example CV for demonstration. This person and their employers are fictional.")
    cv.drawRightString(190 * mm, 12 * mm, "Page %d" % doc.page); cv.restoreState()

os.makedirs(OUT, exist_ok=True)
for c in C:
    st = [Paragraph(c["name"], S["name"]), Spacer(1, 4), Paragraph(c["head"] + " · " + c["loc"], S["head"]), Spacer(1, 10), rule(),
          Paragraph("Profile", S["sec"]), Paragraph(c["summary"], S["body"]), Paragraph("Experience", S["sec"])]
    for role, org, dates, items in c["jobs"]:
        row = Table([[Paragraph(role, S["role"]), Paragraph(dates, ParagraphStyle("d", parent=S["org"], alignment=2))]], colWidths=[125 * mm, 45 * mm])
        row.setStyle(TableStyle([("LEFTPADDING", (0, 0), (-1, -1), 0), ("RIGHTPADDING", (0, 0), (-1, -1), 0), ("TOPPADDING", (0, 0), (-1, -1), 0), ("BOTTOMPADDING", (0, 0), (-1, -1), 0)]))
        st.append(KeepTogether([Spacer(1, 6), row, Paragraph(org, S["org"]), Spacer(1, 3)] + [Paragraph(i, S["li"], bulletText="•") for i in items]))
    st += [Paragraph("Education", S["sec"])] + [Paragraph(f"<b>{d}</b>, {u} · {y}", S["body"]) for d, u, y in c["edu"]]
    st += [Paragraph("Qualifications", S["sec"]), Paragraph(" · ".join(c["quals"]), S["body"])]
    if c["extra"]:
        st += [Paragraph("Other", S["sec"])] + [Paragraph(x, S["li"], bulletText="•") for x in c["extra"]]
    doc = SimpleDocTemplate(os.path.join(OUT, c["slug"] + ".pdf"), pagesize=A4, leftMargin=20 * mm, rightMargin=20 * mm, topMargin=20 * mm, bottomMargin=20 * mm,
                            title=c["name"] + " CV (example)", author="Sonder & Metric (example)")
    doc.build(st, onFirstPage=footer, onLaterPages=footer)

def q(v): return "$q$" + v + "$q$"
sql = []
for c in C:
    cv = {"summary": c["summary"], "jobs": [{"role": r, "org": o, "dates": d, "note": "; ".join(i[:2])} for r, o, d, i in c["jobs"]],
          "quals": c["quals"], "edu": ", ".join(f"{d}, {u}" for d, u, y in c["edu"])}
    sql.append(f"update search_candidates set cv_path = '/search-rooms/demo/cv/{c['slug']}.pdf', details = jsonb_set(details, '{{cv}}', {q(json.dumps(cv, ensure_ascii=False))}::jsonb) where search_id = '{SID}' and full_name = {q(c['name'])};")
open("/tmp/cvs.sql", "w").write("\n".join(sql))
print("ok", len("\n".join(sql)))
