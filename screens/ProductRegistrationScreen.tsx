import { card, detailText, primaryButton, screenHeading, secondaryButton, sectionHeading } from "../styles";
import { signal, Text, View } from "nsh";
import { Button } from "nsh/base";
import { Bluetooth } from "skboard-client-native";
import { products } from "../products/catalog";

export function ProductRegistrationScreen(props: {
  registeredIds: string[];
  busy: boolean;
  onRegister: (name: string, id: string) => void;
  onBack: () => void;
}) {
  const devices = signal<{ name: string; id: string }[]>([]);
  const scanning = signal(false);
  const scanned = signal(false);
  const error = signal("");

  async function scan() {
    if (scanning() || props.busy) return;
    scanning.set(true);
    scanned.set(false);
    error.set("");
    devices.set([]);
    try {
      const groups = await Bluetooth.scanProducts(
        products.map((product) => product.deviceName),
        products.map((product) => product.bluetoothService),
      );
      devices.set(products.flatMap((product, index) =>
        groups[index].map((id) => ({ name: product.deviceName, id }))));
      scanned.set(true);
    } catch (reason) {
      error.set(reason instanceof Error ? reason.message : String(reason));
    } finally {
      scanning.set(false);
    }
  }

  return (
    <View style={{ gap: 12 }}>
      <Text class={sectionHeading} style={screenHeading}>製品登録</Text>
      <View class={`${card} p-5`} style={{ gap: 12, alignItems: "flex-start" }}>
        <Text class="text-muted-foreground">本体の電源を入れ、Bluetooth で検索してください。</Text>
        <Button class={primaryButton}
          disabled={scanning() || props.busy} onPress={() => { void scan(); }}>
          <Text class="text-primary-foreground">Bluetooth をスキャン</Text>
        </Button>
        {scanning() && <Text class="text-muted-foreground">対応する製品を検索中…</Text>}
        {error() !== "" && <Text class="text-destructive">{error()}</Text>}
      </View>
      {devices().map(({ name, id }) => (
        <Button class="rounded-lg border border-border bg-card px-4 py-3 hover:border-primary"
          disabled={props.busy || props.registeredIds.includes(id)} onPress={() => props.onRegister(name, id)}>
          <View style={{ gap: 4 }}>
            <Text class="text-primary font-semibold">
              {name + (props.registeredIds.includes(id) ? " は登録済み" : " を登録")}
            </Text>
            <Text class="text-muted-foreground" style={detailText}>{id}</Text>
          </View>
        </Button>
      ))}
      {scanned() && devices().length === 0 && (
        <Text class="text-muted-foreground">対応する製品が見つかりませんでした。</Text>
      )}
      <Button class={secondaryButton} style={{ alignSelf: "flex-start" }} disabled={scanning() || props.busy}
        onPress={() => props.onBack()}>
        <Text class="text-foreground">製品一覧に戻る</Text>
      </Button>
    </View>
  );
}
