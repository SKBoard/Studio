import { mount, Scroll, signal, Storage, Text, View } from "nsh";
import { Window } from "nsh/desktop";
import { products, type KeyboardProfile } from "./products/catalog";
import { ProductListScreen } from "./screens/ProductListScreen";
import { ProductRegistrationScreen } from "./screens/ProductRegistrationScreen";
import { ProductSettingsScreen } from "./screens/ProductSettingsScreen";

const storageKey = "registered-products";
type Registration = { name: string; id: string };

function App() {
  const registered = signal<(string | Registration)[]>([]);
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
      if (!Array.isArray(names) || !names.every((entry) =>
        typeof entry === "string" ||
        (entry && typeof entry.name === "string" && typeof entry.id === "string"))) {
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

  const registeredIds = () => registered().flatMap((entry) => typeof entry === "string" ? [] : [entry.id]);

  async function register(name: string, id: string) {
    if (busy() || registeredIds().includes(id)) return;

    busy.set(true);
    message.set("");
    try {
      const entries = registered().filter((entry) => entry !== name);
      entries.push({ name, id });
      await Storage.setItem(storageKey, JSON.stringify(entries));
      registered.set(entries);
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
            registeredIds={registeredIds()}
            busy={busy()}
            onRegister={(name, id) => { void register(name, id); }}
            onBack={() => { registering.set(false); message.set(""); }}
          />
        ) : (
          <ProductListScreen
            products={registered().flatMap((entry) => {
              const name = typeof entry === "string" ? entry : entry.name;
              const product = products.find((definition) => definition.deviceName === name);
              if (!product) return [];
              return [typeof entry === "string" ? product : { ...product, deviceId: entry.id }];
            })}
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
