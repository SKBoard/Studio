use nsh_bluetooth::{Central, ConnectOptions, DeviceId, ScanFilter};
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

    let options = ConnectOptions {
        timeout: Some(Duration::from_secs(10)),
        max_attempts: 1,
    };

    match device.is_connected().await {
        Ok(true) => {}

        _ => {
            if let Err(error) = device.connect(options).await {
                return format!("Connection failed: {error:?}");
            }
        }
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
