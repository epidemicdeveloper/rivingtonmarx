(() => {
  const form = document.querySelector('#rivington-import');
  if (!form) return;

  const buttons = [...form.querySelectorAll('[data-step]')];
  const log = form.querySelector('[data-log]');

  function report(message) {
    const entry = document.createElement('p');
    entry.textContent = message;
    log.append(entry);
  }

  async function request(step, archive) {
    const body = new FormData();
    body.set('action', 'rivington_seed_import');
    body.set('nonce', form.elements.rivington_import_nonce.value);
    body.set('step', step);
    body.set('isolate', form.elements.isolate.checked ? '1' : '0');
    if (archive) body.set('archive', archive);

    const response = await fetch(form.dataset.endpoint, {
      method: 'POST', credentials: 'same-origin', body,
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.success) {
      throw new Error(result?.data?.message || `WordPress could not finish this request (HTTP ${response.status}).`);
    }
    return result.data;
  }

  async function run(step) {
    buttons.forEach((button) => { button.disabled = true; });
    form.elements.isolate.disabled = true;
    try {
      const check = await request('check');
      report(check.message);
      if (step === 'upload') {
        const archives = [...form.elements.archives.files];
        if (!archives.length) throw new Error('Choose the approved image ZIP files first.');
        for (const archive of archives) {
          if (archive.size > Number(form.dataset.limit)) {
            throw new Error(`${archive.name} exceeds the WordPress upload limit.`);
          }
          report(`${archive.name} — ${(await request('upload', archive)).message}`);
        }
      } else if (step === 'pages') {
        let done = false;
        while (!done) {
          const result = await request('pages');
          report(result.message);
          done = result.done;
        }
      }
    } catch (error) {
      report(error.message);
    } finally {
      buttons.forEach((button) => { button.disabled = false; });
      form.elements.isolate.disabled = false;
    }
  }

  buttons.forEach((button) => {
    button.addEventListener('click', () => { void run(button.dataset.step); });
  });
})();
