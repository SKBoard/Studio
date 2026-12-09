//! The app's Rust, an nshm of its own (`nsh.json` `"dependencies"`): what
//! `App.tsx` imports from `skboard-client-native`. Their TypeScript declarations are
//! generated from these types into `.nsh/types/skboard-client-native.d.ts`.

mod ble;

use nsh_base::theme;
use nsh_core::prelude::*;

/// What the nshm exports to TSX, imported from `skboard-client-native`.
#[native_module("skboard-client-native")]
fn native(registry: &mut Registry) {
    registry
        .register::<Badge>()
        .module::<Format>()
        .class::<Counter>()
        .module::<Bluetooth>();
}

// A component: `<Badge label="…" onPress={…} />`. The function's doc comment
// is the component's in TS, the fields' its props'.
/// The props of [`Badge`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct BadgeProps {
    /// The text.
    pub label: Prop<SharedString>,
}

/// The events of a [`Badge`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum BadgeEvent {
    /// The badge was pressed.
    Press,
}

/// A pill with a label; pressing it reports `onPress`.
#[component]
pub fn Badge(props: BadgeProps, cx: Scope<BadgeEvent>) -> impl IntoElement {
    view()
        .px_4()
        .py_2()
        .rounded_full()
        .bg(move || theme().primary)
        .active(|s| s.bg(move || theme().primary.opacity(0.9)))
        .on_press(move || cx.emit(BadgeEvent::Press))
        .child(text(props.label).text_color(move || theme().primary_foreground))
}

/// Text helpers.
#[module]
pub struct Format;

// A module: `Format.times(3)`. The struct's doc comment is the module's in
// TS (`#[module]` on it and on this block).
#[module]
impl Format {
    /// "once", "twice", "3 times".
    pub fn times(count: u32) -> String {
        match count {
            1 => "once".to_owned(),
            2 => "twice".to_owned(),
            n => format!("{n} times"),
        }
    }
}

/// A count kept in Rust.
#[class]
pub struct Counter {
    count: u32,
}

// A class: `new Counter()`, `counter.increment()`, `counter.count`.
#[class]
impl Counter {
    /// A counter at 0.
    pub fn new() -> Self {
        Counter { count: 0 }
    }

    /// Adds one; the new count.
    pub fn increment(&mut self) -> u32 {
        self.count += 1;
        self.count
    }

    /// The count.
    #[getter]
    pub fn count(&self) -> u32 {
        self.count
    }
}

/// Bluetooth utilities.
#[module]
pub struct Bluetooth;

#[module]
impl Bluetooth {
    pub fn status() -> String {
        ble::run(ble::status())
    }

    pub fn scan() -> String {
        ble::run(ble::scan())
    }

    pub fn system_devices() -> String {
        ble::run(ble::system_devices())
    }

    pub fn connect(id: String) -> String {
        ble::run(ble::connect(id))
    }

    pub fn connect_by_name(name: String) -> String {
        ble::run(ble::connect_by_name(name))
    }

    /// Scan for nearby or connected Bluetooth devices, grouped in catalog order.
    pub async fn scan_products(
        names: Vec<String>,
        services: Vec<String>,
    ) -> Result<Vec<Vec<String>>, JsError> {
        if names.len() != services.len() {
            return Err(JsError::Error(
                "製品名とサービスの件数が一致しません。".into(),
            ));
        }
        ble::scan_products(names, services)
            .await
            .map_err(JsError::Error)
    }

    pub async fn read_keymap(
        device_name: String,
        device_id: Option<String>,
    ) -> Result<String, JsError> {
        ble::keymap(device_name, device_id, None)
            .await
            .map_err(JsError::Error)
    }

    pub async fn write_keymap(
        device_name: String,
        hex: String,
        device_id: Option<String>,
    ) -> Result<String, JsError> {
        ble::keymap(device_name, device_id, Some(hex))
            .await
            .map_err(JsError::Error)
    }
}
