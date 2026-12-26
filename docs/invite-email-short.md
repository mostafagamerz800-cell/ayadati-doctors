# Reception invite email — short version (applied to the live script, 26 Dec 2026 23:52)

The invite mail is sent by the Apps Script, not by the app: the body lives in
`docs/live-apps-script.md` around line 189 and is edited in the Apps Script editor.

The user's note: the email carries a lot of text. What a receptionist needs is
which clinic, which doctor, that this is an invitation to the reception team, and
one button. Nothing else.

## Current body (live)

```
السلام عليكم ورحمة الله وبركاته،

تدعوكم <clinic> للانضمام إلى فريق الاستقبال على «عيادتي حالًا».

افتحوا الرابط التالي، وسجّلوا بالبريد الإلكتروني نفسه الذي وصلتكم عليه هذه الدعوة:
<link>

الدعوة خاصة بكم، وإن كان لكم حساب فسجّلوا الدخول به دون كلمة مرور جديدة.

عيادتي حالًا
```

Four paragraphs plus a bare URL.

## Proposed body

Subject stays: `دعوة للانضمام إلى فريق الاستقبال في «عيادتي حالًا»`

Text part (for clients that show no HTML):

```
تدعوكم <clinic> — <doctor> للانضمام إلى فريق الاستقبال.

<button link>
```

HTML part, one card, one button:

```html
<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;color:#123f35;max-width:480px">
  <p style="margin:0 0 6px;font-size:15px">تدعوكم <strong><clinic></strong> للانضمام إلى فريق الاستقبال.</p>
  <p style="margin:0 0 18px;font-size:13px;color:#5d7268"><doctor></p>
  <a href="<link>" style="display:inline-block;background:#123f35;color:#fff;text-decoration:none;
     padding:12px 22px;border-radius:999px;font-size:14px;font-weight:700">انضم إلى فريق الاستقبال</a>
</div>
```

Notes:
- The doctor's name goes through the same display helper the app uses (`د.` prefix), not the raw stored name.
- The link already carries the invite id; the button replaces the bare URL paragraph.
- No "the invite is yours" line, no "sign in with the same email" line — the invite page itself says both, and
  the invite only opens for the invited address anyway.
- Plain-text fallback keeps the URL because some clients strip the button.


## Applied (live in the Apps Script now)

```javascript
var subject = 'دعوة للانضمام إلى فريق الاستقبال في «عيادتي حالًا»';
var text = 'تدعوكم ' + who + (clinicName && doctorName ? ' بإشراف ' + doctorName : '')
  + ' للانضمام إلى فريق الاستقبال.\n\n' + link;
var html = '<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;font-size:15px;line-height:1.9;color:#14211f">'
  + '<p style="margin:0 0 4px">تدعوكم <strong>' + inviteEsc_(who) + '</strong> للانضمام إلى فريق الاستقبال.</p>'
  + (clinicName && doctorName ? '<p style="margin:0 0 18px;color:#5d7268;font-size:13px">' + inviteEsc_(doctorName) + '</p>' : '')
  + '<p style="margin:0"><a href="' + link + '" style="display:inline-block;background:#123f35;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:700">انضم إلى فريق الاستقبال</a></p>'
  + '</div>';
inviteSend_(invite.email, subject, text, html);
```

Rollback: the previous body (four paragraphs, bare link) is quoted at the top of this file and in
`docs/live-apps-script.md`; paste it back in place of the block above and save.
