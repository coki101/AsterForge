"""WCAG automated accessibility screen using an existing local axe-core copy.
Set AXE_JS to axe.min.js; use a disposable ASTER_STATE_DIR server."""
import json, os, uuid
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
source=Path(os.environ["AXE_JS"]).read_text()
base=os.environ.get("ASTER_TEST_URL","http://127.0.0.1:4190")
output=Path(os.environ.get("ASTER_A11Y_REPORT","/tmp/aster-a11y.json"))
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROME","/usr/bin/chromium"),args=["--no-sandbox"])
    page=browser.new_page(viewport={"width":1440,"height":900},reduced_motion="reduce")
    page.add_init_script("localStorage.setItem('aster-webgl','off')")
    page.goto(base)
    page.evaluate(source)
    results={}
    def audit(name):
        page.wait_for_timeout(200)
        result=page.evaluate("""async()=>await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})""")
        results[name]={"passes":len(result["passes"]),"violations":[{"id":v["id"],"impact":v["impact"],"nodes":[{"target":n["target"],"summary":n["failureSummary"]} for n in v["nodes"]]} for v in result["violations"]]}
    expect(page.get_by_role("heading",name="ASTERFORGE",exact=True)).to_be_visible(timeout=15000)
    audit("Home")
    page.get_by_role("button",name="Create account",exact=True).click()
    page.get_by_label("Username").fill("a11y_"+uuid.uuid4().hex[:6]);page.get_by_label("Password").fill("Accessibility-qa-password-2026")
    page.get_by_role("button",name="Create account",exact=True).click()
    for name in ["Command Center","Neural Chat","Agent Builder","AI Flows","Infrastructure","Library","Configuration"]:
        page.get_by_role("button",name=name,exact=True).click()
        expect(page.get_by_role("heading",name=name,exact=True)).to_be_visible(timeout=15000)
        audit(name)
    output.write_text(json.dumps(results,indent=2))
    print(json.dumps({name:{"passes":r["passes"],"violations":[v["id"] for v in r["violations"]]} for name,r in results.items()},indent=2))
    browser.close()
