import type { PDFDocumentProxy } from 'pdfjs-dist';

export async function loadPdfDocument(source: File | Uint8Array): Promise<PDFDocumentProxy> {
  const { getDocument, GlobalWorkerOptions } = await import('pdfjs-dist');

  GlobalWorkerOptions.workerPort ??= new Worker(new URL('pdfjs-dist/build/pdf.worker.mjs', import.meta.url), {
    type: 'module',
  });

  const data = source instanceof Uint8Array ? source.slice() : new Uint8Array(await source.arrayBuffer());

  return getDocument({ data }).promise;
}
