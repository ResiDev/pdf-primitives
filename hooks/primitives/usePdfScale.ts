import { useCallback } from 'react';

import { usePdfRuntime } from '../../core/PdfRuntimeContext';
import type { PdfScaleValue } from '../../core/types';

const NUMERIC_SCALE_STEP = 0.1;
const DEFAULT_NUMERIC_SCALE = 1;

function toNumericScale(scaleValue: PdfScaleValue) {
  return typeof scaleValue === 'number' ? scaleValue : DEFAULT_NUMERIC_SCALE;
}

export function usePdfScale() {
  const { scaleValue, setScaleValue } = usePdfRuntime();

  const zoomBy = useCallback(
    (delta: number) => {
      const nextScale = Math.max(0.1, toNumericScale(scaleValue) + delta);
      setScaleValue(Number(nextScale.toFixed(2)));
    },
    [scaleValue, setScaleValue]
  );

  const zoomIn = useCallback(() => {
    zoomBy(NUMERIC_SCALE_STEP);
  }, [zoomBy]);

  const zoomOut = useCallback(() => {
    zoomBy(-NUMERIC_SCALE_STEP);
  }, [zoomBy]);

  const resetZoom = useCallback(() => {
    setScaleValue('auto');
  }, [setScaleValue]);

  return {
    resetZoom,
    scaleValue,
    setScaleValue,
    zoomBy,
    zoomIn,
    zoomOut,
  };
}
