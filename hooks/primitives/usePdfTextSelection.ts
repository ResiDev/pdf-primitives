import { useCallback } from 'react';

import { usePdfRuntime } from '../../core/PdfRuntimeContext';
import { clearBrowserSelection, getOwnerDocument, getOwnerWindow, getPagesFromRange } from '../../core/pdfDom';
import { getBoundingRect, getClientRects, viewportPositionToPageRelative } from '../../core/pdfGeometry';
import { usePdfPageNavigation } from './usePdfPageNavigation';
import type {
  PdfTextSelection,
  PdfTextSelectionCapture,
  PdfTextSelectionDirection,
  PdfTextSelectionFocusAnchor,
  ViewportPosition,
} from '../../core/types';

/**
 * Determines which side of the browser selection is the user's focus point.
 * The focus side is where the drag or keyboard selection ended, so it is the
 * right anchor for contextual UI instead of the selection's bounding center.
 */
function getSelectionDirection(selection: Selection): PdfTextSelectionDirection {
  const { anchorNode, anchorOffset, focusNode, focusOffset } = selection;
  if (!anchorNode || !focusNode) return 'forward';
  if (anchorNode === focusNode) return focusOffset < anchorOffset ? 'backward' : 'forward';

  const nodeConstructor = anchorNode.ownerDocument?.defaultView?.Node ?? Node;
  return anchorNode.compareDocumentPosition(focusNode) & nodeConstructor.DOCUMENT_POSITION_PRECEDING
    ? 'backward'
    : 'forward';
}

/**
 * Finds the viewport rect closest to the selection focus. Collapsed caret
 * ranges give the most precise location, while directional edge rects keep
 * long or multi-line selections anchored where the user ended the gesture.
 */
function getSelectionFocusRect(
  selection: Selection,
  direction: PdfTextSelectionDirection,
  ownerDocument: Document
): DOMRect | null {
  const { focusNode, focusOffset } = selection;
  if (focusNode) {
    const caretRange = ownerDocument.createRange();
    try {
      caretRange.setStart(focusNode, focusOffset);
      caretRange.collapse(true);
      const caretRect = caretRange.getBoundingClientRect();
      if (caretRect.height > 0) return caretRect;
    } catch {}
  }

  if (selection.rangeCount === 0) return null;
  const range = selection.getRangeAt(0);
  const rects = Array.from(range.getClientRects());
  if (rects.length === 0) return range.getBoundingClientRect();
  return direction === 'backward' ? rects[0] : rects[rects.length - 1];
}

/**
 * Converts the browser selection focus rect into coordinates relative to the
 * PDF viewer container. Consumers can use this anchor for popovers without
 * knowing anything about Selection, Range, or viewport geometry.
 */
function getSelectionFocusAnchor(
  selection: Selection,
  containerNode: HTMLElement,
  direction: PdfTextSelectionDirection
): PdfTextSelectionFocusAnchor | null {
  const rect = getSelectionFocusRect(selection, direction, getOwnerDocument(containerNode));
  if (!rect) return null;

  const containerRect = containerNode.getBoundingClientRect();
  return {
    bottom: rect.bottom - containerRect.top,
    top: rect.top - containerRect.top,
    x: rect.left + rect.width / 2 - containerRect.left,
  };
}

/**
 * Captures, clears, and navigates PDF text selections. Persisted selection
 * data stays page-relative for stable navigation, while the transient capture
 * also exposes viewport/container data needed for immediate UI placement.
 */
export function usePdfTextSelection() {
  const { containerNode, viewer } = usePdfRuntime();
  const { goToPagePosition } = usePdfPageNavigation();

  /**
   * Reads the active browser selection when it belongs to this PDF viewer and
   * converts it into both page-relative PDF coordinates and transient UI
   * metadata for the current viewport.
   */
  const captureSelection = useCallback((): PdfTextSelectionCapture | null => {
    if (!containerNode || !viewer) return null;

    const selection = getOwnerWindow(containerNode).getSelection();
    if (!selection || selection.isCollapsed) return null;

    const range = selection.rangeCount > 0 ? selection.getRangeAt(0) : null;
    if (!range || !containerNode.contains(range.commonAncestorContainer)) return null;

    const direction = getSelectionDirection(selection);
    const focusAnchor = getSelectionFocusAnchor(selection, containerNode, direction);
    if (!focusAnchor) return null;

    const pages = getPagesFromRange(range);
    if (!pages.length) return null;

    const rects = getClientRects(range, pages);
    if (!rects.length) return null;

    const viewportPosition: ViewportPosition = {
      boundingRect: getBoundingRect(rects),
      rects,
    };
    const text = selection.toString().split('\n').join(' ');

    return {
      direction,
      focusAnchor,
      pageNumbers: pages.map((page) => page.number),
      selection: {
        content: {
          text,
        },
        position: viewportPositionToPageRelative(viewportPosition, viewer),
      },
      viewportPosition,
    };
  }, [containerNode, viewer]);

  const clearSelection = useCallback(() => {
    clearBrowserSelection(containerNode);
  }, [containerNode]);

  const scrollToSelection = useCallback(
    (selection: PdfTextSelection) => {
      goToPagePosition(selection.position);
    },
    [goToPagePosition]
  );

  return {
    captureSelection,
    clearSelection,
    scrollToSelection,
  };
}
