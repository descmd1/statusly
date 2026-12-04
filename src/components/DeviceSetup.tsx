import { useState } from 'react';
import { useApp } from '../app-context';
import { PushState, useInstall, usePush } from '../device';
import { errMsg } from '../util';

const PUSH_TEXT: Record<PushState, string> = {
  on: 'On for this device. You’ll get a notification when a post is due.',
  off: 'Get a notification on this device when a post is due.',
  blocked: 'Notifications are blocked for Statusly. Allow them in your browser’s site settings, then come back.',
  'needs-install': 'On iPhone and iPad, add Statusly to your Home Screen first (see above), then turn notifications on from there.',
  unsupported: 'This browser doesn’t support notifications.',
  loading: 'Checking…',
};

function IosSteps() {
  return (
    <ol className="small setup-steps">
      <li>
        Open Statusly in <strong>Safari</strong>.
      </li>
      <li>
        Tap the <strong>Share</strong> button (the square with an arrow).
      </li>
      <li>
        Choose <strong>Add to Home Screen</strong>, then <strong>Add</strong>.
      </li>
    </ol>
  );
}

/** Settings section: install the app and turn push notifications on or off for this device. */
export function DeviceSetup() {
  const { toast } = useApp();
  const { state: install, install: doInstall } = useInstall();
  const push = usePush();
  const [busy, setBusy] = useState(false);

  async function togglePush() {
    setBusy(true);
    try {
      if (push.state === 'on') {
        await push.disable();
        toast('Notifications off for this device');
      } else {
        const s = await push.enable();
        if (s === 'on') toast('Notifications on');
        else if (s === 'blocked') toast('Notifications are blocked in your browser settings', 'error');
      }
    } catch (err) {
      toast(errMsg(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="section card stack">
      <h2 className="card-title">App & notifications</h2>

      <div className="stack">
        <strong className="small">Install Statusly</strong>
        {install === 'installed' && <p className="small text-ok">Installed. You’re using the app from your home screen.</p>}
        {install === 'prompt' && (
          <div className="row wrap">
            <p className="small grow">Add Statusly to your home screen so it opens like an app.</p>
            <button className="btn primary sm" onClick={() => void doInstall()}>
              Install app
            </button>
          </div>
        )}
        {install === 'ios' && (
          <>
            <p className="small">Add Statusly to your Home Screen so it opens like an app:</p>
            <IosSteps />
          </>
        )}
        {install === 'unavailable' && (
          <p className="small muted">
            Open Statusly on your phone in Chrome (Android) or Safari (iPhone) to add it to your home screen. In Chrome on a computer, use the
            install icon in the address bar.
          </p>
        )}
      </div>

      <div className="stack">
        <strong className="small">Notifications</strong>
        <div className="row wrap">
          <p className={`small grow ${push.state === 'blocked' ? 'text-warn' : ''}`}>{PUSH_TEXT[push.state]}</p>
          {(push.state === 'on' || push.state === 'off') && (
            <button className={`btn sm ${push.state === 'on' ? 'ghost' : 'primary'}`} onClick={togglePush} disabled={busy}>
              {push.state === 'on' ? 'Turn off' : 'Turn on'}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

const DISMISS_KEY = 'statusly.setupDismissed';

function dismissed(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

/** One-time prompt on Today: install the app and/or turn on notifications. */
export function SetupBanner() {
  const { toast } = useApp();
  const { state: install, install: doInstall } = useInstall();
  const push = usePush();
  const [hidden, setHidden] = useState(dismissed);
  const [busy, setBusy] = useState(false);

  const canInstall = install === 'prompt' || install === 'ios';
  const canPush = push.state === 'off';
  if (hidden || (!canInstall && !canPush)) return null;

  function dismiss() {
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // not remembered; it will show again next time
    }
    setHidden(true);
  }

  async function enablePush() {
    setBusy(true);
    try {
      const s = await push.enable();
      if (s === 'on') toast('Notifications on. We’ll tell you when a post is due.');
      else if (s === 'blocked') toast('Notifications are blocked in your browser settings', 'error');
    } catch (err) {
      toast(errMsg(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="note setup-banner stack" role="region" aria-label="Set up Statusly on this device">
      <strong>Never miss a post</strong>
      {canPush && <p className="small">Get a notification on this device the moment a post is due. One tap opens it, ready to share.</p>}
      {install === 'prompt' && <p className="small">Install Statusly on your home screen so it opens like an app.</p>}
      {install === 'ios' && (
        <>
          <p className="small">Add Statusly to your Home Screen to get notifications on iPhone:</p>
          <IosSteps />
        </>
      )}
      <div className="row wrap">
        {canPush && (
          <button className="btn primary sm" onClick={enablePush} disabled={busy}>
            Turn on notifications
          </button>
        )}
        {install === 'prompt' && (
          <button className={`btn sm ${canPush ? '' : 'primary'}`} onClick={() => void doInstall()}>
            Install app
          </button>
        )}
        <button className="btn ghost sm" onClick={dismiss}>
          Not now
        </button>
      </div>
    </div>
  );
}
