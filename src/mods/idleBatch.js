import { warn as logWarn } from "../log.js";
const reported = new Set();
/** One item failing must not stop the queue, but a real bug must not stay hidden at debug level either. */
function reportItemFailure(error) {
    const key = String(error?.message ?? error);
    if (reported.has(key)) return;
    if (reported.size >= 50) reported.clear();
    reported.add(key);
    logWarn("DOM translation failed (item skipped; further identical errors are not repeated)", error);
}

/** Time-sliced, deduplicated queue; timed-out idle callbacks must still make progress. */
export function createIdleBatchProcessor(processOne, env = globalThis) {
    const queue = new Set();
    let scheduled = false, disposed = false, handle, kind;
    function pump(deadline) {
        if (disposed) return;
        try {
            let count = 0;
            while (queue.size && count < 24 &&
                (!deadline || deadline.didTimeout || deadline.timeRemaining() > 1)) {
                const item = queue.values().next().value;
                queue.delete(item);
                try { processOne(item); } catch (error) { reportItemFailure(error); }
                count++;
            }
        } finally {
            scheduled = false;
            if (queue.size) schedule();
        }
    }
    function schedule() {
        if (scheduled || disposed) return;
        scheduled = true;
        if (typeof env.requestIdleCallback === "function") {
            kind = "idle";
            handle = env.requestIdleCallback(pump, { timeout: 200 });
        } else {
            kind = "frame";
            handle = env.requestAnimationFrame(() => {
                if (disposed) return;
                kind = "timer";
                handle = env.setTimeout(() => pump(), 0);
            });
        }
    }
    return {
        push(item) {
            if (disposed) return;
            queue.add(item);
            schedule();
        },
        dispose() {
            disposed = true;
            queue.clear();
            if (kind === "idle") env.cancelIdleCallback?.(handle);
            else if (kind === "frame") env.cancelAnimationFrame?.(handle);
            else if (kind === "timer") env.clearTimeout(handle);
        },
    };
}


/**
 * Frame-priority, deduplicated queue for small UI surfaces that must be translated
 * before their next paint. Keep this separate from idle batches: requestIdleCallback
 * may run after the user has already seen the original-language frame.
 * Optional `hooks.before` runs just before a batch is drained (it may still push work, e.g. records other frame
 * callbacks left pending) and `hooks.after` right after it (e.g. to drop the mutation records our own writes caused).
 */
export function createFrameBatchProcessor(processOne, env = globalThis, hooks = {}) {
    const queue = new Set();
    let scheduled = false, disposed = false, handle, kind;

    function pump() {
        if (disposed) return;
        try {
            // A settings root is normally queued as one item. Drain the current frame's
            // work together so all text is ready before the browser paints that frame.
            try { hooks.before?.(); } catch (error) { reportItemFailure(error); }
            const items = [...queue];
            queue.clear();
            for (const item of items) {
                if (disposed) break;
                try { processOne(item); } catch (error) { reportItemFailure(error); }
            }
            if (!disposed) try { hooks.after?.(); } catch (error) { reportItemFailure(error); }
        } finally {
            scheduled = false;
            if (queue.size) schedule();
        }
    }

    function schedule() {
        if (scheduled || disposed) return;
        scheduled = true;
        if (typeof env.requestAnimationFrame === "function") {
            kind = "frame";
            handle = env.requestAnimationFrame(pump);
        } else {
            kind = "timer";
            handle = env.setTimeout(pump, 0);
        }
    }

    return {
        push(item) {
            if (disposed) return;
            queue.add(item);
            schedule();
        },
        dispose() {
            disposed = true;
            queue.clear();
            if (kind === "frame") env.cancelAnimationFrame?.(handle);
            else if (kind === "timer") env.clearTimeout?.(handle);
        },
    };
}
