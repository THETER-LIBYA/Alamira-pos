import { useCallback, useEffect, useRef, useState } from 'react';
import { CashierSettings, Invoice, ThermalPaperWidth } from '../types/pos';
import {
  buildCashDrawerKickBytes,
  canvasToEscPosRaster,
  connectBleBarcodeScanner,
  connectBluetoothThermalPrinter,
  ConnectedPrinterTransport,
  connectSerialBarcodeScanner,
  connectSerialThermalPrinter,
  detectHardwareCapabilities,
  renderBarcodeLabelCanvas,
  renderInvoiceThermalCanvas,
  renderTestReceiptCanvas,
  writeBytesToPrinter,
} from '../utils/hardwareBridge';
import { formatMoney } from '../utils/posEngine';

export interface ScanLogEntry {
  id: string;
  code: string;
  source: 'HID' | 'Bluetooth BLE' | 'Serial USB';
  matched: boolean;
  time: string;
}

function playScanBeep(success: boolean) {
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = success ? 'sine' : 'sawtooth';
    osc.frequency.setValueAtTime(success ? 1480 : 320, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (success ? 0.09 : 0.18));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (success ? 0.1 : 0.2));
  } catch {
    // Ignore audio context block
  }
}

export function useHardwareBridge(params: {
  settings: CashierSettings;
  onScanBarcode: (code: string) => boolean;
  onNotifyToast: (msg: string, type: 'success' | 'error' | 'info') => void;
}) {
  const { settings, onScanBarcode, onNotifyToast } = params;
  const capabilities = detectHardwareCapabilities();

  const [printerTransport, setPrinterTransport] = useState<ConnectedPrinterTransport | null>(null);
  const [connectingPrinter, setConnectingPrinter] = useState(false);
  const [printingNow, setPrintingNow] = useState(false);

  const [externalScannerName, setExternalScannerName] = useState<string | null>(null);
  const scannerCleanupRef = useRef<(() => void | Promise<void>) | null>(null);
  const [scanLogs, setScanLogs] = useState<ScanLogEntry[]>([]);
  const [lastScannedCode, setLastScannedCode] = useState<string | null>(null);

  const paperWidth: ThermalPaperWidth = settings.printerPaperWidth ?? '80mm';

  const handleIncomingBarcode = useCallback(
    (rawCode: string, source: ScanLogEntry['source']) => {
      const code = rawCode.trim();
      if (code.length < 2) return;
      const matched = onScanBarcode(code);
      if (settings.scannerBeepEnabled !== false) {
        playScanBeep(matched);
      }
      setLastScannedCode(code);
      const now = new Date();
      const time = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
      setScanLogs((prev) =>
        [
          {
            id: `scan-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            code,
            source,
            matched,
            time,
          },
          ...prev,
        ].slice(0, 15)
      );
    },
    [onScanBarcode, settings.scannerBeepEnabled]
  );

  // Global HID Keyboard-Wedge External Barcode Scanner Listener (USB / Bluetooth HID)
  useEffect(() => {
    let buffer = '';
    let lastTime = 0;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTypingInInput =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if (isTypingInInput) return;

      const now = Date.now();
      // HID scanners emit characters within 15-80ms intervals
      if (now - lastTime > 120) {
        buffer = '';
      }
      lastTime = now;

      if (e.key === 'Enter' && buffer.length >= 4) {
        e.preventDefault();
        const scanned = buffer;
        buffer = '';
        handleIncomingBarcode(scanned, 'HID');
        return;
      }

      if (e.key.length === 1) {
        buffer += e.key;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleIncomingBarcode]);

  const pairBluetoothPrinter = useCallback(async () => {
    setConnectingPrinter(true);
    try {
      const connected = await connectBluetoothThermalPrinter();
      connected.device.addEventListener?.('gattserverdisconnected', () => {
        setPrinterTransport(null);
        onNotifyToast('تم فصل الطابعة الحرارية البلوتوث', 'info');
      });
      setPrinterTransport(connected);
      onNotifyToast(`تم ربط "${connected.name}" بنجاح`, 'success');
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر الاتصال بالطابعة البلوتوث';
      onNotifyToast(msg, 'error');
      return false;
    } finally {
      setConnectingPrinter(false);
    }
  }, [onNotifyToast]);

  const pairSerialPrinter = useCallback(
    async (baudRate = 9600) => {
      setConnectingPrinter(true);
      try {
        const connected = await connectSerialThermalPrinter(baudRate);
        setPrinterTransport(connected);
        onNotifyToast(`تم توصيل ${connected.name} بنجاح`, 'success');
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'تعذر توصيل طابعة USB/Serial';
        onNotifyToast(msg, 'error');
        return false;
      } finally {
        setConnectingPrinter(false);
      }
    },
    [onNotifyToast]
  );

  const disconnectPrinter = useCallback(async () => {
    if (!printerTransport) return;
    try {
      if (printerTransport.kind === 'bluetooth') {
        printerTransport.device.gatt?.disconnect();
      } else {
        await printerTransport.port.close();
      }
    } catch {
      // ignore
    }
    setPrinterTransport(null);
    onNotifyToast('تم قطع الاتصال بالطابعة الحرارية', 'info');
  }, [printerTransport, onNotifyToast]);

  const printInvoiceThermal = useCallback(
    async (invoice: Invoice): Promise<boolean> => {
      if (!printerTransport) {
        onNotifyToast('لا توجد طابعة حرارية متصلة — سيتم فتح الطباعة النظامية', 'info');
        window.print();
        return false;
      }
      setPrintingNow(true);
      try {
        const canvas = await renderInvoiceThermalCanvas({
          invoice,
          taxEnabled: settings.taxEnabled,
          storeName: settings.storeName,
          storeSubtitle: settings.storeSubtitle,
          cashierName: settings.cashierName,
          paperWidth,
        });
        const bytes = canvasToEscPosRaster(canvas, {
          feedLines: 3,
          cutPaper: true,
          openCashDrawer: Boolean(settings.openCashDrawerOnPrint),
        });
        await writeBytesToPrinter(printerTransport, bytes);
        onNotifyToast(`تمت طباعة الفاتورة ${invoice.number} حرارياً`, 'success');
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'حدث خطأ أثناء الطباعة الحرارية';
        onNotifyToast(msg, 'error');
        return false;
      } finally {
        setPrintingNow(false);
      }
    },
    [printerTransport, settings, paperWidth, onNotifyToast]
  );

  const printBarcodeLabelThermal = useCallback(
    async (productName: string, barcode: string, price: number): Promise<boolean> => {
      if (!printerTransport) {
        window.print();
        return false;
      }
      setPrintingNow(true);
      try {
        const canvas = await renderBarcodeLabelCanvas({
          storeName: settings.storeName,
          productName,
          barcode,
          priceText: `${formatMoney(price)} د.ل`,
          paperWidth,
        });
        const bytes = canvasToEscPosRaster(canvas, { feedLines: 2, cutPaper: true });
        await writeBytesToPrinter(printerTransport, bytes);
        onNotifyToast(`تمت طباعة ملصق باركود "${productName}"`, 'success');
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'تعذر طباعة ملصق الباركود';
        onNotifyToast(msg, 'error');
        return false;
      } finally {
        setPrintingNow(false);
      }
    },
    [printerTransport, settings.storeName, paperWidth, onNotifyToast]
  );

  const printTestPage = useCallback(async (): Promise<boolean> => {
    if (!printerTransport) {
      onNotifyToast('اربط طابعة بلوتوث أو USB أولاً لإرسال صفحة الاختبار', 'error');
      return false;
    }
    setPrintingNow(true);
    try {
      const canvas = await renderTestReceiptCanvas(settings.storeName, paperWidth);
      const bytes = canvasToEscPosRaster(canvas, { feedLines: 3, cutPaper: true });
      await writeBytesToPrinter(printerTransport, bytes);
      onNotifyToast('تم إرسال صفحة الاختبار للطابعة الحرارية', 'success');
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'فشلت طباعة صفحة الاختبار';
      onNotifyToast(msg, 'error');
      return false;
    } finally {
      setPrintingNow(false);
    }
  }, [printerTransport, settings.storeName, paperWidth, onNotifyToast]);

  const kickCashDrawer = useCallback(async (): Promise<boolean> => {
    if (!printerTransport) {
      onNotifyToast('اربط الطابعة الحرارية المتصلة بدرج النقدية أولاً', 'error');
      return false;
    }
    try {
      await writeBytesToPrinter(printerTransport, buildCashDrawerKickBytes());
      onNotifyToast('تم إرسال نبضة فتح درج النقدية', 'success');
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر إرسال أمر فتح الدرج';
      onNotifyToast(msg, 'error');
      return false;
    }
  }, [printerTransport, onNotifyToast]);

  const pairBleScanner = useCallback(async () => {
    try {
      await scannerCleanupRef.current?.();
      const res = await connectBleBarcodeScanner((code) =>
        handleIncomingBarcode(code, 'Bluetooth BLE')
      );
      scannerCleanupRef.current = res.disconnect;
      setExternalScannerName(res.name);
      onNotifyToast(`تم ربط "${res.name}" بنجاح`, 'success');
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر ربط الماسح البلوتوث';
      onNotifyToast(msg, 'error');
      return false;
    }
  }, [handleIncomingBarcode, onNotifyToast]);

  const pairSerialScanner = useCallback(
    async (baudRate = 9600) => {
      try {
        await scannerCleanupRef.current?.();
        const res = await connectSerialBarcodeScanner(
          (code) => handleIncomingBarcode(code, 'Serial USB'),
          baudRate
        );
        scannerCleanupRef.current = res.stopReading;
        setExternalScannerName(res.name);
        onNotifyToast(`تم ربط "${res.name}" بنجاح`, 'success');
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'تعذر ربط ماسح USB التسلسلي';
        onNotifyToast(msg, 'error');
        return false;
      }
    },
    [handleIncomingBarcode, onNotifyToast]
  );

  const disconnectExternalScanner = useCallback(async () => {
    await scannerCleanupRef.current?.();
    scannerCleanupRef.current = null;
    setExternalScannerName(null);
    onNotifyToast('تم فصل الماسح الخارجي (وضع HID يظل نشطاً دائماً)', 'info');
  }, [onNotifyToast]);

  useEffect(() => {
    return () => {
      void scannerCleanupRef.current?.();
    };
  }, []);

  return {
    capabilities,
    printerTransport,
    connectingPrinter,
    printingNow,
    externalScannerName,
    scanLogs,
    lastScannedCode,
    pairBluetoothPrinter,
    pairSerialPrinter,
    disconnectPrinter,
    printInvoiceThermal,
    printBarcodeLabelThermal,
    printTestPage,
    kickCashDrawer,
    pairBleScanner,
    pairSerialScanner,
    disconnectExternalScanner,
    simulateHardwareScan: (code: string) => handleIncomingBarcode(code, 'HID'),
  };
}
