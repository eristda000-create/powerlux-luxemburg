"""Real Chromium tests of the enhancement on a small structural fixture.
The fixture models the inspected September hub selectors and navigation handlers.
It is not the live site and does not simulate backend, map, or video availability.
"""
import importlib.util
import json
import pathlib
import shutil
import tempfile
import unittest
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
CSS = (ROOT / 'refresh/plx-refresh-v1.css').read_text()
JS = (ROOT / 'refresh/plx-refresh-v1.js').read_text()
S = importlib.util.spec_from_file_location('apply_refresh', ROOT / 'refresh/apply.py')
A = importlib.util.module_from_spec(S); S.loader.exec_module(A)
KEYS = ['home','radar','news','events','results','rankings','clubs','benefits','talents','notes','partner','programs','management','myplx','extra']
ORDER = ['home','radar','talents','clubs','events','results','rankings','news','notes','benefits','programs','partner','management','myplx','extra']
BASE = '''*{box-sizing:border-box}html,body{margin:0;color:#e8faff;background:#03090d;font:16px Arial,sans-serif}#hub{position:relative;height:100dvh;overflow:hidden}.globe-stage{position:fixed;inset:0}#globe{position:absolute;inset:0}#globe canvas{width:100%;height:100%}.hub-shell{position:relative;display:grid;height:100dvh;grid-template-columns:270px 1fr;grid-template-rows:88px 1fr 52px}.hub-header{grid-column:1/-1;display:flex;align-items:center;padding:0 30px;background:#06131b}.hub-header .logo{width:250px;height:40px}.header-right{margin-left:auto}.side-menu{display:flex;flex-direction:column;overflow:auto;background:#06131b}.nav-btn{width:100%;height:39px;background:transparent;color:#aab8bf;border:0;text-align:left}.nav-index{display:inline-block;width:28px}.content{overflow-y:auto;min-width:0;padding:40px}.panel{display:none;max-width:1040px}.panel.active{display:block}.hero-title{font-size:clamp(62px,7vw,126px);margin-top:24px;line-height:.82;max-width:770px}.hero-title span{display:block;color:#18c7ff}.hero-actions{display:flex;gap:10px}.action{min-height:58px;min-width:160px;color:white;background:#093244;border:1px solid cyan}.action.primary{min-width:260px}.sport-tabs{display:flex;max-width:820px}.sport-tab{flex:1;background:#051017;color:white;border:0}.cards,.partner-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.hub-footer{grid-column:1/-1}.mobile-nav,.mobile-menu-btn{display:none}.plx-radar-mount{min-height:180px;background:#0a1c24}.plx-business-panel{min-height:180px}.music-dock{position:fixed;right:22px;bottom:67px}#briefing{position:fixed;inset:0;background:#03090d;z-index:1000}#briefing.exit{visibility:hidden}.brief-shell{padding:24px}.brief-title{font-size:100px}@media(max-width:900px){.hub-shell{grid-template-columns:1fr;grid-template-rows:74px 1fr 66px}.header-right{display:none}.mobile-menu-btn{display:block}.side-menu{position:fixed;z-index:100;top:74px;bottom:66px;left:0;width:320px;transform:translateX(-105%)}.side-menu.open{transform:none}.content{padding:30px 22px 90px}.hero-title{font-size:clamp(60px,16vw,94px);margin-top:21vh}.sport-tabs{overflow-x:auto}.sport-tab{min-width:125px}.hub-footer{display:none}.mobile-nav{position:fixed;display:grid;grid-template-columns:repeat(5,1fr);height:66px;left:0;right:0;bottom:0;background:#07141a}.music-dock{bottom:74px}}@media(max-width:560px){.hero-actions{display:grid}.action{width:100%}.hero-title{margin-top:25vh}}'''
HANDLERS = '''window.originalNodes={nav:Array.from(document.querySelectorAll('#sideMenu button')),globe:document.querySelector('#globe'),radar:document.querySelector('[data-plx-radar-v2=home]'),book:document.querySelector('[data-plx-playbook]'),business:document.querySelector('.plx-business-panel')};function openPanel(k){document.querySelectorAll('.panel').forEach(p=>p.classList.toggle('active',p.id==='panel-'+k));document.querySelectorAll('.nav-btn').forEach(b=>b.classList.toggle('active',b.dataset.panel===k));document.querySelectorAll('.mnav[data-go]').forEach(b=>b.classList.toggle('active',b.dataset.go===k));document.getElementById('content').scrollTop=0;document.getElementById('sideMenu').classList.remove('open')}document.querySelectorAll('.nav-btn').forEach(b=>b.addEventListener('click',()=>openPanel(b.dataset.panel)));document.querySelectorAll('.goto,.mnav[data-go]').forEach(b=>b.addEventListener('click',()=>openPanel(b.dataset.go)));for(const id of ['menuToggle','mobileMore'])document.getElementById(id).addEventListener('click',()=>document.getElementById('sideMenu').classList.toggle('open'));document.getElementById('enterHub').addEventListener('click',()=>{document.getElementById('briefing').classList.add('exit');document.getElementById('hub').setAttribute('aria-hidden','false')});'''

def fixture():
    buttons = ''.join(f'<button class="nav-btn{" active" if k=="home" else ""}" data-panel="{k}"><span class="nav-index">{i:02}</span>{k}</button>' for i,k in enumerate(KEYS,1))
    panels = ''.join(f'<div class="panel" id="panel-{k}"><h2 class="section-title">{k}</h2><div class="cards"><article class="card"><h3>Original module</h3></article></div></div>' for k in KEYS if k!='home')
    return f'''<!doctype html><html lang="de"><head><meta charset="utf-8"><style>{BASE}</style></head><body><section id="briefing" class="briefing"><div class="brief-shell"><h1 class="brief-title">POWERLUX NEWS FEED.</h1><p class="brief-summary">Original news.</p><button id="enterHub" class="action primary">Weiter zum Hub</button></div></section><main id="hub" aria-hidden="true"><div class="globe-stage"><div id="globe"><canvas></canvas></div></div><div class="hub-shell"><header class="hub-header"><img class="logo goto" data-go="home" role="button" tabindex="0" alt="PowerLux"><div class="header-right">PLX // LUXEMBOURG</div><button class="plx-header-account goto" data-go="myplx">My PLX</button><button id="menuToggle" class="mobile-menu-btn">Menu</button></header><aside id="sideMenu" class="side-menu"><div class="menu-label">SELECT MODULE</div>{buttons}<div class="side-foot">NETWORK</div></aside><section id="content" class="content"><div class="panel active" id="panel-home"><h1 class="hero-title">Der Hub fuer <span>Kraft &amp; Performance.</span></h1><p class="lead">Luxemburgs Sportnetzwerk.</p><div class="hero-actions"><button class="action primary goto" data-go="radar">POWERMAP</button><button class="action goto" data-go="myplx">MY PLX</button><button class="action goto" data-go="rankings">Rankings</button></div><section class="plx-business-panel"><h2 class="section-title">Sichtbarkeit, Aktivierung, Umsatz.</h2><button class="partner-btn">Original partner</button></section><div data-plx-playbook="true">Original playbook</div><div class="sport-tabs"><button class="sport-tab">Armwrestling</button><button class="sport-tab">Powerlifting</button><button class="sport-tab">Climbing</button></div><div class="plx-radar-mount" data-plx-radar-v2="home"><canvas></canvas><button id="original-scan">Scan</button></div></div>{panels}</section><footer class="hub-footer">PLX</footer></div><nav class="mobile-nav"><button class="mnav active" data-go="home">Home</button><button class="mnav" data-go="radar">PowerMap</button><button class="mnav" data-go="rankings">Rankings</button><button class="mnav" data-go="events">Events</button><button class="mnav" id="mobileMore">Mehr</button></nav><div class="music-dock">Music</div></main><script>{HANDLERS}</script></body></html>'''

class ApplyTests(unittest.TestCase):
    def test_apply_and_idempotence(self):
        with tempfile.TemporaryDirectory() as d:
            p=pathlib.Path(d)/'index.html'; original=fixture().encode();p.write_bytes(original)
            self.assertTrue(A.run(d)['changed_html']);self.assertEqual(p.read_bytes(),original)
            A.run(d,True);updated=p.read_bytes();self.assertEqual(updated.replace(A.BLOCK,b''),original)
            self.assertFalse(A.run(d,True)['changed_html']);self.assertEqual(p.read_bytes(),updated)
            for f in A.FILES:self.assertEqual((pathlib.Path(d)/f).read_bytes(),(ROOT/'refresh'/f).read_bytes())
    def test_loader_rejected(self):
        with tempfile.TemporaryDirectory() as d:
            p=pathlib.Path(d)/'index.html';p.write_text('<html><head></head><body>Loader</body></html>')
            with self.assertRaises(ValueError):A.run(d,True)
            self.assertEqual(len(list(pathlib.Path(d).iterdir())),1)
    def test_asset_collision_rejected(self):
        with tempfile.TemporaryDirectory() as d:
            p=pathlib.Path(d)/'index.html';p.write_text(fixture()); (pathlib.Path(d)/A.FILES[0]).write_text('original')
            with self.assertRaises(ValueError):A.run(d,True)
            self.assertNotIn(A.BLOCK,p.read_bytes())
    def test_duplicate_panel_rejected(self):
        with tempfile.TemporaryDirectory() as d:
            p=pathlib.Path(d)/'index.html';p.write_text(fixture().replace('</body>','<div class="panel" id="panel-radar"></div></body>'))
            with self.assertRaises(ValueError):A.run(d,True)

class BrowserTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pw=sync_playwright().start();cls.browser=cls.pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
    @classmethod
    def tearDownClass(cls):cls.browser.close();cls.pw.stop()
    def page(self,w=1440,h=900,html=None):
        p=self.browser.new_page(viewport={'width':w,'height':h});self.addCleanup(p.close)
        self.errors=[];p.on('pageerror',lambda e:self.errors.append(str(e)))
        p.set_content(html or fixture());p.add_style_tag(content=CSS);p.add_script_tag(content=JS)
        return p
    def test_nodes_preserved_and_order(self):
        p=self.page();self.assertTrue(p.locator('#hub').evaluate("el=>el.classList.contains('plx-refresh-v1')"))
        self.assertEqual(p.locator('#sideMenu button[data-panel]').evaluate_all('(bs)=>bs.map(b=>b.dataset.panel)'),ORDER)
        self.assertEqual(p.locator('#sideMenu [data-plx-refresh-group]').count(),6)
        self.assertTrue(p.evaluate("originalNodes.nav.every(n=>n===document.querySelector('[data-panel='+n.dataset.panel+']')) && originalNodes.globe===document.getElementById('globe') && originalNodes.radar===document.querySelector('[data-plx-radar-v2=home]') && originalNodes.book===document.querySelector('[data-plx-playbook]') && originalNodes.business===document.querySelector('#panel-home').lastElementChild"))
        self.assertEqual(self.errors,[])
    def test_original_navigation_and_active_state(self):
        p=self.page();p.locator('#enterHub').click();p.locator('#sideMenu [data-panel=radar]').click()
        self.assertTrue(p.locator('#panel-radar').is_visible());self.assertEqual(p.locator('#sideMenu [data-panel=radar]').get_attribute('aria-current'),'page')
        self.assertEqual(p.locator('#sideMenu [data-panel=home]').get_attribute('aria-current'),None)
        p.locator('.hub-header .logo').focus();p.keyboard.press('Enter');self.assertTrue(p.locator('#panel-home').is_visible());self.assertEqual(self.errors,[])
    def test_mobile_menu_focus_and_escape(self):
        p=self.page(390,844);p.locator('#enterHub').click();self.assertTrue(p.locator('#sideMenu').evaluate('el=>el.inert'))
        p.locator('#menuToggle').click();self.assertEqual(p.locator('#menuToggle').get_attribute('aria-expanded'),'true')
        self.assertFalse(p.locator('#sideMenu').evaluate('el=>el.inert'));p.locator('#sideMenu [data-panel=events]').click()
        p.wait_for_function("document.activeElement===document.querySelector('#panel-events h2')")
        self.assertEqual(p.locator('#menuToggle').get_attribute('aria-expanded'),'false');p.locator('#mobileMore').click();p.keyboard.press('Escape')
        self.assertEqual(p.locator('#mobileMore').get_attribute('aria-expanded'),'false');self.assertTrue(p.locator('#mobileMore').evaluate('el=>document.activeElement===el'));self.assertEqual(self.errors,[])
    def test_repeated_load_and_language(self):
        p=self.page();p.add_script_tag(content=JS);self.assertEqual(p.locator('[data-plx-refresh-group]').count(),6)
        p.evaluate("document.documentElement.lang='fr'");p.wait_for_function("document.querySelector('[data-plx-refresh-group]').textContent==='D\u00e9couvrir'")
        self.assertEqual(p.locator('[data-plx-refresh-group]').count(),6);self.assertEqual(self.errors,[])
    def test_missing_contract_has_no_mutation(self):
        p=self.page(html=fixture().replace('id="globe"','id="missing-globe"'));self.assertEqual(p.locator('[data-plx-refresh-group]').count(),0)
        self.assertFalse(p.locator('#hub').evaluate("el=>el.classList.contains('plx-refresh-v1')"));self.assertEqual(p.locator('#sideMenu button[data-panel]').evaluate_all('(bs)=>bs.map(b=>b.dataset.panel)'),KEYS);self.assertEqual(self.errors,[])
    def test_powertv_bridge_and_no_duplicate(self):
        p=self.page();link=p.locator('#sideMenu .plx-refresh-link');self.assertEqual(link.count(),1)
        self.assertEqual(link.get_attribute('href'),'https://powertv-network.netlify.app/#/');self.assertEqual(link.get_attribute('rel'),'noopener noreferrer')
        p.add_script_tag(content=JS);self.assertEqual(link.count(),1)
        p2=self.page(html=fixture().replace('<div class="side-foot">','<a href="https://powertv-network.netlify.app/">Existing PowerTV</a><div class="side-foot">'))
        self.assertEqual(p2.locator('#sideMenu .plx-refresh-link').count(),0)
    def test_exact_past_event_only(self):
        old='<article class="card"><p>16-20 September 2026</p><a href="https://pwf.lu/event/western-european-championships/">Source</a></article>'
        new='<article class="card"><p>16-20 September 2027</p><a href="https://pwf.lu/event/western-european-championships/">Source</a></article>'
        html=fixture().replace('<h2 class="section-title">events</h2><div class="cards">','<h2 class="section-title">events</h2><div class="cards">'+old+new)
        html=html.replace('window.originalNodes=', 'Date.now=()=>Date.parse("2026-12-18T20:00:00Z");window.originalNodes=')
        p=self.page(html=html);self.assertEqual(p.locator('[data-plx-date-past]').count(),1);self.assertEqual(p.locator('[data-plx-date-past]').text_content(),'Termin vergangen')
    def test_responsive_geometry(self):
        for w,h in [(360,640),(390,844),(768,1024),(844,390),(900,900),(1024,768),(1440,900),(1920,1080)]:
            with self.subTest(viewport=(w,h)):
                p=self.page(w,h);p.locator('#enterHub').click()
                g=p.evaluate('''()=>{const c=document.querySelector('#content'),h=document.querySelector('.hero-title'),r=h.getBoundingClientRect(),b=c.getBoundingClientRect();return {doc:document.documentElement.scrollWidth,win:innerWidth,content:c.clientWidth,scroll:c.scrollWidth,hero:r.width,available:b.width,globe:!!document.querySelector('#globe canvas'),current:!!document.querySelector('[data-panel=home][aria-current=page]')}}''')
                self.assertLessEqual(g['doc'],g['win']+1);self.assertLessEqual(g['scroll'],g['content']+1);self.assertLessEqual(g['hero'],g['available']);self.assertTrue(g['globe'] and g['current']);self.assertEqual(self.errors,[])

if __name__=='__main__':unittest.main(verbosity=2)
