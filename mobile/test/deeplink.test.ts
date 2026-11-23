import { test } from 'node:test';
import assert from 'node:assert/strict';
import { joinCodeFromUrl, joinLink } from '../src/lib/deeplink.ts';

test('join links open with the code', () => {
  assert.equal(joinCodeFromUrl('manhunt://join/ABCD'), 'ABCD');
  assert.equal(joinCodeFromUrl('manhunt://join/abcd'), 'ABCD');
  assert.equal(joinCodeFromUrl('https://manhunt.example.com/join/WXYZ'), 'WXYZ');
  assert.equal(joinCodeFromUrl('https://manhunt.example.com/join/WXYZ?ref=qr'), 'WXYZ');
  assert.equal(joinCodeFromUrl('exp+manhunt://expo-development-client/join/KLMN'), 'KLMN');
  assert.equal(joinCodeFromUrl('manhunt:///join/PQRS'), 'PQRS');
});

test('invalid or unrelated links are ignored', () => {
  for (const u of [null, '', 'manhunt://', 'https://example.com/', 'https://example.com/join/ABC', 'https://example.com/join/ABCDE', 'manhunt://join/ABIO', 'https://example.com/rejoin/ABCD']) {
    assert.equal(joinCodeFromUrl(u), null, String(u));
  }
});

test('share links use the web app when configured, else the app scheme', () => {
  assert.equal(joinLink('ABCD', 'https://manhunt.example.com/'), 'https://manhunt.example.com/join/ABCD');
  assert.equal(joinLink('ABCD', null), 'manhunt://join/ABCD');
});
