import { useEffect } from 'react';

export function useDismissPdfSelectionActions({
  active,
  containerNode,
  onDismiss,
}: {
  active: boolean;
  containerNode: HTMLElement | null;
  onDismiss: () => void;
}) {
  useEffect(() => {
    if (!active || !containerNode) return;

    const ownerWindow = containerNode.ownerDocument.defaultView ?? window;
    const dismiss = () => onDismiss();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onDismiss();
    };

    containerNode.addEventListener('scroll', dismiss, { passive: true });
    ownerWindow.addEventListener('resize', dismiss);
    ownerWindow.addEventListener('pointerdown', dismiss);
    ownerWindow.addEventListener('keydown', handleKeyDown);
    return () => {
      containerNode.removeEventListener('scroll', dismiss);
      ownerWindow.removeEventListener('resize', dismiss);
      ownerWindow.removeEventListener('pointerdown', dismiss);
      ownerWindow.removeEventListener('keydown', handleKeyDown);
    };
  }, [active, containerNode, onDismiss]);
}
