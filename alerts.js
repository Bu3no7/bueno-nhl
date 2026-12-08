/* Bueno Sports — Notifications settings (alerts.html).
 *
 * Owns the push subscription: asks permission, subscribes with the VAPID
 * public key (public by design), and saves the user's alert prefs to the
 * subscribe function. Prefs are also kept in localStorage so the page
 * renders instantly on the next visit.
 */

(function () {
  'use strict';

  // VAPID public key — public by design, safe to ship in the page.
  var VAPID_PUBLIC_KEY =
    'BAe1lZ1IaxPzhZpO2MtbLn6CYvE_6xmbq-0yxl9-9kjdG5XSYj2B3T9g4FMT7UYAbGXUwrEetbIC1pbam3Zslxo';
  var SUBSCRIBE_URL = '/.netlify/functions/subscribe';
  var PREFS_KEY = 'bueno_alert_prefs';
  var UNREAD_KEY = 'bueno_alerts_unread';

  /* ---------------- team data: real logo + full name, no abbreviations.
     NHL/NFL logos: ESPN CDN (verified 200 for every code below).
     MLS logos: ESPN CDN numeric team ids (from ESPN's teams API). */
  function nhlLogo(abbr) {
    return 'https://a.espncdn.com/i/teamlogos/nhl/500/' + abbr + '.png';
  }
  function nflLogo(abbr) {
    return 'https://a.espncdn.com/i/teamlogos/nfl/500/' + abbr + '.png';
  }
  function mlsLogo(id) {
    return 'https://a.espncdn.com/i/teamlogos/soccer/500/' + id + '.png';
  }

  var NHL_TEAMS = [
    ['ana', 'Anaheim Ducks'], ['bos', 'Boston Bruins'],
    ['buf', 'Buffalo Sabres'], ['car', 'Carolina Hurricanes'],
    ['cgy', 'Calgary Flames'], ['chi', 'Chicago Blackhawks'],
    ['cbj', 'Columbus Blue Jackets'], ['col', 'Colorado Avalanche'],
    ['dal', 'Dallas Stars'], ['det', 'Detroit Red Wings'],
    ['edm', 'Edmonton Oilers'], ['fla', 'Florida Panthers'],
    ['la', 'Los Angeles Kings'], ['min', 'Minnesota Wild'],
    ['mtl', 'Montreal Canadiens'], ['njd', 'New Jersey Devils'],
    ['nsh', 'Nashville Predators'], ['nyi', 'New York Islanders'],
    ['nyr', 'New York Rangers'], ['ott', 'Ottawa Senators'],
    ['phi', 'Philadelphia Flyers'], ['pit', 'Pittsburgh Penguins'],
    ['sj', 'San Jose Sharks'], ['sea', 'Seattle Kraken'],
    ['stl', 'St. Louis Blues'], ['tb', 'Tampa Bay Lightning'],
    ['tor', 'Toronto Maple Leafs'], ['uta', 'Utah Mammoth'],
    ['van', 'Vancouver Canucks'],
    ['vgk', 'Vegas Golden Knights'], ['wpg', 'Winnipeg Jets'],
    ['wsh', 'Washington Capitals'],
  ].map(function (t) {
    return { key: t[0], name: t[1], logo: nhlLogo(t[0]) };
  });

  var NFL_TEAMS = [
    ['ari', 'Arizona Cardinals'], ['atl', 'Atlanta Falcons'],
    ['bal', 'Baltimore Ravens'], ['buf', 'Buffalo Bills'],
    ['car', 'Carolina Panthers'], ['chi', 'Chicago Bears'],
    ['cin', 'Cincinnati Bengals'], ['cle', 'Cleveland Browns'],
    ['dal', 'Dallas Cowboys'], ['den', 'Denver Broncos'],
    ['det', 'Detroit Lions'], ['gb', 'Green Bay Packers'],
    ['hou', 'Houston Texans'], ['ind', 'Indianapolis Colts'],
    ['jax', 'Jacksonville Jaguars'], ['kc', 'Kansas City Chiefs'],
    ['lv', 'Las Vegas Raiders'], ['lac', 'Los Angeles Chargers'],
    ['lar', 'Los Angeles Rams'], ['mia', 'Miami Dolphins'],
    ['min', 'Minnesota Vikings'], ['ne', 'New England Patriots'],
    ['no', 'New Orleans Saints'], ['nyg', 'New York Giants'],
    ['nyj', 'New York Jets'], ['phi', 'Philadelphia Eagles'],
    ['pit', 'Pittsburgh Steelers'], ['sf', 'San Francisco 49ers'],
    ['sea', 'Seattle Seahawks'], ['tb', 'Tampa Bay Buccaneers'],
    ['ten', 'Tennessee Titans'], ['wsh', 'Washington Commanders'],
  ].map(function (t) {
    return { key: t[0], name: t[1], logo: nflLogo(t[0]) };
  });

  var MLS_TEAMS = [
    ['18418', 'Atlanta United FC'], ['20906', 'Austin FC'],
    ['9720', 'CF Montréal'], ['21300', 'Charlotte FC'],
    ['182', 'Chicago Fire FC'], ['184', 'Colorado Rapids'],
    ['183', 'Columbus Crew'], ['193', 'D.C. United'],
    ['18267', 'FC Cincinnati'], ['185', 'FC Dallas'],
    ['6077', 'Houston Dynamo FC'], ['20232', 'Inter Miami CF'],
    ['187', 'LA Galaxy'], ['18966', 'LAFC'],
    ['17362', 'Minnesota United FC'], ['18986', 'Nashville SC'],
    ['189', 'New England Revolution'], ['17606', 'New York City FC'],
    ['12011', 'Orlando City SC'], ['10739', 'Philadelphia Union'],
    ['9723', 'Portland Timbers'], ['4771', 'Real Salt Lake'],
    ['190', 'Red Bull New York'], ['22529', 'San Diego FC'],
    ['191', 'San Jose Earthquakes'], ['9726', 'Seattle Sounders FC'],
    ['186', 'Sporting Kansas City'], ['21812', 'St. Louis CITY SC'],
    ['7318', 'Toronto FC'], ['9727', 'Vancouver Whitecaps'],
  ].map(function (t) {
    return { key: t[0], name: t[1], logo: mlsLogo(t[0]) };
  });

  /* ---------------- prefs: defaults match the approved mock. */
  var DEFAULT_PREFS = {
    enabled: true,
    nhl: 'card', // 'card' | 'all' | 'team'
    nhlTeam: { key: 'col', name: 'Colorado Avalanche' },
    nfl: 'card',
    nflTeam: { key: 'kc', name: 'Kansas City Chiefs' },
    nbaFirstBasket: true,
    nbaFinals: false,
    soccerTeamGoals: true,
    soccerTeam: { key: '18966', name: 'LAFC' },
    boardReady: true,
    recapReady: true,
    quietHours: true,
    quietStart: '23:00',
    quietEnd: '07:00',
  };

  function loadPrefs() {
    try {
      var raw = localStorage.getItem(PREFS_KEY);
      if (!raw) return JSON.parse(JSON.stringify(DEFAULT_PREFS));
      var saved = JSON.parse(raw);
      var prefs = JSON.parse(JSON.stringify(DEFAULT_PREFS));
      Object.keys(saved).forEach(function (k) {
        prefs[k] = saved[k];
      });
      return prefs;
    } catch (e) {
      return JSON.parse(JSON.stringify(DEFAULT_PREFS));
    }
  }

  function savePrefsLocal(prefs) {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch (e) {}
  }

  var prefs = loadPrefs();
  var subscription = null; // PushSubscription, once we have one
  var saving = false;

  /* ---------------- dom helpers */
  function $(id) {
    return document.getElementById(id);
  }
  function showToast(msg) {
    var toast = $('toast');
    if (!toast) return;
    if (msg) toast.querySelector('.toast-text').textContent = msg;
    toast.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(function () {
      toast.classList.remove('show');
    }, 1800);
  }
  function showStatus(msg, isError) {
    var el = $('permNote');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    el.classList.toggle('error', !!isError);
  }

  function urlBase64ToUint8Array(base64String) {
    var padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    var base64 = (base64String + padding)
      .replace(/-/g, '+')
      .replace(/_/g, '/');
    var rawData = window.atob(base64);
    var outputArray = new Uint8Array(rawData.length);
    for (var i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }

  /* ---------------- server sync */
  function pushPrefsToServer() {
    if (!subscription) return Promise.resolve(false);
    if (saving) return Promise.resolve(false);
    saving = true;
    return fetch(SUBSCRIBE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subscription: subscription, prefs: prefs }),
    })
      .then(function (resp) {
        saving = false;
        if (!resp.ok) throw new Error('save failed: ' + resp.status);
        return true;
      })
      .catch(function (err) {
        saving = false;
        showStatus(
          'Preferences saved on this phone, but the server did not take them (' +
            err.message +
            '). They will retry next time you open this page.',
          true
        );
        return false;
      });
  }

  function applyPrefs() {
    savePrefsLocal(prefs);
    return pushPrefsToServer().then(function () {
      showToast();
    });
  }

  /* ---------------- subscription */
  function supported() {
    return (
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window
    );
  }

  function ensureSubscription() {
    if (!supported()) {
      showStatus(
        'This browser cannot do push notifications. On iPhone, add Bueno to your Home Screen first (Share → Add to Home Screen), then open it from there.',
        true
      );
      return Promise.resolve(false);
    }
    return navigator.serviceWorker
      .register('/sw.js')
      .then(function (reg) {
        return reg.pushManager.getSubscription().then(function (sub) {
          if (sub) {
            subscription = sub.toJSON();
            return true;
          }
          return Notification.requestPermission().then(function (perm) {
            if (perm !== 'granted') {
              showStatus(
                'Notifications are blocked for Bueno in this browser. Turn them on in your browser or system settings, then come back and flip the switch again.',
                true
              );
              return false;
            }
            return reg.pushManager
              .subscribe({
                userVisibleOnly: true,
                applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
              })
              .then(function (newSub) {
                subscription = newSub.toJSON();
                return true;
              });
          });
        });
      })
      .catch(function (err) {
        showStatus(
          'Could not turn on push (' + err.message + '). Try again from the installed app.',
          true
        );
        return false;
      });
  }

  /* ---------------- team picker sheet */
  var pickerContext = null; // { list, key, onPick }
  function openPicker(list, currentKey, title, onPick) {
    pickerContext = { list: list, onPick: onPick };
    $('pickerTitle').textContent = title;
    $('pickerSearch').value = '';
    renderPickerList('');
    $('pickerSheet').hidden = false;
    document.body.classList.add('no-scroll');
  }
  function closePicker() {
    $('pickerSheet').hidden = true;
    document.body.classList.remove('no-scroll');
    pickerContext = null;
  }
  function renderPickerList(query) {
    var q = (query || '').toLowerCase();
    var list = $('pickerList');
    list.innerHTML = '';
    pickerContext.list
      .filter(function (t) {
        return !q || t.name.toLowerCase().indexOf(q) !== -1;
      })
      .forEach(function (t) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'al-picker-item';
        var img = document.createElement('img');
        img.src = t.logo;
        img.alt = t.name + ' logo';
        img.loading = 'lazy';
        var span = document.createElement('span');
        span.textContent = t.name;
        btn.appendChild(img);
        btn.appendChild(span);
        btn.addEventListener('click', function () {
          pickerContext.onPick(t);
          closePicker();
        });
        list.appendChild(btn);
      });
    if (!list.children.length) {
      var empty = document.createElement('p');
      empty.className = 'al-picker-empty';
      empty.textContent = 'No team matches that.';
      list.appendChild(empty);
    }
  }

  function setTeamRow(pickerId, logoId, nameId, team) {
    var logo = $(logoId);
    var name = $(nameId);
    if (logo) {
      logo.src = team.logo;
      logo.alt = team.name + ' logo';
    }
    if (name) name.textContent = team.name;
    var picker = $(pickerId);
    if (picker) picker.setAttribute('data-team-key', team.key);
  }

  /* ---------------- wire up the page */
  function setMaster(on) {
    var sw = $('masterSwitch');
    var dot = $('liveDot');
    sw.classList.toggle('on', on);
    sw.setAttribute('aria-checked', String(on));
    dot.classList.toggle('off', !on);
    $('phone').classList.toggle('al-sections-off', !on);
  }

  function paint() {
    setMaster(!!prefs.enabled);
    // radio groups
    ['nhl', 'nfl'].forEach(function (group) {
      document
        .querySelectorAll('.al-choice[data-group="' + group + '"]')
        .forEach(function (choice) {
          choice.classList.toggle(
            'selected',
            choice.getAttribute('data-value') === prefs[group]
          );
        });
    });
    // toggles
    [
      ['nbaFirstBasket', 'tglFirstBasket'],
      ['nbaFinals', 'tglFinals'],
      ['soccerTeamGoals', 'tglSoccer'],
      ['boardReady', 'tglBoard'],
      ['recapReady', 'tglRecap'],
      ['quietHours', 'tglQuiet'],
    ].forEach(function (pair) {
      var el = $(pair[1]);
      if (!el) return;
      el.classList.toggle('on', !!prefs[pair[0]]);
      el.setAttribute('aria-checked', String(!!prefs[pair[0]]));
    });
    // teams
    setTeamRow('nhlPicker', 'nhlLogo', 'nhlTeamName', prefs.nhlTeam);
    setTeamRow('nflPicker', 'nflLogo', 'nflTeamName', prefs.nflTeam);
    setTeamRow('socPicker', 'socLogo', 'socTeamName', prefs.soccerTeam);
    // quiet hours chip
    var chip = $('hoursChip');
    if (chip) {
      chip.textContent = prefs.quietHours
        ? fmtHour(prefs.quietStart) + ' – ' + fmtHour(prefs.quietEnd)
        : 'Off';
    }
  }

  function fmtHour(hhmm) {
    var parts = String(hhmm).split(':');
    var h = parseInt(parts[0], 10);
    var m = parts[1] || '00';
    var ampm = h >= 12 ? 'PM' : 'AM';
    var h12 = h % 12 === 0 ? 12 : h % 12;
    return h12 + ':' + m + ' ' + ampm;
  }

  var HOUR_WINDOWS = [
    ['23:00', '07:00'],
    ['22:00', '06:00'],
    ['00:00', '08:00'],
  ];

  function init() {
    // Clear the unread count: opening settings means the bell was seen.
    try {
      localStorage.setItem(UNREAD_KEY, '0');
    } catch (e) {}

    paint();

    // Master toggle
    $('masterRow').addEventListener('click', function () {
      var turningOn = !prefs.enabled;
      if (turningOn) {
        ensureSubscription().then(function (ok) {
          if (!ok) return; // permission failed; leave master off
          prefs.enabled = true;
          applyPrefs();
        });
      } else {
        prefs.enabled = false;
        applyPrefs();
      }
    });

    // Generic on/off rows
    document.querySelectorAll('[data-toggle]').forEach(function (row) {
      row.addEventListener('click', function () {
        var key = row.getAttribute('data-toggle');
        prefs[key] = !prefs[key];
        paint();
        applyPrefs();
      });
    });

    // Radio groups
    document.querySelectorAll('.al-choice').forEach(function (choice) {
      choice.addEventListener('click', function () {
        prefs[choice.getAttribute('data-group')] =
          choice.getAttribute('data-value');
        paint();
        applyPrefs();
      });
    });

    // Team pickers — full list, real logo + full name
    $('nhlPicker').addEventListener('click', function () {
      openPicker(NHL_TEAMS, prefs.nhlTeam.key, 'Pick your NHL team', function (t) {
        prefs.nhlTeam = { key: t.key, name: t.name };
        paint();
        applyPrefs();
      });
    });
    $('nflPicker').addEventListener('click', function () {
      openPicker(NFL_TEAMS, prefs.nflTeam.key, 'Pick your NFL team', function (t) {
        prefs.nflTeam = { key: t.key, name: t.name };
        paint();
        applyPrefs();
      });
    });
    $('socPicker').addEventListener('click', function () {
      openPicker(MLS_TEAMS, prefs.soccerTeam.key, 'Pick your club', function (t) {
        prefs.soccerTeam = { key: t.key, name: t.name };
        paint();
        applyPrefs();
      });
    });

    // Picker sheet
    $('pickerClose').addEventListener('click', closePicker);
    $('pickerSheet').addEventListener('click', function (e) {
      if (e.target === $('pickerSheet')) closePicker();
    });
    $('pickerSearch').addEventListener('input', function (e) {
      renderPickerList(e.target.value);
    });

    // Quiet hours window cycles 11PM–7AM → 10PM–6AM → 12AM–8AM → Off
    $('hoursRow').addEventListener('click', function () {
      if (!prefs.quietHours) {
        prefs.quietHours = true;
        prefs.quietStart = HOUR_WINDOWS[0][0];
        prefs.quietEnd = HOUR_WINDOWS[0][1];
      } else {
        var idx = -1;
        HOUR_WINDOWS.forEach(function (w, i) {
          if (w[0] === prefs.quietStart && w[1] === prefs.quietEnd) idx = i;
        });
        if (idx === HOUR_WINDOWS.length - 1) {
          prefs.quietHours = false;
        } else {
          prefs.quietStart = HOUR_WINDOWS[idx + 1][0];
          prefs.quietEnd = HOUR_WINDOWS[idx + 1][1];
        }
      }
      paint();
      applyPrefs();
    });

    // If we already have a subscription, sync prefs to the server on load
    // (covers the case where localStorage was edited or the save failed).
    if (supported()) {
      navigator.serviceWorker
        .register('/sw.js')
        .then(function (reg) {
          return reg.pushManager.getSubscription();
        })
        .then(function (sub) {
          if (sub) {
            subscription = sub.toJSON();
            pushPrefsToServer();
          }
        })
        .catch(function () {});
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
