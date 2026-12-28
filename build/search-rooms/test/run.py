import asyncio, sys, json, mimetypes, urllib.parse
from playwright.async_api import async_playwright
import os
HERE=os.path.dirname(os.path.abspath(__file__))
ROOT=os.path.abspath(os.path.join(HERE,'../../..'))
OUT=os.environ.get('OUT','/tmp')
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        errs=[]
        async def shoot(path, name, w=1440, pre='', click=None, h=900):
            pg=await b.new_page(viewport={'width':w,'height':h})
            pg.on('pageerror', lambda e: errs.append(f'{name}: {e}'))
            pg.on('console', lambda m: m.type=='error' and errs.append(f'{name} console: {m.text}'))
            async def handle(route):
                url=route.request.url
                if url.endswith('LEEP_FULL_WHITE_RGB.svg'):  # the shell cannot reach Leep's site: a stand-in of the same shape
                    await route.fulfill(body=open(os.path.join(HERE,'standin-logo.svg')).read(), content_type='image/svg+xml')
                elif 'supabase-js' in url:
                    await route.fulfill(body=pre+open(os.path.join(HERE,'mock.js')).read(), content_type='application/javascript')
                elif url.startswith('http://local/'):
                    rel=urllib.parse.unquote(url[len('http://local'):].split('?')[0].split('#')[0])
                    if rel.endswith('/'): rel+='index.html'
                    ct=mimetypes.guess_type(rel)[0] if rel.endswith(('.jpg','.png','.svg','.pdf')) else 'text/css' if rel.endswith('.css') else 'application/javascript' if rel.endswith('.js') else 'application/json' if rel.endswith('.json') else 'text/html'
                    await (route.fulfill(body=open(ROOT+rel,'rb').read(), content_type=ct) if os.path.exists(ROOT+rel) else route.fulfill(status=404, body=''))
                else:
                    await route.abort()
            await pg.route('**/*', handle)
            await pg.goto('http://local'+path)
            await pg.wait_for_timeout(700)
            for c in (click or []):
                try:
                    await pg.locator(c).first.click(timeout=3000); await pg.wait_for_timeout(500)
                except Exception as e: errs.append(f'{name} click {c}: {e}')
            await pg.screenshot(path=f'{OUT}/{name}.png', full_page=True)
            await pg.close()
        jobs=json.loads(open(sys.argv[1][1:]).read() if sys.argv[1].startswith('@') else sys.argv[1])  # @file for long jobs
        for j in jobs: await shoot(**j)
        print('\n'.join(errs) or 'no errors')
        await b.close()
asyncio.run(main())
