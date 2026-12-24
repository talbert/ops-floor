// Play time in whole milliseconds, without pauses.

/** @param {() => number} now Time in ms on the same scale as `event.timeStamp`. */
export function createClock(now) {
  let before = 0; // play time collected before the last start
  let since = 0; // value of now() at the last start or resume
  let running = false;

  /** @param {number} stamp */
  function at(stamp) {
    if (!running) return Math.floor(before);
    return Math.floor(before + Math.max(0, stamp - since));
  }

  return {
    start() {
      before = 0;
      since = now();
      running = true;
    },
    pause() {
      if (!running) return;
      before += Math.max(0, now() - since);
      running = false;
    },
    resume() {
      if (running) return;
      since = now();
      running = true;
    },
    time() {
      return at(now());
    },
    /** Play time of an event stamp. Never later than the present. @param {number} stamp */
    toPlayTime(stamp) {
      return at(Math.min(stamp, now()));
    },
    running() {
      return running;
    },
  };
}
