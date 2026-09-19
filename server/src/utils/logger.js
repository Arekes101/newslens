/**
 * Centralized Logger utility for standard console logging.
 */
export const logger = {
  info: (msg, ...args) => console.log(`ℹ️ [INFO] ${msg}`, ...args),
  success: (msg, ...args) => console.log(`✨ [SUCCESS] ${msg}`, ...args),
  warn: (msg, ...args) => console.warn(`⚠️ [WARN] ${msg}`, ...args),
  error: (msg, ...args) => console.error(`❌ [ERROR] ${msg}`, ...args),
};

export default logger;
