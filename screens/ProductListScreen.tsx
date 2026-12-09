import { Text, View } from "nsh";
import { Button } from "nsh/base";
import type { KeyboardProfile } from "../products/catalog";

export function ProductListScreen(props: {
  products: KeyboardProfile[];
  busy: boolean;
  loadFailed: boolean;
  onRetry: () => void;
  onRegister: () => void;
  onSelect: (product: KeyboardProfile) => void;
}) {
  return (
    <View style={{ gap: 20 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <Text class="text-foreground" style={{ fontSize: 22 }}>製品一覧</Text>
        {props.loadFailed ? (
          <Button class="rounded border border-border px-3 py-2" disabled={props.busy}
            onPress={() => props.onRetry()}>
            <Text class="text-foreground">再読み込み</Text>
          </Button>
        ) : (
          <Button class="rounded bg-primary px-3 py-2" disabled={props.busy}
            onPress={() => props.onRegister()}>
            <Text class="text-primary-foreground">製品を登録</Text>
          </Button>
        )}
      </View>
      {props.busy && <Text class="text-foreground">読み込み中…</Text>}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 16 }}>
        {props.products.map((product) => (
          <Button class="rounded-xl border border-border bg-muted p-5" style={{ width: 240 }}
            onPress={() => props.onSelect(product)}>
            <View style={{ gap: 12 }}>
              <View class="rounded-lg bg-background p-4" style={{ alignItems: "center", gap: 4 }}>
                {Array.from({ length: Math.ceil(product.previewSlots / product.columns) }, (_, row) => (
                  <View style={{ flexDirection: "row", gap: 4 }}>
                    {Array.from({ length: Math.min(product.columns, product.previewSlots - row * product.columns) }, () => (
                      <View class="rounded border border-border bg-muted" style={{ width: 22, height: 16 }} />
                    ))}
                  </View>
                ))}
              </View>
              <Text class="text-foreground font-semibold" style={{ fontSize: 20 }}>{product.deviceName}</Text>
              {product.deviceId !== undefined && (
                <Text class="text-foreground" style={{ fontSize: 12 }}>{product.deviceId}</Text>
              )}
              <Text class="text-foreground">キーマップを編集 →</Text>
            </View>
          </Button>
        ))}
      </View>
      {!props.busy && !props.loadFailed && props.products.length === 0 && (
        <Text class="text-foreground">登録済みの製品はありません。</Text>
      )}
    </View>
  );
}
