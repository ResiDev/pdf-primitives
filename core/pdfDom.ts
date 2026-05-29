import type { Page } from './pdfDomTypes';

export const getOwnerDocument = (element: Element | null | undefined): Document => element?.ownerDocument ?? document;

export const getOwnerWindow = (element: Element | null | undefined): Window =>
  getOwnerDocument(element).defaultView ?? window;

export const isHTMLElement = (element: unknown): element is HTMLElement => element instanceof HTMLElement;

const getPageFromElement = (target: HTMLElement | null): Page | null => {
  if (!target) return null;
  const node = target.closest('.page');
  if (!node || !isHTMLElement(node)) return null;

  const number = Number(node.dataset.pageNumber);
  return number ? { node, number } : null;
};

const getElementFromNode = (node: Node): HTMLElement | null => {
  if (isHTMLElement(node)) return node;
  return node.parentElement;
};

export const getPagesFromRange = (range: Range): Page[] => {
  const startParentElement = getElementFromNode(range.startContainer);
  const endParentElement = getElementFromNode(range.endContainer);
  if (!startParentElement || !endParentElement) return [];

  const startPage = getPageFromElement(startParentElement);
  const endPage = getPageFromElement(endParentElement);
  if (!startPage?.number || !endPage?.number) return [];

  if (startPage.number === endPage.number) return [startPage];

  const pages: Page[] = [];
  const document = startPage.node.ownerDocument;
  for (let pageNumber = startPage.number; pageNumber <= endPage.number; pageNumber += 1) {
    const page = getPageFromElement(document.querySelector(`[data-page-number='${pageNumber}']`));
    if (page) pages.push(page);
  }

  return pages;
};

export const findOrCreateContainerLayer = (container: HTMLElement, className: string) => {
  const document = getOwnerDocument(container);
  let layer = container.querySelector(`.${className}`);

  if (!layer && container.children.length) {
    layer = document.createElement('div');
    layer.className = className;
    container.appendChild(layer);
  }

  return layer;
};

export const clearBrowserSelection = (container: HTMLElement | null) => {
  getOwnerWindow(container).getSelection()?.removeAllRanges();
};
