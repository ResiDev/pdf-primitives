import { useCallback, useEffect, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';

import { usePdfRuntime } from '../../core/PdfRuntimeContext';
import type { PdfDocumentMetadata } from '../../core/types';

type PdfJsMetadata = {
  get(name: string): string | null;
  getAll?(): Record<string, string>;
};

type PdfJsMetadataResult = {
  info?: Record<string, unknown>;
  metadata?: PdfJsMetadata | null;
};

const emptyMetadata: PdfDocumentMetadata = {
  author: null,
  creationDate: null,
  creator: null,
  error: null,
  fingerprint: null,
  info: null,
  isLoading: true,
  keywords: null,
  metadata: null,
  modificationDate: null,
  producer: null,
  subject: null,
  title: null,
};

const getString = (value: unknown) => (typeof value === 'string' && value.trim() ? value : null);

const getMetadataString = (metadata: PdfJsMetadata | null, ...keys: string[]) => {
  for (const key of keys) {
    const value = metadata?.get(key);
    if (value) return value;
  }

  return null;
};

const getInfoOrMetadataString = (
  info: Record<string, unknown> | null,
  metadata: PdfJsMetadata | null,
  infoKey: string,
  ...metadataKeys: string[]
) => getString(info?.[infoKey]) ?? getMetadataString(metadata, ...metadataKeys);

const getFingerprint = (pdfDocument: PDFDocumentProxy) => {
  const { fingerprints } = pdfDocument as { fingerprints?: Array<string | null> };
  return fingerprints?.[0] ?? null;
};

export function usePdfDocumentMetadata() {
  const { pdfDocument } = usePdfRuntime();
  const [documentMetadata, setDocumentMetadata] = useState<PdfDocumentMetadata>(emptyMetadata);
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    let isCurrent = true;

    setDocumentMetadata((current) => ({
      ...current,
      error: null,
      isLoading: true,
    }));

    void pdfDocument
      .getMetadata()
      .then((result) => {
        if (!isCurrent) return;

        const metadataResult = result as unknown as PdfJsMetadataResult;
        const info = metadataResult.info ?? null;
        const metadata = metadataResult.metadata ?? null;

        setDocumentMetadata({
          author: getInfoOrMetadataString(info, metadata, 'Author', 'dc:creator'),
          creationDate: getInfoOrMetadataString(info, metadata, 'CreationDate', 'xmp:CreateDate'),
          creator: getInfoOrMetadataString(info, metadata, 'Creator', 'xmp:CreatorTool'),
          error: null,
          fingerprint: getFingerprint(pdfDocument),
          info,
          isLoading: false,
          keywords: getInfoOrMetadataString(info, metadata, 'Keywords', 'pdf:Keywords'),
          metadata: metadata?.getAll?.() ?? null,
          modificationDate: getInfoOrMetadataString(info, metadata, 'ModDate', 'xmp:ModifyDate'),
          producer: getInfoOrMetadataString(info, metadata, 'Producer', 'pdf:Producer'),
          subject: getInfoOrMetadataString(info, metadata, 'Subject', 'dc:description'),
          title: getInfoOrMetadataString(info, metadata, 'Title', 'dc:title'),
        });
      })
      .catch((caughtError: unknown) => {
        if (!isCurrent) return;

        setDocumentMetadata({
          ...emptyMetadata,
          error: caughtError instanceof Error ? caughtError : new Error('Failed to load PDF metadata'),
          fingerprint: getFingerprint(pdfDocument),
          isLoading: false,
        });
      });

    return () => {
      isCurrent = false;
    };
  }, [pdfDocument, reloadCount]);

  const reload = useCallback(() => {
    setReloadCount((current) => current + 1);
  }, []);

  return {
    ...documentMetadata,
    reload,
  };
}
