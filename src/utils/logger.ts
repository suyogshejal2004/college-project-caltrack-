// Set this to TRUE when building for production (App Store/Play Store)
const IS_PRODUCTION = false;

export const Logger = {
  log: (...args: any[]) => {
    if (!IS_PRODUCTION) console.log('[CALTRACK LOG]:', ...args);
  },
  info: (...args: any[]) => {
    if (!IS_PRODUCTION) console.info('[CALTRACK INFO]:', ...args);
  },
  debug: (...args: any[]) => {
    if (!IS_PRODUCTION) console.log('[CALTRACK DEBUG]:', ...args);
  },
  warn: (...args: any[]) => {
    if (!IS_PRODUCTION) console.warn('[CALTRACK WARN]:', ...args);
  },
  error: (...args: any[]) => {
    if (!IS_PRODUCTION) console.error('[CALTRACK ERROR]:', ...args);
  },
};
