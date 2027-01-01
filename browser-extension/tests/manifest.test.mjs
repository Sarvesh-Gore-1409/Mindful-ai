import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

test('ships Manifest V3 without content scripts or browsing host access', () => {
  const manifest = JSON.parse(readFileSync('dist/manifest.json', 'utf8'));
  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.incognito, 'not_allowed');
  assert.equal(manifest.content_scripts, undefined);
  assert.equal(manifest.externally_connectable, undefined);
  assert.deepEqual(manifest.permissions.sort(), ['alarms', 'idle', 'storage']);
  assert.deepEqual(manifest.optional_permissions.sort(), ['notifications', 'tabs']);
  assert.equal(manifest.host_permissions.length, 1);
  assert.match(manifest.host_permissions[0], /^https?:\/\/[a-z0-9.-]+\/\*$/);
  for (const file of [manifest.background.service_worker, manifest.action.default_popup, manifest.options_ui.page,
    'reminder.html', 'reminder.js', 'mochi-notification.png']) {
    assert.ok(existsSync('dist/' + file));
  }
});
