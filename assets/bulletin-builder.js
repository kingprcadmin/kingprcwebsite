/* King Presbyterian Reformed Church: bulletin builder.
   Everything is kept in this browser (localStorage). Nothing is sent anywhere.
   Psalm, verse and tune lists come from psalter-data.js (window.PSALTER). */
(function () {
  'use strict';

  var DATA = window.PSALTER || { psalms: [], tunes: {}, rec: {} };
  var PS = {};
  var VERSIONS = {};
  DATA.psalms.forEach(function (p) { PS[p.k] = p; VERSIONS[p.n] = (VERSIONS[p.n] || 0) + 1; });

  var KEY = 'kingprc.bulletin.v1';
  var TRIAL = !!document.querySelector('meta[name="bulletin-trial"]');
  var IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var uid = function () { return 'i' + Math.random().toString(36).slice(2, 9); };
  var clone = function (o) { return JSON.parse(JSON.stringify(o)); };

  /* ---------- Dates ---------- */

  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var ORD = ['', '1st', '2nd', '3rd', '4th', '5th'];

  function parseDate(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  }
  function isoDate(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function longDate(s) { var d = parseDate(s); return d ? MONTHS[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear() : ''; }
  function tinyDate(s) { var d = parseDate(s); return d ? MONTHS[d.getMonth()].slice(0, 3) + ' ' + d.getDate() + ', ' + d.getFullYear() : ''; }
  function shortDate(s) { var d = parseDate(s); return d ? MONTHS[d.getMonth()] + ' ' + d.getDate() : ''; }
  function addDays(s, n) { var d = parseDate(s) || new Date(); d.setDate(d.getDate() + n); return isoDate(d); }
  function weekOfMonth(s) { var d = parseDate(s); return d ? Math.ceil(d.getDate() / 7) : 0; }
  function upcomingLordsDay() {
    var d = new Date(); d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + ((7 - d.getDay()) % 7));
    return isoDate(d);
  }

  /* ---------- Parts of the service ---------- */

  var PRESETS = {
    call: { label: 'Call to Worship', type: 'text', hint: 'Scripture (optional), for example Psalm 95:1\u20133', weekly: true },
    prayer: { label: 'Prayer', type: 'text', stand: true, hint: 'Detail (optional)' },
    psalm: { label: 'Psalm', type: 'psalm' },
    ot: { label: 'OT Reading', type: 'text', hint: 'For example Isaiah 1', weekly: true },
    nt: { label: 'NT Reading', type: 'text', hint: 'For example John 3', weekly: true },
    reading: { label: 'Scripture Reading', type: 'text', hint: 'Book and chapter', weekly: true },
    sermon: { label: 'Sermon', type: 'sermon' },
    baptism: { label: 'Baptism', type: 'text', hint: 'Detail (optional)', weekly: true },
    supper: { label: 'The Lord\u2019s Supper', type: 'text', hint: 'Detail (optional)' },
    benediction: { label: 'Benediction', type: 'text', hint: 'Detail (optional)' },
    other: { label: '', type: 'text', hint: 'Detail (optional)' }
  };
  var ADD_MENU = [
    ['psalm', 'Psalm'], ['reading', 'Scripture Reading'], ['ot', 'OT Reading'], ['nt', 'NT Reading'],
    ['prayer', 'Prayer'], ['sermon', 'Sermon'], ['call', 'Call to Worship'], ['benediction', 'Benediction'],
    ['baptism', 'Baptism'], ['supper', 'The Lord\u2019s Supper'], ['other', 'Something else (name it yourself)']
  ];
  var STANDARD = ['call', 'prayer', 'psalm', 'ot', 'psalm', 'nt', 'prayer', 'sermon', 'psalm', 'prayer', 'benediction'];

  function newItem(kind, extra) {
    var p = PRESETS[kind] || PRESETS.other;
    var it = {
      id: uid(), kind: PRESETS[kind] ? kind : 'other', type: p.type, label: p.label, stand: !!p.stand,
      detail: '', ps: '', from: 0, to: 0, tune: '', title: '', text: '', preacher: '', outline: ''
    };
    if (extra) Object.keys(extra).forEach(function (k) { if (k in it && k !== 'id' && k !== 'type') it[k] = extra[k]; });
    return it;
  }
  function standardOrder() { return STANDARD.map(function (k) { return newItem(k); }); }

  function freshState() {
    return {
      v: 2,
      date: upcomingLordsDay(),
      layout: 'booklet',
      ink: 'black',
      rotate: IOS,
      firstLines: false,
      services: [
        { on: true, title: 'Morning Worship', time: '11:00 AM', items: standardOrder() },
        { on: false, title: 'Evening Worship', time: '', items: standardOrder() }
      ],
      notes: { on: true, title: 'Sermon Notes', style: 'lined' },
      announcements: '',
      church: {
        place: 'King, North Carolina',
        verse: '\u2026to the praise of the glory of His grace\u2026',
        verseRef: 'Ephesians 1:6',
        prepVerse: 'Blessed are they that dwell in thy house: they will be still praising thee. Selah.',
        prepRef: 'Psalm 84:4',
        prepNote: '',
        session: [
          { name: 'Pastor Mike Ericson', role: 'Session Moderator', phone: '', email: '' },
          { name: 'Stephen J. Stam', role: 'Ruling Elder, Clerk of Session', phone: '', email: '' },
          { name: 'Jeff George', role: 'Ruling Elder', phone: '(336) 577-4661', email: 'jgeorge@providenceindustrial.com' },
          { name: 'Vince Gebhart', role: 'Ruling Elder', phone: '', email: '' }
        ],
        every: 'Every Lord\u2019s Day',
        afternoon: { on: true, label: 'Lord\u2019s Day afternoons', time: '1:30 PM', weeks: ['Christian Ed. Class', 'Prayer Meeting', 'Christian Ed. Class', 'Psalm Sing', ''] },
        locName: 'Mountain View Community Center',
        address: '2473 Slate Road, King, NC 27021',
        phone: '(336) 577-4661',
        web: 'kingpres.com'
      },
      customTunes: [],
      archive: [],
      published: null
    };
  }

  /* Bring saved or imported data up to the current shape, ignoring anything unexpected. */
  function str(v, d) { return typeof v === 'string' ? v : d; }
  function cleanItems(arr) {
    if (!Array.isArray(arr)) return standardOrder();
    return arr.filter(function (x) { return x && typeof x === 'object'; }).map(function (x) {
      var it = newItem(str(x.kind, 'other'));
      ['label', 'detail', 'ps', 'tune', 'title', 'text', 'preacher', 'outline'].forEach(function (k) { it[k] = str(x[k], it[k]); });
      if (it.kind === 'ot' && it.label === 'Old Testament Reading') it.label = 'OT Reading';
      if (it.kind === 'nt' && it.label === 'New Testament Reading') it.label = 'NT Reading';
      it.stand = !!x.stand;
      if (!PS[it.ps]) it.ps = '';
      var n = it.ps ? PS[it.ps].f.length : 0;
      it.from = n ? Math.min(Math.max(parseInt(x.from, 10) || 1, 1), n) : 0;
      it.to = n ? Math.min(Math.max(parseInt(x.to, 10) || n, it.from), n) : 0;
      it.id = str(x.id, it.id);
      return it;
    });
  }
  function cleanServices(arr, base) {
    return base.map(function (b, i) {
      var s = (Array.isArray(arr) && arr[i] && typeof arr[i] === 'object') ? arr[i] : {};
      return { on: i === 0 ? true : !!s.on, title: str(s.title, b.title), time: str(s.time, b.time), items: s.items ? cleanItems(s.items) : b.items };
    });
  }
  function normalize(raw) {
    var f = freshState();
    if (!raw || typeof raw !== 'object') return f;
    var s = f;
    s.date = parseDate(raw.date) ? raw.date : f.date;
    s.layout = raw.layout === 'pages' ? 'pages' : 'booklet';
    s.ink = raw.ink === 'color' ? 'color' : 'black';
    s.rotate = typeof raw.rotate === 'boolean' ? raw.rotate : f.rotate;
    s.firstLines = raw.firstLines === true;
    s.services = cleanServices(raw.services, f.services);
    if (raw.notes && typeof raw.notes === 'object') {
      s.notes = { on: raw.notes.on !== false, title: str(raw.notes.title, f.notes.title), style: raw.notes.style === 'blank' ? 'blank' : 'lined' };
    }
    s.announcements = str(raw.announcements, '');
    var c = raw.church && typeof raw.church === 'object' ? raw.church : {};
    ['place', 'verse', 'verseRef', 'prepVerse', 'prepRef', 'prepNote', 'every', 'locName', 'address', 'phone', 'web'].forEach(function (k) {
      s.church[k] = str(c[k], f.church[k]);
    });
    if (Array.isArray(c.session)) {
      s.church.session = c.session.filter(function (e) { return e && typeof e === 'object'; }).map(function (e) {
        return { name: str(e.name, ''), role: str(e.role, ''), phone: str(e.phone, ''), email: str(e.email, '') };
      });
    }
    if (c.afternoon && typeof c.afternoon === 'object') {
      var a = c.afternoon;
      s.church.afternoon = {
        on: a.on !== false, label: str(a.label, f.church.afternoon.label), time: str(a.time, f.church.afternoon.time),
        weeks: [0, 1, 2, 3, 4].map(function (i) { return Array.isArray(a.weeks) ? str(a.weeks[i], '') : f.church.afternoon.weeks[i]; })
      };
    }
    /* Bulletins saved before the cover changed: Psalm 84:4 at the foot, no seating note, no first lines under the psalms. */
    if (!(raw.v >= 2)) {
      s.firstLines = false;
      var now = freshState().church;
      if (/^God is greatly to be feared/.test(s.church.prepVerse)) { s.church.prepVerse = now.prepVerse; s.church.prepRef = now.prepRef; }
      if (/^Having prepared your hearts/.test(s.church.prepNote)) s.church.prepNote = '';
    }
    if (raw.published && typeof raw.published === 'object' && parseDate(raw.published.date)) s.published = { date: raw.published.date, at: str(raw.published.at, '') };
    if (Array.isArray(raw.customTunes)) {
      s.customTunes = raw.customTunes.map(function (t) {
        return typeof t === 'string' ? { n: t.trim(), m: '' } : { n: str(t && t.n, '').trim(), m: str(t && t.m, '') };
      }).filter(function (t) { return t.n; }).slice(0, 300);
    }
    if (Array.isArray(raw.archive)) {
      s.archive = raw.archive.filter(function (w) { return w && parseDate(w.date); }).map(function (w) {
        return { date: w.date, services: cleanServices(w.services, f.services), announcements: str(w.announcements, '') };
      }).slice(0, 120);
    }
    return s;
  }

  /* ---------- State ---------- */

  var state;
  var ui = { open: { church: false, print: false, saved: false }, otherFor: null };
  var storageOK = true;

  function load() {
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { storageOK = false; }
    if (raw) return normalize(raw);
    var s = freshState();
    var seed = window.BULLETIN_SEED;   // only present in the trial copy: last week's bulletin, to try things with
    if (seed && typeof seed === 'object') {
      if (parseDate(seed.date)) s.date = seed.date;
      if (Array.isArray(seed.items)) s.services[0].items = seed.items.map(function (x) { return newItem(x.kind, x); });
      s = normalize(s);
    }
    return s;
  }
  var saveTimer = 0;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try { localStorage.setItem(KEY, JSON.stringify(state)); storageOK = true; } catch (e) { storageOK = false; }
    }, 250);
  }
  function setPath(path, value) {
    var parts = path.split('.');
    var o = state;
    for (var i = 0; i < parts.length - 1; i++) { o = o[parts[i]]; if (o == null) return; }
    o[parts[parts.length - 1]] = value;
  }
  function getPath(path) {
    return path.split('.').reduce(function (o, k) { return o == null ? o : o[k]; }, state);
  }

  /* ---------- Psalms and tunes ---------- */

  function psalmLabel(p) {
    var s = 'Psalm ' + p.n;
    if (p.v) s += ', ' + p.v;
    if (p.v || p.m !== 'CM') s += ' (' + p.ml + ')';
    return s;
  }
  function psalmRef(it) {
    var p = PS[it.ps];
    if (!p) return '';
    var n = p.f.length, s = 'Psalm ' + p.n;
    if (!(it.from <= 1 && it.to >= n)) s += ':' + it.from + (it.to > it.from ? '\u2013' + it.to : '');
    if (p.v) s += ' (' + p.v + ')';
    return s;
  }
  function firstLine(it) {
    var p = PS[it.ps];
    if (!p) return '';
    return (p.f[(it.from || 1) - 1] || '').replace(/[\s,;:.\u2014-]+$/, '');
  }
  function psalmOptions(sel) {
    return DATA.psalms.map(function (p) {
      return '<option value="' + p.k + '"' + (p.k === sel ? ' selected' : '') + '>' + esc(psalmLabel(p)) + '</option>';
    }).join('');
  }
  function verseOptions(p, lo, sel) {
    var h = '';
    for (var v = lo; v <= p.f.length; v++) {
      h += '<option value="' + v + '"' + (v === sel ? ' selected' : '') + '>' + v + ' \u00b7 ' + esc(p.f[v - 1]) + '</option>';
    }
    return h;
  }
  function allPsalmItems(services) {
    var out = [];
    (services || []).forEach(function (s) {
      if (s.on) s.items.forEach(function (it) { if (it.type === 'psalm' && it.ps) out.push(it); });
    });
    return out;
  }
  /* Earlier times this psalm was sung, newest first: from the record on the website and the weeks saved here. */
  function history(key) {
    var out = [];
    allWeeks().forEach(function (w) {
      if (w.date === state.date) return;
      w.services.forEach(function (sv) {
        sv.psalms.forEach(function (x) { if (x.k === key) out.push({ date: w.date, ref: x.ref, tune: x.tune }); });
      });
    });
    return out;
  }
  function overlaps(range, from, to) {
    var m = /^(\d+)-(\d+)$/.exec(range || '');
    return !m || (+m[1] <= to && +m[2] >= from);
  }
  function knownTune(name, fam) {
    return (DATA.tunes[fam] || []).indexOf(name) !== -1;
  }
  /* Tunes typed in by hand, kept with the metre they were added for. */
  function addedTunes(fam) {
    return state.customTunes.filter(function (t) { return !t.m || t.m === fam; }).map(function (t) { return t.n; });
  }
  function tuneOptions(it, p) {
    var cur = it.tune, seen = {}, h = '<option value="">Choose a tune\u2026</option>';
    var opt = function (name, note) {
      return '<option value="' + esc(name) + '"' + (name === cur && !seen[name] ? ' selected' : '') + '>' + esc(name + (note || '')) + '</option>';
    };
    var group = function (label, rows) {
      if (!rows.length) return;
      h += '<optgroup label="' + esc(label) + '">';
      rows.forEach(function (r) { h += opt(r[0], r[1]); seen[r[0]] = true; });
      h += '</optgroup>';
    };
    var used = [];
    history(it.ps).forEach(function (x) { if (x.tune && used.indexOf(x.tune) === -1) used.push(x.tune); });
    group('Sung with this psalm before', used.map(function (t) { return [t, '']; }));

    var recs = [], idx = {};
    (DATA.rec[it.ps] || []).forEach(function (r) {
      if (!(r[0] in idx)) { idx[r[0]] = recs.length; recs.push({ name: r[0], ranges: [], fits: false }); }
      var e = recs[idx[r[0]]];
      if (r[1]) e.ranges.push(r[1].replace('-', '\u2013'));
      if (overlaps(r[1], it.from, it.to)) e.fits = true;
    });
    var label = function (e) { return [e.name, e.ranges.length ? '  (verses ' + e.ranges.join(', ') + ')' : '']; };
    group('Suggested for these verses', recs.filter(function (e) { return e.fits; }).map(label));
    group('Suggested for other verses', recs.filter(function (e) { return !e.fits; }).map(label));

    var mine = addedTunes(p.m);
    if (cur && mine.indexOf(cur) === -1 && !knownTune(cur, p.m) && !(cur in idx) && used.indexOf(cur) === -1) mine.push(cur);
    group('Tunes you added', mine.map(function (t) { return [t, '']; }));
    group('All ' + p.ml + ' tunes', (DATA.tunes[p.m] || []).map(function (t) { return [t, '']; }));
    h += '<option value="__other"' + (ui.otherFor === it.id ? ' selected' : '') + '>Another tune (type its name)\u2026</option>';
    return h;
  }

  /* ---------- Editor ---------- */

  var GRIP = '<svg viewBox="0 0 14 22" aria-hidden="true"><g fill="currentColor"><circle cx="4" cy="4" r="1.8"/><circle cx="10" cy="4" r="1.8"/><circle cx="4" cy="11" r="1.8"/><circle cx="10" cy="11" r="1.8"/><circle cx="4" cy="18" r="1.8"/><circle cx="10" cy="18" r="1.8"/></g></svg>';

  function input(path, ph, extra) {
    return '<input type="text" data-b="' + path + '" data-fid="' + path + '" value="' + esc(getPath(path)) + '" placeholder="' + esc(ph || '') + '" ' + (extra || '') + '>';
  }
  function field(label, inner) { return '<label class="f"><span class="f-l">' + esc(label) + '</span>' + inner + '</label>'; }

  function psalmFields(base, it) {
    var p = PS[it.ps];
    var h = '<select data-act="psalm" data-path="' + base + '" data-fid="' + base + '.ps" aria-label="Psalm"><option value="">Choose a psalm\u2026</option>' + psalmOptions(it.ps) + '</select>';
    if (!p) return h;
    h += '<div class="row2">' +
      field('From verse', '<select data-act="from" data-path="' + base + '" data-fid="' + base + '.from">' + verseOptions(p, 1, it.from) + '</select>') +
      field('To verse', '<select data-act="to" data-path="' + base + '" data-fid="' + base + '.to">' + verseOptions(p, it.from, it.to) + '</select>') +
      '</div>';
    h += field('Tune', '<select data-act="tune" data-path="' + base + '" data-fid="' + base + '.tune">' + tuneOptions(it, p) + '</select>');
    if (ui.otherFor === it.id) {
      h += '<input type="text" data-act="tune-text" data-path="' + base + '" data-fid="' + base + '.tunetext" placeholder="Tune name" aria-label="Tune name" value="">';
    }
    var past = history(it.ps)[0];
    if (past) {
      var verses = /:(.+?)(\s|$)/.exec(past.ref || '');
      h += '<p class="hint">Last sung ' + esc(shortDate(past.date)) + (verses ? ', verses ' + esc(verses[1]) : '') + (past.tune ? ', to ' + esc(past.tune) : '') + '.</p>';
    }
    return h;
  }
  function itemHTML(si, ii, it) {
    var base = 'services.' + si + '.items.' + ii;
    var fields;
    if (it.type === 'psalm') fields = psalmFields(base, it);
    else if (it.type === 'sermon') {
      fields = input(base + '.title', 'Sermon title', 'aria-label="Sermon title"') +
        '<div class="row2">' + input(base + '.text', 'Text, for example Matthew 5:8', 'aria-label="Sermon text"') + input(base + '.preacher', 'Preacher (optional)', 'aria-label="Preacher"') + '</div>' +
        '<textarea data-b="' + base + '.outline" data-fid="' + base + '.outline" rows="3" placeholder="Sermon heads for the notes page (optional), one per line" aria-label="Sermon heads for the notes page">' + esc(it.outline) + '</textarea>';
    } else {
      fields = input(base + '.detail', (PRESETS[it.kind] || PRESETS.other).hint, 'aria-label="Detail"');
    }
    var name = it.label || 'this part';
    return '<li class="item" data-id="' + it.id + '">' +
      '<button type="button" class="grip" data-fid="grip-' + it.id + '" title="Drag to move" aria-label="Move ' + esc(name) + '. Drag, or press the up and down arrow keys.">' + GRIP + '</button>' +
      '<div class="item-main"><div class="item-head">' +
      '<input class="item-label" type="text" data-b="' + base + '.label" data-fid="' + base + '.label" value="' + esc(it.label) + '" placeholder="Name of this part" aria-label="Name of this part">' +
      '<label class="stand"><input type="checkbox" data-b="' + base + '.stand"' + (it.stand ? ' checked' : '') + '> Standing</label>' +
      '<button type="button" class="x" data-act="remove" data-svc="' + si + '" data-id="' + it.id + '" aria-label="Remove ' + esc(name) + '">\u00d7</button>' +
      '</div><div class="item-fields">' + fields + '</div></div></li>';
  }

  function secWeek() {
    var d = parseDate(state.date), w = weekOfMonth(state.date), a = state.church.afternoon;
    var note = '';
    if (d) {
      note = ORD[w] + ' Lord\u2019s Day of ' + MONTHS[d.getMonth()] + '.';
      if (a.on && a.weeks[w - 1]) note += ' Afternoon: ' + a.weeks[w - 1] + '.';
    }
    var warn = d && d.getDay() !== 0 ? '<p class="hint warn">' + esc(longDate(state.date)) + ' is a ' + DAYS[d.getDay()] + '.</p>' : '';
    return '<section class="sec"><h2>This Lord\u2019s Day</h2>' +
      field('Date', '<input type="date" data-b="date" data-re="1" data-fid="date" value="' + esc(state.date) + '">') +
      '<p class="hint">' + esc(note) + '</p>' + warn +
      '<div class="btn-row"><button type="button" class="btn btn-line btn-small" data-act="next-week">Start next week\u2019s bulletin</button></div></section>';
  }
  function secService(si) {
    var s = state.services[si], two = state.services[1].on;
    if (!s.on) return '';
    var base = 'services.' + si;
    var h = '<section class="sec"><h2>' + (two ? esc(s.title || (si ? 'Second service' : 'First service')) + ': order' : 'Order of worship') + '</h2>' +
      '<div class="row2">' + field('Service name', input(base + '.title', 'Morning Worship')) + field('Time', input(base + '.time', '11:00 AM')) + '</div>' +
      '<p class="hint">Drag the dots to move a part up or down. \u201cStanding\u201d marks it with an asterisk.</p>' +
      '<ol class="items" data-svc="' + si + '">' + s.items.map(function (it, ii) { return itemHTML(si, ii, it); }).join('') + '</ol>' +
      '<div class="add-row"><select data-act="add" data-svc="' + si + '" aria-label="Add a part to the order"><option value="">Add a part\u2026</option>' +
      ADD_MENU.map(function (m) { return '<option value="' + m[0] + '">' + esc(m[1]) + '</option>'; }).join('') + '</select>';
    if (si === 0 && !two) h += '<button type="button" class="btn btn-line btn-small" data-act="svc-on">Add a second service</button>';
    if (si === 1) h += '<button type="button" class="btn btn-line btn-small btn-danger" data-act="svc-off">Remove this service</button>';
    return h + '</div></section>';
  }
  function secNotes() {
    var n = state.notes;
    var h = '<section class="sec"><h2>Notes page</h2>' +
      '<label class="check"><input type="checkbox" data-b="notes.on" data-re="1"' + (n.on ? ' checked' : '') + '> Include a place for sermon notes</label>';
    if (n.on) {
      h += field('Heading', input('notes.title', 'Sermon Notes')) +
        '<div class="choice" role="radiogroup" aria-label="Notes style">' +
        '<label><input type="radio" name="nstyle" data-b="notes.style" value="lined"' + (n.style === 'lined' ? ' checked' : '') + '> Ruled lines</label>' +
        '<label><input type="radio" name="nstyle" data-b="notes.style" value="blank"' + (n.style === 'blank' ? ' checked' : '') + '> Blank space</label></div>' +
        '<p class="hint">' + (state.services[1].on
          ? 'With two services, the notes fill the space under each order of worship.'
          : 'The notes take the whole page facing the order of worship.') +
        ' Sermon heads typed under Sermon print here with room beneath each.</p>';
    }
    return h + '</section>';
  }
  function secAnnouncements() {
    return '<section class="sec"><h2>Announcements</h2>' +
      '<textarea data-b="announcements" data-fid="announcements" rows="5" placeholder="Leave a blank line between announcements." aria-label="Announcements">' + esc(state.announcements) + '</textarea>' +
      '<p class="hint">Printed on the back page. Give an announcement a first line of its own and that line prints as its heading. Leave this empty and the section is left out.</p></section>';
  }
  function secPublish() {
    var status, live = sitePublished;
    if (TRIAL) status = 'Publishing is switched off in this trial copy.';
    else if (live === undefined) status = 'Checking what is on the Bulletin page\u2026';
    else if (!live) status = 'Nothing is on the Bulletin page right now.';
    else status = 'On the Bulletin page now: the bulletin' + (live.date ? ' for ' + longDate(live.date) : '') + '.';
    return '<section class="sec"><h2>Bulletin page</h2><p class="hint" style="margin:0 0 10px">' + esc(status) + '</p>' +
      '<div class="btn-row" style="margin-top:0"><button type="button" class="btn btn-solid" data-act="publish">Publish this bulletin</button>' +
      '<button type="button" class="btn btn-line btn-danger" data-act="unpublish"' + (!TRIAL && live === null ? ' disabled' : '') + '>Unpublish</button></div>' +
      '<p class="hint">Publishing puts the cover, the order of worship and the back page on the website\u2019s Bulletin page for anyone to read, including any phone numbers and email addresses on the back page. Unpublishing takes it off again; the saved copy under Past bulletins stays.</p>' +
      '<div class="btn-row">' + (TRIAL ? '' : '<a class="btn btn-line btn-small" href="' + SITE.page + '" target="_blank" rel="noopener">Open the Bulletin page</a>') +
      '<button type="button" class="btn btn-line btn-small" data-act="password-change">Change the password</button></div></section>';
  }
  function secRecord() {
    var n = Object.keys(localWeeks()).length;
    return '<section class="sec"><h2>Record</h2><p class="hint" style="margin:0 0 10px">Every sermon with its text, and every psalm and tune sung, from the weeks you have published or finished.</p>' +
      '<div class="btn-row" style="margin-top:0"><button type="button" class="btn btn-solid" data-act="record-open">Open the record</button></div></section>';
  }
  function details(id, title, note, body) {
    return '<details class="sec" data-open="' + id + '"' + (ui.open[id] ? ' open' : '') + '><summary class="sec-sum">' + esc(title) +
      (note ? '<span class="sum-note">' + esc(note) + '</span>' : '') + '</summary>' + body + '</details>';
  }
  function secChurch() {
    var c = state.church, b = 'church.';
    var h = '<p class="sub" style="margin-top:0">Front cover</p>' +
      field('Line under the logo', input(b + 'place', '')) +
      field('Cover verse', input(b + 'verse', '')) + field('Reference', input(b + 'verseRef', '')) +
      field('Verse at the foot of the cover', '<textarea data-b="' + b + 'prepVerse" data-fid="' + b + 'prepVerse" rows="3">' + esc(c.prepVerse) + '</textarea>') +
      field('Reference', input(b + 'prepRef', '')) +
      field('Note under it (optional)', '<textarea data-b="' + b + 'prepNote" data-fid="' + b + 'prepNote" rows="2">' + esc(c.prepNote) + '</textarea>') +
      '<p class="sub">Session</p>';
    c.session.forEach(function (e, i) {
      var p = b + 'session.' + i + '.';
      h += '<div class="elder"><div class="row2">' + field('Name', input(p + 'name', '')) + field('Office', input(p + 'role', '')) + '</div>' +
        '<div class="row2">' + field('Phone', input(p + 'phone', '', 'inputmode="tel"')) + field('Email', input(p + 'email', '', 'inputmode="email" autocapitalize="off"')) + '</div>' +
        '<button type="button" class="x" data-act="elder-remove" data-i="' + i + '" aria-label="Remove ' + esc(e.name || 'this person') + '">\u00d7</button></div>';
    });
    h += '<button type="button" class="btn btn-line btn-small" data-act="elder-add">Add a name</button>' +
      '<p class="sub">Services</p>' +
      field('How often the services meet', input(b + 'every', 'Every Lord\u2019s Day')) +
      '<label class="check"><input type="checkbox" data-b="' + b + 'afternoon.on" data-re="1"' + (c.afternoon.on ? ' checked' : '') + '> Show the afternoon schedule</label>';
    if (c.afternoon.on) {
      h += '<div class="row2">' + field('Afternoon heading', input(b + 'afternoon.label', '')) + field('Time', input(b + 'afternoon.time', '')) + '</div>';
      for (var i = 0; i < 5; i++) h += field(ORD[i + 1] + ' Lord\u2019s Day of the month', input(b + 'afternoon.weeks.' + i, i === 4 ? 'Nothing planned' : ''));
    }
    h += '<p class="sub">Location</p>' + field('Place', input(b + 'locName', '')) + field('Address', input(b + 'address', '')) +
      '<div class="row2">' + field('Phone', input(b + 'phone', '', 'inputmode="tel"')) + field('Website', input(b + 'web', '', 'autocapitalize="off"')) + '</div>';
    return details('church', 'Cover and church details', 'rarely change', h);
  }
  function secPrint() {
    var radio = function (name, path, val, label) {
      return '<label><input type="radio" name="' + name + '" data-b="' + path + '" data-re="1" value="' + val + '"' + (getPath(path) === val ? ' checked' : '') + '> ' + label + '</label>';
    };
    var h = '<p class="sub" style="margin-top:0">Layout</p><div class="choice">' +
      radio('layout', 'layout', 'booklet', 'Folded booklet, for printing') + radio('layout', 'layout', 'pages', 'Single pages, for a PDF to post or read on a phone') + '</div>' +
      '<p class="sub">Ink</p><div class="choice">' + radio('ink', 'ink', 'black', 'Black and white') + radio('ink', 'ink', 'color', 'Church colours') + '</div>' +
      '<label class="check"><input type="checkbox" data-b="firstLines"' + (state.firstLines ? ' checked' : '') + '> Print the first line of each psalm selection</label>';
    if (state.layout === 'booklet') {
      h += '<label class="check"><input type="checkbox" data-b="rotate" data-re="1"' + (state.rotate ? ' checked' : '') + '> Turn the booklet for upright paper (use this on an iPhone or iPad, or if it prints sideways or cut off)</label>' +
        '<p class="sub">Printing the booklet</p><ol class="print-steps"><li>Paper: Letter. Margins: None. Scale: 100%.</li>' +
        '<li>Print on both sides, flipped on the short edge.</li><li>Fold in half with the logo on the front.</li></ol>';
    } else {
      h += '<p class="hint">Choose \u201cSave as PDF\u201d in the print window. The four pages come out in reading order: cover, order of worship, notes, back.</p>';
    }
    return details('print', 'Printing and layout', '', h);
  }
  function weekSummary(w) {
    var bits = allPsalmItems(w.services).map(function (it) { return psalmRef(it).replace(/^Psalm /, ''); });
    var sermon = '';
    w.services.forEach(function (s) { if (s.on) s.items.forEach(function (it) { if (it.type === 'sermon' && it.title && !sermon) sermon = it.title; }); });
    return (bits.length ? 'Psalms ' + bits.join(', ') : 'No psalms chosen') + (sermon ? ' \u00b7 \u201c' + sermon + '\u201d' : '');
  }
  function secPast() {
    var dates = pastDates(), rec = {}, shown = ui.allPast ? dates : dates.slice(0, 6);
    allWeeks().forEach(function (w) { rec[w.date] = w; });
    var summary = function (d) {
      var local = localPast(d);
      if (local) return weekSummary(local);
      var w = rec[d], bits = [], sermon = '';
      if (!w) return '';
      w.services.forEach(function (sv) {
        sv.psalms.forEach(function (x) { bits.push((x.ref || '').replace(/^Psalm /, '')); });
        sv.sermons.forEach(function (x) { if (x.title && !sermon) sermon = x.title; });
      });
      return (bits.length ? 'Psalms ' + bits.join(', ') : 'No psalms chosen') + (sermon ? ' \u00b7 \u201c' + sermon + '\u201d' : '');
    };
    var h = '<section class="sec"><h2>Past bulletins</h2>';
    if (!dates.length) {
      h += '<p class="hint" style="margin:0">A copy of each bulletin is kept here when you publish it or start the next week\u2019s. ' +
        (TRIAL ? 'In this trial they are kept in this copy only.' : 'They are kept on the website, so they are the same on every device.') + '</p>';
    } else {
      h += '<ul class="saved">' + shown.map(function (d) {
        return '<li><div><b>' + esc(longDate(d)) + '</b><small>' + esc(summary(d)) + '</small></div>' +
          '<button type="button" class="btn btn-line btn-small" data-act="past-view" data-date="' + d + '">View</button>' +
          '<button type="button" class="btn btn-line btn-small" data-act="past-edit" data-date="' + d + '">Edit</button>' +
          '<button type="button" class="btn btn-line btn-small btn-danger" data-act="past-delete" data-date="' + d + '">Delete</button></li>';
      }).join('') + '</ul>';
      if (dates.length > shown.length) h += '<button type="button" class="btn btn-line btn-small" data-act="past-all">Show all ' + dates.length + '</button>';
      h += '<p class="hint">' + (TRIAL ? 'In this trial these are kept in this copy only. On kingpres.com they are kept on the website.' : 'Kept on the website, so they are the same on every device.') + '</p>';
    }
    return h + '</section>';
  }
  function secSaved() {
    var h = '<p class="hint" style="margin-top:0">The bulletin you are working on and the church details are kept in this browser on this device' + (storageOK ? '' : ' (this browser is not allowing it to be saved right now)') + '.' +
      (TRIAL ? ' Backup files are switched off in this trial copy.' : ' Save a backup file to move them to another device or keep a copy.') + '</p>';
    if (!TRIAL) {
      h += '<div class="btn-row"><button type="button" class="btn btn-line btn-small" data-act="export">Save a backup file</button>' +
        '<button type="button" class="btn btn-line btn-small" data-act="import">Open a backup file</button></div>';
    }
    h += '<div class="btn-row"><button type="button" class="btn btn-line btn-small btn-danger" data-act="reset">Clear everything and start over</button></div>';
    return details('saved', 'Backup and reset', '', h);
  }

  function renderEditor(focusId) {
    var ed = $('#editor');
    var act = document.activeElement;
    var fid = focusId || (act && ed.contains(act) && act.getAttribute('data-fid'));
    ed.innerHTML = secWeek() + secService(0) + secService(1) + secNotes() + secAnnouncements() + secPublish() + secPast() + secRecord() + secChurch() + secPrint() + secSaved();
    if (fid) {
      var t = ed.querySelector('[data-fid="' + fid + '"]');
      if (t) { try { t.focus({ preventScroll: !focusId }); } catch (e) { t.focus(); } }
    }
    var d = parseDate(state.date);
    $('#bar-date').textContent = d ? 'Lord\u2019s Day, ' + shortDate(state.date) : '';
  }

  /* ---------- The bulletin ---------- */

  var CROWN = '<svg class="crown" viewBox="218 346 216 62" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" d="M226 380 C 245 380, 268 388, 287 401 L326.2 355 L365.4 401 C 384.4 388, 407.4 380, 426.4 380"/><path fill="currentColor" d="M336.3 382.5 L326.2 395.0 L316.1 382.5 L326.2 370.0 Z"/></svg>';
  var ORN = '<div class="orn"><span></span>' + CROWN + '<span></span></div>';
  var LINES = new Array(34).join('<i></i>');

  function quoted(s) { s = (s || '').trim(); return s ? '\u201c' + s.replace(/^[\u201c"]+|[\u201d"]+$/g, '') + '\u201d' : ''; }
  function firstSermon(svc) { return svc.items.filter(function (it) { return it.type === 'sermon'; })[0] || null; }
  function heads(sermon) {
    return sermon ? sermon.outline.split(/\n/).map(function (l) { return l.trim(); }).filter(Boolean).slice(0, 8) : [];
  }
  function panel(cls, inner) { return '<section class="panel ' + cls + '"><div class="panel-in">' + inner + '</div></section>'; }

  function coverPanel() {
    var c = state.church;
    var logo = state.ink === 'color' ? 'kpc-wordmark-navy.svg' : 'kpc-wordmark-black.svg';
    return panel('p-cover',
      '<img class="cv-logo" src="assets/logo/' + logo + '" width="1680" height="629" alt="King Presbyterian Reformed Church">' +
      (c.place ? '<div class="kc cv-place">' + esc(c.place) + '</div>' : '') +
      '<div class="cv-mid">' +
      (c.verse ? '<p class="cv-verse">' + esc(quoted(c.verse)) + '</p>' : '') +
      (c.verseRef ? '<div class="kc cv-ref">' + esc(c.verseRef) + '</div>' : '') + ORN +
      '<div class="kc cv-day">Lord\u2019s Day</div>' +
      '<div class="cv-date">' + esc(longDate(state.date)) + '</div></div>' +
      (c.prepVerse || c.prepNote ? '<div class="cv-foot">' +
      (c.prepVerse ? '<p><span class="q">' + esc(quoted(c.prepVerse)) + '</span>' + (c.prepRef ? ' <span class="r">' + esc(c.prepRef) + '</span>' : '') + '</p>' : '') +
      (c.prepNote ? '<p>' + esc(c.prepNote) + '</p>' : '') + '</div>' : ''));
  }

  function rowBody(it) {
    if (it.type === 'psalm') {
      if (!it.ps) return '<div class="scr">Choose a psalm</div>';
      var h = '<div class="ow-main"><span>' + esc(psalmRef(it)) + '</span>' +
        (it.tune ? '<span class="ow-tune">Tune: <i>' + esc(it.tune) + '</i></span>' : '<span class="ow-tune scr">Choose a tune</span>') + '</div>';
      if (state.firstLines) h += '<div class="ow-sub">' + esc(firstLine(it)) + '</div>';
      return h;
    }
    if (it.type === 'sermon') {
      if (!it.title && !it.text && !it.preacher) return '<div class="scr">Sermon title and text</div>';
      var by = [it.text, it.preacher].filter(function (x) { return x && x.trim(); });
      return (it.title ? '<div class="ow-title">' + esc(quoted(it.title)) + '</div>' : '') +
        (by.length ? '<div class="ow-by">' + by.map(esc).join(' &nbsp;\u00b7&nbsp; ') + '</div>' : '');
    }
    return it.detail ? '<div class="ow-main"><span>' + esc(it.detail) + '</span></div>' : '';
  }
  function notesBlock(svc, own) {
    var n = state.notes, hs = heads(firstSermon(svc));
    var body = hs.length
      ? hs.map(function (t) { return '<div class="nsec"><div class="nhead">' + esc(t) + '</div><div class="lines">' + LINES + '</div></div>'; }).join('')
      : '<div class="nsec"><div class="lines">' + LINES + '</div></div>';
    return '<div class="notes' + (n.style === 'blank' ? ' notes-blank' : '') + '">' +
      (own ? '' : '<div class="kc notes-h">' + esc(n.title || 'Notes') + '</div>') +
      '<div class="notes-body">' + body + '</div></div>';
  }
  function orderPanel(svc, withNotes) {
    var w = weekOfMonth(state.date), a = state.church.afternoon;
    var anyStand = svc.items.some(function (it) { return it.stand; });
    var aft = a.on && a.weeks[w - 1] ? 'This afternoon' + (a.time ? ', ' + a.time : '') + ': ' + a.weeks[w - 1] : '';
    var rows = svc.items.map(function (it) {
      return '<li class="ow-row"><div class="ow-l">' + esc(it.label) + (it.stand ? '<span class="ast">*</span>' : '') + '</div><div class="ow-b">' + rowBody(it) + '</div></li>';
    }).join('');
    return panel('p-order',
      '<header class="ph"><h2>' + esc(svc.title) + '</h2>' + (svc.time ? '<div class="kc ph-time">' + esc(svc.time) + '</div>' : '') + ORN + '</header>' +
      '<ol class="ow">' + rows + '</ol>' +
      '<div class="ow-foot"><span>' + (anyStand ? '* Congregation standing' : '') + '</span><span>' + (svc === state.services[0] ? esc(aft) : '') + '</span></div>' +
      (withNotes ? notesBlock(svc, false) : ''));
  }
  function notesPanel(svc) {
    var s = firstSermon(svc), sub = '';
    if (s && (s.title || s.text)) {
      sub = '<div class="ph-sub">' + (s.title ? '<i>' + esc(quoted(s.title)) + '</i>' : '') + (s.title && s.text ? ' &nbsp;\u00b7&nbsp; ' : '') + esc(s.text) + '</div>';
    }
    return panel('p-notes', '<header class="ph"><h2>' + esc(state.notes.title || 'Notes') + '</h2>' + sub + ORN + '</header>' + notesBlock(svc, true));
  }
  function announcementsHTML() {
    var blocks = state.announcements.split(/\n\s*\n/).map(function (b) { return b.trim(); }).filter(Boolean);
    return blocks.map(function (b) {
      var lines = b.split(/\n/).map(function (l) { return l.trim(); }).filter(Boolean);
      if (lines.length > 1) return '<p><b>' + esc(lines[0]) + '</b><br>' + lines.slice(1).map(esc).join(' ') + '</p>';
      return '<p>' + esc(lines[0]) + '</p>';
    }).join('');
  }
  function annPanel() {
    var a = announcementsHTML();
    return panel('p-order p-ann', a ? '<header class="ph"><h2>Announcements</h2>' + ORN + '</header><div class="ann">' + a + '</div>' : '');
  }
  function backPanel(withAnn) {
    var c = state.church, w = weekOfMonth(state.date), h = '';
    var ann = withAnn ? announcementsHTML() : '';
    if (ann) h += '<div class="bk bk-ann"><h3>Announcements</h3><div class="ann">' + ann + '</div></div>';
    var eld = c.session.filter(function (e) { return e.name.trim(); }).map(function (e) {
      var contact = [e.phone, e.email].filter(function (x) { return x && x.trim(); }).map(esc).join(' &nbsp;\u00b7&nbsp; ');
      return '<div class="eld"><b>' + esc(e.name) + '</b>' + (e.role ? ', <i>' + esc(e.role) + '</i>' : '') + (contact ? '<small>' + contact + '</small>' : '') + '</div>';
    }).join('');
    if (eld) h += '<div class="bk"><h3>Session</h3>' + eld + '</div>';
    var svc = state.services.filter(function (s) { return s.on; }).map(function (s) {
      return '<div class="svc-line"><b>' + esc(s.title) + '</b>' + (s.time ? ', ' + esc(s.time) : '') + '</div>';
    }).join('');
    if (c.every) svc += '<div>' + esc(c.every) + '</div>';
    var a = c.afternoon;
    if (a.on && a.weeks.some(function (x) { return x.trim(); })) {
      svc += '<div class="aft"><div class="svc-line"><b>' + esc(a.label) + '</b>' + (a.time ? ', ' + esc(a.time) : '') + '</div><div class="aft-list">' +
        a.weeks.map(function (x, i) {
          if (!x.trim()) return '';
          var now = i === w - 1 ? ' class="now"' : '';
          return '<span' + now + '>' + ORD[i + 1] + '</span><span' + now + '>' + esc(x) + '</span>';
        }).join('') + '</div></div>';
    }
    h += '<div class="bk"><h3>Lord\u2019s Day Services</h3>' + svc + '</div>';
    var contact = [c.phone, c.web].filter(function (x) { return x && x.trim(); }).map(esc).join(' &nbsp;\u00b7&nbsp; ');
    h += '<div class="bk loc"><h3>Location</h3>' + (c.locName ? '<b>' + esc(c.locName) + '</b>' : '') + (c.address ? '<div>' + esc(c.address) + '</div>' : '') + (contact ? '<div>' + contact + '</div>' : '') + '</div>';
    return panel('p-back', (ann ? '' : '<div class="spacer"></div>' + ORN) + h + '<div class="spacer"></div>');
  }

  function buildPanels() {
    var s0 = state.services[0], s1 = state.services[1], n = state.notes.on;
    var left, right, annInside = false, names;
    if (s1.on) {
      left = orderPanel(s0, n); right = orderPanel(s1, n);
      names = [s0.title || 'First service', s1.title || 'Second service'];
    } else if (n) {
      left = orderPanel(s0, false); right = notesPanel(s0);
      names = ['order of worship', 'notes'];
    } else {
      left = orderPanel(s0, false); right = annPanel(); annInside = true;
      names = ['order of worship', 'announcements'];
    }
    return { cover: coverPanel(), left: left, right: right, back: backPanel(!annInside), names: names };
  }
  function sheetBlock(kind, label, inner) {
    return '<div class="sheet-block"><div class="sheet-label">' + esc(label) + '</div><div class="sheet-frame ' + kind + '"><div class="sheet">' + inner + '</div></div></div>';
  }

  var printing = false;
  var SMALL = window.matchMedia ? window.matchMedia('(max-width: 759px)') : { matches: false };
  function shownLayout() { return (!printing && SMALL.matches) ? 'pages' : state.layout; }

  var previewQueued = false;
  function queuePreview() {
    if (previewQueued) return;
    previewQueued = true;
    requestAnimationFrame(function () { previewQueued = false; renderPreview(); });
  }
  function renderPreview() {
    var box = $('#sheets'), p = buildPanels();
    box.className = 'sheets' + (state.ink === 'color' ? ' ink-color' : '') + (state.layout === 'booklet' && state.rotate ? ' rotate' : '');
    var shown = shownLayout();
    if (shown === 'booklet') {
      box.innerHTML = sheetBlock('booklet', 'Outside: back page and front cover', p.back + p.cover) +
        sheetBlock('booklet', 'Inside: ' + p.names[0] + ' and ' + p.names[1], p.left + p.right);
    } else {
      box.innerHTML = (shown !== state.layout ? '<p class="sheet-label sheet-note">Shown a page at a time on a small screen. It prints as the folded booklet.</p>' : '') +
        sheetBlock('single', 'Page 1: front cover', p.cover) + sheetBlock('single', 'Page 2: ' + p.names[0], p.left) +
        sheetBlock('single', 'Page 3: ' + p.names[1], p.right) + sheetBlock('single', 'Page 4: back page', p.back);
    }
    var ps = $('#page-size');
    if (!ps) { ps = document.createElement('style'); ps.id = 'page-size'; document.head.appendChild(ps); }
    var size = state.layout === 'pages' ? '5.5in 8.5in' : (state.rotate ? '8.5in 11in' : '11in 8.5in');
    ps.textContent = '@page { size: ' + size + '; margin: 0; }';
    fitPanels();
    updateScale();
  }
  /* Shrink the type on any page that is too full, a little at a time. */
  function fitPanels(root) {
    var full = [], main = !root;
    $$('.panel', root || $('#sheets')).forEach(function (pn) {
      var inner = pn.firstElementChild, fit = 1;
      pn.style.setProperty('--fit', '1');
      while (inner.scrollHeight > inner.clientHeight + 1 && fit > 0.7) {
        fit = Math.round((fit - 0.03) * 100) / 100;
        pn.style.setProperty('--fit', String(fit));
      }
      /* An order of worship with the page to itself is set a little larger when there is room. */
      if (fit === 1 && pn.classList.contains('p-order') && !pn.querySelector('.notes') && inner.lastElementChild) {
        while (fit < 1.15) {
          var up = Math.round((fit + 0.03) * 100) / 100;
          pn.style.setProperty('--fit', String(up));
          var box = inner.getBoundingClientRect(), end = inner.lastElementChild.getBoundingClientRect();
          if (inner.scrollHeight > inner.clientHeight + 1 || (end.bottom - box.top) > box.height * 0.96) { pn.style.setProperty('--fit', String(fit)); break; }
          fit = up;
        }
      }
      if (inner.scrollHeight > inner.clientHeight + 1) {
        full.push(pn.classList.contains('p-back') ? 'the back page' : pn.classList.contains('p-cover') ? 'the front cover' : pn.classList.contains('p-ann') ? 'the announcements page' : 'the order of worship');
      }
    });
    if (!main) return;
    var warn = $('#fit-warn');
    warn.hidden = !full.length;
    if (full.length) warn.textContent = 'There is too much to fit on ' + full.filter(function (x, i) { return full.indexOf(x) === i; }).join(' and ') + '. Shorten it or remove something, or the end will be cut off.';
  }
  function updateScale() {
    var desk = $('#desk'), box = $('#sheets');
    var cs = getComputedStyle(desk);
    var avail = desk.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    if (!avail || avail < 50) avail = Math.max(document.documentElement.clientWidth - 28, 200);
    var w = (shownLayout() === 'booklet' ? 11 : 5.5) * 96;
    box.style.setProperty('--s', String(Math.min(1, Math.floor(avail / w * 1000) / 1000)));
  }

  /* ---------- Password and publishing ----------
     The page can post to the website only with an access token from GitHub. The token is kept on this
     device, encrypted with the password, and is sent to api.github.com and nowhere else. */

  var SITE = { owner: 'kingprcadmin', repo: 'kingprcwebsite', branch: 'main', path: 'bulletin/current.json', page: 'bulletin.html' };
  var API = 'https://api.github.com/repos/' + SITE.owner + '/' + SITE.repo;
  var ACCESS_KEY = 'kingprc.bulletin.access.v1';
  var token = null;   // held in memory only, while the page is open

  function b64(bytes) {
    var a = new Uint8Array(bytes), out = '';
    for (var i = 0; i < a.length; i++) out += String.fromCharCode(a[i]);
    return btoa(out);
  }
  function unb64(str64) {
    var bin = atob(str64), a = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return a;
  }
  function utf8(text) { return new TextEncoder().encode(text); }
  function keyFrom(password, salt, rounds) {
    return crypto.subtle.importKey('raw', utf8(password), 'PBKDF2', false, ['deriveKey']).then(function (km) {
      return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt, iterations: rounds, hash: 'SHA-256' }, km, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    });
  }
  function seal(secret, password) {
    var salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), rounds = 600000;
    return keyFrom(password, salt, rounds).then(function (k) {
      return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, k, utf8(secret));
    }).then(function (ct) { return { v: 1, rounds: rounds, salt: b64(salt), iv: b64(iv), ct: b64(ct) }; });
  }
  function unseal(rec, password) {
    return keyFrom(password, unb64(rec.salt), rec.rounds).then(function (k) {
      return crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(rec.iv) }, k, unb64(rec.ct));
    }).then(function (pt) { return new TextDecoder().decode(pt); });
  }
  /* The access token, locked with the password. One copy is kept on the website (bulletin/access.json) so the
     same password works on every device; a copy is also kept on this device for when the website cannot be read. */
  var ACCESS_PATH = 'bulletin/access.json';
  var access = { rec: null };
  function validAccess(r) {
    return r && r.salt && r.iv && r.ct && r.rounds ? { v: 1, rounds: +r.rounds, salt: String(r.salt), iv: String(r.iv), ct: String(r.ct) } : null;
  }
  function localAccess() {
    try { return validAccess(JSON.parse(localStorage.getItem(ACCESS_KEY) || 'null')); } catch (e) { return null; }
  }
  function keepAccess(rec) { try { localStorage.setItem(ACCESS_KEY, JSON.stringify(rec)); } catch (e) {} }
  /* Resolves the record on the website, null when there is none, or undefined when it could not be checked. */
  function siteAccess() {
    if (TRIAL) return Promise.resolve(null);
    return fetch(API + '/contents/' + ACCESS_PATH + '?ref=' + SITE.branch, { cache: 'no-store', headers: { 'Accept': 'application/vnd.github+json' } }).then(function (r) {
      if (r.status === 404) return null;
      if (!r.ok) throw new Error('unreadable');
      return r.json().then(function (j) { return validAccess(JSON.parse(atob(String(j.content || '').replace(/\s/g, '')))); });
    }).catch(function () {
      return fetch(ACCESS_PATH + '?t=' + Date.now(), { cache: 'no-store' }).then(function (r) {
        if (r.status === 404) return null;
        if (!r.ok) throw new Error('unreadable');
        return r.json().then(validAccess);
      });
    }).catch(function () { return undefined; });
  }
  function putAccess(rec) {
    var url = API + '/contents/' + ACCESS_PATH;
    return gh('GET', url + '?ref=' + SITE.branch).then(function (r) {
      if (r.status === 200) return r.json();
      if (r.status === 404) return null;
      return ghFail(r.status);
    }).then(function (cur) {
      var body = { message: 'Bulletin builder access', content: b64(utf8(JSON.stringify(rec))), branch: SITE.branch };
      if (cur && cur.sha) body.sha = cur.sha;
      return gh('PUT', url, body);
    }).then(function (r) { if (r.status !== 200 && r.status !== 201) return ghFail(r.status); });
  }
  /* Changes to the website go one at a time. */
  var ghQueue = Promise.resolve();
  function queued(fn) {
    var p = ghQueue.then(fn, fn);
    ghQueue = p.catch(function () {});
    return p;
  }
  function gh(method, url, body, tok) {
    return fetch(url, {
      method: method, cache: 'no-store',
      headers: { 'Accept': 'application/vnd.github+json', 'Authorization': 'Bearer ' + (tok || token), 'X-GitHub-Api-Version': '2022-11-28' },
      body: body ? JSON.stringify(body) : undefined
    });
  }
  function ghProblem(status) {
    if (status === 401) return 'GitHub did not accept the access token. It may have expired or been deleted. Reload the page and choose \u201cset up again\u201d on the password screen to enter a new one.';
    if (status === 403 || status === 404) return 'The access token is not allowed to change the website. It needs \u201cContents: Read and write\u201d on the kingprcwebsite repository.';
    if (status === 409 || status === 422) return 'The Bulletin page changed while this was being sent. Try again.';
    return 'GitHub answered with an error (' + status + '). Try again in a minute.';
  }
  function ghFail(status) { var e = new Error(ghProblem(status)); e.friendly = true; throw e; }

  /* The pages as they will show on the website: cover, order of worship, back page. */
  function webPanels() {
    var box = $('#web-sheets'), s0 = state.services[0], s1 = state.services[1];
    box.className = 'sheets' + (state.ink === 'color' ? ' ink-color' : '');
    box.innerHTML = coverPanel() + orderPanel(s0, false) + (s1.on ? orderPanel(s1, false) : '') + backPanel(true);
    $$('.scr', box).forEach(function (n) { n.remove(); });
    fitPanels(box);
    var out = $$('.panel', box).map(function (pn) { return pn.outerHTML; });
    box.innerHTML = '';
    return out;
  }
  var sitePublished;   // undefined: not checked yet; null: nothing published; otherwise { date }
  function currentFile() {
    var url = API + '/contents/' + SITE.path;
    return gh('GET', url + '?ref=' + SITE.branch).then(function (r) {
      if (r.status === 200) return r.json();
      if (r.status === 404) return null;
      return ghFail(r.status);
    });
  }
  function checkPublished() {
    return currentFile().then(function (cur) {
      sitePublished = null;
      if (cur) {
        try { var d = JSON.parse(new TextDecoder().decode(unb64(String(cur.content || '').replace(/\s/g, '')))); sitePublished = { date: parseDate(d.date) ? d.date : '' }; }
        catch (e) { sitePublished = { date: '' }; }
      }
    });
  }
  function thisWeek() { return { date: state.date, services: clone(state.services), announcements: state.announcements }; }
  function publishNow() {
    var payload = { v: 1, date: state.date, title: 'Lord\u2019s Day, ' + longDate(state.date), published: new Date().toISOString(), ink: state.ink, panels: webPanels() };
    var week = thisWeek();
    return currentFile().then(function (cur) {
      var body = { message: 'Bulletin for ' + longDate(state.date), content: b64(utf8(JSON.stringify(payload, null, 1))), branch: SITE.branch };
      if (cur && cur.sha) body.sha = cur.sha;
      return gh('PUT', API + '/contents/' + SITE.path, body);
    }).then(function (r) {
      if (r.status !== 200 && r.status !== 201) return ghFail(r.status);
      state.published = { date: week.date, at: payload.published };
      sitePublished = { date: week.date };
      changed(true);
      var extra = {};
      extra[week.date] = recordEntry(week.date, week.services);
      return syncRecord(extra, [week.date]).then(function () { return syncArchive(week, true); }).then(function () { renderEditor(); }, function () {
        renderEditor();
        var e = new Error('The bulletin is published, but its saved copy or the record of sermons and psalms could not be updated. They will catch up the next time you publish.');
        e.friendly = true; throw e;
      });
    });
  }
  function unpublishNow() {
    return currentFile().then(function (cur) {
      if (!cur) return null;
      return gh('DELETE', API + '/contents/' + SITE.path, { message: 'Unpublish the bulletin', sha: cur.sha, branch: SITE.branch });
    }).then(function (r) {
      if (r && r.status !== 200) return ghFail(r.status);
      state.published = null;
      sitePublished = null;
      changed(true);
    });
  }

  /* ---------- Past bulletins ----------
     A copy of each bulletin (its pages and its editable contents) is kept in bulletin/archive/ on the website
     when it is published or when the next week is started. */

  var ARCHIVE_DIR = 'bulletin/archive';
  var siteArchive = null;   // date -> file id, as last listed from the website

  function listArchive() {
    return gh('GET', API + '/contents/' + ARCHIVE_DIR + '?ref=' + SITE.branch).then(function (r) {
      if (r.status === 404) return {};
      if (r.status !== 200) return ghFail(r.status);
      return r.json().then(function (arr) {
        var map = {};
        (Array.isArray(arr) ? arr : []).forEach(function (f) { var m = /^(\d{4}-\d{2}-\d{2})\.json$/.exec((f && f.name) || ''); if (m) map[m[1]] = f.sha; });
        return map;
      });
    });
  }
  /* Run something as though `week` were the bulletin being edited (to draw its pages). */
  function withWeek(week, fn) {
    var keep = { date: state.date, services: state.services, announcements: state.announcements };
    state.date = week.date; state.services = week.services; state.announcements = week.announcements || '';
    try { return fn(); } finally { state.date = keep.date; state.services = keep.services; state.announcements = keep.announcements; }
  }
  function putArchive(week, sha) {
    var text = withWeek(week, function () {
      return JSON.stringify({ v: 1, date: week.date, title: 'Lord\u2019s Day, ' + longDate(week.date), saved: new Date().toISOString(), ink: state.ink, panels: webPanels(),
        week: { date: week.date, services: week.services, announcements: week.announcements || '' } }, null, 1);
    });
    var body = { message: 'Save the bulletin for ' + longDate(week.date), content: b64(utf8(text)), branch: SITE.branch };
    if (sha) body.sha = sha;
    return gh('PUT', API + '/contents/' + ARCHIVE_DIR + '/' + week.date + '.json', body).then(function (r) {
      if (r.status !== 200 && r.status !== 201) return ghFail(r.status);
      siteArchive[week.date] = 'saved';
    });
  }
  /* Save `fresh` (replacing any copy when `replace` is set) and any weeks kept on this device that the website lacks. */
  function syncArchive(fresh, replace) {
    if (TRIAL || !token) return Promise.resolve();
    return listArchive().then(function (map) {
      siteArchive = map;
      var todo = state.archive.filter(function (w) { return !map[w.date] && recordEntry(w.date, w.services) && !(fresh && w.date === fresh.date); });
      if (fresh && (replace || !map[fresh.date]) && (replace || recordEntry(fresh.date, fresh.services))) todo.push(fresh);
      return todo.reduce(function (p, w) { return p.then(function () { return putArchive(w, map[w.date] || null); }); }, Promise.resolve());
    });
  }
  function readArchive(date) {
    return gh('GET', API + '/contents/' + ARCHIVE_DIR + '/' + date + '.json?ref=' + SITE.branch).then(function (r) {
      if (r.status !== 200) return ghFail(r.status);
      return r.json().then(function (j) { return JSON.parse(new TextDecoder().decode(unb64(String(j.content || '').replace(/\s/g, '')))); });
    });
  }
  function localPast(date) { return state.archive.filter(function (w) { return w.date === date; })[0] || null; }
  /* A past bulletin's pages and editable contents: from the website when it is there, otherwise from this device. */
  function pastBulletin(date) {
    var local = localPast(date);
    var fromLocal = function () {
      if (!local) { var e = new Error('That bulletin could not be found.'); e.friendly = true; throw e; }
      var wk = { date: local.date, services: cleanServices(clone(local.services), freshState().services), announcements: local.announcements || '' };
      return { week: wk, panels: withWeek(wk, webPanels), ink: state.ink };
    };
    if (TRIAL || !token || !(siteArchive && siteArchive[date])) return Promise.resolve().then(fromLocal);
    return readArchive(date).then(function (d) {
      var w = d && d.week && typeof d.week === 'object' ? d.week : {};
      return { week: { date: date, services: cleanServices(w.services, freshState().services), announcements: str(w.announcements, '') },
        panels: Array.isArray(d.panels) ? d.panels.filter(function (x) { return typeof x === 'string'; }) : [], ink: d.ink === 'color' ? 'color' : 'black' };
    }).catch(function (err) { if (local) return fromLocal(); throw err; });
  }
  function pastDates() {
    var seen = {};
    state.archive.forEach(function (w) { seen[w.date] = true; });
    Object.keys(siteArchive || {}).forEach(function (d) { seen[d] = true; });
    return Object.keys(seen).filter(function (d) { return d !== state.date || !!(siteArchive && siteArchive[d]); }).sort().reverse();
  }
  function deletePast(date) {
    state.archive = state.archive.filter(function (w) { return w.date !== date; });
    changed(true);
    if (TRIAL || !token) return Promise.resolve();
    return listArchive().then(function (map) {
      siteArchive = map;
      if (!map[date]) return;
      return gh('DELETE', API + '/contents/' + ARCHIVE_DIR + '/' + date + '.json', { message: 'Delete the saved bulletin for ' + longDate(date), sha: map[date], branch: SITE.branch }).then(function (r) {
        if (r.status !== 200) return ghFail(r.status);
        delete siteArchive[date];
      });
    });
  }
  var viewing = null;
  function sizeViewer() {
    var box = $('#viewer-pages'), w = box.clientWidth, page = 5.5 * 96;
    var sc = w >= 760 ? (w - 24) / (2 * page) : w / page;
    box.style.setProperty('--s', String(Math.min(1, Math.floor(sc * 1000) / 1000)));
  }
  function viewPast(date) {
    toast('Opening\u2026');
    pastBulletin(date).then(function (x) {
      $('#toast').hidden = true;
      viewing = date;
      $('#viewer-title').textContent = longDate(date);
      var box = $('#viewer-pages');
      box.className = 'sheets bulletin-pages' + (x.ink === 'color' ? ' ink-color' : '');
      box.innerHTML = x.panels.map(function (html) { return '<div class="sheet-frame single"><div class="sheet">' + html + '</div></div>'; }).join('');
      $('#viewer').hidden = false;
      document.body.classList.add('record-open');
      sizeViewer();
    }).catch(function (e) {
      $('#toast').hidden = true;
      ask('That did not open', '<p>' + esc(e && e.friendly ? e.message : 'The website could not be reached. Check the connection and try again.') + '</p>', 'OK', null, false);
    });
  }
  function closeViewer() { $('#viewer').hidden = true; $('#viewer-pages').innerHTML = ''; document.body.classList.remove('record-open'); viewing = null; }
  function editPast(date) {
    toast('Opening\u2026');
    pastBulletin(date).then(function (x) {
      if (recordEntry(state.date, state.services) && state.date !== date) archiveCurrent();
      state.archive = state.archive.filter(function (w) { return w.date !== date; });
      state.date = date; state.services = x.week.services; state.announcements = x.week.announcements;
      ui.otherFor = null;
      closeViewer();
      changed(true);
      toast('Opened ' + longDate(date) + ' in the editor.');
    }).catch(function (e) {
      $('#toast').hidden = true;
      ask('That did not open', '<p>' + esc(e && e.friendly ? e.message : 'The website could not be reached. Check the connection and try again.') + '</p>', 'OK', null, false);
    });
  }
  /* Read what the website holds, once the builder is open. */
  function refreshFromSite() {
    if (TRIAL || !token) return;
    queued(function () {
      return readRecord().then(function (rem) { siteRecord = rem.weeks; }).catch(function () {})
        .then(function () { return listArchive().then(function (map) { siteArchive = map; }).catch(function () {}); })
        .then(function () { return checkPublished().catch(function () {}); })
        .then(function () { renderEditor(); });
    });
  }
  function sending(job, okMessage) {
    toast('Sending\u2026');
    queued(job).then(function () { toast(okMessage); }).catch(function (e) {
      $('#toast').hidden = true;
      ask('That did not go through', '<p>' + esc(e && e.friendly ? e.message : 'The website could not be reached. Check the connection and try again.') + '</p>', 'OK', null, false);
    });
  }

  /* ---------- Record of sermons, psalms and tunes ----------
     Each finished or published week is added to bulletin/record.json on the website, so the record is
     the same on every device. Weeks saved on this device that have not reached the website yet are shown too. */

  var RECORD_PATH = 'bulletin/record.json';
  var siteRecord = null;        // weeks last read from the website, by date
  var recordNote = '';

  function recordEntry(date, services) {
    var out = { date: date, services: [] };
    (services || []).forEach(function (sv) {
      if (!sv.on) return;
      var e = { title: sv.title, sermons: [], psalms: [], readings: [] };
      sv.items.forEach(function (it) {
        if (it.type === 'sermon') { if (it.title || it.text) e.sermons.push({ title: it.title, text: it.text, preacher: it.preacher }); }
        else if (it.type === 'psalm') { if (it.ps) e.psalms.push({ k: it.ps, ref: psalmRef(it), tune: it.tune }); }
        else if (it.detail && (PRESETS[it.kind] || {}).weekly) e.readings.push({ label: it.label, ref: it.detail });
      });
      if (e.sermons.length || e.psalms.length || e.readings.length) out.services.push(e);
    });
    return out.services.length ? out : null;
  }
  function cleanWeeks(list) {
    var map = {};
    (Array.isArray(list) ? list : []).forEach(function (w) {
      if (!w || !parseDate(w.date) || !Array.isArray(w.services)) return;
      map[w.date] = {
        date: w.date,
        services: w.services.filter(function (x) { return x && typeof x === 'object'; }).map(function (x) {
          var arr = function (v) { return Array.isArray(v) ? v.filter(function (y) { return y && typeof y === 'object'; }) : []; };
          return {
            title: str(x.title, ''),
            sermons: arr(x.sermons).map(function (y) { return { title: str(y.title, ''), text: str(y.text, ''), preacher: str(y.preacher, '') }; }),
            psalms: arr(x.psalms).map(function (y) { return { k: str(y.k, ''), ref: str(y.ref, ''), tune: str(y.tune, '') }; }),
            readings: arr(x.readings).map(function (y) { return { label: str(y.label, ''), ref: str(y.ref, '') }; })
          };
        })
      };
    });
    return map;
  }
  function localWeeks() {
    var map = {};
    state.archive.forEach(function (w) { var e = recordEntry(w.date, w.services); if (e) map[w.date] = e; });
    return map;
  }
  function allWeeks() {
    var map = {}, site = siteRecord || {}, local = localWeeks();
    Object.keys(local).forEach(function (d) { map[d] = local[d]; });
    Object.keys(site).forEach(function (d) { map[d] = site[d]; });
    return Object.keys(map).sort().reverse().map(function (d) { return map[d]; });
  }
  function readRecord() {
    return gh('GET', API + '/contents/' + RECORD_PATH + '?ref=' + SITE.branch).then(function (r) {
      if (r.status === 404) return { sha: null, weeks: {} };
      if (r.status !== 200) return ghFail(r.status);
      return r.json().then(function (j) {
        var weeks = {};
        try { weeks = cleanWeeks(JSON.parse(new TextDecoder().decode(unb64(String(j.content || '').replace(/\s/g, '')))).weeks); } catch (e) { weeks = {}; }
        return { sha: j.sha, weeks: weeks };
      });
    });
  }
  function writeRecord(weeks, sha, message) {
    var list = Object.keys(weeks).sort().map(function (d) { return weeks[d]; });
    var body = { message: message, content: b64(utf8(JSON.stringify({ v: 1, updated: new Date().toISOString(), weeks: list }, null, 1))), branch: SITE.branch };
    if (sha) body.sha = sha;
    return gh('PUT', API + '/contents/' + RECORD_PATH, body).then(function (r) {
      if (r.status !== 200 && r.status !== 201) return ghFail(r.status);
      siteRecord = weeks;
    });
  }
  /* Add this device's weeks to the record on the website. Dates in `fresh` replace what is there. */
  function syncRecord(extra, fresh) {
    if (TRIAL || !token) return Promise.resolve();
    return readRecord().then(function (rem) {
      var mine = localWeeks(), weeks = rem.weeks, dirty = false;
      Object.keys(extra || {}).forEach(function (d) { if (extra[d]) mine[d] = extra[d]; });
      Object.keys(mine).forEach(function (d) {
        var replace = (fresh || []).indexOf(d) !== -1 && JSON.stringify(weeks[d]) !== JSON.stringify(mine[d]);
        if (!weeks[d] || replace) { weeks[d] = mine[d]; dirty = true; }
      });
      siteRecord = weeks;
      if (dirty) return writeRecord(weeks, rem.sha, 'Record of sermons and psalms');
    });
  }
  function removeFromRecord(date) {
    state.archive = state.archive.filter(function (w) { return w.date !== date; });
    changed(true);
    if (TRIAL || !token) return Promise.resolve();
    return readRecord().then(function (rem) {
      siteRecord = rem.weeks;
      if (!rem.weeks[date]) return;
      delete rem.weeks[date];
      return writeRecord(rem.weeks, rem.sha, 'Remove ' + date + ' from the record');
    });
  }

  function ranges(nums) {
    var out = [], i = 0;
    while (i < nums.length) {
      var j = i;
      while (j + 1 < nums.length && nums[j + 1] === nums[j] + 1) j++;
      out.push(j > i ? nums[i] + '\u2013' + nums[j] : String(nums[i]));
      i = j + 1;
    }
    return out.join(', ');
  }
  function recordRows() {
    var sermons = [], sung = [];
    allWeeks().forEach(function (w) {
      w.services.forEach(function (sv) {
        sv.sermons.forEach(function (x) { sermons.push({ date: w.date, service: sv.title, text: x.text, title: x.title, preacher: x.preacher }); });
        sv.psalms.forEach(function (x) {
          var p = PS[x.k];
          sung.push({ date: w.date, service: sv.title, k: x.k, n: p ? p.n : (parseInt(x.k, 10) || 0), ref: x.ref || ('Psalm ' + x.k), tune: x.tune });
        });
      });
    });
    return { sermons: sermons, sung: sung };
  }
  function recordHTML() {
    var weeks = allWeeks(), rows = recordRows(), tab = ui.rtab || 'weeks', h = '';
    var td = function (v) { return '<td>' + esc(v || '') + '</td>'; };
    if (recordNote) h += '<p class="rec-note">' + esc(recordNote) + '</p>';
    if (!weeks.length) {
      return h + '<p class="rec-empty">Nothing is recorded yet. A week is added when you publish its bulletin or start the next week\u2019s.</p>';
    }
    if (tab === 'weeks') {
      weeks.forEach(function (w) {
        h += '<article class="rw"><div class="rw-head"><h3>' + esc(longDate(w.date)) + '</h3>' +
          '<button type="button" class="btn btn-line btn-small btn-danger" data-act="record-remove" data-date="' + w.date + '">Remove</button></div>';
        w.services.forEach(function (sv) {
          if (w.services.length > 1) h += '<p class="rw-svc">' + esc(sv.title) + '</p>';
          h += '<dl>';
          sv.sermons.forEach(function (x) {
            h += '<dt>Sermon</dt><dd>' + (x.text ? '<b>' + esc(x.text) + '</b>' : '') + (x.title ? (x.text ? ' \u00b7 ' : '') + esc(quoted(x.title)) : '') + (x.preacher ? ' \u00b7 ' + esc(x.preacher) : '') + '</dd>';
          });
          if (sv.psalms.length) {
            h += '<dt>Psalms</dt><dd>' + sv.psalms.map(function (x) { return esc((x.ref || '').replace(/^Psalm /, '')) + (x.tune ? ' <i>(' + esc(x.tune) + ')</i>' : ''); }).join('; ') + '</dd>';
          }
          if (sv.readings.length) h += '<dt>Readings</dt><dd>' + sv.readings.map(function (x) { return esc(x.ref); }).join('; ') + '</dd>';
          h += '</dl>';
        });
        h += '</article>';
      });
    } else if (tab === 'sermons') {
      h += '<p class="rec-sum">' + rows.sermons.length + (rows.sermons.length === 1 ? ' sermon' : ' sermons') + ' recorded.</p>' +
        '<div class="rec-scroll"><table class="rec"><thead><tr><th>Date</th><th>Text</th><th>Title</th><th>Preacher</th></tr></thead><tbody>' +
        rows.sermons.map(function (x) { return '<tr>' + td(tinyDate(x.date)) + td(x.text) + td(x.title) + td(x.preacher) + '</tr>'; }).join('') + '</tbody></table></div>';
    } else if (tab === 'psalms') {
      var by = {}, order = [];
      rows.sung.forEach(function (x) {
        if (!by[x.k]) { by[x.k] = { k: x.k, n: x.n, times: 0, last: x.date, tunes: [], label: PS[x.k] ? psalmLabel(PS[x.k]).replace(/ \(C\.M\.\)$/, '') : 'Psalm ' + x.k }; order.push(by[x.k]); }
        var e = by[x.k];
        e.times++; if (x.date > e.last) e.last = x.date;
        if (x.tune && e.tunes.indexOf(x.tune) === -1) e.tunes.push(x.tune);
      });
      order.sort(function (a, b) { return a.n - b.n || (a.k < b.k ? -1 : 1); });
      var sungNums = {}, not = [];
      order.forEach(function (e) { sungNums[e.n] = true; });
      for (var n = 1; n <= 150; n++) if (!sungNums[n]) not.push(n);
      h += '<p class="rec-sum">' + (150 - not.length) + ' of the 150 psalms sung from so far.' + (not.length ? ' Not yet: ' + ranges(not) + '.' : '') + '</p>' +
        '<div class="rec-scroll"><table class="rec"><thead><tr><th>Psalm</th><th>Times</th><th>Last sung</th><th>Tunes used</th></tr></thead><tbody>' +
        order.map(function (e) { return '<tr>' + td(e.label) + td(String(e.times)) + td(tinyDate(e.last)) + td(e.tunes.join(', ')) + '</tr>'; }).join('') + '</tbody></table></div>' +
        '<h3 class="rec-h">Every time a psalm was sung</h3>' +
        '<div class="rec-scroll"><table class="rec"><thead><tr><th>Date</th><th>Psalm</th><th>Tune</th></tr></thead><tbody>' +
        rows.sung.map(function (x) { return '<tr>' + td(tinyDate(x.date)) + td(x.ref.replace(/^Psalm /, '')) + td(x.tune) + '</tr>'; }).join('') + '</tbody></table></div>';
    } else {
      var tunes = {}, tl = [];
      rows.sung.forEach(function (x) {
        if (!x.tune) return;
        if (!tunes[x.tune]) { tunes[x.tune] = { name: x.tune, times: 0, last: x.date, with: [] }; tl.push(tunes[x.tune]); }
        var t = tunes[x.tune];
        t.times++; if (x.date > t.last) t.last = x.date;
        var short = x.ref.replace(/^Psalm /, '').replace(/[:\s(].*$/, '');
        if (t.with.indexOf(short) === -1) t.with.push(short);
      });
      tl.sort(function (a, b) { return b.times - a.times || (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1); });
      h += '<p class="rec-sum">' + tl.length + (tl.length === 1 ? ' tune' : ' tunes') + ' used so far.</p>' +
        '<div class="rec-scroll"><table class="rec"><thead><tr><th>Tune</th><th>Times</th><th>Last used</th><th>With psalms</th></tr></thead><tbody>' +
        tl.map(function (t) { return '<tr>' + td(t.name) + td(String(t.times)) + td(tinyDate(t.last)) + td(t.with.join(', ')) + '</tr>'; }).join('') + '</tbody></table></div>';
    }
    if (!TRIAL) {
      h += '<div class="btn-row rec-dl"><button type="button" class="btn btn-line btn-small" data-act="record-csv" data-kind="sermons">Download the sermons as a spreadsheet</button>' +
        '<button type="button" class="btn btn-line btn-small" data-act="record-csv" data-kind="psalms">Download the psalms as a spreadsheet</button></div>';
    }
    return h;
  }
  function renderRecord() {
    $$('#record [data-rtab]').forEach(function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-rtab') === (ui.rtab || 'weeks'))); });
    $('#record-body').innerHTML = recordHTML();
  }
  function openRecord() {
    $('#record').hidden = false;
    document.body.classList.add('record-open');
    recordNote = TRIAL ? 'In this trial the record holds only the weeks saved in this copy. On kingpres.com it is kept on the website, so it is the same on every device.' : 'Checking the website for the latest\u2026';
    renderRecord();
    if (TRIAL) return;
    readRecord().then(function (rem) { siteRecord = rem.weeks; recordNote = ''; renderRecord(); })
      .catch(function (e) { recordNote = 'The record on the website could not be read just now, so this shows only the weeks saved on this device. ' + (e && e.friendly ? e.message : ''); renderRecord(); });
  }
  function csv(rows) {
    return rows.map(function (r) { return r.map(function (c) { c = String(c == null ? '' : c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\r\n') + '\r\n';
  }

  /* The password screen. */
  var appStarted = false;
  var TOKEN_LINK = 'https://github.com/settings/personal-access-tokens/new?name=Bulletin+builder&description=Lets+the+bulletin+builder+post+to+the+church+website&target_name=' + SITE.owner + '&expires_in=none&contents=write';
  function gate(mode, message) {
    var h;
    document.body.classList.add('locked');
    $('#gate').hidden = false;
    $('#gate').setAttribute('data-mode', mode);
    $('#gate-go').hidden = false; $('#gate-go').disabled = false;
    var err = $('#gate-err');
    err.hidden = !message; err.textContent = message || '';
    if (mode === 'wait') {
      $('#gate-title').textContent = 'Bulletin builder';
      $('#gate-body').innerHTML = '<p style="text-align:center">One moment\u2026</p>';
      $('#gate-go').hidden = true; $('#gate-alt').hidden = true;
      return;
    }
    if (mode === 'unlock') {
      $('#gate-title').textContent = 'Bulletin builder';
      h = '<label class="f"><span class="f-l">Password</span><input type="password" id="gate-pw" autocomplete="current-password"></label>';
      $('#gate-go').textContent = 'Open the builder';
      $('#gate-alt').hidden = false;
      $('#gate-alt').textContent = TRIAL ? 'Forgot the password? Set a new one' : 'Forgot the password, or the access token has expired? Set up again';
    } else {
      $('#gate-title').textContent = TRIAL ? 'Set a password' : 'One-time setup';
      if (TRIAL) {
        h = '<p>On kingpres.com the first person to open this page also connects it to the website, once. After that the password alone opens it on any device.</p><p>Choose a password to see how the lock works.</p>';
      } else {
        h = '<p>The builder needs permission to change the church website. This is done once: paste an access token from the church\u2019s GitHub account and choose a password. After that, the password alone opens the builder on any device.</p>' +
          '<ol>' +
          '<li>Sign in to github.com as the church\u2019s account.</li>' +
          '<li><a href="' + TOKEN_LINK + '" target="_blank" rel="noopener">Open GitHub\u2019s new token page</a>. The name and the Contents permission are filled in.</li>' +
          '<li>Under Repository access, choose \u201cOnly select repositories\u201d and pick kingprcwebsite.</li>' +
          '<li>Check the expiration. \u201cNo expiration\u201d saves doing this again.</li>' +
          '<li>Check that Contents says \u201cRead and write\u201d, then choose Generate token and copy it.</li></ol>' +
          '<label class="f"><span class="f-l">Access token from GitHub</span><input type="password" id="gate-token" autocomplete="off" autocapitalize="off" spellcheck="false"></label>';
      }
      h += '<label class="f"><span class="f-l">Choose a password (10 characters or more)</span><input type="password" id="gate-pw" autocomplete="new-password"></label>' +
        '<label class="f"><span class="f-l">Type the password again</span><input type="password" id="gate-pw2" autocomplete="new-password"></label>' +
        (TRIAL ? '' : '<p class="gate-small">The token is locked with your password and kept on the website in that locked form, so choose a password that is hard to guess: not a word, a name or a date.</p>');
      $('#gate-go').textContent = TRIAL ? 'Set the password' : 'Finish setup';
      $('#gate-alt').hidden = !access.rec;
      $('#gate-alt').textContent = 'Back to the password screen';
    }
    $('#gate-body').innerHTML = h;
    var first = $('#gate-body input');
    if (first) { try { first.focus(); } catch (e) {} }
  }
  function gateError(msg) {
    var err = $('#gate-err');
    err.textContent = msg; err.hidden = false;
    $('#gate-go').disabled = false;
  }
  function enter(tok) {
    token = tok;
    $('#gate').hidden = true;
    $('#gate-body').innerHTML = '';
    document.body.classList.remove('locked');
    if (!appStarted) { appStarted = true; start(); } else { renderEditor(); renderPreview(); }
    if (TRIAL) return;
    /* A device set up before the website kept a copy: put the copy there, so its password works everywhere. */
    queued(function () {
      return siteAccess().then(function (rec) { if (rec === null && access.rec) return putAccess(access.rec); });
    }).catch(function () {});
    refreshFromSite();
  }
  function passwordProblem(pw, again) {
    if (pw.length < 10) return 'Choose a password of 10 characters or more.';
    if (pw !== again) return 'The two passwords do not match.';
    return '';
  }
  function onGateSubmit(e) {
    e.preventDefault();
    var mode = $('#gate').getAttribute('data-mode'), pw = ($('#gate-pw') || {}).value || '';
    $('#gate-err').hidden = true;
    if (mode === 'wait') return;
    if (mode === 'unlock') {
      if (!pw) return gateError('Type the password.');
      $('#gate-go').disabled = true;
      return unseal(access.rec, pw).then(function (tok) { keepAccess(access.rec); enter(tok); })
        .catch(function () { gateError('That password is not right.'); });
    }
    var tok = TRIAL ? 'trial' : (($('#gate-token') || {}).value || '').trim();
    if (!tok) return gateError('Paste the access token from GitHub.');
    var bad = passwordProblem(pw, ($('#gate-pw2') || {}).value || '');
    if (bad) return gateError(bad);
    $('#gate-go').disabled = true;
    var check = TRIAL ? Promise.resolve() : gh('GET', API, null, tok).then(function (r) {
      if (r.status === 401) throw new Error('GitHub did not accept that token. Copy it again, or generate a new one.');
      if (r.status !== 200) throw new Error('That token cannot see the kingprcwebsite repository. Check step 3.');
      return r.json().then(function (j) {
        if (j && j.permissions && j.permissions.push === false) throw new Error('That token can read the website but not change it. Contents must say \u201cRead and write\u201d (step 5).');
      });
    }, function () { throw new Error('GitHub could not be reached. Check the connection and try again.'); });
    check.then(function () { return seal(tok, pw); }).then(function (rec) {
      access.rec = rec;
      keepAccess(rec);
      if (TRIAL) return;
      token = tok;
      return putAccess(rec).catch(function (err) {
        token = null;
        throw new Error(err && err.friendly ? err.message : 'The setup could not be saved to the website. Check the connection and try again.');
      });
    }).then(function () { enter(tok); })
      .catch(function (err) { gateError(err && err.message ? err.message : 'That did not work. Try again.'); });
  }
  function changePassword(message) {
    ask('Change the password',
      '<p>The new password replaces the old one' + (TRIAL ? '.' : ' on every device.') + '</p>' +
      '<label class="f"><span class="f-l">New password (10 characters or more)</span><input type="password" id="np1" autocomplete="new-password"></label>' +
      '<label class="f"><span class="f-l">Type it again</span><input type="password" id="np2" autocomplete="new-password"></label>' +
      (message ? '<p class="gate-err">' + esc(message) + '</p>' : ''),
      'Change the password', function (d) {
        var a = $('#np1', d).value, bad = passwordProblem(a, $('#np2', d).value);
        if (bad) return setTimeout(function () { changePassword(bad); }, 0);
        toast('Changing\u2026');
        seal(token || 'trial', a).then(function (rec) {
          if (TRIAL) { access.rec = rec; keepAccess(rec); return; }
          return queued(function () { return putAccess(rec); }).then(function () { access.rec = rec; keepAccess(rec); });
        }).then(function () { toast('The password is changed.'); }).catch(function (e) {
          $('#toast').hidden = true;
          ask('That did not go through', '<p>' + esc(e && e.friendly ? e.message : 'The website could not be reached, so the password is unchanged.') + '</p>', 'OK', null, false);
        });
      });
  }

  /* ---------- Changes ---------- */

  function changed(rerender, focusId) {
    save();
    if (rerender) renderEditor(focusId);
    queuePreview();
  }
  function itemAt(path) { return getPath(path); }

  function onInput(e) {
    var t = e.target, path = t.getAttribute('data-b');
    if (!path || t.type === 'checkbox' || t.type === 'radio' || t.tagName === 'SELECT' || t.type === 'date') return;
    setPath(path, t.value);
    save(); queuePreview();
  }
  function onChange(e) {
    var t = e.target, act = t.getAttribute('data-act'), path = t.getAttribute('data-b');
    if (act === 'psalm') {
      var it = itemAt(t.getAttribute('data-path')), p = PS[t.value];
      it.ps = p ? p.k : '';
      it.from = p ? 1 : 0; it.to = p ? p.f.length : 0;
      if (p && it.tune && !knownTune(it.tune, p.m) && addedTunes(p.m).indexOf(it.tune) === -1) it.tune = '';
      if (!p) it.tune = '';
      ui.otherFor = null;
      return changed(true);
    }
    if (act === 'from' || act === 'to') {
      var it2 = itemAt(t.getAttribute('data-path'));
      it2[act] = parseInt(t.value, 10) || 1;
      if (it2.to < it2.from) it2.to = it2.from;
      return changed(true);
    }
    if (act === 'tune') {
      var it3 = itemAt(t.getAttribute('data-path'));
      if (t.value === '__other') { ui.otherFor = it3.id; return changed(true, t.getAttribute('data-path') + '.tunetext'); }
      ui.otherFor = null; it3.tune = t.value;
      return changed(true);
    }
    if (act === 'tune-text') {
      var it4 = itemAt(t.getAttribute('data-path')), name = t.value.trim().replace(/\s+/g, ' ');
      ui.otherFor = null;
      if (name) {
        it4.tune = name;
        var p4 = PS[it4.ps];
        if (p4 && !knownTune(name, p4.m) && addedTunes(p4.m).indexOf(name) === -1) state.customTunes.push({ n: name, m: p4.m });
      }
      return changed(true);
    }
    if (act === 'add') {
      if (!t.value) return;
      var svc = state.services[+t.getAttribute('data-svc')], item = newItem(t.value);
      svc.items.push(item);
      return changed(true, 'services.' + t.getAttribute('data-svc') + '.items.' + (svc.items.length - 1) + (item.type === 'psalm' ? '.ps' : '.label'));
    }
    if (!path) return;
    if (t.type === 'checkbox') setPath(path, t.checked);
    else if (t.type === 'radio') { if (t.checked) setPath(path, t.value); }
    else if (t.type === 'date') { if (parseDate(t.value)) setPath(path, t.value); }
    else setPath(path, t.value);
    changed(t.hasAttribute('data-re') || t.type === 'date');
  }

  function ask(title, bodyHTML, okLabel, cb, cancelLabel) {
    var d = $('#dlg');
    $('#dlg-title').textContent = title;
    $('#dlg-body').innerHTML = bodyHTML;
    $('#dlg-ok').textContent = okLabel || 'OK';
    $('#dlg-cancel').hidden = cancelLabel === false;
    $('#dlg-cancel').textContent = cancelLabel || 'Cancel';
    d.returnValue = '';
    d.onclose = function () { d.onclose = null; if (d.returnValue === 'ok' && cb) cb(d); };
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  }
  var toastTimer = 0;
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 3200);
  }

  function archiveCurrent() {
    var snap = { date: state.date, services: clone(state.services), announcements: state.announcements };
    state.archive = state.archive.filter(function (w) { return w.date !== state.date; });
    state.archive.push(snap);
    state.archive.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    if (state.archive.length > 120) state.archive = state.archive.slice(-120);
  }
  function startNextWeek(keepAnn) {
    archiveCurrent();
    var finished = state.date;
    var done = localPast(finished);
    queued(function () {   // best effort; anything missed catches up at the next publish
      return syncRecord({}, [finished]).catch(function () {}).then(function () { return done ? syncArchive(clone(done), true) : null; }).catch(function () {}).then(function () { renderEditor(); });
    });
    state.date = addDays(state.date, 7);
    state.services.forEach(function (s) {
      s.items.forEach(function (it) {
        it.id = uid();
        if (it.type === 'psalm') { it.ps = ''; it.from = 0; it.to = 0; it.tune = ''; }
        else if (it.type === 'sermon') { it.title = ''; it.text = ''; it.outline = ''; }
        else if ((PRESETS[it.kind] || {}).weekly) it.detail = '';
      });
    });
    if (!keepAnn) state.announcements = '';
    ui.otherFor = null;
    changed(true);
    $('#editor').scrollTop = 0;
    if (window.scrollTo) window.scrollTo(0, 0);
    toast('Ready for ' + longDate(state.date) + '. Last week is under Past bulletins.');
  }

  function saveFile(name, text, type) {
    var a = document.createElement('a');
    var url = URL.createObjectURL(new Blob([text], { type: type || 'application/json' }));
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 500);
  }

  function onClick(e) {
    var b = e.target.closest('[data-act]');
    if (!b || b.tagName === 'SELECT' || b.tagName === 'INPUT') return;
    var act = b.getAttribute('data-act');
    if (act === 'remove') {
      var svc = state.services[+b.getAttribute('data-svc')];
      svc.items = svc.items.filter(function (it) { return it.id !== b.getAttribute('data-id'); });
      return changed(true);
    }
    if (act === 'svc-on') { state.services[1].on = true; if (!state.services[1].time) state.services[1].time = ''; return changed(true); }
    if (act === 'svc-off') {
      return ask('Remove the second service?', '<p>Its order of worship is kept in case you add it back.</p>', 'Remove it', function () { state.services[1].on = false; changed(true); });
    }
    if (act === 'elder-add') { state.church.session.push({ name: '', role: '', phone: '', email: '' }); return changed(true, 'church.session.' + (state.church.session.length - 1) + '.name'); }
    if (act === 'elder-remove') { state.church.session.splice(+b.getAttribute('data-i'), 1); return changed(true); }
    if (act === 'next-week') {
      var next = longDate(addDays(state.date, 7));
      return ask('Start ' + next + '?',
        '<p>The order of worship stays as it is. The psalms, tunes, readings and sermon are cleared, and this week\u2019s bulletin is kept under Past bulletins.</p>' +
        '<label class="check"><input type="checkbox" id="keep-ann" checked> Keep the announcements</label>',
        'Start next week', function (d) { startNextWeek($('#keep-ann', d).checked); });
    }
    if (act === 'print') {
      if (TRIAL) {
        return ask('Printing is switched off in the trial', '<p>This trial copy runs inside Claude, which does not allow a page to open the print window. On kingpres.com this button opens it, so you can print the booklet or save it as a PDF.</p><p>The sample PDF sent with the trial shows how the printed bulletin comes out.</p>', 'OK', null, false);
      }
      var go = function () { printing = true; renderPreview(); window.print(); };
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(go); else go();
      return;
    }
    if (act === 'publish') {
      if (TRIAL) {
        return ask('Publishing is switched off in the trial', '<p>This trial copy runs inside Claude, which does not let a page reach the church website. On kingpres.com this button posts the cover, the order of worship and the back page to the Bulletin page.</p>', 'OK', null, false);
      }
      return ask('Publish the bulletin for ' + longDate(state.date) + '?',
        '<p>It replaces whatever is on the Bulletin page now, and anyone can read it. It shows on the website within a couple of minutes.</p>',
        'Publish', function () { sending(publishNow, 'Published. It shows on the Bulletin page within a couple of minutes.'); });
    }
    if (act === 'unpublish') {
      if (TRIAL) return ask('Switched off in the trial', '<p>On kingpres.com this takes the bulletin off the Bulletin page.</p>', 'OK', null, false);
      return ask('Unpublish the bulletin?', '<p>The Bulletin page goes back to its plain message until you publish again. The saved copy under Past bulletins stays.</p>', 'Unpublish',
        function () { sending(unpublishNow, 'Unpublished. It leaves the Bulletin page within a couple of minutes.'); });
    }
    if (act === 'password-change') return changePassword();
    if (act === 'past-all') { ui.allPast = true; return renderEditor(); }
    if (act === 'past-view') return viewPast(b.getAttribute('data-date'));
    if (act === 'viewer-close') return closeViewer();
    if (act === 'past-edit') {
      var pd = b.getAttribute('data-date') || viewing;
      if (!pd) return;
      return ask('Open ' + longDate(pd) + ' in the editor?', '<p>You can change it, print it or publish it again. The bulletin you are working on now is kept under Past bulletins first.</p>', 'Open it', function () { editPast(pd); });
    }
    if (act === 'past-delete') {
      var dd = b.getAttribute('data-date');
      return ask('Delete the bulletin for ' + longDate(dd) + '?', '<p>The saved copy is removed' + (TRIAL ? '' : ' from the website and this device') + ' and cannot be brought back.' + (TRIAL ? '' : ' Its sermon and psalms stay in the record.') + '</p>', 'Delete it', function () {
        toast('Deleting\u2026');
        queued(function () { return deletePast(dd); }).then(function () { renderEditor(); toast('Deleted.'); }).catch(function (e) {
          renderEditor(); $('#toast').hidden = true;
          ask('That did not go through', '<p>' + esc(e && e.friendly ? e.message : 'The website could not be reached. Check the connection and try again.') + '</p>', 'OK', null, false);
        });
      });
    }
    if (act === 'record-open') return openRecord();
    if (act === 'record-close') { $('#record').hidden = true; document.body.classList.remove('record-open'); return; }
    if (act === 'record-remove') {
      var rd = b.getAttribute('data-date');
      return ask('Remove ' + longDate(rd) + ' from the record?', '<p>Its sermon, psalms and tunes are taken out of the record' + (TRIAL ? ', and its saved copy is deleted' : ' on the website. Its saved copy under Past bulletins stays') + '. This cannot be undone.</p>', 'Remove it', function () {
        queued(function () { return removeFromRecord(rd); }).then(function () { renderRecord(); toast('Removed from the record.'); }).catch(function (e) {
          renderRecord();
          ask('That did not go through', '<p>' + esc(e && e.friendly ? e.message : 'The website could not be reached. Check the connection and try again.') + '</p>', 'OK', null, false);
        });
      });
    }
    if (act === 'record-csv') {
      var rr = recordRows();
      if (b.getAttribute('data-kind') === 'sermons') {
        saveFile('king-prc-sermons.csv', csv([['Date', 'Service', 'Text', 'Title', 'Preacher']].concat(rr.sermons.map(function (x) { return [x.date, x.service, x.text, x.title, x.preacher]; }))), 'text/csv');
      } else {
        saveFile('king-prc-psalms-sung.csv', csv([['Date', 'Service', 'Psalm', 'Tune']].concat(rr.sung.map(function (x) { return [x.date, x.service, x.ref, x.tune]; }))), 'text/csv');
      }
      return;
    }
    if (act === 'export') {
      saveFile('king-prc-bulletin-backup-' + state.date + '.json', JSON.stringify({ app: 'kingprc-bulletin', v: 1, saved: new Date().toISOString(), state: state }, null, 1));
      return;
    }
    if (act === 'import') { $('#import-file').value = ''; $('#import-file').click(); return; }
    if (act === 'reset') {
      return ask('Clear everything?', '<p>This removes this week\u2019s bulletin, the saved weeks and the church details from this device, and starts again from the standard order. It cannot be undone.</p>', 'Clear everything', function () {
        state = freshState(); ui.otherFor = null; changed(true); toast('Started over.');
      });
    }
  }
  function onImport(e) {
    var f = e.target.files && e.target.files[0];
    if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      var obj = null;
      try { obj = JSON.parse(String(r.result)); } catch (err) { obj = null; }
      if (!obj || obj.app !== 'kingprc-bulletin' || !obj.state) {
        return ask('That file could not be opened', '<p>Choose a backup file saved from this bulletin builder. Its name starts with \u201cking-prc-bulletin-backup\u201d.</p>', 'OK', null, false);
      }
      ask('Open this backup?', '<p>It replaces everything in the builder on this device: this week\u2019s bulletin, the saved weeks and the church details.</p>', 'Replace with the backup', function () {
        state = normalize(obj.state); ui.otherFor = null; changed(true); toast('Backup opened.');
      });
    };
    r.readAsText(f);
  }

  /* ---------- Drag and drop ---------- */

  function commitOrder(list) {
    var svc = state.services[+list.getAttribute('data-svc')], byId = {};
    svc.items.forEach(function (it) { byId[it.id] = it; });
    svc.items = $$('.item', list).map(function (li) { return byId[li.getAttribute('data-id')]; }).filter(Boolean);
  }
  function scroller() {
    var ed = $('#editor');
    return getComputedStyle(ed).overflowY === 'auto' ? ed : null;
  }
  function onPointerDown(e) {
    var grip = e.target.closest('.grip');
    if (!grip || (e.button && e.button !== 0)) return;
    var li = grip.closest('.item'), list = li.parentNode;
    e.preventDefault();
    var rect = li.getBoundingClientRect(), offY = e.clientY - rect.top, lastY = e.clientY;
    var ph = document.createElement('li');
    ph.className = 'item-placeholder';
    ph.style.height = rect.height + 'px';
    list.insertBefore(ph, li);
    li.classList.add('dragging');
    li.style.width = rect.width + 'px';
    li.style.left = rect.left + 'px';
    li.style.top = rect.top + 'px';
    document.body.classList.add('is-dragging');
    var sc = scroller(), raf = 0, done = false;

    function place() {
      li.style.top = (lastY - offY) + 'px';
      var sibs = $$('.item', list).filter(function (x) { return x !== li; }), before = null;
      for (var i = 0; i < sibs.length; i++) {
        var r = sibs[i].getBoundingClientRect();
        if (lastY < r.top + r.height / 2) { before = sibs[i]; break; }
      }
      if (before) { if (ph.nextElementSibling !== before) list.insertBefore(ph, before); }
      else if (list.lastElementChild !== ph) list.appendChild(ph);
    }
    function tick() {
      if (done) return;
      var top = sc ? sc.getBoundingClientRect().top : 104, bottom = sc ? sc.getBoundingClientRect().bottom : window.innerHeight;
      var d = 0;
      if (lastY < top + 60) d = -Math.ceil((top + 60 - lastY) / 5);
      else if (lastY > bottom - 60) d = Math.ceil((lastY - (bottom - 60)) / 5);
      if (d) { if (sc) sc.scrollTop += d; else window.scrollBy(0, d); place(); }
      raf = requestAnimationFrame(tick);
    }
    function move(ev) { lastY = ev.clientY; place(); ev.preventDefault(); }
    function up() {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      list.insertBefore(li, ph);
      ph.remove();
      li.classList.remove('dragging');
      li.style.width = li.style.left = li.style.top = '';
      document.body.classList.remove('is-dragging');
      commitOrder(list);
      changed(true, 'grip-' + li.getAttribute('data-id'));
    }
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    raf = requestAnimationFrame(tick);
  }
  function onKeyDown(e) {
    var grip = e.target.closest && e.target.closest('.grip');
    if (!grip || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    e.preventDefault();
    var li = grip.closest('.item'), list = li.parentNode;
    var svc = state.services[+list.getAttribute('data-svc')], id = li.getAttribute('data-id');
    var i = svc.items.findIndex(function (it) { return it.id === id; }), j = i + (e.key === 'ArrowUp' ? -1 : 1);
    if (i < 0 || j < 0 || j >= svc.items.length) return;
    var tmp = svc.items[i]; svc.items[i] = svc.items[j]; svc.items[j] = tmp;
    changed(true, 'grip-' + id);
  }

  /* ---------- Start ---------- */

  function setTab(tab) {
    $('#work').setAttribute('data-tab', tab);
    $$('.tabs button').forEach(function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-tab') === tab)); });
    if (tab === 'preview') { renderPreview(); window.scrollTo(0, 0); }
  }

  function start() {
    state = load();
    renderEditor();
    renderPreview();
    var ed = $('#editor');
    ed.addEventListener('input', onInput);
    ed.addEventListener('change', onChange);
    ed.addEventListener('pointerdown', onPointerDown);
    ed.addEventListener('keydown', onKeyDown);
    ed.addEventListener('toggle', function (e) {
      var id = e.target.getAttribute && e.target.getAttribute('data-open');
      if (id) ui.open[id] = e.target.open;
    }, true);
    document.addEventListener('click', onClick);
    $('#import-file').addEventListener('change', onImport);
    $$('#record [data-rtab]').forEach(function (b) { b.addEventListener('click', function () { ui.rtab = b.getAttribute('data-rtab'); renderRecord(); }); });
    $$('.tabs button').forEach(function (b) { b.addEventListener('click', function () { setTab(b.getAttribute('data-tab')); }); });
    var wasSmall = SMALL.matches;
    window.addEventListener('resize', function () {
      if (printing) return;
      if (wasSmall !== SMALL.matches) renderPreview(); else updateScale();
      wasSmall = SMALL.matches;
    });
    var donePrinting = function () { if (printing) { printing = false; renderPreview(); } };
    window.addEventListener('beforeprint', function () { printing = true; renderPreview(); });
    window.addEventListener('afterprint', donePrinting);
    window.addEventListener('resize', function () { if (!$('#viewer').hidden) sizeViewer(); });
    window.addEventListener('focus', function () { setTimeout(donePrinting, 400); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fitPanels(); });
    $$('#sheets img').forEach(function (im) { if (!im.complete) im.addEventListener('load', function () { fitPanels(); }, { once: true }); });
  }

  function boot() {
    $('#gate-form').addEventListener('submit', onGateSubmit);
    $('#gate-alt').addEventListener('click', function () {
      if ($('#gate').getAttribute('data-mode') === 'unlock') gate('setup'); else gate('unlock');
    });
    if (!(window.crypto && crypto.subtle)) {
      $('#gate').hidden = false;
      $('#gate-title').textContent = 'Bulletin builder';
      $('#gate-body').innerHTML = '<p>This browser cannot lock the page with a password. Open it in a current browser at an address that starts with https.</p>';
      $('#gate-go').hidden = true;
      return;
    }
    gate('wait');
    siteAccess().then(function (rec) {
      access.rec = rec || localAccess();
      gate(access.rec ? 'unlock' : 'setup');
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
