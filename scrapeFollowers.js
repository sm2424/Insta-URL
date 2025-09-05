import puppeteer from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";
import fs from "fs";
import XLSX from "xlsx";

puppeteer.use(StealthPlugin());

// --- CONFIG ---
const inputFile = "results.xlsx";   // input Excel
const outputFile = "instagram_restaurants_with_followers.xlsx"; // output Excel
const USERNAME = "shivsocialtalkers";  // <-- your IG username
const PASSWORD = "Sai@2040";  // <-- your IG password

// --- Helper: Normalize any IG link to profile root ---
function getProfileUrl(url) {
  try {
    if (!url.includes("instagram.com")) return null;
    const parts = url.split("/").filter(Boolean);
    const idx = parts.findIndex(p => p.includes("instagram.com"));
    let username = parts[idx + 1];
    if (!username) return null;
    return `https://www.instagram.com/${username}/`;
  } catch {
    return null;
  }
}

// --- Scrape Followers ---
async function scrapeFollowers(url, page) {
  try {
    await page.goto(url, { waitUntil: "networkidle2", timeout: 30000 });

    await page.waitForSelector("header section ul li span", { timeout: 15000 });
    const counts = await page.$$eval("header section ul li span", els =>
      els.map(e => e.getAttribute("title") || e.innerText)
    );

    return counts[1] || counts[0]; // usually [posts, followers, following]
  } catch (err) {
    console.log(`⚠️ Error on ${url}: ${err.message}`);
    return null;
  }
}

// --- Save Excel Progress ---
function saveProgress(data) {
  const newSheet = XLSX.utils.json_to_sheet(data);
  const newBook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(newBook, newSheet, "Sheet1");
  XLSX.writeFile(newBook, outputFile);
  console.log(`💾 Progress saved to ${outputFile}`);
}

// --- MAIN ---
(async () => {
  const browser = await puppeteer.launch({ headless: false });
  const page = await browser.newPage();

  // --- Login ---
  await page.goto("https://www.instagram.com/accounts/login/", { waitUntil: "networkidle2" });
  await page.waitForSelector("input[name='username']", { timeout: 15000 });
  await page.type("input[name='username']", USERNAME, { delay: 50 });
  await page.type("input[name='password']", PASSWORD, { delay: 50 });
  await page.click("button[type='submit']");
  await page.waitForNavigation({ waitUntil: "networkidle2" });
  console.log("✅ Logged in!");

  // --- Read Excel ---
  const workbook = XLSX.readFile(inputFile);
  const sheetName = workbook.SheetNames[0];
  const worksheet = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);

  if (!worksheet[0].Followers) {
    worksheet.forEach(r => (r.Followers = ""));
  }

  // --- Process each link ---
  for (let i = 0; i < worksheet.length; i++) {
    const link = worksheet[i].Link;
    const profileUrl = getProfileUrl(link);

    if (!profileUrl) {
      console.log(`❌ Invalid link: ${link}`);
      worksheet[i].Followers = "Invalid";
    } else {
      console.log(`🔎 Fetching: ${profileUrl}`);
      const followers = await scrapeFollowers(profileUrl, page);

      if (followers) {
        console.log(`✅ ${profileUrl} → ${followers} followers`);
        worksheet[i].Followers = followers;
      } else {
        console.log(`❌ Failed for ${profileUrl}`);
        worksheet[i].Followers = "Failed";
      }
    }

    // Save progress every 5 profiles
    if ((i + 1) % 5 === 0) {
      saveProgress(worksheet);
    }

    // Random delay between requests
    await new Promise(r => setTimeout(r, Math.floor(Math.random() * 4000) + 3000));
  }

  // Final save
  saveProgress(worksheet);

  console.log(`🎉 Done! All results saved to ${outputFile}`);
  await browser.close();
})();
