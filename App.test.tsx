import { expect, open, test } from "nsh/test";
import { encodeKeymap, toopla10 } from "./components/KeymapEditor";

test("製品を登録して一覧からキーマップを開く", async () => {
  const app = await open("./App.tsx");
  await app.waitFor("登録済みの製品はありません。");
  expect(app.texts()).not.toContain("本体から読み込む");
  await app.press("製品を登録");
  await app.press("Toopla10 を登録");
  await app.waitFor("Toopla10");
  expect(app.storage()["registered-products"]).toBe('["Toopla10"]');
  await app.press("Toopla10");
  expect(app.texts()).toContain("本体から読み込む");
  expect(app.texts()).toContain("キーマップを送信");
  expect(app.texts()).toContain("エンコーダー右");
  expect(app.texts()).toContain("エンコーダー左");
  await app.press("label:エンコーダー右 を選択");
  await app.type("label:キーの割り当て", "A");
  expect(app.texts()).toContain("-A");
  await app.press("label:エンコーダー左 を選択");
  expect(app.texts()).toContain("'");
  await app.press("label:エンコーダー右 を選択");
  expect(app.texts()).toContain("-A");
  await app.press("製品一覧に戻る");
  expect(app.texts()).toContain("Toopla10");
});

test("保存済みの製品を起動時に一覧に表示する", async () => {
  const app = await open("./App.tsx", { storage: { "registered-products": '["Toopla10"]' } });
  await app.waitFor("Toopla10");
  await app.press("製品を登録");
  expect(app.texts()).toContain("対応製品はすべて登録済みです。");
});

test("キーマップを修飾マスクと HID Usage ID の順でエンコードする", () => {
  const bindings = ["Ctrl+Shift+A", "GUI", ...Array<string>(10).fill(""), "F12", "RAlt+0x65"];
  expect(encodeKeymap(toopla10, bindings)).toBe("03040800" + "0000".repeat(10) + "00454065");
});
