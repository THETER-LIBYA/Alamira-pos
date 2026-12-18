import { BrowserMultiFormatReader } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';

interface NativeBarcodeResult {
  rawValue?: string;
}

interface NativeBarcodeDetectorInstance {
  detect(source: ImageBitmapSource): Promise<NativeBarcodeResult[]>;
}

interface NativeBarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): NativeBarcodeDetectorInstance;
  getSupportedFormats?: () => Promise<string[]>;
}

const DESIRED_NATIVE_FORMATS = [
  'ean_13',
  'ean_8',
  'upc_a',
  'upc_e',
  'code_128',
  'code_39',
  'itf',
  'codabar',
  'qr_code',
  'data_matrix',
];

let cachedNativeDetectorPromise: Promise<NativeBarcodeDetectorInstance | null> | null = null;

async function getNativeBarcodeDetector(): Promise<NativeBarcodeDetectorInstance | null> {
  if (typeof window === 'undefined') return null;
  const DetectorCtor = (
    window as unknown as { BarcodeDetector?: NativeBarcodeDetectorConstructor }
  ).BarcodeDetector;
  if (!DetectorCtor) return null;

  if (!cachedNativeDetectorPromise) {
    cachedNativeDetectorPromise = (async () => {
      try {
        if (typeof DetectorCtor.getSupportedFormats === 'function') {
          const supported = await DetectorCtor.getSupportedFormats();
          const matched = DESIRED_NATIVE_FORMATS.filter((f) => supported.includes(f));
          if (matched.length > 0) {
            return new DetectorCtor({ formats: matched });
          }
        }
        return new DetectorCtor();
      } catch {
        try {
          return new DetectorCtor();
        } catch {
          return null;
        }
      }
    })();
  }

  return cachedNativeDetectorPromise;
}

export function createZxingBarcodeReader(): BrowserMultiFormatReader {
  const hints = new Map();
  hints.set(DecodeHintType.POSSIBLE_FORMATS, [
    BarcodeFormat.EAN_13,
    BarcodeFormat.EAN_8,
    BarcodeFormat.UPC_A,
    BarcodeFormat.UPC_E,
    BarcodeFormat.CODE_128,
    BarcodeFormat.CODE_39,
    BarcodeFormat.ITF,
    BarcodeFormat.CODABAR,
    BarcodeFormat.QR_CODE,
    BarcodeFormat.DATA_MATRIX,
  ]);
  hints.set(DecodeHintType.TRY_HARDER, true);
  return new BrowserMultiFormatReader(hints);
}

export async function requestContinuousCameraFocus(stream: MediaStream): Promise<void> {
  try {
    const [track] = stream.getVideoTracks();
    if (!track || typeof track.applyConstraints !== 'function') return;
    const caps = (track.getCapabilities?.() ?? {}) as MediaTrackCapabilities & {
      focusMode?: string[];
    };
    if (Array.isArray(caps.focusMode) && caps.focusMode.includes('continuous')) {
      await track.applyConstraints({
        advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet],
      });
    }
  } catch {
    // Some cameras/browsers do not allow manual focusMode constraints
  }
}

export async function detectWithNativeDetector(
  source: ImageBitmapSource
): Promise<string | null> {
  try {
    const detector = await getNativeBarcodeDetector();
    if (!detector) return null;
    const results = await detector.detect(source);
    for (const item of results) {
      const val = item?.rawValue?.trim();
      if (val) return val;
    }
  } catch {
    // Ignore native detector failure on unsupported/empty frames
  }
  return null;
}

export async function decodeBarcodeFromVideoFrame(
  videoEl: HTMLVideoElement,
  workCanvas: HTMLCanvasElement,
  zxingReader: BrowserMultiFormatReader,
  tickCount: number
): Promise<string | null> {
  if (
    videoEl.readyState < 2 ||
    videoEl.videoWidth <= 0 ||
    videoEl.videoHeight <= 0 ||
    videoEl.paused ||
    videoEl.ended
  ) {
    return null;
  }

  // 1. Hardware-accelerated BarcodeDetector on Android Chrome (instant & accurate)
  const nativeHit = await detectWithNativeDetector(videoEl);
  if (nativeHit) return nativeHit;

  // 2. Fallback to @zxing/browser on an offscreen canvas (never mutates/disposes MediaStream)
  const vw = videoEl.videoWidth;
  const vh = videoEl.videoHeight;
  const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  const useCenterCrop = tickCount % 2 === 0;
  let sx = 0;
  let sy = 0;
  let sw = vw;
  let sh = vh;

  if (useCenterCrop) {
    sw = Math.max(1, Math.round(vw * 0.86));
    sh = Math.max(1, Math.round(vh * 0.48));
    sx = Math.max(0, Math.round((vw - sw) / 2));
    sy = Math.max(0, Math.round((vh - sh) / 2));
  }

  const maxDim = useCenterCrop ? 860 : 960;
  const scale = Math.min(1, maxDim / Math.max(sw, sh));
  const dw = Math.max(1, Math.round(sw * scale));
  const dh = Math.max(1, Math.round(sh * scale));

  if (workCanvas.width !== dw) workCanvas.width = dw;
  if (workCanvas.height !== dh) workCanvas.height = dh;

  ctx.drawImage(videoEl, sx, sy, sw, sh, 0, 0, dw, dh);

  try {
    const res = zxingReader.decodeFromCanvas(workCanvas);
    const text = res?.getText()?.trim();
    if (text) return text;
  } catch {
    // Expected NotFoundException / ChecksumException / FormatException on frames without readable code
  }

  return null;
}

function tryZxingCanvasCrop(
  reader: BrowserMultiFormatReader,
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  maxDim = 1400,
  rotate90 = false
): string | null {
  const scale = Math.min(1, maxDim / Math.max(sw, sh));
  const dw = Math.max(1, Math.round(sw * scale));
  const dh = Math.max(1, Math.round(sh * scale));

  if (rotate90) {
    canvas.width = dh;
    canvas.height = dw;
    ctx.save();
    ctx.translate(dh, 0);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);
    ctx.restore();
  } else {
    canvas.width = dw;
    canvas.height = dh;
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);
  }

  try {
    const res = reader.decodeFromCanvas(canvas);
    const txt = res?.getText()?.trim();
    if (txt) return txt;
  } catch {
    // No match in this region
  }
  return null;
}

export async function decodeBarcodeFromImageSource(
  source: File | Blob | string,
  existingReader?: BrowserMultiFormatReader
): Promise<string | null> {
  let objectUrl = '';
  const srcUrl =
    typeof source === 'string'
      ? source
      : ((objectUrl = URL.createObjectURL(source)), objectUrl);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('تعذر تحميل الصورة لقراءة الباركود'));
      el.src = srcUrl;
    });

    // 1. Native hardware detector on full-res image
    const nativeHit = await detectWithNativeDetector(img);
    if (nativeHit) return nativeHit;

    const nw = img.naturalWidth || 1000;
    const nh = img.naturalHeight || 1000;
    const reader = existingReader ?? createZxingBarcodeReader();
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    // 2. Full scaled image -> Center crop -> Bottom region (common on product boxes) -> Rotated 90 deg
    const regions: Array<[number, number, number, number, number, boolean]> = [
      [0, 0, nw, nh, 1400, false],
      [Math.round(nw * 0.08), Math.round(nh * 0.22), Math.round(nw * 0.84), Math.round(nh * 0.56), 1200, false],
      [Math.round(nw * 0.05), Math.round(nh * 0.5), Math.round(nw * 0.9), Math.round(nh * 0.5), 1200, false],
      [0, 0, nw, nh, 1200, true],
    ];

    for (const [sx, sy, sw, sh, maxDim, rot] of regions) {
      if (sw <= 10 || sh <= 10) continue;
      const hit = tryZxingCanvasCrop(reader, canvas, ctx, img, sx, sy, sw, sh, maxDim, rot);
      if (hit) return hit;
    }

    return null;
  } finally {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  }
}
