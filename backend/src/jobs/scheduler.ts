import { autoReleaseService } from '../modules/reservations/services/auto-release.service';
import { waitlistService } from '../modules/waitlist/services/waitlist.service';

/** In-process background jobs: no external infrastructure needed. */
export function startScheduler(intervalMs = 60_000): () => void {
  let running = false;

  const tick = async () => {
    if (running) return; // never overlap two runs
    running = true;
    try {
      const released = await autoReleaseService.releaseUnclaimed();
      const expired = await waitlistService.processExpiredOffers();
      if (released || expired) {
        console.log(`[scheduler] released=${released} expiredOffers=${expired}`);
      }
    } catch (error) {
      console.error('[scheduler] tick failed', error);
    } finally {
      running = false;
    }
  };

  const timer = setInterval(tick, intervalMs);
  timer.unref();
  return () => clearInterval(timer);
}