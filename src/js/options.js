'use strict';

/*global load_settings, parseZonelist, initUI, globals, Intl */

// Saves options to chrome.storage
function save_settings() {
  globals.settings.zonelist = document.getElementById('zonelist').value;
  chrome.storage.local.set(globals.settings, function() {
    // Update status to let user know options were saved.
    var status = document.getElementById('status');
    status.textContent = 'Options saved.';
    setTimeout(function() {
        status.textContent = '';
      }, 750);
  });
}

// Restores select box and checkbox state using the preferences
// stored in chrome.storage.
function restore_settings() {
  load_settings(function(settings) {
    globals.settings = settings
    document.getElementById('zonelist').value = settings.zonelist;
    document.getElementById('weekday').selectedIndex = settings.week_start_day;
    update_zones();
  });
}

function update_zones() {
  var zonelist = document.getElementById('zonelist').value;
  globals.zones = parseZonelist(zonelist);

  var status = document.getElementById('status');
  initUI();
  var badZone;
  for (var i in globals.zones) {
    var z = globals.zones[i];
    if (z.isBad) {
      badZone = z;
      break;
    }
  }

  var saveButton = document.getElementById('save');
  status.textContent = '';
  status.className = '';
  saveButton.disabled = !!badZone;
  var cannotSort = !!badZone || sortable_zones().length < 2;
  document.getElementById('east-west').disabled = cannotSort;
  document.getElementById('west-east').disabled = cannotSort;
  if (badZone) {
    status.className = 'status-error';
    status.textContent = 'Can\'t parse "' + badZone.raw + '"';
    status.title = badZone.parseError.message;
  }
}

function sortable_zones() {
  // Ignore empty entries such as the one after a trailing comma.
  return globals.zones.filter(function(zone) {
    return zone.raw.trim();
  });
}

function sort_zones(direction) {
  // At one instant, local dates and times have the same order as UTC
  // offsets. Include the date so zones across midnight sort correctly.
  var now = new Date();
  var zones = sortable_zones().map(function(zone) {
    var parts = {};
    new Intl.DateTimeFormat('en-GB', {
      timeZone: zone.tz || undefined,
      year: 'numeric', month: 'numeric', day: 'numeric',
      hour: 'numeric', minute: 'numeric', hourCycle: 'h23'
    }).formatToParts(now).forEach(function(part) {
      parts[part.type] = part.value;
    });
    return {
      raw: zone.raw.trim(),
      time: Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute)
    };
  });

  zones.sort(function(a, b) {
    return direction * (a.time - b.time);
  });
  document.getElementById('zonelist').value = zones.map(function(zone) {
    return zone.raw;
  }).join('\n');
  update_zones();
}

function update_datepicker() {
  globals.settings.week_start_day = $('#weekday').val();
  globals.update_datepicker = true;
  initUI();
}

document.addEventListener('DOMContentLoaded', restore_settings);
document.getElementById('save').addEventListener('click', save_settings);
document.getElementById('east-west').addEventListener('click', function() {
  sort_zones(-1);
});
document.getElementById('west-east').addEventListener('click', function() {
  sort_zones(1);
});
document.getElementById('zonelist').addEventListener('input', update_zones);
document.getElementById('weekday').addEventListener('change', update_datepicker);
