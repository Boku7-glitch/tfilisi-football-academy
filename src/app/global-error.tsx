'use client';

// Last-resort error screen (when even the main layout crashes). Reports the error to Sentry.
import * as Sentry from '@sentry/nextjs';
import { useEffect } from 'react';

export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="ka">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#061325',
          color: 'white',
          fontFamily: 'system-ui, sans-serif',
          padding: 24,
          textAlign: 'center',
        }}
      >
        <div style={{ maxWidth: 420 }}>
          <h1 style={{ fontSize: 22, marginBottom: 12 }}>დაფიქსირდა შეცდომა</h1>
          <p style={{ fontSize: 14, color: '#94a3b8', lineHeight: 1.6, marginBottom: 20 }}>
            ბოდიშს გიხდით. შეცდომის შესახებ ინფორმაცია უკვე გადაეცა ჩვენს გუნდს. სცადეთ გვერდის განახლება.
          </p>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- the app shell is broken here, a plain link is safest */}
          <a
            href="/"
            style={{
              display: 'inline-block',
              padding: '12px 22px',
              borderRadius: 12,
              background: '#2563eb',
              color: 'white',
              fontWeight: 800,
              fontSize: 13,
              textDecoration: 'none',
            }}
          >
            მთავარ გვერდზე დაბრუნება
          </a>
        </div>
      </body>
    </html>
  );
}
