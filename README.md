# SKBoard Studio

SKBoard Studio は、SKBoardのキー割り当てを簡単にカスタマイズできるアプリです。

## 特徴

- Bluetooth アダプターの状態を確認し、周辺の BLE デバイスを検索できます。OS が認識しているデバイスも一覧表示できます。
- キーボード本体からキーマップを読み込み、キーやロータリーエンコーダーの割り当てを編集して本体に保存できます。
- `Ctrl+Shift+A` のようなキーの組み合わせや、`GUI` のような修飾キー単体を割り当てられます。空欄にすると、その入力を無効にできます。

## 環境

| 用途               | 必要なもの                                                             |
| ------------------ | ---------------------------------------------------------------------- |
| 開発               | NSH CLI 0.8.1、Rust と Cargo（Rust 2024 Edition 対応のツールチェーン） |
| Windows でのビルド | MSVC ツールチェーンと Windows SDK                                      |
| 実機での操作       | SKBoardが提供しているファームウェア搭載のキーボード                    |

開発コマンドは Windows を例にしています。UI は NSH の TSX で実装し、実機との BLE 通信は Rust のネイティブモジュールが担当します。

## 開発

### 起動

リポジトリのルートで実行します。

```sh
nsh run --target windows
```

初回の実行で、Rust のネイティブモジュールから TypeScript の型定義が `.nsh/types/` に生成されます。起動中に TSX を編集すると画面に変更が反映され、Rust を編集すると再ビルド後にアプリが再起動します。

実機を操作するには、PC の Bluetooth をオンにして `Toopla10` の電源を入れます。「製品を登録」から Bluetooth をスキャンし、見つかった製品を選びます。製品一覧から設定を開き、「本体から読み込む」で現在の割り当てを取得し、編集後に「キーマップを送信」で保存します。Toopla10 の USB 端子は充電用です。

### 型チェックとテスト

```sh
nsh check
nsh test
cargo test --manifest-path ext/skboard-client-native/Cargo.toml
```

`nsh check` の初回実行時は、型チェッカーを取得するために npm レジストリへの接続が必要です。`nsh test` はエディターの表示とキーマップのエンコードを確認し、`cargo test` は Rust 側の処理を確認します。

### パッケージ作成

```sh
nsh package --target windows
```

既定の出力先は `.nsh/out/` です。

### 主なファイル

| ファイル・ディレクトリ       | 役割                                                                 |
| ---------------------------- | -------------------------------------------------------------------- |
| `App.tsx`                    | アプリの起点。画面遷移と製品登録データの保存を管理                   |
| `screens/`                  | 製品一覧、製品登録、製品設定の画面コンポーネント                       |
| `products/catalog.json`      | 対応製品の名前、Bluetooth 検出情報、キー配置、初期割り当て           |
| `components/KeymapEditor.tsx` | 割り当て編集と HID キーマップの変換                                  |
| `App.test.tsx`               | エディターの表示とキーマップ変換のテスト                             |
| `ext/skboard-client-native/` | TSX に公開する Rust モジュールと BLE 通信の実装                      |
| `vendor/nsh-bluetooth/`      | Rust モジュールが参照する BLE ライブラリ                             |
| `nsh.json`                   | アプリ情報とネイティブモジュールの依存設定                           |

### 製品定義

`products/catalog.json` の配列に製品ごとの定義を置きます。`deviceName` は Bluetooth 名と保存済み登録の照合に使います。`bluetoothService` はスキャン時に照合するサービス UUID、`columns` と `previewSlots` は画面上の配置です。`slots` はファームウェアの送受信順に並べ、各項目に `label` と `defaultBinding` を指定します。

JSON はアプリのビルドに含まれます。別のキーマップ通信方式を使う機種を追加する場合は、ネイティブ側にも対応が必要です。

## ライセンス

SKBoard Studio のソースコードは [MIT License](LICENSE) で公開しています。
