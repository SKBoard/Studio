import catalog from "./catalog.json";

export type ProductDefinition = {
  deviceName: string;
  bluetoothService: string;
  columns: number;
  previewSlots: number;
  slots: { label: string; defaultBinding: string }[];
};

export type KeyboardProfile = ProductDefinition & { deviceId?: string };

export const products: ProductDefinition[] = catalog;
