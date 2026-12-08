import { mount, Scroll, signal, Text, View } from "nsh";
import { Window } from "nsh/desktop";
import { Badge, Bluetooth } from "skboard-client-native";

function App() {
  const status = signal("Unknown");
  const result = signal("No results");

  return (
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
        SKBoard Client
      </Text>

      <Text class="text-foreground">
        {`Bluetooth: ${status()}`}
      </Text>

      <Badge
        label="Check Bluetooth"
        onPress={() => {
          status.set(Bluetooth.status());
        }}
      />

      <Badge
        label="Scan Devices"
        onPress={() => {
          result.set(Bluetooth.scan());
        }}
      />

      <Badge
        label="System Devices"
        onPress={() => {
          result.set(Bluetooth.systemDevices());
        }}
      />

      <Badge
        label="Connect SKBoard"
        onPress={() => {
          result.set(
            Bluetooth.connectByName("Toopla10")
          );
        }}
      />

      <Text
        class="text-foreground"
        style={{ fontSize: 18 }}
      >
        Result
      </Text>

      <Scroll style={{ flex: 1, minHeight: 0 }}>
        <View selectable>
          <Text class="text-foreground" style={{ fontSize: 12 }}>
            {result()}
          </Text>
        </View>
      </Scroll>
    </View>
  );
}

mount(() => <Window id="main">{App}</Window>);
