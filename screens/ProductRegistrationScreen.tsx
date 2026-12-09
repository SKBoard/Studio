import { Text, View } from "nsh";
import { Button } from "nsh/base";
import type { KeyboardProfile } from "../components/KeymapEditor";

export function ProductRegistrationScreen(props: {
  products: KeyboardProfile[];
  busy: boolean;
  onRegister: (name: string) => void;
  onBack: () => void;
}) {
  return (
    <View style={{ gap: 12 }}>
      <Text class="text-foreground" style={{ fontSize: 22 }}>製品登録</Text>
      {props.products.map((product) => (
        <Button class="rounded bg-primary px-3 py-2"
          disabled={props.busy} onPress={() => props.onRegister(product.deviceName)}>
          <Text class="text-primary-foreground">{product.deviceName + " を登録"}</Text>
        </Button>
      ))}
      {props.products.length === 0 && (
        <Text class="text-foreground">対応製品はすべて登録済みです。</Text>
      )}
      <Button class="rounded border border-border px-3 py-2" disabled={props.busy}
        onPress={() => props.onBack()}>
        <Text class="text-foreground">製品一覧に戻る</Text>
      </Button>
    </View>
  );
}
