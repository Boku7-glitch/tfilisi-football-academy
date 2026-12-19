// Sentry on the server (API routes, server rendering). Loaded by src/instrumentation.ts.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from '@sentry/nextjs';
import { sentryBaseOptions } from './src/lib/sentryOptions';

Sentry.init(sentryBaseOptions);
