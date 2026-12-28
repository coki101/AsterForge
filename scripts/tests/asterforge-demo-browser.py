from playwright.sync_api import sync_playwright
import os,json
url=os.environ.get('URL','http://localhost:4610')
with sync_playwright() as pw:
 kw=dict(proxy={'server':os.environ['HTTPS_PROXY']}) if url.startswith('https') and 'HTTPS_PROXY' in os.environ else {}
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'),args=['--no-sandbox'],**kw)
 ctx=b.new_context(viewport={'width':1440,'height':900})
 p=ctx.new_page();p.set_default_timeout(30000 if kw else 7500)
 errors=[]
 p.on('pageerror',lambda e: (print('ERROR',e),errors.append(str(e))))
 p.on('dialog',lambda d:(print('dialog',d.message,flush=True),d.accept()))
 def click(t):p.get_by_text(t,exact=True).first.click()
 def go(t):p.locator('aside').get_by_text(t,exact=True).click()
 def state():
  return p.evaluate("""()=>new Promise(resolve=>{let db=indexedDB.open('asterforge-sandbox');db.onsuccess=()=>{let q=db.result.transaction('economy').objectStore('economy').get('state');q.onsuccess=()=>{let s=q.result;resolve(s.economy);db.result.close()}}})""")
 def shot(name):
  p.wait_for_timeout(400)
  p.evaluate("document.querySelector('main').scrollTop=0")
  p.screenshot(path="AF3-"+name+".png")
  print(name,p.evaluate("document.querySelector('main').scrollWidth-document.querySelector('main').clientWidth"),flush=True)
 p.goto(url+'/',wait_until='domcontentloaded',timeout=80000)
 p.get_by_text("Explore Agents").wait_for()
 shot("Landing");click('Launch App');p.locator('.df-plot canvas').first.wait_for()
 shot("Dashboard")
 go("Mining Center");p.get_by_label('Stake amount').wait_for()
 shot("Mining");click("25%");click("Stake Tokens");p.get_by_role('status').first.wait_for()
 assert state()['people'][0]['stake']==20000
 click('Unstake');click('25%');click('Unstake Tokens');p.wait_for_timeout(400)
 assert state()['people'][0]['stake']==15000
 click("Leaderboard");shot("Leaderboard");click("My Position");click("Active pools")
 go("Launchpad");shot("Launchpad");click("Create Token");p.get_by_label("Token name",exact=True).fill("Velaris");p.get_by_label("Token symbol").fill("VELA")
 shot("Identity");click("Continue");shot("Tokenomics");click("Continue");p.get_by_label("Mining duration",exact=False).fill("90");p.get_by_label("Release every",exact=False).fill("5");click("Continue");shot("Review");click("Launch Token");p.get_by_text("Velaris",exact=True).first.wait_for()
 click("Buy lot");click("Sell lot")
 p.get_by_label("Simulation Speed").select_option("10")
 go("Trading Terminal");click("Custom Strategy");click("Apply to future claims");p.wait_for_timeout(1400)
 go("Mining Center");click("Pause All");shot("Distribution");click("Claim All ("+str(sum(1 for r in state()['pools'] if r['earned'][0]>r['claimed'][0]))+")")
 p.wait_for_timeout(500);r=next(r for r in state()['pools'] if r['c']['symbol']=='VELA');assert r['issued']==sum(r['earned']) and r['claimed'][0]>0
 click('Resume All');p.wait_for_timeout(2300);click('Pause All')
 print('wallet',state()['people'][0],flush=True)
 assert sum(r['sold'][0] for r in state()['pools'])>0
 go("Treasury");shot("Portfolio");go("Settings")
 with p.expect_download() as dl:click('Export Simulation')
 path=dl.value.path();old=state()
 click('Reset Simulation · Restore default agents');p.get_by_text("Pause All").wait_for()
 p.get_by_label('Import Simulation').set_input_files({'name':'test.json','mimeType':'application/json','buffer':path.read_bytes()})
 p.get_by_text('Resume All').wait_for()
 assert state()==old
 go("Mining Center");p.reload(wait_until='domcontentloaded');p.get_by_text('Resume All').wait_for()
 assert state()==old
 p.set_viewport_size(dict(width=390,height=844));shot("Mobile")
 assert not errors,errors
 print('PASS',flush=True)
 b.close()
