"""The demo account's Head of Heat Networks room, written with placeholders so it takes on whichever prospect is loaded.

Placeholders (filled at render time from the demo client row, see demoMap in search-rooms/app.js):
  {client} full company name, {short} short name, {office} office location
  {hm} {hm_first} {hm_title} {hm_photo}   hiring manager
  {people} ...                           head of people / HR
  {cfo} ...  {ceo} ...                   finance lead and chief executive
Prints SQL that rewrites the demo search's pages and actions.
"""
import json, importlib.util, sys
spec = importlib.util.spec_from_file_location("a", __file__.replace("demo.py", "aurora.py"))
a = importlib.util.module_from_spec(spec); spec.loader.exec_module(a)

P = json.loads(json.dumps(a.pages, ensure_ascii=False))
B = P["brief"]
B["why"] = [
    "{short} already builds and owns utility networks for developers. Heat is the next utility in its offer, and Ofgem regulation of heat networks makes it a market where a well-run, well-capitalised owner can stand out.",
    "This is a new business line, not an inherited one. The person writes the heat business plan, wins the first schemes and acquisitions, and builds the team that delivers and runs them, inside {short}’s existing commercial, delivery and operations functions.",
]
# Our own summary of the role, so no prospect's real job description is ever shown to another
B["jd"] = {"title": "Job description", "meta": "Summary agreed at the briefing", "path": "",
    "facts": [{"k": "Department", "v": "Commercial"}, {"k": "Reports to", "v": "{hm_title}"}, {"k": "Location", "v": "{office}, hybrid"}],
    "sections": [
        {"h": "The role", "p": "Leads {short}’s move into UK heat networks: owns the heat business plan, wins and acquires schemes, and takes them from investment approval through delivery, adoption and long-term operation, balancing returns with safe, reliable heat and fair outcomes for customers.", "li": []},
        {"h": "Growth and investment", "p": "", "li": ["Owns the heat business plan, pipeline and routes to market with developers and housebuilders.", "Leads bids and negotiates development, adoption and heat supply agreements.", "Builds and tests investment cases, and leads acquisitions through due diligence and approval.", "Owns the heat budget and forecasts with Finance."]},
        {"h": "Delivery and operations", "p": "", "li": ["Sets adoption criteria and oversees design assurance, construction and commissioning.", "Manages operations and maintenance partners, and tracks availability, heat losses, carbon and whole-life cost.", "Sets safety and environmental standards for partners and holds them to them."]},
        {"h": "Regulation and customers", "p": "", "li": ["Meets Ofgem authorisation, registration and reporting requirements with Regulation and Legal.", "Keeps tariffs fair and transparent, with accurate billing and support for customers in vulnerable circumstances."]},
        {"h": "Leadership", "p": "", "li": ["Builds the heat team and fits it into {short}’s existing functions.", "Reports to the executive team and Board on pipeline, capital, performance and risk."]},
        {"h": "Experience", "p": "", "li": ["Senior leadership in UK district or communal heat networks.", "A record of building a pipeline and negotiating complex contracts.", "Investment cases, budgets and reporting to senior decision-makers.", "Practical knowledge of heat network design, commissioning and operation, and of Ofgem’s framework.", "Multi-utility or energy services experience is a plus."]},
    ]}
B["facts"][0]["v"] = "{hm} - {hm_title}"
B["facts"][2]["v"] = "{office}, hybrid"
B["people"] = [
    {"n": "{hm}", "r": "{hm_title}", "team": "panel", "photo": "{hm_photo}", "stages": ["Shortlist review", "Stage 1", "Stage 2"]},
    {"n": "{people}", "r": "{people_title}", "team": "panel", "photo": "{people_photo}", "stages": ["Shortlist review", "Stage 1"], "note": "Runs the process with {hm_first}."},
    {"n": "{cfo}", "r": "{cfo_title}", "team": "panel", "photo": "{cfo_photo}", "stages": ["Stage 2"]},
    {"n": "{ceo}", "r": "{ceo_title}", "team": "panel", "photo": "{ceo_photo}", "stages": ["Final"]},
    {"n": "Josh Foulkes", "r": "Sonder & Metric · leads the search", "team": "sm"},
    {"n": "Sarah Foulkes", "r": "Sonder & Metric · research and candidate care", "team": "sm"},
]
M = P["market"]
M["brand"]["aware_note"] = "21 of the 32 people we spoke to had heard of {short}, mostly through its existing networks. Few knew it was moving into heat."
M["brand"]["themes"][2]["k"] = "Known for other utilities, not heat"
M["brand"]["quotes"][1]["t"] = "I know {short} for its networks. I had no idea they were doing heat."
M["brand"]["take"] = "64% knew {short}. A new heat business with real backing is the pull."
M["brand"]["suggest"][0] = "Lead with building a heat business from day one, with {short}’s backing."
P["room"]["kicker"] = "Commercial · {office} · Started 16 Nov"

s = json.dumps(P, ensure_ascii=False)
for old, new in [("Aurora Utilities’", "{client}’s"), ("Aurora’s London office", "{short}’s {office} office"), ("Aurora’s", "{short}’s"), ("Aurora", "{short}"),
                 ("Jamie McAinsh", "{hm}"), ("Gina Littlecott", "{people}"), ("Nairn Black", "{cfo}"), ("Simon Reilly", "{ceo}"),
                 ("Jamie", "{hm_first}"), ("Gina", "{people_first}"), ("Nairn", "{cfo_first}"), ("Simon", "{ceo_first}"),
                 ("\"where\": \"London\"", "\"where\": \"{office}\""), ("in London with", "in {office} with")]:
    s = s.replace(old, new)
P = json.loads(s)
left = [w for w in ("Aurora", "Jamie", "Gina", "Nairn", "Simon", "McAinsh") if w in s]
assert not left, left

def q(v): return "$q$" + v + "$q$"
SID = a.SEARCH_ID
out = [f"update searches set pages = {q(json.dumps(P, ensure_ascii=False))}::jsonb, location = 'London' where id = '{SID}';"]
owners = {"Gina Littlecott": "{people}", "Jamie McAinsh": "{hm}"}
for old, new in owners.items():
    out.append(f"update search_actions set owner = {q(new)}, done_name = case when done_name is not null then {q(new)} end where search_id = '{SID}' and owner = {q(old)};")
open("/tmp/demo.sql", "w").write("\n".join(out))
print(len("\n".join(out)), "bytes")
