import { mount, Scroll, signal, Text, View } from "nsh";
import { Window } from "nsh/desktop";
import { Badge, Bluetooth } from "skboard-client-native";
import { KeymapEditor, toopla10 } from "./KeymapEditor";

function App() {
  const status = signal("未確認");
  const result = signal("結果はありません");

  return (
    <Scroll style={{ flex: 1 }}>
      <View
        style={{
          flex: 1,
          padding: 24,
          gap: 16,
        }}
      >
        <Text
          class="text-foreground"
          style={{ fontSize: 28 }}
        >
          SKBoard Studio
        </Text>

        <Text class="text-foreground">
          {`Bluetooth: ${status()}`}
        </Text>

        <Badge
          label="Bluetooth の状態を確認"
          onPress={() => {
            status.set(Bluetooth.status());
          }}
        />

        <Badge
          label="デバイスを検索"
          onPress={() => {
            result.set(Bluetooth.scan());
          }}
        />

        <Badge
          label="システムのデバイス一覧"
          onPress={() => {
            result.set(Bluetooth.systemDevices());
          }}
        />

        <Badge
          label="SKBoard に接続"
          onPress={() => {
            result.set(
              Bluetooth.connectByName(toopla10.deviceName)
            );
          }}
        />

        <Text
          class="text-foreground"
          style={{ fontSize: 18 }}
        >
          結果
        </Text>

        <Scroll style={{ maxHeight: 130 }}>
          <View selectable>
            <Text class="text-foreground" style={{ fontSize: 12 }}>
              {result()}
            </Text>
          </View>
        </Scroll>

        <KeymapEditor keyboard={toopla10} />
      </View>
    </Scroll>
  );
}

mount(() => <Window id="main">{App}</Window>);
