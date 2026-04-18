import { useEffect, useRef, useState } from 'react';

declare global {
  interface Window {
    turnstile?: {
      render: (container: HTMLElement, options: Record<string, unknown>) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
    };
  }
}

let scriptPromise: Promise<void> | null = null;

const ensureTurnstileScript = () => {
  if (window.turnstile) return Promise.resolve();
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-turnstile-script="1"]') as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Turnstile script failed')), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.dataset.turnstileScript = '1';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Turnstile script failed'));
    document.head.appendChild(script);
  });

  return scriptPromise;
};

export default function TurnstileWidget({
  siteKey,
  refreshKey,
  onToken,
}: {
  siteKey: string;
  refreshKey: string | number;
  onToken: (token: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenRef = useRef(onToken);
  const [scriptError, setScriptError] = useState(false);
  const [widgetError, setWidgetError] = useState('');
  const effectiveSiteKey = siteKey;

  useEffect(() => {
    onTokenRef.current = onToken;
  }, [onToken]);

  useEffect(() => {
    let mounted = true;
    if (!effectiveSiteKey || !containerRef.current) return;

    onTokenRef.current('');
    setScriptError(false);
    setWidgetError('');
    void ensureTurnstileScript()
      .then(() => {
        if (!mounted || !containerRef.current || !window.turnstile) return;
        if (widgetIdRef.current) {
          try {
            window.turnstile.remove(widgetIdRef.current);
          } catch {
            // ignore stale widget cleanup
          }
          widgetIdRef.current = null;
        }
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: effectiveSiteKey,
          callback: (token: string) => onTokenRef.current(token),
          retry: 'never',
          'refresh-expired': 'manual',
          'refresh-timeout': 'manual',
          'expired-callback': () => {
            setWidgetError('Captcha suresi doldu. Tekrar dogrula.');
            onTokenRef.current('');
          },
          'error-callback': (code?: string) => {
            setWidgetError(code ? `Captcha hatasi: ${code}` : 'Captcha dogrulamasi basarisiz oldu.');
            onTokenRef.current('');
          },
        });
      })
      .catch(() => {
        setScriptError(true);
        onTokenRef.current('');
      });

    return () => {
      mounted = false;
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // ignore stale widget cleanup
        }
      }
      widgetIdRef.current = null;
    };
  }, [effectiveSiteKey, refreshKey]);

  if (!effectiveSiteKey) {
    return (
      <div className="rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-200">
        Captcha ayari eksik. VITE_TURNSTILE_SITE_KEY tanimlanmali.
      </div>
    );
  }

  if (scriptError) {
    return (
      <div className="rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-200">
        Captcha servisine baglanilamadi. Internet, DNS veya reklam engelleyici kontrol et.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div ref={containerRef} className="min-h-16" />
      {widgetError ? <div className="text-xs text-red-300">{widgetError}</div> : null}
    </div>
  );
}
