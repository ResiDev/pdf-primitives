import type { ComponentPropsWithoutRef } from 'react';

import { usePdfRuntime } from '../core/PdfRuntimeContext';

type PdfViewerProps = Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'ref'>;

export function PdfViewer(props: PdfViewerProps) {
  const { setContainerNode } = usePdfRuntime();

  return (
    <div {...props} ref={setContainerNode}>
      <div className="pdfViewer" />
    </div>
  );
}
