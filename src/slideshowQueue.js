const { EventEmitter } = require('node:events');

/**
 * A single server-side play queue shared by every connected display.
 *
 * Uploads are appended in the order they finish, so concurrent visitors are
 * played one after another (first come, first served) and a visitor's photos
 * are never interleaved with someone else's.
 *
 * Emits 'slide' with the slide now showing, or null when the queue is empty.
 */
class SlideshowQueue extends EventEmitter {
  constructor({ slideMs }) {
    super();
    this.slideMs = slideMs;
    this.pending = [];
    this.current = null;
    this.timer = null;
  }

  /**
   * @param {{visitorId:number, caption:string, newPhotoIds:string[], previousPhotoIds:string[]}} batch
   * @returns {number} milliseconds until this batch starts playing
   */
  enqueue({ visitorId, caption, newPhotoIds, previousPhotoIds }) {
    const waitMs = this.msUntilFree();
    for (const photoId of newPhotoIds) this.pending.push({ photoId, visitorId, caption, isNew: true });
    for (const photoId of previousPhotoIds) this.pending.push({ photoId, visitorId, caption, isNew: false });
    if (!this.current) this.advance();
    return waitMs;
  }

  msUntilFree() {
    if (!this.current) return 0;
    const remaining = Math.max(0, this.current.endsAt - Date.now());
    return remaining + this.pending.length * this.slideMs;
  }

  /** Drops everything queued for a visitor, including the slide on screen (used when they withdraw consent). */
  removeVisitor(visitorId) {
    this.pending = this.pending.filter((s) => s.visitorId !== visitorId);
    if (this.current && this.current.visitorId === visitorId) this.advance();
  }

  advance() {
    clearTimeout(this.timer);
    this.timer = null;
    const next = this.pending.shift();
    if (!next) {
      this.current = null;
      this.emit('slide', null);
      return;
    }
    this.current = { ...next, durationMs: this.slideMs, endsAt: Date.now() + this.slideMs };
    this.timer = setTimeout(() => this.advance(), this.slideMs);
    this.emit('slide', this.current);
  }

  stop() {
    clearTimeout(this.timer);
    this.timer = null;
  }
}

module.exports = { SlideshowQueue };
