// One prefix (and icon) for every console message, so users can filter on it.
export const LOG_PREFIX = "🐈‍⬛ [BCTP]";
export const info = (message, ...rest) => console.log(`${LOG_PREFIX} ${message}`, ...rest);
export const warn = (message, ...rest) => console.warn(`${LOG_PREFIX} ${message}`, ...rest);
export const error = (message, ...rest) => console.error(`${LOG_PREFIX} ${message}`, ...rest);
