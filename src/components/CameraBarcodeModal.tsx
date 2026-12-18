import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Camera,
  Flashlight,
  ImagePlus,
  RefreshCw,
  ScanBarcode,
  X,
} from 'lucide-react';
import {
  createZxingBarcodeReader,
  decodeBarcodeFromImageSource,
  decodeBarcodeFromVideoFrame,
  requestContinuousCameraFocus,
} from '../utils/barcodeScanner';

interface CameraBarcodeModalProps {
  title?: string;
  subtitle?: string;
  onDetected: (code: string) => void;
  onClose: () => void;
}

function playScanBeep() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1280, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.12);
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 200);
  } catch {
    // Ignore audio context blocks
  }
}

export const CameraBarcodeModal: React.FC<CameraBarcodeModalProps> = ({
  title = 'تصوير ومسح الباركود بالكاميرا',
  subtitle = 'وجّه الكاميرا نحو باركود المنتج وسيتم التقاطه تلقائياً',
  onDetected,
  onClose,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);
  const scanSessionRef = useRef(0);
  const detectedOnceRef = useRef(false);
  const mountedRef = useRef(true);

  // Keep latest callbacks in refs so parent re-renders NEVER restart the live camera
  const onDetectedRef = useRef(onDetected);
  onDetectedRef.current = onDetected;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [status, setStatus] = useState<'starting' | 'scanning' | 'error'>('starting');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | undefined>(undefined);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);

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
          // Ignore track stop errors
        }
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const handleSuccessCode = useCallback(
    (rawCode: string) => {
      const clean = rawCode.trim();
      if (!clean || detectedOnceRef.current) return;
      detectedOnceRef.current = true;
      playScanBeep();
      stopCamera();
      onDetectedRef.current(clean);
      queueMicrotask(() => {
        if (mountedRef.current) {
          onCloseRef.current();
        }
      });
    },
    [stopCamera]
  );

  const startScanner = useCallback(
    async (explicitDeviceId?: string) => {
      stopCamera();
      const sessionId = ++scanSessionRef.current;
      detectedOnceRef.current = false;
      setStatus('starting');
      setErrorMsg(null);
      setTorchOn(false);
      setTorchSupported(false);

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        setStatus('error');
        setErrorMsg(
          'المتصفح لا يتيح البث المباشر هنا (قد يتطلب HTTPS أو فتح الرابط خارج نافذة المعاينة) — استخدم زر "التقاط صورة للباركود" بالأسفل.'
        );
        return;
      }

      // Brief delay so Android releases any previously active camera track cleanly
      await new Promise((r) => window.setTimeout(r, 100));
      if (!mountedRef.current || scanSessionRef.current !== sessionId) return;

      try {
        const primaryConstraints: MediaStreamConstraints = {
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
        };

        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia(primaryConstraints);
        } catch (firstErr) {
          const firstName = firstErr instanceof Error ? firstErr.name : '';
          if (
            firstName === 'OverconstrainedError' ||
            firstName === 'NotFoundError' ||
            firstName === 'ConstraintNotSatisfiedError'
          ) {
            stream = await navigator.mediaDevices.getUserMedia({
              audio: false,
              video: explicitDeviceId ? { deviceId: explicitDeviceId } : true,
            });
          } else {
            throw firstErr;
          }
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

        // Request continuous autofocus for crisp 1D barcodes
        await requestContinuousCameraFocus(stream);

        // Check torch capability safely
        try {
          const [videoTrack] = stream.getVideoTracks();
          if (videoTrack && typeof videoTrack.getCapabilities === 'function') {
            const caps = videoTrack.getCapabilities() as MediaTrackCapabilities & {
              torch?: boolean;
            };
            setTorchSupported(Boolean(caps?.torch));
          }
        } catch {
          setTorchSupported(false);
        }

        // List available cameras for optional switch button
        try {
          const allDevices = await navigator.mediaDevices.enumerateDevices();
          if (mountedRef.current && scanSessionRef.current === sessionId) {
            setDevices(allDevices.filter((d) => d.kind === 'videoinput'));
          }
        } catch {
          // Ignore enumerate failure
        }

        if (!mountedRef.current || scanSessionRef.current !== sessionId) return;
        setStatus('scanning');

        const zxingReader = createZxingBarcodeReader();
        const workCanvas = document.createElement('canvas');
        let tickCount = 0;

        const scanTick = async () => {
          if (
            !mountedRef.current ||
            scanSessionRef.current !== sessionId ||
            detectedOnceRef.current
          ) {
            return;
          }

          const code = await decodeBarcodeFromVideoFrame(
            videoEl,
            workCanvas,
            zxingReader,
            tickCount++
          );

          if (
            !mountedRef.current ||
            scanSessionRef.current !== sessionId ||
            detectedOnceRef.current
          ) {
            return;
          }

          if (code) {
            handleSuccessCode(code);
            return;
          }

          scanTimerRef.current = window.setTimeout(() => {
            void scanTick();
          }, 130);
        };

        scanTimerRef.current = window.setTimeout(() => {
          void scanTick();
        }, 160);
      } catch (err) {
        if (scanSessionRef.current === sessionId) {
          stopCamera();
        }
        if (!mountedRef.current) return;
        setStatus('error');

        const errName = err instanceof Error ? err.name : '';
        const errMsg = (err instanceof Error ? err.message : '').toLowerCase();
        const inIframe = typeof window !== 'undefined' && window.self !== window.top;

        if (
          errName === 'NotAllowedError' ||
          errName === 'PermissionDeniedError' ||
          errMsg.includes('permission') ||
          errMsg.includes('notallowed')
        ) {
          if (inIframe) {
            setErrorMsg(
              'نافذة المعاينة الحالية تمنع البث المباشر للكاميرا — افتح التطبيق في متصفح مستقل أو استخدم زر "التقاط صورة للباركود" بالأسفل.'
            );
          } else {
            setErrorMsg(
              'المتصفح حظر إذن الكاميرا لهذا الموقع: اضغط على علامة القفل 🔒 أو الإعدادات بجانب عنوان الموقع ثم اختر (السماح للكاميرا)، أو استخدم زر "التقاط صورة للباركود" بالأسفل.'
            );
          }
        } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
          setErrorMsg(
            'الكاميرا قيد الاستخدام حالياً من تطبيق آخر — أغلقه واضغط إعادة المحاولة، أو استخدم زر "التقاط صورة للباركود" بالأسفل.'
          );
        } else {
          setErrorMsg(
            'تعذر تشغيل بث الكاميرا المباشر — يمكنك التقاط صورة للباركود مباشرة عبر الزر بالأسفل.'
          );
        }
      }
    },
    [handleSuccessCode, stopCamera]
  );

  useEffect(() => {
    mountedRef.current = true;
    void startScanner(selectedDeviceId);
    return () => {
      mountedRef.current = false;
      stopCamera();
    };
  }, [selectedDeviceId, startScanner, stopCamera]);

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
    const currentTrackId = streamRef.current?.getVideoTracks()[0]?.getSettings().deviceId;
    const currentIndex = devices.findIndex(
      (d) => d.deviceId === (selectedDeviceId ?? currentTrackId)
    );
    const nextDevice = devices[(currentIndex + 1) % devices.length];
    if (nextDevice) {
      setSelectedDeviceId(nextDevice.deviceId);
    }
  };

  const handlePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setPhotoBusy(true);
    setErrorMsg(null);

    try {
      const detected = await decodeBarcodeFromImageSource(file);
      if (detected) {
        handleSuccessCode(detected);
        return;
      }
      setErrorMsg('لم يتم العثور على باركود واضح في الصورة — قرب الكاميرا وجرب مجدداً');
    } catch {
      setErrorMsg('تعذر قراءة الباركود من الصورة — تأكد من وضوح الخطوط والإضاءة');
    } finally {
      setPhotoBusy(false);
    }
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
        className="w-full max-w-[460px] max-h-[calc(100dvh-10px)] min-w-0 rounded-t-[26px] sm:rounded-[26px] bg-white border border-[#E1E4FC] shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[#D5D8F0] sm:hidden shrink-0" />

        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#ECEEFF] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#EEF0FF] text-[#633BFA]">
              <Camera className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-[14.5px] font-extrabold text-[#17182D] truncate">{title}</h3>
              <p className="text-[10.5px] text-[#8589B5] truncate">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onCloseRef.current();
            }}
            aria-label="إغلاق الكاميرا"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F1F2FF] text-[#211C50] hover:bg-[#E1E4FC]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 pb-[max(env(safe-area-inset-bottom),16px)] sm:pb-4 flex flex-col gap-3 overflow-y-auto overscroll-y-contain">
          {/* Live Camera Viewfinder */}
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
              className={`h-full w-full object-cover ${status === 'error' ? 'hidden' : 'block'}`}
            />

            {status === 'starting' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#111329]/85 text-white">
                <ScanBarcode className="h-8 w-8 text-[#A5B4FC] animate-pulse" />
                <span className="text-[12px] font-bold">جاري فتح الكاميرا...</span>
              </div>
            )}

            {status === 'scanning' && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center p-6"
              >
                <div className="relative w-full max-w-[270px] h-[130px] rounded-2xl border-2 border-[#4ADE80]/80 shadow-[0_0_0_9999px_rgba(12,14,34,0.42)]">
                  <div className="absolute inset-x-3 top-1/2 -translate-y-1/2 h-0.5 bg-[#EF4444]/90 shadow-[0_0_10px_#EF4444]" />
                </div>
              </div>
            )}

            {status === 'error' && (
              <div className="p-5 text-center flex flex-col items-center gap-2.5 text-white">
                <Camera className="h-9 w-9 text-[#F59A27]" />
                <p className="text-[11.5px] sm:text-[12px] text-[#D7D9FA] leading-relaxed">
                  {errorMsg || 'تعذر فتح البث المباشر للكاميرا'}
                </p>
                <button
                  type="button"
                  onClick={() => void startScanner(selectedDeviceId)}
                  className="mt-0.5 h-9 px-3.5 rounded-xl bg-white/15 hover:bg-white/25 text-[11.5px] font-bold flex items-center gap-1.5"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>إعادة المحاولة</span>
                </button>
              </div>
            )}

            {/* Overlay Torch / Camera Switch */}
            {status === 'scanning' && (torchSupported || devices.length > 1) && (
              <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                {torchSupported && (
                  <button
                    type="button"
                    onClick={() => void toggleTorch()}
                    aria-label="تشغيل أو إطفاء الفلاش"
                    className={`h-9 px-2.5 rounded-xl text-[11px] font-bold flex items-center gap-1 backdrop-blur-md border ${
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
                    aria-label="تبديل الكاميرا"
                    className="h-9 px-2.5 rounded-xl bg-black/45 text-white border border-white/20 text-[11px] font-bold flex items-center gap-1 backdrop-blur-md"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>تبديل</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {errorMsg && status !== 'error' && (
            <div className="rounded-xl bg-[#FFF5F5] border border-[#F7C6C6] px-3 py-2 text-[11.5px] font-bold text-[#ED4545] text-center">
              {errorMsg}
            </div>
          )}

          {/* Direct Photo Capture / Image Picker Fallback */}
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => void handlePhotoFileChange(e)}
              className="hidden"
            />
            <button
              type="button"
              disabled={photoBusy}
              onClick={() => fileInputRef.current?.click()}
              className={`flex-1 h-11 rounded-2xl text-[12.5px] font-bold flex items-center justify-center gap-2 disabled:opacity-60 transition-all ${
                status === 'error'
                  ? 'pos-gradient-primary pos-purple-shadow text-white'
                  : 'bg-[#EEF0FF] border border-[#D4DAFC] text-[#3155F5] hover:bg-[#E4E8FF]'
              }`}
            >
              <ImagePlus className="h-4 w-4" />
              <span>{photoBusy ? 'جاري قراءة الصورة...' : 'التقاط صورة للباركود / اختيار صورة'}</span>
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};
