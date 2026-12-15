import { useEffect, useRef, useState } from 'react';

export function useKeyboardAware() {
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [isViewportShrunk, setIsViewportShrunk] = useState(false);
  const baselineHeightRef = useRef<number>(
    typeof window !== 'undefined' ? window.innerHeight : 800
  );
  const blurTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const updateBaselineIfExpanded = () => {
      const current = window.visualViewport?.height ?? window.innerHeight;
      if (current > baselineHeightRef.current) {
        baselineHeightRef.current = current;
      }
    };

    const handleViewportResize = () => {
      const vv = window.visualViewport;
      const currentHeight = vv ? vv.height : window.innerHeight;
      updateBaselineIfExpanded();

      // Detect actual soft keyboard shrinkage on mobile/tablet touch viewports
      const isTouchViewport = window.innerWidth < 1024;
      const shrunk =
        isTouchViewport &&
        baselineHeightRef.current > 450 &&
        currentHeight < baselineHeightRef.current * 0.76;
      setIsViewportShrunk(shrunk);
    };

    const isTextControl = (el: EventTarget | null): el is HTMLElement => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      if (tag === 'TEXTAREA') return true;
      if (tag === 'INPUT') {
        const input = el as HTMLInputElement;
        return !['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'file'].includes(
          input.type
        );
      }
      return el.isContentEditable;
    };

    const handleFocusIn = (e: FocusEvent) => {
      if (!isTextControl(e.target)) return;
      if (blurTimerRef.current !== null) {
        window.clearTimeout(blurTimerRef.current);
        blurTimerRef.current = null;
      }
      setIsInputFocused(true);

      const target = e.target;
      // Only auto-scroll gently on mobile when soft keyboard may obscure lower inputs
      if (window.innerWidth < 1024) {
        window.setTimeout(() => {
          if (document.activeElement === target) {
            const block = target.dataset.scrollBlock === 'start' ? 'nearest' : 'nearest';
            const scrollTarget =
              target.closest<HTMLElement>('[data-keyboard-anchor]') ?? target;
            scrollTarget.scrollIntoView({
              behavior: 'smooth',
              block,
              inline: 'nearest',
            });
          }
        }, 180);
      }
    };

    const handleFocusOut = () => {
      if (blurTimerRef.current !== null) {
        window.clearTimeout(blurTimerRef.current);
      }
      blurTimerRef.current = window.setTimeout(() => {
        if (!isTextControl(document.activeElement)) {
          setIsInputFocused(false);
        }
      }, 140);
    };

    window.addEventListener('focusin', handleFocusIn);
    window.addEventListener('focusout', handleFocusOut);
    window.visualViewport?.addEventListener('resize', handleViewportResize);
    window.addEventListener('resize', handleViewportResize);

    return () => {
      if (blurTimerRef.current !== null) {
        window.clearTimeout(blurTimerRef.current);
      }
      window.removeEventListener('focusin', handleFocusIn);
      window.removeEventListener('focusout', handleFocusOut);
      window.visualViewport?.removeEventListener('resize', handleViewportResize);
      window.removeEventListener('resize', handleViewportResize);
    };
  }, []);

  return {
    // Only hide mobile bottom dock when a touch soft keyboard actually shrinks the viewport
    isKeyboardOpen: isViewportShrunk,
    isInputFocused,
  };
}
