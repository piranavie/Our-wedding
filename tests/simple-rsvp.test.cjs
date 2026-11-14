const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '../src/WeddingInvitation', file), 'utf8');

test('RSVP collects only family name, response and attending count', () => {
    const page = read('Components/RsvpPanel.razor');
    assert.match(page, /for="family-name">Family name/);
    assert.match(page, /id="rsvp-status"/);
    assert.match(page, /id="attending-count"/);
    assert.doesNotMatch(page, /PrimaryContactName|\.Members|member-list|contact-name/);
    assert.match(page, /_form.Status == "Accepted" \? _form.AttendingCount : 0/);
    assert.match(page, /RequestId = _requestId/);
    assert.match(page, /_household.LastUpdated/);
});

test('removed member editor has no remaining presentation styles', () => {
    assert.doesNotMatch(read('wwwroot/css/app.css') + read('wwwroot/css/original-blazor.css') + read('wwwroot/css/rsvp.css'), /member-row|member-list/);
});

test('offline preview returns before invitation lookup and RSVP submission', () => {
    const page = read('Components/RsvpPanel.razor');
    const load = page.slice(page.indexOf('private async Task LoadAsync()'), page.indexOf('private void ApplyResponse'));
    const save = page.slice(page.indexOf('private async Task SaveAsync()'), page.indexOf('private void CloseRsvp'));
    assert.match(load, /if \(_preview is not null\)\s*\{\s*ApplyResponse\(_preview.Load\(\)\);\s*return;\s*\}/);
    assert(load.indexOf('_preview.Load()') < load.indexOf('await Invitations.LookupAsync'));
    assert.match(save, /if \(_preview is not null\)\s*\{\s*ApplyResponse\(_preview.Save\([^\n]+\);\s*_success = [^\n]+;\s*return;\s*\}/);
    assert(save.indexOf('_preview.Save(') < save.indexOf('new RsvpRequest'));
    assert.match(page, /if \(_preview is null\) _invitationId = await Browser.InvitationIdAsync\(\)/);
    assert.match(page, /Local RSVP preview — fictional household/);
    assert.match(page, /Simulate RSVP \(preview only\)/);
    assert.match(page, /_preview\?\.ClosesAt \?\? _serverDeadline \?\? Config.Rsvp.ClosesAt/);
});

test('preview fixture has no networking, persistence or invitation ID dependency', () => {
    const fixture = read('Services/RsvpPreviewSession.cs');
    assert.match(fixture, /#if DEBUG[\s\S]*"Development"[\s\S]*uri.IsLoopback[\s\S]*"rsvpPreview=1"[\s\S]*#endif\s*return null/);
    assert.doesNotMatch(fixture, /HttpClient|IInvitationService|IConfigurationService|InvitationId\s*=|localStorage|sessionStorage|File\./);
});

test('attendance uses mutually exclusive, keyboard-operable Yes/No buttons', () => {
    const page = read('Components/RsvpPanel.razor');
    assert.match(page, /<fieldset id="rsvp-status"[^>]*aria-describedby="rsvp-status-help rsvp-status-error"/);
    assert.match(page, /<legend class="sr-only">Will you attend\? \(required\)<\/legend>/);
    assert.equal((page.match(/<button type="button" id="attend(?:Yes|No)" class="rsvp-choice"/g) || []).length, 2);
    for (const status of ['Accepted', 'Declined']) {
        assert(page.includes(`aria-pressed="@(_form.Status == "${status}" ? "true" : "false")"`));
        assert(page.includes(`@onclick='() => SelectAttendance("${status}")'`));
    }
    assert.match(page, /<strong>Yes, we'll be there!<\/strong>/);
    assert.match(page, /<strong>Sorry, we can't attend<\/strong>/);
    assert.doesNotMatch(page, /<InputSelect|<InputRadio/);
    assert.match(page, /<fieldset disabled="@\(_busy \|\| Closed\)">/);
});

test('family name stays visible and only attendees see the guest-count input', () => {
    const page = read('Components/RsvpPanel.razor');
    const detailsStart = page.indexOf('<div class="rsvp-response-details"');
    const detailsEnd = page.indexOf('<button type="submit"', detailsStart);
    assert(detailsStart >= 0 && detailsEnd > detailsStart);
    const details = page.slice(detailsStart, detailsEnd);
    assert(page.indexOf('<InputText id="family-name"') < detailsStart);
    assert.doesNotMatch(details, /id="family-name"/);
    assert.match(details, /aria-live="polite"/);
    assert.match(details, /@if \(_form.Status == "Accepted"\)[\s\S]*<InputNumber id="attending-count"/);
    assert.match(details, /<label for="attending-count">Number attending, including children <span aria-hidden="true">\*<\/span>/);
    const decline = details.slice(details.indexOf('else if (_form.Status == "Declined")'));
    assert.match(decline, /We'll miss you\. Thank you for letting us know\./);
    assert.doesNotMatch(decline, /InputNumber|InputText/);
    assert.match(details, /step="1" inputmode="numeric"/);
    assert.match(details, /ValidationMessage For="@\(\(\) => _form.AttendingCount\)"/);
});

test('changing attendance clears old feedback and restores a valid count after declining', () => {
    const page = read('Components/RsvpPanel.razor');
    const handler = page.slice(page.indexOf('private void AttendanceChanged()'), page.indexOf('private async Task SaveAsync()'));
    assert.match(handler, /_error = _success = null/);
    assert.match(handler, /if \(_form.Status == "Declined"\) _form.AttendingCount = 0/);
    assert.match(handler, /_form.Status == "Accepted" && _form.AttendingCount < 1/);
    assert.match(handler, /Math.Clamp\(_household\?\.ExpectedFamilyCount \?\? 1, 1, Config.Rsvp.MaxAttending\)/);
    assert.doesNotMatch(handler, /SaveAsync|_requestId|_pendingSignature/);
    assert(page.indexOf('_success = _form.Status == "Accepted"') > page.indexOf('await Invitations.SaveAsync'));
});

test('attendance buttons update form validation without submitting', () => {
    const page = read('Components/RsvpPanel.razor');
    const handler = page.slice(page.indexOf('private void SelectAttendance('), page.indexOf('private void AttendanceChanged()'));
    assert.match(page, /<EditForm EditContext="_editContext"/);
    assert.match(page, /_editContext = new EditContext\(_form\)/);
    assert.match(handler, /if \(_busy \|\| Closed \|\| _household is null/);
    assert.match(handler, /_form.Status = status;/);
    assert.match(handler, /AttendanceChanged\(\);/);
    assert.match(handler, /NotifyFieldChanged\(new FieldIdentifier\(_form, nameof\(RsvpFormModel.Status\)\)\)/);
    assert.match(handler, /NotifyFieldChanged\(new FieldIdentifier\(_form, nameof\(RsvpFormModel.AttendingCount\)\)\)/);
    assert.doesNotMatch(handler, /SaveAsync|Invitations\./);
});

test('choice buttons retain keyboard focus, selection and small-screen styles', () => {
    const css = read('wwwroot/css/rsvp.css');
    assert.match(css, /\.rsvp-choice:focus-visible/);
    assert.match(css, /\.rsvp-choice\[aria-pressed="true"\] \.rsvp-choice-mark::after/);
    assert.match(css, /\.rsvp-choice:disabled/);
    assert.match(css, /@media \(max-width: 480px\) \{\s*\.rsvp-choices \{ grid-template-columns: 1fr/);
    assert.match(css, /@media \(forced-colors: active\)[\s\S]*\.rsvp-choice\[aria-pressed="true"\]/);
    const buttonRule = css.match(/\.rsvp-choice \{([^}]+)\}/)[1];
    assert.doesNotMatch(buttonRule, /display:\s*none|visibility:\s*hidden/);
    assert(Number(buttonRule.match(/min-height:\s*(\d+)px/)[1]) >= 44);
});

test('refined RSVP form groups details and keeps confirmation separate from attendance', () => {
    const page = read('Components/RsvpPanel.razor');
    const css = read('wwwroot/css/rsvp.css');
    assert.match(page, /class="rsvp-form"/);
    assert.match(page, /role="group" aria-labelledby="rsvp-details-title"/);
    assert.match(page, /id="rsvp-details-title"/);
    assert.match(page, /Choose an option, then confirm your RSVP below\./);
    assert.match(page, /<button type="submit" class="rsvp-submit">/);
    assert.match(page, /Confirm my RSVP/);
    assert.match(page, /<svg aria-hidden="true" focusable="false"/);
    assert.doesNotMatch(page, /rsvp-choice-caption/);
    assert.match(css, /\.rsvp-form input \{[^}]*font: 1rem/);
    assert.match(css, /\.original-rsvp-screen \{[^}]*position: relative;[^}]*z-index: 8;/);
    assert.match(css, /\.rsvp-submit svg \{[^}]*flex-shrink: 0/);
});

test('invitation-style RSVP has one heading and deadline intro, without a welcome block', () => {
    const page = read('Components/RsvpPanel.razor');
    assert.match(page, /class="rsvp-panel"/);
    assert.match(page, /<div class="rsvp-emblem" aria-hidden="true">\s*<svg/);
    assert.match(page, /<h2 id="rsvp-title" tabindex="-1">Will you join us\?<\/h2>/);
    assert.match(page, /A special day, made brighter by you/);
    assert.match(page, /id="rsvp-deadline"[\s\S]*?_preview is not null[\s\S]*?EffectiveDeadline[\s\S]*?@Config.Rsvp.DeadlineLabel/);
    assert.doesNotMatch(page, /Welcome,|rsvp-household|rsvp-step|8 August 2027/);
    const ids = [...page.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
    assert.equal(ids.length, new Set(ids).size, 'Static IDs must be unique');
    assert.equal(ids.filter(id => id === 'rsvp-intro').length, 1);
    assert.match(page, /<div class="rsvp-countdown">\s*<Countdown Target="EffectiveDeadline"/);
    assert.match(page, /OnElapsed="CloseRsvp"/);
});

test('back returns to the preceding wedding details page without discarding the RSVP form', () => {
    const page = read('Components/RsvpPanel.razor');
    const invitation = read('Components/InvitationPage.razor');
    assert.match(page, /if \(OnBack.HasDelegate\)/);
    assert.match(page, /<button type="button" class="rsvp-close button-subtle" @onclick="OnBack">← Back to wedding details<\/button>/);
    assert.match(invitation, /<RsvpPanel Config="Config" OnBack="OpenDetails" \/>/);
    assert.match(invitation, /OpenDetails\(\) => Navigate\(Screen.Details, "details-title"\)/);
    assert.match(invitation, /_rsvpVisited = true; Navigate\(Screen.Rsvp, "rsvp-title"\)/);
    assert.match(invitation, /hidden="@\(_screen != Screen.Rsvp\)"/);
    assert.doesNotMatch(page, /Back to the programme/);
    assert.doesNotMatch(invitation, /rsvp-screen-title/);
});

test('RSVP artwork loops while reveals stay finite and reduced motion disables both', () => {
    const css = read('wwwroot/css/rsvp.css');
    assert.match(css, /@keyframes rsvp-reveal/);
    assert.deepEqual([...css.matchAll(/@keyframes ([\w-]+)/g)].map(match => match[1]), ['rsvp-reveal', 'rsvp-heartbeat']);
    assert.match(css, /animation: rsvp-reveal [^;]+;/);
    assert.match(css, /animation: rsvp-heartbeat 1\.4s ease-in-out 1\.8s infinite/);
    assert.doesNotMatch(css, /animation: rsvp-reveal[^;]*infinite/);
    const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
    assert.match(reduced, /\.original-rsvp-screen \*[^}]*animation: none !important;\s*transition: none !important/);
    assert.match(css, /\.rsvp-countdown \.countdown-units \{[^}]*repeat\(4, minmax\(0, 1fr\)\)/);
    assert.match(css, /\.rsvp-countdown \.countdown-units span \{[^}]*min-width: 0/);
});

test('RSVP presentation has one dedicated stylesheet instead of layered shared overrides', () => {
    const css = read('wwwroot/css/rsvp.css');
    const shared = read('wwwroot/css/app.css') + read('wwwroot/css/original-blazor.css');
    assert.doesNotMatch(shared, /\.rsvp-(panel|choice|form|countdown)\b|@keyframes rsvp-/);
    assert.match(css, /--rsvp-burgundy:/);
    assert.match(css, /\.rsvp-details \{[^}]*background: radial-gradient/);
    assert.match(css, /\.rsvp-details:focus-within/);
    assert.match(css, /\.rsvp-details \.validation-message \{ color: #ffb9c1/);
    assert.equal((read('wwwroot/index.html').match(/href="css\/rsvp.css"/g) || []).length, 1);
});

test('attendance artwork reuses the programme illustration component, not platform emoji', () => {
    const page = read('Components/RsvpPanel.razor');
    const artwork = read('Components/WeddingIllustration.razor');
    const theme = read('wwwroot/css/original-blazor.css');
    const css = read('wwwroot/css/rsvp.css');
    const yes = page.slice(page.indexOf('id="attendYes"'), page.indexOf('id="attendNo"'));
    const no = page.slice(page.indexOf('id="attendNo"'), page.indexOf('id="rsvp-status-error"'));
    assert.match(yes, /<WeddingIllustration Kind="heart" \/>/);
    assert.match(no, /<WeddingIllustration Kind="sad" \/>/);
    assert.match(artwork, /<svg[^>]*aria-hidden="true" focusable="false"/);
    assert.match(artwork, /case "heart":[\s\S]*?class="art-heart"/);
    assert.match(artwork, /case "sad":[\s\S]*?class="art-sway art-sad-face"/);
    assert.match(artwork, /<g class="art-trace">/);
    assert.match(theme, /\.art-trace \{[^}]*animation: gold-draw/);
    assert.match(theme, /\.art-sway \{[^}]*animation: gold-sway/);
    assert.match(css, /vector-effect: non-scaling-stroke/);
    assert.match(css, /\.rsvp-choice\[aria-pressed="true"\] \.gold-illustration \{ color: var\(--rsvp-burgundy\)/);
    assert.match(css, /\.rsvp-choice:disabled \.gold-illustration \*, \.original-rsvp-screen\[hidden\] \.gold-illustration \* \{ animation: none/);
});

test('shared illustration motion loops across pages without repeating the initial drawing', () => {
    const css = read('wwwroot/css/original-blazor.css');
    for (const name of ['sway', 'sad-face', 'tear', 'glint', 'flame', 'steam', 'dancer-left', 'dancer-right', 'dress', 'music', 'photo-glint']) {
        const rule = css.match(new RegExp(`\\.art-${name} \\{([^}]+)\\}`))[1];
        assert.match(rule, /animation:[^;]*infinite;/, name);
    }
    assert.match(css, /\.art-lamp \.art-halo \{[^}]*animation: lamp-glow[^;]*infinite;/);
    assert.match(css, /@keyframes sad-tilt/);
    assert.match(css, /@keyframes tear-fall/);
    assert.match(css, /@keyframes lamp-glow/);
    assert.match(read('Components/WeddingIllustration.razor'), /class="art-gold art-tear"/);
    assert.doesNotMatch(css.match(/\.art-trace \{([^}]+)\}/)[1], /infinite/);
    assert.match(css, /\.gold-illustration\[data-in-view="false"\] \* \{ animation: none;/);
    const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
    assert.match(reduced, /animation: none !important/);
});

test('attendance helper and obsolete presentation code are removed', () => {
    const page = read('Components/RsvpPanel.razor');
    const css = read('wwwroot/css/rsvp.css');
    assert.doesNotMatch(page, /Include yourself and children in your household's total\.|attending-count-help/);
    assert.doesNotMatch(css, /\.rsvp-response-details \.quiet/);
    assert.doesNotMatch(css.match(/\.rsvp-choice-mark \{([^}]+)\}/)[1], /flex:/);
});

test('blended details retain readable input, secondary and validation text', () => {
    const css = read('wwwroot/css/rsvp.css');
    const luminance = hex => {
        const rgb = hex.match(/[a-f\d]{2}/gi).map(value => parseInt(value, 16) / 255)
            .map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
        return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722;
    };
    const contrast = (text, background) => {
        const values = [luminance(text), luminance(background)].sort((a, b) => b - a);
        return (values[0] + .05) / (values[1] + .05);
    };
    const cream = css.match(/--rsvp-cream: (#[a-f\d]{6})/i)[1];
    const soft = css.match(/--rsvp-soft: (#[a-f\d]{6})/i)[1];
    const input = css.match(/\.rsvp-form input \{([^}]+)\}/)[1];
    const background = input.match(/background: (#[a-f\d]{6})/i)[1];
    const validation = css.match(/\.rsvp-details \.validation-message \{ color: (#[a-f\d]{6})/i)[1];
    assert.match(input, /color: var\(--rsvp-cream\); color-scheme: dark/);
    assert(contrast(cream, background) >= 4.5, 'Input text contrast');
    for (const tone of ['#42202d', '#2b121f']) {
        assert(css.includes(tone));
        assert(contrast(soft, tone) >= 4.5, 'Secondary text contrast');
        assert(contrast(validation, tone) >= 4.5, 'Validation text contrast');
    }
});
