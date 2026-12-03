const form = document.querySelector('#quote-form');
    const requiredGroups = [...form.querySelectorAll('[data-required-group]')];
    const status = document.querySelector('#quote-status');

    const validateGroup = group => {
      const firstOption = group.querySelector('input');
      if (group.querySelector('input:checked')) {
        firstOption.setCustomValidity('');
      } else {
        firstOption.setCustomValidity('Select at least one option.');
      }
    };

    requiredGroups.forEach(group => group.addEventListener('change', () => validateGroup(group)));

    const button = form.querySelector('button[type="submit"]');
    const online = form.closest('.presentation')?.dataset.delivery === 'resend';
    let lastSubmission;
    if (online) {
      button.firstChild.textContent = 'Send inquiry ';
      status.textContent = 'Your inquiry goes directly to the studio.';
      const trap = document.createElement('input');
      trap.type = 'text';
      trap.name = 'company';
      trap.tabIndex = -1;
      trap.autocomplete = 'off';
      trap.setAttribute('aria-hidden', 'true');
      trap.className = 'visually-hidden';
      form.prepend(trap);
    }

    form.addEventListener('submit', async event => {
      event.preventDefault();
      requiredGroups.forEach(validateGroup);
      if (!form.reportValidity()) return;

      const fields = new FormData(form);
      const field = name => String(fields.get(name) || '').trim();
      if (online) {
        const data = { ...Object.fromEntries(fields), rooms: fields.getAll('rooms'), time: fields.getAll('time') };
        const serialized = JSON.stringify(data);
        if (lastSubmission?.serialized !== serialized) lastSubmission = { serialized, id: crypto.randomUUID() };
        button.disabled = true;
        status.textContent = 'Sending your inquiry…';
        try {
          const result = await fetch('/api/quote', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...data, id: lastSubmission.id }),
          });
          if (result.ok) {
            lastSubmission = undefined;
            form.reset();
            status.textContent = 'Your inquiry was sent. Thank you.';
          } else if (result.status === 429) status.textContent = 'Please wait a few minutes before trying again.';
          else if (result.status === 400) status.textContent = 'Check your details and try again.';
          else status.textContent = 'We could not send your inquiry. Try again or use the studio’s live form.';
        } catch {
          status.textContent = 'We could not reach the studio. Check your connection and try again.';
        } finally {
          button.disabled = false;
        }
        return;
      }
      const body = [
        'Hello Rivington Marx Interiors,',
        '',
        'I would like to discuss a quote for my project.',
        '',
        'Full name: ' + field('fullName'),
        'Phone: ' + field('phone'),
        'Email: ' + field('email'),
        'Project address: ' + field('street') + ', ' + field('city') + ', ' + field('state') + ' ' + field('zip'),
        'Project type: ' + field('projectType'),
        'Budget: ' + field('budget'),
        'Rooms: ' + fields.getAll('rooms').join(', '),
        'Best time to reach me: ' + fields.getAll('time').join(', '),
        'How I heard about the studio: ' + field('referral'),
        '',
        'Additional details:',
        field('details') || 'None provided.'
      ].join('\r\n');
      const draft = 'mailto:hello@rivingtonmarx.com?subject=' + encodeURIComponent('Project quote inquiry') +
        '&body=' + encodeURIComponent(body);
      status.textContent = 'Your email draft is ready. If your email app did not open, use the studio’s live form.';
      window.location.href = draft;
    });

    button.disabled = false;
