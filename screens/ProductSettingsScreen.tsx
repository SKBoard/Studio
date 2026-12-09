import { Scroll, signal, Text, View } from "nsh";
import { Button } from "nsh/base";
import { Badge, Bluetooth } from "skboard-client-native";
import { KeymapEditor } from "../components/KeymapEditor";
import type { KeyboardProfile } from "../products/catalog";


export function ProductSettingsScreen(props: { keyboard: KeyboardProfile; onBack: () => void }) {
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
            onPress={() => result.set(props.keyboard.deviceId !== undefined
              ? Bluetooth.connect(props.keyboard.deviceId)
              : Bluetooth.connectByName(props.keyboard.deviceName))} />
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
