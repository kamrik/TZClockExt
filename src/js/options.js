'use strict';

/*global $, Intl, load_settings, parseZonelist, initUI, globals */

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
    globals.settings = settings;
    var field = document.getElementById('zonelist');
    field.value = settings.zonelist;
    setup_zone_suggestions(field);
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
  if (badZone) {
    status.className = 'status-error';
    status.textContent = 'Can\'t parse "' + badZone.raw + '"';
    status.title = badZone.parseError.message;
  }
}

function update_datepicker() {
  globals.settings.week_start_day = $('#weekday').val();
  globals.update_datepicker = true;
  initUI();
}

function setup_zone_suggestions(field) {
  if (typeof Intl.supportedValuesOf !== 'function') {
    return;
  }

  var zones = Intl.supportedValuesOf('timeZone');
  var start, end;
  $(field).autocomplete({
    source: function(request, respond) {
      var pos = field.selectionStart;
      var entry = field.value.slice(0, pos).split(/[,\n\r]/).pop();
      var query = entry.trim().toLowerCase().replace(/ /g, '_');
      if (query.length < 2 || entry.indexOf(':') !== -1) {
        respond([]);
        return;
      }

      start = pos - entry.length + entry.search(/\S/);
      end = pos + field.value.slice(pos).split(/[:,\n\r]/)[0].length;
      respond(zones.filter(function(zone) {
        return zone.toLowerCase().indexOf(query) !== -1;
      }).slice(0, 10));
    },
    // jQuery UI would otherwise replace the entire list while navigating.
    focus: function() { return false; },
    select: function(event, ui) {
      field.setRangeText(ui.item.value, start, end, 'end');
      update_zones();
      return false;
    }
  });
}

document.addEventListener('DOMContentLoaded', restore_settings);
document.getElementById('save').addEventListener('click', save_settings);
document.getElementById('zonelist').addEventListener('input', update_zones);
document.getElementById('weekday').addEventListener('change', update_datepicker);
