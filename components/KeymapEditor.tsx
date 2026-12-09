import { card, primaryButton, secondaryButton, sectionHeading } from "../styles";
import { signal, Text, View } from "nsh";
import { Button, Input } from "nsh/base";
import { Bluetooth } from "skboard-client-native";
import type { KeyboardProfile } from "../products/catalog";

const modifiers = ["Ctrl", "Shift", "Alt", "GUI", "RCtrl", "RShift", "RAlt", "RGUI"];
const keyUsages = new Map<string, number>([
  ...Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890", (key, index): [string, number] => [key, index + 4]),
  ...Array.from({ length: 12 }, (_, index): [string, number] => ["F" + (index + 1), index + 0x3a]),
  ["Enter", 0x28], ["Esc", 0x29], ["Backspace", 0x2a], ["Tab", 0x2b], ["Space", 0x2c],
  ["-", 0x2d], ["=", 0x2e], ["[", 0x2f], ["]", 0x30], ["\\", 0x31],
  [";", 0x33], ["'", 0x34], ["Backquote", 0x35], [",", 0x36], [".", 0x37], ["/", 0x38],
  ["Insert", 0x49], ["Home", 0x4a], ["PageUp", 0x4b], ["Delete", 0x4c],
  ["End", 0x4d], ["PageDown", 0x4e], ["Right", 0x4f], ["Left", 0x50], ["Down", 0x51], ["Up", 0x52],
]);
const hexByte = (value: number) => value.toString(16).padStart(2, "0");

export function encodeKeymap(keyboard: KeyboardProfile, bindings: string[]): string {
  return bindings.map((binding, index) => {
    let mask = 0;
    let usage = 0;
    for (const part of binding.trim() ? binding.split("+") : []) {
      const token = part.trim().toUpperCase();
      const bit = modifiers.findIndex((name) => name.toUpperCase() === token);
      if (bit >= 0) {
        mask |= 1 << bit;
        continue;
      }
      const named = Array.from(keyUsages).find(([name]) => name.toUpperCase() === token);
      const code = named?.[1] ?? (/^0X[0-9A-F]{2}$/.test(token) ? Number(token) : 0);
      if (usage || code < 4 || code > 0x65) {
        throw new Error(keyboard.slots[index].label + " の割り当てを確認してください。");
      }
      usage = code;
    }
    return hexByte(mask) + hexByte(usage);
  }).join("");
}

function decodeKeymap(keyboard: KeyboardProfile, hex: string): string[] {
  return keyboard.slots.map((_, index) => {
    const offset = index * 4;
    const mask = Number.parseInt(hex.slice(offset, offset + 2), 16);
    const usage = Number.parseInt(hex.slice(offset + 2, offset + 4), 16);
    const parts = modifiers.filter((_, bit) => mask & (1 << bit));
    if (usage) {
      const key = Array.from(keyUsages).find(([, code]) => code === usage)?.[0];
      parts.push(key ?? "0x" + hexByte(usage));
    }
    return parts.join("+");
  });
}

export function KeymapEditor(props: { keyboard: KeyboardProfile }) {
  const keyboard = props.keyboard;
  const bindings = signal(keyboard.slots.map((slot) => slot.defaultBinding));
  const selected = signal(0);
  const busy = signal(false);
  const status = signal("初期配列を表示しています。");

  async function transfer(write: boolean) {
    if (busy()) return;
    busy.set(true);
    status.set(write ? "送信中…" : "読み込み中…");
    try {
      const map = write
        ? await Bluetooth.writeKeymap(keyboard.deviceName, encodeKeymap(keyboard, bindings()), keyboard.deviceId ?? null)
        : await Bluetooth.readKeymap(keyboard.deviceName, keyboard.deviceId ?? null);
      bindings.set(decodeKeymap(keyboard, map));
      status.set(write ? "本体への保存を確認しました。" : "本体のキーマップを読み込みました。");
    } catch (error) {
      status.set(error instanceof Error ? error.message : String(error));
    } finally {
      busy.set(false);
    }
  }

  return (
    <View style={{ gap: 16 }}>
      <Text class={sectionHeading} style={{ fontSize: 24 }}>{keyboard.deviceName + " キーマップ"}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start", gap: 16 }}>
        <View class="rounded-xl border border-border bg-muted p-4" style={{ width: 332, maxWidth: "100%", gap: 8 }}>
          <Text class={sectionHeading}>キーを選択</Text>
          {keyboard.slots.map((_, index) => index % keyboard.columns === 0 && (
            <View style={{ flexDirection: "row", gap: 6 }}>
              {keyboard.slots.slice(index, index + keyboard.columns).map(({ label }, offset) => (
                <Button class="rounded-lg border border-input bg-card px-1 py-2 hover:border-primary selected:border-primary selected:bg-accent"
                  style={{ flex: 1, minWidth: 0 }}
                  selectedStyle={{ borderWidth: 2 }}
                  accessibilityLabel={label + " を選択"}
                  selected={selected() === index + offset}
                  onPress={() => selected.set(index + offset)}>
                  <View style={{ alignItems: "center", gap: 4 }}>
                    <Text class="text-muted-foreground" style={{ fontSize: 11 }}>{label}</Text>
                    <Text class={sectionHeading}>{bindings()[index + offset] || "無効"}</Text>
                  </View>
                </Button>
              ))}
            </View>
          ))}
        </View>
        <View class={`${card} p-4`} style={{ maxWidth: "100%", flexGrow: 1, flexBasis: 240, gap: 10 }}>
            <Text class={sectionHeading} style={{ fontSize: 18 }}>割り当て</Text>
            <Text class="text-foreground">{keyboard.slots[selected()].label}</Text>
            <Input
              class="text-foreground rounded-lg border border-input bg-background px-3 py-2"
              accessibilityLabel="キーの割り当て"
              value={bindings()[selected()]}
              readonly={busy()}
              autoCorrect={false}
              autoCapitalize="none"
              onChange={({ value }) => {
                if (!busy()) {
                  bindings.set(bindings().map((binding, slot) => slot === selected() ? value : binding));
                  status.set("未送信の変更があります。");
                }
              }}
            />
            <Text class="text-muted-foreground">例は Ctrl+Shift+A、GUI、F12。空欄にするとキー入力を無効にします。</Text>
        </View>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Button class={secondaryButton} disabled={busy()} onPress={() => { void transfer(false); }}>
          <Text class="text-foreground">本体から読み込む</Text>
        </Button>
        <Button class={primaryButton} disabled={busy()} onPress={() => { void transfer(true); }}>
          <Text class="text-primary-foreground">キーマップを送信</Text>
        </Button>
      </View>
      <Text class="text-foreground">{status()}</Text>
    </View>
  );
}
