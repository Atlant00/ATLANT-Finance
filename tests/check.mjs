import {chromium,webkit} from 'playwright'
for(const engine of [chromium,webkit]){
 const browser=await engine.launch()
 console.log(browser.version())
 await browser.close()
}