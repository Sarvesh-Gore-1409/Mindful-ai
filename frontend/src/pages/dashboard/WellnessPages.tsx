import { PreviewHeading } from '@/components/common/PreviewHeading';
import { WebsiteGrid } from '@/features/activity/WebsiteGrid';
import { useWorkspaceSync } from '@/features/auth/workspace-sync';
import { TaperingTracker } from '@/features/detox/TaperingTracker';
import { FocusTimer } from '@/features/focus/FocusTimer';
import { BreakStatus, OfflineMatcher } from '@/features/offline-activities/OfflineMatcher';

export function ActivityPage() {
  return (
    <div className="stack">
      <PreviewHeading title="Browser Activity">
        Set demonstration focus preferences for familiar websites.
      </PreviewHeading>
      <WebsiteGrid />
    </div>
  );
}

export function DetoxPage() {
  const { signedIn } = useWorkspaceSync();
  return (
    <div className="stack">
      <PreviewHeading title="Adaptive Digital Detox">
        {signedIn
          ? 'Review measured browsing and approve a voluntary daily goal.'
          : 'Choose a stage and adjust a voluntary target for this preview.'}
      </PreviewHeading>
      <TaperingTracker />
    </div>
  );
}

export function FocusPage() {
  return (
    <div className="stack">
      <PreviewHeading title="Focus Timer & Productivity">
        Plan a study or work block and try a local timer.
      </PreviewHeading>
      <FocusTimer />
      <BreakStatus />
    </div>
  );
}

export function OfflinePage() {
  return (
    <div className="stack">
      <PreviewHeading title="Offline Activity Hub">
        Pick something you can do away from your screen.
      </PreviewHeading>
      <OfflineMatcher />
    </div>
  );
}
