(() => {
  const STORAGE_KEY = 'visitor';
  const $ = (id) => document.getElementById(id);
  const form = $('upload-form');
  let limits = { maxFileMb: 10, maxFilesPerUpload: 10 };

  // ---- Remembering the visitor on this device ------------------------------

  function loadVisitor() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY));
    } catch {
      return null;
    }
  }
  function saveVisitor(v) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(v));
    } catch {
      /* private mode: the visitor can still type their code next time */
    }
  }
  function forgetVisitor() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }

  function showVisitor() {
    const v = loadVisitor();
    $('welcome-back').hidden = !v;
    $('code-box').hidden = Boolean(v);
    if (v) {
      $('welcome-name').textContent = v.name;
      $('welcome-code').textContent = v.code;
      $('name').value = v.name;
      $('forget-code').value = v.code;
    }
  }

  $('not-me').addEventListener('click', () => {
    forgetVisitor();
    $('name').value = '';
    $('forget-code').value = '';
    showVisitor();
  });

  // ---- Upload ---------------------------------------------------------------

  function showError(msg) {
    $('error').textContent = msg;
    $('error').hidden = !msg;
  }

  function validate() {
    const files = [...$('photos').files];
    if (!$('name').value.trim()) return 'Please enter your name.';
    if (files.length === 0) return 'Please choose at least one photo.';
    if (files.length > limits.maxFilesPerUpload) {
      return `You can upload at most ${limits.maxFilesPerUpload} photos at a time.`;
    }
    const big = files.find((f) => f.size > limits.maxFileMb * 1024 * 1024);
    if (big) return `"${big.name}" is larger than ${limits.maxFileMb} MB.`;
    if (!$('consent').checked) return 'Please tick the consent box to continue.';
    return '';
  }

  function send(data) {
    // XMLHttpRequest rather than fetch, because it reports upload progress.
    return new Promise((resolve) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/uploads');
      xhr.responseType = 'json';
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) $('progress').value = Math.round((e.loaded / e.total) * 100);
      };
      xhr.onload = () => resolve({ status: xhr.status, body: xhr.response || {} });
      xhr.onerror = () => resolve({ status: 0, body: { error: 'Network error. Please check your connection and try again.' } });
      xhr.send(data);
    });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const problem = validate();
    showError(problem);
    if (problem) return;

    const stored = loadVisitor();
    const data = new FormData(form);
    if (stored) data.set('visitorCode', stored.code);

    $('submit').disabled = true;
    $('progress').hidden = false;
    $('progress').value = 0;
    const { status, body } = await send(data);
    $('submit').disabled = false;
    $('progress').hidden = true;

    if (status !== 201) {
      if (status === 404 && stored) forgetVisitor(); // the saved code was deleted
      showError(body.error || 'Upload failed. Please try again.');
      showVisitor();
      return;
    }

    const name = $('name').value.trim();
    saveVisitor({ name, code: body.visitorCode });

    const photos = body.newPhotos === 1 ? '1 photo' : `${body.newPhotos} photos`;
    let text = `Thanks, ${name}! Your ${photos} will play `;
    text += body.startsInSeconds > 0 ? `in about ${body.startsInSeconds} seconds.` : 'right now.';
    if (body.previousPhotos > 0) text += ` ${body.previousPhotos} from your earlier visits will play straight after.`;
    $('result-text').textContent = text;
    $('new-code').hidden = body.returning;
    $('new-code-value').textContent = body.visitorCode;
    form.hidden = true;
    $('welcome-back').hidden = true;
    $('result').hidden = false;
  });

  $('again').addEventListener('click', () => {
    form.reset();
    form.hidden = false;
    $('result').hidden = true;
    showVisitor();
  });

  // ---- Withdrawing consent ---------------------------------------------------

  $('forget').addEventListener('click', async () => {
    const code = $('forget-code').value.trim();
    if (!code) {
      $('forget-msg').textContent = 'Enter your visitor code.';
      return;
    }
    if (!window.confirm('Delete your name and all your photos? This cannot be undone.')) return;
    const res = await fetch('/api/forget', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visitorCode: code }),
    }).catch(() => null);
    const body = res ? await res.json().catch(() => ({})) : {};
    if (res && res.ok) {
      forgetVisitor();
      $('forget-code').value = '';
      $('name').value = '';
      showVisitor();
      $('forget-msg').textContent = `Done. ${body.deletedPhotos} photo(s) deleted.`;
    } else {
      $('forget-msg').textContent = body.error || 'Could not delete. Please try again.';
    }
  });

  // ---- Start -----------------------------------------------------------------

  fetch('/api/config')
    .then((r) => r.json())
    .then((c) => {
      limits = c;
      $('limits').textContent = `JPEG, PNG or WebP. Up to ${c.maxFilesPerUpload} photos, ${c.maxFileMb} MB each.`;
    })
    .catch(() => {});
  showVisitor();
})();
