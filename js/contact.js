/* ============================================================
   Contact form - same EmailJS flow as enxua.com
   (service/template/public key are the site's own credentials)
   ============================================================ */
const EMAILJS_SERVICE_ID  = 'service_zqqx';
const EMAILJS_TEMPLATE_ID = 'template_m3irihe';
const EMAILJS_PUBLIC_KEY  = 'hT739dK-AjAw5VKv1';

/* UI strings come from the active language (js/i18n.js, loaded first) */
function MSGS() {
  if (typeof enxuaT === 'function') return enxuaT();
  return {
    err_name: 'Please enter your name.',
    err_email: 'Please enter your email.',
    err_email_invalid: 'Email format is invalid.',
    err_phone: 'Please enter your phone number.',
    err_msg: 'Please enter your message.',
    btn_sending: 'Sending...',
    btn_send_error: 'An error occurred during transmission. Please try again later.',
    form_submit: 'Send Inquiry',
  };
}

function isValidEmail(v) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
}

function setFieldError(groupId, errId, message) {
  const group = document.getElementById(groupId);
  const err = document.getElementById(errId);
  if (!group || !err) return;
  group.classList.add('has-error');
  group.querySelector('input, textarea')?.setAttribute('aria-invalid', 'true');
  err.textContent = message;
  // re-trigger the entrance animation
  err.style.animation = 'none';
  err.offsetHeight; // reflow
  err.style.animation = '';
}

function clearFieldError(groupId) {
  const group = document.getElementById(groupId);
  if (!group) return;
  group.classList.remove('has-error');
  group.querySelector('input, textarea')?.removeAttribute('aria-invalid');
}

function validateForm() {
  const name = document.getElementById('cf-name').value.trim();
  const email = document.getElementById('cf-email').value.trim();
  const phone = document.getElementById('cf-phone').value.trim();
  const message = document.getElementById('cf-message').value.trim();
  let valid = true;

  if (!name) {
    setFieldError('group-name', 'err-name', MSGS().err_name);
    valid = false;
  } else { clearFieldError('group-name'); }

  if (!email) {
    setFieldError('group-email', 'err-email', MSGS().err_email);
    valid = false;
  } else if (!isValidEmail(email)) {
    setFieldError('group-email', 'err-email', MSGS().err_email_invalid);
    valid = false;
  } else { clearFieldError('group-email'); }

  if (!phone) {
    setFieldError('group-phone', 'err-phone', MSGS().err_phone);
    valid = false;
  } else { clearFieldError('group-phone'); }

  if (!message) {
    setFieldError('group-message', 'err-message', MSGS().err_msg);
    valid = false;
  } else { clearFieldError('group-message'); }

  return valid;
}

async function sendEmail() {
  const params = {
    name: document.getElementById('cf-name').value.trim(),
    email: document.getElementById('cf-email').value.trim(),
    phone: document.getElementById('cf-phone').value.trim(),
    message: document.getElementById('cf-message').value.trim(),
  };
  await emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, params, { publicKey: EMAILJS_PUBLIC_KEY });
  return true;
}

function showSuccess(form) {
  Array.from(form.querySelectorAll('.input-group, #btn-submit')).forEach((el) => {
    el.style.display = 'none';
  });
  const successEl = document.getElementById('form-success');
  if (successEl) successEl.classList.remove('hidden');
}

function highlightForm() {
  const form = document.getElementById('contact-form');
  if (!form) return;

  form.scrollIntoView({ behavior: 'smooth', block: 'center' });

  form.classList.remove('highlight');
  form.offsetHeight; // reflow
  form.classList.add('highlight');
  form.addEventListener('animationend', () => form.classList.remove('highlight'), { once: true });

  const firstInput = form.querySelector('input:not([type="hidden"])');
  if (firstInput) setTimeout(() => firstInput.focus(), 600);
}

/* what the form is really doing: sending | error | '' (the success panel replaces the form) */
function setStatus(state, text) {
  const el = document.getElementById('form-status');
  if (!el) return;
  el.dataset.state = state;
  el.textContent = text || '';
}

(function initContact() {
  const form = document.getElementById('contact-form');
  const submitBtn = document.getElementById('btn-submit');
  const contactBtn = document.getElementById('btn-contact-us');
  if (!form) return;

  // clear the error as soon as the user types
  ['cf-name', 'cf-email', 'cf-phone', 'cf-message'].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('input', () => {
      const groupId = el.closest('.input-group')?.id;
      if (groupId) clearFieldError(groupId);
      if (document.getElementById('form-status')?.dataset.state === 'error') setStatus('');
    });
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!validateForm()) {
      form.querySelector('[aria-invalid]')?.focus();
      return;
    }

    submitBtn.disabled = true;
    setStatus('sending', MSGS().btn_sending);

    try {
      await sendEmail();
      setStatus('');
      showSuccess(form);
    } catch (err) {
      console.error('EmailJS error:', err);
      submitBtn.disabled = false;
      setStatus('error', MSGS().btn_send_error);
    }
  });

  // contact button - pulse-highlight the form and focus it
  if (contactBtn) {
    contactBtn.addEventListener('click', highlightForm);
  }
})();
