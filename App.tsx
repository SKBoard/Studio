import { mount, Scroll, signal, Storage, Text, View } from "nsh";
import { Button } from "nsh/base";
import { Window } from "nsh/desktop";
import { Badge, Bluetooth } from "skboard-client-native";
import { KeymapEditor, toopla10 } from "./KeymapEditor";

const products = [toopla10];
const storageKey = "registered-products";

function App() {
  const registered = signal<string[]>([]);
  const selected = signal<(typeof products)[number] | null>(null);
  const registering = signal(false);
  const busy = signal(true);
  const loadFailed = signal(false);
  const message = signal("");

  async function loadProducts() {
    busy.set(true);
    message.set("");
    try {
      const saved = await Storage.getItem(storageKey);
      const names: unknown = JSON.parse(saved ?? "[]");
      if (!Array.isArray(names) || !names.every((name) => typeof name === "string")) {
        throw new Error("Invalid product list");
      }
      registered.set(names);
      loadFailed.set(false);
    } catch {
      loadFailed.set(true);
      message.set("製品一覧を読み込めませんでした。");
    } finally {
      busy.set(false);
    }
  }

  async function register(name: string) {
    if (busy() || registered().includes(name)) return;

    busy.set(true);
    message.set("");
    try {
      const names = [...registered(), name];
      await Storage.setItem(storageKey, JSON.stringify(names));
      registered.set(names);
      registering.set(false);
    } catch {
      message.set("製品を登録できませんでした。もう一度お試しください。");
    } finally {
      busy.set(false);
    }
  }

  void loadProducts();

  return (
    <Scroll class="bg-background" style={{ flex: 1 }}>
      <View style={{ padding: 24, gap: 16 }}>
        <Text class="text-foreground" style={{ fontSize: 28 }}>SKBoard Studio</Text>
        {selected() ? (
          <ProductSettings keyboard={selected()!} onBack={() => selected.set(null)} />
        ) : registering() ? (
          <View style={{ gap: 12 }}>
            <Text class="text-foreground" style={{ fontSize: 22 }}>製品登録</Text>
            {products.filter((product) => !registered().includes(product.deviceName)).map((product) => (
              <Button class="rounded bg-primary px-3 py-2"
                disabled={busy()} onPress={() => { void register(product.deviceName); }}>
                <Text class="text-primary-foreground">{product.deviceName + " を登録"}</Text>
              </Button>
            ))}
            {products.every((product) => registered().includes(product.deviceName)) && (
              <Text class="text-foreground">対応製品はすべて登録済みです。</Text>
            )}
            <Button class="rounded border border-border px-3 py-2" disabled={busy()}
              onPress={() => { registering.set(false); message.set(""); }}>
              <Text class="text-foreground">製品一覧に戻る</Text>
            </Button>
          </View>
        ) : (
          <View style={{ gap: 20 }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
              <Text class="text-foreground" style={{ fontSize: 22 }}>製品一覧</Text>
              {loadFailed() ? (
                <Button class="rounded border border-border px-3 py-2" disabled={busy()}
                  onPress={() => { void loadProducts(); }}>
                  <Text class="text-foreground">再読み込み</Text>
                </Button>
              ) : (
                <Button class="rounded bg-primary px-3 py-2" disabled={busy()}
                  onPress={() => registering.set(true)}>
                  <Text class="text-primary-foreground">製品を登録</Text>
                </Button>
              )}
            </View>
            {busy() && <Text class="text-foreground">読み込み中…</Text>}
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 16 }}>
              {products.filter((product) => registered().includes(product.deviceName)).map((product) => (
                <Button class="rounded-xl border border-border bg-muted p-5" style={{ width: 240 }}
                  onPress={() => selected.set(product)}>
                  <View style={{ gap: 12 }}>
                    <View class="rounded-lg bg-background p-4" style={{ alignItems: "center", gap: 4 }}>
                      {Array.from({ length: 4 }, () => (
                        <View style={{ flexDirection: "row", gap: 4 }}>
                          {Array.from({ length: 3 }, () => (
                            <View class="rounded border border-border bg-muted" style={{ width: 22, height: 16 }} />
                          ))}
                        </View>
                      ))}
                    </View>
                    <Text class="text-foreground font-semibold" style={{ fontSize: 20 }}>{product.deviceName}</Text>
                    <Text class="text-foreground">キーマップを編集 →</Text>
                  </View>
                </Button>
              ))}
            </View>
            {!busy() && !loadFailed() && !products.some((product) => registered().includes(product.deviceName)) && (
              <Text class="text-foreground">登録済みの製品はありません。</Text>
            )}
          </View>
        )}
        {message() !== "" && <Text class="text-foreground">{message()}</Text>}
      </View>
    </Scroll>
  );
}

function ProductSettings(props: { keyboard: typeof toopla10; onBack: () => void }) {
  const status = signal("未確認");
  const result = signal("結果はありません");
  const showBluetooth = signal(false);

  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 8 }}>
        <Button class="rounded border border-border px-3 py-2" onPress={() => props.onBack()}>
          <Text class="text-foreground">製品一覧に戻る</Text>
        </Button>
        <Button class="rounded border border-border px-3 py-2" expanded={showBluetooth()}
          onPress={() => showBluetooth.set(!showBluetooth())}>
          <Text class="text-foreground">Bluetooth の診断</Text>
        </Button>
      </View>
      <KeymapEditor keyboard={props.keyboard} />
      {showBluetooth() && (
        <View class="rounded-xl border border-border bg-muted p-4" style={{ gap: 12 }}>
          <Text class="text-foreground">{`Bluetooth: ${status()}`}</Text>
          <Badge label="Bluetooth の状態を確認" onPress={() => status.set(Bluetooth.status())} />
          <Badge label="デバイスを検索" onPress={() => result.set(Bluetooth.scan())} />
          <Badge label="システムのデバイス一覧" onPress={() => result.set(Bluetooth.systemDevices())} />
          <Badge label={props.keyboard.deviceName + " に接続"}
            onPress={() => result.set(Bluetooth.connectByName(props.keyboard.deviceName))} />
          <Text class="text-foreground" style={{ fontSize: 18 }}>結果</Text>
          <Scroll style={{ maxHeight: 130 }}>
            <View selectable>
              <Text class="text-foreground" style={{ fontSize: 12 }}>{result()}</Text>
            </View>
          </Scroll>
        </View>
      )}
    </View>
  );
}

mount(() => <Window id="main">{App}</Window>);
