import type { ReactNode } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';

export function PreviewDialog({
  title,
  description,
  onClose,
  returnFocus,
  children,
  drawer = false,
}: {
  title: string;
  description: string;
  onClose: () => void;
  returnFocus?: HTMLElement | null;
  children: ReactNode;
  drawer?: boolean;
}) {
  const handleOpenChange = (open: boolean) => {
    if (!open) onClose();
  };
  const restoreFocus = (event: Event) => {
    event.preventDefault();
    const target = returnFocus?.isConnected ? returnFocus : document.getElementById('main-content');
    target?.focus();
  };

  if (drawer)
    return (
      <Sheet open onOpenChange={handleOpenChange}>
        <SheetContent side="left" className="drawer-content p-4" onCloseAutoFocus={restoreFocus}>
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>{description}</SheetDescription>
          {children}
        </SheetContent>
      </Sheet>
    );

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogContent
        className="intervention-dialog glass sm:max-w-xl"
        onCloseAutoFocus={restoreFocus}
      >
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
        {children}
      </DialogContent>
    </Dialog>
  );
}
