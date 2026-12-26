"""Reproducible AsterForge visual regression, responsive and frame timing probe.
Run against an isolated ASTER_STATE_DIR server, not a user's live account."""
import json, os, time, uuid
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
base=os.environ.get("ASTER_TEST_URL","http://127.0.0.1:4190")
out=Path(os.environ.get("ASTER_VISUAL_DIR","/tmp/aster-visual/after"));out.mkdir(parents=True,exist_ok=True)
pages=[("Command Center","dashboard"),("Neural Chat","chat"),("Agent Builder","agents"),("AI Flows","flows"),("Infrastructure","infrastructure"),("Library","library"),("Configuration","settings")]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROME","/usr/bin/chromium"),args=["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    page=browser.new_page(viewport={"width":1440,"height":900},reduced_motion="reduce")
    errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
    rejected=[];page.on("response",lambda r:rejected.append([r.status,r.url]) if r.status>=400 and ("/assets/" in r.url or "/aster/" in r.url) else None)
    page.add_init_script("if (!localStorage.getItem('aster-quality')) localStorage.setItem('aster-quality','Low')")
    page.goto(base,wait_until="networkidle")
    expect(page.get_by_role("heading",name="ASTERFORGE",exact=True)).to_be_visible(timeout=20000)
    page.locator("canvas").wait_for(timeout=30000)
    page.wait_for_timeout(1200)
    assert page.locator("canvas").count()==1
    assert page.locator(".reactor-fallback").count()==0
    nav=page.evaluate("JSON.parse(JSON.stringify(performance.getEntriesByType('navigation')[0]))")
    page.screenshot(path=str(out/"home.jpg"),type="jpeg",quality=82)
    page.get_by_role("button",name="Create account",exact=True).click()
    page.get_by_label("Username").fill("visual_qa_"+uuid.uuid4().hex[:6])
    page.get_by_label("Password").fill("Visual-test-password-2026")
    page.get_by_role("button",name="Create account",exact=True).click()
    expect(page.get_by_role("heading",name="Command Center")).to_be_visible(timeout=20000)
    expect(page.get_by_role("button",name="DEVELOPER",exact=False)).to_be_visible(timeout=15000)
    results=[]
    for label,slug in pages:
        page.get_by_role("button",name=label,exact=True).click()
        expect(page.get_by_role("heading",name=label,exact=True)).to_be_visible(timeout=20000)
        if slug=="dashboard":
            page.locator("canvas").wait_for(timeout=30000);page.wait_for_timeout(700)
            assert page.locator(".reactor-fallback").count()==0
        else:page.wait_for_timeout(150)
        page.screenshot(path=str(out/(slug+".jpg")),type="jpeg",quality=82)
        if slug=="agents":
            page.get_by_role("button",name="Inspect 3D module").click()
            page.locator(".module-inspector-scene canvas").wait_for(timeout=20000)
            page.wait_for_timeout(600)
            assert page.locator(".module-inspector-scene canvas").count()==1
            page.screenshot(path=str(out/"agent-module-3d.jpg"),type="jpeg",quality=82)
            page.get_by_role("button",name="Close 3D preview").click()
            assert page.locator(".module-inspector-scene canvas").count()==0
    # Exercise the actual editor ordering and persistent flow service.
    page.get_by_role("button",name="AI Flows",exact=True).click()
    page.get_by_label("Flow name").fill("Visual QA sequence")
    page.get_by_label("Mission",exact=True).fill("Review a local design specification.")
    page.get_by_label("DEVELOPER",exact=True).check()
    page.get_by_label("TEST ENGINEER",exact=True).check()
    page.get_by_role("button",name="Move TEST ENGINEER earlier").click()
    assert page.locator(".flow-node strong").all_text_contents()==["TEST ENGINEER","DEVELOPER"]
    page.locator(".flow-node").nth(0).drag_to(page.locator(".flow-node").nth(1))
    assert page.locator(".flow-node strong").all_text_contents()==["DEVELOPER","TEST ENGINEER"]
    page.screenshot(path=str(out/"flows-editor.jpg"),type="jpeg",quality=82)
    page.get_by_role("button",name="Create flow",exact=True).click()
    expect(page.get_by_text("Visual QA sequence · Scheduled",exact=True)).to_be_visible(timeout=15000)
    page.get_by_role("button",name="Configuration",exact=True).click()
    # Profile persists when changed, 3D toggle provides a real non-WebGL route.
    page.get_by_role("button",name="Balanced",exact=True).click()
    expect(page.get_by_role("button",name="Balanced",exact=True)).to_have_attribute("aria-pressed","true")
    page.get_by_label("3D rendering (WebGL)").uncheck()
    page.get_by_role("button",name="Command Center",exact=True).click()
    expect(page.locator(".reactor-fallback")).to_be_visible()
    # Check all requested viewport widths, all main pages, no involuntary horizontal overflow.
    for width,height in [(320,640),(390,844),(768,1024),(1024,768),(1440,900),(1920,1080),(2560,1440),(3840,2160)]:
        page.set_viewport_size({"width":width,"height":height})
        for label,slug in pages:
            if width<=768:page.get_by_role("button",name="Toggle navigation").click()
            page.get_by_role("button",name=label,exact=True).click()
            expect(page.get_by_role("heading",name=label,exact=True)).to_be_visible(timeout=15000)
            overflow=page.locator("main").evaluate("el=>({scroll:el.scrollWidth,client:el.clientWidth,root:document.documentElement.scrollWidth,width:innerWidth})")
            assert overflow["scroll"]<=overflow["client"]+2 and overflow["root"]<=overflow["width"]+2,(width,slug,overflow)
            results.append({"width":width,"page":slug,"overflow":False})
        if width in (390,3840):
            if width<=768:page.get_by_role("button",name="Toggle navigation").click()
            page.get_by_role("button",name="Command Center",exact=True).click(); page.wait_for_timeout(300);page.screenshot(path=str(out/f"dashboard-{width}.jpg"),type="jpeg",quality=75)
        if width<=768:page.get_by_role("button",name="Toggle navigation").click()
        page.get_by_role("button",name="Home",exact=True).click()
        expect(page.get_by_role("heading",name="ASTERFORGE",exact=True)).to_be_visible()
        assert page.locator("main").evaluate("el=>el.scrollWidth<=el.clientWidth+2"),(width,"home")
        results.append({"width":width,"page":"home","overflow":False})
        if width in (390,3840):page.wait_for_timeout(300);page.screenshot(path=str(out/f"home-{width}.jpg"),type="jpeg",quality=75)
    page.set_viewport_size({"width":1440,"height":900})
    page.get_by_role("button",name="Configuration",exact=True).click()
    page.get_by_role("button",name="Low",exact=True).click()
    page.get_by_label("3D rendering (WebGL)").check()
    page.emulate_media(reduced_motion="no-preference")
    page.get_by_role("button",name="Command Center",exact=True).click()
    page.locator("canvas").wait_for(timeout=30000)
    page.wait_for_timeout(500)
    # Actual presentation frame cadence, not a promise of GPU or draw call performance.
    start_scene=page.locator("canvas").evaluate("c=>({frames:Number(c.dataset.frames||0),time:performance.now()})")
    fps=page.evaluate("""async()=>await new Promise(resolve=>{let frames=0;const start=performance.now();function frame(now){frames++;if(now-start>=2000)resolve({frames,durationMs:now-start,fps:frames/(now-start)*1000});else requestAnimationFrame(frame)}requestAnimationFrame(frame)})""")
    end_scene=page.locator("canvas").evaluate("c=>({frames:Number(c.dataset.frames||0),time:performance.now(),drawCalls:Number(c.dataset.drawCalls||0),triangles:Number(c.dataset.triangles||0),geometries:Number(c.dataset.geometries||0),textures:Number(c.dataset.textures||0)})")
    scene_telemetry={**end_scene,"sampleMs":end_scene["time"]-start_scene["time"],"fps":(end_scene["frames"]-start_scene["frames"])*1000/(end_scene["time"]-start_scene["time"])}
    box=page.locator("canvas").bounding_box()
    drag_start=page.locator("canvas").evaluate("c=>({frames:Number(c.dataset.frames||0),time:performance.now()})")
    page.mouse.move(box["x"]+box["width"]*.5,box["y"]+box["height"]*.5)
    page.mouse.down()
    for i in range(1,21):
        page.mouse.move(box["x"]+box["width"]*.5+i*2,box["y"]+box["height"]*.5)
    page.mouse.up()
    page.wait_for_timeout(300)
    drag_end=page.locator("canvas").evaluate("c=>({frames:Number(c.dataset.frames||0),time:performance.now()})")
    scene_telemetry["dragFrames"]=drag_end["frames"]-drag_start["frames"]
    scene_telemetry["dragDurationMs"]=drag_end["time"]-drag_start["time"]
    renderer=page.locator("canvas").evaluate("""c=>{const gl=c.getContext('webgl2')||c.getContext('webgl');const ext=gl?.getExtension('WEBGL_debug_renderer_info');return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl?.getParameter(gl.RENDERER)}""")
    page.get_by_role("button",name="Configuration",exact=True).click()
    page.get_by_role("button",name="High",exact=True).click()
    page.emulate_media(reduced_motion="reduce")
    page.set_viewport_size({"width":3840,"height":2160})
    page.get_by_role("button",name="Home",exact=True).click()
    page.locator("canvas").wait_for(timeout=30000)
    page.wait_for_timeout(1200)
    assert page.locator(".reactor-fallback").count()==0
    page.screenshot(path=str(out/"home-high-4k.jpg"),type="jpeg",quality=88)
    page.set_viewport_size({"width":1440,"height":900})
    page.get_by_role("button",name="Configuration",exact=True).click()
    page.get_by_role("button",name="Low",exact=True).click()
    assert page.locator("canvas").count()==0,"WebGL canvas did not unmount"
    page.reload();expect(page.get_by_role("heading",name="Command Center")).to_be_visible(timeout=20000)
    assert page.evaluate("localStorage.getItem('aster-quality')")=="Low"
    report={"responsive":results,"loadMs":nav.get("loadEventEnd"),"domContentLoadedMs":nav.get("domContentLoadedEventEnd"),"raf":fps,"scene":scene_telemetry,"renderer":renderer,"pageErrors":errors,"assetErrors":rejected,"canvasUnmount":True,"fallback":True}
    (out/"measurements.json").write_text(json.dumps(report,indent=2))
    print(json.dumps({k:v if k!="responsive" else len(v) for k,v in report.items()},indent=2))
    assert not errors,errors
    assert not rejected,rejected
    browser.close()
