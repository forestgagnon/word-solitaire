import { useState } from 'preact/hooks';
import { useRegisterSW } from 'virtual:pwa-register/preact';

/** Small dismissible bar shown when a new version is waiting. Never reloads on its own. */
export function UpdateNotice() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  const [dismissed, setDismissed] = useState(false);

  if (!needRefresh || dismissed) return null;
  return (
    <div class="update-notice" role="status">
      <span>A new version is ready.</span>
      <button type="button" onClick={() => void updateServiceWorker(true)}>
        Reload
      </button>
      <button
        type="button"
        aria-label="Dismiss"
        onClick={() => {
          setDismissed(true);
          setNeedRefresh(false);
        }}
      >
        ×
      </button>
    </div>
  );
}
