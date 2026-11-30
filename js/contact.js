// The form composes an email in the visitor's own mail app. No data is sent to any server from this page.
// To use a hosted form endpoint later, replace this handler with a fetch() to that endpoint.
const form = document.getElementById('contact-form');
const note = document.getElementById('form-note');
const TO = 'contact@dinadynamics.com';

form.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.checkValidity()) {
        form.reportValidity();
        note.textContent = 'Please complete the required fields.';
        return;
    }
    const data = Object.fromEntries(new FormData(form));
    const body = [`Name: ${data.name}`, `Email: ${data.email}`, data.organization ? `Organization: ${data.organization}` : '', '', data.message].filter((line, i) => line || i === 3).join('\n');
    location.href = `mailto:${TO}?subject=${encodeURIComponent(data.subject)}&body=${encodeURIComponent(body)}`;
    note.textContent = `If your email app did not open, write to ${TO} directly.`;
});
