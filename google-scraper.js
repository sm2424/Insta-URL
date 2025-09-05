const { chromium } = require("playwright");
const XLSX = require("xlsx");

async function googleSearchToExcel(query, filename = "results.xlsx") {
  const browser = await chromium.launch({ headless: false }); // visible browser
  const page = await browser.newPage();

  console.log("🚀 Opening Google...");

  await page.goto("https://www.google.com/search?q=" + encodeURIComponent(query));

  console.log("⚠️ If CAPTCHA appears, solve it manually in the browser window.");
  console.log("⏳ Waiting until search results load...");

  // Wait until results appear (after you solve CAPTCHA manually)
  await page.waitForSelector("h3", { timeout: 0 });

  let results = [];
  let currentPage = 1;

  while (true) {
    console.log(`\n📄 Scraping Page ${currentPage}...`);

    await page.waitForSelector("h3");

    const items = await page.$$("div.tF2Cxc, div.g");

    for (const item of items) {
      try {
        const titleEl = await item.$("h3");
        const linkEl = await item.$("a");
        if (!titleEl || !linkEl) continue;

        const title = await titleEl.innerText();
        const link = await linkEl.getAttribute("href");
        let snippet = "";
        try {
          const snippetEl = await item.$("div.VwiC3b");
          if (snippetEl) snippet = await snippetEl.innerText();
        } catch (e) {}

        results.push({ Page: currentPage, Title: title, Link: link, Snippet: snippet });
        console.log(`   ✅ ${title}`);
      } catch (e) {}
    }

    // Try to click "Next"
    const nextBtn = await page.$("a#pnnext");
    if (nextBtn) {
      await Promise.all([page.waitForNavigation(), nextBtn.click()]);
      currentPage++;
    } else {
      console.log("⚠️ No more pages found.");
      break;
    }
  }

  await browser.close();

  if (results.length > 0) {
    const worksheet = XLSX.utils.json_to_sheet(results);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Results");
    XLSX.writeFile(workbook, filename);
    console.log(`\n🎉 Completed! ${results.length} results saved to ${filename}`);
  } else {
    console.log("⚠️ No results found. Did you solve the CAPTCHA?");
  }
}

(async () => {
  //const query = 'site:instagram.com "Ahmedabad" restaurant';
  const query = 'site:instagram.com "Ahmedabad" masala';
  await googleSearchToExcel(query, "results.xlsx");
})();
