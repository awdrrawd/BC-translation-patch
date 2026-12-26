// Static imports here must remain free of dictionaries and startup side effects.
import { startOnce } from "./lifecycle.js";
import { error as logError } from "./log.js";

startOnce(globalThis, async state => {
    const { init } = await import("./app.js");
    return init(state);
}).catch(error => logError("Failed to load; use BCTP.retry() or load again to retry:", error));
