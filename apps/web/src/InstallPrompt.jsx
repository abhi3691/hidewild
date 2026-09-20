import React, { useEffect, useState } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";
import { icon } from "./icons.js";

const DISMISS_KEY = "hidewild-install-dismissed-at";
const DISMISS_DAYS = 7;

function Icon({ name }) {
  return <span dangerouslySetInnerHTML={{ __html: icon(name) }} />;
}

function isStandalone() {
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    window.navigator.standalone === true
  );
}

function isIOS() {
  return (
    /iphone|ipad|ipod/i.test(window.navigator.userAgent) ||
    (window.navigator.platform === "MacIntel" &&
      window.navigator.maxTouchPoints > 1)
  );
}

function recentlyDismissed() {
  const at = Number(localStorage.getItem(DISMISS_KEY) || 0);
  return at && Date.now() - at < DISMISS_DAYS * 24 * 60 * 60 * 1000;
}

export function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [visible, setVisible] = useState(false);
  const [iosHint, setIosHint] = useState(false);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      registration &&
        setInterval(() => registration.update().catch(() => {}), 60 * 60 * 1000);
    },
  });

  useEffect(() => {
    if (isStandalone() || recentlyDismissed()) return;

    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setVisible(true);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);

    if (isIOS()) {
      setIosHint(true);
      setVisible(true);
    }

    const onInstalled = () => {
      setVisible(false);
      setDeferredPrompt(null);
    };
    window.addEventListener("appinstalled", onInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  function dismiss() {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setVisible(false);
  }

  async function install() {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice.catch(() => {});
    setDeferredPrompt(null);
    setVisible(false);
  }

  return (
    <>
      {needRefresh && (
        <div className="pwa-toast" role="status">
          <span>
            <Icon name="forest" /> A new version of Hidewild is ready.
          </span>
          <div className="pwa-toast-actions">
            <button
              className="primary"
              onClick={() => updateServiceWorker(true)}
            >
              Reload
            </button>
            <button onClick={() => setNeedRefresh(false)}>Later</button>
          </div>
        </div>
      )}
      {offlineReady && !needRefresh && (
        <div
          className="pwa-toast pwa-toast-quiet"
          role="status"
          ref={(el) => {
            if (el) setTimeout(() => setOfflineReady(false), 4000);
          }}
        >
          <span>
            <Icon name="forest" /> Hidewild is ready to play offline.
          </span>
        </div>
      )}
      {visible && (
        <div className="install-banner" role="dialog" aria-label="Install Hidewild">
          <div className="install-banner-icon">
            <Icon name="forest" />
          </div>
          <div className="install-banner-body">
            <strong>Install Hidewild</strong>
            {iosHint ? (
              <p>
                Add Hidewild to your home screen: tap{" "}
                <Icon name="share" /> Share, then “Add to Home Screen”.
              </p>
            ) : (
              <p>Play full screen, load faster, and hop in offline-ready.</p>
            )}
          </div>
          <div className="install-banner-actions">
            {!iosHint && (
              <button className="primary" onClick={install}>
                Install
              </button>
            )}
            <button className="icon-button" aria-label="Dismiss" onClick={dismiss}>
              <Icon name="close" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
