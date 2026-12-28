// The test of an okay.ios app in a page (run_wasm.sh runs it): app.wasm in the pre-installed headless Chromium, used as
// a person would: a note is written, asked about and kept; its row, the row's own button and its screen; the tabs; a
// picture picked from a file, made smaller and kept; the page opened again with the note still there; then an index
// outside a list, which must stop the app with its message on the page. Then the one page of `-o app.html`, opened from
// its folder. Prints "ok" or what went wrong.
//   node run_ios_page.js <loader.js> <app.wasm> <app.expect> <app.html>
// Our own code.
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const { programPage } = require("../browser_page.js");

const START = '<body><script type="module">import { loadOkayScript } from "/okay_loader.js"; window.out = "";' +
  'const p = await loadOkayScript("/prog.wasm", { output: (fd, bytes) => { window.out += new TextDecoder().decode(bytes); },' +
  'onExit: (code) => { window.ended = code; } }); window.code = await p.run();</script>';

async function main() {
  const [loader, wasm, expect, whole] = process.argv.slice(2);
  const problems = [];
  const watch = (page) => {
    page.setDefaultTimeout(8000);
    page.on("console", (line) => { if (line.type() !== "log") problems.push("console: " + line.text()); });
    page.on("pageerror", (err) => problems.push(err.stack));
  };
  const check = (what, got, want) => { if (got !== want) problems.push(`${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); };
  const { browser, page } = await programPage(loader, wasm, START, watch);
  const button = (name) => page.getByRole("button", { name, exact: true }).last();
  try {
    await button("New note").click();
    await page.getByLabel("Note text").pressSequentially("Zoë's note");
    await page.getByText("11 bytes").waitFor();  // ë is two
    await button("Save").click();
    await page.getByRole("alertdialog", { name: "Keep it?" }).waitFor();
    await button("Keep").click();
    const row = page.locator(".cell", { hasText: "Zoë's note" });
    await row.waitFor();
    await page.waitForFunction(() => !document.querySelector(".over"));
    // the row's button is the button's alone; the rest of the row opens the note
    await row.getByRole("button", { name: "Star" }).click();
    await row.getByRole("button", { name: "Starred" }).waitFor();
    check("back buttons before the row", await page.locator(".back").count(), 0);
    const label = await row.locator(".label").boundingBox(), star = await row.getByRole("button").boundingBox();
    check("the label's right edge, 8 before the button", Math.round(star.x - label.x - label.width), 8);
    await row.locator(".label").click();
    await page.getByText("note 0").waitFor();
    const note = await page.getByText("note 0").boundingBox();
    await page.locator(".back").click();
    check("the note's height on its screen", note.height > 20, true);

    await page.getByRole("tab", { name: "About" }).click();
    await page.getByText("Heading", { exact: true }).waitFor();
    const box = await page.getByRole("button", { name: "Your picture" }).boundingBox();
    check("the picture's size", box.width + "x" + box.height, "80x60");
    const png = await page.evaluate(() => {  // see-through but for its left half
      const c = document.createElement("canvas");
      c.width = 100;
      c.height = 50;
      const x = c.getContext("2d");
      x.fillStyle = "#f00";
      x.fillRect(0, 0, 50, 50);
      return c.toDataURL("image/png").split(",")[1];
    });
    const choosing = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Your picture" }).click();
    await (await choosing).setFiles({ name: "p.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
    await page.waitForFunction(() => window.out.includes("0.5"));
    const seen = await page.evaluate(async () => {
      const image = new Image();
      image.src = /url\("(.*)"\)/.exec(document.querySelector(".okios [aria-label='Your picture']").style.backgroundImage)[1];
      await image.decode();
      const c = document.createElement("canvas");
      c.width = image.width;
      c.height = image.height;
      const x = c.getContext("2d", { willReadFrequently: true });
      x.drawImage(image, 0, 0);
      return [image.width, image.height, x.getImageData(5, 5, 1, 1).data[1] < 30, x.getImageData(35, 5, 1, 1).data[1] > 225].join(" ");
    });
    check("the smaller picture, on white", seen, "40 20 true true");
    check("printed", await page.evaluate(() => window.out), fs.readFileSync(expect, "utf8"));
    check("run()", await page.evaluate(() => window.code), null);

    await page.reload();
    await page.locator(".cell", { hasText: "Zoë's note" }).waitFor();
    check("problems before the stop", problems.length, 0);
    await page.getByRole("tab", { name: "About" }).click();
    await button("Stop").click();
    await page.getByText("The app stopped (exit code 70).").waitFor();
    check("onExit", await page.evaluate(() => window.ended), 70);
    if (!(await page.locator(".stopped pre").textContent()).includes("index")) problems.push("the page does not say why the app stopped");
  } catch (err) {
    problems.push(err.message);
  }
  await browser.close();

  const second = await chromium.launch();
  const file = await second.newPage({ viewport: { width: 1000, height: 900 } });
  watch(file);
  try {
    await file.goto("file://" + path.resolve(whole));
    await file.getByRole("button", { name: "New note" }).waitFor();
    check("the title", await file.title(), path.basename(whole, ".html"));
    check("the frame on a computer", (await file.locator("#okay-app").boundingBox()).width, 393);
  } catch (err) {
    problems.push("app.html: " + err.message);
  }
  await second.close();
  if (problems.length) {
    console.log("FAIL wasm ios/app: " + problems.join("; "));
    process.exit(1);
  }
  console.log("ok");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
