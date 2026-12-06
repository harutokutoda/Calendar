/* Little Calendar — plain JavaScript, no libraries.
   Events live in localStorage, so nothing leaves the device. */
(function () {
  'use strict';

  var COLORS = [
    { value: '#c8553d', name: 'Tomato' },
    { value: '#2f7d6d', name: 'Pine' },
    { value: '#d98a1c', name: 'Honey' },
    { value: '#3f6fb5', name: 'Denim' },
    { value: '#8a4f9e', name: 'Plum' }
  ];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var PLACEHOLDERS = ['Call a friend', 'Finish the project', 'Water the plants', 'Study session', 'Birthday dinner', 'Go for a walk'];

  /* ---------- storage (always wrapped: it can be blocked) ---------- */
  function load(key, fallback) {
    try {
      var v = localStorage.getItem(key);
      return v ? JSON.parse(v) : fallback;
    } catch (e) { return fallback; }
  }
  function save(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* ignore */ }
  }

  /* ---------- helpers ---------- */
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function key(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseKey(k) { var p = k.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function $(id) { return document.getElementById(id); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

  var colorValues = COLORS.map(function (c) { return c.value; });

  var now = new Date();
  var state = {
    view: new Date(now.getFullYear(), now.getMonth(), 1),
    selected: key(now),
    events: load('cal_events', []),
    weekStart: load('cal_weekstart', 0),
    theme: load('cal_theme', null),
    name: load('cal_name', '')
  };

  // Older versions used a different palette: map unknown colours onto the new one.
  state.events = state.events.filter(function (e) { return e && typeof e.title === 'string' && e.date; })
    .map(function (e) {
      if (colorValues.indexOf(e.color) === -1) e.color = COLORS[0].value;
      return e;
    });

  function eventsOn(k) {
    return state.events
      .filter(function (e) { return e.date === k; })
      .sort(function (a, b) { return (a.time || '').localeCompare(b.time || ''); });
  }

  function persist() { save('cal_events', state.events); }

  /* ---------- greeting ---------- */
  function renderHello() {
    var d = new Date();
    var h = d.getHours();
    var part = h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : h < 21 ? 'Good evening' : 'Good night';
    $('helloDate').textContent = d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
    $('greeting').textContent = part + (state.name ? ',' : '.');
    var nameBtn = $('nameBtn');
    nameBtn.textContent = state.name ? state.name + '.' : '';
    nameBtn.title = 'Change the name I use';

    var today = eventsOn(key(d)).length;
    var upcoming = state.events.filter(function (e) { return e.date > key(d); }).length;
    var line;
    if (today) {
      line = 'You have ' + plural(today, 'thing', 'things') + ' on today. You\'ve got this.';
    } else if (upcoming) {
      line = 'Nothing today, but ' + plural(upcoming, 'plan is', 'plans are') + ' coming up.';
    } else {
      line = 'A clear page. Tap any day to write something on it.';
    }
    $('helloSub').textContent = line;
  }

  /* Let people tell the page their name (shown as a small dashed link) */
  function askName() {
    var typed = window.prompt('What should I call you?', state.name || '');
    if (typed === null) return;
    state.name = typed.trim().slice(0, 24);
    save('cal_name', state.name);
    renderHello();
  }

  /* ---------- rendering ---------- */
  function renderWeekdays() {
    var html = '';
    for (var i = 0; i < 7; i++) html += '<div>' + DAYS[(i + state.weekStart) % 7] + '</div>';
    $('weekdays').innerHTML = html;
    $('weekstart').textContent = 'Week starts: ' + DAYS[state.weekStart];
  }

  function renderGrid() {
    var y = state.view.getFullYear();
    var m = state.view.getMonth();
    $('title').textContent = MONTHS[m] + ' ' + y;

    var offset = (new Date(y, m, 1).getDay() - state.weekStart + 7) % 7;
    var start = new Date(y, m, 1 - offset);
    var todayKey = key(new Date());
    var grid = $('grid');
    grid.innerHTML = '';

    for (var i = 0; i < 42; i++) {
      var d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      var k = key(d);
      var evs = eventsOn(k);

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'day' + (d.getMonth() !== m ? ' other' : '') +
        (k === todayKey ? ' today' : '') + (k === state.selected ? ' selected' : '');
      btn.setAttribute('aria-label', d.toDateString() + (evs.length ? ', ' + plural(evs.length, 'event', 'events') : ''));
      if (k === state.selected) btn.setAttribute('aria-current', 'date');

      var num = document.createElement('span');
      num.className = 'num';
      num.textContent = d.getDate();
      btn.appendChild(num);

      evs.slice(0, 2).forEach(function (e) {
        var chip = document.createElement('span');
        chip.className = 'chip';
        chip.style.background = e.color;
        chip.textContent = e.title;
        btn.appendChild(chip);
      });
      if (evs.length > 2) {
        var more = document.createElement('span');
        more.className = 'more';
        more.textContent = '+' + (evs.length - 2) + ' more';
        btn.appendChild(more);
      }
      if (evs.length) {
        var dots = document.createElement('span');
        dots.className = 'dots';
        evs.slice(0, 4).forEach(function (e) {
          var dot = document.createElement('span');
          dot.className = 'dot';
          dot.style.background = e.color;
          dots.appendChild(dot);
        });
        btn.appendChild(dots);
      }

      btn.addEventListener('click', onDayClick.bind(null, k, d));
      grid.appendChild(btn);
    }
  }

  function onDayClick(k, d) {
    state.selected = k;
    if (d.getMonth() !== state.view.getMonth()) {
      state.view = new Date(d.getFullYear(), d.getMonth(), 1);
    }
    render();
  }

  function renderPanel() {
    var d = parseKey(state.selected);
    var isToday = state.selected === key(new Date());
    $('selTitle').textContent = isToday ? 'Today' : d.toLocaleDateString(undefined, { weekday: 'long' });
    var evs = eventsOn(state.selected);
    var dateText = d.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });
    $('selSub').textContent = dateText + ' · ' + (evs.length ? plural(evs.length, 'plan', 'plans') : 'free as a bird');

    var list = $('eventList');
    list.innerHTML = '';
    if (!evs.length) {
      var li = document.createElement('li');
      li.className = 'empty';
      li.textContent = 'Nothing here yet. A blank day is a good day too.';
      list.appendChild(li);
    }
    evs.forEach(function (e) {
      var item = document.createElement('li');
      item.className = 'event';
      item.style.borderLeftColor = e.color;

      var info = document.createElement('div');
      info.className = 'info';
      var t = document.createElement('div');
      t.className = 'title';
      t.textContent = e.title;
      var tm = document.createElement('div');
      tm.className = 'time';
      tm.textContent = e.time ? formatTime(e.time) : 'All day';
      info.appendChild(t);
      info.appendChild(tm);

      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'del';
      del.innerHTML = '&times;';
      del.setAttribute('aria-label', 'Delete ' + e.title);
      del.addEventListener('click', function () { removeEvent(e); });

      item.appendChild(info);
      item.appendChild(del);
      list.appendChild(item);
    });
  }

  function formatTime(t) {
    var p = t.split(':');
    var h = +p[0];
    var suffix = h >= 12 ? 'PM' : 'AM';
    return ((h + 11) % 12 + 1) + ':' + p[1] + ' ' + suffix;
  }

  function render() {
    renderWeekdays();
    renderGrid();
    renderPanel();
    renderHello();
  }

  /* ---------- toast with undo ---------- */
  var toastTimer = null;
  function toast(message, actionLabel, action) {
    var el = $('toast');
    el.innerHTML = '';
    var span = document.createElement('span');
    span.textContent = message;
    el.appendChild(span);
    if (actionLabel && action) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = actionLabel;
      b.addEventListener('click', function () { action(); hideToast(); });
      el.appendChild(b);
    }
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, 5000);
  }
  function hideToast() { $('toast').hidden = true; }

  /* ---------- events ---------- */
  function removeEvent(e) {
    var index = state.events.indexOf(e);
    if (index === -1) return;
    state.events.splice(index, 1);
    persist();
    render();
    toast('Removed "' + e.title + '".', 'Undo', function () {
      state.events.push(e);
      persist();
      render();
    });
  }

  // colour swatches
  var colorsEl = $('colors');
  COLORS.forEach(function (c, i) {
    var label = document.createElement('label');
    var input = document.createElement('input');
    input.type = 'radio';
    input.name = 'color';
    input.value = c.value;
    input.checked = i === 0;
    input.setAttribute('aria-label', c.name);
    var swatch = document.createElement('span');
    swatch.className = 'swatch';
    swatch.style.background = c.value;
    swatch.title = c.name;
    label.appendChild(input);
    label.appendChild(swatch);
    colorsEl.appendChild(label);
  });

  $('evTitle').placeholder = 'e.g. ' + PLACEHOLDERS[Math.floor(Math.random() * PLACEHOLDERS.length)];

  $('form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var title = $('evTitle').value.trim();
    if (!title) return;
    state.events.push({
      id: uid(),
      date: state.selected,
      title: title,
      time: $('evTime').value,
      color: document.querySelector('input[name="color"]:checked').value
    });
    persist();
    $('evTitle').value = '';
    $('evTime').value = '';
    $('evTitle').placeholder = 'e.g. ' + PLACEHOLDERS[Math.floor(Math.random() * PLACEHOLDERS.length)];
    render();
    toast('Added "' + title + '". Nice.');
  });

  /* ---------- navigation ---------- */
  $('prev').addEventListener('click', function () {
    state.view = new Date(state.view.getFullYear(), state.view.getMonth() - 1, 1);
    render();
  });
  $('next').addEventListener('click', function () {
    state.view = new Date(state.view.getFullYear(), state.view.getMonth() + 1, 1);
    render();
  });
  $('today').addEventListener('click', function () {
    var n = new Date();
    state.view = new Date(n.getFullYear(), n.getMonth(), 1);
    state.selected = key(n);
    render();
  });
  $('weekstart').addEventListener('click', function () {
    state.weekStart = state.weekStart === 0 ? 1 : 0;
    save('cal_weekstart', state.weekStart);
    render();
  });
  $('nameBtn').addEventListener('click', askName);

  document.addEventListener('keydown', function (e) {
    var tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowLeft') $('prev').click();
    if (e.key === 'ArrowRight') $('next').click();
  });

  /* ---------- theme ---------- */
  function applyTheme() {
    var t = state.theme;
    if (!t) t = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', t);
    $('theme').textContent = t === 'dark' ? 'Day mode' : 'Night mode';
  }
  $('theme').addEventListener('click', function () {
    var cur = document.documentElement.getAttribute('data-theme');
    state.theme = cur === 'dark' ? 'light' : 'dark';
    save('cal_theme', state.theme);
    applyTheme();
  });

  /* ---------- backup / restore ---------- */
  function say(msg) { $('ioMsg').textContent = msg; }

  function download(filename, text, type) {
    var blob = new Blob([text], { type: type });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  $('export').addEventListener('click', function () {
    var data = { app: 'little-calendar', version: 1, exported: new Date().toISOString(), events: state.events };
    download('calendar-backup-' + key(new Date()) + '.json', JSON.stringify(data, null, 2), 'application/json');
    say('Backed up ' + plural(state.events.length, 'event', 'events') + '. Keep that file somewhere safe.');
  });

  // .ics (iCalendar) export
  function icsEscape(s) {
    return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  }
  function icsFold(line) {
    var out = [];
    while (line.length > 75) { out.push(line.slice(0, 75)); line = ' ' + line.slice(75); }
    out.push(line);
    return out.join('\r\n');
  }
  function icsDate(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function icsDateTime(d) { return icsDate(d) + 'T' + pad(d.getHours()) + pad(d.getMinutes()) + '00'; }

  $('exportIcs').addEventListener('click', function () {
    var stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Little Calendar//EN', 'CALSCALE:GREGORIAN'];
    state.events.forEach(function (e) {
      var day = parseKey(e.date);
      lines.push('BEGIN:VEVENT');
      lines.push('UID:' + e.id + '@littlecalendar');
      lines.push('DTSTAMP:' + stamp);
      if (e.time) {
        var p = e.time.split(':');
        var s = new Date(day.getFullYear(), day.getMonth(), day.getDate(), +p[0], +p[1]);
        var en = new Date(s.getTime() + 60 * 60 * 1000);
        lines.push('DTSTART:' + icsDateTime(s));
        lines.push('DTEND:' + icsDateTime(en));
      } else {
        var next = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
        lines.push('DTSTART;VALUE=DATE:' + icsDate(day));
        lines.push('DTEND;VALUE=DATE:' + icsDate(next));
      }
      lines.push('SUMMARY:' + icsEscape(e.title));
      lines.push('END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    download('calendar-' + key(new Date()) + '.ics', lines.map(icsFold).join('\r\n') + '\r\n', 'text/calendar;charset=utf-8');
    say('Saved ' + plural(state.events.length, 'event', 'events') + ' as .ics. Open the file to add them to your phone calendar.');
  });

  $('import').addEventListener('click', function () { $('importFile').click(); });

  $('importFile').addEventListener('change', function (ev) {
    var file = ev.target.files[0];
    ev.target.value = '';
    if (!file) return;
    var reader = new FileReader();
    reader.onerror = function () { say('Hmm, I couldn\'t read that file.'); };
    reader.onload = function () {
      var parsed;
      try { parsed = JSON.parse(reader.result); } catch (e) { say('That doesn\'t look like a backup file (it isn\'t valid JSON).'); return; }
      var list = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.events) ? parsed.events : null);
      if (!list) { say('I couldn\'t find any events in that file.'); return; }

      var added = 0;
      var skipped = 0;
      list.forEach(function (e) {
        if (!e || typeof e.title !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(e.date || '')) { skipped++; return; }
        var title = e.title.trim().slice(0, 80);
        var time = /^\d{2}:\d{2}$/.test(e.time || '') ? e.time : '';
        var color = colorValues.indexOf(e.color) !== -1 ? e.color : COLORS[0].value;
        if (!title) { skipped++; return; }
        var dup = state.events.some(function (x) { return x.date === e.date && x.title === title && x.time === time; });
        if (dup) { skipped++; return; }
        state.events.push({ id: uid(), date: e.date, title: title, time: time, color: color });
        added++;
      });
      persist();
      render();
      say('Welcome back! Restored ' + plural(added, 'event', 'events') +
        (skipped ? ' (' + skipped + ' skipped: duplicates or unreadable).' : '.'));
    };
    reader.readAsText(file);
  });

  /* ---------- go ---------- */
  applyTheme();
  render();
})();
