import { lazy, Suspense, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Robot } from './Robot';

const Chat = lazy(() => import('./Companion').then((module) => ({ default: module.Companion })));

export function BuddyDock() {
  const location = useLocation();
  return <Dock key={location.pathname} />;
}

function Dock() {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button type="button" className="buddy-dock" aria-label="Chat with Mira">
          <span className="buddy-dock-art">
            <Robot />
          </span>
          <span>Chat with Mira</span>
        </button>
      </DialogTrigger>
      <DialogContent className="buddy-dialog">
        <DialogTitle className="sr-only">Chat with Mira</DialogTitle>
        <DialogDescription className="sr-only">Your MindfulStep companion</DialogDescription>
        <Suspense fallback={<p role="status">Opening chat…</p>}>
          <Chat floating />
        </Suspense>
      </DialogContent>
    </Dialog>
  );
}
