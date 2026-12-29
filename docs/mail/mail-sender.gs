/**
 * Ayadati Halan - patient mail (confirmation and reminder).
 *
 * Not deployed yet. Runs inside the existing Apps Script project that already holds the
 * ten-minute trigger, so a reminder fires with nobody opening the page.
 *
 * Design, as agreed: the queue at /reminders/{bookingId} is PII-free - booking id, clinic,
 * patient uid, slot time, status. The sender reads that queue, then reads the one booking a
 * queued row names, and nothing else. It never lists bookings and never lists a clinic's
 * patients.
 *
 * Requires two rules that are not published yet:
 *   match /clinics/{c}/bookings/{id}   allow get: if sender();
 *   match /reminders/{bookingId}       allow delete: if sender();
 *
 * Lifecycle of one queue row:
 *   status 'pending'   -> confirmation not sent yet
 *   status 'confirmed' -> confirmation sent, reminder still owed
 *   row deleted        -> reminder sent, or the visit is over
 */

var API_KEY = '<FIREBASE_WEB_API_KEY>';        // same key the existing script uses
var PROJECT = 'ayadati-halan-site';
var ALERT_EMAIL = 'alerts@ayadati.app';        // the account whose uid is sender() in the rules
var FROM_NAME = 'عيادتي حالًا';
var REPLY_TO = 'info@ayadatihalan.com';
var LEAD_MINUTES = 60;                         // reminder goes out this long before the visit
var MAX_PER_RUN = 20;

function idToken_() {
  var props = PropertiesService.getScriptProperties();
  var pw = props.getProperty('ALERT_PW');
  if (!pw) throw new Error('ALERT_PW is not set');
  var res = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + API_KEY, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    payload: JSON.stringify({ email: ALERT_EMAIL, password: pw, returnSecureToken: true })
  });
  if (res.getResponseCode() !== 200) throw new Error('sign-in failed: ' + res.getResponseCode());
  return JSON.parse(res.getContentText()).idToken;
}

function fsGet_(path, token) {
  var res = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + PROJECT +
    '/databases/(default)/documents/' + path, { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
  return res.getResponseCode() === 200 ? JSON.parse(res.getContentText()) : null;
}

function fsPatch_(path, fields, token) {
  var mask = Object.keys(fields).map(function (k) { return 'updateMask.fieldPaths=' + encodeURIComponent(k); }).join('&');
  var body = { fields: {} };
  Object.keys(fields).forEach(function (k) { body.fields[k] = fields[k]; });
  var res = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + PROJECT +
    '/databases/(default)/documents/' + path + '?' + mask, {
    method: 'patch', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + token }, payload: JSON.stringify(body)
  });
  return res.getResponseCode() === 200;
}

function fsDelete_(path, token) {
  var res = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + PROJECT +
    '/databases/(default)/documents/' + path, { method: 'delete', headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
  return res.getResponseCode() === 200;
}

/* ---------- the calendar file ---------- */

function ics_(o) {
  function z(d) { return Utilities.formatDate(d, 'UTC', "yyyyMMdd'T'HHmmss'Z'"); }
  var end = new Date(o.start.getTime() + o.minutes * 60000);
  var lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Ayadati Halan//Booking//AR',
    'CALSCALE:GREGORIAN', 'METHOD:REQUEST',
    'BEGIN:VEVENT',
    'UID:' + o.uid,
    'DTSTAMP:' + z(new Date()),
    'DTSTART:' + z(o.start),
    'DTEND:' + z(end),
    'SUMMARY:' + o.summary,
    'DESCRIPTION:' + o.description.replace(/\n/g, '\\n'),
    'LOCATION:' + (o.location || ''),
    'STATUS:CONFIRMED',
    'BEGIN:VALARM', 'TRIGGER:-PT60M', 'ACTION:DISPLAY', 'DESCRIPTION:' + o.summary, 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR'
  ];
  return lines.join('\r\n');
}

/* ---------- the two messages ---------- */

function mail_(to, subject, bodyAr, ics) {
  var options = { name: FROM_NAME, replyTo: REPLY_TO, htmlBody: bodyAr.replace(/\n/g, '<br>') };
  if (ics) options.attachments = [Utilities.newBlob(ics, 'text/calendar', 'موعدك.ics')];
  MailApp.sendEmail(to, subject, bodyAr, options);
}

function confirmBody_(b) {
  return 'أهلًا ' + b.name + '،\n\n' +
    'تم تأكيد موعدك عند ' + b.doctor + '.\n' +
    'الموعد: ' + b.when + '.\n' +
    (b.turn ? 'رقم دورك: ' + b.turn + '.\n' : '') +
    '\nمرفق ملف تضيفه إلى تقويمك.\n\n' +
    'لو حصل تغيير في الموعد، عدّله أو ألغِه من بوابة المريض قبل الموعد.\n\n' +
    'عيادتي حالًا';
}

function reminderBody_(b) {
  return 'أهلًا ' + b.name + '،\n\n' +
    'فاضل حوالي ساعة على موعدك عند ' + b.doctor + '، الساعة ' + b.when + '.\n' +
    (b.turn ? 'رقم دورك: ' + b.turn + '.\n' : '') +
    '\nمرفق ملف الموعد لتضيفه إلى تقويمك.\n\n' +
    'عيادتي حالًا';
}

/* ---------- the scheduled pass ---------- */

function sendPatientMail() {
  var token = idToken_();
  var now = Date.now();
  var until = now + LEAD_MINUTES * 60000;

  var res = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + PROJECT +
    '/databases/(default)/documents:runQuery', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + token },
    payload: JSON.stringify({ structuredQuery: {
      from: [{ collectionId: 'reminders' }],
      where: { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'pending' } } },
      limit: MAX_PER_RUN } })
  });
  if (res.getResponseCode() !== 200) return;
  var rows = JSON.parse(res.getContentText());

  rows.forEach(function (row) {
    if (!row.document) return;
    var f = row.document.fields || {};
    var path = row.document.name.split('/documents/')[1];
    var clinicId = f.clinicId && f.clinicId.stringValue;
    var bookingId = path.split('/').pop();
    if (!clinicId) return;

    // The one scoped read: the booking this queue row names, and nothing else.
    var bk = fsGet_('clinics/' + clinicId + '/bookings/' + bookingId, token);
    if (!bk || !bk.fields) return;
    var bf = bk.fields;
    var to = bf.patientEmail && bf.patientEmail.stringValue;
    var slotAt = bf.slotAt ? Number(bf.slotAt.integerValue) : 0;
    if (!to || !slotAt) return;
    if (bf.status && bf.status.stringValue !== 'confirmed') return;

    var b = {
      name: (bf.name && bf.name.stringValue) || 'عميلنا',
      doctor: (bf.doctorName && bf.doctorName.stringValue) || 'الطبيب',
      when: Utilities.formatDate(new Date(slotAt), 'Africa/Cairo', 'dd/MM/yyyy HH:mm'),
      turn: bf.turn ? Number(bf.turn.integerValue) : 0
    };
    var ics = ics_({
      uid: bookingId + '@ayadatihalan.com',
      start: new Date(slotAt), minutes: 30,
      summary: 'موعد عند ' + b.doctor,
      description: 'عيادتي حالًا',
      location: ''
    });

    if (slotAt <= now) {
      // The visit has started or passed and the confirmation never went: drop the row.
      fsDelete_(path, token);
      return;
    }
    mail_(to, 'تم تأكيد موعدك عند ' + b.doctor, confirmBody_(b), ics);
    // Marked, not deleted: the reminder is still owed for this row.
    fsPatch_(path, { status: { stringValue: 'confirmed' }, updatedAt: { integerValue: String(now) } }, token);
  });

  // Second pass: rows whose visit is inside the lead window get their reminder, then go.
  var res2 = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + PROJECT +
    '/databases/(default)/documents:runQuery', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + token },
    payload: JSON.stringify({ structuredQuery: {
      from: [{ collectionId: 'reminders' }],
      where: { compositeFilter: { op: 'AND', filters: [
        { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'confirmed' } } },
        { fieldFilter: { field: { fieldPath: 'slotAt' }, op: 'LESS_THAN_OR_EQUAL', value: { integerValue: String(until) } } }
      ] } },
      limit: MAX_PER_RUN } })
  });
  if (res2.getResponseCode() !== 200) return;
  JSON.parse(res2.getContentText()).forEach(function (row) {
    if (!row.document) return;
    var f = row.document.fields || {};
    var path = row.document.name.split('/documents/')[1];
    var clinicId = f.clinicId && f.clinicId.stringValue;
    var bookingId = path.split('/').pop();
    if (!clinicId) return;
    var bk = fsGet_('clinics/' + clinicId + '/bookings/' + bookingId, token);
    if (!bk || !bk.fields) return;
    var bf = bk.fields;
    var to = bf.patientEmail && bf.patientEmail.stringValue;
    var slotAt = bf.slotAt ? Number(bf.slotAt.integerValue) : 0;
    if (!to || !slotAt || slotAt <= now) return;
    if (bf.status && bf.status.stringValue !== 'confirmed') return;

    var b = {
      name: (bf.name && bf.name.stringValue) || 'عميلنا',
      doctor: (bf.doctorName && bf.doctorName.stringValue) || 'الطبيب',
      when: Utilities.formatDate(new Date(slotAt), 'Africa/Cairo', 'dd/MM/yyyy HH:mm'),
      turn: bf.turn ? Number(bf.turn.integerValue) : 0
    };
    var ics = ics_({
      uid: bookingId + '@ayadatihalan.com',
      start: new Date(slotAt), minutes: 30,
      summary: 'موعد عند ' + b.doctor,
      description: 'عيادتي حالًا',
      location: ''
    });
    mail_(to, 'تذكير بموعدك عند ' + b.doctor, reminderBody_(b), ics);
    fsDelete_(path, token);
  });
}
