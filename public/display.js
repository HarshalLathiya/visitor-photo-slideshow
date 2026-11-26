(() => {
  const $ = (id) => document.getElementById(id);
  const key = new URLSearchParams(location.search).get('key') || '';
  const layers = [$('slide-a'), $('slide-b')];
  let front = 0;
  let showing = 0; // increments per slide so a slow image load cannot overwrite a newer slide

  $('upload-url').textContent = `${location.host}/`;

  function setStatus(msg) {
    $('status').textContent = msg;
    $('status').hidden = !msg;
  }

  function showIdle() {
    showing++;
    layers.forEach((l) => l.classList.remove('visible'));
    $('caption').hidden = true;
    $('timer').style.transition = 'none';
    $('timer').style.width = '0';
    $('idle').hidden = false;
  }

  function showSlide(slide) {
    const token = ++showing;
    const back = layers[1 - front];
    back.onload = () => {
      if (token !== showing) return;
      back.classList.add('visible');
      layers[front].classList.remove('visible');
      front = 1 - front;
      $('idle').hidden = true;
      $('caption').textContent = slide.isNew ? `Welcome, ${slide.caption}!` : `${slide.caption} · from an earlier visit`;
      $('caption').hidden = false;
      startTimer(slide.durationMs);
    };
    back.onerror = () => {
      if (token === showing) showIdle(); // e.g. the photo was deleted a moment ago
    };
    back.src = `${slide.photoUrl}?key=${encodeURIComponent(key)}`;
  }

  function startTimer(ms) {
    const bar = $('timer');
    bar.style.transition = 'none';
    bar.style.width = '0';
    void bar.offsetWidth; // restart the CSS transition
    bar.style.transition = `width ${ms}ms linear`;
    bar.style.width = '100%';
  }

  function connect() {
    if (!key) {
      setStatus('Add ?key=YOUR_DISPLAY_KEY to the address to start the slideshow.');
      return;
    }
    const events = new EventSource(`/api/display/events?key=${encodeURIComponent(key)}`);
    events.addEventListener('open', () => setStatus(''));
    events.addEventListener('slide', (e) => {
      const slide = JSON.parse(e.data);
      if (slide) showSlide(slide);
      else showIdle();
    });
    events.addEventListener('error', () => {
      // The browser retries dropped connections by itself. CLOSED means the
      // server refused us (usually a wrong key), so retry slowly.
      if (events.readyState === EventSource.CLOSED) {
        setStatus('Cannot connect to the slideshow. Check the display key. Retrying...');
        setTimeout(connect, 10_000);
      } else {
        setStatus('Reconnecting...');
      }
    });
  }

  showIdle();
  connect();
})();
