import { expect, open, test } from "nsh/test";
import { encodeKeymap, toopla10 } from "./KeymapEditor";

test("本体のキーマップの読み込みと送信を表示する", async () => {
  const app = await open("./App.tsx");
  expect(app.texts()).toContain("本体から読み込む");
  expect(app.texts()).toContain("キーマップを送信");
  expect(app.texts()).toContain("エンコーダー右");
  expect(app.texts()).toContain("エンコーダー左");
});

test("キーマップを修飾マスクと HID Usage ID の順でエンコードする", () => {
  const bindings = ["Ctrl+Shift+A", "GUI", ...Array<string>(10).fill(""), "F12", "RAlt+0x65"];
  expect(encodeKeymap(toopla10, bindings)).toBe("03040800" + "0000".repeat(10) + "00454065");
});
