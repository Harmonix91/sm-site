"""Builds the SQL for the Aurora Utilities demo search room (fictional search, real Aurora branding and JD)."""
import json, random

random.seed(15)
CLIENT_ID = "a0a0a0a0-0000-4000-8000-00000000a001"
SEARCH_ID = "a0a0a0a0-0000-4000-8000-00000000a002"
IMG = "https://aurora-utilities.co.uk/wp-content/uploads/"

# ---------------- The Brief ----------------
JD_SECTIONS = [
    {"h": "Position overview", "p": "The Head of Heat Networks will lead Aurora Utilities’ entry into the UK heat network market and build a portfolio of low-carbon heat networks as part of its multi-utility offer. The role owns the heat business plan, leads the evaluation and pursuit of heat network acquisitions, and takes projects from origination and investment approval through delivery, asset adoption and long-term operation. It balances investment returns with safe, reliable heat and fair outcomes for customers. The Head of Heat Networks will build a high-performing team, integrate it into Aurora’s existing business functions and processes, and mobilise specialist partners as the portfolio grows.", "li": []},
    {"h": "Market entry and business development", "p": "", "li": [
        "Own the heat networks business plan, setting priorities for target developments, customer segments and routes to market.",
        "Build a qualified pipeline with Business Development and develop standalone heat and integrated multi-utility offers for developers and housebuilders.",
        "Lead bids and negotiations for development, adoption and heat supply agreements, with clear allocation of risk and responsibilities."]},
    {"h": "Safety and sustainability", "p": "", "li": [
        "Set safety and environmental expectations for design, construction and operation, and hold delivery partners to them.",
        "Use whole-life cost, carbon, efficiency and reliability to guide technology selection and investment decisions."]},
    {"h": "Investment, acquisitions and forecasting", "p": "", "li": [
        "Own the heat business budget and forecast capital expenditure, funding drawdowns, operating costs and revenues with Finance.",
        "Lead due diligence and prepare investment cases. Stress-test heat demand, connection phasing, tariffs, network performance and operating costs before recommending investment.",
        "Evaluate heat network acquisition opportunities against Aurora’s strategy and investment criteria. Lead viable transactions through valuation, due diligence, negotiation and investment approval, and oversee integration of acquired networks."]},
    {"h": "Project delivery and asset adoption", "p": "", "li": [
        "Oversee design assurance, construction and commissioning with Delivery and specialist partners. Set adoption criteria and verify test results, asset records and operational readiness before accepting assets."]},
    {"h": "Network operations and asset performance", "p": "", "li": [
        "Oversee operations and maintenance partners, including planned maintenance, fault response and continuity of heat supply.",
        "Track network availability, heat losses, carbon performance and whole-life costs. Use the results to prioritise maintenance and investment."]},
    {"h": "Regulatory compliance and customer protection", "p": "", "li": [
        "Work with Regulation and Legal to meet applicable Ofgem authorisation, registration and reporting requirements and maintain evidence of compliance.",
        "Ensure tariffs are fair and transparent and that service partners deliver accurate metering and billing, effective complaints handling and support for customers in vulnerable circumstances."]},
    {"h": "Stakeholder and partner management", "p": "", "li": [
        "Act as Aurora’s senior heat networks contact for developers, housebuilders, local authorities and industry partners.",
        "Select and manage specialist providers. Agree service levels, allocate responsibilities and intervene when performance falls short."]},
    {"h": "Land rights and consents", "p": "", "li": [
        "Work with Legal and Land Rights to secure the leases, easements, access rights and consents needed to build, adopt and operate networks."]},
    {"h": "Team leadership and operating model", "p": "", "li": [
        "Integrate the heat networks team into Aurora’s existing business functions, governance and processes, with clear responsibilities and handovers across commercial, delivery and operational teams.",
        "Build and develop a high-performing heat networks team. Set clear objectives and recruit for technical oversight, adoption and asset management as the portfolio grows."]},
    {"h": "Reporting and strategic planning", "p": "", "li": [
        "Report regularly on pipeline conversion, adoption milestones, capital deployment, financial performance and key risks.",
        "Review safety, reliability, customer service and compliance indicators, and track corrective actions to completion.",
        "Present forecasts and recommendations to the executive team and Board to support investment and growth decisions."]},
    {"h": "Qualifications and experience", "p": "", "li": [
        "Senior leadership experience in UK district or communal heat networks, with a record of developing, adopting or operating low-carbon schemes.",
        "Track record of building a commercial pipeline and negotiating complex development, adoption, supply or operations contracts.",
        "Experience preparing investment cases, testing commercial assumptions, managing capital and operating budgets, and reporting to senior decision-makers.",
        "Practical understanding of heat network design, commissioning and operation, including low-carbon heat sources, metering and network performance.",
        "Knowledge of Ofgem’s heat network regulatory framework and consumer protection requirements, with experience applying technical and safety standards.",
        "Experience building multidisciplinary teams and holding delivery and service partners to account for performance.",
        "A relevant engineering, energy or commercial qualification, or equivalent practical experience. Experience with a multi-utility network owner or energy services company is desirable."]},
]

brief = {
    "mission": "Lead Aurora’s entry into UK heat networks, and build a portfolio of low-carbon schemes that earns its returns and keeps customers warm.",
    "facts": [
        {"k": "Reports to", "v": "Jamie McAinsh - Chief Commercial Officer"},
        {"k": "Package", "v": "£130k to £150k + 25%"},
        {"k": "Base", "v": "London, hybrid"},
    ],
    "why": [
        "Aurora already builds and owns electricity networks for developers across Great Britain. Heat is the next utility in the multi-utility offer, and regulation of heat networks by Ofgem makes it a market where a well-run, well-capitalised owner can stand out.",
        "This is a new business line, not an inherited one. The person writes the heat business plan, wins the first schemes and acquisitions, and builds the team that delivers and runs them, inside Aurora’s existing commercial, delivery and operations functions.",
    ],
    "prio": [
        {"t": "Has built or run UK heat networks at senior level", "d": "District or communal, developing, adopting or operating low-carbon schemes. Knows how a scheme actually performs after commissioning.", "tag": "Essential"},
        {"t": "Wins the pipeline and the contracts", "d": "Developer and housebuilder relationships, and complex adoption and heat supply agreements with risk allocated properly.", "tag": "Essential"},
        {"t": "Makes the investment case and defends it", "d": "Stress-tests demand, phasing and tariffs, then takes it through investment committee and the Board. Has seen acquisitions through.", "tag": "Essential"},
        {"t": "Ready for Ofgem regulation", "d": "Authorisation, consumer protection and fair pricing, with the evidence to prove it.", "tag": "Essential"},
        {"t": "Multi-utility or ESCo background", "d": "Experience inside a multi-utility network owner or an energy services company.", "tag": "Preferred"},
    ],
    "success": [
        {"when": "First 6 months", "items": ["Heat business plan agreed by the Board", "Qualified pipeline of developer schemes", "First acquisition opportunities screened"]},
        {"when": "Year one", "items": ["First schemes contracted and through investment approval", "Adoption criteria and O&M partners in place", "Ofgem authorisation and reporting evidenced"]},
        {"when": "Years two to three", "items": ["A growing, profitable portfolio", "Network performance tracked and improving", "A heat team built and embedded in Aurora"]},
    ],
    "comps": [
        {"k": "Heat network commercial", "d": "Origination, bids and adoption and supply agreements.", "w": "20%", "need": 4},
        {"k": "Investment cases and acquisitions", "d": "Builds the case, tests the assumptions, sees deals through.", "w": "20%", "need": 4},
        {"k": "Delivery and adoption", "d": "Design assurance, commissioning and clear adoption criteria.", "w": "15%", "need": 3},
        {"k": "Operations and performance", "d": "Availability, heat losses and whole-life cost.", "w": "15%", "need": 3},
        {"k": "Regulation and customers", "d": "Ofgem readiness, fair tariffs, vulnerable customers.", "w": "15%", "need": 3},
        {"k": "Building a team", "d": "Hires well and holds partners to account.", "w": "15%", "need": 3},
    ],
    "people": [
        {"n": "Jamie McAinsh", "r": "Chief Commercial Officer and Co-Founder", "team": "panel", "photo": IMG + "2025/02/Team_Jamie.webp", "stages": ["Shortlist review", "Stage 1", "Stage 2"]},
        {"n": "Gina Littlecott", "r": "Head of People", "team": "panel", "stages": ["Shortlist review", "Stage 1"], "note": "Runs the process with Jamie."},
        {"n": "Nairn Black", "r": "Chief Financial Officer", "team": "panel", "photo": IMG + "2026/08/Team_Nairn-copy.webp", "stages": ["Stage 2"]},
        {"n": "Simon Reilly", "r": "Chief Executive Officer", "team": "panel", "photo": IMG + "2025/02/Team_Simon.png", "stages": ["Final"]},
        {"n": "Josh Foulkes", "r": "Sonder & Metric · leads the search", "team": "sm"},
        {"n": "Sarah Foulkes", "r": "Sonder & Metric · research and candidate care", "team": "sm"},
    ],
    "interview": [
        {"t": "Shortlist review", "d": "In Aurora’s London office, w/c 14 December. You choose who to interview."},
        {"t": "Stage 1", "d": "75 minutes with Jamie and Gina. Same core questions for everyone, scored separately against the scorecard, then agreed together."},
        {"t": "Stage 2", "d": "The candidate presents an investment case for a sample scheme, then takes challenge from Jamie and Nairn."},
        {"t": "Final", "d": "A conversation with Simon about the heat business and how it fits Aurora’s plans."},
    ],
    "jd": {"title": "Aurora’s job description", "meta": "As supplied by Aurora", "path": "",
           "facts": [{"k": "Department", "v": "Commercial"}, {"k": "Reports to", "v": "Chief Commercial Officer"}, {"k": "Location", "v": "London, hybrid"}],
           "sections": JD_SECTIONS},
    "layout": {"left": ["why", "prio", "success"], "right": ["panel", "jd", "assess"], "hidden": []},
    "package": [{"k": "Base salary", "v": "£130k to £150k"}, {"k": "Bonus", "v": "25%"}],
    "agreed": "Briefing held 10 Nov with Jamie and Gina",
    "version": "Version 2",
}

# ---------------- The Process ----------------
weeks = ["16 Nov", "23 Nov", "30 Nov", "7 Dec", "14 Dec", "21 Dec", "28 Dec", "4 Jan", "11 Jan", "18 Jan"]
process = {
    "status": "Week 5 of 10 · on track",
    "headline": "Shortlist presented on time, interviews start in January",
    "sub": "Six candidates presented on 11 December. Stage 1 interviews run in the first week back.",
    "weeks": weeks, "current_week": 4, "quiet_weeks": [5, 6],
    "quiet_note": "Christmas is quiet: we keep candidates warm, but no interviews between 24 December and 3 January.",
    "dates": [
        {"k": "Briefing", "v": "10 Nov", "done": True},
        {"k": "Search starts", "v": "16 Nov", "done": True},
        {"k": "Shortlist presented", "v": "11 Dec", "done": True},
        {"k": "Shortlist review", "v": "w/c 14 Dec", "done": False},
        {"k": "Aurora interviews", "v": "from 4 Jan", "done": False},
    ],
    "gantt": [
        {"label": "Briefing and scorecard", "from": 0, "to": 1, "kind": "leep", "text": "Signed off"},
        {"label": "Candidate role page", "from": 0, "to": 2, "kind": "us", "text": "Live"},
        {"label": "Research and mapping", "from": 0, "to": 3, "kind": "us", "text": "Map the market"},
        {"label": "Approaches", "from": 1, "to": 4, "kind": "us", "text": "Outreach"},
        {"label": "Our assessment interviews", "from": 2, "to": 4, "kind": "us", "text": "Scored interviews"},
        {"label": "Salary survey", "from": 2, "to": 4, "kind": "report", "text": "Benchmark"},
        {"label": "Shortlist review", "from": 4, "to": 5, "kind": "leep", "text": "London office"},
        {"label": "Aurora interviews", "from": 7, "to": 10, "kind": "leep", "text": "Stages 1, 2 and final"},
    ],
    "phases": [
        {"k": "Identify", "when": "16 Nov to 4 Dec", "status": "done", "items": ["Agree the brief and scorecard", "Map the market", "Write the candidate briefing"]},
        {"k": "Attract", "when": "23 Nov to 11 Dec", "status": "done", "items": ["Personal approaches", "First conversations and brand questions", "Salary survey"]},
        {"k": "Assess", "when": "30 Nov to 18 Dec", "status": "now", "items": ["Scored interviews", "References on the strongest", "Shortlist and recommendation"]},
        {"k": "Appoint", "when": "from 4 Jan", "status": "next", "items": ["Stage 1, Stage 2 and final", "Offer and notice", "A 100-day plan"]},
    ],
    "updates": [
        {"k": "Weekly steering call", "d": "Tuesdays at 9:00 on Teams. 20 minutes with Jamie and Gina: progress, blockers and decisions."},
        {"k": "A note when something needs you", "d": "A short email from Josh when there's news. Nothing automatic."},
    ],
    "interviews": [
        {"t": "Shortlist review", "who": "Jamie McAinsh and Gina Littlecott", "when": "w/c 14 Dec", "where": "Aurora’s London office", "d": "We take you through the shortlist and our recommendation. You choose who to interview."},
        {"t": "Stage 1", "who": "Jamie McAinsh and Gina Littlecott", "when": "w/c 4 Jan", "where": "London", "d": "75 minutes. Same core questions for everyone, scored separately, then agreed together."},
        {"t": "Stage 2", "who": "Jamie McAinsh and Nairn Black", "when": "w/c 11 Jan", "where": "London", "d": "An investment case for a sample scheme, presented by the candidate, then challenge."},
        {"t": "Final", "who": "Simon Reilly", "when": "w/c 18 Jan", "where": "London", "d": "A conversation about the heat business and where it fits in Aurora’s plans."},
    ],
}

# ---------------- Market Intelligence ----------------
AREAS = {
    "Heat network owners and operators": ["Northgate District Energy", "Thamesline Heat", "Calder Heat Networks", "Kestrel Heat", "Ashworth Energy Services", "Harbourside Heat"],
    "Multi-utilities and IDNOs": ["Fenwick Networks", "Meridian Multi-Utility", "Oakfield Utilities", "Pennant Connections"],
    "Energy services and O&M": ["Brightwater ESCo", "Vantage Energy Services", "Corrie Building Services", "Linwood Energy"],
    "Developers and housebuilders": ["Ridgeway Homes Energy", "Stonebridge Developments", "Larchfield Living"],
    "Infrastructure investors and advisers": ["Granite Infrastructure Partners", "Halden Advisory", "Westmoor Capital"],
}
FIRST = "Aisha Alex Amelia Andrew Ben Catherine Chloe Chris Claire Daniel David Eleanor Emma Fiona George Grace Hannah Harriet Imran James Jessica Joe Kate Kieran Laura Liam Lucy Mark Matthew Megan Michael Nadia Natalie Neil Nikhil Oliver Owen Paul Priya Rachel Rob Rosie Ruth Sam Sophie Stephen Tom Victoria Will Zara".split()
LAST = "Adeyemi Barker Bennett Brennan Campbell Chaudhry Clarke Collins Dawson Doyle Ellison Fairley Fletcher Gallagher Gordon Hale Harding Hartley Holt Hughes Iqbal Jarvis Kaur Kendrick Lambert Lowe Maddox Malik McAllister Mercer Morrow Nash Nolan Okoye Osborne Palmer Patel Quinn Reeve Rowe Sandhu Sheridan Sinclair Strand Thorne Turner Varma Walsh Webb Whitfield Wilde Yates".split()
TITLES = {
    "Heat network owners and operators": ["Head of Heat Networks", "Director of District Energy", "Commercial Director, Heat", "Head of Heat Origination", "Operations Director, Heat", "Head of Heat Investment"],
    "Multi-utilities and IDNOs": ["Head of Multi-Utility", "Commercial Director", "Head of New Utilities", "Director of Business Development"],
    "Energy services and O&M": ["Director, Heat Services", "Head of Energy Services", "Operations Director", "Head of Heat O&M"],
    "Developers and housebuilders": ["Head of Energy Strategy", "Director of Utilities", "Head of Sustainability and Energy"],
    "Infrastructure investors and advisers": ["Director, Heat Investments", "Associate Director, Energy Infrastructure", "Director, Transaction Advisory"],
}
LOCS = ["London", "London", "London", "Surrey", "Kent", "Hertfordshire", "Reading", "Birmingham", "Bristol", "Manchester", "Oxford", "Essex"]
COUNTS = {"Heat network owners and operators": 42, "Multi-utilities and IDNOs": 22, "Energy services and O&M": 20, "Developers and housebuilders": 12, "Infrastructure investors and advisers": 16}

# ---------------- Shortlist candidates ----------------
COMPS6 = ["Heat commercial", "Investment cases", "Delivery and adoption", "Operations", "Regulation and customers", "Building a team"]
cands = [
    dict(full_name="Rachel Hartley", role_title="Commercial Director, Heat", company="Thamesline Heat", location="London", package="£142k + 20%", notice="3 months", scores=[5, 5, 4, 4, 5, 4],
         details={"rank": 1, "why": ["Built a heat business from two schemes to fourteen", "Leads adoption and heat supply negotiations with national housebuilders", "Took three acquisitions through investment committee"],
                  "rec_why": "Has done this job already: grew a heat portfolio from two schemes to fourteen, and took three acquisitions through investment committee. Our first choice.",
                  "cv": {"summary": "Chartered engineer turned commercial leader. Joined Thamesline when it owned two schemes and built the origination, bid and adoption function that grew it to fourteen. Leads negotiations with national housebuilders and presents investment cases to the board.",
                         "jobs": [{"role": "Commercial Director, Heat", "org": "Thamesline Heat", "dates": "2021 to now", "note": "Origination, bids and acquisitions; team of 9"}, {"role": "Head of Business Development", "org": "Thamesline Heat", "dates": "2017 to 2021", "note": "First developer frameworks"}, {"role": "Senior Engineer, District Energy", "org": "Corrie Building Services", "dates": "2011 to 2017", "note": "Design and commissioning"}],
                         "quals": ["CEng", "MEI"], "edu": "MEng Mechanical Engineering, University of Bath"},
                  "move": "Wants to build a heat business inside a utility that can fund it properly."}),
    dict(full_name="Imran Chaudhry", role_title="Director of District Energy", company="Northgate District Energy", location="London", package="£150k + 25%", notice="6 months", scores=[4, 5, 4, 5, 4, 4],
         details={"rank": 2, "why": ["Runs 22 operational networks with 30,000 customers", "Ofgem authorisation programme lead", "Strong on performance: cut heat losses by a fifth"],
                  "rec_why": "The strongest operator on the shortlist. Runs 22 networks, led Ofgem readiness and cut heat losses by a fifth. Six months’ notice is the catch.",
                  "cv": {"summary": "Operations-led heat network director responsible for 22 operational networks. Led the business’s Ofgem authorisation and consumer protection programme and a performance plan that cut heat losses by a fifth across the portfolio.",
                         "jobs": [{"role": "Director of District Energy", "org": "Northgate District Energy", "dates": "2020 to now", "note": "22 networks; P&L of £38m"}, {"role": "Head of Heat Operations", "org": "Vantage Energy Services", "dates": "2014 to 2020", "note": "O&M contracts for third-party networks"}],
                         "quals": ["CEng", "CIBSE CP1"], "edu": "BEng Building Services Engineering, Loughborough"},
                  "move": "Wants more say over investment and growth, not only operations."}),
    dict(full_name="Sophie Mercer", role_title="Director, Heat Investments", company="Granite Infrastructure Partners", location="London", package="£145k + 30%", notice="3 months", scores=[4, 5, 3, 3, 4, 4],
         details={"rank": 3, "why": ["Led £400m of heat network investments", "Board seats on two heat platforms", "Moving from investor to operator"],
                  "rec_why": "The investor’s view: led £400m of heat network deals and sits on two platform boards. Lighter on delivery, which the team around her would cover.",
                  "cv": {"summary": "Infrastructure investor who has led £400m of heat network acquisitions and platform investments, and sits on the boards of two heat platforms. Wants to move into an operating role with a utility.",
                         "jobs": [{"role": "Director, Heat Investments", "org": "Granite Infrastructure Partners", "dates": "2019 to now", "note": "Origination and asset management"}, {"role": "Associate Director, Energy", "org": "Halden Advisory", "dates": "2014 to 2019", "note": "Transaction advisory on heat and networks"}],
                         "quals": ["CFA"], "edu": "BSc Economics, University of Warwick"},
                  "move": "Wants to run the business she has been investing in."}),
    dict(full_name="Owen Fletcher", role_title="Head of Heat Origination", company="Calder Heat Networks", location="Surrey", package="£128k + 15%", notice="3 months", scores=[5, 4, 3, 3, 3, 3], details={"rank": 0, "why": ["Strong developer relationships in the South East", "Wins schemes; less exposure to operations"], "cv": {"summary": "Origination lead with strong housebuilder relationships across London and the South East.", "jobs": [{"role": "Head of Heat Origination", "org": "Calder Heat Networks", "dates": "2020 to now", "note": ""}], "quals": [], "edu": ""}}),
    dict(full_name="Natalie Sinclair", role_title="Head of New Utilities", company="Meridian Multi-Utility", location="Reading", package="£125k + 20%", notice="1 month", scores=[4, 3, 4, 3, 4, 4], details={"rank": 0, "why": ["Multi-utility background, added heat to an IDNO offer", "Quick to start"], "cv": {"summary": "Multi-utility leader who added communal heat to an IDNO’s developer offer.", "jobs": [{"role": "Head of New Utilities", "org": "Meridian Multi-Utility", "dates": "2021 to now", "note": ""}], "quals": [], "edu": ""}}),
    dict(full_name="Will Thorne", role_title="Operations Director", company="Brightwater ESCo", location="Hertfordshire", package="£118k + 15%", notice="3 months", scores=[3, 3, 4, 5, 4, 3], details={"rank": 0, "why": ["Deep O&M and commissioning experience", "Would need support on the commercial side"], "cv": {"summary": "Operations director at an energy services company with deep commissioning and O&M experience.", "jobs": [{"role": "Operations Director", "org": "Brightwater ESCo", "dates": "2019 to now", "note": ""}], "quals": [], "edu": ""}}),
]
shortlist_names = {c["full_name"]: c for c in cands}

profiles = []
used = set()
def name():
    while True:
        n = random.choice(FIRST) + " " + random.choice(LAST)
        if n not in used and n not in shortlist_names:
            used.add(n); return n

# Shortlisted people first, at their companies
area_of = {co: a for a, cos in AREAS.items() for co in cos}
for i, c in enumerate(cands):
    profiles.append(dict(area=area_of[c["company"]], full_name=c["full_name"], role_title=c["role_title"], company=c["company"], location=c["location"], fit="strong" if i < 3 else "call", stage="recommended" if i < 3 else "presented"))
# Everyone else
pool = []
for a, n in COUNTS.items():
    have = sum(1 for p in profiles if p["area"] == a)
    for _ in range(n - have):
        pool.append(a)
random.shuffle(pool)
# 112 people: 6 presented above, 4 more assessed, 22 more spoken to, 30 approached, rest mapped
stages = ["assessed"] * 4 + ["spoken"] * 22 + ["approached"] * 30
for i, a in enumerate(pool):
    st = stages[i] if i < len(stages) else "mapped"
    fit = random.choices(["strong", "call", "step", "adj", "notfit"], [2, 4, 3, 3, 1] if st != "mapped" else [1, 3, 3, 3, 2])[0]
    profiles.append(dict(area=a, full_name=name(), role_title=random.choice(TITLES[a]), company=random.choice(AREAS[a]), location=random.choice(LOCS), fit=fit, stage=st))

N = len(profiles)
spoken = sum(1 for p in profiles if p["stage"] in ("spoken", "assessed", "presented", "recommended"))
market = {
    "sub": "Who is out there, where they are and what the market pays. Updated as the search moves.",
    "headline": f"{N} people mapped. Six presented from {spoken} conversations.",
    "where_take": "Heat network operators gave us four of the six.",
    "origin": "The strongest people sit in heat network owners and operators. Investors and multi-utilities add a different route in: stronger on deals and on the multi-utility offer, lighter on running networks.",
    "reasons_title": "Why 29 people ruled themselves out, or we did",
    "reasons": [{"k": "Not looking to move", "n": 9}, {"k": "Package below expectations", "n": 7}, {"k": "Wanted an established heat business", "n": 6}, {"k": "Notice period too long", "n": 4}, {"k": "Not the right fit after our call", "n": 3}],
    "pay": {
        "take": "Median £138k. Your £130k to £150k band sits in the middle.",
        "stats": [{"k": "Median base", "v": "£138k", "d": f"across {spoken} conversations"}, {"k": "Range", "v": "£105k to £175k", "d": "lowest to highest base"}, {"k": "Typical bonus", "v": "20%", "d": "most between 15% and 30%"}, {"k": "Above the budget", "v": "6 of 32", "d": "earn more than £150k base"}],
        "rows": [{"k": "Heat network operators", "n": 12, "lo": 118, "med": 142, "hi": 175}, {"k": "Multi-utilities and IDNOs", "n": 7, "lo": 112, "med": 132, "hi": 158}, {"k": "Energy services and O&M", "n": 6, "lo": 105, "med": 124, "hi": 146}, {"k": "Investors and advisers", "n": 5, "lo": 130, "med": 150, "hi": 172}, {"k": "Developers", "n": 2, "lo": 110, "med": 120, "hi": 130}],
        "budget_lo": 130, "budget_hi": 150, "scale_lo": 100, "scale_hi": 180,
        "notice": [{"k": "1 month", "pct": 12}, {"k": "3 months", "pct": 63}, {"k": "6 months", "pct": 25}],
        "note": "Your band covers most of the operators and multi-utility leaders we spoke to. Investors and the most senior operators sit at the top of it or above. A strong long-term incentive would matter more to them than a few thousand on base.",
    },
    "brand": {
        "take": "64% knew Aurora. A new heat business with real backing is the pull.",
        "aware_pct": 64, "aware_note": "21 of the 32 people we spoke to had heard of Aurora, mostly through its electricity networks. Few knew it was moving into heat.",
        "senti": {"pos": 15, "neu": 12, "neg": 5},
        "themes": [{"k": "Building a heat business from day one", "n": 14, "tone": "pos"}, {"k": "Backed by a serious investor", "n": 11, "tone": "pos"}, {"k": "Known for electricity, not heat", "n": 10, "tone": "neu"}, {"k": "Is the commitment to heat long-term?", "n": 6, "tone": "neg"}, {"k": "Multi-utility offer to developers", "n": 6, "tone": "pos"}, {"k": "Size of the team to start", "n": 4, "tone": "neg"}],
        "quotes": [{"t": "Starting a heat business with a utility behind it is rare. That is the attraction.", "who": "Commercial director, heat operator", "tone": "pos"}, {"t": "I know Aurora for connections. I had no idea they were doing heat.", "who": "Head of origination, multi-utility", "tone": "neu"}, {"t": "I would want to know how much capital is behind it before I moved.", "who": "Director, heat investments", "tone": "neg"}],
        "suggest": ["Lead with building a heat business from day one, backed by Aurora’s investor.", "Be clear about the capital committed and the first-year plan. It answers the most common worry.", "Tell the multi-utility story: heat alongside power is something operators can’t offer developers."],
    },
}

shortlist = {
    "headline": "",
    "sub": "Three routes to the same brief: a heat business builder, an operator and an investor.",
    "comps": COMPS6, "target": [4, 4, 3, 3, 4, 4],
    "target_pkg": "£130k–£150k + 25%", "target_notice": "3 months ideal",
    "scored": "Every candidate had a structured interview with us, scored against the scorecard agreed at the briefing. Scores are our view from those conversations; they need your interviews before a final judgement.",
    "other": "Natalie Sinclair scores lower on commercial but has added heat to a multi-utility offer, and is on a month’s notice. Worth a conversation if speed matters.",
    "next": [{"t": "Shortlist review", "d": "together in Aurora’s London office, w/c 14 December"}, {"t": "Your decisions", "d": "mark each candidate Interview, Hold or Not for us here"}, {"t": "Stage 1 interviews", "d": "in London with Jamie and Gina, w/c 4 January"}, {"t": "Stage 2 and final", "d": "investment case with Nairn, then Simon"}],
}

room = {
    "stages": ["Identify", "Attract", "Assess", "Appoint"],
    "kicker": "Commercial · London · Started 16 Nov",
    "next": "Shortlist review this week · Stage 1 interviews w/c 4 Jan",
    "tiles": {
        "brief": {"chip": "Agreed 10 Nov", "foot": "£130k to £150k + 25% · Reports to Jamie McAinsh"},
        "process": {"chip": "Week 5 of 10 · on track", "foot": "Next: shortlist review w/c 14 Dec"},
        "market": {"chip": "Updated 11 Dec", "foot": f"{N} mapped · {spoken} spoken to · 6 presented"},
        "shortlist": {"chip": "6 presented", "foot": "Review w/c 14 Dec"},
        "candidate": {"chip": "Live", "foot": "Went out with approaches"},
        "interviews": {"chip": "From 4 Jan", "foot": "Stage 1 in London with Jamie and Gina"},
    },
}

pages = {"room": room, "brief": brief, "process": process, "market": market, "shortlist": shortlist}

actions = [
    ("Share the previous applicants list", "Gina Littlecott", "Done", "client", None),
    ("Confirm the off-limits companies", "Jamie McAinsh", "Done", "client", None),
    ("Book the shortlist review", "Gina Littlecott", "Done", "client", None),
    ("Confirm Stage 1 interview dates", "Gina Littlecott", "Open", "client", "2026-12-18"),
    ("Send the sample scheme for the Stage 2 case", "Jamie McAinsh", "Open", "client", "2026-12-22"),
    ("Map the market", "Sonder & Metric", "Done", "us", None),
    ("Candidate role page live", "Sonder & Metric", "Done", "us", None),
    ("Scored interviews and shortlist", "Sonder & Metric", "Done", "us", None),
    ("References on the top three", "Sonder & Metric", "In progress", "us", "2026-12-18"),
]

def q(v):
    return "$q$" + v + "$q$"

sql = []
sql.append(f"""insert into clients (id, name, owner_name, offices, brand_primary, brand_accent, logo_path, is_demo)
values ('{CLIENT_ID}', 'Aurora Utilities', 'I Squared Capital', 'London', '#002552', '#2CD4C0', {q(IMG + '2026/08/aurora-main-logo-5.svg')}, true)
on conflict (id) do update set name=excluded.name, owner_name=excluded.owner_name, offices=excluded.offices, brand_primary=excluded.brand_primary, brand_accent=excluded.brand_accent, logo_path=excluded.logo_path, is_demo=true;""")
access = {"brief": True, "process": True, "market": True, "shortlist": True, "agreement": False, "candidate": False, "interviews": False}
sql.append(f"""insert into searches (id, client_id, title, department, location, status, stage, started_on, pages, page_access)
values ('{SEARCH_ID}', '{CLIENT_ID}', 'Head of Heat Networks', 'Commercial', 'London', 'live', 2, '2026-11-16', {q(json.dumps(pages, ensure_ascii=False))}::jsonb, {q(json.dumps(access))}::jsonb)
on conflict (id) do update set title=excluded.title, department=excluded.department, location=excluded.location, stage=excluded.stage, started_on=excluded.started_on, pages=excluded.pages, page_access=excluded.page_access, updated_at=now();""")
sql.append(f"delete from search_profiles where search_id='{SEARCH_ID}'; delete from search_actions where search_id='{SEARCH_ID}'; delete from search_candidates where search_id='{SEARCH_ID}';")
vals = ",\n".join(f"('{SEARCH_ID}', {q(p['area'])}, {q(p['full_name'])}, {q(p['role_title'])}, {q(p['company'])}, {q(p['location'])}, '{p['fit']}', '{p['stage']}')" for p in profiles)
sql.append(f"insert into search_profiles (search_id, area, full_name, role_title, company, location, fit, stage) values\n{vals};")
vals = ",\n".join(f"('{SEARCH_ID}', {q(a)}, {q(o)}, '{s}', {i}, '{side}', {('date ' + q(d)) if d else 'null'}, {('now()' if s == 'Done' else 'null')}, {(q(o) if s == 'Done' and side == 'client' else 'null')})" for i, (a, o, s, side, d) in enumerate(actions))
sql.append(f"insert into search_actions (search_id, action, owner, status, sort, side, due_on, done_at, done_name) values\n{vals};")
vals = ",\n".join(f"('{SEARCH_ID}', {q(c['full_name'])}, {q(c['role_title'])}, {q(c['company'])}, {q(c['location'])}, {q(c['package'])}, {q(c['notice'])}, {q(json.dumps(c['scores']))}::jsonb, {q(json.dumps(c['details'], ensure_ascii=False))}::jsonb, 'presented', {i}, {q((c['details'].get('move') or ''))})" for i, c in enumerate(cands))
sql.append(f"insert into search_candidates (search_id, full_name, role_title, company, location, package, notice, scores, details, status, sort, why_move) values\n{vals};")
open("/home/claude/demo/aurora.sql", "w").write("\n".join(sql))
print(N, "profiles;", spoken, "spoken+;", len(open("/home/claude/demo/aurora.sql").read()), "bytes")

# Compact form for sending
A = list(AREAS.keys())
rows = [[A.index(p["area"]), p["full_name"], p["role_title"], p["company"], p["location"], p["fit"], p["stage"]] for p in profiles]
open("/home/claude/demo/profiles.json", "w").write(json.dumps(rows, ensure_ascii=False, separators=(",", ":")))
open("/home/claude/demo/areas.json", "w").write(json.dumps(A))
