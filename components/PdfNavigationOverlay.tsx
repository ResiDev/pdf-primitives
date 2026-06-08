import { FileText, PanelLeft, X } from 'lucide-react';

import { cn } from '@/lib/utils';
import type { usePdfOutline } from '@/lib/pdf/hooks/primitives/usePdfOutline';
import type { usePdfThumbnails } from '@/lib/pdf/hooks/primitives/usePdfThumbnails';
import type { PdfSidePanel } from './pdfSelectionTypes';

export function PdfNavigationOverlay({
  activePanel,
  fileName,
  outline,
  thumbnails,
  onPanelChange,
  onClose,
  onGoToPage,
}: {
  activePanel: PdfSidePanel;
  fileName: string;
  outline: ReturnType<typeof usePdfOutline>;
  thumbnails: ReturnType<typeof usePdfThumbnails>;
  onPanelChange: (panel: PdfSidePanel) => void;
  onClose: () => void;
  onGoToPage: (pageNumber: number) => void;
}) {
  return (
    <div className="absolute inset-0 z-20 flex flex-col bg-slate-950/92 backdrop-blur-sm">
      <div className="flex shrink-0 items-center gap-2 border-b border-slate-800 p-2">
        <span className="min-w-0 flex-1 truncate text-xs font-medium text-slate-200">{fileName}</span>
        <button type="button" onClick={onClose} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800">
          <X className="size-4" />
        </button>
      </div>
      <div className="flex shrink-0 items-center gap-2 border-b border-slate-800 p-2">
        <button
          type="button"
          onClick={() => onPanelChange('contents')}
          className={cn(
            'flex flex-1 items-center justify-center gap-2 rounded-md px-2 py-1.5 text-xs font-semibold transition-colors',
            activePanel === 'contents' ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-300'
          )}
        >
          <PanelLeft className="size-3.5" />
          Contents
        </button>
        <button
          type="button"
          onClick={() => onPanelChange('thumbnails')}
          className={cn(
            'flex flex-1 items-center justify-center gap-2 rounded-md px-2 py-1.5 text-xs font-semibold transition-colors',
            activePanel === 'thumbnails' ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-300'
          )}
        >
          <FileText className="size-3.5" />
          Pages
        </button>
      </div>
      <div key={activePanel} className="min-h-0 flex-1 overflow-y-auto p-2">
        {activePanel === 'contents' ? (
          outline.isLoading ? (
            <p className="p-3 text-sm text-slate-400">Loading contents...</p>
          ) : outline.flatOutline.length > 0 ? (
            <div className="space-y-1">
              {outline.flatOutline.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onGoToPage(item.pageNumber)}
                  className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2 text-left text-sm text-slate-200 hover:bg-slate-800"
                  style={{ paddingLeft: `${0.5 + item.level * 0.75}rem` }}
                >
                  <span className="truncate">{item.title}</span>
                  <span className="shrink-0 text-xs text-slate-500">{item.pageNumber}</span>
                </button>
              ))}
            </div>
          ) : (
            <p className="p-3 text-sm text-slate-400">No contents in this PDF.</p>
          )
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {Array.from({ length: thumbnails.totalPages }, (_, index) => {
              const pageNumber = index + 1;
              const thumbnail = thumbnails.getThumbnail(pageNumber);
              return (
                <button
                  key={pageNumber}
                  type="button"
                  onClick={() => onGoToPage(pageNumber)}
                  className="rounded-lg border border-slate-800 bg-slate-900 p-2 text-left text-xs text-slate-300 hover:border-blue-500/50"
                >
                  <div className="mb-2 flex aspect-[3/4] items-center justify-center overflow-hidden rounded bg-slate-800">
                    {thumbnail.dataUrl ? (
                      <img src={thumbnail.dataUrl} alt="" className="h-full w-full object-contain" />
                    ) : (
                      <span className="text-slate-500">{thumbnail.isLoading ? 'Loading' : 'Page'}</span>
                    )}
                  </div>
                  Page {pageNumber}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
