import { lazy, Suspense, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { MochiAvatar } from './mochi/Characters';
import './mochi/mochi.css';

const Chat = lazy(() =>
  import('./mochi/MochiChat').then((module) => ({ default: module.MochiChat })),
);

export function BuddyDock() {
  const { pathname } = useLocation();
  if (['/dashboard', '/dashboard/assistant', '/dashboard/chatbot'].includes(pathname)) return null;
  return <Dock key={pathname} />;
}

function Dock() {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button type="button" className="buddy-dock" aria-label="Chat with Mochi">
          <span className="mochi-surface mochi-dock-art">
            <MochiAvatar pose="resting" />
          </span>
          <span>Chat with Mochi</span>
        </button>
      </DialogTrigger>
      <DialogContent className="mochi-dock-dialog">
        <DialogTitle className="sr-only">Chat with Mochi</DialogTitle>
        <DialogDescription className="sr-only">Your MindfulStep companion</DialogDescription>
        <Suspense fallback={<p role="status">Opening chat…</p>}>
          <Chat layout="floating" />
        </Suspense>
      </DialogContent>
    </Dialog>
  );
}
