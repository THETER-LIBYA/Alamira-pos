import QRCode from 'qrcode';
import { Invoice, PaymentMethod, ThermalPaperWidth } from '../types/pos';
import { bitsToBarRects, encodeBarcodePattern } from './barcodeGenerator';
import { calculateInvoiceTotals, formatMoney } from './posEngine';

/* ============================================================================
 * Web Bluetooth, Web Serial & ESC/POS Thermal Hardware Bridge
 * Supports Arabic RTL receipts & labels via 1-bit monochrome GS v 0 raster graphics
 * ============================================================================ */

export const BLE_THERMAL_PRINTER_SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb', // Standard BLE POS Printer (Rongta, Xprinter, Goojprt, etc.)
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2', // Star / Custom Thermal BLE
  '49535343-fe7d-4ae5-8fa9-9fafd205e455', // ISSC / Microchip Transparent UART
  '0000ffe0-0000-1000-8000-00805f9b34fb', // HM-10 / JDY / SPP-over-BLE
  '0000ff00-0000-1000-8000-00805f9b34fb', // Generic Chinese BLE thermal
  '0000ae30-0000-1000-8000-00805f9b34fb', // Cat/Mini thermal printer
];

export interface HardwareCapabilities {
  webBluetoothSupported: boolean;
  webSerialSupported: boolean;
  isSecureContext: boolean;
}

export function detectHardwareCapabilities(): HardwareCapabilities {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      webBluetoothSupported: false,
      webSerialSupported: false,
      isSecureContext: false,
    };
  }
  const nav = navigator as Navigator & {
    bluetooth?: unknown;
    serial?: unknown;
  };
  return {
    webBluetoothSupported: Boolean(nav.bluetooth),
    webSerialSupported: Boolean(nav.serial),
    isSecureContext: Boolean(window.isSecureContext),
  };
}

interface BluetoothCharacteristicLike {
  properties?: {
    write?: boolean;
    writeWithoutResponse?: boolean;
    notify?: boolean;
  };
  writeValue?: (data: BufferSource) => Promise<void>;
  writeValueWithoutResponse?: (data: BufferSource) => Promise<void>;
  startNotifications?: () => Promise<unknown>;
  addEventListener?: (event: string, listener: (e: Event) => void) => void;
  value?: DataView;
}

interface BluetoothDeviceLike {
  id: string;
  name?: string;
  gatt?: {
    connected: boolean;
    connect: () => Promise<{
      getPrimaryServices: () => Promise<
        {
          uuid: string;
          getCharacteristics: () => Promise<BluetoothCharacteristicLike[]>;
        }[]
      >;
    }>;
    disconnect: () => void;
  };
  addEventListener?: (event: string, listener: () => void) => void;
}

interface SerialPortLike {
  open: (options: { baudRate: number }) => Promise<void>;
  close: () => Promise<void>;
  writable?: WritableStream<Uint8Array>;
  readable?: ReadableStream<Uint8Array>;
}

export interface ConnectedBluetoothPrinter {
  kind: 'bluetooth';
  id: string;
  name: string;
  device: BluetoothDeviceLike;
  characteristic: BluetoothCharacteristicLike;
}

export interface ConnectedSerialDevice {
  kind: 'serial';
  name: string;
  port: SerialPortLike;
  baudRate: number;
}

export type ConnectedPrinterTransport = ConnectedBluetoothPrinter | ConnectedSerialDevice;

export async function connectBluetoothThermalPrinter(): Promise<ConnectedBluetoothPrinter> {
  const nav = navigator as Navigator & {
    bluetooth?: {
      requestDevice: (opts: {
        acceptAllDevices?: boolean;
        optionalServices?: string[];
      }) => Promise<BluetoothDeviceLike>;
    };
  };

  if (!nav.bluetooth) {
    throw new Error('متصفحك الحالي لا يدعم Web Bluetooth — استخدم Chrome أو Android أو اربط طابعة USB/الطباعة النظامية');
  }

  const device = await nav.bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: BLE_THERMAL_PRINTER_SERVICES,
  });

  if (!device.gatt) {
    throw new Error('الجهاز المختار لا يدعم بروتوكول BLE GATT');
  }

  const server = await device.gatt.connect();
  const services = await server.getPrimaryServices();

  let writeChar: BluetoothCharacteristicLike | null = null;

  for (const service of services) {
    try {
      const chars = await service.getCharacteristics();
      for (const c of chars) {
        if (c.properties?.writeWithoutResponse || c.properties?.write) {
          writeChar = c;
          break;
        }
      }
      if (writeChar) break;
    } catch {
      // Skip protected/non-matching service
    }
  }

  if (!writeChar) {
    device.gatt.disconnect();
    throw new Error('تعذر العثور على قناة كتابة ESC/POS في جهاز البلوتوث المحدد');
  }

  return {
    kind: 'bluetooth',
    id: device.id,
    name: device.name || 'طابعة حرارية بلوتوث',
    device,
    characteristic: writeChar,
  };
}

export async function connectSerialThermalPrinter(
  baudRate = 9600
): Promise<ConnectedSerialDevice> {
  const nav = navigator as Navigator & {
    serial?: {
      requestPort: () => Promise<SerialPortLike>;
    };
  };
  if (!nav.serial) {
    throw new Error('متصفحك الحالي لا يدعم Web Serial لربط طابعات USB/COM مباشرة');
  }
  const port = await nav.serial.requestPort();
  await port.open({ baudRate });
  return {
    kind: 'serial',
    name: `طابعة USB/Serial (${baudRate})`,
    port,
    baudRate,
  };
}

export async function writeBytesToPrinter(
  transport: ConnectedPrinterTransport,
  bytes: Uint8Array
): Promise<void> {
  if (transport.kind === 'serial') {
    if (!transport.port.writable) {
      throw new Error('منفذ الطابعة التسلسلي غير جاهز للكتابة');
    }
    const writer = transport.port.writable.getWriter();
    try {
      const chunkSize = 512;
      for (let i = 0; i < bytes.length; i += chunkSize) {
        await writer.write(bytes.slice(i, i + chunkSize));
      }
    } finally {
      writer.releaseLock();
    }
    return;
  }

  // Bluetooth GATT chunked write (safe 100-byte MTU chunks for cross-Android/printer compatibility)
  if (!transport.device.gatt?.connected) {
    throw new Error('انقطع اتصال الطابعة البلوتوث — أعد الاقتران');
  }

  const char = transport.characteristic;
  const chunkSize = 100;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const chunk = bytes.slice(offset, offset + chunkSize);
    if (char.properties?.writeWithoutResponse && char.writeValueWithoutResponse) {
      await char.writeValueWithoutResponse(chunk);
    } else if (char.writeValue) {
      await char.writeValue(chunk);
    } else {
      throw new Error('خاصية الكتابة على البلوتوث غير مدعومة');
    }
    // Small pacing delay prevents BLE printer buffer overflow on long receipts
    await new Promise((resolve) => setTimeout(resolve, 18));
  }
}

export async function connectSerialBarcodeScanner(
  onScan: (code: string) => void,
  baudRate = 9600
): Promise<ConnectedSerialDevice & { stopReading: () => Promise<void> }> {
  const nav = navigator as Navigator & {
    serial?: {
      requestPort: () => Promise<SerialPortLike>;
    };
  };
  if (!nav.serial) {
    throw new Error('متصفحك لا يدعم Web Serial لقارئ الباركود التسلسلي');
  }
  const port = await nav.serial.requestPort();
  await port.open({ baudRate });

  let keepReading = true;
  const reader = port.readable?.getReader();

  if (reader) {
    void (async () => {
      const decoder = new TextDecoder();
      let buffer = '';
      try {
        while (keepReading) {
          const { value, done } = await reader.read();
          if (done) break;
          if (value) {
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split(/[\r\n]+/);
            buffer = lines.pop() ?? '';
            for (const line of lines) {
              const cleaned = line.trim();
              if (cleaned.length >= 2) {
                onScan(cleaned);
              }
            }
          }
        }
      } catch {
        // Port closed or disconnected
      } finally {
        reader.releaseLock();
      }
    })();
  }

  return {
    kind: 'serial',
    name: `ماسح باركود تسلسلي (${baudRate})`,
    port,
    baudRate,
    stopReading: async () => {
      keepReading = false;
      try {
        await reader?.cancel();
      } catch {
        // ignore
      }
      try {
        await port.close();
      } catch {
        // ignore
      }
    },
  };
}

export async function connectBleBarcodeScanner(
  onScan: (code: string) => void
): Promise<{ name: string; disconnect: () => void }> {
  const nav = navigator as Navigator & {
    bluetooth?: {
      requestDevice: (opts: {
        acceptAllDevices?: boolean;
        optionalServices?: string[];
      }) => Promise<BluetoothDeviceLike>;
    };
  };
  if (!nav.bluetooth) {
    throw new Error('متصفحك لا يدعم Web Bluetooth');
  }

  const device = await nav.bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: [
      '0000ffe0-0000-1000-8000-00805f9b34fb',
      '49535343-fe7d-4ae5-8fa9-9fafd205e455',
      '6e400001-b5a3-f393-e0a9-e50e24dcca9e', // Nordic UART BLE scanner
    ],
  });

  if (!device.gatt) {
    throw new Error('ماسح الباركود لا يدعم GATT');
  }

  const server = await device.gatt.connect();
  const services = await server.getPrimaryServices();
  let attached = false;
  let buffer = '';
  const decoder = new TextDecoder();

  for (const svc of services) {
    try {
      const chars = await svc.getCharacteristics();
      for (const ch of chars) {
        if (ch.properties?.notify && ch.startNotifications && ch.addEventListener) {
          await ch.startNotifications();
          ch.addEventListener('characteristicvaluechanged', () => {
            if (!ch.value) return;
            const text = decoder.decode(ch.value.buffer);
            buffer += text;
            const lines = buffer.split(/[\r\n]+/);
            buffer = lines.pop() ?? '';
            for (const line of lines) {
              const code = line.trim();
              if (code.length >= 2) onScan(code);
            }
          });
          attached = true;
        }
      }
    } catch {
      // skip
    }
  }

  if (!attached) {
    device.gatt.disconnect();
    throw new Error('استخدم وضع لوحة المفاتيح HID لماسح البلوتوث، أو تأكد أن الماسح يدعم وضع BLE SPP');
  }

  return {
    name: device.name || 'ماسح باركود بلوتوث BLE',
    disconnect: () => device.gatt?.disconnect(),
  };
}

/* ============================================================================
 * ESC/POS Commands & Canvas 1-Bit Monochrome Raster Encoding (Arabic RTL!)
 * ============================================================================ */

export function buildCashDrawerKickBytes(): Uint8Array {
  // ESC @ + ESC p 0 25 250 (Pin 2 pulse) + ESC p 1 25 250 (Pin 5 pulse)
  return new Uint8Array([0x1b, 0x40, 0x1b, 0x70, 0x00, 0x19, 0xfa, 0x1b, 0x70, 0x01, 0x19, 0xfa]);
}

/**
 * Converts HTMLCanvasElement RGBA pixels into ESC/POS `GS v 0` 1-bit monochrome raster commands.
 * Works natively on virtually all 58mm/80mm Bluetooth & USB ESC/POS thermal printers with full Arabic RTL fidelity.
 */
export function canvasToEscPosRaster(
  canvas: HTMLCanvasElement,
  options: { feedLines?: number; cutPaper?: boolean; openCashDrawer?: boolean } = {}
): Uint8Array {
  const width = canvas.width;
  const height = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new Uint8Array(0);

  const imgData = ctx.getImageData(0, 0, width, height).data;
  const widthBytes = Math.ceil(width / 8);

  // Header: ESC @ (init) + GS v 0 0 xL xH yL yH
  const header = [
    0x1b,
    0x40,
    0x1d,
    0x76,
    0x30,
    0x00,
    widthBytes & 0xff,
    (widthBytes >> 8) & 0xff,
    height & 0xff,
    (height >> 8) & 0xff,
  ];

  const raster = new Uint8Array(widthBytes * height);
  for (let y = 0; y < height; y += 1) {
    for (let xByte = 0; xByte < widthBytes; xByte += 1) {
      let byte = 0;
      for (let bit = 0; bit < 8; bit += 1) {
        const x = xByte * 8 + bit;
        if (x < width) {
          const idx = (y * width + x) * 4;
          const a = imgData[idx + 3];
          const lum =
            0.299 * imgData[idx] + 0.587 * imgData[idx + 1] + 0.114 * imgData[idx + 2];
          // Print black dot if opaque & darker than threshold
          if (a > 128 && lum < 175) {
            byte |= 1 << (7 - bit);
          }
        }
      }
      raster[y * widthBytes + xByte] = byte;
    }
  }

  const trailer: number[] = [];
  const feed = options.feedLines ?? 3;
  trailer.push(0x1b, 0x64, Math.min(255, Math.max(1, feed))); // ESC d n (feed lines)
  if (options.cutPaper !== false) {
    trailer.push(0x1d, 0x56, 0x42, 0x00); // GS V B 0 (partial cut)
  }
  if (options.openCashDrawer) {
    trailer.push(0x1b, 0x70, 0x00, 0x19, 0xfa);
  }

  const output = new Uint8Array(header.length + raster.length + trailer.length);
  output.set(header, 0);
  output.set(raster, header.length);
  output.set(trailer, header.length + raster.length);
  return output;
}

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: 'نقدي',
  bank: 'تحويل مصرفي',
  card: 'بطاقة مصرفية',
  credit: 'آجل (ذمم)',
};

async function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  if (typeof Image === 'undefined') return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawCanvasBarcode(
  ctx: CanvasRenderingContext2D,
  code: string,
  centerX: number,
  y: number,
  maxWidth: number,
  height: number
) {
  const encoded = encodeBarcodePattern(code);
  const rects = bitsToBarRects(encoded.bits);
  const totalBits = encoded.bits.length;
  const barUnit = Math.max(1, Math.floor(maxWidth / totalBits));
  const totalPx = totalBits * barUnit;
  const startX = Math.round(centerX - totalPx / 2);

  ctx.fillStyle = '#000000';
  for (const r of rects) {
    ctx.fillRect(startX + r.x * barUnit, y, r.width * barUnit, height);
  }
}

export async function renderInvoiceThermalCanvas(params: {
  invoice: Invoice;
  taxEnabled: boolean;
  storeName: string;
  storeSubtitle: string;
  cashierName: string;
  paperWidth: ThermalPaperWidth;
}): Promise<HTMLCanvasElement> {
  const { invoice, taxEnabled, storeName, storeSubtitle, cashierName, paperWidth } = params;
  const width = paperWidth === '58mm' ? 384 : 576;
  const pad = paperWidth === '58mm' ? 14 : 22;
  const totals = calculateInvoiceTotals(invoice, taxEnabled);

  const logo = await loadImageElement('/logo.png');
  const qrPayload = `${storeName} | فاتورة ${invoice.number} | التاريخ ${invoice.date} | الضريبة ${formatMoney(
    totals.taxAmount
  )} | الإجمالي ${formatMoney(totals.grandTotal)} د.ل`;
  const qrDataUrl = await QRCode.toDataURL(qrPayload, {
    width: paperWidth === '58mm' ? 120 : 150,
    margin: 1,
  });
  const qrImg = await loadImageElement(qrDataUrl);

  const lineH = paperWidth === '58mm' ? 24 : 28;
  const estHeight =
    340 +
    invoice.items.length * (lineH + 14) +
    (invoice.customerName ? 32 : 0) +
    (totals.discountAmount > 0 ? 28 : 0) +
    280;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = estHeight;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, estHeight);
  ctx.fillStyle = '#000000';
  ctx.textBaseline = 'top';

  let y = 14;

  // Store Logo
  if (logo) {
    const logoSize = paperWidth === '58mm' ? 76 : 96;
    ctx.drawImage(logo, Math.round((width - logoSize) / 2), y, logoSize, logoSize);
    y += logoSize + 10;
  }

  // Store Header
  ctx.textAlign = 'center';
  ctx.direction = 'rtl';
  ctx.font = `bold ${paperWidth === '58mm' ? 22 : 27}px "IBM Plex Sans Arabic", Tajawal, sans-serif`;
  ctx.fillText(storeName, width / 2, y);
  y += paperWidth === '58mm' ? 28 : 34;

  ctx.font = `600 ${paperWidth === '58mm' ? 14 : 17}px "IBM Plex Sans Arabic", Tajawal, sans-serif`;
  ctx.fillText(storeSubtitle, width / 2, y);
  y += 24;

  // Dashed divider
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(pad, y);
  ctx.lineTo(width - pad, y);
  ctx.stroke();
  ctx.setLineDash([]);
  y += 12;

  // Invoice Meta
  const metaFont = `600 ${paperWidth === '58mm' ? 15 : 18}px "IBM Plex Sans Arabic", sans-serif`;
  ctx.font = metaFont;
  const drawPair = (label: string, value: string, bold = false) => {
    ctx.font = bold
      ? `bold ${paperWidth === '58mm' ? 18 : 22}px "IBM Plex Sans Arabic", sans-serif`
      : metaFont;
    ctx.textAlign = 'right';
    ctx.fillText(label, width - pad, y);
    ctx.textAlign = 'left';
    ctx.fillText(value, pad, y);
    y += bold ? lineH + 4 : lineH;
  };

  drawPair('رقم الفاتورة:', invoice.number, true);
  drawPair('التاريخ والوقت:', `${invoice.date} ${invoice.time}`);
  drawPair('الكاشير:', cashierName);
  if (invoice.customerName) {
    drawPair('العميل:', invoice.customerName);
  }
  drawPair('طريقة الدفع:', PAYMENT_LABELS[invoice.paymentMethod]);

  y += 6;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad, y);
  ctx.lineTo(width - pad, y);
  ctx.stroke();
  y += 8;

  // Table Headers
  ctx.font = `bold ${paperWidth === '58mm' ? 14 : 17}px "IBM Plex Sans Arabic", sans-serif`;
  ctx.textAlign = 'right';
  ctx.fillText('الصنف', width - pad, y);
  ctx.textAlign = 'center';
  ctx.fillText('كمية×سعر', Math.round(width * 0.42), y);
  ctx.textAlign = 'left';
  ctx.fillText('الإجمالي', pad, y);
  y += lineH;

  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad, y);
  ctx.lineTo(width - pad, y);
  ctx.stroke();
  y += 8;

  // Items
  ctx.font = `600 ${paperWidth === '58mm' ? 15 : 18}px "IBM Plex Sans Arabic", sans-serif`;
  for (const item of invoice.items) {
    const rowTotal = item.unitPrice * item.quantity;
    ctx.textAlign = 'right';
    ctx.fillText(item.name.slice(0, paperWidth === '58mm' ? 20 : 28), width - pad, y);
    y += lineH - 2;
    ctx.textAlign = 'center';
    ctx.fillText(`${item.quantity} × ${formatMoney(item.unitPrice)}`, Math.round(width * 0.42), y);
    ctx.textAlign = 'left';
    ctx.fillText(formatMoney(rowTotal), pad, y);
    y += lineH + 4;
  }

  ctx.setLineDash([6, 4]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad, y);
  ctx.lineTo(width - pad, y);
  ctx.stroke();
  ctx.setLineDash([]);
  y += 12;

  // Totals
  drawPair('المجموع الفرعي:', `${formatMoney(totals.subtotal)} د.ل`);
  if (totals.discountAmount > 0) {
    drawPair('الخصم:', `-${formatMoney(totals.discountAmount)} د.ل`);
  }
  drawPair(
    `الضريبة (${taxEnabled ? Math.round(invoice.taxRate * 100) : 0}%):`,
    `${formatMoney(totals.taxAmount)} د.ل`
  );
  drawPair('الإجمالي النهائي:', `${formatMoney(totals.grandTotal)} د.ل`, true);
  drawPair('المدفوع:', `${formatMoney(totals.paidAmount)} د.ل`);
  if (totals.remainingAmount > 0) {
    drawPair('المتبقي (ذمة):', `${formatMoney(totals.remainingAmount)} د.ل`);
  }

  y += 10;
  // Barcode of Invoice Number
  const invCode = invoice.number.replace('#', 'INV-');
  drawCanvasBarcode(ctx, invCode, width / 2, y, width - pad * 3, 46);
  y += 54;

  // QR Code + Footer
  if (qrImg) {
    const qrSize = paperWidth === '58mm' ? 110 : 136;
    ctx.drawImage(qrImg, Math.round((width - qrSize) / 2), y, qrSize, qrSize);
    y += qrSize + 10;
  }

  ctx.textAlign = 'center';
  ctx.font = `bold ${paperWidth === '58mm' ? 14 : 17}px "IBM Plex Sans Arabic", sans-serif`;
  ctx.fillText('شكراً لتسوقكم معنا', width / 2, y);
  y += 28;

  // Crop canvas to exact rendered height
  const cropped = document.createElement('canvas');
  cropped.width = width;
  cropped.height = Math.min(estHeight, y + 12);
  const cCtx = cropped.getContext('2d')!;
  cCtx.fillStyle = '#ffffff';
  cCtx.fillRect(0, 0, cropped.width, cropped.height);
  cCtx.drawImage(canvas, 0, 0);
  return cropped;
}

export async function renderBarcodeLabelCanvas(params: {
  storeName: string;
  productName: string;
  barcode: string;
  priceText: string;
  paperWidth: ThermalPaperWidth;
}): Promise<HTMLCanvasElement> {
  const width = params.paperWidth === '58mm' ? 384 : 500;
  const height = 220;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#000000';
  ctx.textAlign = 'center';
  ctx.direction = 'rtl';
  ctx.textBaseline = 'top';

  ctx.font = 'bold 16px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(params.storeName, width / 2, 10);

  ctx.font = 'bold 20px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(params.productName.slice(0, 26), width / 2, 34);

  drawCanvasBarcode(ctx, params.barcode, width / 2, 68, width - 48, 72);

  ctx.font = 'bold 18px monospace';
  ctx.fillText(params.barcode, width / 2, 146);

  ctx.font = 'bold 24px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(params.priceText, width / 2, 174);

  return canvas;
}

export async function renderTestReceiptCanvas(
  storeName: string,
  paperWidth: ThermalPaperWidth
): Promise<HTMLCanvasElement> {
  const width = paperWidth === '58mm' ? 384 : 576;
  const height = 310;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#000000';
  ctx.textAlign = 'center';
  ctx.direction = 'rtl';
  ctx.textBaseline = 'top';

  const logo = await loadImageElement('/logo.png');
  let y = 14;
  if (logo) {
    ctx.drawImage(logo, Math.round((width - 80) / 2), y, 80, 80);
    y += 92;
  }

  ctx.font = 'bold 22px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(storeName, width / 2, y);
  y += 32;

  ctx.font = '600 17px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText('اختبار الطابعة الحرارية عبر البلوتوث / USB', width / 2, y);
  y += 28;
  ctx.fillText(`عرض الورق المحدد: ${paperWidth === '58mm' ? '58 مم' : '80 مم'}`, width / 2, y);
  y += 28;
  ctx.fillText('الطباعة العربية والباركود جاهزة للعمل ✓', width / 2, y);
  y += 32;

  drawCanvasBarcode(ctx, '6281001001012', width / 2, y, width - 80, 44);
  return canvas;
}
