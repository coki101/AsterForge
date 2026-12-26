"""Browser integration against a real local core; no model is assumed installed."""
import os
from playwright.sync_api import sync_playwright, expect
import uuid
base = os.environ.get("ASTER_TEST_URL", "http://127.0.0.1:4190")
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/chromium"), args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width":1440,"height":900})
    errors=[]
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(base)
    expect(page.get_by_role("heading",name="ASTERFORGE",exact=True)).to_be_visible(timeout=15000)
    page.get_by_role("button",name="Create account",exact=True).click()
    name="test_"+uuid.uuid4().hex[:8]
    page.get_by_label("Username").fill(name)
    page.get_by_label("Password").fill("Test-password-12345")
    page.get_by_role("button",name="Create account",exact=True).click()
    expect(page.get_by_role("heading",name="Command Center")).to_be_visible(timeout=15000)
    page.get_by_role("button",name="Agent Builder").click()
    expect(page.get_by_role("heading",name="Agent Builder")).to_be_visible()
    page.get_by_label("name",exact=True).fill("QA agent")
    page.get_by_label("instructions",exact=True).fill("Explain a test case.")
    page.get_by_role("button",name="Save agent").click()
    expect(page.get_by_role("heading",name="QA agent",exact=True)).to_be_visible()
    page.reload()
    expect(page.get_by_role("heading",name="Command Center")).to_be_visible()
    page.get_by_role("button",name="Agent Builder").click()
    expect(page.get_by_role("heading",name="QA agent",exact=True)).to_be_visible()
    page.get_by_role("button",name="Infrastructure").click()
    expect(page.get_by_role("heading",name="Infrastructure")).to_be_visible()
    page.get_by_role("button",name="Neural Chat").click()
    page.get_by_label("QA agent · qwen2.5:3b").check()
    page.get_by_placeholder("Describe your mission...").fill("Explain how to test a function.")
    page.get_by_role("button",name="Start mission").click()
    expect(page.get_by_role("heading",name="Mission failed")).to_be_visible(timeout=15000)
    page.get_by_role("button",name="Library").click()
    expect(page.get_by_text("Explain how to test a function.",exact=True)).to_be_visible()
    expect(page.get_by_role("link",name="Download JSON")).to_be_visible()
    for width,height in [(390,844),(3840,2160),(1440,900)]:
        page.set_viewport_size({"width":width,"height":height})
        page.reload()
        expect(page.get_by_role("heading",name="Command Center")).to_be_visible(timeout=15000)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
        assert page.locator("main").evaluate("el => el.scrollWidth <= el.clientWidth + 2"), width
    page.get_by_role("button",name="Configuration").click()
    page.get_by_role("button",name="Sign out").click()
    expect(page.get_by_role("heading",name="ASTERFORGE",exact=True)).to_be_visible()
    page.set_viewport_size({"width":390,"height":844})
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert not errors, errors
    print("PASS: real browser account creation, agent creation, session reload, offline mission failure, Library, three viewport widths and sign out")
    browser.close()
