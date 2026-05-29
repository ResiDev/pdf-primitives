import type { usePdfHighlights } from '../hooks/features/usePdfHighlights';
import type { PdfHighlightColor } from '../core/types';

export function PdfHighlightOverlayPage({
  highlights,
  pageNumber,
}: {
  highlights: Pick<ReturnType<typeof usePdfHighlights>, 'getHighlightsForPage'>;
  pageNumber: number;
}) {
  return highlights.getHighlightsForPage(pageNumber).flatMap((highlight) =>
    highlight.anchor.position.rects.map((rect, index) => (
      <div
        key={`${highlight.id}-${index}`}
        className="absolute rounded-[2px] mix-blend-multiply"
        style={{
          backgroundColor: getHighlightColor(highlight.color, highlight.anchor.isActive),
          height: `${rect.height}px`,
          left: `${rect.left}px`,
          top: `${rect.top}px`,
          width: `${rect.width}px`,
        }}
      />
    ))
  );
}

function getHighlightColor(color: PdfHighlightColor, isActive: boolean) {
  const opacity = isActive ? 0.55 : 0.35;

  switch (color) {
    case 'blue':
      return `rgba(96, 165, 250, ${opacity})`;
    case 'green':
      return `rgba(74, 222, 128, ${opacity})`;
    case 'pink':
      return `rgba(244, 114, 182, ${opacity})`;
    case 'yellow':
      return `rgba(250, 204, 21, ${opacity})`;
  }
}
