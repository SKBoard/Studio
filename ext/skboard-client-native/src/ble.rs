use nsh_bluetooth::{
    Central, Characteristic, ConnectOptions, Device, DeviceId, ScanFilter, WriteType,
};
use std::collections::BTreeSet;
use std::future::Future;
use std::sync::LazyLock;
use std::time::Duration;
use tokio::runtime::Runtime;

// ----------------------------------------
// Runtime & Central
// ----------------------------------------

static RUNTIME: LazyLock<Runtime> =
    LazyLock::new(|| Runtime::new().expect("Failed to create runtime"));

static CENTRAL: LazyLock<Central> = LazyLock::new(Central::platform_central);
static KEYMAP_TRANSFER: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

pub fn run<F: Future>(future: F) -> F::Output {
    RUNTIME.block_on(future)
}

// ----------------------------------------
// Bluetooth status
// ----------------------------------------

pub async fn status() -> String {
    if !CENTRAL.is_supported().await {
        return "Bluetooth is not supported".to_owned();
    }

    match CENTRAL.state().await {
        Ok(state) => format!("{state:?}"),
        Err(error) => format!("Error: {error:?}"),
    }
}

// ----------------------------------------
// BLE scan
// ----------------------------------------

pub async fn scan() -> String {
    let mut stream = match CENTRAL.scan(ScanFilter::default()).await {
        Ok(stream) => stream,
        Err(error) => return format!("Scan failed: {error:?}"),
    };

    let mut devices = BTreeSet::new();

    let _ = tokio::time::timeout(Duration::from_secs(5), async {
        while let Some(result) = stream.recv().await {
            devices.insert(format!("{result:?}"));
        }
    })
    .await;

    stream.stop().await;

    if devices.is_empty() {
        "No devices found".to_owned()
    } else {
        devices.into_iter().collect::<Vec<_>>().join("\n\n")
    }
}

pub async fn scan_products(
    names: Vec<String>,
    services: Vec<String>,
) -> Result<Vec<Vec<String>>, String> {
    RUNTIME
        .spawn(async move {
            let mut stream = CENTRAL
                .scan(ScanFilter::default())
                .await
                .map_err(|error| format!("Bluetooth のスキャンを開始できませんでした。{error}"))?;
            let mut ids = vec![BTreeSet::new(); names.len()];
            let _ = tokio::time::timeout(Duration::from_secs(5), async {
                while let Some(result) = stream.recv().await {
                    let product = names
                        .iter()
                        .position(|name| {
                            result.name.as_deref() == Some(name.as_str())
                                || result.advertisement.local_name.as_deref() == Some(name.as_str())
                        })
                        .or_else(|| {
                            let mut matches = services.iter().enumerate().filter(|(_, service)| {
                                result
                                    .advertisement
                                    .service_uuids
                                    .iter()
                                    .any(|uuid| uuid.as_str() == service.as_str())
                            });
                            let (index, _) = matches.next()?;
                            matches.next().is_none().then_some(index)
                        });
                    if let Some(index) = product {
                        ids[index].insert(result.id.as_str().to_owned());
                    }
                }
            })
            .await;
            stream.stop().await;

            if let Ok(devices) = CENTRAL.system_devices(&[]).await {
                for info in devices {
                    if let Some(index) = names
                        .iter()
                        .position(|name| info.name.as_deref() == Some(name.as_str()))
                        && matches!(CENTRAL.device(&info.id).is_connected().await, Ok(true))
                    {
                        ids[index].insert(info.id.as_str().to_owned());
                    }
                }
            }
            Ok(ids
                .into_iter()
                .map(|group| group.into_iter().collect())
                .collect())
        })
        .await
        .map_err(|error| error.to_string())?
}

// ----------------------------------------
// System devices
// ----------------------------------------

pub async fn system_devices() -> String {
    match CENTRAL.system_devices(&[]).await {
        Ok(devices) if devices.is_empty() => "No system devices found".to_owned(),

        Ok(devices) => devices
            .iter()
            .map(|device| {
                format!(
                    "Name: {}\nID: {}",
                    device.name.as_deref().unwrap_or("Unknown"),
                    device.id.as_str()
                )
            })
            .collect::<Vec<_>>()
            .join("\n\n"),

        Err(error) => format!("Error: {error:?}"),
    }
}

// ----------------------------------------
// Connect
// ----------------------------------------

pub async fn connect(id: String) -> String {
    let id = DeviceId::new(id);
    let device = CENTRAL.device(&id);

    if let Err(error) = ensure_connected(&device).await {
        return format!("Connection failed: {error:?}");
    }

    match device.discover_services().await {
        Ok(services) => {
            format!("Connected!\n\nServices:\n{services:#?}")
        }

        Err(error) => {
            format!("Service discovery failed: {error:?}")
        }
    }
}

// ----------------------------------------
// Connect by device name
// ----------------------------------------

pub async fn connect_by_name(name: String) -> String {
    let devices = match CENTRAL.system_devices(&[]).await {
        Ok(devices) => devices,
        Err(error) => return format!("Error: {error:?}"),
    };

    let device = devices
        .into_iter()
        .find(|device| device.name.as_deref() == Some(name.as_str()));

    match device {
        Some(device) => connect(device.id.as_str().to_owned()).await,

        None => {
            format!("Device not found: {name}")
        }
    }
}

async fn ensure_connected(device: &Device) -> Result<(), nsh_bluetooth::BluetoothError> {
    if matches!(device.is_connected().await, Ok(true)) {
        return Ok(());
    }
    device
        .connect(ConnectOptions {
            timeout: Some(Duration::from_secs(10)),
            max_attempts: 1,
        })
        .await
}

const MAP_VERSION: u8 = 1;
const HALF_SIZE: usize = 14;
const MAP_SIZE: usize = 2 * HALF_SIZE;
const MAP_SERVICE: &str = "ebc55f10-15da-41a3-9e21-42af913ef7ab";
const MAP_CHARACTERISTICS: [&str; 2] = [
    "ebc55f11-15da-41a3-9e21-42af913ef7ab",
    "ebc55f12-15da-41a3-9e21-42af913ef7ab",
];

fn valid_map(bytes: &[u8]) -> bool {
    bytes.len() == MAP_SIZE
        && bytes
            .chunks_exact(2)
            .all(|binding| matches!(binding[1], 0 | 4..=0x65))
}

fn decode_map(hex: &str) -> Result<Vec<u8>, String> {
    if hex.len() == 2 * MAP_SIZE && hex.bytes().all(|byte| byte.is_ascii_hexdigit()) {
        let bytes: Vec<_> = (0..hex.len())
            .step_by(2)
            .map(|index| u8::from_str_radix(&hex[index..index + 2], 16).unwrap())
            .collect();
        if valid_map(&bytes) {
            return Ok(bytes);
        }
    }
    Err("キーマップの形式が正しくありません。".into())
}

async fn read_map(
    device: &Device,
    characteristics: &[&Characteristic; 2],
) -> Result<Vec<u8>, String> {
    let mut map = Vec::with_capacity(MAP_SIZE);
    for characteristic in characteristics {
        let packet = device
            .read_characteristic(characteristic)
            .await
            .map_err(|error| format!("キーマップの読み込みに失敗しました。{error}"))?;
        if packet.len() != 1 + HALF_SIZE || packet[0] != MAP_VERSION {
            return Err("対応していないキーマップ形式です。".into());
        }
        map.extend_from_slice(&packet[1..]);
    }
    if !valid_map(&map) {
        return Err("本体のキーマップに無効なキーコードがあります。".into());
    }
    Ok(map)
}

pub async fn keymap(
    device_name: String,
    device_id: Option<String>,
    hex: Option<String>,
) -> Result<String, String> {
    let desired = hex.as_deref().map(decode_map).transpose()?;
    let job = RUNTIME.spawn(async move {
        let _transfer = KEYMAP_TRANSFER.lock().await;
        tokio::time::timeout(
            Duration::from_secs(20),
            exchange_map(&device_name, device_id, desired),
        )
        .await
        .map_err(|_| "キーマップ通信がタイムアウトしました。".to_owned())?
    });
    job.await.map_err(|error| error.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn decodes_all_fourteen_bindings() {
        let mut hex = "0000".repeat(14);
        hex.replace_range(0..4, "8304");
        hex.replace_range(52..56, "0065");
        let decoded = decode_map(&hex).unwrap();
        assert_eq!(&decoded[..2], &[0x83, 0x04]);
        assert_eq!(&decoded[26..], &[0, 0x65]);
    }

    #[test]
    fn rejects_truncated_maps_and_invalid_usages() {
        assert!(decode_map(&"0000".repeat(13)).is_err());
        assert!(decode_map(&("0000".repeat(13) + "0003")).is_err());
        assert!(decode_map(&("0000".repeat(13) + "0066")).is_err());
        assert!(decode_map(&("0000".repeat(13) + "00zz")).is_err());
    }
}

async fn exchange_map(
    device_name: &str,
    device_id: Option<String>,
    desired: Option<Vec<u8>>,
) -> Result<String, String> {
    let id = match device_id {
        Some(id) => DeviceId::new(id),
        None => find_device_by_name(device_name).await?,
    };
    let device = CENTRAL.device(&id);
    exchange_device_map(&device, desired).await
}

async fn find_device_by_name(device_name: &str) -> Result<DeviceId, String> {
    let devices = CENTRAL
        .system_devices(&[])
        .await
        .map_err(|error| error.to_string())?;
    let mut candidates = devices
        .into_iter()
        .filter(|device| device.name.as_deref() == Some(device_name));
    let target = candidates.next().ok_or_else(|| {
        format!("{device_name} が見つかりません。OS の Bluetooth 設定を確認してください。")
    })?;
    if candidates.next().is_some() {
        return Err(format!("同じ名前の {device_name} が複数登録されています。"));
    }
    Ok(target.id)
}

async fn exchange_device_map(device: &Device, desired: Option<Vec<u8>>) -> Result<String, String> {
    ensure_connected(device)
        .await
        .map_err(|error| format!("接続できませんでした。{error}"))?;
    let services = device
        .discover_services()
        .await
        .map_err(|error| format!("サービスの検出に失敗しました。{error}"))?;
    let service = services
        .iter()
        .find(|service| service.uuid.as_str() == MAP_SERVICE)
        .ok_or("キーマップ用サービスが見つかりません。対応ファームウェアを確認してください。")?;
    let [Some(first), Some(second)] = MAP_CHARACTERISTICS.map(|id| {
        service
            .characteristics
            .iter()
            .find(|c| c.uuid.as_str() == id)
    }) else {
        return Err("キーマップ用の特性が見つかりません。".into());
    };
    let characteristics = [first, second];

    let map = if let Some(desired) = desired {
        for (characteristic, half) in characteristics.iter().zip(desired.chunks_exact(HALF_SIZE)) {
            let mut packet = [MAP_VERSION; 1 + HALF_SIZE];
            packet[1..].copy_from_slice(half);
            device
                .write_characteristic(characteristic, &packet, WriteType::WithResponse)
                .await
                .map_err(|error| format!("キーマップの送信に失敗しました。{error}"))?;
        }
        let deadline = tokio::time::Instant::now() + Duration::from_secs(2);
        loop {
            let actual = read_map(device, &characteristics).await?;
            if actual == desired {
                break actual;
            }
            if tokio::time::Instant::now() >= deadline {
                return Err("本体への保存を確認できませんでした。".into());
            }
            tokio::time::sleep(Duration::from_millis(100)).await;
        }
    } else {
        read_map(device, &characteristics).await?
    };
    Ok(map.iter().map(|byte| format!("{byte:02x}")).collect())
}
