import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Camera,
  Check,
  Flashlight,
  ImagePlus,
  Loader2,
  RefreshCw,
  RotateCcw,
  ScanBarcode,
  Sparkles,
  X,
} from 'lucide-react';
import {
  createZxingBarcodeReader,
  decodeBarcodeFromImageSource,
  decodeBarcodeFromVideoFrame,
  requestContinuousCameraFocus,
} from '../utils/barcodeScanner';
import { posFetch } from '../utils/posAuthClient';

export interface SmartCapturedProductFields {
  name: string;
  brand: string;
  model: string;
  barcode: string;
  category: string;
  skuHint: string;
  notes?: string;
}

interface SmartProductCaptureModalProps {
  existingCategories: string[];
  onConfirm: (fields: SmartCapturedProductFields) => void;
  onClose: () => void;
}

async function compressBlobOrVideoToDataUrl(
  source: HTMLVideoElement | File
): Promise<{ dataUrl: string; barcodeHint: string }> {
  let bitmapImg: HTMLImageElement | null = null;
  let objectUrl = '';

  const maxDim = 960;
  const canvas = document.createElement('canvas');
  let targetW = 0;
  let targetH = 0;

  let barcodeHint = '';

  try {
    if (source instanceof File) {
      // Detect barcode at full resolution BEFORE compressing to 960px JPEG
      barcodeHint = (await decodeBarcodeFromImageSource(source)) || '';

      objectUrl = URL.createObjectURL(source);
      bitmapImg = await new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('تعذر قراءة الصورة المختارة'));
        img.src = objectUrl;
      });
      const w = bitmapImg.naturalWidth || maxDim;
      const h = bitmapImg.naturalHeight || maxDim;
      const scale = Math.min(1, maxDim / Math.max(w, h));
      targetW = Math.max(1, Math.round(w * scale));
      targetH = Math.max(1, Math.round(h * scale));
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(bitmapImg, 0, 0, targetW, targetH);
    } else {
      const w = source.videoWidth || 1280;
      const h = source.videoHeight || 720;
      const scale = Math.min(1, maxDim / Math.max(w, h));
      targetW = Math.max(1, Math.round(w * scale));
      targetH = Math.max(1, Math.round(h * scale));
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(source, 0, 0, targetW, targetH);
    }
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }

  const dataUrl = canvas.toDataURL('image/jpeg', 0.8);

  if (!barcodeHint) {
    barcodeHint = (await decodeBarcodeFromImageSource(dataUrl)) || '';
  }

  return { dataUrl, barcodeHint };
}

export const SmartProductCaptureModal: React.FC<SmartProductCaptureModalProps> = ({
  existingCategories,
  onConfirm,
  onClose,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);
  const scanSessionRef = useRef(0);
  const mountedRef = useRef(true);

  const onConfirmRef = useRef(onConfirm);
  onConfirmRef.current = onConfirm;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [stage, setStage] = useState<'capture' | 'analyzing' | 'review'>('capture');
  const [camStatus, setCamStatus] = useState<'starting' | 'ready' | 'error'>('starting');
  const [camError, setCamError] = useState<string | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | undefined>(undefined);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  const [liveBarcode, setLiveBarcode] = useState('');
  const liveBarcodeRef = useRef('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [analysisWarning, setAnalysisWarning] = useState<string | null>(null);

  const [draft, setDraft] = useState<SmartCapturedProductFields>({
    name: '',
    brand: '',
    model: '',
    barcode: '',
    category: existingCategories[0] || 'إلكترونيات',
    skuHint: '',
    notes: '',
  });

  const stopCamera = useCallback(() => {
    scanSessionRef.current += 1;
    if (scanTimerRef.current !== null) {
      window.clearTimeout(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // Ignore
        }
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(
    async (explicitDeviceId?: string) => {
      stopCamera();
      const sessionId = ++scanSessionRef.current;
      setCamStatus('starting');
      setCamError(null);
      setTorchOn(false);
      setTorchSupported(false);

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        setCamStatus('error');
        setCamError(
          'البث المباشر غير متاح هنا — يمكنك التصوير مباشرة أو اختيار صورة من جهازك بالزر بالأسفل.'
        );
        return;
      }

      await new Promise((r) => window.setTimeout(r, 100));
      if (!mountedRef.current || scanSessionRef.current !== sessionId) return;

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: explicitDeviceId
              ? {
                  deviceId: { exact: explicitDeviceId },
                  width: { ideal: 1280 },
                  height: { ideal: 720 },
                }
              : {
                  facingMode: { ideal: 'environment' },
                  width: { ideal: 1280 },
                  height: { ideal: 720 },
                },
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: explicitDeviceId ? { deviceId: explicitDeviceId } : true,
          });
        }

        if (!mountedRef.current || scanSessionRef.current !== sessionId) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        const videoEl = videoRef.current;
        if (!videoEl) {
          stream.getTracks().forEach((t) => t.stop());
          streamRef.current = null;
          return;
        }
        videoEl.srcObject = stream;
        await videoEl.play().catch(() => {});

        if (!mountedRef.current || scanSessionRef.current !== sessionId) {
          stopCamera();
          return;
        }

        await requestContinuousCameraFocus(stream);

        try {
          const [track] = stream.getVideoTracks();
          if (track && typeof track.getCapabilities === 'function') {
            const caps = track.getCapabilities() as MediaTrackCapabilities & { torch?: boolean };
            setTorchSupported(Boolean(caps?.torch));
          }
          const allDevices = await navigator.mediaDevices.enumerateDevices();
          if (mountedRef.current && scanSessionRef.current === sessionId) {
            setDevices(allDevices.filter((d) => d.kind === 'videoinput'));
          }
        } catch {
          // Ignore camera capability query errors
        }

        if (!mountedRef.current || scanSessionRef.current !== sessionId) return;
        setCamStatus('ready');

        // Zero-token passive local barcode scan on live stream while positioning box
        const zxingReader = createZxingBarcodeReader();
        const workCanvas = document.createElement('canvas');
        let tickCount = 0;

        const passiveTick = async () => {
          if (!mountedRef.current || scanSessionRef.current !== sessionId) return;

          const code = await decodeBarcodeFromVideoFrame(
            videoEl,
            workCanvas,
            zxingReader,
            tickCount++
          );

          if (!mountedRef.current || scanSessionRef.current !== sessionId) return;

          if (code) {
            liveBarcodeRef.current = code;
            setLiveBarcode(code);
          }

          scanTimerRef.current = window.setTimeout(() => {
            void passiveTick();
          }, 220);
        };

        scanTimerRef.current = window.setTimeout(() => {
          void passiveTick();
        }, 200);
      } catch (err) {
        if (scanSessionRef.current === sessionId) {
          stopCamera();
        }
        if (!mountedRef.current) return;
        setCamStatus('error');
        const msg = (err instanceof Error ? err.message : '').toLowerCase();
        if (msg.includes('permission') || msg.includes('notallowed')) {
          setCamError(
            'الكاميرا محجوبة أو مفتوحة داخل معاينة مقيدة — استخدم زر "التقاط / اختيار صورة" بالأسفل.'
          );
        } else {
          setCamError(
            'تعذر فتح البث المباشر للكاميرا — يمكنك التقاط صورة للمنتج مباشرة عبر الزر بالأسفل.'
          );
        }
      }
    },
    [stopCamera]
  );

  useEffect(() => {
    mountedRef.current = true;
    if (stage === 'capture') {
      void startCamera(selectedDeviceId);
    }
    return () => {
      mountedRef.current = false;
      stopCamera();
    };
  }, [stage, selectedDeviceId, startCamera, stopCamera]);

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
    }
  };

  const handleSwitchCamera = () => {
    if (devices.length < 2) return;
    const currentId = streamRef.current?.getVideoTracks()[0]?.getSettings().deviceId;
    const currentIndex = devices.findIndex((d) => d.deviceId === (selectedDeviceId ?? currentId));
    const nextDevice = devices[(currentIndex + 1) % devices.length];
    if (nextDevice) setSelectedDeviceId(nextDevice.deviceId);
  };

  const runSmartAnalysis = async (source: HTMLVideoElement | File) => {
    const capturedLiveBarcode = liveBarcodeRef.current;
    // Capture video frame BEFORE stopCamera clears video.srcObject!
    let preCompressed: { dataUrl: string; barcodeHint: string } | null = null;
    if (!(source instanceof File)) {
      try {
        preCompressed = await compressBlobOrVideoToDataUrl(source);
      } catch {
        preCompressed = null;
      }
    }

    setStage('analyzing');
    setAnalysisWarning(null);
    stopCamera();

    try {
      const { dataUrl, barcodeHint } =
        preCompressed ?? (await compressBlobOrVideoToDataUrl(source));
      const bestBarcode = capturedLiveBarcode || barcodeHint;
      setPreviewUrl(dataUrl);

      const res = await posFetch('/api/pos/smart-analyze-product', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageDataUrl: dataUrl,
          detectedBarcode: bestBarcode,
          existingCategories,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        product?: SmartCapturedProductFields;
        detectedBarcode?: string;
      };

      if (!res.ok || !data.ok || !data.product) {
        setAnalysisWarning(
          data.message ||
            'تعذر استخراج اسم الصنف تلقائياً — يمكنك كتابة البيانات مباشرة في الخانات أدناه.'
        );
        setDraft({
          name: '',
          brand: '',
          model: '',
          barcode: bestBarcode || data.detectedBarcode || '',
          category: existingCategories[0] || 'إلكترونيات',
          skuHint: '',
          notes: '',
        });
        setStage('review');
        return;
      }

      setDraft({
        name: data.product.name || '',
        brand: data.product.brand || '',
        model: data.product.model || '',
        barcode: bestBarcode || data.product.barcode || '',
        category: data.product.category || existingCategories[0] || 'إلكترونيات',
        skuHint: data.product.skuHint || data.product.model || '',
        notes: data.product.notes || '',
      });
      setStage('review');
    } catch {
      setAnalysisWarning('حدث خطأ أثناء معالجة الصورة، حاول مرة أخرى أو أدخل البيانات يدوياً.');
      setDraft((prev) => ({ ...prev, barcode: capturedLiveBarcode || prev.barcode }));
      setStage('review');
    }
  };

  const handleCaptureFrame = () => {
    if (!videoRef.current || camStatus !== 'ready') return;
    void runSmartAnalysis(videoRef.current);
  };

  const handleFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    void runSmartAnalysis(file);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-[#17182D]/65 backdrop-blur-[3px] pt-2 px-0 sm:px-4"
      onClick={() => {
        stopCamera();
        onCloseRef.current();
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[480px] max-h-[calc(100dvh-12px)] min-w-0 rounded-t-[26px] sm:rounded-[26px] bg-white border border-[#E1E4FC] shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[#D5D8F0] sm:hidden shrink-0" />

        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#ECEEFF] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-xl bg-[#EEF0FF] text-[#633BFA]">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-[14.5px] font-extrabold text-[#17182D] truncate">
                إضافة ذكية بالكاميرا
              </h3>
              <p className="text-[10.5px] text-[#8589B5] truncate">
                صوّر علبة المنتج لقراءة الاسم والموديل والباركود بضغطة واحدة
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onCloseRef.current();
            }}
            aria-label="إغلاق"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F1F2FF] text-[#211C50] hover:bg-[#E1E4FC]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 pb-[max(env(safe-area-inset-bottom),16px)] sm:pb-4 flex flex-col gap-3 overflow-y-auto overscroll-y-contain pos-scroll">
          {stage === 'capture' && (
            <>
              <div className="relative w-full aspect-[4/3] rounded-2xl bg-[#111329] overflow-hidden border border-[#2B2F63] flex items-center justify-center">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  autoPlay
                  onClick={() => {
                    if (streamRef.current) {
                      void requestContinuousCameraFocus(streamRef.current);
                    }
                  }}
                  className={`h-full w-full object-cover ${camStatus === 'error' ? 'hidden' : 'block'}`}
                />

                {camStatus === 'starting' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#111329]/85 text-white">
                    <Camera className="h-8 w-8 text-[#A5B4FC] animate-pulse" />
                    <span className="text-[12px] font-bold">جاري تشغيل الكاميرا...</span>
                  </div>
                )}

                {camStatus === 'ready' && (
                  <>
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-4 rounded-2xl border-2 border-dashed border-[#A5B4FC]/60"
                    />
                    {liveBarcode && (
                      <div className="absolute bottom-2.5 inset-x-3 rounded-xl bg-[#0D5C2E]/90 text-white px-3 py-1.5 text-[11.5px] font-bold flex items-center justify-center gap-1.5 tabular-nums backdrop-blur-xs">
                        <ScanBarcode className="h-3.5 w-3.5 shrink-0" />
                        <span>باركود مقروء: {liveBarcode}</span>
                      </div>
                    )}
                  </>
                )}

                {camStatus === 'error' && (
                  <div className="p-5 text-center flex flex-col items-center gap-2.5 text-white">
                    <Camera className="h-9 w-9 text-[#F59A27]" />
                    <p className="text-[11.5px] sm:text-[12px] text-[#D7D9FA] leading-relaxed">
                      {camError}
                    </p>
                    <button
                      type="button"
                      onClick={() => void startCamera(selectedDeviceId)}
                      className="mt-0.5 h-9 px-3.5 rounded-xl bg-white/15 hover:bg-white/25 text-[11.5px] font-bold flex items-center gap-1.5"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>إعادة المحاولة</span>
                    </button>
                  </div>
                )}

                {camStatus === 'ready' && (torchSupported || devices.length > 1) && (
                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                    {torchSupported && (
                      <button
                        type="button"
                        onClick={() => void toggleTorch()}
                        className={`h-8.5 px-2.5 rounded-xl text-[11px] font-bold flex items-center gap-1 backdrop-blur-md border ${
                          torchOn
                            ? 'bg-[#F59A27] text-white border-[#F59A27]'
                            : 'bg-black/45 text-white border-white/20'
                        }`}
                      >
                        <Flashlight className="h-3.5 w-3.5" />
                        <span>{torchOn ? 'إطفاء' : 'فلاش'}</span>
                      </button>
                    )}
                    {devices.length > 1 && (
                      <button
                        type="button"
                        onClick={handleSwitchCamera}
                        className="h-8.5 px-2.5 rounded-xl bg-black/45 text-white border border-white/20 text-[11px] font-bold flex items-center gap-1 backdrop-blur-md"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>تبديل</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="text-[11px] text-[#6B7280] text-center">
                وجّه الكاميرا نحو علبة المنتج بحيث يظهر الاسم والموديل والباركود بوضوح، ثم اضغط التقاط.
              </div>

              <div className="flex flex-col gap-2">
                {camStatus === 'ready' && (
                  <button
                    type="button"
                    onClick={handleCaptureFrame}
                    className="h-11 rounded-2xl pos-gradient-primary pos-purple-shadow text-white text-[13px] font-extrabold flex items-center justify-center gap-2"
                  >
                    <Camera className="h-4.5 w-4.5 shrink-0" />
                    <span>التقاط وتحليل المنتج الآن</span>
                  </button>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFilePicked}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className={`h-11 rounded-2xl text-[12.5px] font-bold flex items-center justify-center gap-2 transition-colors ${
                    camStatus === 'error'
                      ? 'pos-gradient-primary pos-purple-shadow text-white'
                      : 'bg-[#EEF0FF] border border-[#D4DAFC] text-[#3155F5] hover:bg-[#E4E8FF]'
                  }`}
                >
                  <ImagePlus className="h-4 w-4 shrink-0" />
                  <span>التقاط بكاميرا الهاتف / اختيار صورة</span>
                </button>
              </div>
            </>
          )}

          {stage === 'analyzing' && (
            <div className="py-10 flex flex-col items-center justify-center gap-3 text-center">
              {previewUrl && (
                <img
                  src={previewUrl}
                  alt="معاينة المنتج"
                  referrerPolicy="no-referrer"
                  className="h-32 w-32 rounded-2xl object-cover border border-[#E1E4FC] shadow-sm"
                />
              )}
              <Loader2 className="h-7 w-7 text-[#633BFA] animate-spin" />
              <div className="text-[14px] font-extrabold text-[#17182D]">
                جاري استخراج بيانات المنتج والباركود...
              </div>
              <p className="text-[11.5px] text-[#8589B5]">
                يتم تحليل صورة واحدة فقط بشكل سريع لتقليل الاستهلاك لأدنى حد.
              </p>
            </div>
          )}

          {stage === 'review' && (
            <div className="flex flex-col gap-3">
              {analysisWarning && (
                <div className="rounded-xl bg-[#FFF5E8] border border-[#FDE1B6] px-3 py-2 text-[11.5px] font-bold text-[#B45309]">
                  {analysisWarning}
                </div>
              )}

              <div className="flex items-center gap-3 rounded-2xl bg-[#F8F9FF] border border-[#E1E4FC] p-2.5">
                {previewUrl && (
                  <img
                    src={previewUrl}
                    alt="صورة المنتج"
                    referrerPolicy="no-referrer"
                    className="h-14 w-14 rounded-xl object-cover border border-[#DCE0FA] shrink-0"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-[12px] font-extrabold text-[#17182D]">
                    راجع البيانات المستخرجة قبل الموافقة
                  </div>
                  <div className="text-[11px] text-[#7C81AC]">
                    بعد الموافقة يمكنك إكمال السعر والكمية في بطاقة الصنف.
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-[#565A85] mb-1">
                    اسم الصنف التجاري
                  </label>
                  <input
                    type="text"
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    placeholder="مثال: ماكينة حلاقة كهربائية Kemei KM-5082"
                    className="w-full h-10 rounded-xl border border-[#DCE0FA] bg-white px-3 text-[12.5px] font-bold text-[#17182D] focus:outline-none focus:border-[#633BFA]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-[#565A85] mb-1">
                      الباركود
                    </label>
                    <input
                      type="text"
                      value={draft.barcode}
                      onChange={(e) => setDraft({ ...draft, barcode: e.target.value })}
                      placeholder="6955549350823"
                      className="w-full h-10 rounded-xl border border-[#DCE0FA] bg-white px-3 text-[12.5px] font-bold tabular-nums focus:outline-none focus:border-[#633BFA]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#565A85] mb-1">
                      الشركة / الماركة
                    </label>
                    <input
                      type="text"
                      value={draft.brand}
                      onChange={(e) => setDraft({ ...draft, brand: e.target.value })}
                      placeholder="Kemei"
                      className="w-full h-10 rounded-xl border border-[#DCE0FA] bg-white px-3 text-[12.5px] font-bold focus:outline-none focus:border-[#633BFA]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-[#565A85] mb-1">
                      الموديل / SKU
                    </label>
                    <input
                      type="text"
                      value={draft.skuHint}
                      onChange={(e) => setDraft({ ...draft, skuHint: e.target.value })}
                      placeholder="KM-5082"
                      className="w-full h-10 rounded-xl border border-[#DCE0FA] bg-white px-3 text-[12.5px] font-bold tabular-nums focus:outline-none focus:border-[#633BFA]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#565A85] mb-1">
                      المجموعة / التصنيف
                    </label>
                    <input
                      type="text"
                      list="smart-categories-list"
                      value={draft.category}
                      onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                      className="w-full h-10 rounded-xl border border-[#DCE0FA] bg-white px-3 text-[12.5px] font-bold focus:outline-none focus:border-[#633BFA]"
                    />
                    <datalist id="smart-categories-list">
                      {existingCategories.map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                  </div>
                </div>

                {draft.notes && (
                  <div className="rounded-xl bg-[#F4F6FF] px-3 py-2 text-[11px] text-[#565A85]">
                    المواصفات المقروءة: {draft.notes}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    liveBarcodeRef.current = '';
                    setLiveBarcode('');
                    setStage('capture');
                  }}
                  className="h-11 rounded-xl bg-[#F1F2FF] text-[#211C50] text-[12px] font-bold flex items-center justify-center gap-1"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>إعادة</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onConfirmRef.current(draft);
                    onCloseRef.current();
                  }}
                  className="col-span-2 h-11 rounded-xl bg-[#159447] hover:bg-[#117A3A] text-white text-[13px] font-extrabold flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Check className="h-4 w-4" />
                  <span>موافق — تعبئة الخانات</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};
