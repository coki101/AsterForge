import os
import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--no-sandbox'])
    for width,height in [(1891,876),(390,844),(768,1024),(3840,2160),(320,640)]:
        page=browser.new_page(viewport=dict(width=width,height=height))
        page.set_default_timeout(5000)
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
        assert page.goto(sys.argv[1],wait_until='networkidle',timeout=45000).status==200
        page.wait_for_selector('textarea')
        if width in (1891,390):page.screenshot(path=f'../AsterForge-{width}.png',full_page=False)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),width
        page.locator('.list button').nth(1).click()
        page.locator('textarea').fill('Review unit tests')
        page.get_by_text('Checklist',exact=True).click()
        page.get_by_text('Save draft').click()
        page.reload()
        assert page.locator('textarea').input_value()=='Review unit tests'
        assert page.locator('article h3:first-of-type').inner_text().strip()=='Developer'
        with page.expect_download():page.get_by_text('Export JSON').click()
        page.locator('.back').click()
        page.locator('summary').first.click()
        assert not errors,errors
        print(width,'OK')
        page.close()

