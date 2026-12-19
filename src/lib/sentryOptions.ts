// Shared Sentry (error tracking) settings for the browser and the server.
// Errors go to the "tfilisi-football-academy" project in Sentry (EU data region).
// The DSN only allows sending errors in; it is not a secret.

export const SENTRY_DSN =
  'https://562d6a82f70685ef741d5587fb688163@o4512630105440256.ingest.de.sentry.io/4512630115729488';

export const sentryBaseOptions = {
  dsn: SENTRY_DSN,

  // Only the live site reports errors; `npm run dev` on your computer does not.
  enabled: process.env.NODE_ENV === 'production',

  // Performance tracing on 10% of page loads is plenty for a site this size and stays far inside
  // the free plan.
  tracesSampleRate: 0.1,

  // Parents' and children's data must not end up in Sentry (see /privacy):
  // no user info (email, IP), no cookies, no headers (sign-in tokens), no request/response bodies,
  // no URL query parameters.
  sendDefaultPii: false,
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
  },
};
