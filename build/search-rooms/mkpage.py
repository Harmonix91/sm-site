import sys,os
HEAD='''<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>{title} | Sonder &amp; Metric</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' fill='%230F4A5E'/%3E%3Ctext x='32' y='46' font-family='Poppins,Helvetica,Arial,sans-serif' font-size='42' font-weight='600' fill='%23FFFFFF' text-anchor='middle'%3E%26amp;%3C/text%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700&display=swap">
<link rel="stylesheet" href="/search-rooms/app.css?v={v}">
{room}
</head>
<body>
<main class="page" id="main"><p class="loading">Loading…</p></main>
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js"></script>
<script src="/search-rooms/portal.js?v={v}"></script>
<script src="/search-rooms/app.js?v={v}"></script>
<script>
{script}
</script>
</body>
</html>
'''
def make(out,title,script_path):
    s=open(script_path).read()
    os.makedirs(os.path.dirname(out),exist_ok=True)
    import time; open(out,'w').write(HEAD.replace('{room}\n','<link rel="stylesheet" href="/search-rooms/room.css?v={v}">\n' if '/role/' in out else '').replace('{title}',title).replace('{v}',time.strftime('%Y%m%d%H%M')).replace('{script}',s))
if __name__=='__main__':
    make(sys.argv[1],sys.argv[2],sys.argv[3])
