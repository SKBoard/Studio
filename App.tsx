import { mount, Scroll, signal, Storage, Text, View } from "nsh";
import { Window } from "nsh/desktop";
import { toopla10, type KeyboardProfile } from "./components/KeymapEditor";
import { ProductListScreen } from "./screens/ProductListScreen";
import { ProductRegistrationScreen } from "./screens/ProductRegistrationScreen";
import { ProductSettingsScreen } from "./screens/ProductSettingsScreen";

const products = [toopla10];
const storageKey = "registered-products";

function App() {
  const registered = signal<string[]>([]);
  const selected = signal<KeyboardProfile | null>(null);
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
          <ProductSettingsScreen keyboard={selected()!} onBack={() => selected.set(null)} />
        ) : registering() ? (
          <ProductRegistrationScreen
            products={products.filter((product) => !registered().includes(product.deviceName))}
            busy={busy()}
            onRegister={(name) => { void register(name); }}
            onBack={() => { registering.set(false); message.set(""); }}
          />
        ) : (
          <ProductListScreen
            products={products.filter((product) => registered().includes(product.deviceName))}
            busy={busy()}
            loadFailed={loadFailed()}
            onRetry={() => { void loadProducts(); }}
            onRegister={() => registering.set(true)}
            onSelect={(product) => selected.set(product)}
          />
        )}
        {message() !== "" && <Text class="text-foreground">{message()}</Text>}
      </View>
    </Scroll>
  );
}

mount(() => <Window id="main">{App}</Window>);
