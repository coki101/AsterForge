/** Browser smoke against an isolated, already-running real frontend.
 * Run: AF_URL=http://127.0.0.1:4173 AF_CHROMIUM=/usr/bin/chromium node tools/asterforge/visual-smoke.mjs
 * Screenshots and diagnostics stay in the selected output directory; no credentials.
 */
import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
const base = process.env.AF_URL || "http://127.0.0.1:4173";
const output = process.env.AF_VISUAL_OUT || "/tmp/asterforge-qa";
const screens = [{name:"desktop",width:1440,height:900},{name:"mobile",width:390,height:844},{name:"tablet",width:768,height:1024,overview:true},{name:"4k",width:3840,height:2160,overview:true}];
const routes = ["", "app/home", "app/command-center", "app/neural-chat", "app/agent-builder", "app/ai-flows", "app/infrastructure", "app/library", "app/configuration"];
await mkdir(output,{recursive:true});
const browser = await chromium.launch({executablePath:process.env.AF_CHROMIUM,headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
const results=[];
try {
  for (const screen of screens) {
    const context=await browser.newContext({viewport:{width:screen.width,height:screen.height},deviceScaleFactor:1});
    await context.route("**/*",route => /(?:posthog\.com|z\.openhands\.dev)/.test(route.request().url()) ? route.abort() : route.continue());
    const page=await context.newPage();
    for (const route of routes) {
      const file=route.replaceAll("/","-")||"public";
      const errors=[];
      const checkAsset=response=>{ if(response.url().includes("/asterforge/visuals/") && !response.ok()) errors.push(response.url()); };
      page.on("response",checkAsset);
      const onError=error=>errors.push(String(error));
      page.on("pageerror",onError);
      await page.goto(base+"/"+route,{waitUntil:"domcontentloaded",timeout:30000});
      await page.locator(route?".af-app-content":".af-public-hero").waitFor({state:"visible",timeout:15000});
      await page.locator(route?".af-app-content":".af-public-hero").locator("img").evaluateAll(async images=>Promise.all(images.map(img=>img.decode().catch(()=>null))));
      await page.waitForTimeout(500);
      const data=await page.evaluate(()=>{
        const theme=document.querySelector(".af-theme");
        const images=[...theme.querySelectorAll("img")].filter(img=>img.loading!=="lazy"&&img.getBoundingClientRect().width);
        return {
          width:document.documentElement.scrollWidth,
          viewport:innerWidth,
          workspaceOverflow:(()=>{const main=document.querySelector(".af-app-main");return main?main.scrollWidth-main.clientWidth:0})(),
          title:document.querySelector(".af-app-breadcrumb")?.textContent||document.querySelector("h1")?.textContent,
          broken:images.filter(img=>!img.complete||img.naturalWidth===0).map(img=>img.getAttribute("src")),
          runningAnimations:theme.getAnimations({subtree:true}).length,
          activeArt:images.filter(img=>img.src.includes("/asterforge/visuals/")).length
        };
      });
      const pass=data.width<=data.viewport+2&&data.workspaceOverflow<=2&&data.broken.length===0&&data.runningAnimations===0&&errors.length===0&&data.activeArt>0;
      results.push({screen:screen.name,route:"/"+route,pass,...data,errors});
      await page.screenshot({path:output+"/"+screen.name+"-"+file+".png",animations:"disabled",fullPage:false});
      page.off("pageerror",onError);
      page.off("response",checkAsset);
      console.log(screen.name,route||"/",JSON.stringify({pass,...data,errors}));
    }
    if (!screen.overview) {
    await page.goto(base+"/app/home",{waitUntil:"domcontentloaded"});
    await page.locator(".af-app-content").waitFor({state:"visible"});
    if (screen.name==="mobile") await page.getByRole("button",{name:"Open navigation"}).click();
    await page.getByRole("link",{name:"Neural Chat",exact:true}).click();
    await page.waitForURL("**/app/neural-chat");
    await page.locator(".af-ws-chat-page").waitFor({state:"visible"});
    }
    await context.close();
  }
} finally {
  await writeFile(output+"/results.json",JSON.stringify(results,null,2));
  await browser.close();
}
assert.equal(results.length,screens.length*routes.length);
assert.ok(results.every(result=>result.pass),"Visual smoke detected a broken asset, animation, overflow, or page error.");
