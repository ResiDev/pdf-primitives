import type { usePdfEphemeralHighlight } from '../hooks/features/usePdfEphemeralHighlight';

/**
 * Renders the transient "flash" highlight for a single page. A low-opacity
 * yellow with a single subtle blink on entry (see `.pdf-ephemeral-highlight`)
 * marks where you jumped to until you click away.
 */
export function PdfEphemeralHighlightOverlayPage({
  ephemeralHighlight,
  pageNumber,
}: {
  ephemeralHighlight: Pick<ReturnType<typeof usePdfEphemeralHighlight>, 'getHighlightForPage'>;
  pageNumber: number;
}) {
  const highlight = ephemeralHighlight.getHighlightForPage(pageNumber);
  if (!highlight) return null;

  return highlight.rects.map((rect, index) => (
    <div
      key={`${highlight.id}-${index}`}
      className="pdf-ephemeral-highlight pointer-events-none absolute rounded-[2px] bg-yellow-400 mix-blend-multiply"
      style={{
        height: `${rect.height}px`,
        left: `${rect.left}px`,
        top: `${rect.top}px`,
        width: `${rect.width}px`,
      }}
    />
  ));
}
