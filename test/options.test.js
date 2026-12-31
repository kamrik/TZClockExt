'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');
const { JSDOM } = require('jsdom');

function optionsPage(t, zones) {
  const dom = new JSDOM(fs.readFileSync('src/options.html', 'utf8'), {
    runScripts: 'outside-only'
  });
  const win = dom.window;
  t.after(() => win.close());
  win.Intl.supportedValuesOf = zones;
  win.chrome = {storage: {local: {
    get: (defaults, done) => done(defaults),
    set: (settings, done) => { win.saved = settings.zonelist; done(); }
  }}};
  for (const file of ['node_modules/jquery/dist/jquery.js',
    'node_modules/jquery-ui/dist/jquery-ui.js', 'src/js/clock.js', 'src/js/options.js']) {
    vm.runInContext(fs.readFileSync(file, 'utf8'), dom.getInternalVMContext(), {filename: file});
  }
  win.document.dispatchEvent(new win.Event('DOMContentLoaded'));
  return win;
}

test('complete the current zone and keep aliases, colors and other entries', t => {
  const win = optionsPage(t, () => ['Europe/London', 'America/New_York']);
  const field = win.document.getElementById('zonelist');
  field.value = 'Europe/London, new y:NY:red\nUTC';
  field.setSelectionRange(20, 20);
  const input = win.$(field);
  const widget = input.autocomplete('instance');
  assert.ok(widget);
  input.autocomplete('search');
  const items = widget.menu.element.find('.ui-menu-item');
  assert.equal(items.length, 1);
  assert.equal(items.text(), 'America/New_York');
  items.first().trigger('click');
  assert.equal(field.value, 'Europe/London, America/New_York:NY:red\nUTC');
  assert.equal(win.globals.zones[1].title, 'NY');
  assert.equal(win.globals.zones[1].color, 'red');
  win.document.getElementById('save').click();
  assert.equal(win.saved, field.value);

  const aliasEnd = field.value.indexOf(':red');
  field.setSelectionRange(aliasEnd, aliasEnd);
  let suggestions;
  input.one('autocompleteresponse', (event, ui) => { suggestions = ui.content; });
  input.autocomplete('search');
  assert.equal(suggestions.length, 0);
});

test('use the keyboard without replacing the whole list', t => {
  const win = optionsPage(t, () => ['America/Chicago', 'Asia/Tokyo']);
  const field = win.document.getElementById('zonelist');
  field.value = 'Europe/London\nchica:HQ:blue\nAsia/Tokyo';
  const caret = field.value.indexOf(':HQ');
  field.setSelectionRange(caret, caret);
  const input = win.$(field).focus();
  input.autocomplete('search');
  // jsdom has no layout. jQuery UI checks visibility before handling arrow keys.
  const menu = input.autocomplete('instance').menu.element[0];
  menu.getClientRects = () => menu.style.display === 'none' ? [] : [{}];
  const keys = win.$.ui.keyCode;
  input.trigger(win.$.Event('keydown', {keyCode: keys.DOWN}));
  assert.equal(field.value, 'Europe/London\nchica:HQ:blue\nAsia/Tokyo');
  input.trigger(win.$.Event('keydown', {keyCode: keys.ENTER}));
  assert.equal(field.value, 'Europe/London\nAmerica/Chicago:HQ:blue\nAsia/Tokyo');
});

test('keep manual input when the time zone list is unavailable', t => {
  const win = optionsPage(t, undefined);
  const field = win.document.getElementById('zonelist');
  field.value = 'Asia/Tokyo';
  field.dispatchEvent(new win.Event('input'));
  win.document.getElementById('save').click();
  assert.equal(win.saved, 'Asia/Tokyo');
});
