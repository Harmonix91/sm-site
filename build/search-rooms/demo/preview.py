import json, subprocess, sys, os
sys.path.insert(0, '/home/claude/demo')
import importlib.util
D = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('a', D + '/aurora.py'); a = importlib.util.module_from_spec(spec); spec.loader.exec_module(a)
spec = importlib.util.spec_from_file_location('d', D + '/demo.py'); d = importlib.util.module_from_spec(spec); spec.loader.exec_module(d)
client = dict(name='Aurora Utilities', owner_name='I Squared Capital', offices='London', brand_primary='#002552', brand_accent='#2CD4C0', brand_bg=None, logo_path=None, is_demo=True, demo_short='Aurora', demo_people=[{'k':'hm','n':'Jamie McAinsh','r':'Chief Commercial Officer'},{'k':'people','n':'Gina Littlecott','r':'Head of People'},{'k':'cfo','n':'Nairn Black','r':'Chief Financial Officer'},{'k':'ceo','n':'Simon Reilly','r':'Chief Executive Officer'}])
search = dict(title='Head of Heat Networks', department='Commercial', location='{office}', status='live', stage=2, started_on='2026-11-16', pages=d.P,
              page_access={"brief": True, "process": True, "market": True, "shortlist": True, "agreement": False, "candidate": False, "interviews": False})
cands = [dict(c, cv_path='/search-rooms/demo/cv/%s.pdf' % c['full_name'].lower().replace(' ', '-'), id='k%d' % i, sort=i, status='presented', why_move=c['details'].get('move'), created_at='2026-12-11T16:00:00Z') for i, c in enumerate(a.cands)]
profs = [dict(p, id='f%d' % i) for i, p in enumerate(a.profiles)]
acts = [dict(id='a%d' % i, action=x[0], owner={'Gina Littlecott':'{people}','Jamie McAinsh':'{hm}'}.get(x[1],x[1]), status=x[2], sort=i, side=x[3], due_on=x[4], done_name=({'Gina Littlecott':'{people}','Jamie McAinsh':'{hm}'}.get(x[1],x[1]) if x[2]=='Done' and x[3]=='client' else None)) for i, x in enumerate(a.actions)]
pre = """window.ISDEMO=1;window.AURORA=function(DB,SR,CL){
Object.assign(DB.clients[0], %s);
Object.assign(DB.searches[0], %s);
DB.searches=[DB.searches[0]];
DB.search_profiles=%s.map(x=>Object.assign({search_id:SR},x));
DB.search_candidates=%s.map(x=>Object.assign({search_id:SR},x));
DB.search_actions=%s.map(x=>Object.assign({search_id:SR},x));
DB.searches[0].created_at='2026-11-16T09:00:00Z';DB.searches.push({id:'s3',client_id:CL,title:'Regulation Director',department:'Regulation',location:'London',status:'live',stage:0,pages:{room:{tiles:{room:{image:'/search-rooms/img/market.jpg'}}}},page_access:{},created_at:'2026-12-07T09:00:00Z'},{id:'s4',client_id:CL,title:'Head of Finance',department:'Finance',location:'London',status:'live',stage:1,pages:{room:{tiles:{room:{image:'/search-rooms/img/candidate.jpg'}}}},page_access:{},created_at:'2026-11-30T09:00:00Z'});DB.demo_profiles=[{id:'dp1',name:'Aurora Utilities',short_name:'Aurora',brand_primary:'#002552',people:[{k:'hm',n:'Jamie McAinsh'},{k:'people',n:'Gina Littlecott'}]},{id:'dp2',name:'Octopus Energy',brand_primary:'#5840FF',people:[]}];DB.decisions=[];DB.comments=[];DB.search_updates=[];DB.search_salaries=[];DB.brief_confirmations=[];DB.client_contacts=[{id:'p9',client_id:CL,user_id:'u3',full_name:'Demo login',role:'admin',has_access:true,sort:0},];DB.search_members=[];
};""" % (json.dumps(client), json.dumps(search, ensure_ascii=False), json.dumps(profs), json.dumps(cands, ensure_ascii=False), json.dumps(acts))
pre += os.environ.get('PRE', '')
pages = sys.argv[1:] or ['', 'brief', 'process', 'market', 'shortlist']
jobs = [dict(path='/search-rooms/role/shortlist/?id=s1', name='au_cv', pre=pre, click=['[data-open]', '[data-doc=cv]'], h=1000)] if os.environ.get('CV') else [dict(path='/search-rooms/admin/#c=c1', name='au_admin', pre=pre + "window.DASH=1;")] if os.environ.get('ADMIN') else [dict(path='/search-rooms/client/', name='au_client', pre=pre)] if os.environ.get('CLIENT') else [dict(path='/search-rooms/role/%s?id=s1' % ((p + '/') if p else ''), name='au_' + (p or 'room'), pre=pre) for p in pages]
open('/tmp/jobs.json','w').write(json.dumps(jobs)); subprocess.run(['python3', 'build/search-rooms/test/run.py', '@/tmp/jobs.json'], env=dict(os.environ, OUT='/tmp/t'))
