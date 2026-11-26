const test = require('node:test');
const assert = require('node:assert/strict');
const { SlideshowQueue } = require('../src/slideshowQueue');

function setup(t) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const queue = new SlideshowQueue({ slideMs: 1000 });
  const shown = [];
  queue.on('slide', (s) => shown.push(s && s.photoId));
  t.after(() => queue.stop());
  // Mock timers do not fire a timer scheduled during the same tick(), so advance one slide at a time.
  const play = (slides) => {
    for (let i = 0; i < slides; i++) t.mock.timers.tick(1000);
  };
  return { queue, shown, play };
}

test('plays a batch immediately, each slide for the set duration, then goes idle', (t) => {
  const { queue, shown } = setup(t);
  const wait = queue.enqueue({ visitorId: 1, caption: 'Asha', newPhotoIds: ['a1', 'a2'], previousPhotoIds: [] });
  assert.equal(wait, 0);
  assert.deepEqual(shown, ['a1']);

  t.mock.timers.tick(999);
  assert.deepEqual(shown, ['a1']);
  t.mock.timers.tick(1);
  assert.deepEqual(shown, ['a1', 'a2']);
  t.mock.timers.tick(1000);
  assert.deepEqual(shown, ['a1', 'a2', null]);
  assert.equal(queue.current, null);
});

test('new photos play before previous ones', (t) => {
  const { queue, shown, play } = setup(t);
  queue.enqueue({ visitorId: 1, caption: 'Asha', newPhotoIds: ['new'], previousPhotoIds: ['old1', 'old2'] });
  play(3);
  assert.deepEqual(shown, ['new', 'old1', 'old2', null]);
});

test('concurrent visitors are played first come, first served without interleaving', (t) => {
  const { queue, shown, play } = setup(t);
  queue.enqueue({ visitorId: 1, caption: 'A', newPhotoIds: ['a1', 'a2'], previousPhotoIds: [] });
  const waitB = queue.enqueue({ visitorId: 2, caption: 'B', newPhotoIds: ['b1'], previousPhotoIds: ['b0'] });
  const waitC = queue.enqueue({ visitorId: 3, caption: 'C', newPhotoIds: ['c1'], previousPhotoIds: [] });
  assert.equal(waitB, 2000);
  assert.equal(waitC, 4000);
  play(5);
  assert.deepEqual(shown, ['a1', 'a2', 'b1', 'b0', 'c1', null]);
});

test('wait time accounts for the part of the current slide already shown', (t) => {
  const { queue } = setup(t);
  queue.enqueue({ visitorId: 1, caption: 'A', newPhotoIds: ['a1'], previousPhotoIds: [] });
  t.mock.timers.tick(400);
  assert.equal(queue.enqueue({ visitorId: 2, caption: 'B', newPhotoIds: ['b1'], previousPhotoIds: [] }), 600);
});

test('removing a visitor drops their queued slides and skips the one on screen', (t) => {
  const { queue, shown } = setup(t);
  queue.enqueue({ visitorId: 1, caption: 'A', newPhotoIds: ['a1', 'a2'], previousPhotoIds: [] });
  queue.enqueue({ visitorId: 2, caption: 'B', newPhotoIds: ['b1'], previousPhotoIds: [] });
  queue.removeVisitor(1);
  assert.deepEqual(shown, ['a1', 'b1']);
  t.mock.timers.tick(1000);
  assert.deepEqual(shown, ['a1', 'b1', null]);
});
