import assert from "node:assert/strict";
import fs from "node:fs";
import type { Page } from "playwright-core";

export async function download(page: Page, label = "Download copy") {
  const [copy] = await Promise.all([page.waitForEvent("download"), page.getByText(label, { exact: true }).click()]);
  try {
    return fs.readFileSync(await copy.path());
  } finally {
    await copy.delete();
  }
}

// A second local edit with the same status does not notify the toolbar.
export async function twoEdits(page: Page, original: string, held: boolean) {
  await page.keyboard.insertText("first");
  await page.getByText("Download copy", { exact: true }).waitFor();
  const status = page.locator("header [role=status]");
  if (held) await status.filter({ hasText: /Write failed/ }).waitFor();
  const before = await status.innerText();
  await page.keyboard.insertText("second");
  assert.equal(await status.innerText(), before);
  async function verify() {
    assert.deepEqual(await download(page), Buffer.from(original.replace("\ufeff", "\ufefffirstsecond")));
  }
  await verify();
  return verify;
}
