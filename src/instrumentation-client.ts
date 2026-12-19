// Sentry in the visitor's browser: reports JavaScript errors on any page.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/
//
// Session Replay (screen recordings) is deliberately left out: the portal and admin panel show
// children's and parents' personal data.

import * as Sentry from '@sentry/nextjs';
import { sentryBaseOptions } from './lib/sentryOptions';

Sentry.init(sentryBaseOptions);

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
