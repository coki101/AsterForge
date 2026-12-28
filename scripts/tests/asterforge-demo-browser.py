from playwright.sync_api import sync_playwright
import os,json,time
url=os.environ.get('URL','http://localhost:4610')
with sync_playwright() as pw:
 kw=dict(proxy={'server':os.environ['HTTPS_PROXY']}) if url.startswith('https') else {}
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'),args=['--no-sandbox'],**kw)
 ctx=b.new_context(viewport={'width':1440,'height':900})
 p=ctx.new_page();p.set_default_timeout(18000 if kw else 6500)
 errors=[]
 p.on('pageerror',lambda e: errors.append(str(e)))
 p.on('dialog',lambda d:(print('dialog',d.message,flush=True),d.accept()))
 def click(t):p.get_by_text(t,exact=True).first.click()
 def go(t):p.locator('aside').get_by_text(t,exact=True).click()
 def state(tab=p):
  return tab.evaluate("""()=>new Promise(resolve=>{let db=indexedDB.open('asterforge-sandbox');db.onsuccess=()=>{let q=db.result.transaction('economy').objectStore('economy').get('state');q.onsuccess=()=>{let s=q.result;resolve([s.time,s.seq,s.reserve,s.agents.map(a=>a.name),s.paused,s.events.length]);db.result.close()}}})""")
 p.goto(url+'/',wait_until='domcontentloaded',timeout=80000)
 click('Explore Agents');p.keyboard.press('Escape');click('Launch App');p.locator('.df-plot canvas').first.wait_for()
 p.get_by_label("Simulation Speed").select_option("10")
 p.wait_for_timeout(3400)
 print('initial',state(),flush=True)
 for t in ['1m','5m','4h','1D','1h']:click(t)
 click('Pause All');p.get_by_text('Resume All').wait_for()
 p.get_by_label('Pause NEXUS').click();p.get_by_label('Resume NEXUS').click()
 click('Create Agent');p.get_by_label('Agent name').fill('Lyra');p.get_by_label('Specialization').select_option(label='Mining')
 click('Create & activate');p.locator('dialog a').click();p.get_by_text('Lyra',exact=True).wait_for()
 p.locator('.df-inner .df-grid>div').last.get_by_text('Edit',exact=True).click();p.get_by_label('Agent name').fill('Lyra II');click('Save changes');p.locator('dialog a').click()
 p.reload(wait_until='domcontentloaded');p.get_by_text('Lyra II',exact=True).wait_for()
 print('reload',state(),flush=True)
 go('Trading Terminal');p.get_by_text('Trading rules').wait_for();print(p.locator('.df-info').first.inner_text()[-210:],flush=True)
 go('Mining Center');click('Upgrade');click('Maintenance');click('Add Rig');p.get_by_text('Rig 5',exact=False).first.wait_for()
 go('Launchpad');p.get_by_label('Token symbol').fill('VELA');p.get_by_text('Create Token',exact=True).last.click()
 p.get_by_text('VELA',exact=False).first.wait_for()
 go('Treasury');click('Transfer');click('Rebalance')
 with p.expect_download() as dl:click('Export history')
 assert 'delta cents' in dl.value.path().read_text()
 go('Activity');p.get_by_label('Filter').fill('HELIOS');assert p.locator('.df-feed>div').count()
 go('Settings')
 with p.expect_download() as dl:click('Export Simulation')
 path=dl.value.path();old=state();print('export',old,flush=True)
 click('Reset Simulation · Restore default agents');p.get_by_text("Pause All").wait_for()
 assert len(state()[3])==3
 p.get_by_label('Import Simulation').set_input_files({'name':'test.json','mimeType':'application/json','buffer':path.read_bytes()})
 p.get_by_text('Resume All').wait_for()
 assert state()==old
 q=ctx.new_page();q.goto(url+'/app/home',wait_until='domcontentloaded',timeout=60000);q.get_by_text('Resume All').wait_for()
 assert state(q)==old
 q.get_by_text('Resume All').click();p.get_by_text('Pause All').wait_for()
 p.wait_for_timeout(3000);d=state()[0]-old[0];print('two tabs time progression',d,flush=True);assert 10<=d<=50
 q.close();go('Launchpad');p.get_by_text("Simulate Buy",exact=True).first.click();p.get_by_text("Simulate Sell",exact=True).first.click()
 go('Overview');p.set_viewport_size(dict(width=390,height=844));p.get_by_label('Menu',exact=True).click();click('Back to Home');p.locator('.df-hero').wait_for()
 click('Launch App');p.get_by_label('Menu',exact=True).click();click('Workspace');p.locator('.af-app-shell').wait_for()
 assert not errors,errors
 print('PASS',flush=True)
 b.close()
